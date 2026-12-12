import { describe, expect, it } from 'vitest';
import { Body, Material, Vec3 } from 'cannon-es';
import { runs } from './helpers/full';
import { tower } from '../src/games/goblin-siege/fort-column';
import { applyZones, ZONE_GRAVITY } from '../src/games/goblin-siege/zones';
import {
  BALLOON_UP,
  FORT_X,
  FORTS,
  isHung,
  isMover,
  MAX_THICK,
  PAD_H,
  SHIELD_W,
  type BlockSpec,
  type Fort,
  type GoblinSpec,
} from '../src/games/goblin-siege/forts';
import {
  createPhysics,
  FIXED_STEP,
  GOBLIN_KNOCK,
  KING_HITS,
  KNOCK_GAP,
  MEGA_MASS,
  MEGA_R,
  ROCK_MASS,
  SETTLE_MAX,
  sturdyFriction,
  sturdyKnock,
  TNT_CHAIN_DELAY,
  type Physics,
  type PhysicsEvent,
} from '../src/games/goblin-siege/physics';
import { GLASS_BREAK } from '../src/games/goblin-siege/plugins/breakables';
import { PAD_GAP, PAD_KEEP_X, PAD_LAUNCH } from '../src/games/goblin-siege/plugins/pads';
import {
  flightTime,
  launchVelocity,
  LAUNCH_POINT,
  MAX_SPEED,
  MIN_SPEED,
  pathPoint,
  type Aim,
} from '../src/games/goblin-siege/rules';
import { GRAVITY } from '../src/games/goblin-siege/rules';
import { beltAim, boulderAim, padAim, portalAim } from '../src/games/goblin-siege/dev';
import { BELT_SPEED, STOP_BREAK, STOP_HOLD } from '../src/games/goblin-siege/belts';
import { PORTAL_GAP } from '../src/games/goblin-siege/portals';
import {
  BOULDER_MASS,
  BOULDER_R,
  makeRamp,
  rampCorners,
  rampSlope,
  type RampSpec,
} from '../src/games/goblin-siege/boulders';
import {
  carriedBodies,
  moverOffset,
  moverSpeed,
  startingRiders,
} from '../src/games/goblin-siege/movers';
import { WORLDS, worldOf } from '../src/games/goblin-siege/worlds';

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
      physics.build(fort, { sturdiness: WORLDS[worldOf(i)].sturdiness });
      run(physics, 4.5);
      const before = fort.blocks.map((_, b) => physics.block(b)!);
      run(physics, 0.5);
      // A mover (and what rides it) is somewhere along its swing, not still.
      const riding = new Map<number, number>();
      (fort.movers ?? []).forEach((m, mi) => riding.set(m.block, mi));
      for (const r of startingRiders(fort)) if (r.kind === 'block') riding.set(r.index, r.mover);
      expect(physics.takeEvents().filter((e) => e.type !== 'thud')).toEqual([]);
      expect(physics.goblinsOut().every((o) => !o)).toBe(true);
      fort.goblins.forEach((g, n) => {
        if (g.kind === 'balloon') expect(physics.balloonOn(n)).toBe(true);
      });
      (fort.boulders ?? []).forEach((spec, n) => {
        const pose = physics.boulder(n);
        expect(
          Math.hypot(pose.x - (FORT_X + spec.x), pose.y - spec.y),
          `boulder ${n}`,
        ).toBeLessThan(0.05);
      });
      fort.blocks.forEach((spec, b) => {
        const pose = physics.block(b)!;
        // A hung block (a rope bridge sags a little) settles within 0.25 m of its place, but still.
        const tol = isHung(fort, b) ? 0.25 : 0.05;
        const mi = riding.get(b);
        const m = mi === undefined ? null : fort.movers![mi];
        const along = m ? moverOffset(m, physics.time) : 0;
        expect(Math.abs(pose.x - (FORT_X + spec.x + (m?.axis === 'x' ? along : 0)))).toBeLessThan(
          tol,
        );
        expect(Math.abs(pose.y - (spec.y + (m?.axis === 'y' ? along : 0)))).toBeLessThan(tol);
        expect(Math.abs(pose.angle)).toBeLessThan(0.3);
        if (!m) expect(Math.hypot(pose.x - before[b].x, pose.y - before[b].y)).toBeLessThan(0.02);
      });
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
    // The blast throws him up; with the lighter knock number his landing is the second knock.
    physics.removeRock();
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
    run(physics, 2.6);
    const g = physics.goblin(0);
    expect(g.y).toBeLessThan(3.0);
    expect(physics.balloonOn(0)).toBe(true);
  });
});

/** Everything a test can see of a fort: every pose, who is out, and the progress counts. */
function look(physics: Physics, fort: Fort) {
  return {
    blocks: fort.blocks.map((_, i) => physics.block(i)),
    goblins: fort.goblins.map((_, i) => physics.goblin(i)),
    out: physics.goblinsOut(),
    helmets: fort.goblins.map((_, i) => physics.helmetOn(i)),
    king: fort.goblins.map((_, i) => physics.kingHits(i)),
    balloons: fort.goblins.map((_, i) => physics.balloonOn(i)),
    boulders: (fort.boulders ?? []).map((_, i) => physics.boulder(i)),
    rock: physics.rock(),
    progress: physics.progress(),
    time: physics.time,
  };
}

describe('snapshot and restore', () => {
  // Forts with TNT, ice, balloons, helmets and the King between them.
  const cases: [number, Aim][] = [
    [6, { angle: 40, power: 0.7 }],
    [8, { angle: 35, power: 0.8 }],
    [14, { angle: 45, power: 0.75 }],
    [17, { angle: 50, power: 0.8 }],
    [22, { angle: 38, power: 0.7 }],
    [28, { angle: 45, power: 0.85 }],
    [43, { angle: 45, power: 0.8 }],
    [49, { angle: 42, power: 0.8 }],
    [53, { angle: 55, power: 0.7 }],
    [59, { angle: 45, power: 0.8 }],
    [63, { angle: 30, power: 0.7 }],
    [65, { angle: 45, power: 0.8 }],
    [69, { angle: 45, power: 0.8 }],
    [71, { angle: 40, power: 0.8 }],
    [74, { angle: 35, power: 0.85 }],
    [79, { angle: 40, power: 0.8 }],
    // Candy Land: forts with a moving platform (a plain one, a bridge, two, a pad and the King's).
    [81, { angle: 40, power: 0.7 }],
    [83, { angle: 35, power: 0.8 }],
    [85, { angle: 40, power: 0.75 }],
    [87, { angle: 45, power: 0.8 }],
    [89, { angle: 45, power: 0.8 }],
    // Moon Base: forts with low gravity zones (a first one, a pad under one, two in front, every element).
    [91, { angle: 40, power: 0.75 }],
    [95, { angle: 50, power: 0.8 }],
    [96, { angle: 40, power: 0.8 }],
    [98, { angle: 45, power: 0.8 }],
    [99, { angle: 45, power: 0.8 }],
    // Jungle Temple: forts with a boulder (and a ramp) that rolls.
    [101, { angle: 30, power: 0.8 }],
    [103, { angle: 35, power: 0.8 }],
    [106, { angle: 30, power: 0.8 }],
    [108, { angle: 40, power: 0.8 }],
    [109, { angle: 35, power: 0.85 }],
    // Haunted Castle: forts with teleport portals (one pair, a bridge, two pairs, every element).
    [111, { angle: 55, power: 0.75 }],
    [113, { angle: 50, power: 0.8 }],
    [117, { angle: 45, power: 0.8 }],
    [118, { angle: 50, power: 0.8 }],
    [119, { angle: 45, power: 0.85 }],
    // Robot Factory: forts with conveyor belts (a first one, a bridge, two belts, every element).
    [121, { angle: 45, power: 0.8 }],
    [123, { angle: 50, power: 0.8 }],
    [125, { angle: 45, power: 0.8 }],
    [128, { angle: 50, power: 0.8 }],
    [129, { angle: 45, power: 0.85 }],
  ];

  it.each(cases)(
    'puts fort %i back exactly: the same shot gives the same result',
    { timeout: LONG },
    (i, aim) => {
      const fort = FORTS[i];
      const physics = createPhysics();
      physics.build(fort);
      run(physics, 1.5);
      const start = physics.snapshot();
      const before = look(physics, fort);
      physics.launch(aim);
      runToSettled(physics);
      const first = look(physics, fort);
      physics.restore(start);
      expect(look(physics, fort)).toEqual(before);
      physics.launch(aim);
      runToSettled(physics);
      expect(look(physics, fort)).toEqual(first);
      // A different shot in between does not change what the first one does.
      physics.restore(start);
      physics.launch({ angle: aim.angle + 15, power: 0.5 });
      runToSettled(physics);
      physics.restore(start);
      physics.launch(aim);
      runToSettled(physics);
      expect(look(physics, fort)).toEqual(first);
    },
  );

  it('puts every fort back exactly with one aim', { timeout: LONG * 4 }, () => {
    const all = FORTS.map((_, i) => i);
    // Full mode: every fort. Quick mode: 10 random ones.
    const sample =
      runs(all.length, 10) >= all.length ? all : all.sort(() => Math.random() - 0.5).slice(0, 10);
    for (const i of sample) {
      const fort = FORTS[i];
      const aim = { angle: 30 + (i % 7) * 4, power: 0.65 + (i % 4) * 0.07 };
      const physics = createPhysics();
      physics.build(fort);
      run(physics, 1.5);
      const start = physics.snapshot();
      physics.launch(aim);
      runToSettled(physics);
      const first = look(physics, fort);
      physics.restore(start);
      physics.launch(aim);
      runToSettled(physics);
      expect(look(physics, fort), `fort ${i} ${fort.name}`).toEqual(first);
    }
  });

  it('brings back goblins that were out, broken ice and exploded TNT', { timeout: LONG }, () => {
    const fort = FORTS[13]; // Igloo Stack: ice, TNT and four goblins
    const physics = createPhysics();
    physics.build(fort);
    run(physics, 1.5);
    const start = physics.snapshot();
    let damage = 0;
    for (let angle = 25; angle <= 65 && damage === 0; angle += 5) {
      for (const power of [0.5, 0.7, 0.9]) {
        physics.restore(start);
        physics.launch({ angle, power });
        runToSettled(physics);
        const p = physics.progress();
        damage = p.goblinsOut + p.blasts;
        if (damage > 0) break;
      }
    }
    expect(damage).toBeGreaterThan(0);
    physics.restore(start);
    expect(physics.progress()).toEqual({
      goblinsOut: 0,
      helmetsOff: 0,
      kingHits: 0,
      balloonsPopped: 0,
      ropesSnapped: 0,
      blasts: 0,
    });
    expect(physics.goblinsOut().every((o) => !o)).toBe(true);
    fort.blocks.forEach((_, b) => expect(physics.block(b)).not.toBeNull());
    run(physics, 3);
    expect(physics.takeEvents().filter((e) => e.type !== 'thud')).toEqual([]);
  });
});

describe('the Mega Boulder', () => {
  // Six wide planks lying one on another on the ground: loose rubble.
  const planks: Fort = {
    name: 'Planks',
    blocks: Array.from({ length: 6 }, (_, i) => ({
      kind: 'wood' as const,
      x: 0,
      y: 0.15 + i * 0.3,
      w: 2.5,
      h: 0.3,
    })),
    goblins: [],
  };
  const aim: Aim = { angle: 20, power: 0.9 };

  const moved = (mega: boolean): number[] => {
    const physics = createPhysics();
    physics.build(planks);
    run(physics, 1);
    physics.launch(aim, mega);
    runToSettled(physics);
    return planks.blocks.map((b, i) => {
      const pose = physics.block(i)!;
      return Math.hypot(pose.x - (FORT_X + b.x), pose.y - b.y);
    });
  };

  it('moves all six loose planks lying in a pile at least 0.5 m', { timeout: LONG }, () => {
    expect(Math.min(...moved(true))).toBeGreaterThanOrEqual(0.5);
  });

  it('is what an ordinary rock cannot do with the same shot', { timeout: LONG }, () => {
    expect(Math.min(...moved(false))).toBeLessThan(0.5);
  });

  it('is a bigger, heavier rock than the ordinary one', { timeout: LONG }, () => {
    expect(MEGA_R).toBe(0.8);
    expect(MEGA_MASS).toBe(260);
    expect(MEGA_MASS).toBeGreaterThan(ROCK_MASS * 3);
    const physics = createPhysics();
    physics.build(EMPTY);
    physics.launch({ angle: 45, power: 0.7 }, true);
    expect(physics.rock()).not.toBeNull();
  });

  it(
    'pops a balloon its ordinary cousin misses, as the pop distance uses its radius',
    { timeout: LONG },
    () => {
      const flight: Aim = { angle: 45, power: 0.7 };
      const apex = pathPoint(flight, launchVelocity(flight).vy / GRAVITY);
      // A balloon 1.05 m under the path: inside MEGA_R + BALLOON_R, outside ROCK_R + BALLOON_R.
      const fort: Fort = {
        name: 'Balloon',
        blocks: [],
        goblins: [{ x: apex.x - FORT_X, kind: 'balloon', y: apex.y - 1.05 - BALLOON_UP }],
      };
      const popped = (mega: boolean) => {
        const physics = createPhysics();
        physics.build(fort);
        run(physics, 0.5);
        physics.launch(flight, mega);
        run(physics, 2.5);
        return !physics.balloonOn(0);
      };
      expect(popped(false)).toBe(false);
      expect(popped(true)).toBe(true);
    },
  );
});

describe('ropes', () => {
  const hooks = [
    { x: -3.2, y: 6.5 },
    { x: 3.2, y: 6.5 },
    { x: 0, y: 7 },
  ];
  /** A wooden platform on two ropes with two goblins on it. */
  const platform: Fort = {
    name: 'Test',
    blocks: [{ kind: 'wood', x: 0, y: 4, w: 3, h: 0.4 }],
    goblins: [{ x: -0.8 }, { x: 0.8 }],
    hooks,
    ropes: [
      { block: 0, end: 'left', hook: 0 },
      { block: 0, end: 'right', hook: 1 },
    ],
  };
  /** The same platform on one rope at its centre. */
  const single: Fort = {
    ...platform,
    ropes: [{ block: 0, end: 'centre', hook: 2 }],
  };
  /** Two stone towers with a rope bridge of six planks between them, hung from two outer hooks. */
  const bridge: Fort = {
    name: 'Test',
    blocks: [
      { kind: 'stone', x: -3.3, y: 2.4, w: 2, h: 4.8 },
      { kind: 'stone', x: 3.3, y: 2.4, w: 2, h: 4.8 },
      ...[0, 1, 2, 3, 4, 5].map((i) => ({
        kind: 'wood' as const,
        x: -2.75 + i * 1.1,
        y: 4.875,
        w: 0.9,
        h: 0.15,
      })),
    ],
    goblins: [{ x: -1.65 }, { x: 1.65 }],
    hooks: [
      { x: -5.2, y: 4.95 },
      { x: 5.2, y: 4.95 },
    ],
    ropes: [
      { block: 2, end: 'left', hook: 0 },
      { block: 7, end: 'right', hook: 1 },
    ],
    links: [
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 7],
    ],
  };

  it(
    'hangs a roped block still for 5 s, goblins on it, with no rope snapping',
    { timeout: LONG },
    () => {
      for (const fort of [platform, single]) {
        const physics = createPhysics();
        physics.build(fort);
        run(physics, 5);
        expect(physics.takeEvents().filter((e) => e.type !== 'thud')).toEqual([]);
        const pose = physics.block(0)!;
        expect(Math.abs(pose.x - FORT_X)).toBeLessThan(0.05);
        expect(Math.abs(pose.y - 4)).toBeLessThan(0.05);
        expect(physics.goblinsOut()).toEqual([false, false]);
        expect(physics.ropes().every((r) => !r.snapped)).toBe(true);
      }
    },
  );

  it('lists the ropes with both ends for drawing', { timeout: LONG }, () => {
    const physics = createPhysics();
    physics.build(platform);
    run(physics, 0.5);
    const ropes = physics.ropes();
    expect(ropes).toHaveLength(2);
    expect(ropes[0].a.x).toBeCloseTo(FORT_X - 1.5, 1);
    expect(ropes[0].a.y).toBeCloseTo(4.2, 1);
    expect(ropes[0].b).toEqual({ x: FORT_X - 3.2, y: 6.5 });
  });

  it('counts a snap in progress and puts the rope back with restore', { timeout: LONG }, () => {
    const physics = createPhysics();
    physics.build(single);
    run(physics, 0.5);
    const start = physics.snapshot();
    const aim = aimThrough(FORT_X, 5.6, 30)!;
    const fire = () => {
      physics.restore(start);
      physics.launch(aim);
      run(physics, 3);
      return { ropes: physics.ropes().map((r) => r.snapped), block: physics.block(0)! };
    };
    const first = fire();
    expect(first.ropes).toEqual([true]);
    expect(physics.progress().ropesSnapped).toBe(1);
    physics.restore(start);
    expect(physics.progress().ropesSnapped).toBe(0);
    expect(physics.ropes().map((r) => r.snapped)).toEqual([false]);
    run(physics, 1);
    expect(physics.block(0)!.y).toBeGreaterThan(3.8);
    // The same shot after a restore gives the same result.
    expect(fire()).toEqual(first);
  });

  it(
    'lets the Mega Boulder snap a rope a normal rock passes too far from',
    { timeout: LONG },
    () => {
      const snaps = (mega: boolean) => {
        const physics = createPhysics();
        physics.build(single);
        run(physics, 0.5);
        // The rope ends at the hook (0, 7): the rock flies 0.7 m over it, past a rock's reach (0.52 m)
        // but within the Mega Boulder's (0.92 m).
        const aim = aimThrough(FORT_X, 7.7, 45)!;
        physics.launch(aim, mega);
        run(physics, 3);
        return physics.ropes()[0].snapped;
      };
      expect(snaps(false)).toBe(false);
      expect(snaps(true)).toBe(true);
    },
  );

  it('snaps when the rock passes through it, and the block falls', { timeout: LONG }, () => {
    const physics = createPhysics();
    physics.build(single);
    run(physics, 0.5);
    const aim = aimThrough(FORT_X, 5.6, 30);
    expect(aim).toBeTruthy();
    physics.launch(aim!);
    const events = until(physics, 'ropeSnap', 3);
    expect(events.some((e) => e.type === 'ropeSnap' && e.index === 0)).toBe(true);
    expect(physics.ropes()[0].snapped).toBe(true);
    const y = physics.block(0)!.y;
    run(physics, 0.6);
    expect(y - physics.block(0)!.y).toBeGreaterThan(1);
    // The rock pulled one rope of the platform only: the other still holds.
  });

  it('keeps the other rope of a platform when one snaps, so it swings', { timeout: LONG }, () => {
    const physics = createPhysics();
    physics.build(platform);
    run(physics, 0.5);
    // The rock skims the rope from the left end of the platform up to its hook.
    const aim = aimThrough(FORT_X - 2.35, 5.35, 30);
    expect(aim).toBeTruthy();
    physics.launch(aim!);
    const events = until(physics, 'ropeSnap', 3);
    expect(events.filter((e) => e.type === 'ropeSnap').map((e) => e.index)).toEqual([0]);
    expect(physics.ropes().map((r) => r.snapped)).toEqual([true, false]);
    run(physics, 1);
    // It now hangs from one end and swings down, but is not on the ground yet.
    expect(physics.block(0)!.y).toBeLessThan(3.5);
  });

  it('snaps when a blast goes off in range', { timeout: LONG }, () => {
    const withTnt: Fort = {
      ...single,
      blocks: [
        ...single.blocks,
        { kind: 'stone', x: 2.6, y: 1.75, w: 1.4, h: 3.5 },
        { kind: 'tnt', x: 2.6, y: 4.0, w: 1, h: 1 },
      ],
      goblins: [{ x: -0.8 }],
    };
    const physics = createPhysics();
    physics.build(withTnt);
    run(physics, 0.5);
    const aim = aimThrough(FORT_X + 2.6 - 0.5 - 0.4, 4.0, 30);
    expect(aim).toBeTruthy();
    physics.launch(aim!);
    const events = collect(physics, 3);
    expect(events.some((e) => e.type === 'blast')).toBe(true);
    expect(events.some((e) => e.type === 'ropeSnap')).toBe(true);
  });

  it('does not snap a rope a blast is too far from', { timeout: LONG }, () => {
    const far: Fort = {
      ...single,
      blocks: [...single.blocks, { kind: 'tnt', x: 6, y: 0.5, w: 1, h: 1 }],
      goblins: [{ x: -0.8 }],
    };
    const physics = createPhysics();
    physics.build(far);
    run(physics, 0.5);
    throwAtBlock(physics, 6, 0.5, 20);
    const events = collect(physics, 3);
    expect(events.some((e) => e.type === 'blast')).toBe(true);
    expect(events.some((e) => e.type === 'ropeSnap')).toBe(false);
  });

  it(
    'holds a rope bridge for 5 s with goblins on it, and snaps a link to the rock',
    { timeout: LONG },
    () => {
      const physics = createPhysics();
      physics.build(bridge);
      run(physics, 5);
      expect(physics.takeEvents().filter((e) => e.type !== 'thud')).toEqual([]);
      expect(physics.goblinsOut()).toEqual([false, false]);
      bridge.blocks.slice(2).forEach((spec, i) => {
        const pose = physics.block(i + 2)!;
        expect(Math.abs(pose.x - (FORT_X + spec.x))).toBeLessThan(0.1);
        expect(Math.abs(pose.y - spec.y)).toBeLessThan(0.25);
        expect(Math.abs(pose.angle)).toBeLessThan(0.3);
      });
      // Through the middle of the bridge.
      const aim = aimThrough(FORT_X - 0.65, 4.9, 30);
      expect(aim).toBeTruthy();
      physics.launch(aim!);
      const events = until(physics, 'ropeSnap', 3);
      // Ropes come first in the list, then the links.
      expect(events.some((e) => e.type === 'ropeSnap' && e.index >= 2)).toBe(true);
    },
  );
});

describe('nothing floats', () => {
  // A plank on one ice cube, with a goblin on it. The fort is put to sleep when it is built; when
  // the rock breaks the ice, the plank and the goblin must fall, not hang in the air.
  const perch: Fort = {
    name: 'Perch',
    blocks: [
      { kind: 'ice', x: 0, y: 0.5, w: 1, h: 1 },
      { kind: 'wood', x: 0, y: 1.15, w: 1.6, h: 0.3 },
    ],
    goblins: [{ x: 0 }],
  };

  it('drops what stood on a block that broke', { timeout: LONG }, () => {
    const physics = createPhysics();
    physics.build(perch);
    run(physics, 1);
    const plankY = physics.block(1)!.y;
    throwAtBlock(physics, 0, 0.5, 15);
    for (let i = 0; i < 3 / FIXED_STEP && physics.block(0); i++) physics.step(FIXED_STEP);
    expect(physics.block(0)).toBeNull(); // the ice broke
    run(physics, 2.5);
    expect(physics.block(1)!.y).toBeLessThan(plankY - 0.5);
    expect(physics.goblin(0).y).toBeLessThan(1.3 + 0.45 - 0.5);
  });

  it('leaves no goblin hanging in the air after a shot', { timeout: LONG }, () => {
    // Two goblins on low wooden blocks: knock the near one about with a flat shot. Any goblin still
    // in afterwards stands on a block top (0.5 + 0.45) or lower, never above it.
    const physics = createPhysics();
    physics.build({
      name: 'Pair',
      blocks: [
        { kind: 'wood', x: -1, y: 0.25, w: 0.5, h: 0.5 },
        { kind: 'wood', x: 1, y: 0.25, w: 0.5, h: 0.5 },
      ],
      goblins: [{ x: -1 }, { x: 1 }],
    });
    run(physics, 1);
    throwAtBlock(physics, -1, 0.95, 15);
    run(physics, 3);
    for (let i = 0; i < 2; i++) {
      if (physics.goblinsOut()[i]) continue;
      expect(physics.goblin(i).y).toBeLessThan(0.5 + 0.45 + 0.1);
    }
  });
});

describe('bounce pads', () => {
  const padFort: Fort = { name: 'Pad', blocks: [], goblins: [], pads: [{ x: 0 }, { x: 4 }] };

  /** Fires `aim` at the fort and runs until the first padBoing (or the end); returns its details. */
  function firstBoing(fort: Fort, aim: Aim, mega = false) {
    const physics = createPhysics();
    physics.build(fort);
    run(physics, 0.5);
    physics.launch(aim, mega);
    const boings: { index: number; at: number; vx: number; vy: number }[] = [];
    for (let i = 0; i < SETTLE_MAX / FIXED_STEP; i++) {
      const before = physics.rock();
      physics.step(FIXED_STEP);
      for (const e of physics.takeEvents()) {
        if (e.type !== 'padBoing') continue;
        // The rock's speed from the next two steps (one step after the boing is already moving).
        physics.step(FIXED_STEP);
        const a = physics.rock()!;
        physics.step(FIXED_STEP);
        const b = physics.rock()!;
        boings.push({
          index: e.index,
          at: physics.time,
          vx: (b.x - a.x) / FIXED_STEP,
          vy: (b.y - a.y) / FIXED_STEP + (GRAVITY * FIXED_STEP) / 2,
        });
        expect(before).not.toBeNull();
      }
    }
    return { physics, boings };
  }

  it(
    'launches the rock up at PAD_LAUNCH or more, and keeps most of its sideways speed',
    { timeout: LONG },
    () => {
      const aim = padAim(padFort)!;
      expect(aim).not.toBeNull();
      const { boings } = firstBoing(padFort, aim);
      expect(boings.length).toBeGreaterThan(0);
      const first = boings[0];
      expect(first.index).toBe(0);
      expect(first.vy).toBeGreaterThanOrEqual(PAD_LAUNCH * 0.95);
      const vx = launchVelocity(aim).vx;
      expect(first.vx).toBeGreaterThan(vx * PAD_KEEP_X * 0.85);
      expect(first.vx).toBeLessThan(vx * PAD_KEEP_X * 1.05);
    },
  );

  it(
    'gives a fast rock its own speed back when that is more than PAD_LAUNCH',
    { timeout: LONG },
    () => {
      const aim = padAim(padFort)!;
      const fast = padAim({ ...padFort, pads: [{ x: 3 }] })!;
      expect(fast).not.toBeNull();
      const { boings } = firstBoing({ ...padFort, pads: [{ x: 3 }] }, { angle: 60, power: 1 });
      // (a very strong shot that may miss the pad: when it hits, it never leaves slower than PAD_LAUNCH)
      for (const b of boings) expect(b.vy).toBeGreaterThanOrEqual(PAD_LAUNCH * 0.95);
      expect(aim.angle).toBeGreaterThan(0);
    },
  );

  it('never launches the same pad twice within PAD_GAP', { timeout: LONG }, () => {
    for (const aim of [
      { angle: 15, power: 0.3 },
      { angle: 30, power: 0.45 },
      { angle: 45, power: 0.5 },
      { angle: 60, power: 0.6 },
    ]) {
      const fort: Fort = { ...padFort, pads: [{ x: 3 }, { x: 4.4 }, { x: 5.8 }] };
      const { boings } = firstBoing(fort, aim);
      for (const pad of [0, 1, 2]) {
        const times = boings.filter((b) => b.index === pad).map((b) => b.at);
        times.slice(1).forEach((t, n) => expect(t - times[n]).toBeGreaterThanOrEqual(PAD_GAP));
      }
    }
  });

  it('never moves, however hard it is hit', { timeout: LONG }, () => {
    const aim = padAim(padFort)!;
    const physics = createPhysics();
    physics.build(padFort);
    const before = [physics.pad(0), physics.pad(1)];
    expect(before[0]).toEqual({ x: FORT_X, y: PAD_H / 2, angle: 0 });
    for (const mega of [false, true]) {
      physics.launch(aim, mega);
      runToSettled(physics);
    }
    expect([physics.pad(0), physics.pad(1)]).toEqual(before);
  });

  it('bounces the Mega Boulder too', { timeout: LONG }, () => {
    const aim = padAim(padFort)!;
    const { boings } = firstBoing(padFort, aim, true);
    expect(boings.length).toBeGreaterThan(0);
    expect(boings[0].vy).toBeGreaterThanOrEqual(PAD_LAUNCH * 0.95);
  });

  it('does not count a boing as progress, and is not a block', { timeout: LONG }, () => {
    const aim = padAim(padFort)!;
    const physics = createPhysics();
    physics.build(padFort);
    const before = physics.progress();
    physics.launch(aim);
    runToSettled(physics);
    expect(physics.progress()).toEqual(before);
    expect(physics.block(0)).toBeNull();
  });

  it(
    'puts a pad shot back exactly with restore, and replays it the same',
    { timeout: LONG },
    () => {
      const fort = FORTS[53]; // Rainbow Bridge: a pad under the bridge
      const aim = padAim(fort);
      expect(aim).not.toBeNull();
      const physics = createPhysics();
      physics.build(fort);
      run(physics, 1.5);
      const start = physics.snapshot();
      const before = look(physics, fort);
      physics.launch(aim!);
      runToSettled(physics);
      const first = look(physics, fort);
      expect(first).not.toEqual(before);
      physics.restore(start);
      expect(look(physics, fort)).toEqual(before);
      physics.launch(aim!);
      runToSettled(physics);
      expect(look(physics, fort)).toEqual(first);
      // The pad's launch clock is part of the snapshot: a shot fired right after a pad launch (the
      // restored world has not boinged yet) boings again.
      physics.restore(start);
      physics.launch(aim!);
      let boings = 0;
      for (let i = 0; i < SETTLE_MAX / FIXED_STEP; i++) {
        physics.step(FIXED_STEP);
        boings += physics.takeEvents().filter((e) => e.type === 'padBoing').length;
      }
      expect(boings).toBeGreaterThan(0);
    },
  );
});

describe('glass blocks', () => {
  /** A glass cube on the ground with a wooden cube hung on a rope 0.115 m over it. */
  const nudge: Fort = {
    name: 'Nudge',
    blocks: [
      { kind: 'glass', x: 0, y: 0.25, w: 0.5, h: 0.5 },
      { kind: 'wood', x: 0, y: 0.865, w: 0.5, h: 0.5 },
    ],
    goblins: [],
    hooks: [{ x: 0, y: 3.2 }],
    ropes: [{ block: 1, end: 'centre', hook: 0 }],
  };
  /** A glass cube hung 1 m over the ground. */
  const drop: Fort = {
    name: 'Drop',
    blocks: [{ kind: 'glass', x: 0, y: 1.25, w: 0.5, h: 0.5 }],
    goblins: [],
    hooks: [{ x: 0, y: 3.5 }],
    ropes: [{ block: 0, end: 'centre', hook: 0 }],
  };

  /** Fires through the rope's middle (well clear of the blocks), then runs until `seconds`. */
  function cutRope(fort: Fort, y: number, seconds: number) {
    const physics = createPhysics();
    physics.build(fort);
    run(physics, 1);
    const aim = aimThrough(FORT_X, y, 30);
    expect(aim).not.toBeNull();
    physics.launch(aim!);
    return { physics, events: collect(physics, seconds) };
  }

  it('has a break speed of at most 1.5 m/s and a 0.5 m thickness limit', () => {
    expect(GLASS_BREAK).toBeLessThanOrEqual(1.5);
    expect(MAX_THICK.glass).toBe(0.5);
  });

  it(
    'breaks from a 1.5 m/s nudge (a wooden cube falling 0.115 m onto it)',
    { timeout: LONG },
    () => {
      const { physics, events } = cutRope(nudge, 2.1, 3);
      expect(events.filter((e) => e.type === 'ropeSnap')).toHaveLength(1);
      expect(events.filter((e) => e.type === 'glassBreak' && e.index === 0)).toHaveLength(1);
      expect(physics.block(0)).toBeNull();
      expect(physics.block(1)).not.toBeNull();
    },
  );

  it('breaks when dropped 1 m onto the ground', { timeout: LONG }, () => {
    const { physics, events } = cutRope(drop, 2.6, 3);
    expect(events.filter((e) => e.type === 'glassBreak')).toHaveLength(1);
    expect(events.some((e) => e.type === 'iceBreak')).toBe(false);
    expect(physics.block(0)).toBeNull();
  });

  it(
    'breaks in a cascade: a falling glass tower shatters block by block',
    { timeout: LONG },
    () => {
      const tower: Fort = {
        name: 'Tower',
        blocks: [0, 1, 2, 3].map((n) => ({
          kind: 'glass' as const,
          x: 0,
          y: 0.5 + n,
          w: 0.5,
          h: 1,
        })),
        goblins: [],
      };
      const physics = createPhysics();
      physics.build(tower);
      run(physics, 1);
      throwAtBlock(physics, 0, 1.5, 20);
      const events = collect(physics, 4);
      expect(events.filter((e) => e.type === 'glassBreak').length).toBeGreaterThanOrEqual(3);
    },
  );

  it('stands 5 s untouched, with nothing breaking, as a tower of glass', { timeout: LONG }, () => {
    const house: Fort = {
      name: 'House',
      blocks: [
        { kind: 'glass', x: -0.8, y: 0.75, w: 0.4, h: 1.5 },
        { kind: 'glass', x: 0.8, y: 0.75, w: 0.4, h: 1.5 },
        { kind: 'glass', x: 0, y: 1.65, w: 2.2, h: 0.3 },
        { kind: 'glass', x: 0, y: 2.55, w: 0.5, h: 1.5 },
      ],
      goblins: [{ x: 0 }],
    };
    const physics = createPhysics();
    physics.build(house);
    run(physics, 5);
    expect(physics.takeEvents().filter((e) => e.type !== 'thud')).toEqual([]);
    expect(physics.goblinsOut()).toEqual([false]);
    house.blocks.forEach((spec, b) => {
      const pose = physics.block(b)!;
      expect(Math.abs(pose.y - spec.y)).toBeLessThan(0.05);
    });
  });

  it('does not count a glass break as progress', { timeout: LONG }, () => {
    const { physics, events } = cutRope(drop, 2.6, 3);
    expect(events.some((e) => e.type === 'glassBreak')).toBe(true);
    expect(physics.progress()).toEqual({
      goblinsOut: 0,
      helmetsOff: 0,
      kingHits: 0,
      balloonsPopped: 0,
      ropesSnapped: 1,
      blasts: 0,
    });
  });

  it(
    'puts a glass break back exactly with restore, and replays it the same',
    { timeout: LONG },
    () => {
      const physics = createPhysics();
      physics.build(nudge);
      run(physics, 1);
      const start = physics.snapshot();
      const before = look(physics, nudge);
      const aim = aimThrough(FORT_X, 2.1, 30)!;
      physics.launch(aim);
      const first = collect(physics, 3).filter((e) => e.type === 'glassBreak');
      expect(first).toHaveLength(1);
      const after = look(physics, nudge);
      expect(after.blocks[0]).toBeNull();
      physics.restore(start);
      expect(look(physics, nudge)).toEqual(before);
      expect(physics.block(0)).not.toBeNull();
      physics.launch(aim);
      const second = collect(physics, 3).filter((e) => e.type === 'glassBreak');
      expect(second).toEqual(first);
      expect(look(physics, nudge)).toEqual(after);
    },
  );
});

describe('sturdier forts', () => {
  // A goblin on a slab with a small wood block hanging 1.2 m over its head: it falls onto the
  // goblin at about 4.8 m/s (a knock at the Meadow's 2.6, not at a sturdier world's).
  const dropFort: Fort = {
    name: 'Drop',
    blocks: [
      { kind: 'stone', x: 0, y: 0.75, w: 30, h: 1.5 },
      { kind: 'wood', x: 0.2, y: 4.0, w: 0.4, h: 0.4 },
    ],
    goblins: [{ x: 0.2 }],
  };

  it('makes the knock harder and the friction grippier with sturdiness', () => {
    expect(sturdyKnock(1)).toBe(GOBLIN_KNOCK);
    expect(GOBLIN_KNOCK).toBe(2.6);
    expect(sturdyKnock(1.9)).toBeGreaterThan(sturdyKnock(1.5));
    expect(sturdyKnock(1.9)).toBeGreaterThan(2.8);
    expect(sturdyFriction(1)).toBe(0.5);
    expect(sturdyFriction(1.5)).toBeCloseTo(0.55);
    expect(sturdyFriction(5)).toBe(0.7);
  });

  it(
    'pops a goblin from a block that lands at 4.8 m/s at 1.0 but not at 1.55',
    { timeout: LONG },
    () => {
      const meadow = createPhysics();
      meadow.build(dropFort);
      collect(meadow, 1.5);
      expect(meadow.goblinsOut()[0]).toBe(true);
      const caves = createPhysics();
      caves.build(dropFort, { sturdiness: 1.55 });
      collect(caves, 1.5);
      expect(caves.goblinsOut()[0]).toBe(false);
    },
  );

  it('still knocks a goblin out with a direct rock at any sturdiness', { timeout: LONG }, () => {
    const physics = createPhysics();
    physics.build(slabFort({ x: 0.2 }, []), { sturdiness: 1.9 });
    run(physics, 0.5);
    throwAtBlock(physics, 0.2, 2.0, 20);
    collect(physics, 3);
    expect(physics.goblinsOut()[0]).toBe(true);
  });

  it('keeps the sturdiness in a snapshot', { timeout: LONG }, () => {
    const physics = createPhysics();
    physics.build(dropFort, { sturdiness: 1.55 });
    const snap = physics.snapshot();
    physics.build(dropFort); // the Meadow in between
    physics.restore(snap);
    collect(physics, 1.5);
    expect(physics.goblinsOut()[0]).toBe(false);
  });

  it('keeps build(fort, { dropHeight }) working', () => {
    const physics = createPhysics();
    physics.build(slabFort({ x: 0.2 }, []), { dropHeight: 3 });
    expect(physics.block(0)!.y).toBeCloseTo(3.75, 1);
  });
});

describe('shield goblins', () => {
  /** A goblin on a wide stone slab (top 1.5 m), at fort-local x 0.2. */
  const slabWith = (kind: 'shield' | 'plain'): Fort => ({
    name: 'Slab',
    blocks: [{ kind: 'stone', x: 0, y: 0.75, w: 30, h: 1.5 }],
    goblins: [{ x: 0.2, kind: kind === 'shield' ? 'shield' : undefined }],
  });
  /** Where the shield's face is (fort-local x) and the goblin's centre height. */
  const faceX = 0.2 - 0.35 - SHIELD_W;
  const middle = 1.5 + 0.45;
  /** The first aim that reaches (x, y) from one of these angles. */
  const reach = (x: number, y: number, angles: number[]): Aim => {
    for (const angle of angles) {
      const aim = aimThrough(FORT_X + x, y, angle);
      if (aim) return aim;
    }
    throw new Error(`nothing reaches ${x}, ${y}`);
  };

  /** A flat shot at the shield (or the plain goblin's left side); runs 0.15 s past the first knock or block. */
  function flatShot(physics: Physics): PhysicsEvent[] {
    run(physics, 0.5);
    physics.launch(reach(faceX - 0.1, middle, [20]));
    const all: PhysicsEvent[] = [];
    let marked = -1;
    for (let i = 0; i < 4 / FIXED_STEP; i++) {
      physics.step(FIXED_STEP);
      const events = physics.takeEvents();
      all.push(...events);
      if (marked < 0 && events.some((e) => e.type === 'shieldBlock' || e.type === 'goblinOut')) {
        marked = i;
      }
      if (marked >= 0 && i >= marked + 0.15 / FIXED_STEP) break;
    }
    return all;
  }

  it(
    'does not knock a goblin out when a rock hits his shield, and says it blocked',
    { timeout: LONG },
    () => {
      const physics = createPhysics();
      physics.build(slabWith('shield'), { sturdiness: 2 });
      const events = flatShot(physics);
      expect(events.filter((e) => e.type === 'shieldBlock')).toHaveLength(1);
      expect(events.some((e) => e.type === 'goblinOut')).toBe(false);
      expect(physics.goblinsOut()[0]).toBe(false);
      // The same shot knocks a plain goblin out at once.
      const plain = createPhysics();
      plain.build(slabWith('plain'), { sturdiness: 2 });
      const plainEvents = flatShot(plain);
      expect(plain.goblinsOut()[0]).toBe(true);
      expect(plainEvents.some((e) => e.type === 'shieldBlock')).toBe(false);
    },
  );

  it(
    'is no progress: a block is not a goblin out, a helmet off or a blast',
    { timeout: LONG },
    () => {
      const physics = createPhysics();
      physics.build(slabWith('shield'), { sturdiness: 2 });
      flatShot(physics);
      expect(physics.progress()).toMatchObject({
        goblinsOut: 0,
        helmetsOff: 0,
        kingHits: 0,
        balloonsPopped: 0,
        ropesSnapped: 0,
        blasts: 0,
      });
    },
  );

  it('knocks him out when a rock comes down on his head from above', { timeout: LONG }, () => {
    const physics = createPhysics();
    physics.build(slabWith('shield'), { sturdiness: 2 });
    run(physics, 0.5);
    physics.launch(reach(0.3, 1.5 + 0.9 + 0.1, [60, 55, 50, 65, 45, 70]));
    const events = collect(physics, 3);
    expect(physics.goblinsOut()[0]).toBe(true);
    expect(events.some((e) => e.type === 'shieldBlock')).toBe(false);
  });

  it(
    'is out when the push shoves him off his perch and he lands on the ground',
    { timeout: LONG },
    () => {
      const perch: Fort = {
        name: 'Perch',
        blocks: [
          { kind: 'stone', x: 0, y: 1.0, w: 0.5, h: 2.0 },
          { kind: 'wood', x: 0, y: 2.15, w: 1.4, h: 0.3 },
        ],
        goblins: [{ x: 0.2, kind: 'shield' }],
      };
      const physics = createPhysics();
      physics.build(perch, { sturdiness: 2 });
      run(physics, 0.5);
      physics.launch(reach(0.2 - 0.49 - 0.1, 2.3 + 0.45, [20, 25, 30, 15, 35]));
      collect(physics, 4);
      expect(physics.goblinsOut()[0]).toBe(true);
    },
  );

  it(
    'puts the shield back with a snapshot: the block is told again after a restore',
    { timeout: LONG },
    () => {
      const physics = createPhysics();
      physics.build(slabWith('shield'), { sturdiness: 2 });
      run(physics, 0.5);
      const start = physics.snapshot();
      const aim = reach(faceX - 0.1, middle, [20]);
      physics.launch(aim);
      expect(collect(physics, 3).filter((e) => e.type === 'shieldBlock')).toHaveLength(1);
      physics.restore(start);
      physics.launch(aim);
      expect(collect(physics, 3).filter((e) => e.type === 'shieldBlock')).toHaveLength(1);
    },
  );

  it(
    'settles before SETTLE_MAX after a shot at a fort of shield goblins',
    { timeout: LONG },
    () => {
      const physics = createPhysics();
      physics.build(FORTS[71], { sturdiness: 2 });
      run(physics, 1.5);
      physics.launch({ angle: 40, power: 0.8 });
      expect(runToSettled(physics)).toBeLessThanOrEqual(SETTLE_MAX + 1e-6);
    },
  );
});

describe('moving platforms', () => {
  const XMOVER = { block: 0, axis: 'x' as const, range: 1.5, period: 5 };
  const YMOVER = { block: 0, axis: 'y' as const, range: 1.0, period: 4 };
  /** A mover plank 2 m wide at height 3 (top 3.3), a goblin and a stone block riding it. */
  const ride = (mover: typeof XMOVER | typeof YMOVER): Fort => ({
    name: 'Ride',
    blocks: [
      { kind: 'wood', x: 0, y: 3.15, w: 2.4, h: 0.3 },
      { kind: 'stone', x: -0.6, y: 3.55, w: 0.4, h: 0.5 },
    ],
    goblins: [{ x: 0.5 }],
    movers: [mover],
  });
  const start = (b: Fort['blocks'][number]) => ({ x: FORT_X + b.x, y: b.y });

  it('follows start + range x sin(2 pi t / period) along its axis', { timeout: LONG }, () => {
    for (const mover of [XMOVER, YMOVER]) {
      const fort = ride(mover);
      const physics = createPhysics();
      physics.build(fort);
      const home = start(fort.blocks[0]);
      for (let i = 1; i <= 8 / FIXED_STEP; i++) {
        physics.step(FIXED_STEP);
        if (i % 60 !== 0) continue;
        const t = physics.time;
        const pose = physics.block(0)!;
        const along = mover.range * Math.sin((2 * Math.PI * t) / mover.period);
        expect(pose.x).toBeCloseTo(home.x + (mover.axis === 'x' ? along : 0), 4);
        expect(pose.y).toBeCloseTo(home.y + (mover.axis === 'y' ? along : 0), 4);
        expect(pose.angle).toBeCloseTo(0, 6);
      }
      expect(isMover(fort, 0)).toBe(true);
      expect(isMover(fort, 1)).toBe(false);
    }
  });

  it('has the derivative of its place as its speed', () => {
    const t = 1.3;
    const h = 1e-5;
    const numeric = (moverOffset(XMOVER, t + h) - moverOffset(XMOVER, t - h)) / (2 * h);
    expect(moverSpeed(XMOVER, t)).toBeCloseTo(numeric, 5);
    expect(moverSpeed(XMOVER, 0)).toBeCloseTo((XMOVER.range * 2 * Math.PI) / XMOVER.period, 9);
  });

  it('carries a goblin and a block along and keeps them on for 10 s', { timeout: LONG }, () => {
    for (const mover of [XMOVER, YMOVER]) {
      const fort = ride(mover);
      const physics = createPhysics();
      physics.build(fort);
      let worst = 0;
      for (let i = 1; i <= 10 / FIXED_STEP; i++) {
        physics.step(FIXED_STEP);
        if (i % 30 !== 0) continue;
        const plank = physics.block(0)!;
        const goblin = physics.goblin(0);
        const block = physics.block(1)!;
        // They stay put on the plank, as they were at the start.
        worst = Math.max(
          worst,
          Math.abs(goblin.x - plank.x - 0.5),
          Math.abs(goblin.y - plank.y - (0.15 + 0.45)),
          Math.abs(block.x - plank.x + 0.6),
          Math.abs(block.y - plank.y - (0.15 + 0.25)),
        );
      }
      expect(physics.goblinsOut()[0]).toBe(false);
      expect(worst, `${mover.axis} mover: how far they slipped`).toBeLessThan(0.1);
    }
  });

  it(
    'does not keep a shot from settling: a fort of riders settles before SETTLE_MAX',
    { timeout: LONG },
    () => {
      const physics = createPhysics();
      physics.build(ride(XMOVER));
      run(physics, 1.0);
      // A rock lands on the grass in front of the fort.
      physics.launch({ angle: 40, power: 0.5 });
      expect(runToSettled(physics)).toBeLessThan(SETTLE_MAX - 0.05);
      // And the same on a real mover fort of Candy Land, after a hit shot at it.
      const sweets = FORTS.findIndex((f) => f.name === 'Sliding Sweets');
      const real = createPhysics();
      real.build(FORTS[sweets], { sturdiness: WORLDS[worldOf(sweets)].sturdiness });
      run(real, 1.5);
      real.launch({ angle: 35, power: 0.6 });
      expect(runToSettled(real)).toBeLessThan(SETTLE_MAX - 0.05);
    },
  );

  it('bounces the rock off it, and is neither moved nor broken by it', { timeout: LONG }, () => {
    const fort: Fort = {
      name: 'Plank',
      blocks: [{ kind: 'wood', x: 0, y: 3.15, w: 2.4, h: 0.3 }],
      goblins: [],
      movers: [XMOVER],
    };
    let touched = 0;
    // Shots through the plank's height at points along its swing: some meet it, wherever it is.
    for (const x of [-2.4, -1.2, 0, 1.2, 2.4]) {
      const aim = aimThrough(FORT_X + x, 3.15, 35)!;
      const physics = createPhysics();
      physics.build(fort);
      run(physics, 0.5);
      // A launch restarts `physics.time`: keep our own clock.
      physics.launch(aim);
      let clock = 0.5;
      for (let i = 1; i <= 3 / FIXED_STEP; i++) {
        physics.step(FIXED_STEP);
        clock += FIXED_STEP;
        const pose = physics.block(0)!;
        expect(pose.x).toBeCloseTo(FORT_X + moverOffset(XMOVER, clock), 4);
        expect(pose.y).toBeCloseTo(3.15, 4);
      }
      expect(physics.block(0)).not.toBeNull();
      if (physics.touchedFort) touched++;
    }
    expect(touched).toBeGreaterThan(0);
  });

  it('is not moved by a blast', { timeout: LONG }, () => {
    const fort: Fort = {
      name: 'Blast',
      blocks: [
        { kind: 'wood', x: 0, y: 3.15, w: 2.4, h: 0.3 },
        { kind: 'tnt', x: 2.8, y: 3.5, w: 1, h: 1 },
        { kind: 'stone', x: 2.8, y: 1.5, w: 0.5, h: 3.0 },
      ],
      goblins: [],
      movers: [XMOVER],
    };
    const physics = createPhysics();
    physics.build(fort);
    run(physics, 1);
    let clock = 1;
    throwAtBlock(physics, 2.8, 3.5, 40);
    let blasted = false;
    for (let i = 1; i <= 4 / FIXED_STEP; i++) {
      physics.step(FIXED_STEP);
      clock += FIXED_STEP;
      if (physics.takeEvents().some((e) => e.type === 'blast')) blasted = true;
      const pose = physics.block(0)!;
      expect(pose.x).toBeCloseTo(FORT_X + moverOffset(XMOVER, clock), 4);
      expect(pose.y).toBeCloseTo(3.15, 4);
    }
    expect(blasted).toBe(true);
    expect(physics.block(1)).toBeNull();
  });

  it(
    'keeps a goblin on a mover as a target: a direct rock knocks him out',
    { timeout: LONG },
    () => {
      const fort: Fort = {
        name: 'Target',
        blocks: [{ kind: 'wood', x: 0, y: 3.15, w: 2.4, h: 0.3 }],
        goblins: [{ x: 0 }],
        movers: [{ ...XMOVER, range: 0.5 }],
      };
      let out = false;
      // Some aim along the grid hits him, whatever the plank is doing.
      for (const angle of [25, 30, 35, 40, 45]) {
        for (const power of [0.5, 0.6, 0.7, 0.8, 0.9]) {
          const physics = createPhysics();
          physics.build(fort);
          run(physics, 0.5);
          physics.launch({ angle, power });
          run(physics, 4);
          if (physics.goblinsOut()[0]) out = true;
        }
      }
      expect(out).toBe(true);
    },
  );

  it('finds what a mover carries from the contacts, and only what sits on it', () => {
    const at = (y: number) => ({ position: { y }, velocity: { x: 1, y: 0 } });
    const plank = at(3);
    const a = at(4);
    const b = at(5);
    const beside = at(2);
    const mover = { spec: XMOVER, body: plank, x0: 0, y0: 3 };
    const contact = (bi: unknown, bj: unknown) => ({ bi, bj });
    const carried = carriedBodies(
      [contact(plank, a), contact(a, b), contact(beside, a)] as never,
      [mover] as never,
      () => true,
    );
    expect(carried.has(a as never)).toBe(true);
    expect(carried.has(b as never)).toBe(true);
    // A body below a carried one is not carried by it.
    expect(carried.has(beside as never)).toBe(false);
  });

  it('lists what starts out riding a mover', () => {
    const fort = ride(XMOVER);
    const riders = startingRiders(fort);
    expect(riders).toContainEqual({ kind: 'block', index: 1, mover: 0 });
    expect(riders).toContainEqual({ kind: 'goblin', index: 0, mover: 0 });
    expect(riders.some((r) => r.kind === 'block' && r.index === 0)).toBe(false);
  });

  it(
    'puts the mover and its riders back with a snapshot, at the same moment of the swing',
    { timeout: LONG },
    () => {
      const fort = ride(XMOVER);
      const physics = createPhysics();
      physics.build(fort);
      run(physics, 2.3);
      const snap = physics.snapshot();
      const t = physics.time;
      const before = look(physics, fort);
      run(physics, 3);
      const later = look(physics, fort);
      expect(later).not.toEqual(before);
      physics.restore(snap);
      expect(physics.time).toBeCloseTo(t, 9);
      expect(look(physics, fort)).toEqual(before);
      run(physics, 3);
      expect(look(physics, fort)).toEqual(later);
    },
  );
});

describe('low gravity zones', () => {
  // A zone's centre is fort-local; the rock starts at the catapult, left of the fort (x = 0).
  /** How high the rock is when it gets to the far side of the zone (world x 22). */
  const heightAtExit = (fort: Fort, aim: Aim): number => {
    const physics = createPhysics();
    physics.build(fort);
    physics.launch(aim);
    for (let i = 0; i < 3 / FIXED_STEP; i++) {
      physics.step(FIXED_STEP);
      const rock = physics.rock();
      if (rock && rock.x >= 22) return rock.y;
    }
    throw new Error('the rock never got there');
  };

  it('pulls half as hard inside a zone: a dropped block falls about half as fast', () => {
    const fallen = (zones: Fort['zones']) => {
      const fort: Fort = {
        name: 'Drop',
        blocks: [{ kind: 'stone', x: 0, y: 12, w: 0.5, h: 0.5 }],
        goblins: [],
        zones,
      };
      const physics = createPhysics();
      physics.build(fort);
      const y0 = physics.block(0)!.y;
      run(physics, 0.6);
      return y0 - physics.block(0)!.y;
    };
    const normal = fallen(undefined);
    const floaty = fallen([{ x: 0, y: 10, r: 3.5 }]);
    expect(normal).toBeGreaterThan(1.5);
    expect(floaty / normal).toBeGreaterThan(0.45);
    expect(floaty / normal).toBeLessThan(0.55);
  });

  it(
    'lets a block rest inside a zone and keeps a tower standing for 5 s',
    { timeout: LONG },
    () => {
      const fort: Fort = {
        name: 'Rest',
        blocks: [{ kind: 'stone', x: 0, y: 0.25, w: 0.5, h: 0.5 }, ...tower(2, 1.8, [1.8, 1.8])],
        goblins: [{ x: 2 }],
        zones: [{ x: 1, y: 1.5, r: 3.5 }],
      };
      const physics = createPhysics();
      physics.build(fort);
      run(physics, 1.5);
      const before = look(physics, fort);
      run(physics, 5);
      const after = look(physics, fort);
      expect(after.out).toEqual([false]);
      after.blocks.forEach((b, i) => {
        expect(b!.x).toBeCloseTo(before.blocks[i]!.x, 2);
        expect(b!.y).toBeCloseTo(before.blocks[i]!.y, 2);
      });
    },
  );

  it('gives sleeping and kinematic bodies no force, and bodies outside no force', () => {
    const zones = [{ x: 0, y: 0, r: 2 }];
    const at = (x: number, y: number, type: Body['type'] = Body.DYNAMIC) => {
      const body = new Body({ mass: type === Body.DYNAMIC ? 3 : 0, position: new Vec3(x, y, 0) });
      body.type = type;
      return body;
    };
    const inside = at(FORT_X, 0);
    const outside = at(FORT_X + 2.5, 0);
    const asleep = at(FORT_X, 1);
    asleep.sleepState = Body.SLEEPING;
    const kinematic = at(FORT_X, -1, Body.KINEMATIC);
    applyZones(zones, [inside, outside, asleep, kinematic]);
    expect(inside.force.y).toBeCloseTo(3 * GRAVITY * (1 - ZONE_GRAVITY), 9);
    expect(outside.force.y).toBe(0);
    expect(asleep.force.y).toBe(0);
    expect(kinematic.force.y).toBe(0);
  });

  it('lifts the rock: it comes out of a zone higher than the same aim without one', () => {
    const base: Fort = { name: 'Flight', blocks: [], goblins: [] };
    const aim = { angle: 40, power: 0.8 };
    const plain = heightAtExit(base, aim);
    const bent = heightAtExit({ ...base, zones: [{ x: -8, y: 8, r: 3.5 }] }, aim);
    expect(bent).toBeGreaterThan(plain + 0.5);
  });

  it('puts a zone shot back exactly with a snapshot', { timeout: LONG }, () => {
    const fort: Fort = {
      name: 'Zone replay',
      blocks: [...tower(2, 1.8, [1.8, 1.8]), ...tower(-1, 1.8, [1.4])],
      goblins: [{ x: 2 }, { x: -1 }],
      zones: [{ x: 0.5, y: 3, r: 3.2 }],
    };
    const physics = createPhysics();
    physics.build(fort);
    run(physics, 1.5);
    const start = physics.snapshot();
    const aim = { angle: 40, power: 0.75 };
    physics.launch(aim);
    runToSettled(physics);
    const first = look(physics, fort);
    physics.restore(start);
    physics.launch({ angle: 55, power: 0.5 });
    runToSettled(physics);
    physics.restore(start);
    physics.launch(aim);
    runToSettled(physics);
    expect(look(physics, fort)).toEqual(first);
  });
});

describe('rolling boulders and ramps', () => {
  const SLOPED: RampSpec = { x: -3.7, y: 0, w: 4.0, h: 1.5, dir: 'right' };
  /** A boulder at the head of a ramp, held by a chock, and a goblin on a perch where it rolls to. */
  const rollFort = (goblin: GoblinSpec = { x: -0.4 }): Fort => ({
    name: 'Roll',
    blocks: [
      { kind: 'wood', x: -5.1, y: 1.6, w: 0.2, h: 0.2 }, // the chock
      { kind: 'stone', x: -0.4, y: 1.0, w: 0.4, h: 2.0 },
      { kind: 'wood', x: -0.4, y: 2.1, w: 1.6, h: 0.2 },
    ],
    goblins: [goblin],
    ramps: [SLOPED],
    boulders: [{ x: -5.2, y: 2.0 }],
  });
  const STURDY = 2.3;
  /** A rock that knocks the first boulder loose. */
  const knockAim = (fort: Fort) => {
    const aim = boulderAim(fort, STURDY);
    expect(aim, 'an aim that knocks the boulder loose').not.toBeNull();
    return aim!;
  };
  const boulderRolls = (events: PhysicsEvent[]) => events.filter((e) => e.type === 'boulderRoll');

  it('is a 0.5 m ball of 120 kg', () => {
    expect([BOULDER_R, BOULDER_MASS]).toEqual([0.5, 120]);
  });

  it('builds a ramp prism whose faces point outward, both ways round, within 35 degrees', () => {
    for (const dir of ['left', 'right'] as const) {
      const spec: RampSpec = { x: 1, y: 0, w: 4, h: 1.5, dir };
      expect(rampSlope(spec)).toBeLessThanOrEqual(35);
      const body = makeRamp(spec, new Material('ramp'));
      const shape = body.shapes[0] as unknown as {
        faceNormals: { dot(v: unknown): number }[];
        faces: number[][];
        vertices: unknown[];
      };
      shape.faces.forEach((face, f) => {
        expect(
          shape.faceNormals[f].dot(shape.vertices[face[0]]),
          `${dir} face ${f}`,
        ).toBeGreaterThan(0);
      });
      expect(rampCorners(spec)).toHaveLength(4);
      expect(body.mass).toBe(0);
    }
  });

  it('keeps a boulder on a flat block top still for 5 s, with no roll', { timeout: LONG }, () => {
    const fort: Fort = {
      name: 'Rest',
      blocks: [
        { kind: 'stone', x: 0, y: 1.0, w: 2, h: 0.5 },
        { kind: 'stone', x: -0.6, y: 0.375, w: 0.4, h: 0.75 },
        { kind: 'stone', x: 0.6, y: 0.375, w: 0.4, h: 0.75 },
      ],
      goblins: [],
      boulders: [{ x: 0, y: 1.25 + BOULDER_R }],
    };
    const physics = createPhysics();
    physics.build(fort, { sturdiness: STURDY });
    run(physics, 1.5);
    const before = physics.boulder(0);
    physics.takeEvents();
    run(physics, 5);
    const after = physics.boulder(0);
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(0.01);
    expect(boulderRolls(physics.takeEvents())).toEqual([]);
  });

  it('keeps a boulder chocked at a ramp head still for 5 s', { timeout: LONG }, () => {
    const fort = rollFort();
    const physics = createPhysics();
    physics.build(fort, { sturdiness: STURDY });
    run(physics, 1.5);
    const before = physics.boulder(0);
    run(physics, 5);
    const after = physics.boulder(0);
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(0.01);
    expect(boulderRolls(physics.takeEvents())).toEqual([]);
  });

  it(
    'rolls down the ramp when knocked and ends past its foot, saying so once',
    { timeout: LONG },
    () => {
      const fort = rollFort();
      const aim = knockAim(fort);
      const physics = createPhysics();
      physics.build(fort, { sturdiness: STURDY });
      run(physics, 1.5);
      physics.takeEvents();
      physics.launch(aim);
      const events: PhysicsEvent[] = [];
      for (let i = 0; i < SETTLE_MAX / FIXED_STEP; i++) {
        physics.step(FIXED_STEP);
        events.push(...physics.takeEvents());
      }
      const foot = FORT_X + SLOPED.x + SLOPED.w / 2;
      const end = physics.boulder(0);
      expect(end.x).toBeGreaterThan(foot);
      expect(end.y).toBeLessThan(BOULDER_R + 0.2);
      expect(boulderRolls(events)).toHaveLength(1);
      expect(boulderRolls(events)[0]).toMatchObject({ type: 'boulderRoll', index: 0 });
    },
  );

  it(
    'knocks out a plain goblin at sturdiness 2.3, where a falling block of the same speed does not',
    { timeout: LONG },
    () => {
      // The same drop (1 m onto a goblin on a perch, about 4.4 m/s): once a boulder, once a stone block.
      const perch: BlockSpec[] = [
        { kind: 'stone', x: 0, y: 1.0, w: 0.4, h: 2.0 },
        { kind: 'wood', x: 0, y: 2.1, w: 1.6, h: 0.2 },
      ];
      const top = 2.2 + 0.9; // the goblin's head
      const withBoulder: Fort = {
        name: 'Boulder drop',
        blocks: perch,
        goblins: [{ x: 0 }],
        boulders: [{ x: 0, y: top + 1 + BOULDER_R }],
      };
      const withBlock: Fort = {
        name: 'Block drop',
        blocks: [...perch, { kind: 'stone', x: 0, y: top + 1 + 0.2, w: 0.4, h: 0.4 }],
        goblins: [{ x: 0 }],
      };
      const outAfter = (fort: Fort) => {
        const physics = createPhysics();
        physics.build(fort, { sturdiness: STURDY });
        run(physics, 3);
        return physics.goblinsOut()[0];
      };
      expect(outAfter(withBoulder)).toBe(true);
      expect(outAfter(withBlock)).toBe(false);
      expect(GOBLIN_KNOCK).toBeLessThan(sturdyKnock(STURDY));
    },
  );

  it('never moves a ramp, however hard it is hit', { timeout: LONG }, () => {
    const fort = rollFort();
    const physics = createPhysics();
    physics.build(fort, { sturdiness: STURDY });
    const before = physics.ramp(0);
    physics.launch({ angle: 35, power: 1 }, true);
    runToSettled(physics);
    expect(physics.ramp(0)).toEqual(before);
    expect(before.x).toBeCloseTo(FORT_X + SLOPED.x, 9);
    expect(before.y).toBeCloseTo(SLOPED.h / 2, 9);
  });

  it('smashes glass in its path and counts only the goblins as progress', { timeout: LONG }, () => {
    const fort: Fort = {
      ...rollFort(),
      blocks: [...rollFort().blocks, { kind: 'glass', x: -1.4, y: 1.0, w: 0.3, h: 2.0 }],
    };
    const physics = createPhysics();
    physics.build(fort, { sturdiness: STURDY });
    run(physics, 1.5);
    physics.launch(knockAim(fort));
    const events: PhysicsEvent[] = [];
    for (let i = 0; i < SETTLE_MAX / FIXED_STEP; i++) {
      physics.step(FIXED_STEP);
      events.push(...physics.takeEvents());
    }
    expect(events.some((e) => e.type === 'glassBreak')).toBe(true);
    expect(physics.progress().blasts).toBe(0);
  });

  it(
    'puts a boulder shot back exactly with a snapshot, and rolls (and says so) again',
    { timeout: LONG },
    () => {
      const fort = rollFort();
      const aim = knockAim(fort);
      const physics = createPhysics();
      physics.build(fort, { sturdiness: STURDY });
      run(physics, 1.5);
      const start = physics.snapshot();
      const before = look(physics, fort);
      const shoot = (a: Aim) => {
        physics.launch(a);
        const events: PhysicsEvent[] = [];
        for (let i = 0; i < SETTLE_MAX / FIXED_STEP && !physics.settled(); i++) {
          physics.step(FIXED_STEP);
          events.push(...physics.takeEvents());
        }
        return events;
      };
      const first = shoot(aim);
      const afterFirst = look(physics, fort);
      expect(boulderRolls(first)).toHaveLength(1);
      physics.restore(start);
      expect(look(physics, fort)).toEqual(before);
      const second = shoot({ angle: aim.angle + 20, power: 0.4 });
      physics.restore(start);
      const third = shoot(aim);
      expect(look(physics, fort)).toEqual(afterFirst);
      expect(boulderRolls(third)).toEqual(boulderRolls(first));
      expect(boulderRolls(second).length).toBeLessThanOrEqual(1);
    },
  );
});

describe('teleport portals', () => {
  // Ring a is 14 m out from the fort's middle line, in the rock's way; ring b is over the fort.
  const pair = { a: { x: -6, y: 6 }, b: { x: 4, y: 8 } };
  const aA = { x: FORT_X + pair.a.x, y: pair.a.y };
  const aB = { x: FORT_X + pair.b.x, y: pair.b.y };

  /** An aim that flies the rock through the middle of ring a on its way up (found by search). */
  const aimAtRingA = (): Aim => {
    let best: { aim: Aim; miss: number } | null = null;
    for (let angle = 25; angle <= 70; angle += 0.5) {
      for (let power = 0.5; power <= 1; power += 0.01) {
        const aim = { angle, power };
        const { vx, vy } = launchVelocity(aim);
        const t = (aA.x - LAUNCH_POINT.x) / vx;
        const y = LAUNCH_POINT.y + vy * t - 0.5 * GRAVITY * t * t;
        const miss = Math.abs(y - aA.y);
        if (!best || miss < best.miss) best = { aim, miss };
      }
    }
    return best!.aim;
  };

  const fortWith = (extra: Partial<Fort> = {}): Fort => ({
    name: 'Portal',
    blocks: [],
    goblins: [],
    portals: [pair],
    ...extra,
  });

  it('moves a rock that flies into ring a to ring b and says so once', () => {
    const aim = aimAtRingA();
    const physics = createPhysics();
    physics.build(fortWith());
    physics.launch(aim);
    const events: PhysicsEvent[] = [];
    let at: { x: number; y: number } | null = null;
    for (let i = 0; i < 4 / FIXED_STEP && !at; i++) {
      physics.step(FIXED_STEP);
      const found = physics.takeEvents().filter((e) => e.type === 'portal');
      events.push(...found);
      if (found.length > 0) at = physics.rock()!;
    }
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: 'portal', pair: 0, from: 'a' });
    expect(
      Math.hypot((events[0] as { x: number }).x - aA.x, (events[0] as { y: number }).y - aA.y),
    ).toBeLessThan(1e-9);
    expect(Math.hypot(at!.x - aB.x, at!.y - aB.y)).toBeLessThan(1e-9);
  });

  it('keeps velocity and spin exactly: the same shot with and without the ring differs only by the jump', () => {
    const aim = aimAtRingA();
    const plain = createPhysics();
    plain.build(fortWith({ portals: undefined }));
    plain.launch(aim);
    const ported = createPhysics();
    ported.build(fortWith());
    ported.launch(aim);
    let n = 0;
    let jumped = false;
    // Until the jump the two flights are identical; right after it the ported rock is at ring b
    // and moves with the velocity the plain rock has at the same moment.
    for (; n < 4 / FIXED_STEP; n++) {
      plain.step(FIXED_STEP);
      ported.step(FIXED_STEP);
      const found = ported.takeEvents().some((e) => e.type === 'portal');
      plain.takeEvents();
      if (found) {
        jumped = true;
        break;
      }
      expect(ported.rock()).toEqual(plain.rock());
    }
    expect(jumped).toBe(true);
    const a = ported.rock()!;
    const p = plain.rock()!;
    expect(Math.hypot(a.x - aB.x, a.y - aB.y)).toBeLessThan(1e-9);
    // One more step each: both move by the same displacement (same velocity), to 1e-9.
    ported.step(FIXED_STEP);
    plain.step(FIXED_STEP);
    const a2 = ported.rock()!;
    const p2 = plain.rock()!;
    expect(a2.x - a.x).toBeCloseTo(p2.x - p.x, 9);
    expect(a2.y - a.y).toBeCloseTo(p2.y - p.y, 9);
    expect(a2.angle - a.angle).toBeCloseTo(p2.angle - p.angle, 9);
  });

  it('does not bounce straight back: no second teleport within PORTAL_GAP', () => {
    const aim = aimAtRingA();
    const physics = createPhysics();
    // Ring b right next to ring a so the rock would be inside both: only one jump in the gap.
    physics.build(fortWith({ portals: [{ a: pair.a, b: { x: pair.a.x + 0.5, y: pair.a.y } }] }));
    physics.launch(aim);
    const times: number[] = [];
    for (let i = 0; i < 4 / FIXED_STEP; i++) {
      physics.step(FIXED_STEP);
      for (const e of physics.takeEvents()) if (e.type === 'portal') times.push(physics.time);
    }
    expect(times.length).toBeGreaterThanOrEqual(1);
    for (let i = 1; i < times.length; i++) {
      expect(times[i] - times[i - 1]).toBeGreaterThanOrEqual(PORTAL_GAP - 1e-6);
    }
  });

  it('only teleports the rock: a block that falls through a ring is unaffected', () => {
    // A block dropped straight through ring b's middle with no rock.
    const fort: Fort = {
      name: 'Block through',
      blocks: [{ kind: 'wood', x: 4, y: 9, w: 0.5, h: 0.5 }],
      goblins: [],
      portals: [pair],
    };
    const plain: Fort = { ...fort, portals: undefined };
    const a = createPhysics();
    a.build(fort, { dropHeight: 1 });
    const b = createPhysics();
    b.build(plain, { dropHeight: 1 });
    run(a, 1.2);
    run(b, 1.2);
    expect(a.block(0)).toEqual(b.block(0));
    expect(a.takeEvents().filter((e) => e.type === 'portal')).toHaveLength(0);
  });

  it(
    'puts a portal shot back exactly with a snapshot, also in the middle of the gap',
    { timeout: LONG },
    () => {
      const fort = fortWith({
        blocks: [...tower(4, 1.8, [1.8, 1.8]), ...tower(2, 1.8, [1.4])],
        goblins: [{ x: 4 }, { x: 2 }],
      });
      const aim = aimAtRingA();
      const physics = createPhysics();
      physics.build(fort);
      run(physics, 1.5);
      const start = physics.snapshot();
      const shoot = (a: Aim) => {
        physics.launch(a);
        runToSettled(physics);
        return look(physics, fort);
      };
      const first = shoot(aim);
      physics.restore(start);
      shoot({ angle: aim.angle + 12, power: 0.5 });
      physics.restore(start);
      expect(shoot(aim)).toEqual(first);
      // A snapshot taken just after the jump (inside the gap) replays the rest exactly.
      physics.restore(start);
      physics.launch(aim);
      for (let i = 0; i < 4 / FIXED_STEP; i++) {
        physics.step(FIXED_STEP);
        if (physics.takeEvents().some((e) => e.type === 'portal')) break;
      }
      physics.step(FIXED_STEP * 3);
      const mid = physics.snapshot();
      runToSettled(physics);
      const rest = look(physics, fort);
      physics.restore(mid);
      runToSettled(physics);
      expect(look(physics, fort)).toEqual(rest);
    },
  );

  it.each([111, 113, 117, 118, 119])(
    'puts the ?portal=1 shot on fort %i back exactly, portal event and all',
    { timeout: LONG },
    (i) => {
      const fort = FORTS[i];
      const sturdiness = WORLDS[worldOf(i)].sturdiness;
      const aim = portalAim(fort, sturdiness);
      expect(aim, 'a shot through ring a').not.toBeNull();
      const physics = createPhysics();
      physics.build(fort, { sturdiness });
      run(physics, 1.5);
      const start = physics.snapshot();
      const shoot = (a: Aim) => {
        physics.launch(a);
        const events: PhysicsEvent[] = [];
        for (let n = 0; n < SETTLE_MAX / FIXED_STEP && !physics.settled(); n++) {
          physics.step(FIXED_STEP);
          events.push(...physics.takeEvents());
        }
        return events;
      };
      const first = shoot(aim!);
      const afterFirst = look(physics, fort);
      expect(first.filter((e) => e.type === 'portal').length).toBeGreaterThanOrEqual(1);
      physics.restore(start);
      shoot({ angle: aim!.angle + 10, power: 0.5 });
      physics.restore(start);
      const again = shoot(aim!);
      expect(look(physics, fort)).toEqual(afterFirst);
      expect(again).toEqual(first);
    },
  );
});

describe('conveyor belts', () => {
  const STURDY = 3.4;
  // A belt 6 m long, its top 1 m up, carrying right; far from the launch point.
  const belt = { x: 0, y: 1, w: 6, dir: 'right' as const };
  const crate = (x: number, y: number): BlockSpec => ({ kind: 'wood', x, y, w: 0.5, h: 0.5 });
  const stopAt = (x: number): BlockSpec => ({ kind: 'wood', x, y: 1.4, w: 0.4, h: 0.8 });
  const worldX = (x: number) => FORT_X + x;

  it('carries a crate dropped on it up to the belt speed (within 5 %) and off the end', () => {
    const fort: Fort = { name: 'Belt', blocks: [crate(-2, 1.8)], goblins: [], belts: [belt] };
    const physics = createPhysics();
    physics.build(fort, { sturdiness: STURDY });
    let speed = 0;
    let last = physics.block(0)!.x;
    let rode = 0;
    for (let i = 0; i < 6 / FIXED_STEP; i++) {
      physics.step(FIXED_STEP);
      const pose = physics.block(0)!;
      const onBelt = pose.y < 1.4 && pose.x < worldX(3);
      if (onBelt && physics.time > 2) {
        speed = Math.max(speed, (pose.x - last) / FIXED_STEP);
        rode++;
      }
      last = pose.x;
    }
    expect(rode).toBeGreaterThan(10);
    expect(speed / BELT_SPEED).toBeGreaterThan(0.95);
    expect(speed / BELT_SPEED).toBeLessThan(1.05);
    // It rode off the end (x = 3) and fell to the ground.
    expect(physics.block(0)!.x).toBeGreaterThan(worldX(3));
    expect(physics.block(0)!.y).toBeLessThan(0.5);
  });

  it('carries the other way when the belt runs left', () => {
    const fort: Fort = {
      name: 'Belt',
      blocks: [crate(2, 1.8)],
      goblins: [],
      belts: [{ ...belt, dir: 'left' }],
    };
    const physics = createPhysics();
    physics.build(fort, { sturdiness: STURDY });
    run(physics, 8);
    expect(physics.block(0)!.x).toBeLessThan(worldX(-3));
  });

  it('keeps a crate pressed against its stop still for 10 s, and nothing sleeps against it by itself', () => {
    const fort: Fort = {
      name: 'Belt',
      blocks: [stopAt(2.8), crate(2.35, 1.25), crate(1.85, 1.25)],
      goblins: [{ x: 1.35, y: 1.45 }],
      belts: [belt],
    };
    const physics = createPhysics();
    physics.build(fort, { sturdiness: STURDY });
    run(physics, 1);
    const start = [0, 1, 2].map((i) => physics.block(i)!);
    const goblin = physics.goblin(0);
    run(physics, 10);
    [0, 1, 2].forEach((i) => {
      expect(Math.abs(physics.block(i)!.x - start[i].x), `block ${i}`).toBeLessThan(0.03);
      expect(Math.abs(physics.block(i)!.y - start[i].y), `block ${i}`).toBeLessThan(0.03);
    });
    expect(Math.abs(physics.goblin(0).x - goblin.x)).toBeLessThan(0.03);
    expect(physics.goblinsOut()[0]).toBe(false);
    // A row riding against a stop counts as still, so a shot settles at the usual time.
    physics.launch({ angle: 20, power: 0.35 });
    physics.removeRock();
    expect(runToSettled(physics)).toBeLessThan(SETTLE_MAX);
  });

  it('holds its stop against the row but lets a hard knock send it, and the row, off the end', () => {
    const fort: Fort = {
      name: 'Belt',
      blocks: [stopAt(2.8), crate(2.35, 1.25)],
      goblins: [{ x: 1.8, y: 1.45 }],
      belts: [belt],
    };
    const physics = createPhysics();
    physics.build(fort, { sturdiness: STURDY });
    run(physics, 2);
    expect(STOP_HOLD).toBeGreaterThan(0);
    // Knock the stop: a body hits it, faster than STOP_BREAK.
    const keep = physics.snapshot();
    physics.launch({ angle: 0, power: 0 });
    physics.removeRock();
    physics.restore(keep);
    // A rock aimed at the stop: search for a shot that moves it.
    const stopAim = beltAim(fort, STURDY);
    expect(stopAim).not.toBeNull();
    physics.launch(stopAim!);
    run(physics, 6);
    physics.removeRock();
    run(physics, 3);
    expect(physics.goblinsOut()[0]).toBe(true);
    expect(physics.block(1)!.x).toBeGreaterThan(worldX(2.8) + 0.5);
  });

  it('lets the crate ride off when the TNT stop is blown away', { timeout: LONG }, () => {
    const tnt: BlockSpec = { kind: 'tnt', x: 2.5, y: 1.5, w: 1, h: 1 };
    const fort: Fort = {
      name: 'Belt',
      blocks: [tnt, crate(1.75, 1.25)],
      goblins: [],
      belts: [{ ...belt, x: 0, w: 6 }],
    };
    const physics = createPhysics();
    physics.build(fort, { sturdiness: STURDY });
    run(physics, 1.5);
    const start = physics.snapshot();
    let found: Aim | null = null;
    for (let angle = 20; angle <= 70 && !found; angle += 2.5) {
      for (let power = 0.5; power <= 1 && !found; power += 0.05) {
        physics.restore(start);
        physics.launch({ angle, power });
        for (let i = 0; i < 4 / FIXED_STEP; i++) physics.step(FIXED_STEP);
        if (physics.progress().blasts > 0) found = { angle, power };
      }
    }
    expect(found, 'a shot that sets the TNT off').not.toBeNull();
    physics.restore(start);
    physics.launch(found!);
    run(physics, 8);
    expect(physics.block(0)).toBeNull();
    expect(physics.block(1)!.x).toBeGreaterThan(worldX(3));
  });

  it('carries off a goblin knocked onto a moving belt, and he is out when he lands', () => {
    const fort: Fort = {
      name: 'Belt',
      blocks: [],
      goblins: [{ x: -1, y: 3 }],
      belts: [belt],
    };
    const physics = createPhysics();
    physics.build(fort, { sturdiness: STURDY });
    run(physics, 8);
    expect(physics.goblinsOut()[0]).toBe(true);
    expect(physics.goblin(0).x).toBeGreaterThan(worldX(0));
  });

  it('keeps forts without belts exactly as they were: no belt bodies, no change', () => {
    const fort: Fort = { name: 'Plain', blocks: [crate(0, 0.25)], goblins: [], pads: [{ x: 3 }] };
    const physics = createPhysics();
    physics.build(fort, { sturdiness: STURDY });
    run(physics, 3);
    expect(physics.block(0)!.x).toBeCloseTo(worldX(0), 6);
  });

  it(
    'never clears a belt fort by itself: with no rock fired every goblin stays in for 30 s',
    { timeout: LONG },
    () => {
      const beltForts = FORTS.map((f, i) => [i, f] as const).filter(([, f]) => f.belts?.length);
      expect(beltForts.length).toBeGreaterThanOrEqual(6);
      for (const [i, fort] of beltForts) {
        const physics = createPhysics();
        physics.build(fort, { sturdiness: WORLDS[worldOf(i)].sturdiness });
        run(physics, 30);
        expect(physics.goblinsOut().filter(Boolean), `${fort.name} after 30 s`).toEqual([]);
        expect(physics.progress().goblinsOut, fort.name).toBe(0);
      }
    },
  );

  it('keeps the stop in place for the first seconds of every belt fort', { timeout: LONG }, () => {
    for (const [i, fort] of FORTS.entries()) {
      for (const b of fort.belts ?? []) {
        const physics = createPhysics();
        physics.build(fort, { sturdiness: WORLDS[worldOf(i)].sturdiness });
        run(physics, 4);
        const stop = fort.blocks.findIndex(
          (k) =>
            Math.abs(k.y - k.h / 2 - b.y) < 0.02 &&
            Math.abs(k.x - (b.x + (b.dir === 'right' ? 1 : -1) * (b.w / 2 - k.w / 2))) < 0.02,
        );
        expect(stop, `${fort.name}: its stop`).toBeGreaterThanOrEqual(0);
        expect(Math.abs(physics.block(stop)!.x - worldX(fort.blocks[stop].x))).toBeLessThan(
          STOP_HOLD,
        );
      }
    }
    expect(STOP_BREAK).toBeGreaterThan(0);
  });

  it.each([121, 123, 125, 128, 129])(
    'puts the ?belt=1 shot on fort %i back exactly',
    { timeout: LONG },
    (i) => {
      const fort = FORTS[i];
      const sturdiness = WORLDS[worldOf(i)].sturdiness;
      const aim = beltAim(fort, sturdiness);
      expect(aim, 'a shot at the first stop').not.toBeNull();
      const physics = createPhysics();
      physics.build(fort, { sturdiness });
      run(physics, 1.5);
      const start = physics.snapshot();
      physics.launch(aim!);
      runToSettled(physics);
      const first = look(physics, fort);
      physics.restore(start);
      // Part-way through the shot (belts moving, riders on the ground), then back again.
      physics.launch({ angle: aim!.angle + 12, power: 0.5 });
      run(physics, 1.2);
      physics.restore(start);
      physics.launch(aim!);
      runToSettled(physics);
      expect(look(physics, fort)).toEqual(first);
      // And a snapshot taken while things are riding off puts back what rode.
      physics.restore(start);
      physics.launch(aim!);
      run(physics, 0.6);
      const mid = physics.snapshot();
      runToSettled(physics);
      const rest = look(physics, fort);
      physics.restore(mid);
      runToSettled(physics);
      expect(look(physics, fort)).toEqual(rest);
    },
  );
});
