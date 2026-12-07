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
import { FORTS_PER_WORLD } from '../src/games/goblin-siege/worlds';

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

describe('every fort can be cleared with sloppy shots', () => {
  // Quick: fort 9 (the owner's bug) and one random fort per world; full: all of them, three seeds.
  const picks: number[] = [8];
  for (let w = 0; w < 5; w++) {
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
      const report = `${name} (index ${i}, seed ${seed}) took ${result.shots} of ${shotBudget(fort)} rocks, stuck at ${result.stuckAt}\n${result.log.join('\n')}`;
      expect(result.stuckAt, report).toBeNull();
      expect(result.cleared, report).toBe(true);
      expect(result.shots, report).toBeLessThanOrEqual(shotBudget(fort));
    },
  );
});
