/** Which golf sounds a shot makes. Pure: no DOM or audio. */
import type { GolfStrike } from '../../shared/audio';
import { isPutt, type Lie, type Plan, type Quality } from './shot';

/** The longest putt, yards: a putt this long or longer is struck at full volume. */
const LOUDEST_PUTT = 15;

/** The strike sound for a shot played from `lie` (and how hard, 0 to 1). */
export function strikeSound(
  plan: Plan,
  lie: Lie,
  quality: Quality,
): { kind: GolfStrike; power: number } {
  if (isPutt(plan)) return { kind: 'putt', power: Math.min(plan.carry / LOUDEST_PUTT, 1) };
  if (quality === 'duff') return { kind: 'topped', power: 0.5 };
  if (lie === 'sand') return { kind: 'sand', power: 0.8 };
  const id = plan.club.id;
  const kind: GolfStrike = id === 'driver' ? 'driver' : id.startsWith('iron') ? 'iron' : 'wedge';
  return { kind, power: Math.min(0.55 + plan.carry / 400, 1) };
}

/** A holed ball's clunk sounds this long after it reaches the cup (its fall), seconds. */
export const CUP_SOUND_DELAY = 0.1;
/** The cheer waits until the rattle in the cup is heard, seconds after the ball reaches it. */
export const CHEER_AFTER_CUP = 0.45;
