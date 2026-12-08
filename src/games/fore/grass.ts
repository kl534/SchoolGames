export { BLADE_RANGE, bladeSpots, type Spot } from './blade-layout';

/**
 * Blades and tufts. The close blades are bent triangles scattered on the rough round the ball and
 * rebuilt for each shot from a seed; the tufts are clumps of tall fescue in the far rough. Both
 * sway in the vertex shader. The placements are pure (`bladeSpots`, `tuftSpots`).
 */
import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  Sphere,
  Vector3,
  type Material,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seededRandom } from '../../shared/random';
import { BLADE_RANGE, bladeLayout, type BladeLayout, type Spot } from './blade-layout';
import type { BladeRequest } from './blades-worker';
import { grown, inShape, linePoint, pathLength, type Hole } from './course';
import { clubhouseSite, CLUBHOUSE_CLEAR } from './scenery';
import { groundY } from './terrain';

export const TUFT_MIN_OFF = 66;
export const TUFT_MAX_OFF = 140;
const TUFT_HEIGHT: readonly [number, number] = [0.3, 0.6];

/** True when a hazard (a little inflated) is at (x, z). */
const busy = (h: Hole, x: number, z: number, room: number) =>
  h.hazards.some(
    (hz) =>
      inShape(grown(hz.at, room), x, z) && !(hz.island && inShape(grown(hz.island, -room), x, z)),
  );

/** `count` tuft spots, `TUFT_MIN_OFF` to `TUFT_MAX_OFF` off the centre line, clear of hazards. */
export function tuftSpots(h: Hole, count: number, seed = 1): Spot[] {
  const rand = seededRandom(seed + Math.round(h.length * 7 + h.pin.x * 13));
  const house = clubhouseSite(h);
  const spots: Spot[] = [];
  for (let tries = 0; spots.length < count && tries < count * 3; tries++) {
    const s = -40 + rand() * (pathLength(h) + 130);
    const off = TUFT_MIN_OFF + (TUFT_MAX_OFF - TUFT_MIN_OFF) * rand();
    const { x, z } = linePoint(h, s, (rand() < 0.5 ? -1 : 1) * off);
    const yaw = rand() * Math.PI * 2;
    const height = TUFT_HEIGHT[0] + (TUFT_HEIGHT[1] - TUFT_HEIGHT[0]) * rand();
    const mix = rand();
    if (busy(h, x, z, 3)) continue;
    if (house && Math.hypot(x - house.x, z - house.z) < CLUBHOUSE_CLEAR) continue;
    spots.push({ x, z, yaw, height, mix });
  }
  return spots;
}

/**
 * Makes `material` move its vertices with `glsl` (which may use `uTime` and `swayPhase`, a number
 * from the instance's place in the world). The hook runs after any hook the material already has.
 */
export function swayMaterial<T extends Material>(
  material: T,
  time: { value: number },
  glsl: string,
  key: string,
): T {
  const own = material.onBeforeCompile;
  const baseKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${baseKey()}-${key}`;
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms, renderer) => {
    own.call(material, shader, renderer);
    shader.uniforms.uTime = time;
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'uniform float uTime;\nvoid main() {')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 swayBase = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        #else
          vec3 swayBase = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        #endif
        float swayPhase = swayBase.x * 0.7 + swayBase.z * 0.9;
        ${glsl}`,
      );
  };
  return material;
}

/** A blade as a triangle `unit` tall: its tip leans over, its foot is darker. */
function bladeGeometry(): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute(
    'position',
    new Float32BufferAttribute([-0.07, 0, 0, 0.07, 0, 0, 0.3, 1, 0.05], 3),
  );
  g.setAttribute('normal', new Float32BufferAttribute([0, 0.3, 1, 0, 0.3, 1, 0, 0.3, 1], 3));
  g.setAttribute(
    'color',
    new Float32BufferAttribute([0.55, 0.55, 0.55, 0.55, 0.55, 0.55, 1, 1, 1], 3),
  );
  return g;
}

/** A clump of 12 blades fanning out from the middle, 1 yard tall at scale 1. */
function tuftGeometry(): BufferGeometry {
  const rand = seededRandom(5);
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + rand() * 0.4;
    const lean = 0.1 + rand() * 0.45;
    const h = 0.7 + rand() * 0.3;
    const w = 0.05 + rand() * 0.03;
    const g = new BufferGeometry();
    g.setAttribute(
      'position',
      new Float32BufferAttribute([-w, 0, 0, w, 0, 0, lean * 0.35, h, lean * 0.12], 3),
    );
    g.setAttribute('normal', new Float32BufferAttribute([0, 0.4, 1, 0, 0.4, 1, 0, 0.4, 1], 3));
    g.setAttribute('color', new Float32BufferAttribute([0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 1], 3));
    g.rotateY(a);
    // Lean the blade outwards, more towards its tip.
    const pos = g.getAttribute('position');
    for (let k = 0; k < pos.count; k++) {
      const y = pos.getY(k);
      const out = lean * y;
      pos.setXYZ(k, pos.getX(k) + Math.cos(a) * out, y, pos.getZ(k) + Math.sin(a) * out);
    }
    parts.push(g);
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  return merged;
}

const lerpColour = (out: Color, a: Color, b: Color, k: number) => out.copy(a).lerp(b, k);

export interface Tufts {
  mesh: InstancedMesh | null;
  update(t: number): void;
  dispose(): void;
}

/** The tall fescue clumps of one hole (`count` of them), standing on the ground height. */
export function buildTufts(h: Hole, count: number): Tufts {
  const spots = tuftSpots(h, count);
  if (spots.length === 0) return { mesh: null, update() {}, dispose() {} };
  const time = { value: 0 };
  const geometry = tuftGeometry();
  const material = swayMaterial(
    new MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      side: DoubleSide,
      roughness: 0.9,
    }),
    time,
    'transformed.x += sin(uTime * 2.2 + swayPhase) * 0.09 * position.y;\n transformed.z += cos(uTime * 1.7 + swayPhase * 1.3) * 0.06 * position.y;',
    'tuft',
  );
  const mesh = new InstancedMesh(geometry, material, spots.length);
  const dummy = new Object3D();
  const a = new Color(0xb8b06a);
  const b = new Color(0x8f9a52);
  const colour = new Color();
  spots.forEach((s, i) => {
    dummy.position.set(s.x, groundY(h, s.x, s.z), s.z);
    dummy.rotation.set(0, s.yaw, 0);
    dummy.scale.setScalar(s.height);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, lerpColour(colour, a, b, s.mix));
  });
  mesh.frustumCulled = false;
  return {
    mesh,
    update: (t) => (time.value = t),
    dispose() {
      mesh.removeFromParent();
      mesh.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}

export interface Blades {
  object: Group;
  /**
   * Starts laying out the blades of hole `hole` (its index) round `at` on the worker, so a later
   * `rebuild` with the same spot and seed finds them ready (call as soon as the next spot is known).
   */
  prepare(hole: number, at: { x: number; z: number }, seed: number, count: number): void;
  /**
   * Regrows the blades round `at` (call once per shot): at once from a prepared layout, else when
   * the worker has it (no blades show meanwhile), else here if there is no worker. At most `count`.
   */
  rebuild(hole: number, at: { x: number; z: number }, seed: number, count: number): void;
  update(t: number): void;
  dispose(): void;
}

/** Laid-out spots kept for later rebuilds (the next lie, and the next tee after a holed ball). */
const KEEP_LAYOUTS = 4;

/** The close blades round the ball: one instanced mesh of up to `count` (0: none at all). */
export function createBlades(count: number, holes: readonly Hole[]): Blades {
  const object = new Group();
  if (count <= 0) {
    return {
      object,
      prepare() {},
      rebuild() {},
      update() {},
      dispose: () => object.removeFromParent(),
    };
  }
  const time = { value: 0 };
  const geometry = bladeGeometry();
  const material = swayMaterial(
    new MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      side: DoubleSide,
      roughness: 0.85,
    }),
    time,
    'transformed.x += sin(uTime * 2.6 + swayPhase * 3.0) * 0.18 * position.y;',
    'blade',
  );
  const mesh = new InstancedMesh(geometry, material, count);
  // Culled as one disc round the ball (set at each rebuild), so a view of the green or of the
  // ball in flight skips all of them.
  mesh.boundingSphere = new Sphere(new Vector3(), 0);
  mesh.count = 0;
  // Made now so the colour buffer has its full size from the first upload.
  mesh.setColorAt(0, new Color());
  object.add(mesh);
  const a = new Color(0x5d7f3c);
  const b = new Color(0x7c9a4a);
  const rgbA: [number, number, number] = [a.r, a.g, a.b];
  const rgbB: [number, number, number] = [b.r, b.g, b.b];

  const keyOf = (hole: number, at: { x: number; z: number }, seed: number, n: number) =>
    `${hole}:${at.x},${at.z}:${seed}:${n}`;
  /** Finished layouts by key, oldest first. */
  const ready = new Map<string, BladeLayout>();
  const asked = new Set<string>();
  /** The layout the mesh should show (applied when it arrives) and what it is for. */
  let wanted = '';
  let wantedFor: { hole: number; at: { x: number; z: number }; seed: number; n: number } | null =
    null;
  const layOutHere = (
    key: string,
    hole: number,
    at: { x: number; z: number },
    seed: number,
    n: number,
  ) => {
    const layout = bladeLayout(holes[hole], at, n, seed, rgbA, rgbB);
    keep(key, layout);
    show(layout);
  };

  const show = (layout: BladeLayout) => {
    const n = Math.min(layout.count, count);
    mesh.instanceMatrix.array.set(layout.matrices.subarray(0, n * 16));
    mesh.instanceColor!.array.set(layout.colours.subarray(0, n * 3));
    mesh.count = n;
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.addUpdateRange(0, n * 16);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.clearUpdateRanges();
    mesh.instanceColor!.addUpdateRange(0, n * 3);
    mesh.instanceColor!.needsUpdate = true;
  };
  const keep = (key: string, layout: BladeLayout) => {
    ready.delete(key);
    ready.set(key, layout);
    while (ready.size > KEEP_LAYOUTS) ready.delete(ready.keys().next().value!);
  };

  let worker: Worker | null = null;
  try {
    worker = new Worker(new URL('./blades-worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<BladeLayout & { key: string }>) => {
      const { key, ...layout } = e.data;
      asked.delete(key);
      keep(key, layout);
      if (key === wanted) show(layout);
    };
    worker.onerror = () => {
      // No worker after all: lay out here from now on (and what was waiting, now).
      worker?.terminate();
      worker = null;
      asked.clear();
      const w = wantedFor;
      if (w && !ready.has(wanted)) layOutHere(wanted, w.hole, w.at, w.seed, w.n);
    };
  } catch {
    worker = null;
  }

  const ask = (hole: number, at: { x: number; z: number }, seed: number, n: number) => {
    const key = keyOf(hole, at, seed, n);
    if (!worker || ready.has(key) || asked.has(key)) return key;
    asked.add(key);
    const request: BladeRequest = {
      key,
      hole,
      at: { x: at.x, z: at.z },
      count: n,
      seed,
      a: rgbA,
      b: rgbB,
    };
    worker.postMessage(request);
    return key;
  };

  return {
    object,
    prepare(hole, at, seed, n) {
      ask(hole, at, seed, Math.min(n, count));
    },
    rebuild(hole, at, seed, n) {
      const wantN = Math.min(n, count);
      const key = ask(hole, at, seed, wantN);
      wanted = key;
      wantedFor = { hole, at: { x: at.x, z: at.z }, seed, n: wantN };
      // Generous: a ball in the far rough may sit among the mounds.
      const h = holes[hole];
      mesh.boundingSphere!.set(new Vector3(at.x, groundY(h, at.x, at.z), at.z), BLADE_RANGE + 4);
      const done = ready.get(key);
      if (done) {
        show(done);
        return;
      }
      if (worker) {
        // Old blades would stand round the last lie: none until the worker answers.
        mesh.count = 0;
        return;
      }
      layOutHere(key, hole, at, seed, wantN);
    },
    update: (t) => (time.value = t),
    dispose() {
      worker?.terminate();
      worker = null;
      object.removeFromParent();
      mesh.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
