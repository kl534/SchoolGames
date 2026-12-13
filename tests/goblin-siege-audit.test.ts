import { describe, expect, it } from 'vitest';
import { FULL, runs } from './helpers/full';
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
import { AUDIT_BASELINE, AUDIT_FLOOR } from './goblin-siege-baseline';
import { DIFFICULTY, NEXT_WORLD_MIN_FORT, NEXT_WORLD_STEP } from './goblin-siege-difficulty';
import { AUDIT_SEEDS, loadSaved, staleForts } from './goblin-siege-audit-cache';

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

const saved = loadSaved();

/** Rocks the sloppy player used, by fort index and seed, from the saved results. */
const used = new Map<string, number>();
for (const entry of saved?.forts ?? []) {
  for (const [seed, r] of Object.entries(entry.seeds)) used.set(`${entry.index}:${seed}`, r.shots);
}

const worldForts = (w: number) =>
  Array.from({ length: FORTS_PER_WORLD }, (_, n) => w * FORTS_PER_WORLD + n);

describe('the saved fort audit', () => {
  it('is fresh: the physics and every fort match what was audited', () => {
    const stale = staleForts(saved);
    expect(
      stale.length,
      `The fort audit results are out of date (${stale.length} forts changed or the physics changed). Run \`npm run audit\` and commit tests/goblin-siege-audit-results.json.`,
    ).toBe(0);
    expect(saved?.forts).toHaveLength(FORTS.length);
  });

  it('has every fort cleared within its rocks and never stuck, seeds 1 to 3', () => {
    for (const entry of saved?.forts ?? []) {
      for (const seed of AUDIT_SEEDS) {
        const r = entry.seeds[seed];
        const report = `${entry.name} (index ${entry.index}, seed ${seed}) took ${r?.shots} of ${shotBudget(FORTS[entry.index], entry.index)} rocks, stuck at ${r?.stuckAt}`;
        expect(r, report).toBeDefined();
        expect(r.stuckAt, report).toBeNull();
        expect(r.cleared, report).toBe(true);
        expect(r.shots, report).toBeLessThanOrEqual(shotBudget(FORTS[entry.index], entry.index));
      }
    }
  });

  // The finishable sample. Full (CI): 4 random forts x 1 seed, quick: 1 fort. AUDIT_SAMPLE=3,40 pins the forts and
  // AUDIT_ALL=1 (with FULL_TESTS=1) re-plays every fort and seed.
  const pinned = (process.env.AUDIT_SAMPLE ?? '')
    .split(',')
    .filter(Boolean)
    .map(Number)
    .filter((n) => Number.isInteger(n) && n >= 0 && n < FORTS.length);
  const everything = Boolean(process.env.AUDIT_ALL) && FULL;
  const sample = everything
    ? FORTS.map((_, i) => i)
    : pinned.length
      ? pinned
      : Array.from({ length: runs(4, 1) }, () => Math.floor(Math.random() * FORTS.length));
  const seeds = everything ? [...AUDIT_SEEDS] : [1 + Math.floor(Math.random() * 3)];
  const cases = [...new Set(sample)].flatMap((i) =>
    seeds.map((seed) => [i, FORTS[i].name, seed] as const),
  );
  console.log(
    `Audit finishable sample: AUDIT_SAMPLE=${[...new Set(sample)].join(',')} (seeds ${seeds.join(',')})`,
  );

  // Finishable here too, not the same shot counts: the physics is chaotic and a different machine
  // (an ARM Mac against CI's Linux x64) rounds some maths a little differently, so a replay can take
  // another number of rocks. A fresh run must clear the fort within its rocks; if this seed gets
  // stuck or runs out, the other two seeds must both clear (the owner accepted this looser check,
  // 2026-12-13, so the audit can be recorded on any machine). The fingerprints above still catch
  // saved results that are out of date.
  it.each(cases)(
    'is finishable: fort %i (%s), seed %i, clears again on this machine',
    { timeout: 900_000 },
    (i, _name, seed) => {
      const budget = shotBudget(FORTS[i], i);
      const clears = (s: number) => {
        const r = auditFort(FORTS[i], s, i);
        return r.cleared && r.stuckAt === null && r.shots <= budget;
      };
      if (clears(seed)) return;
      const others = AUDIT_SEEDS.filter((s) => s !== seed);
      expect(
        others.map((s) => [s, clears(s)]),
        `Fort ${i} (${FORTS[i].name}) did not clear with seed ${seed} on this machine, and needs both other seeds to.`,
      ).toEqual(others.map((s) => [s, true]));
    },
  );
});

describe('each world is a little harder than the last', () => {
  // Reads the saved results. The baseline is what the
  // same audit measured on main before forts got sturdier (`AUDIT_BASELINE`, average of 3 seeds).
  const average = (i: number) =>
    [1, 2, 3].map((s) => used.get(`${i}:${s}`)!).reduce((a, b) => a + b) / 3;

  it('has a baseline for every fort', () => {
    expect(Object.keys(AUDIT_BASELINE)).toHaveLength(FORTS.length);
    FORTS.forEach((_, i) => expect(AUDIT_BASELINE[i], `fort ${i}`).toBeGreaterThanOrEqual(1));
  });

  // Worlds 8 on have no old baseline: `DIFFICULTY` (goblin-siege-difficulty.ts) covers them below.
  it.each(WORLDS.slice(0, 7).map((w, i) => [i, w.name] as const))(
    'world %i (%s) averages its baseline plus 2 x world / 6 rocks, less 0.3',
    (w) => {
      const ids = worldForts(w);
      const baseline = ids.reduce((a, i) => a + AUDIT_BASELINE[i], 0) / ids.length;
      const now = ids.reduce((a, i) => a + average(i), 0) / ids.length;
      const rocks = ids.map((i) => `${i}: ${average(i).toFixed(2)} (was ${AUDIT_BASELINE[i]})`);
      expect(now, rocks.join(', ')).toBeGreaterThanOrEqual(baseline + (2 * w) / 6 - 0.3);
    },
  );

  it('takes no fort in worlds 2 on fewer rocks than its measured baseline', () => {
    for (let i = FORTS_PER_WORLD; i < FORTS.length; i++) {
      expect(average(i), `${FORTS[i].name} (index ${i})`).toBeGreaterThanOrEqual(
        AUDIT_FLOOR[i] - 1e-3,
      );
    }
  });

  it('keeps the Meadow within 0.5 rocks of its baseline', () => {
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
  });
});

describe('every world needs more rocks than the one before', () => {
  // Reads the saved results (the sloppy player's rocks per fort, seeds 1 to 3). From world 8 on,
  // `DIFFICULTY` has a row per world; a world without a row follows the default rule.
  const forts = (w: number) => worldForts(w - 1);
  const rocks = (i: number) => [1, 2, 3].map((seed) => used.get(`${i}:${seed}`)!);
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const worldRocks = (w: number) => forts(w).flatMap(rocks);
  const rows = new Map(DIFFICULTY.map((r) => [r.world, r]));

  it('has a row for the worlds from 8 on, in order, none skipped', () => {
    DIFFICULTY.forEach((r, n) => expect(r.world, `row ${n}`).toBe(8 + n));
    expect(DIFFICULTY.length).toBeLessThanOrEqual(WORLDS.length - 7);
  });

  it.each(WORLDS.slice(7).map((w, n) => [n + 8, w.name] as const))(
    'world %i (%s) takes the sloppy player as many rocks as its row, or the default rule, says',
    (world) => {
      const row = rows.get(world);
      const shots = worldRocks(world);
      expect(shots).toHaveLength(FORTS_PER_WORLD * 3);
      const report = `rocks per run ${shots.join(' ')}`;
      const previous = mean(worldRocks(world - 1));
      if (row?.minAverage !== undefined) {
        expect(mean(shots), report).toBeGreaterThanOrEqual(row.minAverage);
      }
      if (row?.overPrevious !== undefined) {
        expect(mean(shots), report).toBeGreaterThanOrEqual(previous + row.overPrevious);
      }
      if (!row) expect(mean(shots), report).toBeGreaterThanOrEqual(previous + NEXT_WORLD_STEP);
      const floor = row ? (row.minFort ?? 0) : NEXT_WORLD_MIN_FORT;
      for (const i of forts(world)) {
        expect(mean(rocks(i)), `${FORTS[i].name}: ${rocks(i).join(' ')}`).toBeGreaterThanOrEqual(
          floor,
        );
      }
    },
  );
});
