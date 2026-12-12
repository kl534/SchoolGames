/** One tuner worker: audits one fort with one tuning and seed it is sent, and posts the result back. */
import { parentPort } from 'node:worker_threads';
import { auditFort } from '../src/games/goblin-siege/audit';
import type { Tuning } from '../src/games/goblin-siege/tuning';
import { TUNABLE } from './tune-worlds';

export interface TuneJob {
  key: string;
  world: number;
  /** The fort's place in `FORTS`. */
  index: number;
  tuning: Tuning;
  seed: number;
}

parentPort!.on('message', (job: TuneJob) => {
  const entry = TUNABLE.find((t) => t.world === job.world)!;
  const place = job.index % 10;
  const tuning = entry.tuning.map((t, n) => (n === place ? job.tuning : t));
  const fort = entry.build(tuning)[place];
  const result = auditFort(fort, job.seed, job.index);
  parentPort!.postMessage({ key: job.key, result });
});
