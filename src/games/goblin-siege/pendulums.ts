/**
 * Swinging pendulums (cannon-es only, no three.js): a heavy log on a rope from a hook, swinging to
 * and fro for ever. The log is a kinematic box whose angle is `amp x sin(2 pi (t / period + phase))`
 * with `t` the physics clock since the build, so it is always exactly where the clock says. The
 * rock cuts the rope; the log then turns into an ordinary heavy body. The hooks are in
 * `plugins/pendulums.ts`; the layout rule is `pendulumProblems`.
 *
 * `Fort.pendulums` is added to `Fort` here (not in `forts.ts`), so the audit's core files stay as
 * they were and no old fort's saved result goes stale. `fortFeatures` with the pendulum count is in
 * `fort-features.ts`.
 */
import { Body, Vec3 } from 'cannon-es';

/** A swinging log (Ninja Dojo on). Fort-local, like the other specs. */
export interface PendulumSpec {
  /** The hook the rope hangs from: x, y in metres. */
  pivot: { x: number; y: number };
  /** Rope length, from the pivot to the middle of the log's top face. */
  length: number;
  /** The log: width (across the swing) and height. Default 1.6 x 0.6. */
  w?: number;
  h?: number;
  /** Swing amplitude in radians (0 = hanging straight down). */
  amp: number;
  /** Seconds for one full swing there and back. */
  period: number;
  /** Fraction 0..1 of a period at the build, so two logs can swing out of step. Default 0. */
  phase?: number;
}

declare module './forts' {
  interface Fort {
    /** Swinging logs (Ninja Dojo): kinematic until the rock cuts their rope. */
    pendulums?: PendulumSpec[];
  }
  interface Features {
    /** Swinging logs (counted by `fortFeatures` in `fort-features.ts`). */
    pendulums?: number;
  }
}

export const PENDULUM_LEN_MIN = 1.5;
export const PENDULUM_LEN_MAX = 6;
export const PENDULUM_AMP_MAX = 1.0; // rad
export const PENDULUM_PERIOD_MIN = 1.6; // s
export const PENDULUM_PERIOD_MAX = 5;
export const PENDULUM_PIVOT_MAX_Y = 14; // m
export const PENDULUM_X_MIN = -8; // fort-local, like portals and zones
export const PENDULUM_MASS = 150; // kg, once the rope is cut
export const PENDULUM_W = 1.6;
export const PENDULUM_H = 0.6;
export const PENDULUM_ROPE_R = 0.12; // m, the rope's thickness for the rock's snap
/** The room the log keeps from everything over its whole swing (m). */
export const PENDULUM_CLEAR = 0.15;

export const pendulumW = (s: PendulumSpec): number => s.w ?? PENDULUM_W;
export const pendulumH = (s: PendulumSpec): number => s.h ?? PENDULUM_H;

/** The log's angle at clock time `t` (0 hangs straight down; positive swings to +x). */
export const pendulumAngle = (s: PendulumSpec, t: number): number =>
  s.amp * Math.sin(2 * Math.PI * (t / s.period + (s.phase ?? 0)));

/** The angle's rate (rad/s) at clock time `t`. */
export const pendulumRate = (s: PendulumSpec, t: number): number =>
  s.amp * ((2 * Math.PI) / s.period) * Math.cos(2 * Math.PI * (t / s.period + (s.phase ?? 0)));

/** Where the rope meets the log's top face (fort-local) at angle `a`. */
export const ropeBottom = (s: PendulumSpec, a: number): { x: number; y: number } => ({
  x: s.pivot.x + s.length * Math.sin(a),
  y: s.pivot.y - s.length * Math.cos(a),
});

/** The log's centre (fort-local) at angle `a`. */
export const logCentre = (s: PendulumSpec, a: number): { x: number; y: number } => {
  const r = s.length + pendulumH(s) / 2;
  return { x: s.pivot.x + r * Math.sin(a), y: s.pivot.y - r * Math.cos(a) };
};

/** The log's four corners (fort-local) at angle `a`. */
export function logCorners(s: PendulumSpec, a: number): { x: number; y: number }[] {
  const c = logCentre(s, a);
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  return (
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const
  ).map(([sx, sy]) => {
    const lx = (sx * pendulumW(s)) / 2;
    const ly = (sy * pendulumH(s)) / 2;
    return { x: c.x + lx * cos - ly * sin, y: c.y + lx * sin + ly * cos };
  });
}

/** A log in the world: its spec, its body, and the pivot in world metres. */
export interface PendulumBody {
  spec: PendulumSpec;
  body: Body;
  /** World metres of the pivot (the fort's drop height included). */
  px: number;
  py: number;
  snapped: boolean;
}

const centreAt = (p: PendulumBody, t: number) => {
  const a = pendulumAngle(p.spec, t);
  const r = p.spec.length + pendulumH(p.spec) / 2;
  return { a, x: p.px + r * Math.sin(a), y: p.py - r * Math.cos(a) };
};

/** Makes the log's body kinematic (no mass, never asleep, no spin of its own). */
export function makeSwinging(body: Body): void {
  body.type = Body.KINEMATIC;
  body.mass = 0;
  body.updateMassProperties();
  body.allowSleep = false;
  body.velocity.setZero();
  body.angularVelocity.setZero();
}

/** Puts every swinging log where clock time `t` says (the exact place, so nothing drifts). */
export function placePendulums(list: PendulumBody[], t: number): void {
  for (const p of list) {
    if (p.snapped) continue;
    const c = centreAt(p, t);
    p.body.position.set(c.x, c.y, 0);
    p.body.quaternion.setFromAxisAngle(new Vec3(0, 0, 1), c.a);
    p.body.aabbNeedsUpdate = true;
  }
}

/** Before a step of `dt` from clock time `t`: velocities that carry each log to where `t + dt` says. */
export function drivePendulums(list: PendulumBody[], t: number, dt: number): void {
  for (const p of list) {
    if (p.snapped) continue;
    const from = centreAt(p, t);
    const to = centreAt(p, t + dt);
    p.body.velocity.set((to.x - from.x) / dt, (to.y - from.y) / dt, 0);
    p.body.angularVelocity.set(0, 0, (to.a - from.a) / dt);
  }
}

/** The log's speed (m/s, x and y) and spin at clock time `t`, from the maths. */
export function swingVelocity(
  s: PendulumSpec,
  t: number,
): { vx: number; vy: number; spin: number } {
  const a = pendulumAngle(s, t);
  const w = pendulumRate(s, t);
  const r = s.length + pendulumH(s) / 2;
  return { vx: r * Math.cos(a) * w, vy: r * Math.sin(a) * w, spin: w };
}

/** Distance from (px, py) to the segment a-b, and the nearest point on it. */
export function nearestOnSegment(
  px: number,
  py: number,
  a: { x: number; y: number },
  b: { x: number; y: number },
): { d: number; x: number; y: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.min(1, Math.max(0, ((px - a.x) * dx + (py - a.y) * dy) / len2));
  const x = a.x + dx * t;
  const y = a.y + dy * t;
  return { d: Math.hypot(px - x, py - y), x, y };
}

/** The box (fort-local) that holds a pendulum's hook and its whole swing, for the camera. */
export function pendulumBox(s: PendulumSpec): { minX: number; maxX: number; maxY: number } {
  let minX = s.pivot.x;
  let maxX = s.pivot.x;
  for (let k = 0; k <= 16; k++) {
    for (const c of logCorners(s, (-1 + k / 8) * s.amp)) {
      minX = Math.min(minX, c.x);
      maxX = Math.max(maxX, c.x);
    }
  }
  return { minX, maxX, maxY: s.pivot.y + 0.3 };
}
