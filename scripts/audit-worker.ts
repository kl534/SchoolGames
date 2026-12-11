/** One audit worker: plays a fort and seed it is sent and posts the result back. */
import { parentPort } from 'node:worker_threads';
import { auditFort } from '../src/games/goblin-siege/audit';
import { FORTS } from '../src/games/goblin-siege/forts';

parentPort!.on('message', (job: { index: number; seed: number }) => {
  const result = auditFort(FORTS[job.index], job.seed, job.index);
  parentPort!.postMessage({ ...job, result });
});
