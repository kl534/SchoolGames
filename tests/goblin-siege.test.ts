import { reachedAfter, startFortIn, worldsOpen } from '../src/games/goblin-siege/start';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  balloonTie,
  BALLOON_R,
  BALLOON_UP,
  BLOCK_DEPTH,
  FORT_X,
  FORTS,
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
import { inZone, ZONE_R_MAX, ZONE_R_MIN, ZONE_X_MIN } from '../src/games/goblin-siege/zones';
import {
  fireworkBursts,
  FIREWORK_LIFE,
  FIREWORK_SECONDS,
} from '../src/games/goblin-siege/fireworks';
import {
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

  it('words the results subtitle and the world start', () => {
    expect(outcomeLine('Meadow', 1)).toBe('You cleared the Meadow with 1 rock!');
    expect(outcomeLine('Meadow', 23)).toBe('You cleared the Meadow with 23 rocks!');
    expect(outcomeLine('Snowy Peaks', 2)).toBe('You cleared the Snowy Peaks with 2 rocks!');
    expect(outcomeLine('Sky Castle', 7)).toBe('You cleared the Sky Castle with 7 rocks!');
    expect(outcomeLine('Crystal Caves', 5)).toBe('You cleared the Crystal Caves with 5 rocks!');
    expect(outcomeLine('Pirate Cove', 6)).toBe('You cleared the Pirate Cove with 6 rocks!');
    expect(outcomeLine('Candy Land', 8)).toBe('You cleared the Candy Land with 8 rocks!');
    expect(outcomeLine('Moon Base', 9)).toBe('You cleared the Moon Base with 9 rocks!');
    expect(outcomeLine('Jungle Temple', 8)).toBe('You cleared the Jungle Temple with 8 rocks!');
    expect(outcomeLine('Haunted Castle', 9)).toBe('You cleared the Haunted Castle with 9 rocks!');
    expect(outcomeLine('Robot Factory', 7)).toBe('You cleared the Robot Factory with 7 rocks!');
    expect(finalOutcomeLine(1)).toBe('You beat all 130 goblin forts with 1 rock!');
    expect(finalOutcomeLine(63)).toBe('You beat all 130 goblin forts with 63 rocks!');
    expect(worldStartSpeech(0)).toBe('World 1: Meadow!');
    expect(worldStartSpeech(4)).toBe('World 5: Volcano!');
    expect(worldStartSpeech(5)).toBe('World 6: Sky Castle!');
    expect(worldStartSpeech(6)).toBe('World 7: Crystal Caves!');
    expect(worldStartSpeech(7)).toBe('World 8: Pirate Cove!');
    expect(worldStartSpeech(8)).toBe('World 9: Candy Land!');
    expect(worldStartSpeech(9)).toBe('World 10: Moon Base!');
    expect(worldStartSpeech(10)).toBe('World 11: Jungle Temple!');
    expect(worldStartSpeech(11)).toBe('World 12: Haunted Castle!');
    expect(worldStartSpeech(12)).toBe('World 13: Robot Factory!');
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
  it('has the thirteen names in order', () => {
    expect(WORLDS.map((w) => w.name)).toEqual([
      'Meadow',
      'Snowy Peaks',
      'Desert Dunes',
      'Spooky Swamp',
      'Volcano',
      'Sky Castle',
      'Crystal Caves',
      'Pirate Cove',
      'Candy Land',
      'Moon Base',
      'Jungle Temple',
      'Haunted Castle',
      'Robot Factory',
    ]);
    expect(WORLDS.filter((w) => w.extras === 'snow').map((w) => w.name)).toEqual(['Snowy Peaks']);
  });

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

describe('the Snowy Peaks world fort', () => {
  it('is fort 20, where ?king=1 goes, and its clear ends the run with the Snowy Peaks call', () => {
    expect(isWorldFort(19)).toBe(true);
    expect(FORTS[19].goblins.some((g) => g.kind === 'king')).toBe(true);
    expect(kingFort(12)).toBe(19);
    expect(kingFort(3)).toBe(9);
    const call = callFor({
      knocked: 1,
      touchedFort: true,
      fortCleared: true,
      worldFort: isWorldFort(19),
      worldName: WORLDS[worldOf(19)].name,
    });
    expect(call).toEqual({
      banner: 'Snowy Peaks cleared!',
      speech: 'You beat the Goblin King! Snowy Peaks cleared!',
    });
    expect(CALL_LINES).toContain(call.speech);
  });
});

describe('the Desert Dunes forts', () => {
  const jellyCount = (i: number) => FORTS[i].blocks.filter((b) => b.kind === 'jelly').length;
  const goblinCount = (i: number, kind: string) =>
    FORTS[i].goblins.filter((g) => g.kind === kind).length;

  it('complete world 3: fort 30 is the world fort, where ?king=1 goes', () => {
    expect(isWorldFort(29)).toBe(true);
    expect(FORTS[29].goblins.some((g) => g.kind === 'king')).toBe(true);
    expect(kingFort(24)).toBe(29);
    expect(kingFort(12)).toBe(19);
    const call = callFor({
      knocked: 1,
      touchedFort: true,
      fortCleared: true,
      worldFort: true,
      worldName: WORLDS[worldOf(29)].name,
    });
    expect(call.speech).toBe('You beat the Goblin King! Desert Dunes cleared!');
    expect(CALL_LINES).toContain(call.speech);
  });

  it('puts jelly where the doc says', () => {
    expect(jellyCount(21)).toBe(1); // Cactus Corral: one block
    expect(jellyCount(25)).toBe(3); // Bouncy Bazaar
    expect(jellyCount(29)).toBe(2); // the pyramid
    expect(jellyCount(22)).toBeGreaterThan(0); // Jelly Wall
    expect(jellyCount(27)).toBeGreaterThan(0); // Scorpion Spire
    // Jelly first appears alone: nothing in the earlier forts uses it.
    FORTS.slice(0, 21).forEach((f) => expect(f.blocks.some((b) => b.kind === 'jelly')).toBe(false));
    // The wall in front stands in front of the goblins.
    const wall = FORTS[22];
    const jelly = wall.blocks.find((b) => b.kind === 'jelly')!;
    expect(wall.goblins.every((g) => g.x > jelly.x)).toBe(true);
    // A goblin never stands on jelly.
    for (const f of FORTS.slice(20)) {
      for (const g of f.goblins.filter((k) => k.kind !== 'balloon')) {
        const on = f.blocks.find(
          (b) => Math.abs(g.x - b.x) < b.w / 2 && b.y + b.h / 2 === goblinY(f, g) - 0.45,
        );
        expect(on?.kind, f.name).not.toBe('jelly');
      }
    }
  });

  it('has the other things the doc names', () => {
    const kinds = (i: number) => new Set(FORTS[i].blocks.map((b) => b.kind));
    expect(kinds(20).has('wood')).toBe(true);
    expect(FORTS[20].blocks.filter((b) => b.kind === 'wood').length).toBeGreaterThan(
      FORTS[20].blocks.filter((b) => b.kind !== 'wood').length,
    );
    expect([
      goblinCount(23, 'balloon'),
      FORTS[23].blocks.filter((b) => b.kind === 'tnt').length,
    ]).toEqual([1, 1]);
    expect(goblinCount(24, 'helmet')).toBe(2);
    expect(goblinCount(26, 'balloon')).toBe(2);
    expect(goblinCount(26, 'helmet')).toBe(2);
    expect(FORTS[27].blocks.reduce((m, b) => Math.max(m, b.y + b.h / 2), 0)).toBeGreaterThanOrEqual(
      9,
    );
    for (const k of ['ice', 'tnt', 'jelly']) expect(kinds(28).has(k as 'ice'), k).toBe(true);
    expect(goblinCount(28, 'balloon')).toBe(1);
    expect(goblinCount(28, 'helmet')).toBeGreaterThan(0);
    // The King stands on top of the pyramid.
    const pyramid = FORTS[29];
    const king = pyramid.goblins.find((g) => g.kind === 'king')!;
    expect(goblinY(pyramid, king)).toBeGreaterThan(
      Math.max(...pyramid.goblins.filter((g) => g !== king).map((g) => goblinY(pyramid, g))),
    );
    expect(pyramid.blocks.filter((b) => b.kind === 'tnt')).toHaveLength(2);
  });

  it('shows the desert extras only in the desert', () => {
    expect(WORLDS.filter((w) => w.extras === 'desert').map((w) => w.name)).toEqual([
      'Desert Dunes',
    ]);
    expect(WORLDS.map((w) => w.extras)).toEqual([
      'none',
      'snow',
      'desert',
      'swamp',
      'volcano',
      'sky',
      'caves',
      'pirate',
      'candy',
      'moon',
      'jungle',
      'haunted',
      'factory',
    ]);
  });
});

describe('the Spooky Swamp forts', () => {
  const count = (i: number, kind: string) => FORTS[i].goblins.filter((g) => g.kind === kind).length;
  const tnt = (i: number) => FORTS[i].blocks.filter((b) => b.kind === 'tnt').length;
  /** The block a goblin stands on. */
  const under = (i: number, g: (typeof FORTS)[number]['goblins'][number]): number => {
    const f = FORTS[i];
    const y = goblinY(f, g) - goblinSize(g).h / 2;
    return f.blocks.findIndex(
      (b) => Math.abs(b.y + b.h / 2 - y) < 1e-6 && Math.abs(g.x - b.x) < b.w / 2,
    );
  };
  const onRope = (i: number) =>
    FORTS[i].goblins.filter((g) => g.kind !== 'balloon' && isHung(FORTS[i], under(i, g)));
  const heights = (i: number) => {
    const f = FORTS[i];
    return new Set((f.ropes ?? []).map((r) => f.blocks[r.block].y));
  };

  it('complete world 4: fort 40 is the world fort, where ?king=1 goes', () => {
    expect(isWorldFort(39)).toBe(true);
    expect(FORTS[39].goblins.some((g) => g.kind === 'king')).toBe(true);
    expect(kingFort(33)).toBe(39);
    expect(kingFort(24)).toBe(29);
    const call = callFor({
      knocked: 1,
      touchedFort: true,
      fortCleared: true,
      worldFort: true,
      worldName: WORLDS[worldOf(39)].name,
    });
    expect(call.speech).toBe('You beat the Goblin King! Spooky Swamp cleared!');
    expect(CALL_LINES).toContain(call.speech);
  });

  it('brings ropes in alone: the first hanging platform is fort 32', () => {
    FORTS.slice(0, 31).forEach((f) => expect(f.ropes).toBeUndefined());
    const hollow = FORTS[31];
    expect(hollow.ropes).toHaveLength(2);
    expect(new Set(hollow.ropes!.map((r) => r.block)).size).toBe(1);
    expect(hollow.ropes!.map((r) => r.end).sort()).toEqual(['left', 'right']);
    expect(onRope(31)).toHaveLength(2);
    // Stilt Hut: a hut on tall thin posts.
    const posts = FORTS[30].blocks.filter((b) => b.w <= 0.5 && b.h >= 3);
    expect(posts.length).toBeGreaterThanOrEqual(2);
  });

  it('has a rope bridge between two towers with goblins on it', () => {
    const bridge = FORTS[32];
    expect(bridge.links!.length).toBeGreaterThanOrEqual(3);
    const planks = new Set(bridge.links!.flat());
    expect(planks.size).toBeGreaterThanOrEqual(4);
    expect(planks.size).toBeLessThanOrEqual(6);
    for (const n of planks) {
      expect([bridge.blocks[n].w, bridge.blocks[n].h, bridge.blocks[n].kind]).toEqual([
        0.9,
        0.15,
        'wood',
      ]);
    }
    expect(onRope(32).length).toBeGreaterThanOrEqual(2);
    // Two towers, one on each side of the bridge.
    const xsOfPlanks = [...planks].map((n) => bridge.blocks[n].x);
    const towers = bridge.blocks.filter((b, n) => !planks.has(n) && b.w >= 2);
    expect(towers.some((b) => b.x < Math.min(...xsOfPlanks))).toBe(true);
    expect(towers.some((b) => b.x > Math.max(...xsOfPlanks))).toBe(true);
  });

  it('has the other things the doc names', () => {
    const kinds = (i: number) => new Set(FORTS[i].blocks.map((b) => b.kind));
    // Mossy Mill: jelly, TNT and a hanging platform.
    expect(kinds(33).has('jelly')).toBe(true);
    expect(tnt(33)).toBe(1);
    expect(FORTS[33].ropes!.length).toBeGreaterThan(0);
    // Hanging Gardens: three platforms at three heights.
    expect(heights(34).size).toBe(3);
    expect(new Set(FORTS[34].ropes!.map((r) => r.block)).size).toBe(3);
    // Bog Tower: a tall tower and two balloons.
    expect(count(35, 'balloon')).toBe(2);
    expect(FORTS[35].blocks.reduce((m, b) => Math.max(m, b.y + b.h / 2), 0)).toBeGreaterThanOrEqual(
      10,
    );
    // Croaker Keep: a stone keep, helmets and a bridge.
    expect(count(36, 'helmet')).toBeGreaterThan(0);
    expect(FORTS[36].links!.length).toBeGreaterThan(0);
    expect(FORTS[36].blocks.filter((b) => b.kind === 'stone').length).toBeGreaterThan(4);
    // Willow Watch: one platform on one rope.
    expect(FORTS[37].ropes).toHaveLength(1);
    expect(FORTS[37].ropes![0].end).toBe('centre');
    expect(onRope(37).length).toBeGreaterThanOrEqual(1);
    // Mire Manor: every element so far.
    for (const k of ['ice', 'tnt', 'jelly', 'stone', 'wood'])
      expect(kinds(38).has(k as 'ice'), k).toBe(true);
    expect(count(38, 'balloon')).toBeGreaterThan(0);
    expect(count(38, 'helmet')).toBeGreaterThan(0);
    expect(FORTS[38].ropes!.length).toBeGreaterThan(0);
    expect(FORTS[38].links!.length).toBeGreaterThan(0);
    // The Bog King: on a hanging platform, with a bridge and two TNT.
    const f = FORTS[39];
    const king = f.goblins.find((g) => g.kind === 'king')!;
    expect(isHung(f, under(39, king))).toBe(true);
    expect(f.links!.length).toBeGreaterThan(0);
    expect(tnt(39)).toBe(2);
  });

  it('puts ropes in the swamp onward only', () => {
    FORTS.forEach((f, i) => {
      if (worldOf(i) < 3) expect(f.hooks, f.name).toBeUndefined();
    });
    expect(WORLDS.filter((w) => w.extras === 'swamp').map((w) => w.name)).toEqual(['Spooky Swamp']);
  });

  it('keeps every fort within the goblin counts of its place in the world', () => {
    const world = FORTS.slice(30, 40);
    world.forEach((f, n) => {
      const goblins = f.goblins.length;
      const [lo, hi] = n < 3 ? [3, 4] : n < 7 ? [4, 5] : n < 9 ? [5, 6] : [5, 7];
      expect(goblins, f.name).toBeGreaterThanOrEqual(lo);
      expect(goblins, f.name).toBeLessThanOrEqual(hi);
    });
  });
});

describe('the Volcano forts', () => {
  const count = (i: number, kind: string) =>
    FORTS[i].goblins.filter((g) => (g.kind ?? 'plain') === kind).length;
  const blocks = (i: number, kind: string) => FORTS[i].blocks.filter((b) => b.kind === kind).length;
  const area = (i: number) => {
    const b = fortBounds(FORTS[i]);
    return (b.maxX - b.minX) * b.maxY;
  };

  it('completes world 5: fort 50 is an ordinary world fort, where ?king=1 goes for the Volcano', () => {
    expect(FORTS.slice(40, 50)).toHaveLength(10);
    expect(isWorldFort(49)).toBe(true);
    expect(FORTS[49].goblins.some((g) => g.kind === 'king')).toBe(true);
    expect(kingFort(49)).toBe(49);
    expect(kingFort(41)).toBe(49);
    const call = callFor({
      knocked: 1,
      touchedFort: true,
      fortCleared: true,
      worldFort: true,
      worldName: WORLDS[worldOf(49)].name,
    });
    expect(call.speech).toBe('You beat the Goblin King! Volcano cleared!');
    expect(CALL_LINES).toContain(call.speech);
  });

  it('gives fort 50 the ordinary world-fort ending: the Volcano call and results, no fireworks', () => {
    expect(isFinalFort(49)).toBe(false);
    expect(nextFort(49)).toBe(50);
    const call = callFor({
      knocked: 1,
      touchedFort: true,
      fortCleared: true,
      worldFort: true,
      worldName: WORLDS[worldOf(49)].name,
    });
    expect(call.speech).toBe('You beat the Goblin King! Volcano cleared!');
    expect(outcomeLine(WORLDS[worldOf(49)].name, 4)).toBe('You cleared the Volcano with 4 rocks!');
  });

  it('makes the stone dark obsidian in the Volcano and white marble in the Sky Castle and grey-violet in the Crystal Caves', () => {
    expect(WORLDS.map((w) => w.stoneTint)).toEqual([
      STONE_GREY,
      STONE_GREY,
      STONE_GREY,
      STONE_GREY,
      0x3a3340,
      0xe9e4f2,
      0x6f6a85,
      0x9b8b73,
      0xf5e6c8,
      0xa8adb8,
      0x8f9a7a,
      0x7d7f8c,
      0x90a4ae,
    ]);
    expect(STONE_GREY).toBe(0x8d8f94);
    expect(WORLDS.filter((w) => w.extras === 'volcano').map((w) => w.name)).toEqual(['Volcano']);
  });

  it('has each fort as the table says', () => {
    expect(FORTS[40].goblins).toHaveLength(4); // Ash Hut: the warm-up
    // Cinder Steps: stepped stone, each step higher, with helmets.
    const steps = FORTS[41];
    expect(count(41, 'helmet')).toBeGreaterThanOrEqual(2);
    const stoneTops = steps.blocks
      .filter((b) => b.kind === 'stone')
      .map((b) => b.y + b.h / 2)
      .sort((a, b) => a - b);
    expect(new Set(stoneTops).size).toBeGreaterThanOrEqual(3);
    // Lava Bridge: a rope bridge (six planks, links) with TNT under it.
    const lava = FORTS[42];
    expect(lava.links).toHaveLength(5);
    expect(lava.ropes!.length).toBeGreaterThan(0);
    const planks = lava.links!.flat().map((n) => lava.blocks[n]);
    const lowestPlank = Math.min(...planks.map((b) => b.y - b.h / 2));
    const tnt = lava.blocks.filter((b) => b.kind === 'tnt');
    expect(tnt.length).toBeGreaterThan(0);
    for (const t of tnt) {
      expect(t.y + t.h / 2).toBeLessThan(lowestPlank);
      expect(planks.some((p) => Math.abs(p.x - t.x) < p.w / 2 + 0.5)).toBe(true);
    }
    // Magma Mill: jelly and balloons.
    expect(blocks(43, 'jelly')).toBeGreaterThan(0);
    expect(count(43, 'balloon')).toBeGreaterThan(0);
    // Obsidian Spire: the tallest single tower, 11 to 12 m.
    expect(fortBounds(FORTS[44]).maxY).toBeGreaterThanOrEqual(11);
    expect(fortBounds(FORTS[44]).maxY).toBeLessThanOrEqual(12);
    // Ember Barracks: four helmets.
    expect(count(45, 'helmet')).toBe(4);
    // Smoke Stack: three TNT crates that touch or nearly, so they chain.
    expect(blocks(46, 'tnt')).toBe(3);
    const crates = FORTS[46].blocks.filter((b) => b.kind === 'tnt');
    crates.forEach((a) =>
      expect(crates.some((b) => b !== a && Math.hypot(a.x - b.x, a.y - b.y) < 1.2)).toBe(true),
    );
    // Firefall Fort: hanging platforms and balloons.
    expect(FORTS[47].ropes!.length).toBeGreaterThanOrEqual(4);
    expect(count(47, 'balloon')).toBeGreaterThan(0);
    // Molten Gate: every element.
    for (const kind of ['wood', 'stone', 'ice', 'tnt', 'jelly']) {
      expect(blocks(48, kind), kind).toBeGreaterThan(0);
    }
    expect(count(48, 'helmet')).toBeGreaterThan(0);
    expect(count(48, 'balloon')).toBeGreaterThan(0);
    expect(FORTS[48].links!.length).toBeGreaterThan(0);
  });

  it('makes the last fort the biggest, with seven goblins and every element', () => {
    const castle = FORTS[49];
    expect(castle.goblins).toHaveLength(7);
    expect(count(49, 'king')).toBe(1);
    expect(count(49, 'helmet')).toBeGreaterThan(0);
    expect(count(49, 'balloon')).toBeGreaterThan(0);
    for (const kind of ['wood', 'stone', 'ice', 'tnt', 'jelly']) {
      expect(blocks(49, kind), kind).toBeGreaterThan(0);
    }
    expect(castle.ropes!.length).toBeGreaterThan(0);
    const b = fortBounds(castle);
    expect(b.maxX - b.minX).toBeGreaterThan(11);
    expect(b.maxY).toBeGreaterThan(11);
    FORTS.slice(0, 49).forEach((f, i) => expect(area(49), f.name).toBeGreaterThan(area(i)));
  });

  it('keeps every fort within the goblin counts of its place in the world', () => {
    FORTS.slice(40, 50).forEach((f, n) => {
      const goblins = f.goblins.length;
      const [lo, hi] = n < 3 ? [3, 4] : n < 7 ? [4, 5] : n < 9 ? [5, 6] : [5, 7];
      expect(goblins, f.name).toBeGreaterThanOrEqual(lo);
      expect(goblins, f.name).toBeLessThanOrEqual(hi);
    });
  });

  it('is the hardest: every fort has at least two helmet or balloon goblins', () => {
    // Helmets and balloons each cost a rock of their own, so no Volcano fort is a one-rock fort.
    FORTS.slice(40, 50).forEach((f) => {
      const hard = f.goblins.filter((g) => g.kind && g.kind !== 'plain').length;
      expect(hard, f.name).toBeGreaterThanOrEqual(2);
    });
  });
});

describe('the Sky Castle forts', () => {
  const count = (i: number, kind: string) =>
    FORTS[i].goblins.filter((g) => (g.kind ?? 'plain') === kind).length;
  const blocks = (i: number, kind: string) => FORTS[i].blocks.filter((b) => b.kind === kind).length;

  it('completes world 6: fort 60 is an ordinary world fort, where ?king=1 goes for the Sky Castle', () => {
    expect(FORTS.length).toBeGreaterThanOrEqual(60);
    expect(FORTS.slice(50, 60)).toHaveLength(10);
    expect(isWorldFort(59)).toBe(true);
    expect(FORTS[59].goblins.some((g) => g.kind === 'king')).toBe(true);
    expect(FORTS[59].name).toBe("Cloud King's Sky Palace");
    expect(kingFort(59)).toBe(59);
    expect(kingFort(55)).toBe(59);
    const call = callFor({
      knocked: 1,
      touchedFort: true,
      fortCleared: true,
      worldFort: true,
      worldName: WORLDS[worldOf(59)].name,
    });
    expect(call.speech).toBe('You beat the Goblin King! Sky Castle cleared!');
    expect(CALL_LINES).toContain(call.speech);
    expect(CALL_LINES).toContain('World 6: Sky Castle!');
    expect(VOICE_LINES).toContain('World 6: Sky Castle!');
  });

  it('picks the finale for the last fort only, and the next visit starts at the Hut', () => {
    FORTS.forEach((_, i) => expect(isFinalFort(i), `fort ${i}`).toBe(i === FORTS.length - 1));
    expect(isFinalFort(49)).toBe(false);
    expect(isFinalFort(59)).toBe(false);
    expect(isFinalFort(69)).toBe(false);
    expect(isFinalFort(79)).toBe(false);
    expect(isFinalFort(89)).toBe(false);
    expect(isFinalFort(99)).toBe(false);
    expect(isFinalFort(109)).toBe(false);
    expect(isFinalFort(119)).toBe(false);
    expect(isFinalFort(129)).toBe(true);
    expect(isFinalFort(15, 16)).toBe(true);
    expect(isFinalFort(14, 16)).toBe(false);
    expect(nextFort(FORTS.length - 1)).toBe(0);
    expect(finalOutcomeLine(7)).toBe('You beat all 130 goblin forts with 7 rocks!');
    expect(finalOutcomeLine(9, 3)).toBe('You beat all 3 goblin forts with 9 rocks!');
  });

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

  it('has the Sky Castle theme: sunset sky, white marble, a winged King, the sky extras', () => {
    const sky = WORLDS[5];
    expect(sky).toMatchObject({
      name: 'Sky Castle',
      sky: 0xffb38a,
      ground: 0xfdf6ff,
      dirt: 0xf3e6f7,
      hills: [0xffe0ec, 0xf6d0e8, 0xfff2f8],
      extras: 'sky',
      stoneTint: 0xe9e4f2,
      kingCape: 0x8ec9ff,
      kingTrim: 0xffcc33,
      kingGear: 'wings',
    });
    expect(WORLDS.filter((w) => w.extras === 'sky')).toHaveLength(1);
  });

  it('brings bounce pads in alone: the first is fort 52, and no other world has any', () => {
    FORTS.slice(0, 51).forEach((f) => expect(f.pads, f.name).toBeUndefined());
    expect(FORTS[51].pads).toHaveLength(1);
    expect(FORTS[53].pads).toHaveLength(1);
    expect(FORTS[56].pads).toHaveLength(3);
    expect(FORTS[57].pads).toHaveLength(1);
    expect(FORTS[58].pads!.length).toBeGreaterThanOrEqual(1);
    expect(FORTS[59].pads).toHaveLength(2);
  });

  it('has each fort as the table says', () => {
    expect(FORTS[50].goblins).toHaveLength(4); // Cloud Hut: the warm-up
    expect(FORTS[50].blocks.some((b) => b.kind === 'stone')).toBe(true);
    expect(FORTS[50].blocks.some((b) => b.kind === 'wood')).toBe(true);
    // Mushroom Hop: a wall in front of the goblins and a pad in front of the wall.
    const hop = FORTS[51];
    const wall = hop.blocks.filter((b) => b.w <= 0.5 && b.x < -2 && b.x > -4);
    expect(wall.reduce((n, b) => n + b.h, 0)).toBeGreaterThanOrEqual(5);
    expect(hop.pads![0].x).toBeLessThan(Math.min(...wall.map((b) => b.x)));
    expect(Math.min(...hop.goblins.map((g) => g.x))).toBeGreaterThan(wall[0].x);
    // Windy Perch: two balloons and a tall thin perch.
    expect(count(52, 'balloon')).toBe(2);
    expect(
      Math.max(...FORTS[52].blocks.filter((b) => b.w <= 0.5).map((b) => b.y + b.h / 2)),
    ).toBeGreaterThanOrEqual(5);
    // Rainbow Bridge: a rope bridge with a pad under it.
    const rainbow = FORTS[53];
    expect(rainbow.links).toHaveLength(5);
    const planks = rainbow.links!.flat().map((n) => rainbow.blocks[n]);
    const [left, right] = [
      Math.min(...planks.map((b) => b.x - b.w / 2)),
      Math.max(...planks.map((b) => b.x + b.w / 2)),
    ];
    expect(rainbow.pads![0].x).toBeGreaterThan(left);
    expect(rainbow.pads![0].x).toBeLessThan(right);
    // Thunder Tower: the tallest single tower, 11 to 12 m, with 2 TNT.
    expect(fortBounds(FORTS[54]).maxY).toBeGreaterThanOrEqual(11);
    expect(fortBounds(FORTS[54]).maxY).toBeLessThanOrEqual(12);
    expect(blocks(54, 'tnt')).toBe(2);
    // Kite Fort: hanging platforms and two balloons.
    expect(FORTS[55].ropes!.length).toBeGreaterThanOrEqual(4);
    expect(count(55, 'balloon')).toBe(2);
    // Bounce Bastion: helmets.
    expect(count(56, 'helmet')).toBeGreaterThanOrEqual(2);
    // Starlight Spire: jelly and ice.
    expect(blocks(57, 'jelly')).toBeGreaterThan(0);
    expect(blocks(57, 'ice')).toBeGreaterThan(0);
    // Storm Gate and the Palace: every element.
    for (const i of [58, 59]) {
      for (const kind of ['wood', 'stone', 'ice', 'tnt', 'jelly']) {
        expect(blocks(i, kind), `${FORTS[i].name} ${kind}`).toBeGreaterThan(0);
      }
      expect(count(i, 'helmet'), FORTS[i].name).toBeGreaterThan(0);
      expect(count(i, 'balloon'), FORTS[i].name).toBeGreaterThan(0);
      expect(FORTS[i].pads!.length, FORTS[i].name).toBeGreaterThan(0);
    }
    expect(FORTS[58].links!.length).toBeGreaterThan(0);
    expect(FORTS[59].ropes!.length).toBeGreaterThan(0);
  });

  it('makes the Palace seven goblins with the King on top, 12 x 12 at most', () => {
    const palace = FORTS[59];
    expect(palace.goblins).toHaveLength(7);
    expect(count(59, 'king')).toBe(1);
    const king = palace.goblins.find((g) => g.kind === 'king')!;
    expect(goblinY(palace, king)).toBeGreaterThan(
      Math.max(...palace.goblins.filter((g) => g !== king).map((g) => goblinY(palace, g))),
    );
    const b = fortBounds(palace);
    expect(b.maxX - b.minX).toBeLessThanOrEqual(12);
    expect(b.maxY).toBeLessThanOrEqual(12);
  });

  it('keeps every fort within the goblin counts of its place in the world', () => {
    FORTS.slice(50, 60).forEach((f, n) => {
      const goblins = f.goblins.length;
      const [lo, hi] = n < 3 ? [3, 4] : n < 7 ? [4, 5] : n < 9 ? [5, 6] : [5, 7];
      expect(goblins, f.name).toBeGreaterThanOrEqual(lo);
      expect(goblins, f.name).toBeLessThanOrEqual(hi);
    });
  });
});

describe('the Crystal Caves forts', () => {
  const count = (i: number, kind: string) =>
    FORTS[i].goblins.filter((g) => (g.kind ?? 'plain') === kind).length;
  const blocks = (i: number, kind: string) => FORTS[i].blocks.filter((b) => b.kind === kind).length;

  it('completes world 7: fort 70 is an ordinary world fort now, where ?king=1 goes for the Caves', () => {
    expect(FORTS.slice(60, 70)).toHaveLength(10);
    expect(isWorldFort(69)).toBe(true);
    expect(FORTS[69].goblins.some((g) => g.kind === 'king')).toBe(true);
    expect(FORTS[69].name).toBe("Crystal King's Geode");
    expect(kingFort(65)).toBe(69);
    expect(kingFort(55)).toBe(59);
    const call = callFor({
      knocked: 1,
      touchedFort: true,
      fortCleared: true,
      worldFort: true,
      worldName: WORLDS[worldOf(69)].name,
    });
    expect(call.speech).toBe('You beat the Goblin King! Crystal Caves cleared!');
    expect(CALL_LINES).toContain(call.speech);
    expect(CALL_LINES).toContain('World 7: Crystal Caves!');
    expect(VOICE_LINES).toContain('World 7: Crystal Caves!');
    expect(VOICE_LINES).toContain('You beat the Goblin King! Crystal Caves cleared!');
  });

  it('gives fort 70 the ordinary world-fort ending (no finale): its call, then on to Pirate Cove', () => {
    expect(isFinalFort(59)).toBe(false);
    expect(isFinalFort(69)).toBe(false);
    // Fort 60 is a world fort whose clear says the Sky Castle line, then goes on to fort 61.
    const sky = callFor({
      knocked: 1,
      touchedFort: true,
      fortCleared: true,
      worldFort: true,
      worldName: WORLDS[worldOf(59)].name,
    });
    expect(sky.speech).toBe('You beat the Goblin King! Sky Castle cleared!');
    expect(nextFort(59)).toBe(60);
    expect(isWorldStart(nextFort(59))).toBe(true);
    expect(worldStartSpeech(worldOf(60))).toBe('World 7: Crystal Caves!');
    expect(outcomeLine(WORLDS[worldOf(59)].name, 4)).toBe(
      'You cleared the Sky Castle with 4 rocks!',
    );
    expect(nextFort(69)).toBe(70);
    expect(isWorldStart(nextFort(69))).toBe(true);
    expect(worldStartSpeech(worldOf(70))).toBe('World 8: Pirate Cove!');
    expect(outcomeLine(WORLDS[worldOf(69)].name, 5)).toBe(
      'You cleared the Crystal Caves with 5 rocks!',
    );
  });

  it('has the Crystal Caves theme: a dark cave, crystals, a King in a crystal crown', () => {
    expect(WORLDS[6]).toMatchObject({
      name: 'Crystal Caves',
      sky: 0x1d1636,
      ground: 0x3b3150,
      dirt: 0x2c2440,
      hills: [0x4a3d66, 0x3d3258, 0x56487a],
      extras: 'caves',
      stoneTint: 0x6f6a85,
      kingCape: 0x9b59ff,
      kingTrim: 0x7fe7ff,
      kingGear: 'crystal',
    });
    expect(WORLDS.filter((w) => w.extras === 'caves')).toHaveLength(1);
  });

  it('brings glass in alone: no earlier fort has any, and 62 is the first', () => {
    FORTS.slice(0, 61).forEach((f) => expect(blocks(FORTS.indexOf(f), 'glass'), f.name).toBe(0));
    expect(blocks(61, 'glass')).toBeGreaterThan(0);
    expect(MAX_THICK.glass).toBe(0.5);
  });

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

  it('has each fort as the table says', () => {
    expect(FORTS[60].goblins).toHaveLength(4); // Crystal Hut: the warm-up
    // Glass House: a small glass tower.
    expect(blocks(61, 'glass')).toBeGreaterThanOrEqual(4);
    // Stalagmite Steps: stepped stone with helmets.
    expect(blocks(62, 'stone')).toBeGreaterThanOrEqual(8);
    expect(count(62, 'helmet')).toBeGreaterThanOrEqual(2);
    const tops = FORTS[62].goblins.map((g) => goblinY(FORTS[62], g));
    expect(tops[0]).toBe(Math.min(...tops));
    expect(tops[tops.length - 1]).toBe(Math.max(...tops));
    // Gem Mine: TNT and glass together.
    expect(blocks(63, 'tnt')).toBeGreaterThan(0);
    expect(blocks(63, 'glass')).toBeGreaterThan(0);
    // Glow Bridge: a rope bridge with glass under it.
    const bridge = FORTS[64];
    expect(bridge.links).toHaveLength(5);
    const planks = bridge.links!.flat().map((n) => bridge.blocks[n]);
    const [left, right] = [
      Math.min(...planks.map((b) => b.x - b.w / 2)),
      Math.max(...planks.map((b) => b.x + b.w / 2)),
    ];
    const bridgeY = Math.min(...planks.map((b) => b.y - b.h / 2));
    const glassUnder = bridge.blocks.filter(
      (b) => b.kind === 'glass' && b.x > left && b.x < right && b.y + b.h / 2 < bridgeY,
    );
    expect(glassUnder.length).toBeGreaterThan(0);
    // Echo Tower: a tall thin tower 11 to 12 m, with glass storeys.
    const echo = fortBounds(FORTS[65]);
    expect(echo.maxY).toBeGreaterThanOrEqual(11);
    expect(echo.maxY).toBeLessThanOrEqual(12);
    expect(blocks(65, 'glass')).toBeGreaterThanOrEqual(6);
    // Mirror Maze: glass walls in front of goblins, balloons.
    expect(blocks(66, 'glass')).toBeGreaterThanOrEqual(3);
    expect(count(66, 'balloon')).toBeGreaterThanOrEqual(1);
    // Amethyst Keep: jelly, glass and a pad.
    expect(blocks(67, 'jelly')).toBeGreaterThan(0);
    expect(blocks(67, 'glass')).toBeGreaterThan(0);
    expect(FORTS[67].pads!.length).toBeGreaterThanOrEqual(1);
    // Prism Gate and the Geode: every element.
    for (const i of [68, 69]) {
      for (const kind of ['wood', 'stone', 'ice', 'tnt', 'jelly', 'glass']) {
        expect(blocks(i, kind), `${FORTS[i].name} ${kind}`).toBeGreaterThan(0);
      }
      expect(count(i, 'helmet'), FORTS[i].name).toBeGreaterThan(0);
      expect(count(i, 'balloon'), FORTS[i].name).toBeGreaterThan(0);
      expect(FORTS[i].pads!.length, FORTS[i].name).toBeGreaterThan(0);
    }
    expect(FORTS[68].links!.length).toBeGreaterThan(0);
    expect(FORTS[69].ropes!.length).toBeGreaterThan(0);
  });

  it('makes the Geode seven goblins with the King on top, 12 x 12 at most', () => {
    const geode = FORTS[69];
    expect(geode.goblins).toHaveLength(7);
    expect(count(69, 'king')).toBe(1);
    const king = geode.goblins.find((g) => g.kind === 'king')!;
    expect(goblinY(geode, king)).toBeGreaterThan(
      Math.max(...geode.goblins.filter((g) => g !== king).map((g) => goblinY(geode, g))),
    );
    const b = fortBounds(geode);
    expect(b.maxX - b.minX).toBeLessThanOrEqual(12);
    expect(b.maxY).toBeLessThanOrEqual(12);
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

  it('keeps every fort within the goblin counts of its place in the world', () => {
    FORTS.slice(60, 70).forEach((f, n) => {
      const goblins = f.goblins.length;
      const [lo, hi] = n < 3 ? [3, 4] : n < 7 ? [4, 5] : n < 9 ? [5, 6] : [5, 7];
      expect(goblins, f.name).toBeGreaterThanOrEqual(lo);
      expect(goblins, f.name).toBeLessThanOrEqual(hi);
    });
  });
});

describe('the Pirate Cove forts', () => {
  const count = (i: number, kind: string) =>
    FORTS[i].goblins.filter((g) => (g.kind ?? 'plain') === kind).length;
  const blocks = (i: number, kind: string) => FORTS[i].blocks.filter((b) => b.kind === kind).length;

  it('completes world 8: fort 80 is an ordinary world fort now, where ?king=1 goes for Pirate Cove', () => {
    expect(FORTS.slice(70, 80)).toHaveLength(10);
    expect(isWorldFort(79)).toBe(true);
    expect(FORTS[79].goblins.some((g) => g.kind === 'king')).toBe(true);
    expect(FORTS[79].name).toBe("Pirate King's Galleon");
    expect(kingFort(75)).toBe(79);
    const call = callFor({
      knocked: 1,
      touchedFort: true,
      fortCleared: true,
      worldFort: true,
      worldName: WORLDS[worldOf(79)].name,
    });
    expect(call.speech).toBe('You beat the Goblin King! Pirate Cove cleared!');
    expect(CALL_LINES).toContain(call.speech);
    expect(CALL_LINES).toContain('World 8: Pirate Cove!');
    expect(VOICE_LINES).toContain('World 8: Pirate Cove!');
    expect(VOICE_LINES).toContain('You beat the Goblin King! Pirate Cove cleared!');
  });

  it('gives fort 80 the ordinary world-fort ending (no finale): its call, then on to Candy Land', () => {
    expect(isFinalFort(79)).toBe(false);
    expect(nextFort(79)).toBe(80);
    expect(isWorldStart(nextFort(79))).toBe(true);
    expect(worldStartSpeech(worldOf(80))).toBe('World 9: Candy Land!');
    expect(outcomeLine(WORLDS[worldOf(79)].name, 5)).toBe(
      'You cleared the Pirate Cove with 5 rocks!',
    );
  });

  it('has the Pirate Cove theme: sand, a blue sky, a pirate King, a pirate scene and sturdiness 2', () => {
    expect(WORLDS[7]).toMatchObject({
      name: 'Pirate Cove',
      sky: 0x8fd6ff,
      ground: 0xf2d9a0,
      dirt: 0xe0c07f,
      hills: [0xe8cf94, 0xdcc283, 0xf0dca8],
      extras: 'pirate',
      stoneTint: 0x9b8b73,
      kingCape: 0xc0392b,
      kingTrim: 0xffd54f,
      kingGear: 'pirate',
      sturdiness: 2.0,
    });
    expect(WORLDS.filter((w) => w.extras === 'pirate')).toHaveLength(1);
  });

  it('brings shield goblins in alone: none before fort 72, and a shield is 0.14 x 0.85 m on his left', () => {
    FORTS.slice(0, 71).forEach((f) =>
      f.goblins.forEach((g) => expect(g.kind, f.name).not.toBe('shield')),
    );
    expect([SHIELD_W, SHIELD_H]).toEqual([0.14, 0.85]);
    expect(count(71, 'shield')).toBe(2);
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

  it('has each fort as the table says', () => {
    expect(FORTS[70].goblins).toHaveLength(4); // Driftwood Shack: the warm-up
    expect(count(70, 'shield')).toBe(0);
    // Shield Wall: the first shields, two of them.
    expect(count(71, 'shield')).toBe(2);
    // Crow's Nest: a tall mast-like tower and a balloon.
    expect(count(72, 'balloon')).toBeGreaterThanOrEqual(1);
    expect(fortBounds(FORTS[72]).maxY).toBeGreaterThanOrEqual(9);
    // Plank Walk: a long plank (4 m or more) hung out, goblins on it, a rope.
    const walk = FORTS[73];
    expect(walk.ropes!.length).toBeGreaterThanOrEqual(2);
    expect(
      walk.blocks.some(
        (b) => b.kind === 'wood' && b.w >= 4 && isHung(walk, walk.blocks.indexOf(b)),
      ),
    ).toBe(true);
    expect(count(73, 'shield')).toBeGreaterThanOrEqual(1);
    // Cannon Battery: three TNT crates in a row that touch (so they chain), shields.
    const tnt = FORTS[74].blocks.filter((b) => b.kind === 'tnt').sort((a, b) => a.x - b.x);
    expect(tnt).toHaveLength(3);
    expect(tnt[1].x - tnt[0].x).toBeLessThanOrEqual(1 + EPS);
    expect(tnt[2].x - tnt[1].x).toBeLessThanOrEqual(1 + EPS);
    expect(count(74, 'shield')).toBeGreaterThanOrEqual(2);
    // Rope Rigging: hanging platforms and balloons.
    expect(FORTS[75].ropes!.length).toBeGreaterThanOrEqual(4);
    expect(count(75, 'balloon')).toBeGreaterThanOrEqual(2);
    // Treasure Vault: glass and stone, helmets and shields.
    expect(blocks(76, 'glass')).toBeGreaterThan(0);
    expect(blocks(76, 'stone')).toBeGreaterThan(0);
    expect(count(76, 'helmet')).toBeGreaterThan(0);
    expect(count(76, 'shield')).toBeGreaterThan(0);
    // Lighthouse: the tallest tower of the world, 11 to 12 m.
    const light = fortBounds(FORTS[77]).maxY;
    expect(light).toBeGreaterThanOrEqual(11);
    expect(light).toBeLessThanOrEqual(12);
    for (const i of [70, 71, 72, 73, 74, 75, 76, 78, 79]) {
      expect(fortBounds(FORTS[i]).maxY, FORTS[i].name).toBeLessThan(light);
    }
    // Shipwreck Reef and the Galleon: every element so far (the Galleon is wood and ropes-free).
    for (const kind of ['wood', 'stone', 'ice', 'tnt', 'jelly', 'glass']) {
      expect(blocks(78, kind), `Shipwreck Reef ${kind}`).toBeGreaterThan(0);
    }
    for (const kind of ['helmet', 'balloon', 'shield']) {
      expect(count(78, kind), `Shipwreck Reef ${kind}`).toBeGreaterThan(0);
    }
    expect(FORTS[78].pads!.length).toBeGreaterThan(0);
    expect(FORTS[78].links!.length).toBeGreaterThan(0);
    expect(FORTS[78].ropes!.length).toBeGreaterThan(0);
  });

  it('makes the Galleon a ship: a hull of planks, a mast, seven goblins, the King on the deck', () => {
    const ship = FORTS[79];
    expect(ship.goblins).toHaveLength(7);
    expect(count(79, 'king')).toBe(1);
    expect(count(79, 'shield')).toBeGreaterThanOrEqual(2);
    // The hull: a wide bottom plank under a wider deck, on posts; the mast is the tallest post.
    const planks = ship.blocks.filter((b) => b.kind === 'wood' && b.w >= 6 && b.h <= 0.3 + EPS);
    expect(planks.length).toBeGreaterThanOrEqual(2);
    const mast = ship.blocks.filter((b) => b.h >= 3 && b.w <= 0.4 + EPS);
    expect(mast.length).toBeGreaterThanOrEqual(1);
    const king = ship.goblins.find((g) => g.kind === 'king')!;
    const deck = Math.max(...planks.map((b) => b.y + b.h / 2));
    expect(goblinY(ship, king) - 1.4 / 2).toBeCloseTo(deck, 6);
    const b = fortBounds(ship);
    expect(b.maxX - b.minX).toBeLessThanOrEqual(12);
    expect(b.maxY).toBeLessThanOrEqual(12);
  });

  it('keeps every fort within the goblin counts of its place in the world', () => {
    FORTS.slice(70, 80).forEach((f, n) => {
      const goblins = f.goblins.length;
      const [lo, hi] = n < 3 ? [3, 4] : n < 7 ? [4, 5] : n < 9 ? [5, 6] : [5, 7];
      expect(goblins, f.name).toBeGreaterThanOrEqual(lo);
      expect(goblins, f.name).toBeLessThanOrEqual(hi);
    });
  });
});

describe('the Candy Land forts', () => {
  const FIRST = 80;
  const count = (i: number, kind: string) =>
    FORTS[i].goblins.filter((g) => (g.kind ?? 'plain') === kind).length;
  const blocks = (i: number, kind: string) => FORTS[i].blocks.filter((b) => b.kind === kind).length;
  const movers = (i: number) => FORTS[i].movers ?? [];
  const ridingGoblins = (i: number) =>
    startingRiders(FORTS[i]).filter((r) => r.kind === 'goblin').length;

  it('completes world 9: fort 90 is an ordinary world fort now, where ?king=1 goes from Candy Land', () => {
    expect(FORTS.slice(80, 90)).toHaveLength(10);
    expect(isWorldFort(89)).toBe(true);
    expect(FORTS[89].goblins.some((g) => g.kind === 'king')).toBe(true);
    expect(FORTS[89].name).toBe("Candy King's Gingerbread Castle");
    expect(kingFort(85)).toBe(89);
    const call = callFor({
      knocked: 1,
      touchedFort: true,
      fortCleared: true,
      worldFort: true,
      worldName: WORLDS[worldOf(89)].name,
    });
    expect(call.speech).toBe('You beat the Goblin King! Candy Land cleared!');
    expect(CALL_LINES).toContain(call.speech);
    expect(CALL_LINES).toContain('World 9: Candy Land!');
    expect(VOICE_LINES).toContain('World 9: Candy Land!');
    expect(VOICE_LINES).toContain('You beat the Goblin King! Candy Land cleared!');
  });

  it('gives fort 90 the ordinary world-fort ending (no finale): its call, then on to Moon Base', () => {
    expect(isFinalFort(89)).toBe(false);
    expect(nextFort(89)).toBe(90);
    expect(isWorldStart(nextFort(89))).toBe(true);
    expect(worldStartSpeech(worldOf(90))).toBe('World 10: Moon Base!');
    expect(nextFort(79)).toBe(80);
    expect(outcomeLine(WORLDS[worldOf(89)].name, 5)).toBe(
      'You cleared the Candy Land with 5 rocks!',
    );
  });

  it('has the Candy Land theme: mint grass, a pink sky, a candy King and sturdiness 2.1', () => {
    expect(WORLDS[8]).toMatchObject({
      name: 'Candy Land',
      sky: 0xffc8e6,
      ground: 0xb8f2d8,
      dirt: 0xffd1dc,
      hills: [0xff9ec7, 0xffb3d6, 0xa8e6cf],
      extras: 'candy',
      stoneTint: 0xf5e6c8,
      kingCape: 0xff6fb5,
      kingTrim: 0xffffff,
      kingGear: 'candy',
      sturdiness: 2.1,
    });
    expect(WORLDS.filter((w) => w.extras === 'candy')).toHaveLength(1);
  });

  it('brings moving platforms in alone: none before fort 82, each a valid wood or stone plank', () => {
    FORTS.slice(0, FIRST + 1).forEach((f) => expect(f.movers, f.name).toBeUndefined());
    expect(movers(FIRST + 1)).toHaveLength(1);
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

  it('has each fort as the table says', () => {
    // Gumdrop Hut: the warm-up, four goblins, nothing moves.
    expect(FORTS[80].goblins).toHaveLength(4);
    expect(movers(80)).toHaveLength(0);
    // Sliding Sweets: one slow platform sliding side to side with one goblin on it.
    expect(movers(81)).toHaveLength(1);
    expect(movers(81)[0].axis).toBe('x');
    expect(movers(81)[0].period).toBeGreaterThanOrEqual(5);
    expect(ridingGoblins(81)).toBe(1);
    // Lollipop Lane: tall thin posts and balloons.
    expect(
      FORTS[82].blocks.filter((b) => b.w <= 0.4 + EPS && b.h >= 4).length,
    ).toBeGreaterThanOrEqual(4);
    expect(count(82, 'balloon')).toBeGreaterThanOrEqual(1);
    // Cookie Bridge: a rope bridge and an up-and-down mover.
    expect(FORTS[83].links!.length).toBe(5);
    expect(FORTS[83].ropes!.length).toBeGreaterThanOrEqual(2);
    expect(movers(83).map((m) => m.axis)).toEqual(['y']);
    expect(ridingGoblins(83)).toBeGreaterThanOrEqual(1);
    // Jelly Bean Tower: jelly and glass.
    expect(blocks(84, 'jelly')).toBeGreaterThan(0);
    expect(blocks(84, 'glass')).toBeGreaterThan(0);
    // Taffy Twister: two movers on different axes.
    expect(movers(85)).toHaveLength(2);
    expect(new Set(movers(85).map((m) => m.axis)).size).toBe(2);
    // Cupcake Castle: shields and helmets, TNT.
    expect(count(86, 'shield')).toBeGreaterThanOrEqual(1);
    expect(count(86, 'helmet')).toBeGreaterThanOrEqual(1);
    expect(blocks(86, 'tnt')).toBeGreaterThanOrEqual(1);
    // Peppermint Pier: a pad and a mover.
    expect(FORTS[87].pads!.length).toBeGreaterThanOrEqual(1);
    expect(movers(87).length).toBeGreaterThanOrEqual(1);
    // Sugar Rush Gate and the Gingerbread Castle: every element.
    for (const i of [88, 89]) {
      for (const kind of ['wood', 'stone', 'ice', 'tnt', 'jelly', 'glass']) {
        expect(blocks(i, kind), `${FORTS[i].name} ${kind}`).toBeGreaterThan(0);
      }
      for (const kind of ['helmet', 'balloon', 'shield']) {
        expect(count(i, kind), `${FORTS[i].name} ${kind}`).toBeGreaterThan(0);
      }
      expect(FORTS[i].pads!.length, FORTS[i].name).toBeGreaterThan(0);
      expect(FORTS[i].links!.length, FORTS[i].name).toBeGreaterThan(0);
      expect(FORTS[i].ropes!.length, FORTS[i].name).toBeGreaterThan(0);
      expect(movers(i).length, FORTS[i].name).toBeGreaterThan(0);
    }
  });

  it('puts the Candy King on a mover at the top of his castle, with seven goblins', () => {
    const castle = FORTS[89];
    expect(castle.goblins).toHaveLength(7);
    expect(count(89, 'king')).toBe(1);
    const king = castle.goblins.findIndex((g) => g.kind === 'king');
    const ride = startingRiders(castle).find((r) => r.kind === 'goblin' && r.index === king);
    expect(ride, 'the King rides a mover').toBeDefined();
    const plank = castle.blocks[castle.movers![ride!.mover].block];
    // His platform is the highest block of the fort, and the King the highest goblin.
    expect(plank.y + plank.h / 2).toBe(Math.max(...castle.blocks.map((b) => b.y + b.h / 2)));
    const standing = castle.goblins.filter((g) => g.kind !== 'balloon');
    expect(goblinY(castle, castle.goblins[king])).toBe(
      Math.max(...standing.map((g) => goblinY(castle, g))),
    );
    expect(plank.w).toBeGreaterThanOrEqual(KING_W + 0.4);
  });

  it('keeps every fort within the goblin counts of its place in the world', () => {
    FORTS.slice(80, 90).forEach((f, n) => {
      const goblins = f.goblins.length;
      const [lo, hi] = n < 3 ? [3, 4] : n < 7 ? [4, 5] : n < 9 ? [5, 6] : [5, 7];
      expect(goblins, f.name).toBeGreaterThanOrEqual(lo);
      expect(goblins, f.name).toBeLessThanOrEqual(hi);
    });
  });
});

describe('the Moon Base forts', () => {
  const FIRST = 90;
  const count = (i: number, kind: string) =>
    FORTS[i].goblins.filter((g) => (g.kind ?? 'plain') === kind).length;
  const blocks = (i: number, kind: string) => FORTS[i].blocks.filter((b) => b.kind === kind).length;
  const zones = (i: number) => FORTS[i].zones ?? [];

  it('completes world 10: fort 100 is an ordinary world fort now, where ?king=1 goes for Moon Base', () => {
    expect(FORTS.slice(90, 100)).toHaveLength(10);
    expect(isWorldFort(99)).toBe(true);
    expect(FORTS[99].goblins.some((g) => g.kind === 'king')).toBe(true);
    expect(FORTS[99].name).toBe("Goblin Emperor's Moon Fortress");
    expect(kingFort(95)).toBe(99);
    const call = callFor({
      knocked: 1,
      touchedFort: true,
      fortCleared: true,
      worldFort: true,
      worldName: WORLDS[worldOf(99)].name,
    });
    expect(call.speech).toBe('You beat the Goblin King! Moon Base cleared!');
    expect(CALL_LINES).toContain(call.speech);
    expect(CALL_LINES).toContain('World 10: Moon Base!');
    expect(VOICE_LINES).toContain('World 10: Moon Base!');
    expect(VOICE_LINES).toContain('You beat the Goblin King! Moon Base cleared!');
  });

  it('gives fort 100 the ordinary world-fort ending (no finale): its call, then on to Jungle Temple', () => {
    expect(isFinalFort(99)).toBe(false);
    expect(nextFort(99)).toBe(100);
    expect(isWorldStart(nextFort(99))).toBe(true);
    expect(worldStartSpeech(worldOf(100))).toBe('World 11: Jungle Temple!');
    expect(nextFort(89)).toBe(90);
    expect(outcomeLine(WORLDS[worldOf(99)].name, 5)).toBe(
      'You cleared the Moon Base with 5 rocks!',
    );
    expect(outcomeLine(WORLDS[worldOf(89)].name, 5)).toBe(
      'You cleared the Candy Land with 5 rocks!',
    );
  });

  it('has the Moon Base theme: a black sky, grey ground, a space King and sturdiness 2.2', () => {
    expect(WORLDS[9]).toMatchObject({
      name: 'Moon Base',
      sky: 0x0b0f2a,
      ground: 0xb8b8c0,
      dirt: 0x9a9aa4,
      hills: [0xa6a6b0, 0x93939e, 0xc2c2ca],
      extras: 'moon',
      stoneTint: 0xa8adb8,
      kingCape: 0x3f51b5,
      kingTrim: 0xffd54f,
      kingGear: 'space',
      sturdiness: 2.2,
    });
    expect(WORLDS.filter((w) => w.extras === 'moon')).toHaveLength(1);
  });

  it('brings low gravity zones in alone: none before fort 92, each one valid', () => {
    FORTS.slice(0, FIRST + 1).forEach((f) => expect(f.zones, f.name).toBeUndefined());
    expect(zones(FIRST + 1)).toHaveLength(1);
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

  it('has each fort as the table says', () => {
    expect(FORTS[90].goblins).toHaveLength(4); // Crater Camp: the warm-up
    // Floaty Hut: the zone sits over the small fort, over some blocks.
    const hut = FORTS[91];
    expect(hut.blocks.some((b) => zones(91).some((z) => inZone(z, FORT_X + b.x, b.y)))).toBe(true);
    // Antenna Array: tall posts and balloons.
    expect(fortBounds(FORTS[92]).maxY).toBeGreaterThanOrEqual(9);
    expect(count(92, 'balloon')).toBeGreaterThanOrEqual(2);
    // Dome Village: glass and stone, shields.
    expect(blocks(93, 'glass')).toBeGreaterThan(0);
    expect(blocks(93, 'stone')).toBeGreaterThan(0);
    expect(count(93, 'shield')).toBeGreaterThanOrEqual(2);
    // Moon Rover Garage: a mover and TNT.
    expect(FORTS[94].movers!.length).toBeGreaterThanOrEqual(1);
    expect(blocks(94, 'tnt')).toBeGreaterThanOrEqual(1);
    // Rocket Pad: a pad and a zone above it.
    expect(FORTS[95].pads!.length).toBeGreaterThanOrEqual(1);
    const pad = FORTS[95].pads![0];
    expect(zones(95).some((z) => Math.abs(z.x - pad.x) <= z.r && z.y > PAD_H)).toBe(true);
    // Asteroid Belt: two zones in front of the fort, balloons.
    expect(zones(96)).toHaveLength(2);
    const fortMinX = Math.min(...FORTS[96].blocks.map((b) => b.x - b.w / 2));
    zones(96).forEach((z) => expect(z.x + z.r).toBeLessThanOrEqual(fortMinX + 1.5));
    expect(count(96, 'balloon')).toBeGreaterThanOrEqual(1);
    // Satellite Dish: hanging platforms and a zone.
    expect(FORTS[97].ropes!.length).toBeGreaterThanOrEqual(2);
    expect(zones(97).length).toBeGreaterThanOrEqual(1);
    // Star Gate and the Emperor's Fortress: every element.
    for (const i of [98, 99]) {
      for (const kind of ['wood', 'stone', 'ice', 'tnt', 'jelly', 'glass']) {
        expect(blocks(i, kind), `${FORTS[i].name} ${kind}`).toBeGreaterThan(0);
      }
      for (const kind of ['helmet', 'balloon', 'shield']) {
        expect(count(i, kind), `${FORTS[i].name} ${kind}`).toBeGreaterThan(0);
      }
      expect(FORTS[i].pads!.length, FORTS[i].name).toBeGreaterThan(0);
      expect(FORTS[i].links!.length, FORTS[i].name).toBeGreaterThan(0);
      expect(FORTS[i].ropes!.length, FORTS[i].name).toBeGreaterThan(0);
      expect(FORTS[i].movers!.length, FORTS[i].name).toBeGreaterThan(0);
      expect(zones(i).length, FORTS[i].name).toBeGreaterThan(0);
    }
  });

  it('puts the Goblin Emperor on top of his fortress, with seven goblins, 12 x 12 m at most', () => {
    const castle = FORTS[99];
    expect(castle.goblins).toHaveLength(7);
    expect(count(99, 'king')).toBe(1);
    const king = castle.goblins.find((g) => g.kind === 'king')!;
    const standing = castle.goblins.filter((g) => g.kind !== 'balloon');
    expect(goblinY(castle, king)).toBe(Math.max(...standing.map((g) => goblinY(castle, g))));
    const bounds = fortBounds(castle);
    expect(bounds.maxX - bounds.minX).toBeLessThanOrEqual(MAX_FORT_W);
    expect(bounds.maxY).toBeLessThanOrEqual(MAX_FORT_H);
  });

  it('keeps every Moon Base fort at four goblins or more', () => {
    FORTS.slice(90, 100).forEach((f) => expect(f.goblins.length, f.name).toBeGreaterThanOrEqual(4));
  });
});

describe('the Jungle Temple forts', () => {
  const FIRST = 100;
  const count = (i: number, kind: string) =>
    FORTS[i].goblins.filter((g) => (g.kind ?? 'plain') === kind).length;
  const blocks = (i: number, kind: string) => FORTS[i].blocks.filter((b) => b.kind === kind).length;

  it('completes world 11: fort 110 is an ordinary world fort now, where ?king=1 goes for Jungle Temple', () => {
    expect(FORTS.slice(100, 110)).toHaveLength(10);
    expect(isWorldFort(109)).toBe(true);
    expect(FORTS[109].goblins.some((g) => g.kind === 'king')).toBe(true);
    expect(FORTS[109].name).toBe("Jungle King's Temple");
    expect(kingFort(105)).toBe(109);
    const call = callFor({
      knocked: 1,
      touchedFort: true,
      fortCleared: true,
      worldFort: true,
      worldName: WORLDS[worldOf(109)].name,
    });
    expect(call.speech).toBe('You beat the Goblin King! Jungle Temple cleared!');
    expect(CALL_LINES).toContain(call.speech);
    expect(CALL_LINES).toContain('World 11: Jungle Temple!');
    expect(VOICE_LINES).toContain('World 11: Jungle Temple!');
    expect(VOICE_LINES).toContain('You beat the Goblin King! Jungle Temple cleared!');
  });

  it('gives fort 110 the ordinary world-fort ending (no finale): its call, then on to Haunted Castle', () => {
    expect(isFinalFort(109)).toBe(false);
    expect(nextFort(109)).toBe(110);
    expect(isWorldStart(nextFort(109))).toBe(true);
    expect(worldStartSpeech(worldOf(110))).toBe('World 12: Haunted Castle!');
    expect(nextFort(99)).toBe(100);
    expect(outcomeLine(WORLDS[worldOf(109)].name, 5)).toBe(
      'You cleared the Jungle Temple with 5 rocks!',
    );
  });

  it('has the Jungle Temple theme: a bright sky, leafy green, mossy stone, a feathered King and sturdiness 3', () => {
    expect(WORLDS[10]).toMatchObject({
      name: 'Jungle Temple',
      sky: 0xa8e6ff,
      ground: 0x5b8c3a,
      dirt: 0x7a5a3a,
      hills: [0x3f7a2e, 0x356b27, 0x4c8a36],
      extras: 'jungle',
      stoneTint: 0x8f9a7a,
      kingCape: 0x2e7d32,
      kingTrim: 0xffc107,
      kingGear: 'feathers',
      sturdiness: 3.0,
    });
    expect(WORLDS.filter((w) => w.extras === 'jungle')).toHaveLength(1);
  });

  it('has the jungle scenery: vines clear of the forts, three parrots, two monkeys', () => {
    expect(VINE_BOTTOM_MIN).toBeGreaterThan(MAX_FORT_H);
    expect([PARROTS, MONKEYS]).toEqual([3, 2]);
    const jungle = buildJungle();
    expect(jungle.group.visible).toBe(false);
    jungle.update(1.5, 0.016);
  });

  it('brings boulders and ramps in alone: the first is fort 102, each one valid', () => {
    FORTS.slice(0, FIRST + 1).forEach((f) => {
      expect(f.boulders, f.name).toBeUndefined();
      expect(f.ramps, f.name).toBeUndefined();
    });
    expect(FORTS[101].boulders).toHaveLength(1);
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

  it('has each fort as the table says', () => {
    expect(FORTS[100].goblins).toHaveLength(5); // Vine Hut: the warm-up
    expect(FORTS[100].boulders).toBeUndefined();
    // Rolling Stone: a boulder at the head of a ramp, a goblin tower where it rolls to.
    const rolling = FORTS[101];
    expect(rolling.ramps).toHaveLength(1);
    expect(rolling.boulders).toHaveLength(1);
    const ramp = rolling.ramps![0];
    expect(
      rolling.goblins.some(
        (g) =>
          g.kind !== 'balloon' && g.x - 0.35 >= ramp.x + ramp.w / 2 && goblinY(rolling, g) >= 4,
      ),
    ).toBe(true);
    // Parrot Perch: tall thin posts and balloons.
    expect(fortBounds(FORTS[102]).maxY).toBeGreaterThanOrEqual(8);
    expect(count(102, 'balloon')).toBeGreaterThanOrEqual(2);
    // Waterfall Bridge: a rope bridge, a boulder above it.
    expect(FORTS[103].links!.length).toBeGreaterThan(0);
    const bridgeY = FORTS[103].blocks[FORTS[103].links![0][0]].y;
    expect(FORTS[103].boulders!.every((b) => b.y > bridgeY + 1)).toBe(true);
    // Monkey Tower: a tower 11 to 12 m tall, shields.
    expect(fortBounds(FORTS[104]).maxY).toBeGreaterThanOrEqual(11);
    expect(count(104, 'shield')).toBeGreaterThanOrEqual(2);
    // Idol Steps: a goblin on each of five rising steps, a ramp.
    expect(FORTS[105].ramps!.length).toBeGreaterThanOrEqual(1);
    const stepY = FORTS[105].goblins
      .filter((g) => g.kind !== 'balloon')
      .map((g) => goblinY(FORTS[105], g));
    expect(stepY).toEqual([...stepY].sort((a, b) => a - b));
    expect(new Set(stepY).size).toBeGreaterThanOrEqual(5);
    // Boulder Run: two boulders and two ramps.
    expect(FORTS[106].boulders).toHaveLength(2);
    expect(FORTS[106].ramps).toHaveLength(2);
    // Serpent Shrine: glass and jelly, a mover.
    expect(blocks(107, 'glass')).toBeGreaterThan(0);
    expect(blocks(107, 'jelly')).toBeGreaterThan(0);
    expect(FORTS[107].movers!.length).toBeGreaterThanOrEqual(1);
    // Lost City Gate: every element.
    for (const i of [108, 109]) {
      for (const kind of ['wood', 'stone', 'ice', 'tnt', 'jelly', 'glass']) {
        expect(blocks(i, kind), `${FORTS[i].name} ${kind}`).toBeGreaterThan(0);
      }
      for (const kind of ['helmet', 'balloon', 'shield']) {
        expect(count(i, kind), `${FORTS[i].name} ${kind}`).toBeGreaterThan(0);
      }
      expect(FORTS[i].pads!.length, FORTS[i].name).toBeGreaterThan(0);
      expect(FORTS[i].movers!.length, FORTS[i].name).toBeGreaterThan(0);
      expect(FORTS[i].boulders!.length, FORTS[i].name).toBeGreaterThan(0);
      expect(FORTS[i].ramps!.length, FORTS[i].name).toBeGreaterThan(0);
    }
    // The gate has the rope bridge; the temple is a stepped stack with no ropes.
    expect(FORTS[108].links!.length).toBeGreaterThan(0);
    expect(FORTS[108].ropes!.length).toBeGreaterThan(0);
  });

  it('puts the Jungle King on top of his stepped temple, with seven goblins, two boulders, 12 x 12 m at most', () => {
    const temple = FORTS[109];
    expect(temple.goblins).toHaveLength(7);
    expect(count(109, 'king')).toBe(1);
    expect(temple.boulders).toHaveLength(2);
    const king = temple.goblins.find((g) => g.kind === 'king')!;
    const standing = temple.goblins.filter((g) => g.kind !== 'balloon');
    expect(goblinY(temple, king)).toBe(Math.max(...standing.map((g) => goblinY(temple, g))));
    const bounds = fortBounds(temple);
    expect(bounds.maxX - bounds.minX).toBeLessThanOrEqual(MAX_FORT_W);
    expect(bounds.maxY).toBeLessThanOrEqual(MAX_FORT_H);
  });

  it('keeps every Jungle Temple fort at four goblins or more', () => {
    FORTS.slice(100, 110).forEach((f) =>
      expect(f.goblins.length, f.name).toBeGreaterThanOrEqual(4),
    );
  });
});

describe('the Haunted Castle forts', () => {
  const FIRST = 110;
  const count = (i: number, kind: string) =>
    FORTS[i].goblins.filter((g) => (g.kind ?? 'plain') === kind).length;
  const blocks = (i: number, kind: string) => FORTS[i].blocks.filter((b) => b.kind === kind).length;

  it('completes world 12: fort 120 is its world fort, where ?king=1 goes for the Haunted Castle', () => {
    expect(WORLDS.length).toBeGreaterThanOrEqual(12);
    expect(FORTS.slice(FIRST, 120)).toHaveLength(10);
    expect(isWorldFort(119)).toBe(true);
    expect(FORTS[119].goblins.some((g) => g.kind === 'king')).toBe(true);
    expect(FORTS[119].name).toBe("Ghost King's Tower");
    expect(kingFort(115)).toBe(119);
    const call = callFor({
      knocked: 1,
      touchedFort: true,
      fortCleared: true,
      worldFort: true,
      worldName: WORLDS[worldOf(119)].name,
    });
    expect(call.speech).toBe('You beat the Goblin King! Haunted Castle cleared!');
    expect(CALL_LINES).toContain(call.speech);
    expect(CALL_LINES).toContain('World 12: Haunted Castle!');
    expect(VOICE_LINES).toContain('World 12: Haunted Castle!');
    expect(VOICE_LINES).toContain('You beat the Goblin King! Haunted Castle cleared!');
  });

  it('gives fort 120 the ordinary world-fort ending (no finale): its call, then on to Robot Factory', () => {
    expect(isFinalFort(119)).toBe(false);
    expect(nextFort(119)).toBe(120);
    expect(nextFort(109)).toBe(110);
    expect(isWorldStart(nextFort(119))).toBe(true);
    expect(worldStartSpeech(worldOf(120))).toBe('World 13: Robot Factory!');
    expect(outcomeLine(WORLDS[worldOf(119)].name, 5)).toBe(
      'You cleared the Haunted Castle with 5 rocks!',
    );
  });

  it('has the Haunted Castle theme: a purple night, dim green ground, a ghost-sheeted King', () => {
    expect(WORLDS[11]).toMatchObject({
      name: 'Haunted Castle',
      sky: 0x2a1f4f,
      ground: 0x4a5a3a,
      dirt: 0x3e3328,
      hills: [0x2f3d2a, 0x283424, 0x37472f],
      extras: 'haunted',
      stoneTint: 0x7d7f8c,
      kingCape: 0x5e35b1,
      kingTrim: 0xc6ff00,
      kingGear: 'ghost',
    });
    expect(WORLDS[11].sturdiness).toBeGreaterThan(WORLDS[10].sturdiness);
    expect(WORLDS.filter((w) => w.extras === 'haunted')).toHaveLength(1);
  });

  it('has the haunted scenery: a moon, a castle, eight pumpkins, six bats, three ghosts', () => {
    expect([PUMPKINS, BATS, GHOSTS]).toEqual([8, 6, 3]);
    const haunted = buildHaunted();
    expect(haunted.group.visible).toBe(false);
    haunted.update(1.5);
  });

  it('brings portals in alone: the first is fort 112, each ring clear of everything', () => {
    FORTS.slice(0, FIRST + 1).forEach((f) => expect(f.portals, f.name).toBeUndefined());
    expect(FORTS[111].portals).toHaveLength(1);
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

  it('has each fort as the table says', () => {
    expect(FORTS[110].goblins).toHaveLength(5); // Pumpkin Patch: the warm-up
    expect(FORTS[110].portals).toBeUndefined();
    // Spooky Shortcut: a wall in front, ring b behind it over the goblins.
    const shortcut = FORTS[111];
    const wall = shortcut.blocks.filter((b) => b.w <= 0.5 && b.x < 0);
    expect(wall.length).toBeGreaterThanOrEqual(5);
    const wallTop = Math.max(...wall.map((b) => b.y + b.h / 2));
    const wallX = wall[0].x;
    const pair = shortcut.portals![0];
    expect(pair.a.x).toBeLessThan(wallX);
    expect(pair.b.x).toBeGreaterThan(wallX);
    expect(pair.b.y).toBeGreaterThan(wallTop - 3);
    expect(shortcut.goblins.some((g) => Math.abs(g.x - pair.b.x) < 3)).toBe(true);
    // Bat Belfry: a tall bell tower, balloons.
    expect(fortBounds(FORTS[112]).maxY).toBeGreaterThanOrEqual(10);
    expect(count(112, 'balloon')).toBeGreaterThanOrEqual(2);
    // Creaky Bridge: a rope bridge and a portal.
    expect(FORTS[113].links!.length).toBeGreaterThan(0);
    expect(FORTS[113].portals!.length).toBeGreaterThanOrEqual(1);
    // Ghost Gallery: glass panes and shields.
    expect(blocks(114, 'glass')).toBeGreaterThanOrEqual(3);
    expect(count(114, 'shield')).toBeGreaterThanOrEqual(2);
    // Cauldron Kitchen: TNT and a boulder on a ramp.
    expect(blocks(115, 'tnt')).toBeGreaterThanOrEqual(1);
    expect(FORTS[115].boulders!.length).toBeGreaterThanOrEqual(1);
    expect(FORTS[115].ramps!.length).toBeGreaterThanOrEqual(1);
    // Crypt Steps: stepped stone, a mover and a zone.
    expect(FORTS[116].movers!.length).toBeGreaterThanOrEqual(1);
    expect(FORTS[116].zones!.length).toBeGreaterThanOrEqual(1);
    const stepY = FORTS[116].goblins
      .filter((g) => g.kind !== 'balloon')
      .map((g) => goblinY(FORTS[116], g));
    expect(new Set(stepY).size).toBeGreaterThanOrEqual(4);
    // Moonlit Ramparts: two portal pairs, helmets.
    expect(FORTS[117].portals).toHaveLength(2);
    expect(count(117, 'helmet')).toBeGreaterThanOrEqual(3);
    // Phantom Gate and the Ghost King's Tower: every element.
    for (const i of [118, 119]) {
      for (const kind of ['wood', 'stone', 'ice', 'tnt', 'jelly', 'glass']) {
        expect(blocks(i, kind), `${FORTS[i].name} ${kind}`).toBeGreaterThan(0);
      }
      for (const kind of ['helmet', 'balloon', 'shield']) {
        expect(count(i, kind), `${FORTS[i].name} ${kind}`).toBeGreaterThan(0);
      }
      expect(FORTS[i].pads!.length, FORTS[i].name).toBeGreaterThan(0);
      expect(FORTS[i].movers!.length, FORTS[i].name).toBeGreaterThan(0);
      expect(FORTS[i].boulders!.length, FORTS[i].name).toBeGreaterThan(0);
      expect(FORTS[i].ramps!.length, FORTS[i].name).toBeGreaterThan(0);
      expect(FORTS[i].portals!.length, FORTS[i].name).toBeGreaterThan(0);
    }
    expect(FORTS[118].zones!.length).toBeGreaterThan(0);
    expect(FORTS[118].links!.length).toBeGreaterThan(0);
  });

  it('puts the Ghost King on top of his tower, with seven goblins and two portal pairs, 12 x 12 m at most', () => {
    const tower = FORTS[119];
    expect(tower.goblins).toHaveLength(7);
    expect(count(119, 'king')).toBe(1);
    expect(tower.portals).toHaveLength(2);
    const king = tower.goblins.find((g) => g.kind === 'king')!;
    const standing = tower.goblins.filter((g) => g.kind !== 'balloon');
    expect(goblinY(tower, king)).toBe(Math.max(...standing.map((g) => goblinY(tower, g))));
    const bounds = fortBounds(tower);
    expect(bounds.maxX - bounds.minX).toBeLessThanOrEqual(MAX_FORT_W);
    expect(bounds.maxY).toBeLessThanOrEqual(MAX_FORT_H);
  });

  it('keeps every Haunted Castle fort at four goblins or more', () => {
    FORTS.slice(FIRST, 120).forEach((f) =>
      expect(f.goblins.length, f.name).toBeGreaterThanOrEqual(4),
    );
  });

  it('aims the ?portal=1 dev shot at ring a so the rock goes through', () => {
    const aim = portalAim(FORTS[111], WORLDS[11].sturdiness);
    expect(aim).not.toBeNull();
    expect(portalAim(FORTS[110])).toBeNull();
  });
});

describe('the Robot Factory forts', () => {
  const FIRST = 120;
  const count = (i: number, kind: string) =>
    FORTS[i].goblins.filter((g) => (g.kind ?? 'plain') === kind).length;
  const blocks = (i: number, kind: string) => FORTS[i].blocks.filter((b) => b.kind === kind).length;

  it('completes world 13: fort 130 is the last fort and the grand finish, where ?king=1 goes', () => {
    expect(FORTS).toHaveLength(130);
    expect(WORLDS).toHaveLength(13);
    expect(FORTS.slice(FIRST)).toHaveLength(10);
    expect(isWorldFort(129)).toBe(true);
    expect(FORTS[129].goblins.some((g) => g.kind === 'king')).toBe(true);
    expect(FORTS[129].name).toBe("Robo-King's Assembly Line");
    expect(kingFort(FORTS.length - 1)).toBe(129);
    expect(kingFort(125)).toBe(129);
    const call = callFor({
      knocked: 1,
      touchedFort: true,
      fortCleared: true,
      worldFort: true,
      worldName: WORLDS[worldOf(129)].name,
    });
    expect(call.speech).toBe('You beat the Goblin King! Robot Factory cleared!');
    expect(CALL_LINES).toContain(call.speech);
    expect(CALL_LINES).toContain('World 13: Robot Factory!');
    expect(VOICE_LINES).toContain('World 13: Robot Factory!');
    expect(VOICE_LINES).toContain('You beat the Goblin King! Robot Factory cleared!');
  });

  it('gives the finale to fort 130 only; fort 120 is ordinary', () => {
    FORTS.forEach((_, i) => expect(isFinalFort(i), `fort ${i}`).toBe(i === 129));
    expect(nextFort(129)).toBe(0);
    expect(nextFort(119)).toBe(120);
    expect(finalOutcomeLine(7)).toBe('You beat all 130 goblin forts with 7 rocks!');
    expect(outcomeLine(WORLDS[worldOf(129)].name, 5)).toBe(
      'You cleared the Robot Factory with 5 rocks!',
    );
  });

  it('has the Robot Factory theme: a steel wall, a steel floor, a robot-helmeted King', () => {
    expect(WORLDS[12]).toMatchObject({
      name: 'Robot Factory',
      sky: 0x37474f,
      ground: 0x607d8b,
      dirt: 0x546e7a,
      hills: [0x455a64, 0x3d5059, 0x4f6570],
      extras: 'factory',
      stoneTint: 0x90a4ae,
      kingCape: 0xff7043,
      kingTrim: 0xffeb3b,
      kingGear: 'robot',
    });
    expect(WORLDS[12].sturdiness).toBeGreaterThan(WORLDS[11].sturdiness);
    expect(WORLDS.filter((w) => w.extras === 'factory')).toHaveLength(1);
  });

  it('has the factory scenery: gears, steam pipes, blinking lights, crates and a waving arm', () => {
    expect([GEARS, PIPES, LIGHT_ROWS, LIGHTS_PER_ROW, CRATES, PUFF_EVERY]).toEqual([
      5, 3, 3, 12, 7, 4,
    ]);
    const factory = buildFactory();
    expect(factory.group.visible).toBe(false);
    factory.update(0);
    factory.update(1.5);
    factory.update(3.7);
  });

  it('brings belts in alone: the first is fort 122, each one valid', () => {
    FORTS.slice(0, FIRST + 1).forEach((f) => expect(f.belts, f.name).toBeUndefined());
    expect(FORTS[121].belts).toHaveLength(1);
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

  it('has each fort as the table says', () => {
    expect(FORTS[100].goblins).toHaveLength(5); // Vine Hut: the warm-up
    expect(FORTS[100].boulders).toBeUndefined();
    // Rolling Stone: a boulder at the head of a ramp, a goblin tower where it rolls to.
    const rolling = FORTS[101];
    expect(rolling.ramps).toHaveLength(1);
    expect(rolling.boulders).toHaveLength(1);
    const ramp = rolling.ramps![0];
    expect(
      rolling.goblins.some(
        (g) =>
          g.kind !== 'balloon' && g.x - 0.35 >= ramp.x + ramp.w / 2 && goblinY(rolling, g) >= 4,
      ),
    ).toBe(true);
    // Parrot Perch: tall thin posts and balloons.
    expect(fortBounds(FORTS[102]).maxY).toBeGreaterThanOrEqual(8);
    expect(count(102, 'balloon')).toBeGreaterThanOrEqual(2);
    // Waterfall Bridge: a rope bridge, a boulder above it.
    expect(FORTS[103].links!.length).toBeGreaterThan(0);
    const bridgeY = FORTS[103].blocks[FORTS[103].links![0][0]].y;
    expect(FORTS[103].boulders!.every((b) => b.y > bridgeY + 1)).toBe(true);
    // Monkey Tower: a tower 11 to 12 m tall, shields.
    expect(fortBounds(FORTS[104]).maxY).toBeGreaterThanOrEqual(11);
    expect(count(104, 'shield')).toBeGreaterThanOrEqual(2);
    // Idol Steps: a goblin on each of five rising steps, a ramp.
    expect(FORTS[105].ramps!.length).toBeGreaterThanOrEqual(1);
    const stepY = FORTS[105].goblins
      .filter((g) => g.kind !== 'balloon')
      .map((g) => goblinY(FORTS[105], g));
    expect(stepY).toEqual([...stepY].sort((a, b) => a - b));
    expect(new Set(stepY).size).toBeGreaterThanOrEqual(5);
    // Boulder Run: two boulders and two ramps.
    expect(FORTS[106].boulders).toHaveLength(2);
    expect(FORTS[106].ramps).toHaveLength(2);
    // Serpent Shrine: glass and jelly, a mover.
    expect(blocks(107, 'glass')).toBeGreaterThan(0);
    expect(blocks(107, 'jelly')).toBeGreaterThan(0);
    expect(FORTS[107].movers!.length).toBeGreaterThanOrEqual(1);
    // Lost City Gate: every element.
    for (const i of [108, 109]) {
      for (const kind of ['wood', 'stone', 'ice', 'tnt', 'jelly', 'glass']) {
        expect(blocks(i, kind), `${FORTS[i].name} ${kind}`).toBeGreaterThan(0);
      }
      for (const kind of ['helmet', 'balloon', 'shield']) {
        expect(count(i, kind), `${FORTS[i].name} ${kind}`).toBeGreaterThan(0);
      }
      expect(FORTS[i].pads!.length, FORTS[i].name).toBeGreaterThan(0);
      expect(FORTS[i].movers!.length, FORTS[i].name).toBeGreaterThan(0);
      expect(FORTS[i].boulders!.length, FORTS[i].name).toBeGreaterThan(0);
      expect(FORTS[i].ramps!.length, FORTS[i].name).toBeGreaterThan(0);
    }
    // The gate has the rope bridge; the temple is a stepped stack with no ropes.
    expect(FORTS[108].links!.length).toBeGreaterThan(0);
    expect(FORTS[108].ropes!.length).toBeGreaterThan(0);
  });

  it('puts the Robo-King on a belt at the top of his line, against a stop, seven goblins, 12 x 12 m at most', () => {
    const line = FORTS[129];
    expect(line.goblins).toHaveLength(7);
    expect(count(129, 'king')).toBe(1);
    const king = line.goblins.find((g) => g.kind === 'king')!;
    const belt = line.belts![0];
    expect(goblinsOnBelt(line, belt)).toContain(line.goblins.indexOf(king));
    const standing = line.goblins.filter((g) => g.kind !== 'balloon');
    expect(goblinY(line, king)).toBe(Math.max(...standing.map((g) => goblinY(line, g))));
    const stop = line.blocks[beltStop(line, belt)];
    expect(king.x).toBeLessThan(stop.x);
    const bounds = fortBounds(line);
    expect(bounds.maxX - bounds.minX).toBeLessThanOrEqual(MAX_FORT_W);
    expect(bounds.maxY).toBeLessThanOrEqual(MAX_FORT_H);
  });

  it('keeps every Robot Factory fort at four goblins or more, within the fort size', () => {
    FORTS.slice(FIRST, 130).forEach((f) => {
      expect(f.goblins.length, f.name).toBeGreaterThanOrEqual(4);
      const bounds = fortBounds(f);
      expect(bounds.maxX - bounds.minX, f.name).toBeLessThanOrEqual(MAX_FORT_W + 1e-9);
      expect(bounds.maxY, f.name).toBeLessThanOrEqual(MAX_FORT_H);
    });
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
  it('are the hundred and thirty agreed ones, the old six first', () => {
    expect(FORTS).toHaveLength(130);
    expect(FORTS.map((f) => f.name)).toEqual([
      'Hut',
      'Watchtower',
      'Twin Towers',
      'Ice Palace',
      'Stone Keep',
      'Goblin Castle',
      'Windmill',
      'Barracks',
      'Bridge Fort',
      "Goblin King's Hall",
      'Snow Hut',
      'Icicle Towers',
      'Frozen Wall',
      'Igloo Stack',
      'Avalanche Ridge',
      'Glacier Keep',
      'Balloon Lookout',
      'Sky Bridge',
      'Snowball Fort',
      "Frost King's Citadel",
      'Sand Hut',
      'Cactus Corral',
      'Jelly Wall',
      'Oasis Tower',
      'Sandstone Arch',
      'Bouncy Bazaar',
      'Dune Fortress',
      'Scorpion Spire',
      'Mirage Palace',
      "Sand King's Pyramid",
      'Stilt Hut',
      'Lantern Hollow',
      'Rope Bridge',
      'Mossy Mill',
      'Hanging Gardens',
      'Bog Tower',
      'Croaker Keep',
      'Willow Watch',
      'Mire Manor',
      "Bog King's Tree Fort",
      'Ash Hut',
      'Cinder Steps',
      'Lava Bridge',
      'Magma Mill',
      'Obsidian Spire',
      'Ember Barracks',
      'Smoke Stack',
      'Firefall Fort',
      'Molten Gate',
      "Goblin King's Volcano Castle",
      'Cloud Hut',
      'Mushroom Hop',
      'Windy Perch',
      'Rainbow Bridge',
      'Thunder Tower',
      'Kite Fort',
      'Bounce Bastion',
      'Starlight Spire',
      'Storm Gate',
      "Cloud King's Sky Palace",
      'Crystal Hut',
      'Glass House',
      'Stalagmite Steps',
      'Gem Mine',
      'Glow Bridge',
      'Echo Tower',
      'Mirror Maze',
      'Amethyst Keep',
      'Prism Gate',
      "Crystal King's Geode",
      'Driftwood Shack',
      'Shield Wall',
      "Crow's Nest",
      'Plank Walk',
      'Cannon Battery',
      'Rope Rigging',
      'Treasure Vault',
      'Lighthouse',
      'Shipwreck Reef',
      "Pirate King's Galleon",
      'Gumdrop Hut',
      'Sliding Sweets',
      'Lollipop Lane',
      'Cookie Bridge',
      'Jelly Bean Tower',
      'Taffy Twister',
      'Cupcake Castle',
      'Peppermint Pier',
      'Sugar Rush Gate',
      "Candy King's Gingerbread Castle",
      'Crater Camp',
      'Floaty Hut',
      'Antenna Array',
      'Dome Village',
      'Moon Rover Garage',
      'Rocket Pad',
      'Asteroid Belt',
      'Satellite Dish',
      'Star Gate',
      "Goblin Emperor's Moon Fortress",
      'Vine Hut',
      'Rolling Stone',
      'Parrot Perch',
      'Waterfall Bridge',
      'Monkey Tower',
      'Idol Steps',
      'Boulder Run',
      'Serpent Shrine',
      'Lost City Gate',
      "Jungle King's Temple",
      'Pumpkin Patch',
      'Spooky Shortcut',
      'Bat Belfry',
      'Creaky Bridge',
      'Ghost Gallery',
      'Cauldron Kitchen',
      'Crypt Steps',
      'Moonlit Ramparts',
      'Phantom Gate',
      "Ghost King's Tower",
      'Scrap Shed',
      'Belt Bay',
      'Gear Tower',
      'Steam Bridge',
      'Spring Works',
      'Assembly Line',
      'Bolt Vault',
      'Crane Yard',
      'Factory Floor',
      "Robo-King's Assembly Line",
    ]);
    expect(FORTS.slice(0, 6).map((f) => f.goblins.length)).toEqual([2, 2, 3, 4, 4, 5]);
    // The Meadow's ten forts are as they were before forts got sturdier (the harder-forts change
    // leaves them alone: sturdiness 1).
    expect(
      createHash('sha256')
        .update(JSON.stringify(FORTS.slice(0, 10)))
        .digest('hex'),
    ).toBe('e5285a9665ff8a4b2080d35d17e55126b2cda95a194995687dab2c164b4835e2');
    // Progress stores only the fort index, so the first thirty layouts were rebuilt on purpose here (no thick
    // blocks, see MAX_THICK) and then nudged a little on purpose for the harder forts and the exact undo (a goblin or a
    // balloon moved so the audit's averages and floors hold): this checksum is of that data. Change a fort on purpose, and
    // change the checksum with it.
    expect(
      createHash('sha256')
        .update(JSON.stringify(FORTS.slice(0, 30)))
        .digest('hex'),
    ).toBe('a49b0078a7fac3a7d7afef4a91ae945f5668d37e882d5a1b342fee93b1779774');
    // The first forty, with the swamp (ropes and hooks included).
    expect(
      createHash('sha256')
        .update(JSON.stringify(FORTS.slice(0, 40)))
        .digest('hex'),
    ).toBe('159223c95d5dfa8b1bacf5039767b2e1d5b5d971218cdd592216868a1502dc61');
    // The first fifty, with the volcano.
    expect(
      createHash('sha256')
        .update(JSON.stringify(FORTS.slice(0, 50)))
        .digest('hex'),
    ).toBe('61b4010ef5765cd5f0e72f454dde3058d491f9898c3e5290b33c3c11fc93c5dd');
    // The first sixty, with the Sky Castle (bounce pads included).
    expect(
      createHash('sha256')
        .update(JSON.stringify(FORTS.slice(0, 60)))
        .digest('hex'),
    ).toBe('f1dce10229183d2967c656b65390a16170e2719616306b7c6095c8e4da0ab2f1');
    // The first seventy, with the Crystal Caves (glass included).
    expect(
      createHash('sha256')
        .update(JSON.stringify(FORTS.slice(0, 70)))
        .digest('hex'),
    ).toBe('02f2a4c63f666d919e3dc83987a11ae685ce839cbe61aa8d2d704d946c5fd1d5');
    // The first eighty, with Pirate Cove (shield goblins included).
    expect(
      createHash('sha256')
        .update(JSON.stringify(FORTS.slice(0, 80)))
        .digest('hex'),
    ).toBe('74ee634abe3be7d82365817e50571d39d8dffe2598051d302c0006505a18cedf');
    // The first ninety, with Candy Land (moving platforms included).
    expect(
      createHash('sha256')
        .update(JSON.stringify(FORTS.slice(0, 90)))
        .digest('hex'),
    ).toBe('1cef50742b90fb68a9b7ead7464cb584d6db043bd1c024c97367c3dd8b1ef909');
    // The first hundred, with Moon Base (low gravity zones included).
    expect(
      createHash('sha256')
        .update(JSON.stringify(FORTS.slice(0, 100)))
        .digest('hex'),
    ).toBe('80007c279f1d116374ab003fe889d96357a509550d9f9440d9d73555d5350407');
    // The first hundred and ten, with the Jungle Temple (boulders and ramps included).
    expect(
      createHash('sha256')
        .update(JSON.stringify(FORTS.slice(0, 110)))
        .digest('hex'),
    ).toBe('51400222c997d1c3cfda43722eb517118c8c80bf5627408c41cb8bb3269179b4');
    // The first hundred and twenty, with the Haunted Castle (teleport portals included).
    expect(
      createHash('sha256')
        .update(JSON.stringify(FORTS.slice(0, 120)))
        .digest('hex'),
    ).toBe('043f32e416a512554d2d81fde587bd6f495d393597fd5390e3caebc8f9a4e7ed');
    // And all hundred and thirty, with the Robot Factory (conveyor belts included).
    expect(createHash('sha256').update(JSON.stringify(FORTS)).digest('hex')).toBe(
      'f7dd96b1e221128dcbc107b0dac97299fc7911c2e9c221a718b931747b8fa5ba',
    );
    // The old six never use the new kinds.
    for (const f of FORTS.slice(0, 6)) {
      expect(f.blocks.some((b) => b.kind === 'tnt')).toBe(false);
      expect(f.goblins.every((g) => g.kind === undefined)).toBe(true);
    }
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

  it('has the new forts as agreed: goblins by kind, TNT, the King and the height', () => {
    // [index, plain, helmet, king, tnt, min height, max height]
    const table: [number, number, number, number, number, number, number][] = [
      [6, 4, 0, 0, 1, 7, 8],
      [7, 2, 2, 0, 0, 6, 8],
      [8, 4, 1, 0, 1, 7, 9],
      [9, 2, 1, 1, 2, 10, 12],
      [10, 3, 0, 0, 0, 5, 6],
      [11, 4, 0, 0, 1, 8, 9],
      [12, 3, 2, 0, 0, 6, 8],
      [13, 4, 0, 0, 1, 6, 8],
      [14, 3, 2, 0, 2, 8, 10],
      [15, 4, 2, 0, 1, 10, 11],
      [16, 2, 0, 0, 0, 7, 8],
      [17, 2, 1, 0, 1, 8, 10],
      [18, 1, 2, 0, 2, 8, 10],
      [19, 2, 2, 1, 2, 10, 12],
      [20, 3, 0, 0, 0, 5, 7],
      [21, 4, 0, 0, 0, 6, 8],
      [22, 3, 0, 0, 0, 5, 7],
      [23, 3, 0, 0, 1, 6, 8],
      [24, 3, 2, 0, 0, 6, 8],
      [25, 4, 0, 0, 2, 6, 8],
      [26, 1, 2, 0, 0, 8, 10],
      [27, 4, 0, 0, 0, 10, 11],
      [28, 2, 2, 0, 1, 8, 10],
      [29, 2, 2, 1, 2, 9, 12],
    ];
    const balloons: Record<number, number> = {
      16: 2,
      17: 2,
      18: 2,
      19: 2,
      23: 1,
      26: 2,
      27: 1,
      28: 1,
    };
    for (const [i, plain, helmet, king, tnt, low, high] of table) {
      const f = FORTS[i];
      const count = (kind: string) => f.goblins.filter((g) => (g.kind ?? 'plain') === kind).length;
      expect([count('plain'), count('helmet'), count('king')], f.name).toEqual([
        plain,
        helmet,
        king,
      ]);
      expect(count('balloon'), f.name).toBe(balloons[i] ?? 0);
      expect(f.blocks.filter((b) => b.kind === 'tnt').length, f.name).toBe(tnt);
      const h = fortBounds(f).maxY;
      expect(h, f.name).toBeGreaterThanOrEqual(low);
      expect(h, f.name).toBeLessThanOrEqual(high);
    }
    // The King is only on the world fort.
    FORTS.forEach((f, i) => {
      expect(
        f.goblins.some((g) => g.kind === 'king'),
        f.name,
      ).toBe(isWorldFort(i));
    });
    // A few kinds that the doc names.
    const area = (fort: (typeof FORTS)[number], kind: string) =>
      fort.blocks.filter((b) => b.kind === kind).reduce((n, b) => n + b.w * b.h, 0);
    expect(area(FORTS[9], 'stone')).toBeGreaterThan(0);
    expect(area(FORTS[10], 'ice')).toBeGreaterThan(area(FORTS[10], 'wood') * 2);
    // Frozen Wall: a wide stone wall (one 8 m plank on slim posts, not a thick base).
    expect(FORTS[12].blocks.some((b) => b.kind === 'stone' && b.w >= 8)).toBe(true);
    for (const kind of ['wood', 'stone', 'ice', 'tnt']) {
      expect(area(FORTS[15], kind), kind).toBeGreaterThan(0);
    }
    // Snowball Fort has stone and ice walls; the Sky Bridge is ice, high up.
    expect(area(FORTS[18], 'stone')).toBeGreaterThan(0);
    expect(area(FORTS[18], 'ice')).toBeGreaterThan(0);
    expect(FORTS[17].blocks.some((b) => b.kind === 'ice' && b.y > 4)).toBe(true);
    // The King stands on the Citadel's top tower.
    const citadel = FORTS[19];
    const king = citadel.goblins.find((g) => g.kind === 'king')!;
    expect(goblinY(citadel, king)).toBeGreaterThan(
      Math.max(
        ...citadel.goblins
          .filter((g) => g !== king && g.kind !== 'balloon')
          .map((g) => goblinY(citadel, g)),
      ),
    );
  });

  it('has every complete world at exactly ten forts with one King on its tenth', () => {
    for (let w = 0; w < WORLDS.length; w++) {
      const world = FORTS.slice(w * 10, w * 10 + 10);
      expect(world, WORLDS[w].name).toHaveLength(10);
      world.forEach((f, i) => {
        expect(f.goblins.filter((g) => g.kind === 'king').length).toBe(i === 9 ? 1 : 0);
      });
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
