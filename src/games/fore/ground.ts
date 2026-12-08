/**
 * The ground's textures and flat geometry helpers. Textures are drawn once per page load into
 * `DataTexture`s (no canvas, so they also build in tests) and shared by every hole.
 */
import {
  BufferGeometry,
  Color,
  DataTexture,
  Float32BufferAttribute,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RGBAFormat,
  RepeatWrapping,
  ShaderChunk,
  SRGBColorSpace,
  Vector2,
  Vector3,
  Vector4,
  type Material,
  type Object3D,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import type { CSM } from 'three/addons/csm/CSM.js';
import * as CSMShaderModule from 'three/addons/csm/CSMShader.js';
import { seededRandom } from '../../shared/random';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NO_ASSETS, type ForeAssets } from './assets';
import type { ImpostorAtlas } from './impostor';
import {
  fairwayEdges,
  fairwaySamples,
  FIRST_CUT,
  grown,
  linePoint,
  pathOf,
  shapePoint,
  shapeQ,
  type Fairway,
  type Hole,
  type Shape,
} from './course';
import { GFX_SETTINGS, type GfxSettings } from './quality';
import { groundY, moundY } from './terrain';

const SIZE = 256;

export interface GroundTextures {
  /** Grass noise, tinted by the material colour. One tile is 8 yd. */
  grass: DataTexture;
  /** Mown stripes: light then dark, 6 yd each, so one tile across is 12 yd. */
  fairway: DataTexture;
  /** Fine concentric mowing rings around the middle of a circle. */
  green: DataTexture;
  /** Sand grain. */
  sand: DataTexture;
}

/** Wrapping value noise on a `cells` x `cells` lattice, 0..1 at (u, v) in 0..1. */
function lattice(cells: number, seed: number): (u: number, v: number) => number {
  const rand = seededRandom(seed);
  const grid = Array.from({ length: cells * cells }, () => rand());
  const at = (i: number, j: number) => grid[(j % cells) * cells + (i % cells)];
  return (u, v) => {
    const x = u * cells;
    const y = v * cells;
    const i = Math.floor(x);
    const j = Math.floor(y);
    const fx = x - i;
    const fy = y - j;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = at(i, j) + (at(i + 1, j) - at(i, j)) * sx;
    const b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * sx;
    return a + (b - a) * sy;
  };
}

/** Four octaves of tiling noise, 0..1. */
function fbm(seed: number): (u: number, v: number) => number {
  const octaves = [4, 8, 16, 32].map((n, i) => lattice(n, seed + i));
  return (u, v) => octaves.reduce((sum, f, i) => sum + f(u, v) * 0.5 ** (i + 1), 0) / 0.9375;
}

function texture(paint: (u: number, v: number, noise: number) => [number, number, number]) {
  const data = new Uint8Array(SIZE * SIZE * 4);
  const rand = seededRandom(99);
  const noise = fbm(7);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;
      const v = y / SIZE;
      const n = noise(u, v);
      const [r, g, b] = paint(u, v, n);
      const grain = 0.94 + rand() * 0.06;
      const o = (y * SIZE + x) * 4;
      data[o] = Math.min(255, r * grain * 255);
      data[o + 1] = Math.min(255, g * grain * 255);
      data[o + 2] = Math.min(255, b * grain * 255);
      data[o + 3] = 255;
    }
  }
  const t = new DataTexture(data, SIZE, SIZE, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** Three greens blended by noise, close to white so the material colour does the tinting. */
const grassTint = (n: number): [number, number, number] => {
  const mix = (a: number[], b: number[], k: number) => a.map((c, i) => c + (b[i] - c) * k);
  const dark = [0.86, 0.96, 0.84];
  const mid = [1, 1, 0.97];
  const warm = [0.96, 1, 0.8];
  const c = n < 0.5 ? mix(dark, mid, n * 2) : mix(mid, warm, (n - 0.5) * 2);
  return [c[0], c[1], c[2]];
};

let cache: GroundTextures | null = null;

/** The shared textures, drawn on first use. */
export function groundTextures(): GroundTextures {
  cache ??= {
    grass: texture((_u, _v, n) => grassTint(n)),
    fairway: texture((u, _v, n) => {
      const [r, g, b] = grassTint(n);
      const light = u < 0.5;
      // 0x7fc85e and 0x6fb853 relative to white: the colour is baked into the stripe.
      const base = light ? [0.5, 0.78, 0.37] : [0.435, 0.72, 0.325];
      return [r * base[0] * 1.2, g * base[1] * 1.2, b * base[2] * 1.2];
    }),
    green: texture((u, v, n) => {
      const d = Math.hypot(u - 0.5, v - 0.5) * 2;
      const ring = 0.955 + 0.045 * Math.sin(d * 16 * Math.PI * 2);
      const k = ring * (0.97 + 0.03 * n);
      return [k, k, k];
    }),
    sand: texture((_u, _v, n) => {
      const k = 0.86 + 0.14 * n;
      return [k, k * 0.99, k * 0.95];
    }),
  };
  return cache;
}

/** Frees the textures' GPU copies; they upload again if a later hole uses them. */
export function disposeGroundTextures(): void {
  if (!cache) return;
  Object.values(cache).forEach((t: DataTexture) => t.dispose());
}

/** Scales a geometry's UVs, so one texture tile covers a chosen number of yards. */
export function scaleUV(g: BufferGeometry, su: number, sv: number): BufferGeometry {
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  uv.needsUpdate = true;
  return g;
}

/** Flips any triangle that faces down so the whole geometry faces up (+y). */
function faceUp(g: BufferGeometry): BufferGeometry {
  const pos = g.getAttribute('position');
  const index = g.index!;
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    const b = index.getX(i + 1);
    const c = index.getX(i + 2);
    const ux = pos.getX(b) - pos.getX(a);
    const uz = pos.getZ(b) - pos.getZ(a);
    const vx = pos.getX(c) - pos.getX(a);
    const vz = pos.getZ(c) - pos.getZ(a);
    // y of (u x v)
    if (uz * vx - ux * vz < 0) {
      index.setX(i + 1, c);
      index.setX(i + 2, b);
    }
  }
  const normals: number[] = [];
  for (let i = 0; i < pos.count; i++) normals.push(0, 1, 0);
  g.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  return g;
}

/** Lateral yards between the rows of a ribbon, so it can ride the ground. */
const RIBBON_ROW = 3;

/**
 * A ribbon along the centre line over the arc lengths `samples`, from `edge(s)[0]` to `edge(s)[1]`
 * yards off it (+ is the +x side), in rows 3 yd apart so it can ride `groundY` (every vertex is the
 * ground height of its spot plus `lift`). u is the lateral yards over `tileU` and v the distance
 * down the hole over `tileV` (12 and 8 for the old stripe texture).
 */
export function ribbon(
  h: Hole,
  edge: (s: number) => readonly [number, number],
  samples: readonly number[],
  tileU = 12,
  tileV = 8,
  lift = 0,
  mow = false,
): BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const mows: number[] = [];
  const index: number[] = [];
  const rows = samples.map((s) => {
    const [a, b] = edge(s);
    return Math.max(1, Math.ceil((b - a) / RIBBON_ROW));
  });
  const n = Math.max(...rows);
  samples.forEach((s, i) => {
    const [a, b] = edge(s);
    for (let k = 0; k <= n; k++) {
      const lat = a + ((b - a) * k) / n;
      const p = linePoint(h, s, lat);
      positions.push(p.x, groundY(h, p.x, p.z) + lift, p.z);
      uvs.push((lat + 18) / tileU, s / tileV);
      mows.push(s);
    }
    if (i > 0) {
      for (let k = 0; k < n; k++) {
        const q = (i - 1) * (n + 1) + k;
        index.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1);
      }
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  // The mown stripes follow the route: the shader bands this arc length, not world z.
  if (mow) g.setAttribute('mow', new Float32BufferAttribute(mows, 1));
  g.setIndex(index);
  return faceUp(g);
}

const edgesOf = (h: Hole, fw: Fairway) => (s: number) =>
  fairwayEdges(h, s, fw) ?? ([0, 0] as const);

/** The ribbon of one fairway part, edge to edge, with the `mow` attribute for the stripes. */
export function fairwayRibbon(
  h: Hole,
  fw: Fairway,
  tileU?: number,
  tileV?: number,
  lift = 0,
): BufferGeometry {
  return ribbon(h, edgesOf(h, fw), fairwaySamples(fw), tileU, tileV, lift, true);
}

/**
 * The first cut along one fairway part: a strip FIRST_CUT yd wide outside each edge, following
 * the tongues at both ends. Both sides are one geometry.
 */
export function cutRibbons(
  h: Hole,
  fw: Fairway,
  tileU?: number,
  tileV?: number,
  lift = 0,
): BufferGeometry {
  const edge = edgesOf(h, fw);
  const samples = fairwaySamples(fw);
  return mergeGeometries([
    ribbon(h, (s) => [edge(s)[1], edge(s)[1] + FIRST_CUT], samples, tileU, tileV, lift),
    ribbon(h, (s) => [edge(s)[0] - FIRST_CUT, edge(s)[0]], samples, tileU, tileV, lift),
  ])!;
}

/**
 * A flat ring round a shape from `inner` to `outer` yards outside its edge, every vertex on the
 * ground plus `lift`. UVs are world position over `tile`.
 */
export function shapeRing(
  h: Hole,
  sh: Shape,
  inner: number,
  outer: number,
  lift: number,
  segments = 56,
  tile = 3,
): BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (const grow of [inner, (inner + outer) / 2, outer]) {
    for (let i = 0; i < segments; i++) {
      const p = shapePoint(sh, (i / segments) * Math.PI * 2, grow);
      positions.push(p.x, groundY(h, p.x, p.z) + lift, p.z);
      uvs.push(p.x / tile, p.z / tile);
    }
  }
  for (let r = 0; r < 2; r++) {
    const a = r * segments;
    const b = a + segments;
    for (let i = 0; i < segments; i++) {
      const j = (i + 1) % segments;
      index.push(a + i, b + i, a + j, a + j, b + i, b + j);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  return faceUp(g);
}

/**
 * A flat disc over a shape grown by `grow` yards: the middle and rings at 0.25, 0.5, 0.75 and 1
 * of the way out, `segments` around, every vertex on the ground plus `lift`. UVs are world
 * position over `tile` (0: leave 0 to 1 across).
 */
export function shapeDisc(
  h: Hole,
  sh: Shape,
  grow: number,
  lift: number,
  segments = 56,
  tile = 0,
): BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const add = (x: number, z: number) => {
    positions.push(x, groundY(h, x, z) + lift, z);
    uvs.push(
      tile > 0 ? x / tile : 0.5 + (x - sh.x) / (2 * sh.rx),
      tile > 0 ? z / tile : 0.5 + (z - sh.z) / (2 * sh.rz),
    );
  };
  add(sh.x, sh.z);
  const rings = 4;
  for (let r = 1; r <= rings; r++) {
    for (let i = 0; i < segments; i++) {
      const p = shapePoint(sh, (i / segments) * Math.PI * 2, grow);
      const k = r / rings;
      add(sh.x + (p.x - sh.x) * k, sh.z + (p.z - sh.z) * k);
    }
  }
  for (let i = 0; i < segments; i++) index.push(0, 1 + i, 1 + ((i + 1) % segments));
  for (let r = 1; r < rings; r++) {
    const a = 1 + (r - 1) * segments;
    const b = a + segments;
    for (let i = 0; i < segments; i++) {
      const j = (i + 1) % segments;
      index.push(a + i, b + i, a + j, a + j, b + i, b + j);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  return faceUp(g);
}

/**
 * A flat ring around a shape, from `inner` to `outer` yards outside its edge, going from height
 * `yInner` to `yOuter`. In world coordinates.
 */
export function ellipseRing(
  e: Shape,
  inner: number,
  outer: number,
  yInner: number,
  yOuter: number,
  segments = 40,
): BufferGeometry {
  const positions: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const p0 = shapePoint(e, a, inner);
    const p1 = shapePoint(e, a, outer);
    positions.push(p0.x, yInner, p0.z, p1.x, yOuter, p1.z);
    if (i > 0) {
      const k = (i - 1) * 2;
      index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setIndex(index);
  return faceUp(g);
}

/**
 * A strip `width` yd wide along a run of points (the cart path), flat at y = 0 or, with `y`, each
 * vertex at the height it gives for its (x, z).
 */
export function strip(
  points: { x: number; z: number }[],
  width: number,
  y?: (x: number, z: number) => number,
): BufferGeometry {
  const positions: number[] = [];
  const index: number[] = [];
  points.forEach((p, i) => {
    const a = points[Math.max(i - 1, 0)];
    const b = points[Math.min(i + 1, points.length - 1)];
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const nx = (-(b.z - a.z) / len) * (width / 2);
    const nz = ((b.x - a.x) / len) * (width / 2);
    const ax = p.x - nx;
    const az = p.z - nz;
    const bx = p.x + nx;
    const bz = p.z + nz;
    positions.push(ax, y ? y(ax, az) : 0, az, bx, y ? y(bx, bz) : 0, bz);
    if (i > 0) {
      const k = (i - 1) * 2;
      index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setIndex(index);
  return faceUp(g);
}

// ---------- Looks, lit materials and turf ----------

/** Everything a hole needs to dress itself for this device. */
export interface Look {
  settings: GfxSettings;
  /** What loaded; `NO_ASSETS` falls back to the plain procedural look. */
  assets: ForeAssets;
  /** The cascaded shadow map, on the high tier. */
  csm: CSM | null;
  /** Unit vector from the scene towards the sun. */
  sun: Vector3;
  /** Whether shadows are cast and received (any tier but low, and not `?shadows=off`). */
  shadows: boolean;
  /** The baked pictures of the far trees (`farTrees: 'cards'`); null in Node or if the bake failed. */
  impostors: ImpostorAtlas | null;
}

/** The look of a Node run with no assets and no shadows (tests, and the low tier's fallback). */
export const FALLBACK_LOOK: Look = {
  settings: GFX_SETTINGS.low,
  assets: NO_ASSETS,
  csm: null,
  sun: new Vector3(-0.45, 0.62, -0.64).normalize(),
  shadows: false,
  impostors: null,
};

const isLit = (m: Material) =>
  (m as { isMeshStandardMaterial?: boolean }).isMeshStandardMaterial ||
  (m as { isMeshLambertMaterial?: boolean }).isMeshLambertMaterial ||
  (m as { isMeshPhongMaterial?: boolean }).isMeshPhongMaterial;

/**
 * Makes `m` take the cascaded shadow map's light. CSM replaces `onBeforeCompile`, so a hook the
 * material already had runs after it. Materials the CSM already knows are left alone.
 */
export function litMaterial<T extends Material>(csm: CSM | null, m: T): T {
  if (!csm || csm.shaders.has(m) || !isLit(m)) return m;
  const own = m.onBeforeCompile;
  csm.setupMaterial(m);
  m.needsUpdate = true;
  const hook = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    hook.call(m, shader, renderer);
    own.call(m, shader, renderer);
  };
  return m;
}

/** Runs `litMaterial` over every material under `root`. */
export function litTree(csm: CSM | null, root: Object3D): void {
  if (!csm) return;
  root.traverse((o) => {
    const material = (o as { material?: Material | Material[] }).material;
    if (!material) return;
    (Array.isArray(material) ? material : [material]).forEach((m) => litMaterial(csm, m));
  });
}

/**
 * Gives every tier the lights chunk the cascaded shadow map swaps in for the whole page.
 *
 * Why: the CSM addon replaces three's `lights_fragment_begin` with a copy older than three's own,
 * which has since gained the multiple-scattering boost for rough surfaces (the `dfg` lookup and
 * `multiScatteringCompensation`). The boost lifts every rough lit surface, so lawn, bark and
 * trousers rendered lighter and hazier on the tiers without the cascaded map (medium, low) than
 * on high, at the same material colours. High's look is the one we tuned, so the other tiers use
 * the same chunk. Returns what undoes it (the CSM's own swap is never undone by the addon).
 */
export function useCascadedLightChunk(): () => void {
  // The types only declare the shape; the module's value is the object.
  const { CSMShader } = CSMShaderModule as unknown as {
    CSMShader: { lights_fragment_begin: string; lights_pars_begin: string };
  };
  const begin = ShaderChunk.lights_fragment_begin;
  const pars = ShaderChunk.lights_pars_begin;
  ShaderChunk.lights_fragment_begin = CSMShader.lights_fragment_begin;
  ShaderChunk.lights_pars_begin = CSMShader.lights_pars_begin;
  return () => {
    ShaderChunk.lights_fragment_begin = begin;
    ShaderChunk.lights_pars_begin = pars;
  };
}

/** Forgets a material the CSM was given (call before disposing it). */
export function unlitMaterial(csm: CSM | null, m: Material): void {
  csm?.shaders.delete(m);
}

export type TurfKind = 'rough' | 'fairway' | 'fringe' | 'green' | 'tee' | 'cut';

interface TurfSpec {
  colour: number;
  roughness: number;
  normal: number;
  /** One tile of the grass picture, yards. */
  tile: number;
}
const TURF: Record<TurfKind, TurfSpec> = {
  rough: { colour: 0x506e41, roughness: 1, normal: 1.6, tile: 4 },
  fairway: { colour: 0x648c4c, roughness: 0.85, normal: 0.6, tile: 2.5 },
  fringe: { colour: 0x628c4a, roughness: 0.85, normal: 0.5, tile: 2.5 },
  green: { colour: 0x71a259, roughness: 0.7, normal: 0.3, tile: 1.2 },
  tee: { colour: 0x628a4a, roughness: 0.85, normal: 0.5, tile: 2.5 },
  // The first cut: a darker, shorter rough round the fairways and aprons.
  cut: { colour: 0x587a45, roughness: 0.95, normal: 1.3, tile: 3 },
};
const KIND_INDEX: Record<TurfKind, number> = {
  rough: 0,
  fairway: 1,
  fringe: 2,
  green: 3,
  tee: 4,
  cut: 5,
};
/** The grass picture is evened to 0.92 of white, so the turf is brightened back. */
const TURF_GAIN = 1.0;

/** Yards one tile of this turf covers (what UVs should be scaled to): the plain look uses 8. */
export function turfTile(look: Look, kind: TurfKind): number {
  return look.assets.grass ? TURF[kind].tile : 8;
}

const TURF_VERTEX = `
varying vec3 vTurfW;
#ifdef TURF_MOW
attribute float mow;
varying float vMow;
#endif
`;
const TURF_FRAGMENT = `
varying vec3 vTurfW;
#ifdef TURF_MOW
varying float vMow;
#endif
float tHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float tNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(tHash(i), tHash(i + vec2(1.0, 0.0)), f.x),
             mix(tHash(i + vec2(0.0, 1.0)), tHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float tPar(float v) { return mod(floor(v), 2.0); }
// A mown band: 1 inside, 0 outside, with a soft 1.5 yd blend at each edge.
float tBand(float x, float width) {
  float u = mod(x, 2.0 * width);
  return smoothstep(0.0, 1.5, u) - smoothstep(width, width + 1.5, u);
}
float turfShade() {
  vec2 w = vTurfW.xz;
  float macro = (tNoise(w / MACRO_A) - 0.5) * 0.6 + (tNoise(w / MACRO_B) - 0.5) * 0.4;
  float k = 1.0 + TURF_MACRO * macro;
  // The stripes read from a distance and fade out close to the camera.
  float far = smoothstep(10.0, 50.0, length(vTurfW - cameraPosition));
  #if TURF_KIND == 1
    #ifdef TURF_MOW
      k *= 1.0 + 0.05 * far * (tBand(vMow, 6.0) * 2.0 - 1.0);
    #else
      k *= 1.0 + 0.05 * far * (tBand(w.y, 6.0) * 2.0 - 1.0);
    #endif
  #elif TURF_KIND == 3
    float a = tBand((w.x + w.y) * 0.70711, 3.0);
    float b = tBand((w.x - w.y) * 0.70711, 3.0);
    k *= 1.0 + 0.05 * far * (a + b - 1.0);
  #elif TURF_KIND == 4
    k *= 1.0 + 0.05 * far * (tBand(w.y, 2.0) * 2.0 - 1.0);
  #endif
  return k * ${TURF_GAIN.toFixed(2)};
}
`;

/** How far past a hazard's edge the flat layers (and the rough) are cut away. */
export const CUT_OUT = { sand: 0.6, water: 1.4 } as const;

/** The shapes a hole's flat layers must leave open: its bunkers and ponds, a little larger. */
export function hazardCuts(h: Hole): Shape[] {
  return h.hazards.map((hz) => grown(hz.at, CUT_OUT[hz.kind]));
}

/** The dry ground inside a pond (an island green): what a cut must never discard. */
export function hazardKeeps(h: Hole): Shape[] {
  return h.hazards.flatMap((hz) => (hz.island ? [grown(hz.island, -CUT_OUT.water)] : []));
}

/**
 * Makes `material` leave the given ellipses open (a bunker or pond sunk below the layer shows
 * through), except inside a `keeps` ellipse (an island in a pond), which is never discarded. The
 * hook runs after any hook the material already has.
 */
export function cutOut<T extends Material>(
  material: T,
  cuts: readonly Shape[],
  keeps: readonly Shape[] = [],
): T {
  if (cuts.length === 0) return material;
  const pack = (shapes: readonly Shape[]) => ({
    a: shapes.map((c) => new Vector4(c.x, c.z, c.wobble[4], c.wobble[5])),
    m: shapes.map((c) => {
      const ca = Math.cos(c.angle);
      const sa = Math.sin(c.angle);
      return new Vector4(ca / c.rx, sa / c.rx, -sa / c.rz, ca / c.rz);
    }),
    b: shapes.map((c) => new Vector4(c.wobble[0], c.wobble[1], c.wobble[2], c.wobble[3])),
  });
  const keep = pack(keeps);
  const k = keeps.length;
  const own = material.onBeforeCompile;
  // Per cut: the centre and the 3-lobe wobble (a), the turn and the radii folded into one 2 x 2
  // matrix (m: world offset to the unit shape), and the 1- and 2-lobe wobble (b).
  const { a, m, b } = pack(cuts);
  const n = cuts.length;
  const key = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${key()}-cut${n}-keep${k}`;
  material.onBeforeCompile = (shader, renderer) => {
    own.call(material, shader, renderer);
    shader.uniforms.uCutA = { value: a };
    shader.uniforms.uCutM = { value: m };
    shader.uniforms.uCutB = { value: b };
    if (k > 0) {
      shader.uniforms.uKeepA = { value: keep.a };
      shader.uniforms.uKeepM = { value: keep.m };
      shader.uniforms.uKeepB = { value: keep.b };
    }
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 vCutW;\nvoid main() {')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n  vCutW = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    // A pixel outside the wobble's widest reach (1 + the sum of its lobes) skips the trig: most
    // of the screen is far from every hazard.
    shader.fragmentShader = shader.fragmentShader.replace(
      'void main() {',
      `varying vec3 vCutW;
uniform vec4 uCutA[${n}];
uniform vec4 uCutM[${n}];
uniform vec4 uCutB[${n}];
${
  k > 0
    ? `uniform vec4 uKeepA[${k}];
uniform vec4 uKeepM[${k}];
uniform vec4 uKeepB[${k}];`
    : ''
}
void main() {
  bool kept = false;
${
  k > 0
    ? `  // Dry ground inside an island is never discarded: the keeps are tested first.
  for (int i = 0; i < ${k}; i++) {
    vec2 d = vCutW.xz - uKeepA[i].xy;
    vec2 l = vec2(dot(uKeepM[i].xy, d), dot(uKeepM[i].zw, d));
    float reach = 1.0 + abs(uKeepB[i].x) + abs(uKeepB[i].z) + abs(uKeepA[i].z);
    float rho = length(l);
    if (rho >= reach) continue;
    float th = atan(l.y, l.x);
    float rr = 1.0 + uKeepB[i].x * cos(th - uKeepB[i].y) + uKeepB[i].z * cos(2.0 * (th - uKeepB[i].w)) + uKeepA[i].z * cos(3.0 * (th - uKeepA[i].w));
    if (rho < rr) { kept = true; break; }
  }
  if (!kept) {`
    : '  {'
}
  for (int i = 0; i < ${n}; i++) {
    vec2 d = vCutW.xz - uCutA[i].xy;
    vec2 l = vec2(dot(uCutM[i].xy, d), dot(uCutM[i].zw, d));
    float reach = 1.0 + abs(uCutB[i].x) + abs(uCutB[i].z) + abs(uCutA[i].z);
    float r2 = dot(l, l);
    if (r2 >= reach * reach) continue;
    float rho = sqrt(r2);
    float th = atan(l.y, l.x);
    float rr = 1.0 + uCutB[i].x * cos(th - uCutB[i].y) + uCutB[i].z * cos(2.0 * (th - uCutB[i].w)) + uCutA[i].z * cos(3.0 * (th - uCutA[i].w));
    if (rho < 1e-5 || rho < rr) discard;
  }
  }`,
    );
  };
  return material;
}

/**
 * The grass for one part of the course: the photo's colour, normal and roughness maps tinted to
 * the kind's colour, with macro noise from world position (so tiling never shows) and the mown
 * stripes. Without the picture it is the old noise texture with the same colours. `cuts` are
 * left open (a layer over a bunker or pond).
 */
export function turfMaterial(
  look: Look,
  kind: TurfKind,
  cuts: readonly Shape[] = [],
  mow = false,
  keeps: readonly Shape[] = [],
): MeshStandardMaterial {
  const spec = TURF[kind];
  const grass = look.assets.grass;
  const plain = groundTextures();
  // Physical, only for the specular knob: at a grazing angle a lawn must not turn into a mirror.
  const material = new MeshPhysicalMaterial({
    specularIntensity: 0.25,
    color: new Color(grass || kind !== 'fairway' ? spec.colour : 0xffffff),
    roughness: spec.roughness,
    map: grass
      ? grass.color
      : kind === 'fairway'
        ? plain.fairway
        : kind === 'green'
          ? plain.green
          : plain.grass,
    normalMap: grass ? grass.normal : null,
    // No roughness map: the photo's is glossy at grazing angles and veils the lawn in sky.
    metalness: 0,
  });
  material.normalScale = new Vector2(spec.normal, spec.normal);
  material.customProgramCacheKey = () =>
    `turf-${kind}-${grass ? 'photo' : 'plain'}${mow ? '-mow' : ''}`;
  if (grass) {
    // The rough varies more (+-12% in patches 20 to 40 yd), the mown turf less.
    // The first cut has the rough's macro noise and no stripes.
    const rough = kind === 'rough' || kind === 'cut';
    material.defines = {
      TURF_KIND: KIND_INDEX[kind],
      TURF_MACRO: rough ? '0.32' : '0.12',
      MACRO_A: rough ? '34.0' : '35.0',
      MACRO_B: rough ? '21.0' : '9.0',
      ...(mow ? { TURF_MOW: '' } : {}),
    };
    material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', `${TURF_VERTEX}void main() {`)
        .replace(
          '#include <project_vertex>',
          '#include <project_vertex>\n  vTurfW = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#ifdef TURF_MOW\n  vMow = mow;\n#endif',
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `${TURF_FRAGMENT}void main() {`)
        .replace(
          '#include <map_fragment>',
          '#include <map_fragment>\n  diffuseColor.rgb *= turfShade();',
        );
    };
  }
  return cutOut(material, cuts, keeps);
}

/** The sand: the photo's maps tinted `0xe3d2a6`, or the old grain texture. */
export function sandMaterial(look: Look): MeshStandardMaterial {
  const sand = look.assets.sand;
  return new MeshStandardMaterial({
    color: 0xe3d2a6,
    roughness: 0.9,
    map: sand ? sand.color : groundTextures().sand,
    normalMap: sand?.normal ?? null,
    roughnessMap: sand?.rough ?? null,
    metalness: 0,
  });
}

/** Yards one tile of the sand covers. */
export const SAND_TILE = 2;

// ---------- Rough, dishes and banks ----------

/** Yards from the centre line (and past the tee and green) that the rough has 4 yd cells. */
const NEAR = 92;

/**
 * The rough: one grid under everything out to the foot of the hills, 4 yd cells within NEAR yd of
 * the line and 12 yd beyond, heights from the mounds, smooth normals, UV in tiles of `tile` yards.
 * The grid is cut away where a bunker or pond goes (vertices snap to the cut's edge, whole
 * triangles inside drop out), so the dish and the bank can sit below grade.
 */
export function roughGeometry(h: Hole, tile: number): BufferGeometry {
  const axis = (from: number, to: number, nearFrom: number, nearTo: number) => {
    const out: number[] = [];
    for (let v = from; v < nearFrom; v += 12) out.push(v);
    for (let v = nearFrom; v < nearTo; v += 4) out.push(v);
    for (let v = nearTo; v < to; v += 12) out.push(v);
    out.push(to);
    return out;
  };
  // The 4 yd cells cover everything within NEAR yd of the line (its bounding box, grown by that).
  const path = pathOf(h);
  const nearX0 = Math.floor((Math.min(...path.map((p) => p.x)) - NEAR) / 4) * 4;
  const nearX1 = Math.ceil((Math.max(...path.map((p) => p.x)) + NEAR) / 4) * 4;
  const xs = axis(Math.min(-500, nearX0 - 12), Math.max(500, nearX1 + 12), nearX0, nearX1);
  const zs = axis(-300, h.length + 500, -NEAR + 10, h.length + NEAR - 10);
  const cuts = hazardCuts(h);
  const nx = xs.length;
  const positions = new Float32Array(nx * zs.length * 3);
  const normals = new Float32Array(nx * zs.length * 3);
  const uvs = new Float32Array(nx * zs.length * 2);
  const inside = new Uint8Array(nx * zs.length);
  // The mound height at every lattice point (one centre-line search each); normals come from
  // the neighbours' differences, which the broad mounds make as good as a fresh sample.
  const mound = new Float32Array(nx * zs.length);
  zs.forEach((z, j) => xs.forEach((x, i) => (mound[j * nx + i] = moundY(h, x, z))));
  zs.forEach((z, j) => {
    xs.forEach((x, i) => {
      const k = j * nx + i;
      let px = x;
      let pz = z;
      let py = mound[k];
      for (const c of cuts) {
        const q = shapeQ(c, px, pz);
        if (q < 1) {
          inside[k] = 1;
          px = c.x + (px - c.x) / Math.max(q, 1e-6);
          pz = c.z + (pz - c.z) / Math.max(q, 1e-6);
          py = 0;
          break;
        }
      }
      positions.set([px, py, pz], k * 3);
      uvs.set([px / tile, pz / tile], k * 2);
      const i0 = Math.max(i - 1, 0);
      const i1 = Math.min(i + 1, nx - 1);
      const j0 = Math.max(j - 1, 0);
      const j1 = Math.min(j + 1, zs.length - 1);
      const dx = (mound[j * nx + i1] - mound[j * nx + i0]) / (xs[i1] - xs[i0]);
      const dz = (mound[j1 * nx + i] - mound[j0 * nx + i]) / (zs[j1] - zs[j0]);
      const n = new Vector3(-dx, 1, -dz).normalize();
      normals.set([n.x, n.y, n.z], k * 3);
    });
  });
  const index: number[] = [];
  for (let j = 0; j < zs.length - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i;
      const b = a + 1;
      const c = a + nx;
      const d = c + 1;
      // Counter-clockwise seen from above (+y).
      if (!(inside[a] && inside[c] && inside[b])) index.push(a, c, b);
      if (!(inside[b] && inside[c] && inside[d])) index.push(b, c, d);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  return g;
}

/**
 * A ring around a shape made of a profile: each `[offset, y]` is a loop `offset` yards outside
 * its edge (negative is inside) at height `y`. UVs are world position over `tile`; normals smooth.
 */
export function profileRing(
  e: Shape,
  profile: readonly (readonly [number, number])[],
  tile: number,
  segments = 48,
): BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    for (const [offset, y] of profile) {
      const { x, z } = shapePoint(e, a, offset);
      positions.push(x, y, z);
      uvs.push(x / tile, z / tile);
    }
  }
  const m = profile.length;
  for (let i = 0; i < segments; i++) {
    for (let k = 0; k < m - 1; k++) {
      const a = i * m + k;
      const b = a + m;
      // Counter-clockwise from above: round the ellipse first, then outwards.
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A bowl: a polar grid from the middle to the edge of the shape, heights from `height(x, z)`. */
export function dish(
  e: Shape,
  height: (x: number, z: number) => number,
  tile: number,
  around = 32,
  rings = 16,
): BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (let r = 0; r <= rings; r++) {
    const s = r / rings;
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2;
      const edge = shapePoint(e, a);
      const x = e.x + (edge.x - e.x) * s;
      const z = e.z + (edge.z - e.z) * s;
      positions.push(x, height(x, z), z);
      uvs.push(x / tile, z / tile);
    }
  }
  const w = around + 1;
  for (let r = 0; r < rings; r++) {
    for (let i = 0; i < around; i++) {
      const a = r * w + i;
      const b = a + w;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
