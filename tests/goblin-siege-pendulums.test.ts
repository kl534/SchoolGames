import { describe, expect, it } from 'vitest';
import { pendulumAim } from '../src/games/goblin-siege/dev';
import { fortFeatures } from '../src/games/goblin-siege/fort-features';
import { FORTS, type Fort } from '../src/games/goblin-siege/forts';
import { pendulumProblems } from '../src/games/goblin-siege/forts-check';
import {
  logCentre,
  pendulumAngle,
  pendulumRate,
  swingVelocity,
  type PendulumSpec,
} from '../src/games/goblin-siege/pendulums';
import { FIXED_STEP } from '../src/games/goblin-siege/elements';
import { createPhysics } from '../src/games/goblin-siege/physics';
import { pendulumsElement, takePendulumApi } from '../src/games/goblin-siege/plugins/pendulums';

const SPEC: PendulumSpec = { pivot: { x: 0, y: 6 }, length: 3, amp: 0.8, period: 3 };

/** A log over an empty stretch of ground, with a tall post and a goblin out at its far swing. */
const fortWith = (extra: Partial<Fort> = {}, spec: PendulumSpec = SPEC): Fort => ({
  name: 'Test',
  blocks: [
    { kind: 'wood', x: 5, y: 0.25, w: 3, h: 0.5 },
    { kind: 'stone', x: 5, y: 0.75, w: 1, h: 0.5 },
  ],
  goblins: [{ x: 5 }],
  pendulums: [spec],
  ...extra,
});

const world = (fort: Fort) => {
  const physics = createPhysics();
  const api = takePendulumApi();
  physics.build(fort, { sturdiness: 1 });
  return { physics, api };
};
const run = (physics: ReturnType<typeof createPhysics>, steps: number) => {
  for (let i = 0; i < steps; i++) physics.step(FIXED_STEP);
};

describe('pendulum maths', () => {
  it('swings as amp x sin(2 pi (t / period + phase))', () => {
    expect(pendulumAngle(SPEC, 0)).toBeCloseTo(0, 12);
    expect(pendulumAngle(SPEC, 0.75)).toBeCloseTo(0.8, 12);
    expect(pendulumAngle(SPEC, 2.25)).toBeCloseTo(-0.8, 12);
    expect(pendulumAngle({ ...SPEC, phase: 0.5 }, 0.75)).toBeCloseTo(-0.8, 12);
    const h = 1e-6;
    expect(pendulumRate(SPEC, 0.4)).toBeCloseTo(
      (pendulumAngle(SPEC, 0.4 + h) - pendulumAngle(SPEC, 0.4 - h)) / (2 * h),
      5,
    );
  });

  it('hangs from the pivot: the log centre is length + h/2 below it at rest', () => {
    const c = logCentre(SPEC, 0);
    expect(c.x).toBeCloseTo(0, 12);
    expect(c.y).toBeCloseTo(6 - 3.3, 12);
  });
});

describe('the pendulum plug-in', () => {
  it('is used by a fort with a log and by no old fort', () => {
    expect(fortFeatures(fortWith()).pendulums).toBe(1);
    expect(pendulumsElement.uses(fortFeatures(fortWith()), fortWith())).toBe(true);
    for (const fort of FORTS.slice(0, 150)) {
      expect(fortFeatures(fort).pendulums, fort.name).toBe(0);
      expect(pendulumsElement.uses(fortFeatures(fort), fort), fort.name).toBe(false);
    }
  });

  it('leaves a fort without logs alone', () => {
    const { physics, api } = world(FORTS[3]);
    run(physics, 120);
    expect(api.poses()).toEqual([]);
    expect(api.takeSnaps()).toEqual([]);
  });

  it('keeps the log exactly where the clock says, also after a snapshot and a replay', () => {
    const { physics, api } = world(fortWith());
    run(physics, 150);
    const pose = api.poses()[0];
    expect(pose.angle).toBeCloseTo(pendulumAngle(SPEC, 150 * FIXED_STEP), 6);
    const c = logCentre(SPEC, pose.angle);
    expect(pose.x - 26).toBeCloseTo(c.x, 6);
    expect(pose.y).toBeCloseTo(c.y, 6);
    const snap = physics.snapshot();
    run(physics, 200);
    const first = api.poses()[0];
    run(physics, 77);
    physics.restore(snap);
    run(physics, 200);
    expect(api.poses()[0]).toEqual(first);
  });

  it('is cut by a rock through the rope: the log turns heavy and falls with the swing speed', () => {
    const fort = fortWith({ goblins: [{ x: 5 }] });
    const aim = pendulumAim(fort);
    expect(aim).not.toBeNull();
    const { physics, api } = world(fort);
    physics.launch(aim!);
    let steps = 0;
    while (!api.snapped(0) && steps < 1200) {
      physics.step(FIXED_STEP);
      steps++;
    }
    expect(api.snapped(0)).toBe(true);
    expect(api.takeSnaps()).toHaveLength(1);
    // Right after the cut it moves with the swing's speed...
    const t = steps * FIXED_STEP;
    const before = api.poses()[0];
    physics.step(FIXED_STEP);
    const after = api.poses()[0];
    const v = swingVelocity(SPEC, t);
    expect((after.x - before.x) / FIXED_STEP).toBeCloseTo(v.vx, 0);
    // ...then it falls like any heavy body, down to the ground and still.
    run(physics, 600);
    expect(api.poses()[0].y).toBeLessThan(1);
    expect(api.poses()[0].snapped).toBe(true);
  });

  it('batters a goblin that stands in its arc', () => {
    const post = { kind: 'wood' as const, x: 2.4, y: 1.5, w: 0.4, h: 3 };
    const { physics } = world(fortWith({ blocks: [post], goblins: [{ x: 2.4 }] }));
    run(physics, 600);
    expect(physics.goblinsOut()[0]).toBe(true);
  });
});

describe('the pendulum layout rule', () => {
  it('passes a log over open ground', () => {
    expect(pendulumProblems(fortWith())).toEqual([]);
    expect(pendulumProblems(FORTS[0])).toEqual([]);
  });

  it('refuses a log that hits a block or a goblin', () => {
    const post = { kind: 'wood' as const, x: 2.4, y: 1.5, w: 0.4, h: 3 };
    expect(pendulumProblems(fortWith({ blocks: [post], goblins: [{ x: 5 }] })).join()).toMatch(
      /hits block 0/,
    );
    expect(
      pendulumProblems(fortWith({ goblins: [{ x: 2.4, y: 3.4, kind: 'balloon' }] })).join(),
    ).toMatch(/hits goblin 0/);
  });

  it('refuses a log that touches the ground, a rope too long or a swing too wide', () => {
    expect(pendulumProblems(fortWith({}, { ...SPEC, pivot: { x: 0, y: 3.5 } })).join()).toMatch(
      /ground/,
    );
    expect(pendulumProblems(fortWith({}, { ...SPEC, length: 7 })).join()).toMatch(/rope length/);
    expect(pendulumProblems(fortWith({}, { ...SPEC, amp: 1.3 })).join()).toMatch(/amplitude/);
  });
});
