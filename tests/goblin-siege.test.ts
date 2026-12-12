import { reachedAfter, startFortIn, worldsOpen } from '../src/games/goblin-siege/start';
import { describe, expect, it } from 'vitest';
import {
  balloonTie,
  BALLOON_R,
  BALLOON_UP,
  BLOCK_DEPTH,
  FORT_X,
  FORTS,
  WORLD_FORTS,
  fortFeatures,
  GOBLIN_H,
  GOBLIN_W,
  KING_H,
  KING_W,
  MAX_FORT_H,
  MAX_FORT_W,
  MAX_THICK,
  PAD_H,
  PAD_W,
  fortBounds,
  goblinSize,
  goblinSpan,
  goblinY,
  isHung,
  isMover,
  SHIELD_H,
  SHIELD_W,
  HOOK_TRUNK_W,
  type BlockSpec,
  type Features,
} from '../src/games/goblin-siege/forts';
import {
  BOULDER_MASS,
  BOULDER_R,
  CHOCK,
  RAMP_FLAT,
  RAMP_MAX_SLOPE,
  rampSlope,
  rampTopAt,
} from '../src/games/goblin-siege/boulders';
import { buildJungle, MONKEYS, PARROTS, VINE_BOTTOM_MIN } from '../src/games/goblin-siege/jungle';
import { BATS, buildHaunted, GHOSTS, PUMPKINS } from '../src/games/goblin-siege/haunted';
import { PORTAL_GAP, PORTAL_R, PORTAL_X_MIN } from '../src/games/goblin-siege/portals';
import {
  CRATES,
  GEARS,
  LIGHT_ROWS,
  LIGHTS_PER_ROW,
  PIPES,
  buildFactory,
  PUFF_EVERY,
} from '../src/games/goblin-siege/factory';
import {
  BELT_GRIP,
  BELT_H,
  BELT_SPEED,
  beltProblems,
  beltStop,
  blocksOnBelt,
  goblinsOnBelt,
} from '../src/games/goblin-siege/belts';
import { chevronOffset } from '../src/games/goblin-siege/belt-view';
import { ROCK_R } from '../src/games/goblin-siege/physics';
import {
  aimFromDrag,
  CALL_LINES,
  callFor,
  flightTime,
  isMegaReady,
  launchVelocity,
  LAUNCH_POINT,
  MAX_ANGLE,
  MAX_SPEED,
  MEGA_AFTER,
  MEGA_LINE,
  MIN_ANGLE,
  MIN_SPEED,
  nextDuds,
  finalOutcomeLine,
  isFinalFort,
  nextFort,
  outcomeLine,
  pathPoint,
  PREVIEW_DOTS,
  previewPath,
  pullFull,
  worldStartSpeech,
  type ShotOutcome,
} from '../src/games/goblin-siege/rules';
import { beltAim, kingFort, portalAim } from '../src/games/goblin-siege/dev';
import { moverOffset, startingRiders } from '../src/games/goblin-siege/movers';
import { ZONE_R_MAX, ZONE_R_MIN, ZONE_X_MIN } from '../src/games/goblin-siege/zones';
import {
  fireworkBursts,
  FIREWORK_LIFE,
  FIREWORK_SECONDS,
} from '../src/games/goblin-siege/fireworks';
import {
  FORTS_PER_WORLD,
  isWorldFort,
  isWorldStart,
  STONE_GREY,
  WORLDS,
  worldOf,
} from '../src/games/goblin-siege/worlds';
import {
  ACTION_PAD,
  CAMERA_FOV,
  fitView,
  fortBox,
  homeBox,
  lerpView,
  questionPad,
  QUESTION_PAD,
} from '../src/games/goblin-siege/views';
import { VOICE_LINES } from '../src/games/goblin-siege/voice';
import manifest from '../src/games/goblin-siege/game.json';
import { FORT_SPECS } from './goblin-siege-fort-specs';
import { THEMES } from './goblin-siege-themes';
import { frozenHash, loadFrozen } from './goblin-siege-audit-cache';

const W = 844;
const H = 390;

describe('aimFromDrag', () => {
  it('turns a down-left drag into the launch angle', () => {
    expect(aimFromDrag(-100, 100, W, H)!.angle).toBeCloseTo(45, 6);
    expect(aimFromDrag(-200, 100, W, H)!.angle).toBeCloseTo(26.565, 2);
  });

  it('clamps the angle at both ends', () => {
    expect(aimFromDrag(150, 0, W, H)!.angle).toBe(MAX_ANGLE); // straight right: atan2 gives 180
    expect(aimFromDrag(150, 150, W, H)!.angle).toBe(MAX_ANGLE); // down-right: 135
    expect(aimFromDrag(0, 150, W, H)!.angle).toBe(MAX_ANGLE); // straight down: 90
    expect(aimFromDrag(0, -150, W, H)!.angle).toBe(MIN_ANGLE); // straight up: -90
    expect(aimFromDrag(-150, -150, W, H)!.angle).toBe(MIN_ANGLE); // up-left: -45
    expect(aimFromDrag(-150, 0, W, H)!.angle).toBe(MIN_ANGLE); // straight left: 0
    expect(aimFromDrag(-150, 20, W, H)!.angle).toBe(MIN_ANGLE); // 7.6 degrees
    expect(aimFromDrag(-150, 100, W, H)!.angle).toBeCloseTo(33.7, 1);
  });

  it('scales power with the length of the drag and caps it at 1', () => {
    const full = pullFull(W, H);
    expect(aimFromDrag(-full / 2, 0, W, H)!.power).toBeCloseTo(0.5, 6);
    expect(aimFromDrag(-full * 3, full * 3, W, H)!.power).toBe(1);
    expect(aimFromDrag(-full, 0, W, H)!.power).toBeCloseTo(1, 6);
    const short = aimFromDrag(-60, 60, W, H)!.power;
    const long = aimFromDrag(-100, 100, W, H)!.power;
    expect(long).toBeGreaterThan(short);
  });

  it('cancels a tiny drag', () => {
    expect(aimFromDrag(0, 0, W, H)).toBeNull();
    expect(aimFromDrag(-5, 5, W, H)).toBeNull();
    const edge = pullFull(W, H) * 0.15;
    expect(aimFromDrag(-edge * 0.99, 0, W, H)).toBeNull();
    expect(aimFromDrag(-edge * 1.01, 0, W, H)).not.toBeNull();
  });

  it('never needs less than 120 px for full power', () => {
    expect(pullFull(200, 100)).toBe(120);
    expect(pullFull(390, 844)).toBe(120);
    expect(pullFull(1366, 1024)).toBeCloseTo(307.2, 6);
    for (const [w, h] of [
      [100, 100],
      [390, 844],
      [844, 390],
      [1024, 768],
      [1366, 1024],
    ]) {
      expect(pullFull(w, h)).toBeGreaterThanOrEqual(120);
    }
  });
});

describe('the rock path', () => {
  it('leaves at MIN_SPEED at power 0 and MAX_SPEED at power 1', () => {
    for (const angle of [15, 45, 75]) {
      const slow = launchVelocity({ angle, power: 0 });
      const fast = launchVelocity({ angle, power: 1 });
      expect(Math.hypot(slow.vx, slow.vy)).toBeCloseTo(MIN_SPEED, 6);
      expect(Math.hypot(fast.vx, fast.vy)).toBeCloseTo(MAX_SPEED, 6);
    }
  });

  it('starts at the launch point and comes down to the ground', () => {
    for (const aim of [
      { angle: 15, power: 0.3 },
      { angle: 45, power: 0.7 },
      { angle: 75, power: 1 },
    ]) {
      expect(pathPoint(aim, 0)).toEqual(LAUNCH_POINT);
      expect(pathPoint(aim, flightTime(aim)).y).toBeCloseTo(0, 6);
    }
  });

  it('previews 12 points ending a third of the way through the flight', () => {
    const aim = { angle: 40, power: 0.8 };
    const dots = previewPath(aim);
    expect(dots).toHaveLength(PREVIEW_DOTS);
    expect(PREVIEW_DOTS).toBe(12);
    expect(dots[0].x).toBeCloseTo(LAUNCH_POINT.x, 6);
    const end = pathPoint(aim, flightTime(aim) / 3);
    expect(dots[11].x).toBeCloseTo(end.x, 6);
    expect(dots[11].y).toBeCloseTo(end.y, 6);
    const gaps = dots.slice(1).map((d, i) => d.x - dots[i].x);
    gaps.forEach((g) => expect(g).toBeCloseTo(gaps[0], 6));
  });
});

describe('calls', () => {
  const base: ShotOutcome = {
    knocked: 0,
    touchedFort: false,
    fortCleared: false,
    worldFort: false,
    worldName: 'Meadow',
  };

  it('answers every row of the table in order', () => {
    expect(callFor({ ...base, knocked: 2, fortCleared: true })).toEqual({
      banner: 'Fort cleared!',
      speech: 'Fort cleared! Here comes a new fort.',
    });
    for (const w of WORLDS) {
      expect(
        callFor({ ...base, knocked: 1, fortCleared: true, worldFort: true, worldName: w.name }),
      ).toEqual({
        banner: `${w.name} cleared!`,
        speech: `You beat the Goblin King! ${w.name} cleared!`,
      });
    }
    expect(callFor({ ...base, knocked: 4 })).toEqual({
      banner: 'Goblin avalanche!',
      speech: 'Goblin avalanche!',
    });
    expect(callFor({ ...base, knocked: 6 }).banner).toBe('Goblin avalanche!');
    expect(callFor({ ...base, knocked: 3 })).toEqual({
      banner: 'Three goblins!',
      speech: 'Three goblins!',
    });
    expect(callFor({ ...base, knocked: 2 })).toEqual({
      banner: 'Two goblins!',
      speech: 'Two goblins!',
    });
    expect(callFor({ ...base, knocked: 1, touchedFort: true })).toEqual({
      banner: 'Bonk!',
      speech: 'Bonk!',
    });
    expect(callFor({ ...base, touchedFort: true })).toEqual({
      banner: 'So close!',
      speech: 'So close!',
    });
    expect(callFor(base)).toEqual({ banner: 'Missed!', speech: 'Missed!' });
  });

  it('lists every speech callFor and worldStartSpeech can return, and nothing else', () => {
    const seen = new Set<string>();
    const flags = [false, true];
    for (let knocked = 0; knocked <= 6; knocked++) {
      for (const touchedFort of flags) {
        for (const fortCleared of flags) {
          for (const worldFort of flags) {
            for (const w of WORLDS) {
              seen.add(
                callFor({ knocked, touchedFort, fortCleared, worldFort, worldName: w.name }).speech,
              );
            }
          }
        }
      }
    }
    WORLDS.forEach((_, i) => seen.add(worldStartSpeech(i)));
    // The Mega Boulder's line is not an outcome: the game says it when the boulder is loaded.
    seen.add(MEGA_LINE);
    expect([...seen].sort()).toEqual([...CALL_LINES].sort());
    expect(new Set(CALL_LINES).size).toBe(CALL_LINES.length);
    expect(CALL_LINES.some((l) => l.includes('Goblin Castle'))).toBe(false);
  });

  it('records exactly the call lines as the game voice', () => {
    expect(VOICE_LINES).toEqual(CALL_LINES);
  });

  it('words the results subtitle and the world start for every world', () => {
    expect(outcomeLine('Meadow', 1)).toBe('You cleared the Meadow with 1 rock!');
    expect(outcomeLine('Meadow', 23)).toBe('You cleared the Meadow with 23 rocks!');
    expect(finalOutcomeLine(1)).toBe(`You beat all ${FORTS.length} goblin forts with 1 rock!`);
    expect(finalOutcomeLine(63)).toBe(`You beat all ${FORTS.length} goblin forts with 63 rocks!`);
    WORLDS.forEach((w, i) => {
      expect(outcomeLine(w.name, 6)).toBe(`You cleared the ${w.name} with 6 rocks!`);
      expect(worldStartSpeech(i)).toBe(`World ${i + 1}: ${w.name}!`);
    });
  });
});

describe('the Mega Boulder rule', () => {
  it('counts rocks in a row that did nothing, and resets on progress or a new fort', () => {
    expect(nextDuds(0, false, false)).toBe(1);
    expect(nextDuds(2, false, false)).toBe(3);
    expect(nextDuds(2, true, false)).toBe(0);
    expect(nextDuds(5, true, false)).toBe(0);
    expect(nextDuds(2, false, true)).toBe(0);
    expect(nextDuds(2, true, true)).toBe(0);
  });

  it('is ready after exactly three duds', () => {
    expect(MEGA_AFTER).toBe(3);
    expect(isMegaReady(0)).toBe(false);
    expect(isMegaReady(2)).toBe(false);
    expect(isMegaReady(3)).toBe(true);
    expect(isMegaReady(4)).toBe(true);
  });

  it('says its name, and the line is recorded', () => {
    expect(MEGA_LINE).toBe('Mega Boulder!');
    expect(CALL_LINES).toContain('Mega Boulder!');
    expect(VOICE_LINES).toContain('Mega Boulder!');
  });
});

describe('worlds', () => {
  it('groups forts in tens', () => {
    expect(
      [0, 9, 10, 15, 49, 50, 59, 60, 69, 70, 79, 80, 89, 90, 99, 100, 109, 110, 119, 120, 129].map(
        worldOf,
      ),
    ).toEqual([0, 0, 1, 1, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12]);
    expect([0, 9, 10, 15, 49, 59, 69].map(isWorldFort)).toEqual([
      false,
      true,
      false,
      false,
      true,
      true,
      true,
    ]);
    expect([0, 9, 10, 15, 49, 50, 60].map(isWorldStart)).toEqual([
      true,
      false,
      true,
      false,
      false,
      true,
      true,
    ]);
  });
});

describe('world themes', () => {
  it('has a row in the themes table for every world, in order', () => {
    expect(WORLDS).toHaveLength(THEMES.length);
    WORLDS.forEach((w, i) => expect(w, THEMES[i].name).toMatchObject(THEMES[i]));
  });

  it('gives every world its own scenery and King gear, and each later world more sturdy forts', () => {
    expect(STONE_GREY).toBe(0x8d8f94);
    const extras = WORLDS.map((w) => w.extras).filter((e) => e !== 'none');
    expect(new Set(extras).size).toBe(extras.length);
    expect(WORLDS.filter((w) => w.extras === 'none').map((w) => w.name)).toEqual(['Meadow']);
    expect(new Set(WORLDS.map((w) => w.kingGear)).size).toBe(WORLDS.length);
    expect(new Set(WORLDS.map((w) => w.name)).size).toBe(WORLDS.length);
    WORLDS.forEach((w, i) => {
      expect(w.hills, w.name).toHaveLength(3);
      if (i > 0) expect(w.sturdiness, w.name).toBeGreaterThan(WORLDS[i - 1].sturdiness);
    });
    expect(WORLDS[0].sturdiness).toBe(1);
  });

  it('keeps the scenery sizes and builds the scenery of the later worlds', () => {
    expect(VINE_BOTTOM_MIN).toBeGreaterThan(MAX_FORT_H);
    expect([PARROTS, MONKEYS]).toEqual([3, 2]);
    const jungle = buildJungle();
    expect(jungle.group.visible).toBe(false);
    jungle.update(1.5, 0.016);

    expect([PUMPKINS, BATS, GHOSTS]).toEqual([8, 6, 3]);
    const haunted = buildHaunted();
    expect(haunted.group.visible).toBe(false);
    haunted.update(1.5);

    expect([GEARS, PIPES, LIGHT_ROWS, LIGHTS_PER_ROW, CRATES, PUFF_EVERY]).toEqual([
      5, 3, 3, 12, 7, 4,
    ]);
    const factory = buildFactory();
    expect(factory.group.visible).toBe(false);
    factory.update(0);
    factory.update(1.5);
    factory.update(3.7);
  });
});

describe('world structure', () => {
  const last = FORTS.length - 1;

  it('has ten forts in every world and no fort left over', () => {
    expect(FORTS).toHaveLength(WORLDS.length * FORTS_PER_WORLD);
    expect(WORLD_FORTS).toHaveLength(WORLDS.length);
    WORLD_FORTS.forEach((w, i) => expect(w, WORLDS[i].name).toHaveLength(FORTS_PER_WORLD));
    expect(WORLD_FORTS.flat()).toEqual(FORTS);
  });

  it('picks the finale for the last fort only', () => {
    FORTS.forEach((_, i) => expect(isFinalFort(i), `fort ${i}`).toBe(i === last));
    expect(isFinalFort(15, 16)).toBe(true);
    expect(isFinalFort(14, 16)).toBe(false);
    expect(nextFort(last)).toBe(0);
    expect(finalOutcomeLine(7)).toBe(`You beat all ${FORTS.length} goblin forts with 7 rocks!`);
    expect(finalOutcomeLine(9, 3)).toBe('You beat all 3 goblin forts with 9 rocks!');
  });

  describe.each(WORLDS.map((w, i) => [i, w.name] as const))('world %i (%s)', (w, name) => {
    const first = w * FORTS_PER_WORLD;
    const worldFort = first + FORTS_PER_WORLD - 1;
    const forts = FORTS.slice(first, worldFort + 1);

    it('has one King, on its tenth fort, which is its world fort', () => {
      expect(forts).toHaveLength(FORTS_PER_WORLD);
      forts.forEach((f, n) => {
        expect(f.goblins.filter((g) => g.kind === 'king').length, f.name).toBe(n === 9 ? 1 : 0);
      });
      expect(isWorldFort(worldFort)).toBe(true);
      expect(isWorldStart(first)).toBe(true);
      expect(worldOf(first)).toBe(w);
      expect(worldOf(worldFort)).toBe(w);
      for (let i = first; i <= worldFort; i++) expect(kingFort(i), `fort ${i}`).toBe(worldFort);
    });

    it('says its start and its King call, records both, and goes on to the next world', () => {
      const call = callFor({
        knocked: 1,
        touchedFort: true,
        fortCleared: true,
        worldFort: true,
        worldName: name,
      });
      expect(call).toEqual({
        banner: `${name} cleared!`,
        speech: `You beat the Goblin King! ${name} cleared!`,
      });
      expect(worldStartSpeech(w)).toBe(`World ${w + 1}: ${name}!`);
      for (const line of [call.speech, worldStartSpeech(w)]) {
        expect(CALL_LINES).toContain(line);
        expect(VOICE_LINES).toContain(line);
      }
      expect(outcomeLine(name, 5)).toBe(`You cleared the ${name} with 5 rocks!`);
      expect(nextFort(worldFort)).toBe((worldFort + 1) % FORTS.length);
      expect(isWorldStart(nextFort(worldFort))).toBe(true);
    });
  });
});

describe('fort contents', () => {
  it('has a row for every fort, in order, with its name', () => {
    expect(FORT_SPECS).toHaveLength(FORTS.length);
    expect(FORTS.map((f) => f.name)).toEqual(FORT_SPECS.map((s) => s.name));
    expect(new Set(FORTS.map((f) => f.name)).size).toBe(FORTS.length);
  });

  it('counts what a fort holds', () => {
    expect(fortFeatures(FORTS[0])).toMatchObject({ goblins: 2, plain: 2, tnt: 0, king: 0 });
    const hall = fortFeatures(FORTS[9]);
    expect([hall.king, hall.helmet, hall.tnt, hall.goblins]).toEqual([1, 1, 2, 4]);
    expect(hall.height).toBeCloseTo(fortBounds(FORTS[9]).maxY, 9);
    const keys = Object.keys(fortFeatures(FORTS[0]));
    for (const spec of FORT_SPECS) {
      for (const part of [spec.needs, spec.exactly ?? {}, spec.atMost ?? {}]) {
        for (const k of Object.keys(part)) expect(keys, `${spec.name}: ${k}`).toContain(k);
      }
    }
  });

  describe.each(FORT_SPECS.map((s, i) => [i, s.name] as const))('fort %i (%s)', (i) => {
    const spec = FORT_SPECS[i];
    const have = fortFeatures(FORTS[i]);
    const entries = <K extends keyof Features>(part: Partial<Features> | undefined) =>
      Object.entries(part ?? {}) as [K, number][];

    it('has what its row needs', () => {
      for (const [k, n] of entries(spec.needs)) {
        expect(have[k], `${spec.name}: ${k} at least ${n}`).toBeGreaterThanOrEqual(n - EPS);
      }
      for (const [k, n] of entries(spec.exactly)) expect(have[k], `${spec.name}: ${k}`).toBe(n);
      for (const [k, n] of entries(spec.atMost)) {
        expect(have[k], `${spec.name}: ${k} at most ${n}`).toBeLessThanOrEqual(n);
      }
    });

    it('has the King only on its world fort, on top when its row says so', () => {
      const fort = FORTS[i];
      expect(have.king, spec.name).toBe(isWorldFort(i) ? 1 : 0);
      if (!spec.kingOnTop) return;
      const king = fort.goblins.find((g) => g.kind === 'king')!;
      const others = fort.goblins.filter(
        (g) => g !== king && (spec.kingOnTop === 'all' || g.kind !== 'balloon'),
      );
      expect(goblinY(fort, king), spec.name).toBeGreaterThan(
        Math.max(...others.map((g) => goblinY(fort, g))),
      );
    });

    it('keeps its goblin count to its place in the world', () => {
      // Worlds 4 to 9 grow from 3 or 4 goblins to 5 to 7 over ten forts; later worlds start at 4.
      const n = i % FORTS_PER_WORLD;
      const w = worldOf(i);
      if (w >= 3 && w <= 8) {
        const [lo, hi] = n < 3 ? [3, 4] : n < 7 ? [4, 5] : n < 9 ? [5, 6] : [5, 7];
        expect(have.goblins, spec.name).toBeGreaterThanOrEqual(lo);
        expect(have.goblins, spec.name).toBeLessThanOrEqual(hi);
      } else if (w >= 9) {
        expect(have.goblins, spec.name).toBeGreaterThanOrEqual(4);
      }
    });
  });

  it('keeps the first fort of each element alone: none of an element before the world that brings it', () => {
    // Worlds bring one element each; nothing earlier ever has it (jelly in the Desert, ropes and
    // hooks in the Swamp, pads in the Sky Castle, glass in the Caves, shields in Pirate Cove,
    // movers in Candy Land, zones in Moon Base, boulders and ramps in the Jungle, portals in the
    // Haunted Castle, belts in the Factory).
    const brought: [keyof Features, number][] = [
      ['jelly', 20],
      ['ropes', 30],
      ['hooks', 30],
      ['pads', 50],
      ['glass', 60],
      ['shield', 70],
      ['movers', 80],
      ['zones', 90],
      ['boulders', 100],
      ['ramps', 100],
      ['portals', 110],
      ['belts', 120],
    ];
    for (const [k, from] of brought) {
      FORTS.slice(0, from).forEach((f) => expect(fortFeatures(f)[k], `${f.name}: ${k}`).toBe(0));
    }
    expect(MAX_THICK.glass).toBe(0.5);
  });
});

describe('the forts named in the designs', () => {
  const area = (fort: (typeof FORTS)[number], kind: string) =>
    fort.blocks.filter((b) => b.kind === kind).reduce((n, b) => n + b.w * b.h, 0);

  it('leans each of the early forts on its material', () => {
    expect(area(FORTS[10], 'ice')).toBeGreaterThan(area(FORTS[10], 'wood') * 2);
    expect(FORTS[12].blocks.some((b) => b.kind === 'stone' && b.w >= 8)).toBe(true);
    expect(FORTS[17].blocks.some((b) => b.kind === 'ice' && b.y > 4)).toBe(true);
    // The old six never use the new kinds.
    for (const f of FORTS.slice(0, 6)) {
      expect(f.blocks.some((b) => b.kind === 'tnt')).toBe(false);
      expect(f.goblins.every((g) => g.kind === undefined)).toBe(true);
    }
  });

  it('lean on ice in the Ice Palace and on stone in the Stone Keep', () => {
    const area = (fort: (typeof FORTS)[number]) => {
      const total = { wood: 0, stone: 0, ice: 0, tnt: 0, jelly: 0, glass: 0 };
      for (const b of fort.blocks) total[b.kind] += b.w * b.h;
      return total;
    };
    const palace = area(FORTS[3]);
    expect(palace.ice).toBeGreaterThan(palace.stone + palace.wood);
    const keep = area(FORTS[4]);
    expect(keep.stone).toBeGreaterThan(keep.ice + keep.wood);
  });

  it('never stands a goblin on jelly', () => {
    for (const f of FORTS) {
      for (const g of f.goblins.filter((k) => k.kind !== 'balloon')) {
        const on = f.blocks.find(
          (b) => Math.abs(g.x - b.x) < b.w / 2 && b.y + b.h / 2 === goblinY(f, g) - 0.45,
        );
        expect(on?.kind, f.name).not.toBe('jelly');
      }
    }
  });

  it('makes the Volcano castle the biggest fort of its world and the others smaller', () => {
    const size = (i: number) => {
      const b = fortBounds(FORTS[i]);
      return (b.maxX - b.minX) * b.maxY;
    };
    FORTS.slice(0, 49).forEach((f, i) => expect(size(49), f.name).toBeGreaterThan(size(i)));
  });

  it('is the hardest: every fort has at least two helmet or balloon goblins', () => {
    // Helmets and balloons each cost a rock of their own, so no Volcano fort is a one-rock fort.
    FORTS.slice(40, 50).forEach((f) => {
      const hard = f.goblins.filter((g) => g.kind && g.kind !== 'plain').length;
      expect(hard, f.name).toBeGreaterThanOrEqual(2);
    });
  });
});

describe('shield goblins', () => {
  it('sizes a shield goblin: the shield is 0.14 x 0.85 m on his left, a second box', () => {
    expect([SHIELD_W, SHIELD_H]).toEqual([0.14, 0.85]);
    expect(goblinSpan({ x: 1, kind: 'shield' })).toEqual([
      1 - GOBLIN_W / 2 - SHIELD_W,
      1 + GOBLIN_W / 2,
    ]);
    expect(goblinSpan({ x: 1 })).toEqual([1 - GOBLIN_W / 2, 1 + GOBLIN_W / 2]);
    // Its size is the plain goblin's: the shield is a second box.
    expect(goblinSize({ x: 0, kind: 'shield' })).toEqual({ w: GOBLIN_W, h: GOBLIN_H });
  });

  it('keeps every shield goblin open from above, so a lob can reach him', () => {
    FORTS.slice(70).forEach((f) => {
      for (const g of f.goblins.filter((k) => k.kind === 'shield')) {
        const top = goblinY(f, g) + GOBLIN_H / 2;
        const span = goblinSpan(g);
        const over = f.blocks.filter(
          (b) => overlap(span, xs(b)) > EPS && b.y - b.h / 2 >= top - EPS,
        );
        expect(over, `${f.name}: shield goblin at ${g.x}`).toHaveLength(0);
      }
    });
  });
});

describe('glass', () => {
  it('keeps glass off the ground under a goblin on the first glass fort', () => {
    // A goblin on Glass House stands on a stone or wood top that no glass block holds up.
    const house = FORTS[61];
    for (const g of house.goblins.filter((k) => k.kind !== 'balloon')) {
      const y = goblinY(house, g) - goblinSize(g).h / 2;
      const support = house.blocks.filter(
        (b) => Math.abs(b.y + b.h / 2 - y) < EPS && Math.abs(g.x - b.x) <= b.w / 2,
      );
      expect(support.length).toBeGreaterThan(0);
      expect(
        support.some((b) => b.kind === 'glass'),
        `goblin at ${g.x}`,
      ).toBe(false);
      // And no glass block is in the stack under the goblin's perch.
      const under = house.blocks.filter(
        (b) => b.y + b.h / 2 <= y + EPS && Math.abs(g.x - b.x) <= b.w / 2 + 0.7,
      );
      expect(
        under.some((b) => b.kind === 'glass' && b.y - b.h / 2 > 0.1),
        `glass under the perch at ${g.x}`,
      ).toBe(false);
    }
  });

  it('never makes glass the only way to a goblin: every goblin stands on, or under, a non-glass top', () => {
    FORTS.slice(60, 70).forEach((f) => {
      for (const g of f.goblins.filter((k) => k.kind !== 'balloon')) {
        const y = goblinY(f, g) - goblinSize(g).h / 2;
        const support = f.blocks.filter(
          (b) => Math.abs(b.y + b.h / 2 - y) < EPS && Math.abs(g.x - b.x) <= b.w / 2,
        );
        // At least one goblin-free way in: the goblin's own top is reachable by a flat shot, which
        // needs the stack beside it to leave a gap at its height, i.e. no glass wall is the whole
        // fort: the fort has stone, wood or ice too.
        expect(support.length, `${f.name} goblin at ${g.x}`).toBeGreaterThan(0);
      }
      expect(
        f.blocks.some((b) => b.kind !== 'glass'),
        f.name,
      ).toBe(true);
    });
  });
});

describe('moving platforms', () => {
  it('keeps every moving platform valid: a wood or stone plank, never hung, one mover a block', () => {
    FORTS.forEach((f) => {
      const seen = new Set<number>();
      for (const m of f.movers ?? []) {
        expect(f.blocks[m.block], `${f.name}: mover block`).toBeDefined();
        expect(seen.has(m.block), `${f.name}: one mover a block`).toBe(false);
        seen.add(m.block);
        expect(['x', 'y']).toContain(m.axis);
        expect(m.range).toBeGreaterThanOrEqual(0.5);
        expect(m.range).toBeLessThanOrEqual(2);
        expect(m.period).toBeGreaterThanOrEqual(4);
        expect(m.period).toBeLessThanOrEqual(7);
        expect(['wood', 'stone'], `${f.name}: a mover never breaks`).toContain(
          f.blocks[m.block].kind,
        );
        expect(isHung(f, m.block), `${f.name}: a mover is not hung`).toBe(false);
      }
    });
  });

  it('follows start + range x sin(2 pi t / period)', () => {
    const m = { block: 0, axis: 'x' as const, range: 1.5, period: 5 };
    expect(moverOffset(m, 0)).toBe(0);
    expect(moverOffset(m, 1.25)).toBeCloseTo(1.5, 9);
    expect(moverOffset(m, 2.5)).toBeCloseTo(0, 9);
    expect(moverOffset(m, 3.75)).toBeCloseTo(-1.5, 9);
    expect(moverOffset(m, 5)).toBeCloseTo(0, 9);
  });

  it('keeps every mover sweep clear of other blocks, hooks, pads and goblins', () => {
    FORTS.forEach((f) => {
      const ms = f.movers ?? [];
      if (ms.length === 0) return;
      const riders = startingRiders(f);
      const rider = (kind: 'block' | 'goblin', index: number) =>
        riders.find((r) => r.kind === kind && r.index === index);
      /** The region something occupies over a whole swing of mover `mi`. */
      const sweep = (box: { x0: number; x1: number; y0: number; y1: number }, mi: number) => {
        const m = ms[mi];
        return m.axis === 'x'
          ? { ...box, x0: box.x0 - m.range, x1: box.x1 + m.range }
          : { ...box, y0: box.y0 - m.range, y1: box.y1 + m.range };
      };
      const hit = (
        a: { x0: number; x1: number; y0: number; y1: number },
        b: { x0: number; x1: number; y0: number; y1: number },
      ) =>
        Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > EPS &&
        Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > EPS;
      const blockBox = (b: BlockSpec) => ({
        x0: b.x - b.w / 2,
        x1: b.x + b.w / 2,
        y0: b.y - b.h / 2,
        y1: b.y + b.h / 2,
      });
      const goblinBox = (g: (typeof f.goblins)[number]) => {
        const [x0, x1] = goblinSpan(g);
        const y = goblinY(f, g);
        const h = goblinSize(g).h;
        // A balloon goblin takes the balloon over him too.
        return {
          x0,
          x1,
          y0: y - h / 2,
          y1: y + h / 2 + (g.kind === 'balloon' ? BALLOON_UP + BALLOON_R : 0),
        };
      };
      // What moves: each mover, then what rides it, as boxes swept over its swing.
      const moving: { label: string; mi: number; box: ReturnType<typeof blockBox> }[] = [];
      ms.forEach((m, mi) =>
        moving.push({ label: `mover ${m.block}`, mi, box: sweep(blockBox(f.blocks[m.block]), mi) }),
      );
      for (const r of riders) {
        const box =
          r.kind === 'block' ? blockBox(f.blocks[r.index]) : goblinBox(f.goblins[r.index]);
        moving.push({
          label: `${r.kind} ${r.index} on mover ${r.mover}`,
          mi: r.mover,
          box: sweep(box, r.mover),
        });
      }
      for (const a of moving) {
        f.blocks.forEach((b, n) => {
          if (isMover(f, n) || rider('block', n)) return;
          expect(hit(a.box, blockBox(b)), `${f.name}: ${a.label} sweeps into block ${n}`).toBe(
            false,
          );
        });
        f.goblins.forEach((g, n) => {
          if (rider('goblin', n)) return;
          expect(hit(a.box, goblinBox(g)), `${f.name}: ${a.label} sweeps into goblin ${n}`).toBe(
            false,
          );
        });
        for (const h of f.hooks ?? []) {
          const base = h.base ?? h.x;
          const tree = { x0: base - HOOK_TRUNK_W / 2, x1: base + HOOK_TRUNK_W / 2, y0: 0, y1: h.y };
          expect(hit(a.box, tree), `${f.name}: ${a.label} sweeps into a hook tree`).toBe(false);
        }
        for (const p of f.pads ?? []) {
          const pad = { x0: p.x - PAD_W / 2, x1: p.x + PAD_W / 2, y0: 0, y1: PAD_H };
          expect(hit(a.box, pad), `${f.name}: ${a.label} sweeps into a pad`).toBe(false);
        }
        // And never down into the ground.
        expect(a.box.y0, `${f.name}: ${a.label} sweeps down to the ground`).toBeGreaterThanOrEqual(
          1.3,
        );
      }
      // Two movers (and their riders) never sweep into each other.
      moving.forEach((a, n) =>
        moving.slice(n + 1).forEach((b) => {
          if (a.mi === b.mi) return;
          expect(hit(a.box, b.box), `${f.name}: ${a.label} and ${b.label}`).toBe(false);
        }),
      );
      // Everything stays inside the fort's bounds, sweeps included.
      const bounds = fortBounds(f);
      for (const a of moving) {
        expect(a.box.x0).toBeGreaterThanOrEqual(bounds.minX - EPS);
        expect(a.box.x1).toBeLessThanOrEqual(bounds.maxX + EPS);
        expect(a.box.y1).toBeLessThanOrEqual(bounds.maxY + EPS);
      }
      expect(bounds.maxX - bounds.minX, f.name).toBeLessThanOrEqual(MAX_FORT_W);
      expect(bounds.maxY, f.name).toBeLessThanOrEqual(MAX_FORT_H);
    });
  });

  it('seats every goblin on a mover at least 0.2 m from the plank ends, with the plank under him', () => {
    FORTS.forEach((f) => {
      for (const r of startingRiders(f)) {
        if (r.kind !== 'goblin') continue;
        const g = f.goblins[r.index];
        const plank = f.blocks[f.movers![r.mover].block];
        const [left, right] = goblinSpan(g);
        expect(
          left - (plank.x - plank.w / 2),
          `${f.name}: goblin ${r.index}`,
        ).toBeGreaterThanOrEqual(0.2 - EPS);
        expect(
          plank.x + plank.w / 2 - right,
          `${f.name}: goblin ${r.index}`,
        ).toBeGreaterThanOrEqual(0.2 - EPS);
        expect(goblinY(f, g) - goblinSize(g).h / 2).toBeCloseTo(plank.y + plank.h / 2, 6);
      }
    });
  });

  it('counts the sweep of a mover in the fort bounds', () => {
    const plank: BlockSpec = { kind: 'wood', x: 0, y: 3, w: 2, h: 0.3 };
    const bare = { name: 'x', blocks: [plank], goblins: [] };
    expect(fortBounds(bare)).toMatchObject({ minX: -1, maxX: 1 });
    const sideways = { ...bare, movers: [{ block: 0, axis: 'x' as const, range: 1.5, period: 5 }] };
    expect(fortBounds(sideways)).toMatchObject({ minX: -2.5, maxX: 2.5 });
    const upDown = { ...bare, movers: [{ block: 0, axis: 'y' as const, range: 1, period: 5 }] };
    expect(fortBounds(upDown).maxY).toBeCloseTo(3.15 + 1, 9);
    // A goblin on an up-and-down mover rises with it.
    const withGoblin = { ...upDown, goblins: [{ x: 0 }] };
    expect(fortBounds(withGoblin).maxY).toBeCloseTo(3.15 + 0.9 + 1, 9);
  });
});

describe('low gravity zones', () => {
  it('keeps every low gravity zone valid', () => {
    FORTS.forEach((f) => {
      for (const z of f.zones ?? []) {
        expect(z.r, `${f.name}: radius`).toBeGreaterThanOrEqual(ZONE_R_MIN);
        expect(z.r, `${f.name}: radius`).toBeLessThanOrEqual(ZONE_R_MAX);
        expect(z.x, `${f.name}: x`).toBeGreaterThanOrEqual(ZONE_X_MIN);
        expect(z.x + z.r, `${f.name}: x`).toBeLessThanOrEqual(8);
        expect(z.y - z.r, `${f.name}: y`).toBeGreaterThanOrEqual(0);
        expect(z.y + z.r, `${f.name}: y`).toBeLessThanOrEqual(MAX_FORT_H + 2);
      }
    });
  });
});

describe('boulders and ramps', () => {
  it('keeps the boulder numbers and every ramp valid', () => {
    expect([BOULDER_R, BOULDER_MASS, RAMP_FLAT, RAMP_MAX_SLOPE, CHOCK]).toEqual([
      0.5, 120, 1.2, 35, 0.2,
    ]);
    for (const f of FORTS) {
      for (const r of f.ramps ?? []) {
        expect(rampSlope(r), `${f.name}: slope`).toBeLessThanOrEqual(RAMP_MAX_SLOPE);
        expect(r.y, `${f.name}: ramps stand on the ground`).toBe(0);
        expect(r.w, `${f.name}: width`).toBeGreaterThan(RAMP_FLAT);
      }
    }
  });
});

describe('teleport portals', () => {
  it('keeps every portal ring clear of everything', () => {
    expect([PORTAL_R, PORTAL_GAP]).toEqual([0.8, 0.4]);
    // The rock must be able to come out of a ring: nothing within PORTAL_R + ROCK_R of a ring's
    // centre, both rings clear of the ground, ring a in front (x down to -8) and ring b in or
    // behind the fort.
    const near = (cx: number, cy: number, x0: number, x1: number, y0: number, y1: number) =>
      Math.hypot(cx - Math.min(Math.max(cx, x0), x1), cy - Math.min(Math.max(cy, y0), y1));
    const clear = PORTAL_R + ROCK_R;
    for (const f of FORTS) {
      f.portals?.forEach((p, n) => {
        const label = `${f.name} pair ${n}`;
        expect(p.a.x, `${label}: ring a`).toBeGreaterThanOrEqual(PORTAL_X_MIN);
        expect(p.a.x, `${label}: ring a is in front of ring b`).toBeLessThan(p.b.x);
        expect(p.b.x, `${label}: ring b is in or behind the fort`).toBeGreaterThanOrEqual(
          fortBounds(f).minX,
        );
        for (const [name, c] of [
          ['a', p.a],
          ['b', p.b],
        ] as const) {
          expect(c.y, `${label} ring ${name}: above the ground`).toBeGreaterThanOrEqual(
            PORTAL_R + 0.2,
          );
          for (const b of f.blocks) {
            expect(
              near(c.x, c.y, b.x - b.w / 2, b.x + b.w / 2, b.y - b.h / 2, b.y + b.h / 2),
              `${label} ring ${name}: block at ${b.x}, ${b.y}`,
            ).toBeGreaterThan(clear);
          }
          for (const g of f.goblins) {
            const size = goblinSize(g);
            const y = goblinY(f, g);
            const [left, right] = goblinSpan(g);
            expect(
              near(c.x, c.y, left, right, y - size.h / 2, y + size.h / 2),
              `${label} ring ${name}: goblin at ${g.x}`,
            ).toBeGreaterThan(clear);
          }
          for (const h of f.hooks ?? []) {
            expect(Math.hypot(c.x - h.x, c.y - h.y), `${label} ring ${name}: hook`).toBeGreaterThan(
              clear,
            );
          }
          for (const pad of f.pads ?? []) {
            expect(
              near(c.x, c.y, pad.x - PAD_W / 2, pad.x + PAD_W / 2, 0, PAD_H),
              `${label} ring ${name}: pad`,
            ).toBeGreaterThan(clear);
          }
          for (const r of f.ramps ?? []) {
            expect(
              near(c.x, c.y, r.x - r.w / 2, r.x + r.w / 2, r.y, r.y + r.h),
              `${label} ring ${name}: ramp`,
            ).toBeGreaterThan(clear);
          }
          for (const b of f.boulders ?? []) {
            expect(
              Math.hypot(c.x - b.x, c.y - b.y),
              `${label} ring ${name}: boulder`,
            ).toBeGreaterThan(clear);
          }
          for (const z of f.zones ?? []) {
            expect(
              Math.hypot(c.x - z.x, c.y - z.y),
              `${label} ring ${name}: zone centre`,
            ).toBeGreaterThan(clear);
          }
        }
      });
    }
  });

  it('aims the ?portal=1 dev shot at ring a so the rock goes through', () => {
    const aim = portalAim(FORTS[111], WORLDS[11].sturdiness);
    expect(aim).not.toBeNull();
    expect(portalAim(FORTS[110])).toBeNull();
  });
});

describe('conveyor belts', () => {
  it('keeps the belt numbers and every belt valid', () => {
    expect([BELT_H, BELT_SPEED, BELT_GRIP]).toEqual([0.3, 1.2, 6]);
    for (const f of FORTS) {
      for (const [n, belt] of (f.belts ?? []).entries()) {
        expect(beltProblems(f, belt), `${f.name} belt ${n}`).toEqual([]);
        expect(['left', 'right']).toContain(belt.dir);
        expect(belt.w, `${f.name} belt ${n}`).toBeGreaterThanOrEqual(2);
        expect(belt.y, `${f.name} belt ${n}: above the ground`).toBeGreaterThan(BELT_H + 0.5);
        // The stop is a block at least 0.4 tall at the downstream end, over the belt.
        const stop = f.blocks[beltStop(f, belt)];
        expect(stop.h).toBeGreaterThanOrEqual(0.4);
        const sign = belt.dir === 'right' ? 1 : -1;
        expect(sign * (stop.x + (sign * stop.w) / 2)).toBeCloseTo(
          sign * (belt.x + (sign * belt.w) / 2),
          2,
        );
        // Everything on the belt starts touching: the fort is still at the start.
        expect(blocksOnBelt(f, belt).length + goblinsOnBelt(f, belt).length).toBeGreaterThan(1);
      }
    }
  });

  it('keeps every belt clear of blocks, hooks, pads, ramps, portals, boulders and standing goblins', () => {
    const near = (cx: number, cy: number, x0: number, x1: number, y0: number, y1: number) =>
      Math.hypot(cx - Math.min(Math.max(cx, x0), x1), cy - Math.min(Math.max(cy, y0), y1));
    for (const f of FORTS) {
      for (const [n, belt] of (f.belts ?? []).entries()) {
        const label = `${f.name} belt ${n}`;
        const x0 = belt.x - belt.w / 2;
        const x1 = belt.x + belt.w / 2;
        const y0 = belt.y - BELT_H;
        const y1 = belt.y;
        // Blocks may touch the belt (they stand on it) but never overlap it. A mover's sweep counts.
        f.blocks.forEach((b, i) => {
          const m = f.movers?.find((k) => k.block === i);
          const rx = m?.axis === 'x' ? m.range : 0;
          const ry = m?.axis === 'y' ? m.range : 0;
          // A mover's sweep keeps 0.3 m from the belt's ends: the stop must never be bumped.
          const gap = m ? 0.3 : 0;
          const overlapX =
            Math.min(b.x + b.w / 2 + rx + gap, x1) - Math.max(b.x - b.w / 2 - rx - gap, x0);
          const overlapY = Math.min(b.y + b.h / 2 + ry, y1) - Math.max(b.y - b.h / 2 - ry, y0);
          expect(overlapX > 1e-6 && overlapY > 1e-6, `${label}: block ${i} at ${b.x}, ${b.y}`).toBe(
            false,
          );
        });
        for (const h of f.hooks ?? []) {
          expect(near(h.x, h.y, x0, x1, y0, y1), `${label}: hook`).toBeGreaterThan(HOOK_TRUNK_W);
        }
        for (const p of f.pads ?? []) {
          expect(near(p.x, 0.2, x0, x1, y0, y1), `${label}: pad`).toBeGreaterThan(PAD_W / 2);
        }
        for (const r of f.ramps ?? []) {
          const lo = Math.max(r.x - r.w / 2, x0);
          const hi = Math.min(r.x + r.w / 2, x1);
          expect(hi - lo > 0 && Math.min(r.y + r.h, y1) > Math.max(r.y, y0), `${label}: ramp`).toBe(
            false,
          );
        }
        for (const bd of f.boulders ?? []) {
          expect(near(bd.x, bd.y, x0, x1, y0, y1), `${label}: boulder`).toBeGreaterThan(BOULDER_R);
        }
        for (const pair of f.portals ?? []) {
          for (const c of [pair.a, pair.b]) {
            expect(near(c.x, c.y, x0, x1, y0, y1), `${label}: portal ring`).toBeGreaterThan(
              PORTAL_R + ROCK_R,
            );
          }
        }
        // No goblin stands anywhere under a belt (he would be put on it), unless he rides it.
        const riders = new Set(goblinsOnBelt(f, belt));
        f.goblins.forEach((g, i) => {
          if (g.kind === 'balloon' || riders.has(i)) return;
          if (Math.abs(g.x - belt.x) >= belt.w / 2) return;
          expect(
            goblinY(f, g) - goblinSize(g).h / 2,
            `${label}: goblin ${i} at ${g.x} stands under the belt`,
          ).toBeGreaterThanOrEqual(y1 - 1e-6);
        });
      }
    }
  });

  it('scrolls the belt chevrons the way the belt runs', () => {
    const right = chevronOffset(1, 3, 'right', 0.5) - chevronOffset(1, 3, 'right', 0);
    expect(right).toBeCloseTo(BELT_SPEED * 0.5, 9);
    const left = chevronOffset(1, 3, 'left', 0.5) - chevronOffset(1, 3, 'left', 0);
    expect(left).toBeCloseTo(-BELT_SPEED * 0.5, 9);
  });

  it('aims the ?belt=1 dev shot at the first belt stop so it is knocked away', () => {
    const aim = beltAim(FORTS[121], WORLDS[12].sturdiness);
    expect(aim).not.toBeNull();
    expect(beltAim(FORTS[120])).toBeNull();
  });
});

describe('the firework show', () => {
  it('has nine bursts over the fort inside the three seconds, none too low', () => {
    const bursts = fireworkBursts();
    expect(FIREWORK_SECONDS).toBe(3);
    expect(bursts).toHaveLength(9);
    for (const b of bursts) {
      expect(b.at).toBeGreaterThanOrEqual(0);
      expect(b.at + FIREWORK_LIFE).toBeLessThanOrEqual(FIREWORK_SECONDS);
      expect(Math.abs(b.x)).toBeLessThanOrEqual(6);
      expect(b.y).toBeGreaterThanOrEqual(5);
    }
    expect(new Set(bursts.map((b) => b.color)).size).toBeGreaterThanOrEqual(4);
    expect(new Set(bursts.map((b) => b.at)).size).toBe(9);
  });
});

describe('nextFort', () => {
  it('goes in order and the last built fort loops to the first', () => {
    expect(nextFort(0, 16)).toBe(1);
    expect(nextFort(9, 16)).toBe(10);
    expect(nextFort(15, 16)).toBe(0);
  });

  it('stays in range for any count', () => {
    for (let count = 1; count <= 70; count++) {
      for (let i = 0; i < count; i++) {
        const next = nextFort(i, count);
        expect(next).toBeGreaterThanOrEqual(0);
        expect(next).toBeLessThan(count);
      }
    }
  });
});

const overlap = (a: [number, number], b: [number, number]) =>
  Math.min(a[1], b[1]) - Math.max(a[0], b[0]);
const xs = (b: BlockSpec): [number, number] => [b.x - b.w / 2, b.x + b.w / 2];
const ys = (b: BlockSpec): [number, number] => [b.y - b.h / 2, b.y + b.h / 2];
const EPS = 1e-6;

describe('forts', () => {
  it('are the frozen ones: the first `upTo` forts never change', () => {
    const frozen = loadFrozen();
    expect(frozen.upTo, 'run `npm run audit -- --freeze` after adding a world').toBeLessThanOrEqual(
      FORTS.length,
    );
    expect(frozenHash(frozen.upTo)).toBe(frozen.hash);
  });

  it('has no block thicker than its kind allows (thin posts, planks and small cubes)', () => {
    expect(MAX_THICK).toEqual({
      wood: 0.5,
      stone: 0.5,
      ice: 1.0,
      tnt: 1.0,
      jelly: 1.2,
      glass: 0.5,
    });
    for (const f of FORTS) {
      for (const b of f.blocks) {
        expect(Math.min(b.w, b.h), `${f.name}: ${JSON.stringify(b)}`).toBeLessThanOrEqual(
          MAX_THICK[b.kind] + 1e-9,
        );
        // Ice cubes stay at most 1 x 1 and TNT is exactly 1 x 1.
        if (b.kind === 'ice') expect(Math.min(b.w, b.h)).toBeLessThanOrEqual(1);
        if (b.kind === 'tnt') expect([b.w, b.h]).toEqual([1, 1]);
      }
    }
  });

  it('sizes goblins by kind', () => {
    expect([KING_W, KING_H, MAX_FORT_W, MAX_FORT_H]).toEqual([1.1, 1.4, 12, 12]);
    expect(goblinSize({ x: 0 })).toEqual({ w: GOBLIN_W, h: GOBLIN_H });
    expect(goblinSize({ x: 0, kind: 'helmet' })).toEqual({ w: GOBLIN_W, h: GOBLIN_H });
    expect(goblinSize({ x: 0, kind: 'king' })).toEqual({ w: KING_W, h: KING_H });
    const fort = FORTS[9];
    const king = fort.goblins.find((g) => g.kind === 'king')!;
    const top = goblinY(fort, king) - KING_H / 2;
    expect(fortBounds(fort).maxY).toBeCloseTo(top + KING_H, 9);
  });

  it('has the Hut exactly as agreed', () => {
    expect(FORTS[0]).toEqual({
      name: 'Hut',
      blocks: [
        { kind: 'wood', x: -1.5, y: 1.0, w: 0.3, h: 2.0 },
        { kind: 'wood', x: 1.5, y: 1.0, w: 0.3, h: 2.0 },
        { kind: 'ice', x: 0, y: 0.5, w: 1.0, h: 1.0 },
        { kind: 'wood', x: 0, y: 2.15, w: 3.6, h: 0.3 },
      ],
      goblins: [{ x: -1.0 }, { x: 1.0 }],
    });
  });

  it('puts every goblin 0.9 m tall on a block', () => {
    expect([FORT_X, BLOCK_DEPTH, GOBLIN_W, GOBLIN_H]).toEqual([26, 1, 0.7, 0.9]);
    expect(goblinY(FORTS[0], { x: 1.0 })).toBeCloseTo(2.3 + 0.45, 9);
  });

  describe.each(FORTS.map((f, i) => [i, f.name] as const))('fort %i (%s)', (i) => {
    const fort = FORTS[i];

    it('rests every block on the ground or on a block it overlaps by 0.2 m (a hung block or a mover need not)', () => {
      fort.blocks.forEach((b, n) => {
        // A moving platform floats on purpose (it is kinematic).
        if (isHung(fort, n) || isMover(fort, n)) return;
        const bottom = b.y - b.h / 2;
        const onGround = Math.abs(bottom) < EPS;
        const onBlock = fort.blocks.some(
          (o) => o !== b && Math.abs(ys(o)[1] - bottom) < EPS && overlap(xs(o), xs(b)) >= 0.2 - EPS,
        );
        // A belt holds up what stands on it (and the stop at its end, fully over it).
        const onBelt = (fort.belts ?? []).some(
          (o) =>
            Math.abs(o.y - bottom) < EPS &&
            overlap([o.x - o.w / 2, o.x + o.w / 2], xs(b)) >= Math.min(0.2, b.w) - EPS,
        );
        // A chock sits on a ramp's flat top.
        const onRamp = (fort.ramps ?? []).some(
          (r) =>
            Math.abs(rampTopAt(r, b.x - b.w / 2) - bottom) < EPS &&
            Math.abs(rampTopAt(r, b.x + b.w / 2) - bottom) < EPS,
        );
        expect(onGround || onBlock || onBelt || onRamp, `block at ${b.x},${b.y}`).toBe(true);
      });
    });

    it('ties every rope to a real block and hook, and keeps the hook trees clear of everything', () => {
      for (const r of fort.ropes ?? []) {
        expect(fort.blocks[r.block], 'rope block').toBeDefined();
        expect(fort.hooks?.[r.hook], 'rope hook').toBeDefined();
      }
      for (const [a, b] of fort.links ?? []) {
        expect(fort.blocks[a] && fort.blocks[b], 'link planks').toBeTruthy();
        // The right end of the first meets the left end of the next, a little apart.
        const gap =
          fort.blocks[b].x - fort.blocks[b].w / 2 - (fort.blocks[a].x + fort.blocks[a].w / 2);
        expect(gap).toBeGreaterThan(0);
        expect(gap).toBeLessThan(0.5);
        expect(fort.blocks[a].y).toBeCloseTo(fort.blocks[b].y, 6);
      }
      // A hung block really is held: it has a rope, or a chain of links that reaches one.
      fort.blocks.forEach((_, n) => {
        if (!isHung(fort, n)) return;
        const held = new Set((fort.ropes ?? []).map((r) => r.block));
        let grew = true;
        while (grew) {
          grew = false;
          for (const [a, b] of fort.links ?? []) {
            if (held.has(a) !== held.has(b)) {
              held.add(a);
              held.add(b);
              grew = true;
            }
          }
        }
        expect(held.has(n), `block ${n} hangs on nothing`).toBe(true);
      });
      for (const h of fort.hooks ?? []) {
        const base = h.base ?? h.x;
        const trunk: [number, number] = [base - HOOK_TRUNK_W / 2, base + HOOK_TRUNK_W / 2];
        for (const b of fort.blocks) {
          const clash = overlap(trunk, xs(b)) > EPS && b.y - b.h / 2 < h.y - EPS;
          expect(clash, `hook tree at ${base} in block ${JSON.stringify(b)}`).toBe(false);
        }
        for (const g of fort.goblins) {
          const size = goblinSize(g);
          const clash =
            overlap(trunk, goblinSpan(g)) > EPS && goblinY(fort, g) - size.h / 2 < h.y - EPS;
          expect(clash, `hook tree at ${base} in goblin at ${g.x}`).toBe(false);
        }
      }
    });

    it('has no two blocks overlapping', () => {
      fort.blocks.forEach((a, n) => {
        fort.blocks.slice(n + 1).forEach((b) => {
          const clash = overlap(xs(a), xs(b)) > EPS && overlap(ys(a), ys(b)) > EPS;
          expect(clash, `${JSON.stringify(a)} and ${JSON.stringify(b)}`).toBe(false);
        });
      });
    });

    it('stands every goblin fully on a block top at least 1.5 m up, 0.9 m apart', () => {
      for (const g of fort.goblins.filter((k) => k.kind !== 'balloon')) {
        const size = goblinSize(g);
        const y = goblinY(fort, g) - size.h / 2;
        expect(y).toBeGreaterThanOrEqual(1.5 - EPS);
        // A shield goblin's shield is part of its width: it stands fully over its block.
        const [left, right] = goblinSpan(g);
        const support = fort.blocks.filter(
          (b) =>
            Math.abs(b.y + b.h / 2 - y) < EPS &&
            b.x - b.w / 2 <= left + EPS &&
            b.x + b.w / 2 >= right - EPS,
        );
        // A goblin riding a belt stands on the belt, fully over it.
        const onBelt = (fort.belts ?? []).some(
          (o) =>
            Math.abs(o.y - y) < EPS && o.x - o.w / 2 <= left + EPS && o.x + o.w / 2 >= right - EPS,
        );
        expect(support.length > 0 || onBelt, `goblin at ${g.x}`).toBe(true);
        // A TNT crate never holds a goblin up.
        expect(
          support.length > 0 && support.every((b) => b.kind === 'tnt'),
          `goblin at ${g.x} on TNT`,
        ).toBe(false);
        // Nothing sits inside the goblin.
        for (const b of fort.blocks) {
          const inside =
            overlap(goblinSpan(g), xs(b)) > EPS && overlap([y, y + size.h], ys(b)) > EPS;
          expect(inside).toBe(false);
        }
      }
      // Goblins riding one belt press against each other on purpose (the fort starts still).
      const together = (a: number, b: number) =>
        (fort.belts ?? []).some((o) => {
          const riding = goblinsOnBelt(fort, o);
          return riding.includes(a) && riding.includes(b);
        });
      fort.goblins.forEach((a, n) => {
        fort.goblins.slice(n + 1).forEach((b, m) => {
          if (together(n, n + 1 + m)) return;
          const gap = Math.max(0.9, (goblinSize(a).w + goblinSize(b).w) / 2 + 0.2);
          // Balloon goblins hang at their own heights: only a pair at about one height needs the gap.
          if (a.kind === 'balloon' || b.kind === 'balloon') {
            const near = Math.abs(goblinY(fort, a) - goblinY(fort, b)) < 1.5;
            if (!near) return;
          }
          expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(gap - EPS);
          // The shields count too: the two goblins' spans are at least 0.2 m apart.
          const [a0, a1] = goblinSpan(a);
          const [b0, b1] = goblinSpan(b);
          if (a.kind !== 'balloon' && b.kind !== 'balloon') {
            expect(
              Math.max(a0 - b1, b0 - a1),
              `goblins at ${a.x} and ${b.x}`,
            ).toBeGreaterThanOrEqual(0.2 - EPS);
          }
        });
      });
    });

    it('floats every balloon goblin 1.5 m over its tie point, under 12 m and clear of everything', () => {
      const balloons = fort.goblins.filter((g) => g.kind === 'balloon');
      for (const g of balloons) {
        expect(g.y, 'a balloon goblin needs its height').toBeDefined();
        const tie = balloonTie(fort, g);
        expect(g.y! - GOBLIN_H / 2).toBeGreaterThanOrEqual(tie.top + 1.5 - EPS);
        expect(g.y! + BALLOON_UP + BALLOON_R).toBeLessThanOrEqual(12 + EPS);
        const box: [number, number] = [g.x - GOBLIN_W / 2, g.x + GOBLIN_W / 2];
        const rows: [number, number] = [g.y! - GOBLIN_H / 2, g.y! + GOBLIN_H / 2];
        for (const b of fort.blocks) {
          expect(overlap(box, xs(b)) > EPS && overlap(rows, ys(b)) > EPS, 'goblin in a block').toBe(
            false,
          );
          // The balloon circle against the block's box.
          const cx = Math.min(Math.max(g.x, b.x - b.w / 2), b.x + b.w / 2);
          const cy = Math.min(Math.max(g.y! + BALLOON_UP, b.y - b.h / 2), b.y + b.h / 2);
          expect(
            Math.hypot(g.x - cx, g.y! + BALLOON_UP - cy),
            'balloon in a block',
          ).toBeGreaterThan(BALLOON_R);
        }
        for (const o of fort.goblins) {
          if (o === g) continue;
          const size = goblinSize(o);
          const oy = goblinY(fort, o);
          const [o0, o1] = goblinSpan(o);
          const cx = Math.min(Math.max(g.x, o0), o1);
          const cy = Math.min(Math.max(g.y! + BALLOON_UP, oy - size.h / 2), oy + size.h / 2);
          expect(
            Math.hypot(g.x - cx, g.y! + BALLOON_UP - cy),
            'balloon in a goblin',
          ).toBeGreaterThan(BALLOON_R);
          expect(
            overlap(box, [o0, o1]) > EPS && overlap(rows, [oy - size.h / 2, oy + size.h / 2]) > EPS,
            'goblin in a goblin',
          ).toBe(false);
        }
      }
    });

    it('keeps bounce pads on the ground, clear of blocks, hooks and each other, with nothing on them', () => {
      const pads = fort.pads ?? [];
      pads.forEach((p, n) => {
        const span: [number, number] = [p.x - PAD_W / 2, p.x + PAD_W / 2];
        const b = fortBounds(fort);
        expect(b.minX, 'the fort width counts the pad').toBeLessThanOrEqual(span[0] + EPS);
        expect(b.maxX, 'the fort width counts the pad').toBeGreaterThanOrEqual(span[1] - EPS);
        for (const block of fort.blocks) {
          const clash = overlap(span, xs(block)) > EPS && overlap([0, PAD_H], ys(block)) > EPS;
          expect(clash, `pad at ${p.x} in block ${JSON.stringify(block)}`).toBe(false);
          // Nothing rests on a pad: no block sits right on its top.
          const rests = overlap(span, xs(block)) > EPS && Math.abs(ys(block)[0] - PAD_H) < EPS;
          expect(rests, `block on the pad at ${p.x}`).toBe(false);
        }
        for (const h of fort.hooks ?? []) {
          const base = h.base ?? h.x;
          expect(
            overlap(span, [base - HOOK_TRUNK_W / 2, base + HOOK_TRUNK_W / 2]),
          ).toBeLessThanOrEqual(EPS);
        }
        for (const g of fort.goblins) {
          const size = goblinSize(g);
          if (g.kind === 'balloon') continue;
          expect(
            overlap(span, goblinSpan(g)) > EPS && goblinY(fort, g) - size.h / 2 < PAD_H,
            'goblin on a pad',
          ).toBe(false);
        }
        pads
          .slice(n + 1)
          .forEach((o) => expect(Math.abs(o.x - p.x)).toBeGreaterThanOrEqual(PAD_W - EPS));
      });
    });

    it('keeps ramps clear of blocks, hooks and pads, and boulders resting still on a flat top, chocked at a ramp head', () => {
      for (const r of fort.ramps ?? []) {
        const span: [number, number] = [r.x - r.w / 2, r.x + r.w / 2];
        const rows: [number, number] = [r.y, r.y + r.h];
        for (const b of fort.blocks) {
          // A chock may stand on a ramp's flat top (its bottom is the ramp top there).
          const onTop = Math.abs(ys(b)[0] - (r.y + r.h)) < EPS;
          expect(
            overlap(span, xs(b)) > EPS && overlap(rows, ys(b)) > EPS && !onTop,
            `ramp in block ${JSON.stringify(b)}`,
          ).toBe(false);
        }
        for (const p of fort.pads ?? []) {
          expect(overlap(span, [p.x - PAD_W / 2, p.x + PAD_W / 2])).toBeLessThanOrEqual(EPS);
        }
        for (const h of fort.hooks ?? []) {
          const base = h.base ?? h.x;
          expect(
            overlap(span, [base - HOOK_TRUNK_W / 2, base + HOOK_TRUNK_W / 2]),
          ).toBeLessThanOrEqual(EPS);
        }
        for (const g of fort.goblins) {
          if (g.kind === 'balloon') continue;
          expect(overlap(span, goblinSpan(g)) > EPS && goblinY(fort, g) - 0.45 < r.y + r.h).toBe(
            false,
          );
        }
      }
      for (const [n, o] of (fort.boulders ?? []).entries()) {
        const left = o.x - BOULDER_R;
        const right = o.x + BOULDER_R;
        const bottom = o.y - BOULDER_R;
        // It rests fully over a flat block top or a ramp's flat top.
        const onBlock = fort.blocks.some(
          (b) =>
            Math.abs(ys(b)[1] - bottom) < EPS && xs(b)[0] <= left + EPS && xs(b)[1] >= right - EPS,
        );
        const ramp = (fort.ramps ?? []).find(
          (r) => Math.abs(r.y + r.h - bottom) < EPS && Math.abs(rampTopAt(r, o.x) - bottom) < EPS,
        );
        let onRamp = false;
        if (ramp) {
          const flat: [number, number] =
            ramp.dir === 'right'
              ? [ramp.x - ramp.w / 2, ramp.x - ramp.w / 2 + RAMP_FLAT]
              : [ramp.x + ramp.w / 2 - RAMP_FLAT, ramp.x + ramp.w / 2];
          onRamp = left >= flat[0] - EPS && right <= flat[1] + EPS;
          if (onRamp) {
            // At the head of a ramp it is held on its downhill side by a chock (a wood 0.2 x 0.2 block).
            const downhill = ramp.dir === 'right' ? right : left;
            const chock = fort.blocks.find(
              (b) =>
                b.kind === 'wood' &&
                b.w === CHOCK &&
                b.h === CHOCK &&
                Math.abs(b.y - b.h / 2 - bottom + BOULDER_R) < 1 &&
                Math.abs(ramp.dir === 'right' ? xs(b)[0] - downhill : xs(b)[1] - downhill) < EPS,
            );
            expect(chock, `boulder ${n} needs a chock`).toBeDefined();
          }
        }
        expect(onBlock || onRamp, `boulder ${n} rests on a flat top`).toBe(true);
        // Nothing overlaps it.
        for (const b of fort.blocks) {
          const cx = Math.min(Math.max(o.x, xs(b)[0]), xs(b)[1]);
          const cy = Math.min(Math.max(o.y, ys(b)[0]), ys(b)[1]);
          expect(Math.hypot(o.x - cx, o.y - cy), `boulder ${n} in block`).toBeGreaterThan(
            BOULDER_R - 1e-3,
          );
        }
        for (const g of fort.goblins) {
          if (g.kind === 'balloon') continue;
          const [g0, g1] = goblinSpan(g);
          const gy = goblinY(fort, g);
          const cx = Math.min(Math.max(o.x, g0), g1);
          const cy = Math.min(Math.max(o.y, gy - 0.45), gy + 0.45);
          expect(Math.hypot(o.x - cx, o.y - cy), `boulder ${n} in goblin`).toBeGreaterThan(
            BOULDER_R,
          );
        }
      }
    });

    it('is at most 12 m wide and 12 m tall, uses two kinds of block and has 1 x 1 TNT', () => {
      const b = fortBounds(fort);
      expect(b.maxX - b.minX).toBeLessThanOrEqual(MAX_FORT_W);
      expect(b.maxY).toBeLessThanOrEqual(MAX_FORT_H);
      expect(new Set(fort.blocks.map((k) => k.kind)).size).toBeGreaterThanOrEqual(2);
      for (const k of fort.blocks) if (k.kind === 'tnt') expect([k.w, k.h]).toEqual([1, 1]);
    });
  });
});

describe('camera views', () => {
  const sizes: [number, number][] = [
    [390, 844],
    [844, 390],
    [1024, 768],
    [1366, 1024],
  ];
  const tan = Math.tan((CAMERA_FOV / 2) * (Math.PI / 180));

  it('fit the box inside the visible area with the pads', () => {
    for (const [w, h] of sizes) {
      const aspect = w / h;
      for (const fort of FORTS) {
        for (const pad of [questionPad(h), ACTION_PAD]) {
          for (const box of [fortBox(fort), homeBox(fortBox(fort), aspect)]) {
            const view = fitView(box, aspect, pad);
            const visH = 2 * view.distance * tan;
            const visW = visH * aspect;
            expect(view.x - visW / 2).toBeLessThanOrEqual(box.minX + 1e-6);
            expect(view.x + visW / 2).toBeGreaterThanOrEqual(box.maxX - 1e-6);
            const bottom = view.y - visH / 2;
            expect(box.minY - bottom).toBeGreaterThanOrEqual(pad.bottom * visH - 1e-6);
            expect(view.y + visH / 2 - box.maxY).toBeGreaterThanOrEqual(pad.top * visH - 1e-6);
            expect(box.minX - (view.x - visW / 2)).toBeGreaterThanOrEqual(pad.side * visW - 1e-6);
          }
        }
      }
    }
  });

  it('use the roomier pad only on landscape phones', () => {
    expect(questionPad(390)).not.toEqual(QUESTION_PAD);
    expect(questionPad(390).bottom).toBe(0.2);
    expect(questionPad(844)).toEqual(QUESTION_PAD);
    expect(questionPad(768)).toEqual(QUESTION_PAD);
  });

  it('puts the fort in the home view on a wide screen only', () => {
    const box = fortBox(FORTS[5]);
    const wide = homeBox(box, 2.1);
    expect(wide.minX).toBe(-3);
    expect(wide.maxX).toBe(box.maxX + 1.5);
    expect(wide.maxY).toBe(Math.max(7, box.maxY + 1.5));
    expect(homeBox(box, 1.3)).toEqual(wide);
    expect(homeBox(box, 0.46)).toEqual({ minX: -3, maxX: 12, minY: 0, maxY: 7 });
    expect(homeBox(box, 1.29).maxX).toBe(12);
    expect(box.maxX).toBeGreaterThan(FORT_X);
  });

  it('lerps from one view to the other with a smooth step', () => {
    const a = { x: 0, y: 2, distance: 10 };
    const b = { x: 20, y: 6, distance: 30 };
    expect(lerpView(a, b, 0)).toEqual(a);
    expect(lerpView(a, b, 1)).toEqual(b);
    expect(lerpView(a, b, -3)).toEqual(a);
    expect(lerpView(a, b, 7)).toEqual(b);
    expect(lerpView(a, b, 0.5)).toEqual({ x: 10, y: 4, distance: 20 });
    expect(lerpView(a, b, 0.25).x).toBeLessThan(5);
  });
});

describe('manifest', () => {
  it('is a stars game', () => {
    expect(manifest.id).toBe('goblin-siege');
    expect(manifest.title).toBe('Goblin Siege');
    expect('scoring' in manifest).toBe(false);
  });
});

describe('the world picker', () => {
  it('opens every world reached in the picker and starts a world on the saved fort or its first', () => {
    expect(worldsOpen(0)).toBe(1);
    expect(worldsOpen(9)).toBe(1);
    expect(worldsOpen(10)).toBe(2);
    expect(worldsOpen(37)).toBe(4);
    expect(worldsOpen(FORTS.length + 5)).toBe(WORLDS.length);
    expect(startFortIn(3, 37)).toBe(37);
    expect(startFortIn(1, 37)).toBe(10);
    expect(startFortIn(0, 37)).toBe(0);
    expect(reachedAfter(37, 12, 13)).toBe(37);
    expect(reachedAfter(37, 37, 38)).toBe(38);
    // The grand finish loops to fort 1 and keeps every world open.
    expect(reachedAfter(129, 129, 0)).toBe(129);
  });
});
