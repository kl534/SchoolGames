import {
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  type Material,
} from 'three';
import type { XZ } from './shot';

export interface Arrow {
  group: Group;
  /** Lays the arrow on the ground from the ball towards `dir` (radians from +z towards +x). */
  place(from: XZ, dir: number, carry: number, ground?: (x: number, z: number) => number): void;
  /** Turns the arrow round the ball, degrees (+ is right on screen). The white line stays put. */
  setAngle(deg: number): void;
  /** Green while the arrow points dead straight, yellow otherwise. */
  setStraight(straight: boolean): void;
  setVisible(visible: boolean): void;
  dispose(): void;
}

/** Where the arrow starts ahead of the ball, yards. */
const START = 0.6;
const MIN_LENGTH = 3;
const MAX_LENGTH = 14;
const SHAFT_HALF = 0.225;
const HEAD_HALF = 0.65;
const OUTLINE_GROW = 0.08;
const LINE_HALF = 0.05;
/** Rides this far above the ground, yards (the green's crown is meshed a little coarser than `groundY`). */
const LIFT = 0.12;
const SEGMENTS = 12;
const FILL_YELLOW = 0xffd21f;
const OUTLINE_YELLOW = 0x5a4300;
/** The arrow's colours while it points dead straight. */
const FILL_GREEN = 0x2fe05a;
const OUTLINE_GREEN = 0x0b4a1c;
const HEAD_SEGMENTS = 2;

/** The arrow's length for a carry, yards. */
export const arrowLength = (carry: number): number =>
  Math.min(Math.max(0.35 * carry, MIN_LENGTH), MAX_LENGTH);

/**
 * A flat strip along `dir` from the ball: cross-sections `[along, half width]`, every vertex on the
 * ground at its own spot (`ball` is the group's origin, the vertices are relative to it).
 */
function strip(
  sections: readonly (readonly [number, number])[],
  ball: XZ,
  dir: number,
  ground: (x: number, z: number) => number,
): BufferGeometry {
  const sx = Math.sin(dir);
  const sz = Math.cos(dir);
  // Screen-right is the way that turns towards -x when dir = 0.
  const rx = -sz;
  const rz = sx;
  const positions: number[] = [];
  const index: number[] = [];
  sections.forEach(([along, half], i) => {
    for (const side of [-1, 1]) {
      const x = sx * along + rx * half * side;
      const z = sz * along + rz * half * side;
      positions.push(x, ground(ball.x + x, ball.z + z) + LIFT, z);
    }
    if (i > 0) {
      const a = (i - 1) * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(index);
  return geometry;
}

/** The outline of an arrow of length `length` (grown by `grow` all round) as strip sections. */
function arrowSections(length: number, grow: number): [number, number][] {
  const headLen = Math.min(1.6, 0.3 * length);
  const neck = START + length - headLen;
  const sections: [number, number][] = [];
  for (let i = 0; i <= SEGMENTS; i++) {
    sections.push([START - grow + ((neck - START + grow) * i) / SEGMENTS, SHAFT_HALF + grow]);
  }
  // The head: a step out to its full width, then a point.
  for (let i = 0; i <= HEAD_SEGMENTS; i++) {
    const k = i / HEAD_SEGMENTS;
    sections.push([neck + (headLen + grow) * k, (HEAD_HALF + grow) * (1 - k)]);
  }
  return sections;
}

/** The big yellow arrow on the grass that sweeps from side to side for the tap. */
export function createArrow(glow = 1): Arrow {
  const group = new Group();
  const pivot = new Group();
  const fixed = new Group();
  group.add(fixed, pivot);
  group.visible = false;
  const material = (hex: number, opacity: number): MeshBasicMaterial => {
    const m = new MeshBasicMaterial({
      color: hex,
      transparent: true,
      opacity,
      depthWrite: false,
      toneMapped: false,
      // No fog, so the same shader draws it over the frozen backdrop (which has no scene fog).
      fog: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    m.color.multiplyScalar(glow);
    return m;
  };
  const outlineMat = material(OUTLINE_YELLOW, 0.6);
  const fillMat = material(FILL_YELLOW, 0.95);
  let straightNow = false;
  const lineMat = material(0xffffff, 0.7);
  const outline = new Mesh(new BufferGeometry(), outlineMat);
  const fill = new Mesh(new BufferGeometry(), fillMat);
  const line = new Mesh(new BufferGeometry(), lineMat);
  outline.renderOrder = 30;
  fill.renderOrder = 31;
  line.renderOrder = 32;
  for (const m of [outline, fill, line]) m.frustumCulled = false;
  pivot.add(outline, fill);
  fixed.add(line);

  const swap = (mesh: Mesh, geometry: BufferGeometry) => {
    mesh.geometry.dispose();
    mesh.geometry = geometry;
  };

  return {
    group,
    place(from, dir, carry, ground = () => 0) {
      const length = arrowLength(carry);
      for (const g of [pivot, fixed]) g.position.set(from.x, 0, from.z);
      swap(outline, strip(arrowSections(length, OUTLINE_GROW), from, dir, ground));
      swap(fill, strip(arrowSections(length, 0), from, dir, ground));
      swap(
        line,
        strip(
          [
            [START, LINE_HALF],
            [START + length, LINE_HALF],
          ],
          from,
          dir,
          ground,
        ),
      );
    },
    setAngle(deg) {
      pivot.rotation.y = (-deg * Math.PI) / 180;
    },
    setStraight(straight) {
      if (straight === straightNow) return;
      straightNow = straight;
      fillMat.color.setHex(straight ? FILL_GREEN : FILL_YELLOW).multiplyScalar(glow);
      outlineMat.color.setHex(straight ? OUTLINE_GREEN : OUTLINE_YELLOW).multiplyScalar(glow);
    },
    setVisible(visible) {
      group.visible = visible;
    },
    dispose() {
      for (const m of [outline, fill, line]) m.geometry.dispose();
      for (const m of [outlineMat, fillMat, lineMat] as Material[]) m.dispose();
    },
  };
}
