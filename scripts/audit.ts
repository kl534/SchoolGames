/**
 * `npm run audit`: replays the Goblin Siege fort audit for every fort whose saved result is out of
 * date and writes `tests/goblin-siege-audit-results.json`. `--all` plays every fort; `--fort 91,92`
 * only those. `--freeze` writes `tests/goblin-siege-frozen.json` (the hash of every fort now) and
 * stops: run it when a world is merge-ready. Seeds 1 to 3, one worker thread per CPU core minus one. Exit code 1 if any fort is
 * stuck or over budget (the file is still written).
 */
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { shotBudget, type AuditResult } from '../src/games/goblin-siege/audit';
import { FORTS } from '../src/games/goblin-siege/forts';
import {
  AUDIT_SEEDS,
  codeFingerprint,
  fortFingerprint,
  loadSaved,
  saveFrozen,
  saveAudit,
  staleForts,
  type SavedFort,
} from '../tests/goblin-siege-audit-cache';

interface Done {
  index: number;
  seed: number;
  result: AuditResult;
}

function parseArgs(): { all: boolean; only: number[] | null } {
  const args = process.argv.slice(2);
  const at = args.indexOf('--fort');
  const only =
    at >= 0
      ? (args[at + 1] ?? '')
          .split(',')
          .filter(Boolean)
          .map(Number)
          .filter((n) => Number.isInteger(n) && n >= 0 && n < FORTS.length)
      : null;
  return { all: args.includes('--all'), only };
}

async function main(): Promise<void> {
  if (process.argv.includes('--freeze')) {
    const { upTo, hash } = saveFrozen();
    console.log(`Froze the first ${upTo} forts: ${hash}`);
    return;
  }
  const { all, only } = parseArgs();
  const code = codeFingerprint();
  const saved = loadSaved();
  const codeSame = saved?.code === code;
  const entries = new Map<number, SavedFort>(
    codeSame ? (saved?.forts ?? []).map((f) => [f.index, f]) : [],
  );
  let todo = all ? FORTS.map((_, i) => i) : staleForts(saved);
  if (only) todo = only;
  if (!codeSame && !all && !only) console.log('The audit code changed: playing every fort.');

  const workers = Math.max(1, Math.min(availableParallelism() - 1, todo.length * 3));
  const started = Date.now();
  console.log(`Auditing ${todo.length} forts x 3 seeds on ${workers} workers`);
  if (todo.length === 0) {
    console.log('Every saved fort result is current.');
    return;
  }

  // Later forts take longest, so they go first.
  const jobs = [...todo].reverse().flatMap((index) => AUDIT_SEEDS.map((seed) => ({ index, seed })));
  const results = new Map<string, AuditResult>();
  let next = 0;
  await new Promise<void>((resolve, reject) => {
    let live = workers;
    for (let w = 0; w < workers; w++) {
      const worker = new Worker(new URL('./audit-worker.ts', import.meta.url), {
        execArgv: ['--import', 'tsx'],
      });
      const send = () => {
        if (next < jobs.length) worker.postMessage(jobs[next++]);
        else {
          void worker.terminate();
          if (--live === 0) resolve();
        }
      };
      worker.on('message', (d: Done) => {
        results.set(`${d.index}:${d.seed}`, d.result);
        process.stdout.write(`\r${results.size}/${jobs.length} runs done`);
        send();
      });
      worker.on('error', reject);
      send();
    }
  });
  process.stdout.write('\n');

  let failed = false;
  console.log('fort  name                         shots per seed (budget)');
  for (const index of [...todo].sort((a, b) => a - b)) {
    const seeds: SavedFort['seeds'] = {};
    const shots: string[] = [];
    const logs: string[] = [];
    for (const seed of AUDIT_SEEDS) {
      const r = results.get(`${index}:${seed}`)!;
      seeds[seed] = { cleared: r.cleared, shots: r.shots, stuckAt: r.stuckAt };
      shots.push(String(r.shots));
      if (r.stuckAt !== null || !r.cleared || r.shots > shotBudget(FORTS[index], index)) {
        failed = true;
        logs.push(
          `  seed ${seed}: stuck at ${r.stuckAt}, cleared ${r.cleared}\n    ${r.log.join('\n    ')}`,
        );
      }
    }
    entries.set(index, { index, name: FORTS[index].name, fort: fortFingerprint(index), seeds });
    console.log(
      `${String(index).padStart(4)}  ${FORTS[index].name.padEnd(28)} ${shots.join(' ')} (${shotBudget(FORTS[index], index)})${logs.length ? '  FAIL' : ''}`,
    );
    logs.forEach((l) => console.log(l));
  }
  saveAudit({ code, forts: [...entries.values()] });
  console.log(`Wrote the results in ${((Date.now() - started) / 1000).toFixed(0)} s.`);
  if (failed) process.exitCode = 1;
}

void main();
