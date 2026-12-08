import {
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  RingGeometry,
  SphereGeometry,
  Float32BufferAttribute,
  Vector2,
  Vector3,
  type Material,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Water } from 'three/addons/objects/Water.js';
import { seededRandom } from '../../shared/random';
import { TREE_HEIGHT } from './shot';
import {
  APRON,
  fairwayEdges,
  FIRST_CUT,
  FRINGE,
  linePoint,
  grown,
  lineFrame,
  pathOf,
  shapePoint,
  type Hole,
  type Shape,
} from './course';
import {
  dish,
  CUT_OUT,
  cutOut,
  disposeGroundTextures,
  FALLBACK_LOOK,
  hazardCuts,
  hazardKeeps,
  litTree,
  cutRibbons,
  fairwayRibbon,
  profileRing,
  shapeDisc,
  shapeRing,
  roughGeometry,
  SAND_TILE,
  sandMaterial,
  scaleUV,
  strip,
  turfMaterial,
  turfTile,
  unlitMaterial,
  type Look,
  type TurfKind,
} from './ground';
import { cartPathOf, PATH_EDGE, PATH_WIDTH, placeScenery } from './scenery';
import { buildHills, HORIZON } from './sky';
import { groundY, LAYER_LIFT, POND_DEPTH, SHORE, TEE_SLOPE } from './terrain';
import { buildTufts } from './grass';
import { buildProps } from './props';
import { buildImpostorLayer } from './impostor';
import { buildTreeLayer, type TreePlacement } from './trees';

/** The horizon colour: the fog, the background and the bottom of the sky dome. */
export const SKY = HORIZON;

/** The cup is drawn true size (4.25 in across), the same size that plays (`CUP_R`). */
export const CUP_VISUAL_R = 0.06;
/** The flash ring that helps the eye find the cup, and how near the pin must be for it to show. */
const FLASH_R = 0.9;
export const CUP_AID_RANGE = 40;
const POLE_H = 2.4;
const CLOTH_W = 0.55;
const CLOTH_H = 0.36;
/** Markers across the fairway: yards from the pin and their colour. */
const MARKERS: readonly [number, number][] = [
  [150, 0xffffff],
  [100, 0xffe45c],
];

export interface HoleScene {
  object: Group;
  /** Waves the flag, ripples the ponds and pulses the cup's flash ring; `t` in seconds. */
  update(t: number): void;
  /** Shows the flash ring around the cup (when the ball is on the green or the pin is near). */
  setCupAid(on: boolean): void;
  dispose(): void;
}

/** Pulls a flat layer a little forward of the one below; polygon offset keeps it clear at range. */
function lift<T extends Material>(material: T, level: number): T {
  material.polygonOffset = true;
  material.polygonOffsetFactor = -level;
  material.polygonOffsetUnits = -level;
  return material;
}

/**
 * The ground draws after everything that stands on it, its top layer first (green before fringe
 * before fairway before rough), so each pixel of turf is shaded once: the depth test drops what a
 * higher layer, a tree or a person already covers. A lifted layer comes `level` earlier.
 */
const GROUND_ORDER = 3;

function groundOrder(material: Material): number {
  return GROUND_ORDER + (material.polygonOffset ? material.polygonOffsetFactor : 0);
}

/** A plain painted layer (path, markers, cup). */
function paint(color: number, level: number, roughness = 0.9): MeshStandardMaterial {
  return lift(new MeshStandardMaterial({ color, roughness, metalness: 0 }), level);
}

function flat(geometry: BufferGeometry, material: Material, y: number): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  return mesh;
}

/** A flat ellipse whose texture tiles every `tile` yards (0: leave the UVs as they are). */
function ellipse(
  e: Pick<Shape, 'x' | 'z' | 'rx' | 'rz'>,
  material: Material,
  y: number,
  segments = 40,
  tile = 0,
): Mesh {
  const g = new CircleGeometry(1, segments);
  if (tile > 0) scaleUV(g, (2 * e.rx) / tile, (2 * e.rz) / tile);
  const mesh = flat(g, material, y);
  mesh.scale.set(e.rx, e.rz, 1);
  mesh.position.x = e.x;
  mesh.position.z = e.z;
  return mesh;
}

/** Offsets (yards outside the edge) of a pond bank and the height of the bank there. */
const bankY = (offset: number) => -POND_DEPTH * (1 - Math.min(Math.max(offset, 0) / SHORE, 1));
const BANK_OFFSETS = [0, 0.2, 0.4, 0.6, 0.8, 1.0, 1.2, 1.4, 1.8] as const;
/** The wet mud reaches this far up the bank. */
const MUD_WIDTH = 0.8;

/**
 * A fan over a shape for a `flat()` mesh sitting at the shape's centre: local x is world x and
 * local y is minus world z. UVs are yards over 6 (the water picture's tile).
 */
function shapeFan(e: Shape, segments: number, grow = 0, island?: Shape): BufferGeometry {
  if (island) return shapeRingFan(e, island, segments);
  const positions = [0, 0, 0];
  const uvs = [0, 0];
  for (let i = 0; i < segments; i++) {
    const p = shapePoint(e, (i / segments) * Math.PI * 2, grow);
    positions.push(p.x - e.x, -(p.z - e.z), 0);
    uvs.push((p.x - e.x) / 6, -(p.z - e.z) / 6);
  }
  const index: number[] = [];
  // Turning the other way round than the shape, since local y is minus z.
  for (let i = 0; i < segments; i++) index.push(0, 1 + ((i + 1) % segments), 1 + i);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** The water round an island: a ring from the island's edge out to the pond's, as `shapeFan`. */
function shapeRingFan(e: Shape, island: Shape, segments: number): BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    for (const sh of [e, island]) {
      const p = shapePoint(sh, a);
      positions.push(p.x - e.x, -(p.z - e.z), 0);
      uvs.push((p.x - e.x) / 6, -(p.z - e.z) / 6);
    }
  }
  for (let i = 0; i < segments; i++) {
    const j = (i + 1) % segments;
    const [o0, i0, o1, i1] = [i * 2, i * 2 + 1, j * 2, j * 2 + 1];
    // Turning the other way round than the shape, since local y is minus z.
    index.push(o0, o1, i0, i0, o1, i1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A thin ring on a shape's outline between two scales of it, for a `flat()` mesh at its centre. */
function shapeBand(e: Shape, inner: number, outer: number, segments = 48): BufferGeometry {
  const positions: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const p = shapePoint(e, (i / segments) * Math.PI * 2);
    for (const k of [inner, outer]) positions.push((p.x - e.x) * k, -(p.z - e.z) * k, 0);
    if (i > 0) {
      const a = (i - 1) * 2;
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** The water in a pond: a reflecting `Water` (high) or a glossy physical plane with moving ripples. */
function pondWater(
  e: Shape,
  look: Look,
  island?: Shape,
): { mesh: Mesh; update: (t: number) => void; materials: Material[] } {
  const mirror = look.settings.water === 'mirror' && look.assets.water;
  const geometry = shapeFan(e, 56, 0, island);
  if (mirror) {
    const water = new Water(geometry, {
      textureWidth: 512,
      textureHeight: 512,
      waterNormals: look.assets.water!,
      sunDirection: look.sun.clone(),
      sunColor: 0xffffff,
      waterColor: 0x1f4f5a,
      distortionScale: 1.6,
      alpha: 1,
      fog: true,
    });
    water.material.uniforms['size'].value = 6;
    water.rotation.x = -Math.PI / 2;
    water.position.set(e.x, -POND_DEPTH, e.z);
    return {
      mesh: water,
      update: (t) => {
        water.material.uniforms['time'].value = t * 0.5;
      },
      materials: [water.material],
    };
  }
  const normals = look.assets.water;
  const offA = new Vector2();
  const offB = new Vector2();
  const material = new MeshPhysicalMaterial({
    color: 0x1d4a55,
    roughness: 0.04,
    metalness: 0,
    normalMap: normals,
    clearcoat: 0.3,
  });
  material.normalScale.set(0.35, 0.35);
  if (normals) {
    material.customProgramCacheKey = () => 'fore-water';
    material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
      shader.uniforms.uOffA = { value: offA };
      shader.uniforms.uOffB = { value: offB };
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'uniform vec2 uOffA;\nuniform vec2 uOffB;\nvoid main() {')
        .replace(
          '#include <normal_fragment_maps>',
          `#ifdef USE_NORMALMAP_TANGENTSPACE
            vec3 mapN = (texture2D(normalMap, vNormalMapUv + uOffA).xyz + texture2D(normalMap, vNormalMapUv * 0.8 + uOffB).xyz) - 1.0;
            mapN.xy *= normalScale;
            normal = normalize(tbn * mapN);
          #endif`,
        );
    };
  }
  const mesh = flat(geometry, material, -POND_DEPTH);
  mesh.position.set(e.x, -POND_DEPTH, e.z);
  return {
    mesh,
    update: (t) => {
      // Two ripple layers drift opposite ways (0.012 and -0.009 tiles a second).
      offA.set(0.012 * t, 0.012 * t);
      offB.set(-0.009 * t, 0.009 * t);
    },
    materials: [material],
  };
}

/** A rock: an icosahedron (detail 2) with its points pushed in and out by seeded wobble. */
function rockGeometry(): BufferGeometry {
  const g = new IcosahedronGeometry(1, 2);
  const pos = g.getAttribute('position');
  const out: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Depends on the direction only, so the points shared by faces move together.
    const k =
      1 +
      0.16 * Math.sin(3.1 * x + 1.7 * y + 0.4) +
      0.11 * Math.sin(5.3 * y - 2.1 * z + 1.3) +
      0.07 * Math.sin(7.7 * z + 2.3 * x - 0.8);
    out.push(x * k, y * k, z * k);
  }
  g.setAttribute('position', new Float32BufferAttribute(out, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * The tee box: a top face at `height` (plus a hair so it stays above the rough) and, when it is
 * raised, four sides sloping down to grade over TEE_SLOPE yd. Turned to the first heading.
 */
function teeGeometry(h: Hole, heading: number, tile: number): BufferGeometry {
  const t = h.tee;
  const at = (across: number, along: number, y: number) => {
    const x = Math.cos(heading) * across + Math.sin(heading) * along;
    const z = -Math.sin(heading) * across + Math.cos(heading) * along;
    return [x, y, z] as const;
  };
  const a0 = -t.back;
  const a1 = t.d - t.back;
  const w = t.w / 2;
  const top = LAYER_LIFT.tee + t.height;
  const positions: number[] = [];
  const index: number[] = [];
  const quad = (p: readonly (readonly [number, number, number])[]) => {
    const base = positions.length / 3;
    for (const v of p) positions.push(...v);
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  quad([at(-w, a0, top), at(w, a0, top), at(w, a1, top), at(-w, a1, top)]);
  if (t.height > 0) {
    const out = TEE_SLOPE;
    const foot = 0.05;
    quad([
      at(-w - out, a0 - out, foot),
      at(w + out, a0 - out, foot),
      at(w, a0, top),
      at(-w, a0, top),
    ]);
    quad([
      at(w + out, a0 - out, foot),
      at(w + out, a1 + out, foot),
      at(w, a1, top),
      at(w, a0, top),
    ]);
    quad([
      at(w + out, a1 + out, foot),
      at(-w - out, a1 + out, foot),
      at(-w, a1, top),
      at(w, a1, top),
    ]);
    quad([
      at(-w - out, a1 + out, foot),
      at(-w - out, a0 - out, foot),
      at(-w, a0, top),
      at(-w, a1, top),
    ]);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  const uv: number[] = [];
  for (let i = 0; i < positions.length; i += 3)
    uv.push(positions[i] / tile, positions[i + 2] / tile);
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  // Every face up: flip any triangle that points down.
  const pos = g.getAttribute('position');
  const idx = g.index!;
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i);
    const b = idx.getX(i + 1);
    const c = idx.getX(i + 2);
    const ux = pos.getX(b) - pos.getX(a);
    const uz = pos.getZ(b) - pos.getZ(a);
    const vx = pos.getX(c) - pos.getX(a);
    const vz = pos.getZ(c) - pos.getZ(a);
    if (uz * vx - ux * vz < 0) {
      idx.setX(i + 1, c);
      idx.setX(i + 2, b);
    }
  }
  g.computeVertexNormals();
  return g;
}

/** A box of `size` (x across, y up, z along) from `a` to `b`, standing on its own length. */
function beam(a: Vector3, b: Vector3, width: number, thick: number): BufferGeometry {
  const len = a.distanceTo(b);
  const g = new BoxGeometry(width, thick, len);
  const o = new Object3D();
  o.position.copy(a).add(b).multiplyScalar(0.5);
  o.lookAt(b);
  o.updateMatrix();
  g.applyMatrix4(o.matrix);
  return g;
}

/**
 * A footbridge along a run of path points: a deck of boxes 0.3 yd wider than the path whose ends
 * ramp down onto the banks, and a low rail (posts every 2 yd and at both ends, one top rail) on
 * each side. Returns the deck and the rails, each one merged geometry.
 */
export function buildBridge(
  h: Hole,
  points: { x: number; z: number }[],
): { deck: BufferGeometry; rails: BufferGeometry } {
  const DECK_Y = 0.22;
  const RAMP = 0.6;
  const THICK = 0.12;
  const last = points.length - 1;
  // Deck centre points: the run's own, plus one 0.6 yd in from each end, which is where the ramp
  // down to the bank ends.
  const along = (a: { x: number; z: number }, b: { x: number; z: number }, d: number) => {
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: a.x + ((b.x - a.x) / len) * d, z: a.z + ((b.z - a.z) / len) * d };
  };
  const chain = [
    points[0],
    along(points[0], points[1], RAMP),
    ...points.slice(1, last),
    along(points[last], points[last - 1], RAMP),
    points[last],
  ];
  const posts = new Set([0, chain.length - 1]);
  for (let i = 2; i < chain.length - 2; i++) posts.add(i);
  const top = chain.map((p, i) => {
    const bank = i === 0 || i === chain.length - 1;
    return new Vector3(p.x, bank ? groundY(h, p.x, p.z) + 0.04 : DECK_Y, p.z);
  });
  const deckParts: BufferGeometry[] = [];
  for (let i = 1; i < top.length; i++) {
    // The deck's top surface runs through `top`; its box hangs half a plank under it.
    const a = top[i - 1].clone().setY(top[i - 1].y - THICK / 2);
    const b = top[i].clone().setY(top[i].y - THICK / 2);
    deckParts.push(beam(a, b, PATH_WIDTH + 0.3, THICK));
  }
  const railParts: BufferGeometry[] = [];
  for (const sign of [-1, 1]) {
    const lateral = (i: number) => {
      const a = chain[Math.max(i - 1, 0)];
      const b = chain[Math.min(i + 1, chain.length - 1)];
      const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const off = (PATH_WIDTH / 2 + 0.1) * sign;
      return { x: (-(b.z - a.z) / len) * off, z: ((b.x - a.x) / len) * off };
    };
    const railTop: Vector3[] = [];
    chain.forEach((p, i) => {
      const l = lateral(i);
      const base = top[i];
      railTop.push(new Vector3(p.x + l.x, base.y + 0.8, p.z + l.z));
      if (!posts.has(i)) return;
      const post = new BoxGeometry(0.09, 0.8, 0.09);
      post.translate(p.x + l.x, base.y + 0.4, p.z + l.z);
      railParts.push(post);
    });
    for (let i = 1; i < railTop.length; i++) {
      railParts.push(beam(railTop[i - 1], railTop[i], 0.07, 0.07));
    }
  }
  const deck = mergeGeometries(deckParts);
  const rails = mergeGeometries(railParts);
  [...deckParts, ...railParts].forEach((g) => g.dispose());
  return { deck, rails };
}

/**
 * Builds one hole's ground, hazards, scenery, tee and flag. Dispose it before building the next.
 * `look` is what the device can draw (tier, loaded pictures, shadow map); the default is the
 * plain procedural look, which is what tests build.
 */
export function buildHole(h: Hole, look: Look = FALLBACK_LOOK): HoleScene {
  const object = new Group();
  const geometries: BufferGeometry[] = [];
  const materials: Material[] = [];
  const rand = seededRandom(Math.round(h.length * 13 + h.pin.x * 101 + 3));
  const shadows = look.shadows;
  const own = <T extends Mesh | InstancedMesh>(mesh: T, ground = false): T => {
    geometries.push(mesh.geometry);
    materials.push(mesh.material as Material);
    mesh.receiveShadow = ground && shadows;
    if (ground) mesh.renderOrder = groundOrder(mesh.material as Material);
    object.add(mesh);
    return mesh;
  };
  const ownMaterial = <T extends Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  /** A turf layer: the kind's grass lifted `level` over the one below. */
  const cuts = hazardCuts(h);
  const keeps = hazardKeeps(h);
  const turf = (kind: TurfKind, level: number, open = true, mow = false) =>
    lift(turfMaterial(look, kind, open ? cuts : [], mow, open ? keeps : []), level);

  // The rough: one grid under everything, out to the foot of the hills, rolling into mounds.
  own(new Mesh(roughGeometry(h, turfTile(look, 'rough')), turfMaterial(look, 'rough')), true);

  // The fairway: a ribbon along the centre line; where it ends the rough begins. A second part
  // (past a crossing hazard) is its own ribbon.
  const tile = turfTile(look, 'fairway');
  const cutTile = turfTile(look, 'cut');
  for (const fw of [h.fairway, h.fairway2]) {
    if (!fw) continue;
    const fairway = own(
      new Mesh(
        fairwayRibbon(h, fw, ...(look.assets.grass ? ([tile, tile] as const) : ([12, 8] as const))),
        turf('fairway', 1, true, true),
      ),
      true,
    );
    fairway.position.y = LAYER_LIFT.fairway;
    // The first cut along both edges, a hair below the fairway.
    own(
      new Mesh(
        cutRibbons(
          h,
          fw,
          ...(look.assets.grass ? ([cutTile, cutTile] as const) : ([12, 8] as const)),
          LAYER_LIFT.cut,
        ),
        turf('cut', 0.5),
      ),
      true,
    ).name = 'cut';
  }

  // The green: crosshatch-mown, with a fringe and an apron of short grass round it.
  const fringeTile = turfTile(look, 'fringe');
  const apron = own(
    new Mesh(shapeDisc(h, h.green, APRON, LAYER_LIFT.apron, 56, fringeTile), turf('fringe', 1.3)),
    true,
  );
  apron.name = 'apron';
  // The first cut round the apron, a hair below it.
  own(
    new Mesh(
      shapeRing(h, h.green, APRON, APRON + FIRST_CUT, LAYER_LIFT.cut, 56, cutTile),
      turf('cut', 0.5),
    ),
    true,
  ).name = 'cut';
  const fringe = own(
    new Mesh(shapeDisc(h, h.green, FRINGE, LAYER_LIFT.fringe, 56, fringeTile), turf('fringe', 1.5)),
    true,
  );
  fringe.name = 'fringe';
  const green = own(
    new Mesh(
      shapeDisc(h, h.green, 0, LAYER_LIFT.green, 56, turfTile(look, 'green')),
      turf('green', 2),
    ),
    true,
  );
  green.name = 'green';

  // Hazards: sunken bunkers with a grass lip; ponds below their banks, with a ripple.
  const ripples: { mesh: Mesh; material: MeshBasicMaterial; at: Shape; phase: number }[] = [];
  const waters: { update: (t: number) => void }[] = [];
  const reeds: { x: number; z: number; tilt: number; size: number }[] = [];
  const mud = ownMaterial(new MeshStandardMaterial({ color: 0x4a3d2a, roughness: 0.4 }));
  for (const hz of h.hazards) {
    const e = hz.at;
    if (hz.kind === 'sand') {
      // The dish below grade, then a lip that rises a little and drops steeply into the sand.
      own(
        new Mesh(
          dish(e, (x, z) => groundY(h, x, z), SAND_TILE),
          sandMaterial(look),
        ),
        true,
      );
      const lip = [
        [-0.1, 0],
        [0.1, 0.07],
        [0.35, 0.07],
        [0.7, 0],
      ] as const;
      own(new Mesh(profileRing(e, lip, 2.5), turf('fringe', 2.6, false)), true);
    } else {
      // The bank slopes from grade into the water; the lowest 0.8 yd is wet mud.
      const slope = BANK_OFFSETS.map((o) => [o, bankY(o)] as const);
      const wet = [[-0.1, -POND_DEPTH - 0.02] as const, ...slope.filter(([o]) => o <= MUD_WIDTH)];
      own(new Mesh(profileRing(e, wet, 2.5), mud), true);
      const dry = slope.filter(([o]) => o >= MUD_WIDTH);
      own(new Mesh(profileRing(e, dry, 2.5), turf('rough', 1, false)), true);
      const water = pondWater(e, look, hz.island);
      geometries.push(water.mesh.geometry);
      materials.push(...water.materials);
      water.mesh.receiveShadow = false;
      object.add(water.mesh);
      waters.push(water);
      for (let k = 0; k < 2; k++) {
        const material = new MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.4,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -4.5,
          polygonOffsetUnits: -4.5,
        });
        const ring = own(flat(shapeBand(e, 0.86, 0.9), material, -POND_DEPTH + 0.01));
        ring.position.set(e.x, -POND_DEPTH + 0.01, e.z);
        ripples.push({ mesh: ring, material, at: e, phase: k * 0.5 });
      }
      if (hz.island) {
        // The island's own bank, the pond's mirrored inwards: it slopes down into the water.
        const inward = BANK_OFFSETS.map((o) => [-o, bankY(o)] as const).reverse();
        const wetIn = [
          ...inward.filter(([o]) => -o <= MUD_WIDTH),
          [0.1, -POND_DEPTH - 0.02] as const,
        ];
        own(new Mesh(profileRing(hz.island, wetIn, 2.5), mud), true);
        const dryIn = inward.filter(([o]) => -o >= MUD_WIDTH);
        own(new Mesh(profileRing(hz.island, dryIn, 2.5), turf('rough', 1, false)), true);
        // The island's dry ground, cut by the bunkers only (the rough grid is open over the pond).
        const sand = h.hazards
          .filter((x) => x.kind === 'sand')
          .map((x) => grown(x.at, CUT_OUT.sand));
        own(
          new Mesh(
            shapeDisc(h, grown(hz.island, -SHORE), 0, 0, 56, turfTile(look, 'rough')),
            turfMaterial(look, 'rough', sand),
          ),
          true,
        );
      }
      const clumps = 6 + Math.floor(rand() * 5);
      for (let c = 0; c < clumps; c++) {
        const a = rand() * Math.PI * 2;
        for (let r = 0; r < 4; r++) {
          reeds.push({
            x: shapePoint(e, a, 0.5).x + (rand() - 0.5) * 0.7,
            z: shapePoint(e, a, 0.5).z + (rand() - 0.5) * 0.7,
            tilt: (rand() - 0.5) * 0.3,
            size: 0.8 + rand() * 0.7,
          });
        }
      }
    }
  }
  const dummy = new Object3D();
  if (reeds.length > 0) {
    const reedMesh = own(
      new InstancedMesh(
        new ConeGeometry(0.05, 1.1, 4).translate(0, 0.55, 0),
        new MeshStandardMaterial({ color: 0x5f8a3a, roughness: 0.9 }),
        reeds.length,
      ),
    );
    reeds.forEach((r, i) => {
      dummy.position.set(r.x, groundY(h, r.x, r.z), r.z);
      dummy.rotation.set(r.tilt, 0, -r.tilt);
      dummy.scale.set(1, r.size, 1);
      dummy.updateMatrix();
      reedMesh.setMatrixAt(i, dummy.matrix);
    });
    reedMesh.frustumCulled = false;
  }

  // The cart path: one winding ribbon of grey concrete on a worn grass edge, with a footbridge
  // wherever it crosses water.
  const scenery = placeScenery(h);
  const runs = cartPathOf(h);
  const pathRuns = runs.filter((run) => !run.bridge);
  if (pathRuns.length > 0) {
    const onGround = (x: number, z: number) => groundY(h, x, z) + 0.03;
    // The worn edge, under the concrete.
    const edge = own(
      new Mesh(
        mergeGeometries(
          pathRuns.map((run) => strip(run.points, PATH_WIDTH + 2 * PATH_EDGE, onGround)),
        ),
        lift(new MeshStandardMaterial({ color: 0x7c8250, roughness: 1 }), 0.6),
      ),
      true,
    );
    edge.name = 'path-edge';
    // Grey concrete: the sand's grain, faint, gives it a surface.
    const pathGeometry = mergeGeometries(
      pathRuns.map((run) => strip(run.points, PATH_WIDTH, onGround)),
    );
    const at = pathGeometry.getAttribute('position');
    const uv = new Float32Array(at.count * 2);
    for (let i = 0; i < at.count; i++) {
      uv[i * 2] = at.getX(i) / SAND_TILE;
      uv[i * 2 + 1] = at.getZ(i) / SAND_TILE;
    }
    pathGeometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    const concrete = lift(
      new MeshStandardMaterial({
        color: 0xa19d94,
        roughness: 0.9,
        metalness: 0,
        normalMap: look.assets.sand?.normal ?? null,
      }),
      0.8,
    );
    concrete.normalScale.set(0.3, 0.3);
    own(new Mesh(pathGeometry, concrete), true).name = 'path';
  }
  const bridges = runs.filter((run) => run.bridge);
  if (bridges.length > 0) {
    const bark = look.assets.trees;
    const deckWood = ownMaterial(
      new MeshStandardMaterial({
        color: bark ? 0xffffff : 0x8c6b48,
        map: bark?.barkColor ?? null,
        roughness: 0.85,
      }),
    );
    const railWood = ownMaterial(new MeshStandardMaterial({ color: 0x6e5236, roughness: 0.85 }));
    for (const run of bridges) {
      const { deck, rails } = buildBridge(h, run.points);
      for (const [g, m] of [
        [deck, deckWood],
        [rails, railWood],
      ] as const) {
        geometries.push(g);
        const mesh = new Mesh(g, m);
        mesh.castShadow = shadows;
        mesh.receiveShadow = shadows;
        mesh.name = 'bridge';
        object.add(mesh);
      }
    }
  }

  // The tee: a mown box (raised by `h.tee.height`, with sloped sides), two tee blocks, a ball
  // washer and a bench (the yardage sign is a prop).
  const teeTile = turfTile(look, 'tee');
  const heading = pathOf(h)[0].heading;
  /** A world point from yards across (+x side) and along the first heading from the ball spot. */
  const teeAt = (across: number, along: number) => ({
    x: Math.cos(heading) * across + Math.sin(heading) * along,
    z: -Math.sin(heading) * across + Math.cos(heading) * along,
  });
  own(new Mesh(teeGeometry(h, heading, teeTile), turf('tee', 2)), true);
  const block = ownMaterial(new MeshStandardMaterial({ color: 0x9a9a9a, roughness: 0.6 }));
  const bark = look.assets.trees;
  const wood = ownMaterial(
    new MeshStandardMaterial({
      color: bark ? 0xffffff : 0x6b4a2b,
      map: bark?.barkColor ?? null,
      normalMap: bark?.barkNormal ?? null,
      roughness: 0.6,
    }),
  );
  const white = ownMaterial(new MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.6 }));
  const green2 = ownMaterial(new MeshStandardMaterial({ color: 0x2f5f3a, roughness: 0.6 }));
  /** A tee prop at (across, along) standing on the ground there, turned `yaw` off the heading. */
  const prop = (
    g: BufferGeometry,
    m: Material,
    across: number,
    y: number,
    along: number,
    yaw = 0,
  ) => {
    geometries.push(g);
    const mesh = new Mesh(g, m);
    const p = teeAt(across, along);
    mesh.position.set(p.x, groundY(h, p.x, p.z) + y, p.z);
    mesh.rotation.y = heading + yaw;
    mesh.castShadow = shadows;
    object.add(mesh);
  };
  // The tee blocks sit at the front corners, the washer and bench just off the −x side.
  const reachX = h.tee.w / 2;
  for (const side of [-1, 1]) {
    prop(new SphereGeometry(0.2, 10, 8), block, side * (reachX - 0.6), 0.25, 0.4);
  }
  prop(new CylinderGeometry(0.13, 0.15, 1, 8), green2, -(reachX + 1.5), 0.58, 2.4);
  prop(new BoxGeometry(0.34, 0.12, 0.34), white, -(reachX + 1.5), 1.14, 2.4);
  prop(new BoxGeometry(1.6, 0.08, 0.5), wood, -(reachX + 2.6), 0.5, -2.4, 0.3);
  prop(new BoxGeometry(1.6, 0.45, 0.06), wood, -(reachX + 2.65), 0.8, -2.6, 0.3);
  for (const s of [-0.65, 0.65]) {
    prop(
      new BoxGeometry(0.08, 0.46, 0.4),
      wood,
      -(reachX + 2.6) + s * Math.cos(0.3),
      0.27,
      -2.4 - s * Math.sin(0.3),
      0.3,
    );
  }

  // Distance markers across the fairway: 150 yd (white) and 100 yd (yellow) from the pin, with a
  // post on each edge so they read from the tee.
  const pinS = lineFrame(h, h.pin.x, h.pin.z).s;
  for (const [yd, color] of MARKERS) {
    const s = pinS - yd;
    const edges = fairwayEdges(h, s);
    if (s < 30 || !edges) continue;
    const [right, left] = edges;
    const route = linePoint(h, s);
    const at = lineFrame(h, route.x, route.z);
    const c = linePoint(h, s, (left + right) / 2);
    const stripe = own(
      flat(new PlaneGeometry(left - right, 0.7), cutOut(paint(color, 2.5, 0.6), cuts, keeps), 0.07),
      true,
    );
    stripe.rotation.order = 'YXZ';
    stripe.rotation.y = at.heading;
    stripe.position.set(c.x, groundY(h, c.x, c.z) + 0.07, c.z);
    for (const side of [-1, 1]) {
      const post = own(
        new Mesh(
          new CylinderGeometry(0.2, 0.2, 1.6, 8),
          new MeshStandardMaterial({ color, roughness: 0.6 }),
        ),
      );
      post.castShadow = shadows;
      const p = linePoint(h, s, side < 0 ? right - 0.6 : left + 0.6);
      post.position.set(p.x, groundY(h, p.x, p.z) + 0.8, p.z);
    }
  }

  // Trees: the gameplay trees (oak and pine in turn, exactly as tall as the flight check says),
  // then the scenery trees (a share of them on the lower tiers). Bushes, rocks and flowers are
  // instanced too. Everything stands on the ground's height.
  // Park trees spread wider than the old cartoon crowns: a full, rounded oak.
  const fuller = (t: { species: 'pine' | 'oak' | 'birch'; r: number }) =>
    t.r * (t.species === 'oak' ? 1.3 : t.species === 'birch' ? 1.2 : 1.1);
  const share = look.settings.sceneryShare;
  const keep = (i: number) => (i * 0.6180339887) % 1 < share;
  const placements: TreePlacement[] = h.trees.map((tr, i) => ({
    x: tr.x,
    y: groundY(h, tr.x, tr.z),
    z: tr.z,
    r: tr.r,
    height: TREE_HEIGHT,
    species: i % 2 === 0 ? 'oak' : 'pine',
    yaw: rand() * Math.PI * 2,
  }));
  // On low and medium the scenery and woods trees are crossed cards of a baked picture.
  const cards = look.settings.farTrees === 'cards';
  const far: TreePlacement[] = [];
  scenery.trees.forEach((t, i) => {
    if (keep(i)) (cards ? far : placements).push({ ...t, r: fuller(t), y: groundY(h, t.x, t.z) });
  });
  // The woods line: far trees with a third of the cards (or cards of a picture).
  scenery.woods.forEach((t, i) => {
    if (keep(i)) {
      const tree = { ...t, r: fuller(t), y: groundY(h, t.x, t.z), share: 0.33, blob: false };
      (cards ? far : placements).push(tree);
    }
  });
  // Bushes are leaf cards like the trees' crowns, standing right on the ground.
  scenery.bushes
    .filter((_, i) => keep(i))
    .forEach((b, i) => {
      placements.push({
        x: b.x,
        y: groundY(h, b.x, b.z),
        z: b.z,
        species: 'bush',
        r: b.r,
        height: b.r * 1.9,
        yaw: i,
        blob: false,
      });
    });
  const treeLayer = buildTreeLayer(placements, look);
  object.add(treeLayer.object);
  const farLayer = far.length > 0 ? buildImpostorLayer(far, look.impostors, look) : null;
  if (farLayer) object.add(farLayer.object);

  const tint = new Color();
  if (scenery.rocks.length > 0) {
    const sand = look.assets.sand;
    const rocks = own(
      new InstancedMesh(
        rockGeometry(),
        new MeshStandardMaterial({
          color: 0x8b8680,
          map: sand?.color ?? null,
          normalMap: sand?.normal ?? null,
          roughness: 0.9,
          metalness: 0,
        }),
        scenery.rocks.length,
      ),
    );
    rocks.castShadow = shadows;
    scenery.rocks.forEach((r, i) => {
      dummy.position.set(r.x, groundY(h, r.x, r.z) + r.r * 0.25, r.z);
      dummy.rotation.set(0.2, r.yaw, 0.15);
      dummy.scale.set(r.r, r.r * 0.6, r.r * 0.85);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
      const k = 0.88 + (((i * 5) % 7) / 7) * 0.24;
      rocks.setColorAt(i, tint.setRGB(k, k, k));
    });
    rocks.frustumCulled = false;
  }
  // Flowers: small, and half as many as there were.
  const flowerList = scenery.flowers.filter((_, i) => i % 2 === 0);
  if (flowerList.length > 0) {
    const flowers = own(
      new InstancedMesh(
        new PlaneGeometry(0.2, 0.2).rotateX(-Math.PI / 2),
        new MeshStandardMaterial({ color: 0xffffff, side: DoubleSide, roughness: 0.8 }),
        flowerList.length,
      ),
    );
    flowerList.forEach((f, i) => {
      dummy.position.set(f.x, groundY(h, f.x, f.z) + 0.13, f.z);
      dummy.rotation.set(0, i * 2.4, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      flowers.setMatrixAt(i, dummy.matrix);
      flowers.setColorAt(i, tint.setHex(f.color));
    });
    flowers.frustumCulled = false;
  }

  // Tufts of tall grass in the far rough, and the built things (clubhouse, sign, sprinklers).
  const tufts = buildTufts(h, look.settings.tufts);
  if (tufts.mesh) {
    tufts.mesh.receiveShadow = shadows;
    object.add(tufts.mesh);
  }
  const props = buildProps(h, look);
  object.add(props.object);

  const hills = buildHills(h, look);
  object.add(hills.object);

  // The flag: a thin pole, a two-sided cloth that waves, and a true-size cup with a white rim.
  const pole = own(
    new Mesh(
      new CylinderGeometry(0.015, 0.015, POLE_H, 8),
      new MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.6 }),
    ),
  );
  const pinY = groundY(h, h.pin.x, h.pin.z);
  pole.position.set(h.pin.x, pinY + POLE_H / 2, h.pin.z);
  pole.castShadow = shadows;
  const cloth = own(
    new Mesh(
      new PlaneGeometry(CLOTH_W, CLOTH_H),
      new MeshStandardMaterial({ color: 0xff3d3d, side: DoubleSide, roughness: 0.8 }),
    ),
  );
  cloth.geometry.translate(CLOTH_W / 2, 0, 0);
  cloth.position.set(h.pin.x, pinY + POLE_H - CLOTH_H / 2 - 0.02, h.pin.z);
  cloth.castShadow = shadows;
  const pin = { x: h.pin.x, z: h.pin.z };
  const cup = own(
    ellipse({ ...pin, rx: CUP_VISUAL_R, rz: CUP_VISUAL_R }, paint(0x1b1b1b, 5), pinY + 0.14),
  );
  cup.name = 'cup';
  const rim = own(flat(new RingGeometry(0.07, 0.09, 24), paint(0xffffff, 5.5), 0.145));
  rim.position.set(pin.x, pinY + 0.145, pin.z);
  rim.name = 'rim';
  // The white cup liner, just inside the cup's edge.
  const liner = own(flat(new RingGeometry(0.044, 0.056, 24), paint(0xffffff, 5.2), 0.147));
  liner.position.set(pin.x, pinY + 0.147, pin.z);
  liner.name = 'liner';
  const flashMaterial = new MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.55,
    side: DoubleSide,
    depthTest: false,
    depthWrite: false,
  });
  // Draped on the green (each vertex on the grass) so it never floats off a rolling green.
  const flashRing = new RingGeometry(FLASH_R - 0.1, FLASH_R, 40).rotateX(-Math.PI / 2);
  const flashPos = flashRing.getAttribute('position');
  for (let i = 0; i < flashPos.count; i++) {
    const x = pin.x + flashPos.getX(i);
    const z = pin.z + flashPos.getZ(i);
    flashPos.setXYZ(i, x, groundY(h, x, z) + LAYER_LIFT.green + 0.02, z);
  }
  flashRing.computeBoundingSphere();
  const flash = own(new Mesh(flashRing, flashMaterial));
  flash.renderOrder = 7;
  flash.name = 'flash';
  flash.visible = false;

  litTree(look.csm, object);

  return {
    object,
    update(t) {
      // The cloth swings about the pole.
      cloth.rotation.y = Math.sin(t * 3) * 0.3 + Math.sin(t * 7.3) * 0.08;
      flashMaterial.opacity = 0.55 + 0.25 * Math.sin(t * 2 * Math.PI * 1.2);
      // Two rings grow 1 to 1.15 times the pond twice a second... once every two seconds each.
      for (const r of ripples) {
        const p = (t * 0.5 + r.phase) % 1;
        const s = 1 + 0.15 * p;
        r.mesh.scale.set(s, s, 1);
        r.material.opacity = 0.4 * (1 - p);
      }
      waters.forEach((w) => w.update(t));
      treeLayer.update(t);
      farLayer?.update(t);
      tufts.update(t);
    },
    setCupAid(on) {
      flash.visible = on;
    },
    dispose() {
      treeLayer.dispose();
      farLayer?.dispose();
      tufts.dispose();
      props.dispose();
      hills.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => {
        unlitMaterial(look.csm, m);
        m.dispose();
      });
      object.traverse(
        (o) => (o as InstancedMesh).isInstancedMesh && (o as InstancedMesh).dispose(),
      );
      disposeGroundTextures();
      object.clear();
      object.removeFromParent();
    },
  };
}
