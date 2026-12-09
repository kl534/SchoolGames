/**
 * The audit: plays a fort with a deliberately sloppy simulated player, to prove it can be cleared
 * without an exact shot. cannon-es only (no three.js, no DOM), run by the tests.
 *
 * Each turn it tries a grid of aims on the real physics (snapshot, launch, settle, restore), takes
 * the one that did the most, then fires it with a random error, as a player who is only roughly
 * right would. The Mega Boulder is off here: a fort must be beatable without it.
 */
import { FORT_X, type Fort } from './forts';
import {
  createPhysics,
  FIXED_STEP,
  FORT_GRACE,
  SETTLE_MAX,
  type Physics,
  type ProgressState,
} from './physics';
import { worldOf, WORLDS } from './worlds';
import { MAX_ANGLE, MIN_ANGLE, MIN_POWER, type Aim } from './rules';

export const AUDIT_ANGLES = [20, 27.5, 35, 42.5, 50, 57.5, 65, 72.5];
export const AUDIT_POWERS = [0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.95];
export const AUDIT_ANGLE_ERROR = 3; // degrees, uniform +-
export const AUDIT_POWER_ERROR = 0.04; // uniform +-
export const AUDIT_SIM_MAX = 4; // s simulated per candidate (or until settled)

export interface AuditResult {
  cleared: boolean;
  shots: number;
  stuckAt: number | null;
  log: string[];
}

/** Rocks the sloppy player may use: the goblins plus 4 plus the fort's world number (0 to 6), the King counting 2. */
export function shotBudget(fort: Fort, index: number): number {
  return fort.goblins.reduce((n, g) => n + (g.kind === 'king' ? 2 : 1), 0) + 4 + worldOf(index);
}

/** 10 per goblin out, 3 per helmet off, King hit or balloon pop or rope snap, 1 per TNT blast. */
export function progressScore(before: ProgressState, after: ProgressState): number {
  return (
    10 * (after.goblinsOut - before.goblinsOut) +
    3 *
      (after.helmetsOff -
        before.helmetsOff +
        (after.kingHits - before.kingHits) +
        (after.balloonsPopped - before.balloonsPopped) +
        (after.ropesSnapped - before.ropesSnapped)) +
    (after.blasts - before.blasts)
  );
}

/** A small seeded random number generator (mulberry32): 0 <= n < 1. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function settle(physics: Physics, limit: number): void {
  while (!physics.settled() && physics.time < limit) physics.step(FIXED_STEP);
}

const fmt = (a: Aim) => `${a.angle.toFixed(1)} deg, power ${a.power.toFixed(2)}`;

/** `index` is the fort's place in `FORTS`: it sets the world's sturdiness and the rock budget. */
export function auditFort(fort: Fort, seed: number, index: number): AuditResult {
  const random = mulberry32(seed);
  const physics = createPhysics();
  physics.build(fort, { sturdiness: WORLDS[worldOf(index)].sturdiness });
  physics.step(FORT_GRACE);
  // Let it settle (the physics counts SETTLE_MIN from the build).
  settle(physics, SETTLE_MAX);
  const log: string[] = [];
  const budget = shotBudget(fort, index);
  const total = fort.goblins.length;
  const cleared = () => physics.progress().goblinsOut >= total;
  let shots = 0;
  const goblinsLeft = () =>
    physics
      .goblinsOut()
      .flatMap((out, i) =>
        out
          ? []
          : [
              `${fort.goblins[i].kind ?? 'plain'} #${i} at x ${(physics.goblin(i).x - FORT_X).toFixed(1)}, y ${physics.goblin(i).y.toFixed(1)}`,
            ],
      );

  while (!cleared() && shots < budget) {
    const start = physics.snapshot();
    const before = physics.progress();
    let best: { aim: Aim; score: number } | null = null;
    for (const power of AUDIT_POWERS) {
      for (const angle of AUDIT_ANGLES) {
        physics.restore(start);
        physics.launch({ angle, power });
        settle(physics, AUDIT_SIM_MAX);
        const score = progressScore(before, physics.progress());
        if (!best || score > best.score) best = { aim: { angle, power }, score };
      }
    }
    if (!best || best.score <= 0) {
      physics.restore(start);
      log.push(
        `shot ${shots + 1}: no aim on the grid does anything; left: ${goblinsLeft().join('; ')}`,
      );
      return { cleared: false, shots, stuckAt: shots + 1, log };
    }
    const aim: Aim = {
      angle: Math.min(
        MAX_ANGLE,
        Math.max(MIN_ANGLE, best.aim.angle + (random() * 2 - 1) * AUDIT_ANGLE_ERROR),
      ),
      power: Math.min(
        1,
        Math.max(MIN_POWER, best.aim.power + (random() * 2 - 1) * AUDIT_POWER_ERROR),
      ),
    };
    physics.restore(start);
    physics.launch(aim);
    settle(physics, SETTLE_MAX);
    physics.removeRock();
    physics.takeEvents();
    shots++;
    const got = progressScore(before, physics.progress());
    log.push(
      `shot ${shots}: best grid aim ${fmt(best.aim)} (score ${best.score}); fired ${fmt(aim)} (score ${got}), ${physics.progress().goblinsOut}/${total} out`,
    );
  }
  if (!cleared()) log.push(`out of rocks; left: ${goblinsLeft().join('; ')}`);
  return { cleared: cleared(), shots, stuckAt: null, log };
}
