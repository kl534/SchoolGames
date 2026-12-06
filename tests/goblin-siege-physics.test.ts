import { describe, expect, it } from 'vitest';
import { runs } from './helpers/full';
import { FORT_X, FORTS, type Fort } from '../src/games/goblin-siege/forts';
import {
  createPhysics,
  FIXED_STEP,
  SETTLE_MAX,
  type Physics,
} from '../src/games/goblin-siege/physics';
import { flightTime, pathPoint, type Aim } from '../src/games/goblin-siege/rules';

/** Real physics for a whole fort takes a second or so a shot. */
const LONG = 120_000;

const EMPTY: Fort = { name: 'Empty', blocks: [], goblins: [] };

function run(physics: Physics, seconds: number): void {
  for (let i = 0; i < seconds / FIXED_STEP; i++) physics.step(FIXED_STEP);
}

/** Runs until the physics says it has settled (at most SETTLE_MAX + 1 s), and returns that time. */
function runToSettled(physics: Physics): number {
  for (let i = 0; i < (SETTLE_MAX + 1) / FIXED_STEP; i++) {
    physics.step(FIXED_STEP);
    if (physics.settled()) break;
  }
  return physics.time;
}

describe('forts at rest', () => {
  it.each(FORTS.map((f, i) => [i, f.name] as const))(
    'fort %i (%s) stands still on its own',
    { timeout: LONG },
    (i) => {
      const fort = FORTS[i];
      const physics = createPhysics();
      physics.build(fort);
      run(physics, 5);
      expect(physics.goblinsOut().every((o) => !o)).toBe(true);
      fort.blocks.forEach((spec, b) => {
        const pose = physics.block(b)!;
        expect(Math.abs(pose.x - (FORT_X + spec.x))).toBeLessThan(0.05);
        expect(Math.abs(pose.y - spec.y)).toBeLessThan(0.05);
      });
    },
  );
});

/** Fires one shot into a fort and returns which goblins ended up out. */
function shoot(fort: Fort, aim: Aim): boolean[] {
  const physics = createPhysics();
  physics.build(fort);
  physics.launch(aim);
  runToSettled(physics);
  return physics.goblinsOut();
}

describe('reachability', () => {
  const angles: number[] = [];
  for (let a = 15; a <= 75; a += 5) angles.push(a);
  const powers: number[] = [];
  for (let p = 0.3; p <= 1.0001; p += 0.05) powers.push(Math.round(p * 100) / 100);
  const grid = angles.flatMap((angle) => powers.map((power) => ({ angle, power })));
  // The quick run walks a stride through the grid, so it still covers every angle and power.
  const stride = runs(1, 7);
  const tries = runs(grid.length, 80);

  it.each(FORTS.map((f, i) => [i, f.name] as const))(
    'every goblin of fort %i (%s) can be knocked out',
    { timeout: 600_000 },
    (i) => {
      const fort = FORTS[i];
      const unreached = new Set(fort.goblins.map((_, g) => g));
      for (let k = 0; k < tries && unreached.size > 0; k++) {
        const aim = grid[(k * stride) % grid.length];
        const out = shoot(fort, aim);
        out.forEach((o, g) => o && unreached.delete(g));
      }
      expect([...unreached]).toEqual([]);
    },
  );
});

describe('a shot into empty space', () => {
  it('lands where the analytic path says and settles', { timeout: LONG }, () => {
    const aim: Aim = { angle: 60, power: 0.5 };
    const physics = createPhysics();
    physics.build(EMPTY);
    physics.launch(aim);
    let landed: number | null = null;
    for (let i = 0; i < (SETTLE_MAX + 1) / FIXED_STEP; i++) {
      physics.step(FIXED_STEP);
      const rock = physics.rock();
      if (landed === null && rock && rock.y <= 0.4 + 0.01 && physics.time > 0.5) landed = rock.x;
      if (physics.settled()) break;
    }
    expect(landed).not.toBeNull();
    expect(Math.abs(landed! - pathPoint(aim, flightTime(aim)).x)).toBeLessThan(0.3);
    expect(physics.settled()).toBe(true);
    expect(physics.time).toBeLessThan(SETTLE_MAX);
  });
});

describe('settling', () => {
  it('is always true by SETTLE_MAX and goblins never come back', { timeout: LONG }, () => {
    const shots: Aim[] = [
      { angle: 40, power: 1 },
      { angle: 20, power: 0.9 },
      { angle: 70, power: 0.6 },
    ];
    for (const fort of [FORTS[0], FORTS[3], FORTS[5]]) {
      for (const aim of shots) {
        const physics = createPhysics();
        physics.build(fort);
        physics.launch(aim);
        let before = physics.goblinsOut();
        for (let i = 0; i < (SETTLE_MAX + 0.5) / FIXED_STEP; i++) {
          physics.step(FIXED_STEP);
          const now = physics.goblinsOut();
          before.forEach((o, g) => o && expect(now[g]).toBe(true));
          before = now;
        }
        expect(physics.settled()).toBe(true);
      }
    }
  });
});
