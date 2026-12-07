import { describe, expect, it } from 'vitest';
import { FULL, runs } from './helpers/full';
import {
  BALLOON_UP,
  FORT_X,
  FORTS,
  type Fort,
  type GoblinSpec,
} from '../src/games/goblin-siege/forts';
import {
  createPhysics,
  FIXED_STEP,
  KING_HITS,
  KNOCK_GAP,
  SETTLE_MAX,
  TNT_CHAIN_DELAY,
  type Physics,
  type PhysicsEvent,
} from '../src/games/goblin-siege/physics';
import {
  flightTime,
  LAUNCH_POINT,
  MAX_SPEED,
  MIN_SPEED,
  pathPoint,
  type Aim,
} from '../src/games/goblin-siege/rules';
import { GRAVITY } from '../src/games/goblin-siege/rules';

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
      expect(physics.takeEvents().filter((e) => e.type !== 'thud')).toEqual([]);
      expect(physics.goblinsOut().every((o) => !o)).toBe(true);
      fort.goblins.forEach((g, n) => {
        if (g.kind === 'balloon') expect(physics.balloonOn(n)).toBe(true);
      });
      fort.blocks.forEach((spec, b) => {
        const pose = physics.block(b)!;
        expect(Math.abs(pose.x - (FORT_X + spec.x))).toBeLessThan(0.05);
        expect(Math.abs(pose.y - spec.y)).toBeLessThan(0.05);
      });
    },
  );
});

/** What one shot did to each goblin: knocked out, helmet off, a King hit taken or the balloon burst. */
function shoot(fort: Fort, aim: Aim): boolean[] {
  const physics = createPhysics();
  physics.build(fort);
  physics.launch(aim);
  runToSettled(physics);
  const out = physics.goblinsOut();
  return fort.goblins.map((g, i) => {
    if (out[i]) return true;
    if (g.kind === 'helmet') return !physics.helmetOn(i);
    if (g.kind === 'king') return physics.kingHits(i) < KING_HITS;
    if (g.kind === 'balloon') return !physics.balloonOn(i);
    return false;
  });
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

  // The forts of the newest phase; a quick run tests only those and a random four older ones.
  const NEWEST_FROM = 20;
  const older = FORTS.map((_, i) => i)
    .slice(0, NEWEST_FROM)
    .sort(() => Math.random() - 0.5)
    .slice(0, 4);
  const tested = FORTS.map((f, i) => [i, f.name] as const).filter(
    ([i]) => FULL || i >= NEWEST_FROM || older.includes(i),
  );

  it.each(tested)(
    'every goblin of fort %i (%s) can be knocked out, or lose its helmet or balloon, or take a King hit',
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

/** The aim at `angle` whose flight passes through the world point (x, y), or null if out of reach. */
function aimThrough(x: number, y: number, angle = 30): Aim | null {
  const a = (angle * Math.PI) / 180;
  const dx = x - LAUNCH_POINT.x;
  const drop = LAUNCH_POINT.y + Math.tan(a) * dx - y;
  if (drop <= 0) return null;
  const speed = Math.sqrt((GRAVITY * dx * dx) / (2 * Math.cos(a) ** 2 * drop));
  const power = (speed - MIN_SPEED) / (MAX_SPEED - MIN_SPEED);
  return power >= 0 && power <= 1 ? { angle, power } : null;
}

/** Throws a rock at the face of a 1 x 1 block at fort-local x, at height y (a flat 30 or 20 degree shot). */
function throwAtBlock(physics: Physics, x: number, y: number, angle = 30): void {
  const aim = aimThrough(FORT_X + x - 0.5 - 0.4, y, angle);
  expect(aim).not.toBeNull();
  physics.launch(aim!);
}

function collect(physics: Physics, seconds: number): PhysicsEvent[] {
  const all: PhysicsEvent[] = [];
  for (let i = 0; i < seconds / FIXED_STEP; i++) {
    physics.step(FIXED_STEP);
    all.push(...physics.takeEvents());
  }
  return all;
}

/** Steps until an event of this type shows up (at most `seconds`), and returns the events so far. */
function until(physics: Physics, type: PhysicsEvent['type'], seconds: number): PhysicsEvent[] {
  const all: PhysicsEvent[] = [];
  for (let i = 0; i < seconds / FIXED_STEP; i++) {
    physics.step(FIXED_STEP);
    all.push(...physics.takeEvents());
    if (all.some((e) => e.type === type)) break;
  }
  return all;
}

describe('TNT', () => {
  const tnt = (x: number, y = 0.5) => ({ kind: 'tnt' as const, x, y, w: 1, h: 1 });

  it(
    'explodes on a rock hit, flings a wood block 1.5 m away and emits a blast',
    {
      timeout: LONG,
    },
    () => {
      const fort: Fort = {
        name: 'Test',
        blocks: [tnt(0), { kind: 'wood', x: 1.5, y: 0.5, w: 1, h: 1 }],
        goblins: [],
      };
      const physics = createPhysics();
      physics.build(fort);
      run(physics, 0.5);
      expect(physics.block(0)).not.toBeNull();
      throwAtBlock(physics, 0, 0.5);
      const events = collect(physics, 3);
      expect(events.filter((e) => e.type === 'blast')).toHaveLength(1);
      expect(physics.block(0)).toBeNull();
      const wood = physics.block(1)!;
      expect(Math.hypot(wood.x - (FORT_X + 1.5), wood.y - 0.5)).toBeGreaterThanOrEqual(1);
      expect(physics.touchedFort).toBe(true);
    },
  );

  it('chains to a second TNT 2 m away', { timeout: LONG }, () => {
    const fort: Fort = { name: 'Test', blocks: [tnt(0), tnt(2)], goblins: [] };
    const physics = createPhysics();
    physics.build(fort);
    run(physics, 0.5);
    throwAtBlock(physics, 0, 0.5);
    const events = collect(physics, 3);
    const blasts = events.filter((e) => e.type === 'blast');
    expect(blasts.map((b) => (b.type === 'blast' ? b.index : -1)).sort()).toEqual([0, 1]);
    expect(physics.block(1)).toBeNull();
  });

  it('does not go off when it only stands there', { timeout: LONG }, () => {
    const physics = createPhysics();
    physics.build({ name: 'Test', blocks: [tnt(0)], goblins: [] });
    expect(collect(physics, 3)).toEqual([]);
    expect(physics.block(0)).not.toBeNull();
  });
});

/** A wide slab 1.5 m up with a goblin on it and a TNT crate or two, so it lands back on the slab. */
function slabFort(goblin: GoblinSpec, crates: number[]): Fort {
  return {
    name: 'Slab',
    blocks: [
      { kind: 'stone', x: 0, y: 0.75, w: 30, h: 1.5 },
      ...crates.map((x) => ({ kind: 'tnt' as const, x, y: 2.0, w: 1, h: 1 })),
    ],
    goblins: [goblin],
  };
}

describe('knocks', () => {
  /** Throws a rock at the crate beside the goblin and runs until it blasts; returns the events. */
  function blastBeside(physics: Physics): PhysicsEvent[] {
    run(physics, 0.5);
    throwAtBlock(physics, -1.2, 2.3, 20);
    return until(physics, 'blast', 3);
  }

  it(
    'takes a helmet off with the first hard knock and leaves the goblin in',
    {
      timeout: LONG,
    },
    () => {
      const physics = createPhysics();
      physics.build(slabFort({ x: 0.2, kind: 'helmet' }, [-1.2]));
      expect(physics.helmetOn(0)).toBe(true);
      const events = blastBeside(physics);
      expect(events.some((e) => e.type === 'blast')).toBe(true);
      expect(events.some((e) => e.type === 'helmetOff')).toBe(true);
      expect(physics.goblinsOut()[0]).toBe(false);
      expect(physics.helmetOn(0)).toBe(false);
    },
  );

  it(
    'knocks a helmetless goblin out with the next knock, after KNOCK_GAP',
    { timeout: LONG },
    () => {
      const physics = createPhysics();
      physics.build(slabFort({ x: 0.2, kind: 'helmet' }, [-1.2]));
      blastBeside(physics);
      expect(physics.goblinsOut()[0]).toBe(false);
      // Flung up by the blast, it comes down hard on the slab: a second knock, and out.
      collect(physics, 1 + KNOCK_GAP);
      expect(physics.goblinsOut()[0]).toBe(true);
    },
  );

  it('counts two blasts inside KNOCK_GAP as one knock', { timeout: LONG }, () => {
    expect(TNT_CHAIN_DELAY).toBeLessThan(KNOCK_GAP);
    const physics = createPhysics();
    physics.build(slabFort({ x: 0.2, kind: 'helmet' }, [-1.2, 1.3]));
    const events = [...blastBeside(physics), ...collect(physics, 0.2)];
    expect(events.filter((e) => e.type === 'blast')).toHaveLength(2);
    expect(events.filter((e) => e.type === 'helmetOff')).toHaveLength(1);
    expect(physics.goblinsOut()[0]).toBe(false);
  });

  it('knocks a plain goblin out with one blast', { timeout: LONG }, () => {
    const physics = createPhysics();
    physics.build(slabFort({ x: 0.2 }, [-1.2]));
    blastBeside(physics);
    expect(physics.goblinsOut()[0]).toBe(true);
  });

  it('knocks a helmeted goblin out at once when it falls to the ground', { timeout: LONG }, () => {
    const physics = createPhysics();
    physics.build({
      name: 'Low',
      blocks: [{ kind: 'wood', x: 0, y: 0.05, w: 2, h: 0.1 }],
      goblins: [{ x: 0, kind: 'helmet' }],
    });
    const events = collect(physics, 1);
    expect(physics.goblinsOut()[0]).toBe(true);
    expect(events.some((e) => e.type === 'helmetOff')).toBe(false);
    expect(events.some((e) => e.type === 'goblinOut')).toBe(true);
  });

  it('takes a hit off the King with one knock, and two put him out', { timeout: LONG }, () => {
    expect(KING_HITS).toBe(2);
    const physics = createPhysics();
    physics.build(slabFort({ x: 0.2, kind: 'king' }, [-1.2]));
    expect(physics.kingHits(0)).toBe(2);
    const events = blastBeside(physics);
    const hit = events.find((e) => e.type === 'kingHit');
    expect(hit && hit.type === 'kingHit' ? hit.hitsLeft : -1).toBe(1);
    expect(physics.kingHits(0)).toBe(1);
    expect(physics.goblinsOut()[0]).toBe(false);
    // He stays on the slab; a second rock straight at him is the second knock.
    run(physics, 3);
    expect(physics.goblinsOut()[0]).toBe(false);
    const king = physics.goblin(0);
    const second = aimThrough(king.x - 0.7 - 0.4, king.y, 30);
    expect(second).not.toBeNull();
    physics.launch(second!);
    until(physics, 'goblinOut', 4);
    expect(physics.goblinsOut()[0]).toBe(true);
    expect(physics.kingHits(0)).toBe(0);
  });

  it('puts the King out at once on the ground', { timeout: LONG }, () => {
    const physics = createPhysics();
    physics.build({
      name: 'Low',
      blocks: [{ kind: 'wood', x: 0, y: 0.05, w: 2, h: 0.1 }],
      goblins: [{ x: 0, kind: 'king' }],
    });
    collect(physics, 1);
    expect(physics.goblinsOut()[0]).toBe(true);
  });
});

describe('jelly blocks', () => {
  const jelly: Fort = {
    name: 'Jelly',
    blocks: [{ kind: 'jelly', x: 0, y: 1.5, w: 1.6, h: 3 }],
    goblins: [],
  };

  it(
    'bounces a rock off its top with at least half its speed along the normal',
    { timeout: LONG },
    () => {
      const physics = createPhysics();
      // A lone jelly block (a big one: a light block is pushed into the ground and takes the bounce).
      physics.build({
        name: 'Jelly',
        blocks: [{ kind: 'jelly', x: 0, y: 1.5, w: 4, h: 3 }],
        goblins: [],
      });
      run(physics, 0.5);
      const aim = aimThrough(FORT_X, 3 + 0.4 + 0.05, 55);
      expect(aim).not.toBeNull();
      physics.launch(aim!);
      let lastY = physics.rock()!.y;
      let fall = 0; // fastest downward speed before the bounce
      let rise = 0; // fastest upward speed after it
      let boings = 0;
      for (let i = 0; i < 8 / FIXED_STEP; i++) {
        physics.step(FIXED_STEP);
        boings += physics.takeEvents().filter((e) => e.type === 'jellyBoing').length;
        const y = physics.rock()?.y ?? lastY;
        const vy = (y - lastY) / FIXED_STEP;
        lastY = y;
        if (boings === 0) fall = Math.max(fall, -vy);
        else rise = Math.max(rise, vy);
      }
      expect(boings).toBeGreaterThan(0);
      expect(fall).toBeGreaterThan(5);
      expect(rise).toBeGreaterThanOrEqual(0.5 * fall);
    },
  );

  it('never breaks, and stands still on its own for 5 s', { timeout: LONG }, () => {
    const physics = createPhysics();
    physics.build({
      name: 'Jelly stack',
      blocks: [
        { kind: 'jelly', x: 0, y: 0.6, w: 1.2, h: 1.2 },
        { kind: 'wood', x: 0, y: 1.4, w: 1.2, h: 0.4 },
      ],
      goblins: [],
    });
    run(physics, 5);
    expect(physics.takeEvents().filter((e) => e.type !== 'thud')).toEqual([]);
    expect(physics.block(0)).not.toBeNull();
  });

  it('shows a wobble event for a hard hit, at most one per 0.15 s', { timeout: LONG }, () => {
    const physics = createPhysics();
    physics.build(jelly);
    run(physics, 0.5);
    const aim = aimThrough(FORT_X - 0.8 - 0.3, 1.5, 20);
    physics.launch(aim!);
    const events = collect(physics, 2);
    const boings = events.filter((e) => e.type === 'jellyBoing');
    expect(boings.length).toBeGreaterThan(0);
    expect(boings.length).toBeLessThanOrEqual(Math.ceil(2 / 0.15));
    expect(physics.block(0)).not.toBeNull();
  });
});

describe('balloon goblins', () => {
  const slab = { kind: 'stone' as const, x: 0, y: 0.75, w: 3, h: 1.5 };
  /** One balloon goblin floating 3 m up over the ground at x = 0, and one over a slab at x = 6. */
  const fort: Fort = {
    name: 'Test',
    blocks: [{ ...slab, x: 6 }],
    goblins: [
      { x: 0, kind: 'balloon', y: 3.5 },
      { x: 6, kind: 'balloon', y: 4.0 },
    ],
  };
  /** A rock that skims the top of the balloon (so it pops it but misses the goblin below). */
  const shootAt = (index: number): Physics => {
    const physics = createPhysics();
    physics.build(fort);
    run(physics, 0.5);
    const g = fort.goblins[index];
    const aim = [30, 40, 50, 60, 20]
      .map((angle) => aimThrough(FORT_X + g.x, g.y! + BALLOON_UP + 0.55, angle))
      .find((found) => found);
    expect(aim).toBeTruthy();
    physics.launch(aim!);
    return physics;
  };

  it('floats in place for 5 s', { timeout: LONG }, () => {
    const physics = createPhysics();
    physics.build(fort);
    expect(physics.balloonOn(0)).toBe(true);
    run(physics, 5);
    fort.goblins.forEach((g, i) => {
      const pose = physics.goblin(i);
      expect(Math.abs(pose.x - (FORT_X + g.x))).toBeLessThan(0.05);
      expect(Math.abs(pose.y - g.y!)).toBeLessThan(0.05);
      expect(physics.balloonOn(i)).toBe(true);
    });
    expect(physics.goblinsOut()).toEqual([false, false]);
    expect(collect(physics, 0.5)).toEqual([]);
  });

  it('pops when the rock passes through it and the goblin falls', { timeout: LONG }, () => {
    const physics = shootAt(0);
    const events = until(physics, 'balloonPop', 3);
    expect(events.some((e) => e.type === 'balloonPop' && e.index === 0)).toBe(true);
    expect(physics.balloonOn(0)).toBe(false);
    const y = physics.goblin(0).y;
    run(physics, 0.4);
    expect(y - physics.goblin(0).y).toBeGreaterThan(0.5);
    expect(physics.balloonOn(1)).toBe(true);
  });

  it('knocks a goblin out when the pop drops it onto the ground', { timeout: LONG }, () => {
    const physics = shootAt(0);
    const events = collect(physics, SETTLE_MAX);
    expect(events.findIndex((e) => e.type === 'balloonPop')).toBeGreaterThanOrEqual(0);
    expect(physics.goblinsOut()[0]).toBe(true);
  });

  it('leaves a goblin in when the pop drops it onto a block top', { timeout: LONG }, () => {
    const physics = shootAt(1);
    const events = collect(physics, SETTLE_MAX);
    expect(events.some((e) => e.type === 'balloonPop' && e.index === 1)).toBe(true);
    expect(physics.goblinsOut()[1]).toBe(false);
    const pose = physics.goblin(1);
    expect(pose.y).toBeLessThan(2.4);
    expect(pose.y).toBeGreaterThan(1.5);
    expect(physics.balloonOn(1)).toBe(false);
  });

  it('pops a balloon within range of a blast', { timeout: LONG }, () => {
    const withTnt: Fort = {
      name: 'Test',
      blocks: [{ kind: 'tnt', x: 1.0, y: 0.5, w: 1, h: 1 }],
      goblins: [{ x: 0, kind: 'balloon', y: 2.2 }],
    };
    const physics = createPhysics();
    physics.build(withTnt);
    run(physics, 0.5);
    throwAtBlock(physics, 1.0, 0.5, 20);
    const events = collect(physics, 3);
    expect(events.some((e) => e.type === 'blast')).toBe(true);
    expect(events.some((e) => e.type === 'balloonPop')).toBe(true);
  });

  it('drags the goblin along when the block it is tied to falls', { timeout: LONG }, () => {
    const tied: Fort = {
      name: 'Test',
      blocks: [{ kind: 'wood', x: 0, y: 0.75, w: 0.8, h: 1.5 }],
      goblins: [{ x: 0, kind: 'balloon', y: 3.5 }],
    };
    const physics = createPhysics();
    physics.build(tied);
    run(physics, 0.5);
    // A rock at the tower's side knocks it over; the tied goblin moves with it.
    throwAtBlock(physics, 0, 1.0, 30);
    run(physics, 4);
    const g = physics.goblin(0);
    expect(g.y).toBeLessThan(3.0);
    expect(physics.balloonOn(0)).toBe(true);
  });
});
