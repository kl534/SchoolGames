/**
 * Rolling boulders and the stone ramps they roll down (cannon-es only, no three.js, wired from
 * `physics.ts`). A boulder is a heavy dynamic ball that rests on a block top or a ramp's flat top
 * until something knocks it loose; a ramp is a static stone wedge that never moves or breaks.
 */
import { Body, ConvexPolyhedron, Sphere, Vec3, type Material } from 'cannon-es';
import { BLOCK_DEPTH, BOULDER_R, FORT_X } from './forts';

/** A boulder's centre, fort-local: it rests on a block top or a ramp's top. */
export interface BoulderSpec {
  x: number;
  y: number;
}
/**
 * A static stone wedge. `x` is the middle of its width `w`, `y` its bottom (the ground or the top
 * of a block it stands on), `h` its height at the high end. `dir` is the way it slopes down. The
 * high end has a flat top `RAMP_FLAT` wide.
 */
export interface RampSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  dir: 'left' | 'right';
}

export { BOULDER_R };
export const BOULDER_MASS = 120; // kg, the same in every world
export const BOULDER_FRICTION = 0.6;
export const BOULDER_RESTITUTION = 0.1;
export const BOULDER_ANGULAR_DAMPING = 0.1;
/** A boulder faster than this (m/s) is rolling: the `boulderRoll` event. */
export const BOULDER_ROLL_SPEED = 1.5;
/** The flat top at a ramp's high end, m: a boulder (1 m across) and its chock sit on it. */
export const RAMP_FLAT = 1.2;
/** The steepest a ramp may slope, degrees. */
export const RAMP_MAX_SLOPE = 35;
/** A boulder's chock: a small wood block on the downhill side of a boulder at a ramp's head. */
export const CHOCK = 0.2;

/** A ramp's profile corners, fort-local, anticlockwise: low end, low end's foot, flat top's inner edge, outer top. */
export function rampCorners(r: RampSpec): [number, number][] {
  const x0 = r.x - r.w / 2;
  const x1 = r.x + r.w / 2;
  const y1 = r.y + r.h;
  return r.dir === 'right'
    ? [
        [x0, r.y],
        [x1, r.y],
        [x0 + RAMP_FLAT, y1],
        [x0, y1],
      ]
    : [
        [x1, y1],
        [x1 - RAMP_FLAT, y1],
        [x0, r.y],
        [x1, r.y],
      ];
}

/** The slope in degrees (the sloped face runs from the flat top's inner edge to the foot). */
export const rampSlope = (r: RampSpec): number =>
  (Math.atan2(r.h, r.w - RAMP_FLAT) * 180) / Math.PI;

/** The height of the ramp's surface at fort-local x (0 outside it). */
export function rampTopAt(r: RampSpec, x: number): number {
  const x0 = r.x - r.w / 2;
  const x1 = r.x + r.w / 2;
  if (x < x0 || x > x1) return r.y;
  const run = r.w - RAMP_FLAT;
  const d = r.dir === 'right' ? x - x0 - RAMP_FLAT : x1 - RAMP_FLAT - x;
  return d <= 0 ? r.y + r.h : r.y + r.h * Math.max(0, 1 - d / run);
}

/** The static ramp body: a prism with the ramp's profile, `BLOCK_DEPTH` thick, in the z = 0 plane. */
export function makeRamp(spec: RampSpec, material: Material): Body {
  const corners = rampCorners(spec);
  const cx = spec.x;
  const cy = spec.y + spec.h / 2;
  const d = BLOCK_DEPTH / 2;
  const vertices = [
    ...corners.map(([x, y]) => new Vec3(x - cx, y - cy, d)),
    ...corners.map(([x, y]) => new Vec3(x - cx, y - cy, -d)),
  ];
  const n = corners.length;
  const faces: number[][] = [
    Array.from({ length: n }, (_, i) => i),
    Array.from({ length: n }, (_, i) => 2 * n - 1 - i),
  ];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    faces.push([i, i + n, j + n, j]);
  }
  const body = new Body({
    mass: 0,
    shape: new ConvexPolyhedron({ vertices, faces }),
    material,
    position: new Vec3(FORT_X + cx, cy, 0),
  });
  return body;
}

/** A boulder body at its spot (the caller adds it to the world and hooks its collisions). */
export function makeBoulder(spec: BoulderSpec, material: Material): Body {
  return new Body({
    mass: BOULDER_MASS,
    shape: new Sphere(BOULDER_R),
    material,
    position: new Vec3(FORT_X + spec.x, spec.y, 0),
    angularDamping: BOULDER_ANGULAR_DAMPING,
  });
}
