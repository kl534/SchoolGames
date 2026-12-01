/**
 * Sending runners on a hit: which of them take the extra base, and whether the throw gets one.
 * Pure numbers, so it is easy to test. The forced base is always taken; the extra one is taken
 * when the throw is late, tried when it is close and left alone when it would be beaten.
 */
import type { BattedBall } from './batted';
import {
  RELAY_TRANSFER,
  RELEASE_IF,
  RELEASE_OF,
  RUNNER_START,
  roundRouteInfo,
  THROW_SPEED_IF,
  THROW_SPEED_OF,
} from './choreo';
import { baseSpot, pickFielder } from './defense';
import { RUN_SPEED, type Vec } from './flight';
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

/**
 * Seconds a fielder takes beyond the bare pickup before the throw gets going (he gathers, looks
 * the runners back and sets his feet), by the size of the hit. **(default)**, tuned so that over
 * many hits about half of a single's extra-base chances are safe, a third are tries and the rest
 * are held, and a double's are a mix of all three.
 */
export const FIELD_SLACK: Record<'single' | 'double', number> = { single: 1.12, double: 1.85 };
/**
 * How much a fielder's gather varies from ball to ball, in seconds from the quickest to the
 * slowest: a ball he has to run down or that bounces awkwardly takes longer than one hit at him.
 * It is worked out from where the ball stops, so the same ball always gives the same answer.
 */
export const GATHER_SPREAD: Record<'single' | 'double', number> = { single: 1.6, double: 1.4 };

/** A number from 0 to 1 that depends only on where the ball comes to rest. */
function whereItStops(ball: BattedBall): number {
  const x = Math.sin(ball.rest.x * 12.9898 + ball.rest.z * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** The throw is this much earlier than the runner or more: he goes and is safe. */
export const SEND_SAFE = 0.25;
/** The throw is at most this much later than the runner: he tries, and he is safe about half the time. */
export const SEND_TRY = -0.35;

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
  const target = baseSpot(base);
  const total = dist(pick.p, target);
  const hit = hitOfKind(kind);
  const outfield = pick.fielder === 'LF' || pick.fielder === 'CF' || pick.fielder === 'RF';
  const size = hit === 'single' ? 'single' : 'double';
  const gathered = pick.t + FIELD_SLACK[size] + (whereItStops(ball) - 0.5) * GATHER_SPREAD[size];
  if (!outfield) return gathered + RELEASE_IF + total / THROW_SPEED_IF;
  if (hit === 'single') return gathered + RELEASE_OF + total / THROW_SPEED_OF;
  const first = Math.min(0.45 * total, 14);
  return (
    gathered +
    RELEASE_OF +
    first / THROW_SPEED_OF +
    RELAY_TRANSFER +
    RELEASE_IF +
    (total - first) / THROW_SPEED_IF
  );
}

/** When a runner from `from` (standing at `lead`) gets to `base`, from the contact. */
export function runnerTime(from: number, base: number, lead: Vec | null): number {
  let length = 0;
  let pos = lead ?? baseSpot(from);
  for (const p of roundRouteInfo(from, base).points) {
    length += dist(pos, p);
    pos = p;
  }
  return RUNNER_START + runTime(length, RUN_SPEED);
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
