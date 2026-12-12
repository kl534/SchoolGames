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
import { FORTS_PER_WORLD, WORLDS, worldOf } from '../src/games/goblin-siege/worlds';
import { AUDIT_BASELINE, AUDIT_FLOOR } from './goblin-siege-baseline';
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

  // Full (CI): 4 random forts x 1 seed, quick: 1 fort. AUDIT_SAMPLE=3,40 pins the forts and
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
    `Audit honesty sample: AUDIT_SAMPLE=${[...new Set(sample)].join(',')} (seeds ${seeds.join(',')})`,
  );

  it.each(cases)(
    'is honest: fort %i (%s), seed %i, replays to the saved result',
    { timeout: 900_000 },
    (i, _name, seed) => {
      const now = auditFort(FORTS[i], seed, i);
      const was = saved?.forts.find((f) => f.index === i)?.seeds[seed];
      expect(
        { cleared: now.cleared, shots: now.shots, stuckAt: now.stuckAt },
        `Saved audit result for fort ${i} seed ${seed} does not match a fresh run; run \`npm run audit --all\`.`,
      ).toEqual(was);
    },
  );
});

describe('each world is a little harder than the last', () => {
  // Reads the saved results. The baseline is what the
  // same audit measured on main before forts got sturdier (`AUDIT_BASELINE`, average of 3 seeds).
  const average = (i: number) =>
    [1, 2, 3].map((s) => used.get(`${i}:${s}`)!).reduce((a, b) => a + b) / 3;
  const worldForts = (w: number) =>
    Array.from({ length: FORTS_PER_WORLD }, (_, n) => w * FORTS_PER_WORLD + n);

  it('has a baseline for every fort', () => {
    expect(Object.keys(AUDIT_BASELINE)).toHaveLength(FORTS.length);
    FORTS.forEach((_, i) => expect(AUDIT_BASELINE[i], `fort ${i}`).toBeGreaterThanOrEqual(1));
  });

  // Pirate Cove, Candy Land, Moon Base, Jungle Temple, Haunted Castle and Robot Factory (world indexes 7 to 12) have no old baseline: they have their own tests below.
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

  it('takes no fort in worlds 2 to 7 fewer rocks than it did on main', () => {
    for (let i = FORTS_PER_WORLD; i < 7 * FORTS_PER_WORLD; i++) {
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
    expect(worldOf(79)).toBe(7);
    expect(WORLDS[7].sturdiness).toBe(2.0);
    expect(worldOf(89)).toBe(8);
    expect(WORLDS[8].sturdiness).toBe(2.1);
    expect(worldOf(99)).toBe(9);
    expect(WORLDS[9].sturdiness).toBe(2.2);
    expect(worldOf(109)).toBe(10);
    expect(WORLDS[10].sturdiness).toBe(3.0);
    expect(worldOf(119)).toBe(11);
    expect(WORLDS[11].sturdiness).toBe(3.2);
    expect(worldOf(129)).toBe(12);
    expect(WORLDS[12].sturdiness).toBe(3.4);
  });
});

describe('Pirate Cove needs the most rocks yet', () => {
  // Forts 71 to 80 average at least 5.5 rocks (over seeds 1 to 3) and no fort averages under 3:
  // shield goblins must not make a fort easier. It reads the saved results.
  const pirate = () =>
    [...used]
      .filter(([key]) => Number(key.split(':')[0]) >= 70 && Number(key.split(':')[0]) < 80)
      .map(([, n]) => n);

  it('takes the sloppy player 5.5 rocks or more a fort on average', () => {
    const shots = pirate();
    expect(shots).toHaveLength(30);
    const average = shots.reduce((a, b) => a + b, 0) / shots.length;
    expect(average, `rocks per run ${shots.join(' ')}`).toBeGreaterThanOrEqual(5.5);
  });

  it('takes no single fort under 3 rocks on average', () => {
    for (let i = 70; i < 80; i++) {
      const shots = [1, 2, 3].map((seed) => used.get(`${i}:${seed}`)!);
      const average = shots.reduce((a, b) => a + b, 0) / shots.length;
      expect(average, `${FORTS[i].name}: ${shots.join(' ')}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('keeps every fort at or over its measured baseline', () => {
    for (let i = 70; i < 80; i++) {
      const shots = [1, 2, 3].map((seed) => used.get(`${i}:${seed}`)!);
      const average = shots.reduce((a, b) => a + b, 0) / shots.length;
      expect(average, FORTS[i].name).toBeGreaterThanOrEqual(AUDIT_FLOOR[i] - 1e-3);
    }
  });
});

describe('Candy Land needs the most rocks yet', () => {
  // Forts 81 to 90 average at least 5.8 rocks (over seeds 1 to 3) and no fort averages under 3:
  // moving platforms must not make a fort easier. It reads the saved results.
  const candy = () =>
    [...used]
      .filter(([key]) => Number(key.split(':')[0]) >= 80 && Number(key.split(':')[0]) < 90)
      .map(([, n]) => n);

  it('takes the sloppy player 5.8 rocks or more a fort on average', () => {
    const shots = candy();
    expect(shots).toHaveLength(30);
    const average = shots.reduce((a, b) => a + b, 0) / shots.length;
    expect(average, `rocks per run ${shots.join(' ')}`).toBeGreaterThanOrEqual(5.8);
  });

  it('takes no single fort under 3 rocks on average', () => {
    for (let i = 80; i < 90; i++) {
      const shots = [1, 2, 3].map((seed) => used.get(`${i}:${seed}`)!);
      const average = shots.reduce((a, b) => a + b, 0) / shots.length;
      expect(average, `${FORTS[i].name}: ${shots.join(' ')}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('keeps every fort at or over its measured baseline', () => {
    for (let i = 80; i < 90; i++) {
      const shots = [1, 2, 3].map((seed) => used.get(`${i}:${seed}`)!);
      const average = shots.reduce((a, b) => a + b, 0) / shots.length;
      expect(average, FORTS[i].name).toBeGreaterThanOrEqual(AUDIT_FLOOR[i] - 1e-3);
    }
  });
});

describe('Moon Base needs the most rocks yet', () => {
  // Forts 91 to 100 average at least 7.4 rocks (over seeds 1 to 3) and no fort averages under 4:
  // low gravity zones must not make a fort easier. It reads the saved results.
  const moon = () =>
    [...used]
      .filter(([key]) => Number(key.split(':')[0]) >= 90 && Number(key.split(':')[0]) < 100)
      .map(([, n]) => n);

  it('takes the sloppy player 7.4 rocks or more a fort on average', () => {
    const shots = moon();
    expect(shots).toHaveLength(30);
    const average = shots.reduce((a, b) => a + b, 0) / shots.length;
    expect(average, `rocks per run ${shots.join(' ')}`).toBeGreaterThanOrEqual(7.4);
  });

  it('takes no single fort under 4 rocks on average', () => {
    for (let i = 90; i < 100; i++) {
      const shots = [1, 2, 3].map((seed) => used.get(`${i}:${seed}`)!);
      const average = shots.reduce((a, b) => a + b, 0) / shots.length;
      expect(average, `${FORTS[i].name}: ${shots.join(' ')}`).toBeGreaterThanOrEqual(4);
    }
  });

  it('keeps every fort at or over its measured baseline', () => {
    for (let i = 90; i < 100; i++) {
      const shots = [1, 2, 3].map((seed) => used.get(`${i}:${seed}`)!);
      const average = shots.reduce((a, b) => a + b, 0) / shots.length;
      expect(average, FORTS[i].name).toBeGreaterThanOrEqual(AUDIT_FLOOR[i] - 1e-3);
    }
  });
});

describe('Jungle Temple needs the most rocks yet', () => {
  // Forts 101 to 110 average at least 8.0 rocks (over seeds 1 to 3) and no fort averages under 4.5:
  // rolling boulders must not make a fort easier. It reads the saved results.
  const jungle = () =>
    [...used]
      .filter(([key]) => Number(key.split(':')[0]) >= 100 && Number(key.split(':')[0]) < 110)
      .map(([, n]) => n);

  it('takes the sloppy player 8.0 rocks or more a fort on average', () => {
    const shots = jungle();
    expect(shots).toHaveLength(30);
    const average = shots.reduce((a, b) => a + b, 0) / shots.length;
    expect(average, `rocks per run ${shots.join(' ')}`).toBeGreaterThanOrEqual(8);
  });

  it('takes no single fort under 4.5 rocks on average', () => {
    for (let i = 100; i < 110; i++) {
      const shots = [1, 2, 3].map((seed) => used.get(`${i}:${seed}`)!);
      const average = shots.reduce((a, b) => a + b, 0) / shots.length;
      expect(average, `${FORTS[i].name}: ${shots.join(' ')}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps every fort at or over its measured baseline', () => {
    for (let i = 100; i < 110; i++) {
      const shots = [1, 2, 3].map((seed) => used.get(`${i}:${seed}`)!);
      const average = shots.reduce((a, b) => a + b, 0) / shots.length;
      expect(average, FORTS[i].name).toBeGreaterThanOrEqual(AUDIT_FLOOR[i] - 1e-3);
    }
  });
});

describe('Haunted Castle needs the most rocks yet', () => {
  // Forts 111 to 120 average at least 9.73 rocks (over seeds 1 to 3: the Jungle Temple's saved
  // 9.53 plus 0.2) and no fort averages under 4.5: teleport portals must not make a fort easier.
  // It reads the saved results.
  const haunted = () =>
    [...used]
      .filter(([key]) => Number(key.split(':')[0]) >= 110 && Number(key.split(':')[0]) < 120)
      .map(([, n]) => n);
  const jungle = () =>
    [...used]
      .filter(([key]) => Number(key.split(':')[0]) >= 100 && Number(key.split(':')[0]) < 110)
      .map(([, n]) => n);
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

  it('takes the sloppy player 0.2 rocks more a fort than the Jungle Temple, 9.73 or more', () => {
    const shots = haunted();
    expect(shots).toHaveLength(30);
    expect(mean(shots), `rocks per run ${shots.join(' ')}`).toBeGreaterThanOrEqual(
      mean(jungle()) + 0.2,
    );
    expect(mean(shots), `rocks per run ${shots.join(' ')}`).toBeGreaterThanOrEqual(9.73);
  });

  it('takes no single fort under 4.5 rocks on average', () => {
    for (let i = 110; i < 120; i++) {
      const shots = [1, 2, 3].map((seed) => used.get(`${i}:${seed}`)!);
      expect(mean(shots), `${FORTS[i].name}: ${shots.join(' ')}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps every fort at or over its measured baseline', () => {
    for (let i = 110; i < 120; i++) {
      const shots = [1, 2, 3].map((seed) => used.get(`${i}:${seed}`)!);
      expect(mean(shots), FORTS[i].name).toBeGreaterThanOrEqual(AUDIT_FLOOR[i] - 1e-3);
    }
  });
});

describe('Robot Factory needs the most rocks yet', () => {
  // Forts 121 to 130 average at least 10.56 rocks (over seeds 1 to 3: the Haunted Castle's saved
  // 10.37 plus 0.2) and no fort averages under 4.5: conveyor belts must not make a fort easier.
  // It reads the saved results.
  const factory = () =>
    [...used]
      .filter(([key]) => Number(key.split(':')[0]) >= 120 && Number(key.split(':')[0]) < 130)
      .map(([, n]) => n);
  const haunted = () =>
    [...used]
      .filter(([key]) => Number(key.split(':')[0]) >= 110 && Number(key.split(':')[0]) < 120)
      .map(([, n]) => n);
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

  it('takes the sloppy player 0.2 rocks more a fort than the Haunted Castle, 10.56 or more', () => {
    const shots = factory();
    expect(shots).toHaveLength(30);
    expect(mean(shots), `rocks per run ${shots.join(' ')}`).toBeGreaterThanOrEqual(
      mean(haunted()) + 0.2,
    );
    expect(mean(shots), `rocks per run ${shots.join(' ')}`).toBeGreaterThanOrEqual(10.56);
  });

  it('takes no single fort under 4.5 rocks on average', () => {
    for (let i = 120; i < 130; i++) {
      const shots = [1, 2, 3].map((seed) => used.get(`${i}:${seed}`)!);
      expect(mean(shots), `${FORTS[i].name}: ${shots.join(' ')}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps every fort at or over its measured baseline', () => {
    for (let i = 120; i < 130; i++) {
      const shots = [1, 2, 3].map((seed) => used.get(`${i}:${seed}`)!);
      expect(mean(shots), FORTS[i].name).toBeGreaterThanOrEqual(AUDIT_FLOOR[i] - 1e-3);
    }
  });
});
