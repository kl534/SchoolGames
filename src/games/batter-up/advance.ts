/**
 * Sending runners on a hit: which of them take the extra base, and whether the throw gets one.
 * Pure numbers, so it is easy to test. The forced base is always taken; the extra one is taken
 * when the throw is late, tried when it is close and left alone when it would be beaten.
 */
import type { BattedBall } from './batted';
import { RUNNER_START, roundRouteInfo, throwArrival } from './choreo';
import { baseSpot, pickFielder } from './defense';
import { LEAD_SPEED, type Vec } from './flight';
import { runTime } from './gait';
import {
  advance,
  advanceOnHit,
  BASES_FOR,
  hitOfKind,
  THROWN_OUT,
  type Bases,
  type HitKind,
  type Move,
  type Position,
} from './rules';

export { THROWN_OUT } from './rules';

/** The throw is at least this much later than the runner: he goes and is safe. */
export const SEND_SAFE = 0.1;
/** The throw is at most this much earlier than the runner: he tries, and half of them go. */
export const SEND_TRY = -0.15;

const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.z - b.z);

export interface Sent {
  moves: Move[];
  /** A runner (from this base) who tried for `base` and was thrown out there. */
  thrownOut?: { from: number; base: number };
}

/**
 * When the ball gets to `base`: the fielder's pickup, his release and the flight, with a relay
 * man for a double or a triple.
 */
export function throwTime(
  kind: HitKind,
  ball: BattedBall,
  spots: Record<Position, Vec>,
  base: number,
): number {
  const pick = pickFielder(kind, ball, spots);
  return throwArrival(kind, pick.fielder, pick.t, pick.p, base);
}

/** When a runner from `from` (standing at `lead`) gets to `base`, from the contact. */
export function runnerTime(from: number, base: number, lead: Vec | null): number {
  let length = 0;
  let pos = lead ?? baseSpot(from);
  for (const p of roundRouteInfo(from, base).points) {
    length += dist(pos, p);
    pos = p;
  }
  return RUNNER_START + runTime(length, LEAD_SPEED);
}

/**
 * Where each runner goes on a hit. Everybody takes his forced base. Each runner, lead first,
 * who could take one more (by the kind and zone of the hit) is judged by the margin between the
 * throw to that base and his own run: `SEND_SAFE` or more and he goes; between that and
 * `SEND_TRY` it is a try, and he goes half the time, and the lead try is thrown out one time in
 * eight; less and he holds. A runner never passes the one ahead or shares his base. Home runs
 * and triples are not judged.
 */
export function sendRunners(
  bases: Bases,
  kind: HitKind,
  ball: BattedBall,
  spots: Record<Position, Vec>,
  leads: (Vec | null)[],
  random: () => number,
): Sent {
  const hit = hitOfKind(kind);
  const forced = advance(bases, BASES_FOR[hit]);
  const full = advanceOnHit(bases, kind, ball.zone);
  if (hit === 'homer' || hit === 'triple') return { moves: full.moves };
  const moves: Move[] = [];
  let thrownOut: Sent['thrownOut'];
  let leadTried = false;
  // The base the runner ahead stopped on (5 when he scored).
  let ahead = 5;
  for (const from of [3, 2, 1, 0]) {
    const least = forced.moves.find((m) => m.from === from);
    if (!least) continue;
    const most = full.moves.find((m) => m.from === from)!;
    let to = least.to;
    if (from > 0 && most.to > least.to) {
      const base = least.to + 1;
      if (base < ahead) {
        const margin = throwTime(kind, ball, spots, base) - runnerTime(from, base, leads[from]);
        if (margin >= SEND_SAFE) {
          to = base;
        } else if (margin >= SEND_TRY && random() < 0.5) {
          to = base;
          if (!leadTried) {
            leadTried = true;
            if (random() < THROWN_OUT) thrownOut = { from, base };
          }
        }
      }
    }
    if (thrownOut?.from === from) {
      // He is out on the way: the runners behind him stay behind the base he was heading for.
      ahead = thrownOut.base;
      continue;
    }
    moves.push({ from, to });
    if (to < 4) ahead = to;
  }
  return { moves, thrownOut };
}
