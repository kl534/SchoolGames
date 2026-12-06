import { describe, expect, it } from 'vitest';
import {
  BLOCK_DEPTH,
  FORT_X,
  FORTS,
  GOBLIN_H,
  GOBLIN_W,
  fortBounds,
  goblinY,
  type BlockSpec,
} from '../src/games/goblin-siege/forts';
import {
  aimFromDrag,
  CALL_LINES,
  callFor,
  flightTime,
  launchVelocity,
  LAUNCH_POINT,
  MAX_ANGLE,
  MAX_SPEED,
  MIN_ANGLE,
  MIN_SPEED,
  nextFort,
  outcomeLine,
  pathPoint,
  PREVIEW_DOTS,
  previewPath,
  pullFull,
  worldStartSpeech,
  type ShotOutcome,
} from '../src/games/goblin-siege/rules';
import { isWorldFort, isWorldStart, WORLDS, worldOf } from '../src/games/goblin-siege/worlds';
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
    expect(worldStartSpeech(0)).toBe('World 1: Meadow!');
    expect(worldStartSpeech(4)).toBe('World 5: Volcano!');
  });
});

describe('worlds', () => {
  it('has the five names in order', () => {
    expect(WORLDS.map((w) => w.name)).toEqual([
      'Meadow',
      'Snowy Peaks',
      'Desert Dunes',
      'Spooky Swamp',
      'Volcano',
    ]);
    expect(WORLDS.filter((w) => w.snow).map((w) => w.name)).toEqual(['Snowy Peaks']);
  });

  it('groups forts in tens', () => {
    expect([0, 9, 10, 15, 49].map(worldOf)).toEqual([0, 0, 1, 1, 4]);
    expect([0, 9, 10, 15, 49].map(isWorldFort)).toEqual([false, true, false, false, true]);
    expect([0, 9, 10, 15, 49].map(isWorldStart)).toEqual([true, false, true, false, false]);
  });
});

describe('nextFort', () => {
  it('goes in order and the last built fort loops to the first', () => {
    expect(nextFort(0, 16)).toBe(1);
    expect(nextFort(9, 16)).toBe(10);
    expect(nextFort(15, 16)).toBe(0);
  });

  it('stays in range for any count', () => {
    for (let count = 1; count <= 50; count++) {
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
  it('are the six agreed ones', () => {
    expect(FORTS.map((f) => [f.name, f.goblins.length])).toEqual([
      ['Hut', 2],
      ['Watchtower', 2],
      ['Twin Towers', 3],
      ['Ice Palace', 4],
      ['Stone Keep', 4],
      ['Goblin Castle', 5],
    ]);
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

    it('rests every block on the ground or on a block it overlaps by 0.2 m', () => {
      for (const b of fort.blocks) {
        const bottom = b.y - b.h / 2;
        const onGround = Math.abs(bottom) < EPS;
        const onBlock = fort.blocks.some(
          (o) => o !== b && Math.abs(ys(o)[1] - bottom) < EPS && overlap(xs(o), xs(b)) >= 0.2 - EPS,
        );
        expect(onGround || onBlock, `block at ${b.x},${b.y}`).toBe(true);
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
      for (const g of fort.goblins) {
        const y = goblinY(fort, g) - GOBLIN_H / 2;
        expect(y).toBeGreaterThanOrEqual(1.5 - EPS);
        const support = fort.blocks.filter(
          (b) =>
            Math.abs(b.y + b.h / 2 - y) < EPS &&
            Math.abs(g.x - b.x) <= b.w / 2 - GOBLIN_W / 2 + EPS,
        );
        expect(support.length, `goblin at ${g.x}`).toBeGreaterThan(0);
        // Nothing sits inside the goblin.
        for (const b of fort.blocks) {
          const inside =
            overlap([g.x - GOBLIN_W / 2, g.x + GOBLIN_W / 2], xs(b)) > EPS &&
            overlap([y, y + GOBLIN_H], ys(b)) > EPS;
          expect(inside).toBe(false);
        }
      }
      fort.goblins.forEach((a, n) => {
        fort.goblins.slice(n + 1).forEach((b) => {
          expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(0.9 - EPS);
        });
      });
    });

    it('is at most 9 m wide and 9 m tall and uses two kinds of block', () => {
      const b = fortBounds(fort);
      expect(b.maxX - b.minX).toBeLessThanOrEqual(9);
      expect(b.maxY).toBeLessThanOrEqual(9);
      expect(new Set(fort.blocks.map((k) => k.kind)).size).toBeGreaterThanOrEqual(2);
    });
  });

  it('get taller, and Goblin Castle is the tallest', () => {
    const heights = FORTS.map((f) => fortBounds(f).maxY);
    heights.slice(1).forEach((h, i) => expect(h).toBeGreaterThanOrEqual(heights[i] - 0.3));
    expect(Math.max(...heights)).toBe(heights[5]);
    expect(heights[5]).toBeGreaterThan(heights[0] + 3);
  });

  it('lean on ice in the Ice Palace and on stone in the Stone Keep', () => {
    const area = (fort: (typeof FORTS)[number]) => {
      const total = { wood: 0, stone: 0, ice: 0 };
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
