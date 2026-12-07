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
import { FORTS_PER_WORLD, WORLDS } from '../src/games/goblin-siege/worlds';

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

  it('gives goblins plus four rocks, the King counting two', () => {
    expect(shotBudget({ name: 'x', blocks: [], goblins: [{ x: 0 }, { x: 2 }] })).toBe(6);
    expect(shotBudget({ name: 'x', blocks: [], goblins: [{ x: 0 }, { x: 2, kind: 'king' }] })).toBe(
      7,
    );
    expect(shotBudget(FORTS[0])).toBe(6);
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
    expect(auditFort(FORTS[0], 1)).toEqual(auditFort(FORTS[0], 1));
  });

  it('does not touch the real fort data', () => {
    const copy = JSON.stringify(FORTS[0]);
    auditFort(FORTS[0], 1);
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
      const result = auditFort(fort, seed);
      used.set(`${i}:${seed}`, result.shots);
      const report = `${name} (index ${i}, seed ${seed}) took ${result.shots} of ${shotBudget(fort)} rocks, stuck at ${result.stuckAt}\n${result.log.join('\n')}`;
      expect(result.stuckAt, report).toBeNull();
      expect(result.cleared, report).toBe(true);
      expect(result.shots, report).toBeLessThanOrEqual(shotBudget(fort));
    },
  );
});

describe('the Sky Castle needs a few rocks', () => {
  // Like the Volcano, no fort is a one-rock fort: forts 51 to 60 average at least 3 rocks (over
  // seeds 1 to 3). It reads what the full run above recorded, so it only runs in full mode.
  it.runIf(FULL)('takes the sloppy player 3 rocks or more a fort on average', () => {
    const shots = [...used]
      .filter(([key]) => Number(key.split(':')[0]) >= 50 && Number(key.split(':')[0]) < 60)
      .map(([, n]) => n);
    expect(shots).toHaveLength(30);
    const average = shots.reduce((a, b) => a + b, 0) / shots.length;
    expect(average, `rocks per run ${shots.join(' ')}`).toBeGreaterThanOrEqual(3);
  });
});

describe('the Crystal Caves need a few rocks', () => {
  // Forts 61 to 70 average at least 3.2 rocks (over seeds 1 to 3) and no fort averages under 2:
  // glass must not turn a fort into a one-rock fort. It reads what the full run above recorded.
  const caves = (seed?: number) =>
    [...used]
      .filter(([key]) => {
        const [i, s] = key.split(':').map(Number);
        return i >= 60 && (seed === undefined || s === seed);
      })
      .map(([, n]) => n);

  it.runIf(FULL)('takes the sloppy player 3.2 rocks or more a fort on average', () => {
    const shots = caves();
    expect(shots).toHaveLength(30);
    const average = shots.reduce((a, b) => a + b, 0) / shots.length;
    expect(average, `rocks per run ${shots.join(' ')}`).toBeGreaterThanOrEqual(3.2);
  });

  it.runIf(FULL)('takes no single fort under 2 rocks on average', () => {
    for (let i = 60; i < 70; i++) {
      const shots = [1, 2, 3].map((seed) => used.get(`${i}:${seed}`)!);
      const average = shots.reduce((a, b) => a + b, 0) / shots.length;
      expect(average, `${FORTS[i].name}: ${shots.join(' ')}`).toBeGreaterThanOrEqual(2);
    }
  });
});
