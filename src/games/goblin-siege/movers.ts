/**
 * Moving platforms (cannon-es only, no three.js). A mover's block is kinematic: its place is the
 * start plus `range x sin(2 pi t / period)` along its axis, `t` being the physics clock since the
 * fort was built, and its velocity is set each step so what stands on it rides along by friction.
 */
import { Body, Vec3, type ContactEquation } from 'cannon-es';
import type { Fort, MoverSpec } from './forts';

/** A mover in the world: its spec, its body and where it starts (world metres). */
export interface MoverBody {
  spec: MoverSpec;
  body: Body;
  x0: number;
  y0: number;
}

/** How far a mover is from its start at clock time `t`, along its axis. */
export const moverOffset = (m: MoverSpec, t: number): number =>
  m.range * Math.sin((2 * Math.PI * t) / m.period);

/** A mover's speed along its axis at clock time `t` (the derivative of `moverOffset`). */
export const moverSpeed = (m: MoverSpec, t: number): number =>
  m.range * ((2 * Math.PI) / m.period) * Math.cos((2 * Math.PI * t) / m.period);

/** Turns a block's body into the kinematic body of a mover (no mass, never asleep). */
export function makeKinematic(body: Body): void {
  body.type = Body.KINEMATIC;
  body.mass = 0;
  body.updateMassProperties();
  body.allowSleep = false;
  body.velocity.setZero();
  body.angularVelocity.setZero();
}

/** Puts every mover where it is at clock time `t` (the exact place, so nothing drifts). */
export function placeMovers(movers: MoverBody[], t: number): void {
  for (const m of movers) {
    const o = moverOffset(m.spec, t);
    m.body.position.set(
      m.x0 + (m.spec.axis === 'x' ? o : 0),
      m.y0 + (m.spec.axis === 'y' ? o : 0),
      0,
    );
    m.body.aabbNeedsUpdate = true;
  }
}

/**
 * Before a step of `dt` from clock time `t`: sets each mover's velocity to the average over the
 * step, so the step carries it exactly to where it will be at `t + dt`.
 */
export function driveMovers(movers: MoverBody[], t: number, dt: number): void {
  for (const m of movers) {
    const v = (moverOffset(m.spec, t + dt) - moverOffset(m.spec, t)) / dt;
    m.body.velocity.set(m.spec.axis === 'x' ? v : 0, m.spec.axis === 'y' ? v : 0, 0);
  }
}

/**
 * Which bodies a mover is carrying right now: the bodies it touches from below, and what rests on
 * those, found from the last step's contacts. Maps each carried body to the velocity of its mover.
 * `eligible` says which bodies may be carried (blocks and goblins, never the rock or the ground).
 */
export function carriedBodies(
  contacts: readonly ContactEquation[],
  movers: readonly MoverBody[],
  eligible: (b: Body) => boolean,
): Map<Body, Vec3> {
  const carried = new Map<Body, Vec3>();
  if (movers.length === 0) return carried;
  const touching = new Map<Body, Body[]>();
  for (const c of contacts) {
    for (const [a, b] of [
      [c.bi, c.bj],
      [c.bj, c.bi],
    ] as const) {
      const list = touching.get(a);
      if (list) list.push(b);
      else touching.set(a, [b]);
    }
  }
  const queue: Body[] = [];
  for (const m of movers) {
    carried.set(m.body, m.body.velocity);
    queue.push(m.body);
  }
  while (queue.length > 0) {
    const a = queue.shift()!;
    const frame = carried.get(a)!;
    for (const b of touching.get(a) ?? []) {
      // Only what sits above a carried body rides on it.
      if (carried.has(b) || !eligible(b) || b.position.y <= a.position.y) continue;
      carried.set(b, frame);
      queue.push(b);
    }
  }
  return carried;
}

/**
 * Which blocks and goblins start out riding a mover, from the fort's layout alone: whatever stands
 * on a mover's top, and whatever stands on that. Returns `[kind, index, mover index]` triples.
 */
export function startingRiders(
  fort: Fort,
): { kind: 'block' | 'goblin'; index: number; mover: number }[] {
  const movers = fort.movers ?? [];
  const out: { kind: 'block' | 'goblin'; index: number; mover: number }[] = [];
  const EPS = 1e-3;
  const carriedBlocks = new Map<number, number>();
  movers.forEach((m, mi) => carriedBlocks.set(m.block, mi));
  let grew = true;
  while (grew) {
    grew = false;
    fort.blocks.forEach((b, i) => {
      if (carriedBlocks.has(i)) return;
      for (const [j, mi] of carriedBlocks) {
        const under = fort.blocks[j];
        const overlap =
          Math.min(b.x + b.w / 2, under.x + under.w / 2) -
          Math.max(b.x - b.w / 2, under.x - under.w / 2);
        if (overlap > 0.05 && Math.abs(b.y - b.h / 2 - (under.y + under.h / 2)) < EPS) {
          carriedBlocks.set(i, mi);
          grew = true;
          return;
        }
      }
    });
  }
  for (const [index, mover] of carriedBlocks)
    if (!movers.some((m) => m.block === index)) out.push({ kind: 'block', index, mover });
  fort.goblins.forEach((g, index) => {
    if (g.kind === 'balloon') return;
    for (const [j, mover] of carriedBlocks) {
      const under = fort.blocks[j];
      if (Math.abs(g.x - under.x) < under.w / 2) {
        // The highest top under the goblin must be this block's.
        const top = under.y + under.h / 2;
        const higher = fort.blocks.some(
          (o, k) => !carriedBlocks.has(k) && Math.abs(g.x - o.x) < o.w / 2 && o.y + o.h / 2 > top,
        );
        if (!higher) {
          out.push({ kind: 'goblin', index, mover });
          return;
        }
      }
    }
  });
  return out;
}
