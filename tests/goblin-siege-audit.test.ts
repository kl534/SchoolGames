import { describe, expect, it } from 'vitest';
import { FULL } from './helpers/full';
import { FORTS } from '../src/games/goblin-siege/forts';
import {
  AUDIT_ANGLES,
  AUDIT_POWERS,
  auditFort,
  mulberry32,
  progressScore,
  shotBudget,
} from '../src/games/goblin-siege/audit';
import { FORTS_PER_WORLD, WORLDS, worldOf } from '../src/games/goblin-siege/worlds';
import { AUDIT_BASELINE } from './goblin-siege-baseline';

const none = {
  goblinsOut: 0,
  helmetsOff: 0,
  kingHits: 0,
  balloonsPopped: 0,
  ropesSnapped: 0,
  blasts: 0,
};

describe('the audit rules', () => {
  it('scores 10 a goblin, 3 a helmet, King hit, balloon or rope snap, 1 a blast', () => {
    expect(progressScore(none, none)).toBe(0);
    expect(progressScore(none, { ...none, goblinsOut: 2 })).toBe(20);
    expect(progressScore(none, { ...none, helmetsOff: 1 })).toBe(3);
    expect(progressScore(none, { ...none, kingHits: 1 })).toBe(3);
    expect(progressScore(none, { ...none, balloonsPopped: 1 })).toBe(3);
    expect(progressScore(none, { ...none, ropesSnapped: 1 })).toBe(3);
    expect(progressScore(none, { ...none, blasts: 2 })).toBe(2);
    expect(
      progressScore(
        { ...none, goblinsOut: 1, blasts: 1 },
        {
          goblinsOut: 2,
          helmetsOff: 1,
          kingHits: 1,
          balloonsPopped: 1,
          ropesSnapped: 1,
          blasts: 2,
        },
      ),
    ).toBe(10 + 12 + 1);
  });

  it('gives goblins plus four rocks plus the world number, the King counting two', () => {
    const two = { name: 'x', blocks: [], goblins: [{ x: 0 }, { x: 2 }] };
    const king = { name: 'x', blocks: [], goblins: [{ x: 0 }, { x: 2, kind: 'king' as const }] };
    expect(shotBudget(two, 0)).toBe(6);
    expect(shotBudget(two, 9)).toBe(6);
    expect(shotBudget(two, 10)).toBe(7);
    expect(shotBudget(two, 69)).toBe(12);
    expect(shotBudget(two, 79)).toBe(13);
    expect(shotBudget(two, 89)).toBe(14);
    expect(shotBudget(two, 99)).toBe(15);
    expect(shotBudget(king, 0)).toBe(7);
    expect(shotBudget(FORTS[0], 0)).toBe(6);
  });

  it('tries 56 aims', () => {
    expect(AUDIT_ANGLES.length * AUDIT_POWERS.length).toBe(56);
  });

  it('has a repeatable random generator', () => {
    const a = mulberry32(7);
    const b = mulberry32(7);
    const first = [a(), a(), a()];
    expect(first).toEqual([b(), b(), b()]);
    expect(first.every((n) => n >= 0 && n < 1)).toBe(true);
    expect(mulberry32(8)()).not.toBe(first[0]);
  });

  it('is repeatable: the same fort and seed give the same log', { timeout: 300_000 }, () => {
    expect(auditFort(FORTS[0], 1, 0)).toEqual(auditFort(FORTS[0], 1, 0));
  });

  it('does not touch the real fort data', () => {
    const copy = JSON.stringify(FORTS[0]);
    auditFort(FORTS[0], 1, 0);
    expect(JSON.stringify(FORTS[0])).toBe(copy);
  });
});

/** Rocks the sloppy player used, by fort index and seed (for the Sky Castle average below). */
const used = new Map<string, number>();

describe('every fort can be cleared with sloppy shots', () => {
  // Quick: fort 9 (the owner's bug) and one random fort per world; full: all of them, three seeds.
  const picks: number[] = [8];
  for (let w = 0; w < WORLDS.length; w++) {
    const first = w * FORTS_PER_WORLD;
    if (first >= FORTS.length) break;
    const last = Math.min(FORTS.length, first + FORTS_PER_WORLD);
    picks.push(first + Math.floor(Math.random() * (last - first)));
  }
  const forts = FULL ? FORTS.map((_, i) => i) : [...new Set(picks)];
  const seeds = FULL ? [1, 2, 3] : [1];
  const cases = forts.flatMap((i) => seeds.map((seed) => [i, FORTS[i].name, seed] as const));

  it.each(cases)(
    'fort %i (%s), seed %i, is cleared within its rocks and never stuck',
    { timeout: 900_000 },
    (i, name, seed) => {
      const fort = FORTS[i];
      const result = auditFort(fort, seed, i);
      used.set(`${i}:${seed}`, result.shots);
      const report = `${name} (index ${i}, seed ${seed}) took ${result.shots} of ${shotBudget(fort, i)} rocks, stuck at ${result.stuckAt}\n${result.log.join('\n')}`;
      expect(result.stuckAt, report).toBeNull();
      expect(result.cleared, report).toBe(true);
      expect(result.shots, report).toBeLessThanOrEqual(shotBudget(fort, i));
    },
  );
});

describe('each world is a little harder than the last', () => {
  // Reads what the full run above recorded, so it only runs in full mode. The baseline is what the
  // same audit measured on main before forts got sturdier (`AUDIT_BASELINE`, average of 3 seeds).
  const average = (i: number) =>
    [1, 2, 3].map((s) => used.get(`${i}:${s}`)!).reduce((a, b) => a + b) / 3;
  const worldForts = (w: number) =>
    Array.from({ length: FORTS_PER_WORLD }, (_, n) => w * FORTS_PER_WORLD + n);

  it('has a baseline for every fort', () => {
    expect(Object.keys(AUDIT_BASELINE)).toHaveLength(FORTS.length);
    FORTS.forEach((_, i) => expect(AUDIT_BASELINE[i], `fort ${i}`).toBeGreaterThanOrEqual(1));
  });

  // Pirate Cove, Candy Land and Moon Base (world indexes 7 to 9) have no old baseline: they have their own tests below.
  it.runIf(FULL).each(WORLDS.slice(0, 7).map((w, i) => [i, w.name] as const))(
    'world %i (%s) averages its baseline plus 2 x world / 6 rocks, less 0.3',
    (w) => {
      const ids = worldForts(w);
      const baseline = ids.reduce((a, i) => a + AUDIT_BASELINE[i], 0) / ids.length;
      const now = ids.reduce((a, i) => a + average(i), 0) / ids.length;
      const rocks = ids.map((i) => `${i}: ${average(i).toFixed(2)} (was ${AUDIT_BASELINE[i]})`);
      expect(now, rocks.join(', ')).toBeGreaterThanOrEqual(baseline + (2 * w) / 6 - 0.3);
    },
  );

  it.runIf(FULL)('takes no fort in worlds 2 to 7 fewer rocks than it did on main', () => {
    for (let i = FORTS_PER_WORLD; i < 7 * FORTS_PER_WORLD; i++) {
      expect(average(i), `${FORTS[i].name} (index ${i})`).toBeGreaterThanOrEqual(
        AUDIT_BASELINE[i] - 1e-3,
      );
    }
  });

  it.runIf(FULL)('keeps the Meadow within 0.5 rocks of its baseline', () => {
    const ids = worldForts(0);
    const baseline = ids.reduce((a, i) => a + AUDIT_BASELINE[i], 0) / ids.length;
    const now = ids.reduce((a, i) => a + average(i), 0) / ids.length;
    expect(Math.abs(now - baseline)).toBeLessThanOrEqual(0.5);
  });

  it('gives each later world a higher sturdiness, and the Meadow 1', () => {
    expect(WORLDS[0].sturdiness).toBe(1);
    for (let w = 1; w < WORLDS.length; w++) {
      expect(WORLDS[w].sturdiness, WORLDS[w].name).toBeGreaterThan(WORLDS[w - 1].sturdiness);
    }
    expect(worldOf(79)).toBe(7);
    expect(WORLDS[7].sturdiness).toBe(2.0);
    expect(worldOf(89)).toBe(8);
    expect(WORLDS[8].sturdiness).toBe(2.1);
    expect(worldOf(99)).toBe(9);
    expect(WORLDS[9].sturdiness).toBe(2.2);
  });
});

describe('Pirate Cove needs the most rocks yet', () => {
  // Forts 71 to 80 average at least 5.5 rocks (over seeds 1 to 3) and no fort averages under 3:
  // shield goblins must not make a fort easier. It reads what the full run above recorded.
  const pirate = () =>
    [...used]
      .filter(([key]) => Number(key.split(':')[0]) >= 70 && Number(key.split(':')[0]) < 80)
      .map(([, n]) => n);

  it.runIf(FULL)('takes the sloppy player 5.5 rocks or more a fort on average', () => {
    const shots = pirate();
    expect(shots).toHaveLength(30);
    const average = shots.reduce((a, b) => a + b, 0) / shots.length;
    expect(average, `rocks per run ${shots.join(' ')}`).toBeGreaterThanOrEqual(5.5);
  });

  it.runIf(FULL)('takes no single fort under 3 rocks on average', () => {
    for (let i = 70; i < 80; i++) {
      const shots = [1, 2, 3].map((seed) => used.get(`${i}:${seed}`)!);
      const average = shots.reduce((a, b) => a + b, 0) / shots.length;
      expect(average, `${FORTS[i].name}: ${shots.join(' ')}`).toBeGreaterThanOrEqual(3);
    }
  });

  it.runIf(FULL)('keeps every fort at or over its measured baseline', () => {
    for (let i = 70; i < 80; i++) {
      const shots = [1, 2, 3].map((seed) => used.get(`${i}:${seed}`)!);
      const average = shots.reduce((a, b) => a + b, 0) / shots.length;
      expect(average, FORTS[i].name).toBeGreaterThanOrEqual(AUDIT_BASELINE[i] - 1e-3);
    }
  });
});

describe('Candy Land needs the most rocks yet', () => {
  // Forts 81 to 90 average at least 5.8 rocks (over seeds 1 to 3) and no fort averages under 3:
  // moving platforms must not make a fort easier. It reads what the full run above recorded.
  const candy = () =>
    [...used]
      .filter(([key]) => Number(key.split(':')[0]) >= 80 && Number(key.split(':')[0]) < 90)
      .map(([, n]) => n);

  it.runIf(FULL)('takes the sloppy player 5.8 rocks or more a fort on average', () => {
    const shots = candy();
    expect(shots).toHaveLength(30);
    const average = shots.reduce((a, b) => a + b, 0) / shots.length;
    expect(average, `rocks per run ${shots.join(' ')}`).toBeGreaterThanOrEqual(5.8);
  });

  it.runIf(FULL)('takes no single fort under 3 rocks on average', () => {
    for (let i = 80; i < 90; i++) {
      const shots = [1, 2, 3].map((seed) => used.get(`${i}:${seed}`)!);
      const average = shots.reduce((a, b) => a + b, 0) / shots.length;
      expect(average, `${FORTS[i].name}: ${shots.join(' ')}`).toBeGreaterThanOrEqual(3);
    }
  });

  it.runIf(FULL)('keeps every fort at or over its measured baseline', () => {
    for (let i = 80; i < 90; i++) {
      const shots = [1, 2, 3].map((seed) => used.get(`${i}:${seed}`)!);
      const average = shots.reduce((a, b) => a + b, 0) / shots.length;
      expect(average, FORTS[i].name).toBeGreaterThanOrEqual(AUDIT_BASELINE[i] - 1e-3);
    }
  });
});

describe('Moon Base needs the most rocks yet', () => {
  // Forts 91 to 100 average at least 7.4 rocks (over seeds 1 to 3) and no fort averages under 4:
  // low gravity zones must not make a fort easier. It reads what the full run above recorded.
  const moon = () =>
    [...used]
      .filter(([key]) => Number(key.split(':')[0]) >= 90 && Number(key.split(':')[0]) < 100)
      .map(([, n]) => n);

  it.runIf(FULL)('takes the sloppy player 7.4 rocks or more a fort on average', () => {
    const shots = moon();
    expect(shots).toHaveLength(30);
    const average = shots.reduce((a, b) => a + b, 0) / shots.length;
    expect(average, `rocks per run ${shots.join(' ')}`).toBeGreaterThanOrEqual(7.4);
  });

  it.runIf(FULL)('takes no single fort under 4 rocks on average', () => {
    for (let i = 90; i < 100; i++) {
      const shots = [1, 2, 3].map((seed) => used.get(`${i}:${seed}`)!);
      const average = shots.reduce((a, b) => a + b, 0) / shots.length;
      expect(average, `${FORTS[i].name}: ${shots.join(' ')}`).toBeGreaterThanOrEqual(4);
    }
  });

  it.runIf(FULL)('keeps every fort at or over its measured baseline', () => {
    for (let i = 90; i < 100; i++) {
      const shots = [1, 2, 3].map((seed) => used.get(`${i}:${seed}`)!);
      const average = shots.reduce((a, b) => a + b, 0) / shots.length;
      expect(average, FORTS[i].name).toBeGreaterThanOrEqual(AUDIT_BASELINE[i] - 1e-3);
    }
  });
});
