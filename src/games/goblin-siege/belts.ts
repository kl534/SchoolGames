/**
 * Conveyor belts (cannon-es only, no three.js, wired from `physics.ts`). A belt is a static box
 * (never a block: it never moves, breaks or counts), and every dynamic body touching its top has
 * its x speed pulled toward the belt's, so what rides it slides along. Each belt ends in a stop
 * block that holds firm against what presses on it (until something really knocks it): what rides
 * sits pressed against the stop. Take the stop away and the belt carries things off its end.
 */
import { Body, type ContactEquation } from 'cannon-es';
import {
  goblinSize,
  goblinSpan,
  goblinY,
  type BlockSpec,
  type Fort,
  type GoblinSpec,
} from './forts';

/** A belt: its top-centre and length (fort-local metres) and the way it carries. `h` is `BELT_H`. */
export interface BeltSpec {
  x: number;
  y: number;
  w: number;
  dir: 'left' | 'right';
}

export const BELT_H = 0.3; // m, thickness (the top is at `y`)
export const BELT_SPEED = 1.2; // m/s along `dir`
export const BELT_GRIP = 6; // 1/s: how fast a riding body's x speed is pulled to the belt's
/** The stop holds while it stays within this many metres of where it stands... */
export const STOP_HOLD = 0.2;
/** ...and moves slower than this (m/s); a harder knock sets it free, and the belt takes it. */
export const STOP_BREAK = 1;
/** The stop holds while it stands within this angle (radians) of upright. */
export const STOP_TILT = 0.3;
/** A stop is at least this tall (m). */
export const STOP_MIN_H = 0.4;
const EPS = 0.02;

/** The belt's speed along x: `BELT_SPEED` to the right, minus that to the left. */
export const beltVelocity = (b: BeltSpec): number => (b.dir === 'right' ? BELT_SPEED : -BELT_SPEED);

/** A belt in the world: its spec, its static body, its stop block's index (-1 for none) and x. */
export interface BeltBody {
  spec: BeltSpec;
  body: Body;
  stop: number;
  stopX: number;
}

const standsOn = (b: BlockSpec, belt: BeltSpec): boolean =>
  Math.abs(b.y - b.h / 2 - belt.y) < EPS &&
  Math.min(b.x + b.w / 2, belt.x + belt.w / 2) - Math.max(b.x - b.w / 2, belt.x - belt.w / 2) >
    0.05;

/** The blocks that stand on a belt's top (their bottom on it, over it). */
export function blocksOnBelt(fort: Fort, belt: BeltSpec): number[] {
  const out: number[] = [];
  fort.blocks.forEach((b, i) => standsOn(b, belt) && out.push(i));
  return out;
}

/** The goblins standing on a belt's top: it is the highest top under them (balloons never ride). */
export function goblinsOnBelt(fort: Fort, belt: BeltSpec): number[] {
  const out: number[] = [];
  fort.goblins.forEach((g, i) => {
    if (g.kind === 'balloon' || Math.abs(g.x - belt.x) >= belt.w / 2) return;
    if (Math.abs(goblinY(fort, g) - goblinSize(g).h / 2 - belt.y) < EPS) out.push(i);
  });
  return out;
}

/** The index of a belt's stop: the block on it that reaches furthest downstream, or -1. */
export function beltStop(fort: Fort, belt: BeltSpec): number {
  const sign = belt.dir === 'right' ? 1 : -1;
  let best = -1;
  let at = -Infinity;
  for (const i of blocksOnBelt(fort, belt)) {
    const b = fort.blocks[i];
    const front = sign * (b.x + sign * (b.w / 2));
    if (front > at) {
      at = front;
      best = i;
    }
  }
  return best;
}

/** The x range a goblin takes (a shield goblin's shield counts, on his left). */
const goblinEdges = (g: GoblinSpec): [number, number] => goblinSpan(g);

/**
 * Everything wrong with a belt's layout, as plain sentences (none when it is right): a stop at
 * least `STOP_MIN_H` tall fully over the belt at its downstream end, and what else stands on the
 * belt in a row pressed against the stop (no gaps), all over the belt.
 */
export function beltProblems(fort: Fort, belt: BeltSpec): string[] {
  const problems: string[] = [];
  const stopIndex = beltStop(fort, belt);
  if (stopIndex < 0) return ['no stop block on the belt'];
  const sign = belt.dir === 'right' ? 1 : -1;
  const left = belt.x - belt.w / 2;
  const right = belt.x + belt.w / 2;
  const stop = fort.blocks[stopIndex];
  if (stop.h < STOP_MIN_H) problems.push(`stop is ${stop.h} tall`);
  if (stop.x - stop.w / 2 < left - EPS || stop.x + stop.w / 2 > right + EPS) {
    problems.push('stop is not fully over the belt');
  }
  // The row: every block and goblin on the belt as [upstream edge, downstream edge] along the way.
  const pieces: { name: string; from: number; to: number }[] = [];
  for (const i of blocksOnBelt(fort, belt)) {
    const b = fort.blocks[i];
    const lo = b.x - b.w / 2;
    const hi = b.x + b.w / 2;
    if (lo < left - EPS || hi > right + EPS) problems.push(`block ${i} is not fully over the belt`);
    pieces.push({
      name: `block ${i}`,
      from: sign > 0 ? lo : -hi,
      to: sign > 0 ? hi : -lo,
    });
  }
  for (const i of goblinsOnBelt(fort, belt)) {
    const [lo, hi] = goblinEdges(fort.goblins[i]);
    if (lo < left - EPS || hi > right + EPS)
      problems.push(`goblin ${i} is not fully over the belt`);
    pieces.push({
      name: `goblin ${i}`,
      from: sign > 0 ? lo : -hi,
      to: sign > 0 ? hi : -lo,
    });
  }
  // The stop's own downstream edge is the end of the row; each piece must touch the next one.
  pieces.sort((a, b) => b.to - a.to);
  const first = pieces[0];
  if (first && first.name !== `block ${stopIndex}`) problems.push('the stop is not the last piece');
  let edge = first ? first.from : 0;
  for (const p of pieces.slice(1)) {
    if (p.to > edge + EPS) problems.push(`${p.name} overlaps the piece in front of it`);
    else if (p.to < edge - EPS) problems.push(`${p.name} has a gap in front of it`);
    edge = Math.min(edge, p.from);
  }
  return problems;
}

/**
 * Which blocks and goblins start the fort on a belt's top, or on what stands on it: they never
 * sleep (a belt keeps them going). Returns `[kind, index]` pairs.
 */
export function startingBeltRiders(fort: Fort): { kind: 'block' | 'goblin'; index: number }[] {
  const out: { kind: 'block' | 'goblin'; index: number }[] = [];
  const carried = new Set<number>();
  for (const belt of fort.belts ?? []) for (const i of blocksOnBelt(fort, belt)) carried.add(i);
  let grew = true;
  while (grew) {
    grew = false;
    fort.blocks.forEach((b, i) => {
      if (carried.has(i)) return;
      for (const j of carried) {
        const under = fort.blocks[j];
        const overlap =
          Math.min(b.x + b.w / 2, under.x + under.w / 2) -
          Math.max(b.x - b.w / 2, under.x - under.w / 2);
        if (overlap > 0.05 && Math.abs(b.y - b.h / 2 - (under.y + under.h / 2)) < EPS) {
          carried.add(i);
          grew = true;
          return;
        }
      }
    });
  }
  for (const index of carried) out.push({ kind: 'block', index });
  const onBelt = new Set<number>();
  for (const belt of fort.belts ?? []) for (const i of goblinsOnBelt(fort, belt)) onBelt.add(i);
  fort.goblins.forEach((g, index) => {
    if (g.kind === 'balloon') return;
    if (onBelt.has(index)) {
      out.push({ kind: 'goblin', index });
      return;
    }
    for (const j of carried) {
      const under = fort.blocks[j];
      if (Math.abs(g.x - under.x) < under.w / 2) {
        const top = under.y + under.h / 2;
        const higher = fort.blocks.some(
          (o, k) => !carried.has(k) && Math.abs(g.x - o.x) < o.w / 2 && o.y + o.h / 2 > top,
        );
        if (!higher) {
          out.push({ kind: 'goblin', index });
          return;
        }
      }
    }
  });
  return out;
}

/**
 * After a step: pulls the x speed of every dynamic body touching a belt's top toward the belt's,
 * keeps a belt's stop where it stands unless it is knocked hard, and returns to sleep what no
 * longer touches a belt. `riders` is the set of bodies whose sleep this turned off (it changes).
 */
export function driveBelts(
  belts: readonly BeltBody[],
  contacts: readonly ContactEquation[],
  stops: (belt: BeltBody) => Body | null,
  riders: Set<Body>,
  dt: number,
): void {
  const k = Math.min(1, BELT_GRIP * dt);
  const touching = new Set<Body>();
  const held = new Set<Body>();
  for (const belt of belts) {
    const stop = stops(belt);
    if (stop) {
      const tilt = Math.abs(2 * Math.atan2(stop.quaternion.z, stop.quaternion.w));
      if (
        Math.abs(stop.position.x - belt.stopX) < STOP_HOLD &&
        Math.abs(stop.velocity.x) < STOP_BREAK &&
        tilt < STOP_TILT
      ) {
        held.add(stop);
        stop.velocity.x = 0;
        stop.position.x = belt.stopX;
        stop.aabbNeedsUpdate = true;
      }
    }
  }
  for (const c of contacts) {
    for (const belt of belts) {
      let other: Body | null = null;
      if (c.bi === belt.body) other = c.bj;
      else if (c.bj === belt.body) other = c.bi;
      if (!other || other.type !== Body.DYNAMIC) continue;
      if (Math.abs(c.ni.y) < 0.5 || other.position.y < belt.body.position.y + BELT_H / 2) continue;
      if (touching.has(other)) continue;
      touching.add(other);
      if (held.has(other)) continue;
      other.velocity.x += (beltVelocity(belt.spec) - other.velocity.x) * k;
      if (other.allowSleep) {
        other.allowSleep = false;
        riders.add(other);
        if (other.sleepState === Body.SLEEPING) other.wakeUp();
      }
    }
  }
  for (const body of [...riders]) {
    if (touching.has(body)) continue;
    body.allowSleep = true;
    riders.delete(body);
  }
}
