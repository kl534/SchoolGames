/**
 * `npm run tune -- --world 13 [--fort 125,128] [--write]`: finds each fort's `TUNING` (its sideways
 * nudge and balloon height) so the world hits the difficulty rule, with the same audit, rock budget,
 * stuck rule and layout checks as the tests. Prints a table; `--write` rewrites the world's `TUNING`
 * array and re-plays that world's forts with `npm run audit -- --fort`.
 *
 * `--world` is 1-based; `--fort` takes fort indexes as `npm run audit` does (they must be in the
 * world); without it every fort of the world is tuned. Only worlds listed in `tune-worlds.ts`.
 *
 * It never loosens a rule: a candidate is out when its layout fails `layoutProblems`, a seed (1 to 3)
 * is stuck, not cleared or over `shotBudget`, or its average is under the world's per-fort floor.
 * The world's average must reach the difficulty rule (`DIFFICULTY`, or previous + `NEXT_WORLD_STEP`).
 *
 * To fit in about 15 minutes it searches in three steps, seed 1 only until the end:
 *   1. a coarse grid (shift step 0.4, raise step 0.6) plus today's tuning;
 *   2. the neighbours (shift +-0.1, +-0.2, raise +-0.3) of the two candidates nearest the target;
 *   3. seeds 2 and 3 for the four nearest to the target, and today's tuning.
 * The fine grid is shift -1 to 1 step 0.1 and raise -1.2 to 1.2 step 0.3; only forts with balloon
 * goblins have a raise. A candidate is "near" when its rocks are close to the target average.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import { shotBudget, type AuditResult } from '../src/games/goblin-siege/audit';
import { FORTS } from '../src/games/goblin-siege/forts';
import { layoutProblems } from '../src/games/goblin-siege/forts-check';
import { NO_TUNING, type Tuning } from '../src/games/goblin-siege/tuning';
import { FORTS_PER_WORLD, WORLDS } from '../src/games/goblin-siege/worlds';
import {
  AUDIT_SEEDS,
  codeFingerprint,
  fortFingerprint,
  loadSaved,
} from '../tests/goblin-siege-audit-cache';
import { DIFFICULTY, NEXT_WORLD_MIN_FORT, NEXT_WORLD_STEP } from '../tests/goblin-siege-difficulty';
import type { TuneJob } from './tune-worker';
import { TUNABLE } from './tune-worlds';

const COARSE_SHIFT = 0.4;
const COARSE_RAISE = 0.6;
const NEAR_COARSE = 2;
const NEAR_FINAL = 4;

const round = (n: number) => Math.round(n * 10) / 10;
const steps = (from: number, to: number, step: number) =>
  Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => round(from + i * step));
const same = (a: Tuning, b: Tuning) => a.shift === b.shift && a.raise === b.raise;
const keyOf = (t: Tuning) => `${t.shift}/${t.raise}`;
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

function parse(): { world: number; only: number[] | null; write: boolean } {
  const args = process.argv.slice(2);
  const get = (flag: string) => {
    const at = args.indexOf(flag);
    return at >= 0 ? (args[at + 1] ?? '') : null;
  };
  const world = Number(get('--world'));
  const found = get('--fort');
  return {
    world,
    only: found === null ? null : found.split(',').filter(Boolean).map(Number),
    write: args.includes('--write'),
  };
}

/** The rocks a result counts as: `Infinity` when stuck, not cleared or over the fort's budget. */
const rocks = (r: AuditResult, budget: number) =>
  r.stuckAt !== null || !r.cleared || r.shots > budget ? Infinity : r.shots;

async function main(): Promise<void> {
  const { world, only, write } = parse();
  const entry = TUNABLE.find((t) => t.world === world);
  if (!entry) {
    console.log(
      `Usage: npm run tune -- --world <${TUNABLE.map((t) => t.world).join('|')}> [--fort <index>,...] [--write]`,
    );
    process.exitCode = 1;
    return;
  }
  const first = (world - 1) * FORTS_PER_WORLD;
  const mine = Array.from({ length: FORTS_PER_WORLD }, (_, n) => first + n);
  const todo = only ?? mine;
  if (todo.some((i) => !mine.includes(i))) {
    console.log(`--fort must be fort indexes ${first} to ${first + FORTS_PER_WORLD - 1}.`);
    process.exitCode = 1;
    return;
  }

  // The difficulty rule for this world, from the saved results of the world before.
  const saved = loadSaved();
  const fresh = saved?.code === codeFingerprint();
  const savedShots = (i: number): number[] | null => {
    const f = saved?.forts.find((e) => e.index === i);
    if (!fresh || !f || f.fort !== fortFingerprint(i)) return null;
    return AUDIT_SEEDS.map((s) => f.seeds[s].shots);
  };
  const previous = mine.map((i) => i - FORTS_PER_WORLD).map((i) => savedShots(i));
  if (previous.some((p) => !p))
    throw new Error('The saved audit of the world before is out of date.');
  const previousMean = mean(previous.flatMap((p) => p!));
  const row = DIFFICULTY.find((r) => r.world === world);
  const required = row
    ? Math.max(
        row.minAverage ?? 0,
        row.overPrevious !== undefined ? previousMean + row.overPrevious : 0,
      )
    : previousMean + NEXT_WORLD_STEP;
  const floor = row ? (row.minFort ?? 0) : NEXT_WORLD_MIN_FORT;
  console.log(
    `World ${world} (${WORLDS[world - 1].name}): the average must be at least ${required.toFixed(2)} rocks, each fort at least ${floor}.`,
  );

  // Each fort aims at the world's required average.
  const target = required;
  const today = new Map<number, Tuning>(mine.map((i, n) => [i, entry.tuning[n] ?? NO_TUNING]));
  const started = Date.now();

  // Layout-legal candidates for each fort.
  const legal = (index: number, t: Tuning): boolean =>
    layoutProblems(
      entry.build(entry.tuning.map((o, n) => (n === index - first ? t : o)))[index - first],
    ).length === 0;
  const hasBalloons = (index: number) => FORTS[index].goblins.some((g) => g.kind === 'balloon');
  const grid = (index: number, sStep: number, rStep: number): Tuning[] =>
    steps(-1, 1, sStep).flatMap((shift) =>
      (hasBalloons(index) ? steps(-1.2, 1.2, rStep) : [0]).map((raise) => ({ shift, raise })),
    );

  // The worker pool.
  const workers = Math.max(1, availableParallelism() - 1);
  const results = new Map<string, AuditResult>();
  async function run(jobs: TuneJob[]): Promise<void> {
    const queue = jobs.filter((j) => !results.has(j.key));
    if (queue.length === 0) return;
    // Later forts take longest, so they go first.
    queue.sort((a, b) => b.index - a.index);
    let next = 0;
    let done = 0;
    await new Promise<void>((resolve, reject) => {
      let live = Math.min(workers, queue.length);
      for (let w = 0; w < live; w++) {
        const worker = new Worker(new URL('./tune-worker.ts', import.meta.url), {
          execArgv: ['--import', 'tsx'],
        });
        const send = () => {
          if (next < queue.length) worker.postMessage(queue[next++]);
          else {
            void worker.terminate();
            if (--live === 0) resolve();
          }
        };
        worker.on('message', (d: { key: string; result: AuditResult }) => {
          results.set(d.key, d.result);
          process.stdout.write(`\r  ${++done}/${queue.length} audits`);
          send();
        });
        worker.on('error', reject);
        send();
      }
    });
    process.stdout.write('\n');
  }
  const jobKey = (i: number, t: Tuning, seed: number) => `${i}:${keyOf(t)}:${seed}`;
  const job = (i: number, t: Tuning, seed: number): TuneJob => ({
    key: jobKey(i, t, seed),
    world,
    index: i,
    tuning: t,
    seed,
  });
  const budgetOf = (i: number) => shotBudget(FORTS[i], i);

  // What is known for a candidate: today's tuning comes from the saved results when they are current.
  const known = (i: number, t: Tuning, seed: number): number | null => {
    if (same(t, today.get(i)!)) {
      const s = savedShots(i);
      if (s) return s[seed - 1];
    }
    const r = results.get(jobKey(i, t, seed));
    return r ? rocks(r, budgetOf(i)) : null;
  };
  const seen = (i: number, t: Tuning, upTo: number): number[] =>
    AUDIT_SEEDS.slice(0, upTo).map((s) => known(i, t, s)!);

  const cands = new Map<number, Map<string, Tuning>>();
  const addCands = (i: number, list: Tuning[]) => {
    const m = cands.get(i) ?? new Map<string, Tuning>();
    for (const t of list) if (legal(i, t)) m.set(keyOf(t), t);
    cands.set(i, m);
  };
  const dropped = new Map<number, number>();

  // Step 1.
  todo.forEach((i) => addCands(i, [today.get(i)!, ...grid(i, COARSE_SHIFT, COARSE_RAISE)]));
  todo.forEach((i) => dropped.set(i, 0));
  console.log(`Step 1: ${todo.length} forts, a coarse grid, seed 1`);
  await run(
    todo.flatMap((i) =>
      [...cands.get(i)!.values()].filter((t) => known(i, t, 1) === null).map((t) => job(i, t, 1)),
    ),
  );

  const near = (i: number, count: number): Tuning[] =>
    [...cands.get(i)!.values()]
      .filter((t) => Number.isFinite(known(i, t, 1)))
      .sort((a, b) => Math.abs(known(i, a, 1)! - target) - Math.abs(known(i, b, 1)! - target))
      .slice(0, count);

  // Step 2.
  console.log('Step 2: the neighbours of the nearest, seed 1');
  for (const i of todo) {
    const neighbours: Tuning[] = [];
    for (const t of near(i, NEAR_COARSE)) {
      const ds = [-0.2, -0.1, 0.1, 0.2].map((d) => ({ shift: round(t.shift + d), raise: t.raise }));
      const dr = hasBalloons(i)
        ? [-0.3, 0.3].map((d) => ({ shift: t.shift, raise: round(t.raise + d) }))
        : [];
      neighbours.push(
        ...[...ds, ...dr].filter((n) => Math.abs(n.shift) <= 1 && Math.abs(n.raise) <= 1.2),
      );
    }
    addCands(i, neighbours);
  }
  await run(
    todo.flatMap((i) =>
      [...cands.get(i)!.values()].filter((t) => known(i, t, 1) === null).map((t) => job(i, t, 1)),
    ),
  );

  // Step 3.
  console.log('Step 3: seeds 2 and 3 for the nearest four and today');
  const finalists = new Map<number, Tuning[]>();
  for (const i of todo) {
    const list = near(i, NEAR_FINAL);
    if (!list.some((t) => same(t, today.get(i)!)) && Number.isFinite(known(i, today.get(i)!, 1))) {
      list.push(today.get(i)!);
    }
    finalists.set(i, list);
  }
  await run(
    todo.flatMap((i) =>
      finalists
        .get(i)!
        .flatMap((t) =>
          [2, 3].filter((seed) => known(i, t, seed) === null).map((seed) => job(i, t, seed)),
        ),
    ),
  );

  // Pick.
  const chosen = new Map<number, { tuning: Tuning; shots: number[] }>();
  const options = new Map<number, { tuning: Tuning; shots: number[] }[]>();
  for (const i of mine) {
    if (!todo.includes(i)) {
      chosen.set(i, { tuning: today.get(i)!, shots: savedShots(i) ?? [] });
      continue;
    }
    const ok = finalists
      .get(i)!
      .map((t) => ({ tuning: t, shots: seen(i, t, 3) }))
      .filter((c) => c.shots.every(Number.isFinite) && mean(c.shots) >= floor);
    ok.sort(
      (a, b) =>
        Math.abs(mean(a.shots) - target) - Math.abs(mean(b.shots) - target) ||
        Number(same(b.tuning, today.get(i)!)) - Number(same(a.tuning, today.get(i)!)) ||
        mean(b.shots) - mean(a.shots),
    );
    options.set(i, ok);
    if (ok.length > 0) chosen.set(i, ok[0]);
  }
  // A world under its average takes the smallest step up among the finalists.
  const average = () => mean([...chosen.values()].flatMap((c) => c.shots));
  while (average() < required) {
    let best: { i: number; to: { tuning: Tuning; shots: number[] }; gain: number } | null = null;
    for (const i of todo) {
      const now = chosen.get(i);
      for (const o of options.get(i) ?? []) {
        const gain = mean(o.shots) - (now ? mean(now.shots) : -Infinity);
        if (gain > 1e-9 && (!best || gain < best.gain)) best = { i, to: o, gain };
      }
    }
    if (!best) break;
    chosen.set(best.i, best.to);
  }

  // The table.
  const minutes = ((Date.now() - started) / 60000).toFixed(1);
  console.log(
    '\nfort  name                         today (shift raise: rocks)   tuned (shift raise: rocks)   budget',
  );
  let failed = false;
  for (const i of mine) {
    const was = today.get(i)!;
    const wasShots = savedShots(i);
    const c = chosen.get(i);
    const fmt = (t: Tuning, s: number[] | null) =>
      `${String(t.shift).padStart(5)} ${String(t.raise).padStart(5)}: ${s ? s.join(' ') + ` (${mean(s).toFixed(2)})` : '?'}`;
    if (!c) failed = true;
    console.log(
      `${String(i).padStart(4)}  ${FORTS[i].name.padEnd(28)} ${fmt(was, wasShots).padEnd(28)} ${c ? fmt(c.tuning, c.shots) : 'NO CANDIDATE'}`.padEnd(
        110,
      ) + ` ${budgetOf(i)}`,
    );
  }
  const now = [...chosen.values()];
  const todayAverage = mean(mine.flatMap((i) => savedShots(i) ?? []));
  const tunedAverage = now.length === mine.length ? average() : NaN;
  const passes = tunedAverage >= required && now.every((c) => mean(c.shots) >= floor);
  console.log(
    `\nWorld average: today ${todayAverage.toFixed(2)}, tuned ${tunedAverage.toFixed(2)} (target ${required.toFixed(2)}, closeness ${Math.abs(todayAverage - required).toFixed(2)} -> ${Math.abs(tunedAverage - required).toFixed(2)}). ${passes && !failed ? 'Passes the difficulty rule.' : 'FAILS the difficulty rule.'}`,
  );
  console.log(`Tuned in ${minutes} minutes on ${workers} workers.`);
  if (!passes || failed) process.exitCode = 1;

  if (!write) return;
  if (!passes || failed) {
    console.log('Not writing: the result does not pass.');
    return;
  }
  const path = join(
    fileURLToPath(new URL('../src/games/goblin-siege', import.meta.url)),
    entry.file,
  );
  const rows = mine
    .map(
      (i) =>
        `  { shift: ${chosen.get(i)!.tuning.shift}, raise: ${chosen.get(i)!.tuning.raise} },\n`,
    )
    .join('');
  const text = readFileSync(path, 'utf8');
  const next = text.replace(/(export const TUNING: Tuning\[\] = \[\n)[\s\S]*?(\];)/, `$1${rows}$2`);
  if (next === text) console.log('The TUNING array is already these values.');
  writeFileSync(path, next);
  console.log(`Wrote TUNING in ${entry.file}. Re-playing the world's forts with the audit.`);
  execFileSync('npx', ['tsx', 'scripts/audit.ts', '--fort', mine.join(',')], {
    stdio: 'inherit',
    cwd: fileURLToPath(new URL('..', import.meta.url)),
  });
  console.log('Run `npm run audit -- --freeze` once the world is merge-ready.');
}

void main();
