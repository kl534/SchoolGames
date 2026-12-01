/**
 * The script of a play: where every fielder runs and what he does, where the ball is each moment,
 * and how the runners round the bases, planned from the result the rules decided. The planner only
 * animates that result and never decides it. Pure numbers, so it is easy to test.
 */
import type { BattedBall } from './batted';
import {
  assignDefense,
  baseSpot,
  coverSpot,
  pickFielder,
  POSITIONS,
  REACTION,
  speedOf,
  throwSpot,
  wallFielder,
  wallSpot,
  OUTFIELDERS,
  type Assignment,
} from './defense';
import {
  BASE_SIDE,
  BASE_SPOTS,
  LAP,
  arcPosition,
  fieldAngle,
  MOUND_HEIGHT,
  LEAD_SPEED,
  RUN_SPEED,
  TROT_SPEED,
  wallRadius,
  type Vec,
} from './flight';
import { runDistance, runTime, speedToCover, travelTime } from './gait';
import {
  hitOfKind,
  type Bases,
  type HitKind,
  type Move,
  playOf,
  type GroundPlay,
  type OutCall,
  type Position,
} from './rules';

export { REACTION, OF_SPEED, IF_SPEED, PC_SPEED } from './defense';
export { RUN_SPEED, TROT_SPEED } from './flight';

// ---------- Timing constants ----------

/** The batter drops the bat and leaves the box. */
export const BATTER_START = 0.25;
/** Runners leave at contact on ground balls. */
export const RUNNER_START = 0.05;
/** Overhand throws, in units per second. */
export const THROW_SPEED_OF = 19;
export const THROW_SPEED_IF = 28;
/** An underhand flip, for throws of 6 units or less. */
export const FLIP_SPEED = 11;
/** A soft lob back to the pitcher. */
export const LOB_SPEED = 14;
/** Arc height of a throw `d` units long. */
export const throwLift = (d: number) => Math.min(0.3 + 0.03 * d, 2.2);
/** Seconds from catch to release: an outfielder's crow hop, an infielder's, a flip. */
export const RELEASE_OF = 0.38;
export const RELEASE_IF = 0.22;
export const RELEASE_FLIP = 0.12;
/** An outfielder comes up with a hit and gets his feet under him before his crow hop. */
export const GATHER = 0.4;
/** The same for a ball run down at the wall, with his back to the infield. */
export const GATHER_WALL = 0.35;
/** The same under a fly ball he catches and throws. */
export const GATHER_FLY = 0.2;
export const gatherFor = (kind: HitKind): number =>
  kind === 'single-chopper' ? 0 : hitOfKind(kind) === 'single' ? GATHER : GATHER_WALL;
/** The most a fielder is made to take beyond that, so a runner who is safe is seen to be. */
export const MOST_DELAY = 0.35;
/** The most he hurries it, to make a play closer. */
const MOST_HURRY = 0.2;
/** A relay man catches, turns and throws. */
export const RELAY_TRANSFER = 0.18;
/** At second on a double play: catch, step across the bag, throw. */
export const RELEASE_PIVOT = 0.34;
/** On a close play the ball arrives this long after the runner. */
export const SAFE_MARGIN = 0.2;
/** A runner slides if the ball arrives within this of him; otherwise he goes in standing. */
export const SLIDE_IF_WITHIN = 0.6;
/** On an out the ball beats the runner by at least this. */
export const OUT_MARGIN = 0.2;
/** The slowest a batter runs to first on a chopper, so that he is not seen to dawdle. */
const CHOPPER_SLOWEST = 5.5;
/** The slowest and the fastest a runner who is put out is made to run. */
const OUT_RUN_SLOWEST = 4.2;
const OUT_RUN_FASTEST = 7.4;
/** The longest a play that stays in the park runs. */
export const PLAY_MAX = 8.0;
/** The extra time a fielder takes to look a runner back before he throws. */
export const LOOK_BACK = 0.25;
/** How fast a runner walks when the play is over for him. */
const WALK_SPEED = 3;
/** A tag out is called this long after the ball reaches the glove at the base. */
export const TAG_DELAY = 0.15;

// ---------- The script ----------

export type FielderPose =
  | 'ready'
  | 'scoop'
  | 'backhand'
  | 'barehand'
  | 'throw'
  | 'flip'
  | 'lob'
  | 'receive'
  | 'stretch'
  | 'pivot'
  | 'settle'
  | 'basket'
  | 'dive'
  | 'dive-miss'
  | 'leap'
  | 'call-for-it'
  | 'point-up'
  | 'cover'
  | 'tag'
  | 'watch'
  | 'let-go'
  | 'mask-off'
  // The people refine a script's 'scoop', 'settle' and 'receive' into these as they act it out.
  | 'charge'
  | 'short-hop'
  | 'over-shoulder'
  | 'slide-catch'
  | 'block'
  | 'plate-force';

export type FielderAction =
  | { at: number; do: 'run'; to: Vec; speed: number; face?: Vec; via?: Vec[] }
  | { at: number; do: 'pose'; pose: FielderPose; toward?: Vec; side?: -1 | 1 }
  | { at: number; do: 'face'; point: Vec };

export type BallLeg =
  | { kind: 'batted'; start: number; end: number; ball: BattedBall }
  | { kind: 'held'; start: number; end: number; by: Position; hand: 'L' | 'R' }
  | {
      kind: 'throw';
      start: number;
      end: number;
      from: Vec;
      to: Vec;
      lift: number;
      by: Position;
      to_: Position;
      style: 'overhand' | 'flip' | 'lob';
    }
  | { kind: 'roll'; start: number; end: number; from: Vec; to: Vec };

export interface RunnerScript {
  /** 0 the batter, 1 to 3 the base he started on. */
  from: number;
  /** Where he runs after leaving (and after any hold), and when he leaves. */
  route: Vec[];
  leaveAt: number;
  /** Halfway on a bloop, or on the bag tagging up: he waits there until `until`. */
  holdAt?: { p: Vec; until: number };
  speed: number;
  /** When he first reaches the base he finishes on. */
  arriveAt: number;
  /** Every base he reaches, and when (4 is home). */
  touches: { base: number; at: number }[];
  /** When he has finished moving. */
  doneAt: number;
  finish: 'stand' | 'slide' | 'overrun' | 'turn-and-back' | 'score' | 'out' | 'retreat';
  /** He slides in (a scoring runner slides into home, then cheers). */
  slides?: boolean;
  /** A runner who is out leaves the field no sooner than this (after the catch that retires him). */
  retireAt?: number;
}

export type PlayEvent =
  | { at: number; type: 'catch'; by: Position }
  | { at: number; type: 'out'; who: number; base?: number }
  | { at: number; type: 'run'; who: number }
  | { at: number; type: 'safe'; base: number }
  | { at: number; type: 'wall' | 'land' | 'dust'; p: Vec };

export interface PlayScript {
  /** Contiguous in time. */
  legs: BallLeg[];
  /** Every position has at least one action. */
  fielders: Record<Position, FielderAction[]>;
  runners: RunnerScript[];
  events: PlayEvent[];
  /** What the camera frames from a time on, besides the ball. */
  frames: { from: number; points: Vec[] }[];
  duration: number;
  /** Who fields the ball first. */
  fielder: Position;
  /** What each position does, from the defence's rules (`watch` is the only idle one). */
  roles: Record<Position, string>;
}

export interface PlayInput {
  ball: BattedBall;
  /** The rules' result: who moves where, who is out. */
  moves: Move[];
  retired: number[];
  /** Before the play. */
  bases: Bases;
  outs: number;
  call: HitKind | OutCall;
  /** Where each fielder really stands now. */
  spots: Record<Position, Vec>;
  /** Where each runner stands now: 0 is the batter at the plate, 1 to 3 the bases. */
  leads: (Vec | null)[];
  /** The runs that count (the mercy rule or a walk-off can cut them short). */
  runs?: number;
  /** A hit: the runner from this base tried for `base` and was thrown out there (a tag). */
  thrownOut?: { from: number; base: number };
}

// ---------- Small geometry ----------

const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.z - b.z);
const dist3 = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const at = (x: number, z: number, y = 0): Vec => ({ x, y, z });
const toward = (from: Vec, to: Vec, by: number): Vec => {
  const d = Math.max(dist(from, to), 1e-6);
  return at(from.x + ((to.x - from.x) / d) * by, from.z + ((to.z - from.z) / d) * by);
};
const DIAMOND_CENTRE = at(0, BASE_SPOTS[2].z / 2);

// ---------- Rounding the bases ----------

/** How far out the runner bows before a base, and how far in front of and past it he turns. */
const BEND = 1.2;
const LEAD_IN = 2;
const LEAD_OUT = 2;

/**
 * The points a runner passes after leaving base `fromBase` (0 is home plate) to reach `toBase`
 * (4 is home): a curve at each base he passes (he bows out towards foul ground before the bag,
 * cuts across its inside corner, then heads for the next), and the base itself where he stops.
 * `baseAt` says which point is each base.
 */
export function roundRouteInfo(
  fromBase: number,
  toBase: number,
): { points: Vec[]; baseAt: Record<number, number> } {
  const points: Vec[] = [];
  const baseAt: Record<number, number> = {};
  for (let b = fromBase + 1; b <= toBase; b++) {
    const spot = baseSpot(b);
    if (b < toBase) {
      const prev = baseSpot(b - 1);
      const next = baseSpot(b + 1);
      const dIn = Math.max(dist(prev, spot), 1e-6);
      const dOut = Math.max(dist(spot, next), 1e-6);
      const inX = (spot.x - prev.x) / dIn;
      const inZ = (spot.z - prev.z) / dIn;
      const outX = (next.x - spot.x) / dOut;
      const outZ = (next.z - spot.z) / dOut;
      const awayD = Math.max(dist(spot, DIAMOND_CENTRE), 1e-6);
      const awayX = (spot.x - DIAMOND_CENTRE.x) / awayD;
      const awayZ = (spot.z - DIAMOND_CENTRE.z) / awayD;
      points.push(at(spot.x - inX * LEAD_IN + awayX * BEND, spot.z - inZ * LEAD_IN + awayZ * BEND));
      baseAt[b] = points.length;
      points.push(at(spot.x - awayX * 0.2, spot.z - awayZ * 0.2));
      points.push(at(spot.x + outX * LEAD_OUT, spot.z + outZ * LEAD_OUT));
    } else {
      baseAt[b] = points.length;
      points.push(at(spot.x, spot.z));
    }
  }
  return { points, baseAt };
}

/** The points a runner passes going from one base to another, curving round each base. */
export function roundRoute(fromBase: number, toBase: number): Vec[] {
  return roundRouteInfo(fromBase, toBase).points;
}

// ---------- Where a fielder is, from his actions ----------

interface Segment {
  t0: number;
  from: Vec;
  to: Vec;
  t1: number;
  /** Already running when it began (no speeding up). */
  running: boolean;
  speed: number;
}

/**
 * A fielder's positions over time, replaying his `run` actions from where he starts. A run that
 * begins from standing speeds up first (see `gait.ts`); one that begins as the last ended does not.
 */
export function fielderTrack(actions: FielderAction[], start: Vec): (t: number) => Vec {
  const segments: Segment[] = [];
  const positionAt = (t: number): Vec => {
    let pos = start;
    for (const s of segments) {
      if (t < s.t0) break;
      if (t >= s.t1) pos = s.to;
      else {
        const d = dist(s.from, s.to);
        const gone = s.running ? s.speed * (t - s.t0) : runDistance(t - s.t0, d, s.speed);
        const k = Math.min(gone / Math.max(d, 1e-6), 1);
        return at(s.from.x + (s.to.x - s.from.x) * k, s.from.z + (s.to.z - s.from.z) * k);
      }
    }
    return pos;
  };
  for (const a of [...actions].sort((x, y) => x.at - y.at)) {
    if (a.do !== 'run') continue;
    const from = positionAt(a.at);
    const previous = segments.at(-1);
    const running = previous !== undefined && a.at <= previous.t1 + 1e-6;
    segments.push({
      t0: a.at,
      from,
      to: a.to,
      t1: a.at + travelTime(dist(from, a.to), a.speed, running),
      running,
      speed: a.speed,
    });
  }
  return positionAt;
}

// ---------- The planner ----------

const emptyFielders = (): Record<Position, FielderAction[]> =>
  Object.fromEntries(POSITIONS.map((p) => [p, [] as FielderAction[]])) as Record<
    Position,
    FielderAction[]
  >;

const isOutfielder = (p: Position) => OUTFIELDERS.includes(p);

/** The time the ball takes to fly `d` units in a style, and the delay from catch to release. */
function throwTiming(
  by: Position,
  d: number,
): {
  style: 'overhand' | 'flip' | 'lob';
  speed: number;
  release: number;
} {
  if (!isOutfielder(by) && d <= 6) {
    return { style: 'flip', speed: FLIP_SPEED, release: RELEASE_FLIP };
  }
  return isOutfielder(by)
    ? { style: 'overhand', speed: THROW_SPEED_OF, release: RELEASE_OF }
    : { style: 'overhand', speed: THROW_SPEED_IF, release: RELEASE_IF };
}

/**
 * When a hit picked up at `tp` gets to `base` with nobody dawdling: the fielder gathers it and
 * throws, through a relay man on a double or a triple. The runners are sent by this, and the play
 * is acted out to it.
 */
export function throwArrival(
  kind: HitKind,
  fielder: Position,
  tp: number,
  pickup: Vec,
  base: number,
): number {
  const total = dist(pickup, throwSpot(base));
  const t = tp + gatherFor(kind);
  if (!isOutfielder(fielder)) return t + RELEASE_IF + total / THROW_SPEED_IF;
  if (hitOfKind(kind) === 'single') return t + RELEASE_OF + total / THROW_SPEED_OF;
  const first = Math.min(0.45 * dist(pickup, baseSpot(base)), 14);
  return (
    t + RELEASE_OF + first / THROW_SPEED_OF + RELAY_TRANSFER + (total - first) / THROW_SPEED_IF
  );
}

interface RunnerBuild {
  move: Move;
  start: Vec;
  leaveAt: number;
  speed: number;
  hold?: { p: Vec; until: number };
  tail: 'none' | 'turn' | 'overrun';
}

/** Plays the runner's route out in time: when he touches each base and when he stops. */
function runRunner(r: RunnerBuild): RunnerScript {
  const { move } = r;
  const info = roundRouteInfo(move.from, move.to);
  const route = [...info.points];
  let t = r.leaveAt;
  let pos = r.start;
  const touches: { base: number; at: number }[] = [];
  if (r.hold) {
    t = Math.max(t + runTime(dist(pos, r.hold.p), r.speed), r.hold.until);
    pos = r.hold.p;
  }
  const baseIndex = Object.fromEntries(Object.entries(info.baseAt).map(([b, i]) => [i, Number(b)]));
  // He sets off from standing, so the clock along the route is the run's, not the legs'.
  const set = t;
  let gone = 0;
  route.forEach((p, i) => {
    gone += dist(pos, p);
    pos = p;
    t = set + runTime(gone, r.speed);
    if (baseIndex[i] !== undefined) touches.push({ base: baseIndex[i], at: t });
  });
  const arriveAt = t;
  const end = baseSpot(move.to);
  if (move.to < 4 && r.tail !== 'none') {
    // A turn past the bag towards the next base (or straight on, after first), and back.
    const prev = baseSpot(move.to - 1);
    const next = baseSpot(move.to + 1);
    const beyond =
      r.tail === 'overrun'
        ? toward(end, at(2 * end.x - prev.x, 2 * end.z - prev.z), 2)
        : toward(end, next, 2);
    route.push(beyond, at(end.x, end.z));
    t += (dist(end, beyond) * 2) / r.speed;
  }
  const score = move.to >= 4;
  return {
    from: move.from,
    route,
    leaveAt: r.leaveAt,
    holdAt: r.hold,
    speed: r.speed,
    arriveAt,
    touches,
    doneAt: t,
    finish: score
      ? 'score'
      : r.tail === 'overrun'
        ? 'overrun'
        : r.tail === 'turn'
          ? 'turn-and-back'
          : 'stand',
  };
}

const touchAt = (r: RunnerScript, base: number): number | undefined =>
  r.touches.find((x) => x.base === base)?.at;

/** Plans the play. Deterministic: all randomness comes in through the ball and the rules' picks. */
export function planPlay(input: PlayInput): PlayScript {
  const kind = input.call as HitKind;
  if (typeof input.call === 'string') {
    return planHit(input, kind);
  }
  return planOut(input, input.call);
}

/** The rules' moves for a scoring cap: the first `runs` scorers by arrival count. */
function planHit(input: PlayInput, kind: HitKind): PlayScript {
  const { ball, moves, spots } = input;
  const hit = hitOfKind(kind);
  const homer = hit === 'homer';
  const fielders = emptyFielders();
  const events: PlayEvent[] = [];
  const legs: BallLeg[] = [];
  const frames: { from: number; points: Vec[] }[] = [{ from: 0, points: [] }];

  // Where each fielder will be, and from when, as he is given jobs.
  const agent: Record<string, { pos: Vec; t: number }> = {};
  for (const p of POSITIONS) agent[p] = { pos: spots[p], t: 0 };
  const run = (p: Position, to: Vec, startAt = REACTION, face?: Vec): number => {
    const a = agent[p];
    const from = a.pos;
    const begin = Math.max(startAt, a.t);
    const d = dist(from, to);
    if (d < 0.05) return Math.max(begin, a.t);
    const speed = speedOf(p);
    const arrive = begin + travelTime(d, speed, a.t > 0 && begin <= a.t + 1e-9);
    fielders[p].push({ at: begin, do: 'run', to: at(to.x, to.z), speed, face });
    a.pos = at(to.x, to.z);
    a.t = arrive;
    return arrive;
  };
  const pose = (p: Position, time: number, which: FielderPose, towardPoint?: Vec, side?: -1 | 1) =>
    fielders[p].push({ at: time, do: 'pose', pose: which, toward: towardPoint, side });
  const face = (p: Position, time: number, point: Vec) =>
    fielders[p].push({ at: time, do: 'face', point });

  // ---------- Runners ----------
  const scorers = moves.filter((m) => m.to >= 4);
  const cap = input.runs ?? scorers.length;

  const buildRunners = (
    batterTiming: { start: number; speed: number },
    tails: Map<number, 'none' | 'turn' | 'overrun'>,
  ): RunnerScript[] =>
    moves.map((move) => {
      const batter = move.from === 0;
      const start = input.leads[move.from] ?? baseSpot(move.from);
      let hold: { p: Vec; until: number } | undefined;
      if (!batter && kind === 'single-bloop') {
        const first = baseSpot(move.from + 1);
        hold = {
          p: at(start.x + (first.x - start.x) * 0.62, start.z + (first.z - start.z) * 0.62),
          until: ball.firstTouch.t + 0.1,
        };
      }
      return runRunner({
        move,
        start,
        leaveAt: batter ? batterTiming.start : RUNNER_START,
        speed: batter ? batterTiming.speed : homer ? TROT_SPEED : LEAD_SPEED,
        hold,
        tail: move.to >= 4 ? 'none' : (tails.get(move.from) ?? 'turn'),
      });
    });

  // ---------- Home runs: nobody throws ----------
  if (homer) {
    const runners = buildRunners({ start: BATTER_START, speed: TROT_SPEED }, new Map());
    const fieldMan = wallFielder(ball.zone, ball.theta);
    const wall = wallSpot(ball.theta);
    const crossing = (() => {
      const p = at(0, 0, 0);
      for (let t = 0; t <= ball.airTime; t += 0.01) {
        ball.position(t, p);
        if (Math.hypot(p.x, p.z) >= wallRadius(fieldAngle(p))) return t;
      }
      return ball.airTime;
    })();
    for (const p of POSITIONS) {
      if (p === fieldMan) {
        const arrive = run(p, wall);
        face(p, arrive, ball.firstTouch.p);
        if (kind === 'homer-scraper') {
          pose(p, Math.max(arrive, crossing - 0.3), 'leap', ball.firstTouch.p);
        } else {
          pose(p, arrive, 'watch', ball.firstTouch.p);
        }
      } else if (OUTFIELDERS.includes(p) && p !== fieldMan) {
        // The outfielder next to him drifts back too.
        const out = toward(spots[p], at(spots[p].x * 2, spots[p].z * 2 - 6), 3);
        const arrive = run(p, out);
        pose(p, arrive, 'watch', ball.firstTouch.p);
      } else {
        face(p, REACTION, ball.firstTouch.p);
        pose(p, REACTION, 'watch', ball.firstTouch.p);
      }
    }
    legs.push({ kind: 'batted', start: 0, end: ball.end, ball });
    let credited = 0;
    for (const r of [...runners].sort((a, b) => a.arriveAt - b.arriveAt)) {
      if (credited < cap) {
        credited++;
        events.push({ at: r.arriveAt, type: 'run', who: r.from });
      }
    }
    const done = Math.max(...runners.map((r) => r.doneAt));
    return {
      legs,
      fielders,
      runners,
      events: events.sort((a, b) => a.at - b.at),
      frames,
      duration: Math.max(ball.end + 0.9, done + 0.6, 4.2),
      fielder: fieldMan,
      roles: Object.fromEntries(
        POSITIONS.map((p) => [p, p === fieldMan ? 'field' : 'watch']),
      ) as Record<Position, string>,
    };
  }

  // ---------- Who fields it, and when ----------
  const chopper = kind === 'single-chopper';
  const pick = pickFielder(kind, ball, spots);
  const F = pick.fielder;
  if (pick.chase) {
    // Off the wall and away from him: he runs to where it hits, then turns after it.
    run(F, pick.chase.p);
    agent[F] = { pos: pick.chase.pos, t: Math.min(agent[F].t, pick.chase.until) };
  }
  const tp = Math.max(pick.t, run(F, pick.p, pick.chase?.until));
  const pickup = at(pick.p.x, pick.p.z);

  // ---------- Where the throw goes ----------
  // To the base furthest round where the throw makes it close, else where it is close enough to
  // try; if there is none, ahead of the batter. (A runner the throw would beat was not sent.) A
  // triple is always a throw to third: that is the play everybody is watching.
  const early = buildRunners({ start: BATTER_START, speed: RUN_SPEED }, new Map());
  const closeAt = (within: number) =>
    (hit === 'triple' ? [3] : [4, 3, 2]).find((b) => {
      const going = early.filter((r) => moves.some((m) => m.from === r.from && m.to === b));
      if (!going.length || chopper) return false;
      const margin =
        throwArrival(kind, F, tp, pickup, b) - Math.max(...going.map((r) => r.arriveAt));
      return margin >= SAFE_MARGIN - MOST_DELAY && margin <= within;
    });
  const close = closeAt(SAFE_MARGIN + MOST_HURRY) ?? closeAt(SLIDE_IF_WITHIN + MOST_HURRY);
  const batterTo = moves.find((m) => m.from === 0)?.to ?? 1;
  const thrownOut = input.thrownOut;
  const target = thrownOut ? thrownOut.base : chopper ? 1 : (close ?? Math.max(batterTo, 2));
  const through0 = true;
  const base = (opts: { through: boolean }) =>
    assignDefense({
      kind,
      theta: ball.theta,
      zone: ball.zone,
      fielder: F,
      pickup,
      target,
      moves,
      through: opts.through,
    });
  const assigned = base({ through: through0 });
  const throughMatters = assigned.P.role !== base({ through: false }).P.role;
  const holder = (role: Assignment['role'], b?: number): Position | undefined =>
    POSITIONS.find((p) => {
      const a = assigned[p];
      return a.role === role && (b === undefined || (a.role === 'cover' && a.base === b));
    });
  const relayMan = holder('relay');
  const cutoffMan = holder('cutoff');
  // The trailing middle infielder who ends up on the bag covers it too.
  const baseman =
    holder('cover', target) ??
    POSITIONS.find((p) => {
      const a = assigned[p];
      return a.role === 'trail' && dist(a.at, coverSpot(target)) < 0.1;
    });
  const spotOf = (p: Position, a: Assignment): Vec => ('at' in a && a.at ? a.at : spots[p]);

  // The cover men, relay and the rest are on their way at the first moment; when each is ready.
  const ready: Record<string, number> = {};
  for (const p of POSITIONS) {
    if (p === F) {
      ready[p] = agent[p].t;
      continue;
    }
    const a = assigned[p];
    if (a.role === 'watch' || a.role === 'callForIt') {
      ready[p] = 0;
      continue;
    }
    // Whether the pitcher backs up depends on whether the throw goes through; he goes later.
    if (p === 'P' && a.role === 'backupBase' && throughMatters) {
      ready[p] = 0;
      continue;
    }
    // The first baseman who comes over to cover second waits for the trailing infielder to cross.
    const waits =
      p === '1B' &&
      a.role === 'cover' &&
      a.base === 2 &&
      POSITIONS.some((q) => assigned[q].role === 'trail');
    ready[p] = run(p, spotOf(p, a), waits ? REACTION + 0.3 : REACTION);
  }
  const spotFor = (p: Position): Vec => agent[p].pos;

  // ---------- The throws ----------
  const origin = at(pickup.x, pickup.z, 1.3);

  interface Hop {
    from: Vec;
    to: Vec;
    by: Position;
    to_: Position;
    style: 'overhand' | 'flip' | 'lob';
    start: number;
    end: number;
  }

  /** The throws, from the fielder's release times and the receivers' being ready. */
  const chain = (opts: {
    through: boolean;
    delayF: number;
    delayR: number;
    relaySkipLob?: boolean;
  }): { hops: Hop[]; arriveTarget: number | null; holder: Position; holdFrom: number } => {
    const hops: Hop[] = [];
    const t = tp + gatherFor(kind);
    const throwFrom = (
      by: Position,
      from: Vec,
      to_: Position,
      to: Vec,
      release: number,
      speedOverride?: 'lob',
    ) => {
      const d = dist(from, to);
      const timing = throwTiming(by, d);
      const style = speedOverride ?? timing.style;
      const speed = speedOverride === 'lob' ? LOB_SPEED : timing.speed;
      const dur = dist3(from, to) / speed;
      // The receiver must be there: wait if he is not.
      const start = Math.max(release, (ready[to_] ?? 0) - dur);
      const hop: Hop = { from, to, by, to_, style, start, end: start + dur };
      hops.push(hop);
      return hop;
    };
    if (chopper) {
      const firstMan = baseman ?? '1B';
      const d = dist(pickup, throwSpot(1));
      const timing = throwTiming(F, d);
      const hop = throwFrom(F, origin, firstMan, throwSpot(1), t + timing.release + opts.delayF);
      return { hops, arriveTarget: hop.end, holder: firstMan, holdFrom: hop.end };
    }
    const first = relayMan ?? cutoffMan;
    const timing0 = throwTiming(F, 30);
    if (opts.through && !relayMan && baseman) {
      // A throw through the cutoff man, straight to the base.
      const hop = throwFrom(
        F,
        origin,
        baseman,
        throwSpot(target),
        t + timing0.release + opts.delayF,
      );
      return { hops, arriveTarget: hop.end, holder: baseman, holdFrom: hop.end };
    }
    if (!first) {
      // Nobody to cut it (should not happen): straight to the pitcher.
      const hop = throwFrom(
        F,
        origin,
        'P',
        at(spotFor('P').x, spotFor('P').z, 1.0 + MOUND_HEIGHT),
        t + timing0.release,
      );
      return { hops: [hop], arriveTarget: null, holder: 'P', holdFrom: hop.end };
    }
    const firstSpot = at(spotFor(first).x, spotFor(first).z, 1.3);
    const hop1 = throwFrom(F, origin, first, firstSpot, t + timing0.release + opts.delayF);
    const caught = hop1.end;
    if (opts.through && relayMan && baseman) {
      const rel = caught + RELAY_TRANSFER + opts.delayR;
      const hop2 = throwFrom(first, firstSpot, baseman, throwSpot(target), rel);
      return { hops, arriveTarget: hop2.end, holder: baseman, holdFrom: hop2.end };
    }
    // Cut: the cutoff man holds the ball, looks the runners back, and lobs it to the pitcher.
    // He keeps it until nobody is running any more.
    const hold = Math.max(caught + 0.3, ...runners.map((r) => r.arriveAt + 0.1));
    const pitcherSpot = at(spotFor('P').x, spotFor('P').z, MOUND_HEIGHT + 1.0);
    const lobDistance = dist(firstSpot, pitcherSpot);
    const lob = lobDistance > 12 ? undefined : ('lob' as const);
    const hop2 = throwFrom(
      first,
      firstSpot,
      'P',
      pitcherSpot,
      hold + (lob ? RELEASE_FLIP : RELEASE_IF),
      lob,
    );
    if (hop2.end > PLAY_MAX - 0.4) {
      hops.pop();
      return { hops, arriveTarget: null, holder: first, holdFrom: caught };
    }
    return { hops, arriveTarget: null, holder: 'P', holdFrom: hop2.end };
  };

  // ---------- Making the runners safe ----------
  let delayF = 0;
  let delayR = 0;
  let through = target > 0;
  const sliders: RunnerScript[] = [];
  // The runner or runners heading for the base the ball goes to.
  const arrivals = (runners: RunnerScript[]) =>
    runners.map((r) => touchAt(r, target)).filter((x): x is number => x !== undefined);
  const headingForTarget = moves.some((m) => m.to >= target && m.to === target) || chopper;

  let batterTiming = { start: BATTER_START, speed: RUN_SPEED };
  let tails = new Map<number, 'none' | 'turn' | 'overrun'>();
  let runners = buildRunners(batterTiming, tails);
  let plan = chain({ through, delayF, delayR });

  if (chopper) {
    // A close play at first: the batter's start and speed and the fielder's release are set so
    // the ball arrives `SAFE_MARGIN` after him.
    const lenToFirst = roundRouteInfo(0, 1).points.reduce(
      (n, p, i, all) => n + dist(i ? all[i - 1] : (input.leads[0] ?? baseSpot(0)), p),
      0,
    );
    const natural = chain({ through: true, delayF: 0, delayR: 0 }).arriveTarget ?? tp + 1;
    const wantedBatter = natural - SAFE_MARGIN;
    let speed = RUN_SPEED;
    let start = Math.min(Math.max(wantedBatter - runTime(lenToFirst, speed), 0.15), 0.45);
    if (wantedBatter - start > runTime(lenToFirst, CHOPPER_SLOWEST)) {
      // Slower, not later: a batter who dawdles looks wrong.
      speed = Math.max(speedToCover(lenToFirst, wantedBatter - start), CHOPPER_SLOWEST);
    }
    start = Math.min(Math.max(wantedBatter - runTime(lenToFirst, speed), 0.15), 0.45);
    batterTiming = { start, speed };
    tails = new Map([[0, 'overrun']]);
    runners = buildRunners(batterTiming, tails);
    const batterAt = touchAt(
      runners.find((r) => r.from === 0)!,
      1,
    )!;
    // Release the ball so it arrives a close second.
    const base0 = chain({ through: true, delayF: 0, delayR: 0 }).arriveTarget ?? tp;
    delayF = Math.max(batterAt + SAFE_MARGIN - base0, -0.1);
    plan = chain({ through: true, delayF, delayR });
    // Never beaten: hold the ball longer if it would be.
    for (let i = 0; i < 6 && (plan.arriveTarget ?? 0) < batterAt + SAFE_MARGIN - 1e-6; i++) {
      delayF += batterAt + SAFE_MARGIN - (plan.arriveTarget ?? 0);
      plan = chain({ through: true, delayF, delayR });
    }
  } else if (thrownOut) {
    // The ball goes straight for the base he is running to, and gets there first.
    through = true;
    delayF = -Math.min(MOST_HURRY, gatherFor(kind));
    plan = chain({ through, delayF, delayR });
    // The runners who got there first are safe: the throw is not in before them.
    for (let i = 0; i < 5 && arrivals(runners).length; i++) {
      const need = Math.max(...arrivals(runners)) + SAFE_MARGIN - (plan.arriveTarget ?? 0);
      if (need <= 1e-6) break;
      delayF += need;
      plan = chain({ through, delayF, delayR });
    }
  } else if (!headingForTarget) {
    through = false;
    plan = chain({ through, delayF, delayR });
  } else {
    const lastRunner = () => Math.max(...arrivals(runners));
    let m = (plan.arriveTarget ?? Infinity) - lastRunner();
    if (m < SAFE_MARGIN) {
      const need = SAFE_MARGIN - m;
      delayF = Math.min(need, MOST_DELAY);
      plan = chain({ through, delayF, delayR });
      m = (plan.arriveTarget ?? Infinity) - lastRunner();
      if (m < SAFE_MARGIN - 1e-6 && relayMan) {
        delayR = Math.min(SAFE_MARGIN - m, MOST_DELAY - delayF);
        plan = chain({ through, delayF, delayR });
        m = (plan.arriveTarget ?? Infinity) - lastRunner();
      }
      if (m < SAFE_MARGIN - 1e-6) through = false;
    }
    if (through && m > SLIDE_IF_WITHIN + MOST_HURRY) through = false;
    if (through && m > SAFE_MARGIN) {
      // He hurries it, to make it closer.
      delayF -= Math.min(m - SAFE_MARGIN, MOST_HURRY);
      plan = chain({ through, delayF, delayR });
    }
    if (!through) {
      delayF = 0;
      delayR = 0;
      plan = chain({ through: false, delayF, delayR });
    } else {
      // The runner who arrives last slides.
      const last = [...runners]
        .filter((r) => touchAt(r, target) !== undefined)
        .sort((a, b) => (touchAt(b, target) ?? 0) - (touchAt(a, target) ?? 0))[0];
      if (last) {
        last.slides = true;
        if (last.finish !== 'score') last.finish = 'slide';
        sliders.push(last);
      }
    }
  }

  // ---------- Fielders' actions ----------
  const assignedNow = base({ through });
  if (throughMatters && assignedNow.P.role === 'backupBase') {
    ready.P = run('P', spotOf('P', assignedNow.P));
  }

  // The fielder's pickup, and his throw.
  const tPose = Math.max(agent[F].t, tp - 0.15);
  pose(F, tPose, chopper ? 'barehand' : 'scoop', ball.rest);
  events.push({ at: tp, type: 'catch', by: F });
  if (ball.firstTouch.what === 'wall') {
    events.push({ at: ball.firstTouch.t, type: 'wall', p: ball.firstTouch.p });
  } else if (ball.firstTouch.what === 'ground' && ball.firstTouch.t < tp) {
    events.push({ at: ball.firstTouch.t, type: 'land', p: ball.firstTouch.p });
  }
  if (ball.kick) events.push({ at: ball.kick.t, type: 'wall', p: ball.kick.p });

  legs.push({ kind: 'batted', start: 0, end: tp, ball });
  let cursor = tp;
  let holdBy: Position = F;
  let holdFrom = tp;
  const throwPoseFor = (hop: Hop) => {
    const timing = hop.style === 'flip' ? 'flip' : hop.style === 'lob' ? 'lob' : 'throw';
    const lead =
      hop.style === 'flip'
        ? RELEASE_FLIP
        : hop.style === 'lob'
          ? RELEASE_FLIP
          : isOutfielder(hop.by)
            ? RELEASE_OF
            : RELEASE_IF;
    face(hop.by, Math.max(hop.start - lead - 0.1, 0), hop.to);
    pose(hop.by, Math.max(hop.start - lead, 0), timing, hop.to);
  };
  for (const hop of plan.hops) {
    if (hop.start - 0.12 > cursor) {
      legs.push({ kind: 'held', start: cursor, end: hop.start - 0.12, by: holdBy, hand: 'L' });
      cursor = hop.start - 0.12;
    }
    if (hop.start > cursor) {
      legs.push({ kind: 'held', start: cursor, end: hop.start, by: holdBy, hand: 'R' });
    }
    throwPoseFor(hop);
    legs.push({
      kind: 'throw',
      start: hop.start,
      end: hop.end,
      from: hop.from,
      to: hop.to,
      lift: throwLift(dist(hop.from, hop.to)),
      by: hop.by,
      to_: hop.to_,
      style: hop.style,
    });
    cursor = hop.end;
    holdBy = hop.to_;
    holdFrom = hop.end;
    events.push({ at: hop.end, type: 'catch', by: hop.to_ });
    // The receiver gets his glove up.
    pose(
      hop.to_,
      Math.max(hop.end - 0.3, 0),
      hop.to_ === '1B' && chopper ? 'stretch' : 'receive',
      hop.from,
    );
    face(hop.to_, Math.max(hop.end - 0.35, 0), hop.from);
  }
  // A cutoff man lets a throw through: no catch.
  if (plan.hops.length === 1 && through && !relayMan && cutoffMan) {
    const hop = plan.hops[0];
    pose(cutoffMan, Math.max(hop.start + 0.1, 0), 'let-go', hop.to);
    face(cutoffMan, Math.max(hop.start, 0), hop.to);
  }

  // ---------- The runner thrown out ----------
  if (thrownOut) {
    const arrives = plan.arriveTarget ?? tp + 1;
    const outAt = arrives + TAG_DELAY;
    const start = input.leads[thrownOut.from] ?? baseSpot(thrownOut.from);
    const speed = speedFor(thrownOut.from, thrownOut.base, start, RUNNER_START, outAt + OUT_MARGIN);
    runners.push(outRunner(thrownOut.from, thrownOut.base, start, RUNNER_START, speed));
    events.push({ at: outAt, type: 'out', who: thrownOut.from, base: thrownOut.base });
    const taker = plan.hops.at(-1)?.to_;
    if (taker) pose(taker, arrives - 0.05, 'tag', baseSpot(thrownOut.base));
  }

  // ---------- Runners' finishes and events ----------
  let credited = 0;
  for (const r of [...runners].sort((x, y) => x.arriveAt - y.arriveAt)) {
    if (r.finish === 'score' && credited < cap) {
      credited++;
      events.push({ at: r.arriveAt, type: 'run', who: r.from });
    }
  }
  for (const r of sliders) {
    events.push({ at: r.arriveAt, type: 'safe', base: moves.find((m) => m.from === r.from)!.to });
  }
  if (chopper) {
    const batterRunner = runners.find((r) => r.from === 0)!;
    events.push({ at: batterRunner.arriveAt, type: 'safe', base: 1 });
  }
  // ---------- Idle infielders who the ball goes past ----------
  // One whose spot is within 3.5 of a ground ball's path chases it and dives and misses; one
  // within 2.5 sideways of a line drive leaps and misses. Never anybody who has a job.
  const grounder = kind === 'single-grounder' || kind === 'single-chopper';
  const liner = kind === 'single-liner';
  if (grounder || liner) {
    const probe = at(0, 0);
    for (const p of ['1B', '2B', 'SS', '3B'] as Position[]) {
      if (p === F || assignedNow[p].role !== 'watch' || fielders[p].some((a) => a.do === 'run')) {
        continue;
      }
      const from = spots[p];
      let best = { d: Infinity, t: 0, x: 0, z: 0, y: 0 };
      for (let t = 0.05; t <= Math.min(tp, ball.end); t += 0.05) {
        ball.position(t, probe);
        const d = Math.hypot(probe.x - from.x, probe.z - from.z);
        if (d < best.d) best = { d, t, x: probe.x, z: probe.z, y: probe.y };
      }
      const reach = liner ? 2.5 : 3.5;
      // He cannot leap for a ball that passes right through him, and not for one above his reach.
      if (best.d > reach || (liner && (best.y > 2.8 || best.d < 1.2))) continue;
      const g = at(best.x, best.z);
      const side = (g.x - from.x) * -(g.z - from.z) > 0 ? 1 : -1;
      if (grounder) {
        // He steps towards it but stops (or gives way) to stay a good step clear of its path.
        const throws = legs.filter((l) => l.kind === 'throw');
        const nearThrow = (x: number, z: number) =>
          Math.min(
            Infinity,
            ...throws.map((l) => {
              if (l.kind !== 'throw') return Infinity;
              const dx = l.to.x - l.from.x;
              const dz = l.to.z - l.from.z;
              const u = Math.min(
                Math.max(((x - l.from.x) * dx + (z - l.from.z) * dz) / (dx * dx + dz * dz || 1), 0),
                1,
              );
              return Math.hypot(l.from.x + dx * u - x, l.from.z + dz * u - z);
            }),
          );
        const dir = toward(from, g, 1);
        const clear = (x: number, z: number) => {
          let least = Infinity;
          for (let t = 0.05; t <= Math.min(tp, ball.end); t += 0.05) {
            ball.position(t, probe);
            least = Math.min(least, Math.hypot(probe.x - x, probe.z - z));
          }
          return least;
        };
        // He steps towards the ball as far as he can and still stay a good step clear of its path.
        let run1 = best.d;
        let c = at(from.x + (dir.x - from.x) * run1, from.z + (dir.z - from.z) * run1);
        while (run1 > -4 && (clear(c.x, c.z) < 1.4 || nearThrow(c.x, c.z) < 1.5)) {
          run1 -= 0.25;
          c = at(from.x + (dir.x - from.x) * run1, from.z + (dir.z - from.z) * run1);
        }
        const arrived = run(p, c, REACTION + 0.05);
        pose(p, Math.max(arrived, best.t - 0.3), 'dive-miss', g, side as -1 | 1);
        // He gets up and stays where he is, or moves clear if the throws would go through him.
      } else {
        face(p, REACTION, g);
        pose(p, Math.max(best.t - 0.25, REACTION), 'leap', g, side as -1 | 1);
      }
    }
  }

  // Fielders with nothing else to do turn to the ball.
  for (const p of POSITIONS) {
    if (!fielders[p].length) face(p, REACTION, pickup);
    // Those who have run somewhere face the play when they get there.
    const last = fielders[p].filter((a) => a.do === 'run').at(-1);
    if (last && last.do === 'run' && p !== F) {
      const arrive = agent[p].t;
      const done = fielders[p].some((a) => a.do === 'pose' && a.at >= arrive - 1e-6);
      if (!done) {
        const role = assignedNow[p].role;
        pose(p, arrive, role === 'cover' ? 'cover' : 'watch', pickup);
      }
    }
  }
  const lastRunner = Math.max(...runners.map((r) => r.doneAt));
  const ballEnd = Math.max(holdFrom, cursor);
  frames.push({
    from: Math.max(tp - 0.2, 0),
    points: [pickup, plan.hops[0] ? plan.hops[0].to : baseSpot(target), baseSpot(target)],
  });
  if (plan.hops.length > 1) {
    frames.push({
      from: plan.hops[0].end,
      points: [plan.hops[1].from, plan.hops[1].to, baseSpot(target)],
    });
  }
  const duration = Math.min(PLAY_MAX, Math.max(ballEnd + 0.4, lastRunner + 0.4));
  return {
    legs,
    fielders,
    runners,
    events: events.sort((a, b) => a.at - b.at),
    frames,
    duration,
    fielder: F,
    roles: Object.fromEntries(POSITIONS.map((p) => [p, assignedNow[p].role])) as Record<
      Position,
      string
    >,
  };
}

// ---------- Outs ----------

/** A runner who is put out: he runs to the base and is there after the ball. */
function outRunner(
  from: number,
  toBase: number,
  start: Vec,
  leaveAt: number,
  speed: number,
): RunnerScript {
  const r = runRunner({
    move: { from, to: toBase },
    start,
    leaveAt,
    speed,
    tail: 'none',
  });
  return { ...r, finish: 'out' };
}

/** Speed that gets a runner from `start` along a route to a base at `arrive`, between 4.2 and 7.4. */
function speedFor(
  from: number,
  toBase: number,
  start: Vec,
  leaveAt: number,
  arrive: number,
): number {
  const probe = runRunner({
    move: { from, to: toBase },
    start,
    leaveAt,
    speed: RUN_SPEED,
    tail: 'none',
  });
  let length = 0;
  let from_ = start;
  for (const p of probe.route) {
    length += dist(from_, p);
    from_ = p;
  }
  return Math.min(
    Math.max(speedToCover(length, Math.max(arrive - leaveAt, 0.05)), OUT_RUN_SLOWEST),
    OUT_RUN_FASTEST,
  );
}

/**
 * A runner who walks a path of points from `start`, after an optional hold, and finishes as told.
 * The bases he passes over are in `touches`.
 */
function walkRunner(
  from: number,
  start: Vec,
  points: Vec[],
  leaveAt: number,
  speed: number,
  finish: RunnerScript['finish'],
  hold?: { p: Vec; until: number },
): RunnerScript {
  let t = leaveAt;
  let pos = start;
  if (hold) {
    t = Math.max(t + runTime(dist(pos, hold.p), speed), hold.until);
    pos = hold.p;
  }
  const set = t;
  let gone = 0;
  const touches: { base: number; at: number }[] = [];
  for (const p of points) {
    gone += dist(pos, p);
    pos = p;
    t = set + runTime(gone, speed);
    for (let b = 1; b <= 4; b++) {
      if (dist(p, baseSpot(b)) < 0.5) touches.push({ base: b, at: t });
    }
  }
  return {
    from,
    route: points,
    leaveAt,
    holdAt: hold,
    speed,
    arriveAt: t,
    touches,
    doneAt: t,
    finish,
  };
}

/**
 * A runner who tags up (waits on his bag until `until`), then runs for `toBase` and is out there:
 * he reaches it no sooner than `arriveBy`, by slowing down and, if need be, by waiting.
 */
function taggedRunner(
  from: number,
  toBase: number,
  start: Vec,
  until: number,
  arriveBy: number,
): RunnerScript {
  const bag = baseSpot(from);
  const hold = { p: at(bag.x, bag.z), until };
  const build = (speed: number, wait: number) =>
    runRunner({
      move: { from, to: toBase },
      start,
      leaveAt: RUNNER_START,
      speed,
      hold: { p: hold.p, until: until + wait },
      tail: 'none',
    });
  let r = build(RUN_SPEED, 0);
  let length = 0;
  let pos = hold.p;
  for (const p of r.route) {
    length += dist(pos, p);
    pos = p;
  }
  const speed = Math.min(
    Math.max(speedToCover(length, Math.max(arriveBy - until, 0.05)), OUT_RUN_SLOWEST),
    OUT_RUN_FASTEST,
  );
  r = build(speed, 0);
  if (r.arriveAt < arriveBy) r = build(speed, arriveBy - r.arriveAt);
  return { ...r, finish: 'out' };
}

/** Plans an out when we pitch: the catch or the throws, the runners tagging or forced. */
function planOut(input: PlayInput, call: OutCall): PlayScript {
  const { ball, moves, spots } = input;
  const fielders = emptyFielders();
  const events: PlayEvent[] = [];
  const legs: BallLeg[] = [];
  const frames: { from: number; points: Vec[] }[] = [{ from: 0, points: [] }];
  const agent: Record<string, { pos: Vec; t: number }> = {};
  for (const p of POSITIONS) agent[p] = { pos: spots[p], t: 0 };
  const run = (p: Position, to: Vec, startAt = REACTION, minSpeed = 0): number => {
    const a = agent[p];
    const begin = Math.max(startAt, a.t);
    const d = dist(a.pos, to);
    if (d < 0.05) return Math.max(begin, a.t);
    const speed = Math.max(speedOf(p), minSpeed);
    fielders[p].push({ at: begin, do: 'run', to: at(to.x, to.z), speed });
    a.pos = at(to.x, to.z);
    a.t = begin + travelTime(d, speed, a.t > 0 && begin <= a.t + 1e-9);
    return a.t;
  };
  const pose = (p: Position, time: number, which: FielderPose, towardPoint?: Vec, side?: -1 | 1) =>
    fielders[p].push({ at: Math.max(time, 0), do: 'pose', pose: which, toward: towardPoint, side });
  const face = (p: Position, time: number, point: Vec) =>
    fielders[p].push({ at: Math.max(time, 0), do: 'face', point });
  const F = call.fielder;
  const air = ['pop', 'foul-pop', 'fly', 'liner', 'diving', 'double-off'].includes(call.kind);
  const cap = input.runs ?? moves.filter((m) => m.to >= 4).length;
  const runners: RunnerScript[] = [];
  const plate = input.leads[0] ?? baseSpot(0);
  const firstBag = baseSpot(1);
  let ballEnd: number;
  const tp = ball.end;
  const pickup = at(ball.rest.x, ball.rest.z);
  const sliders: RunnerScript[] = [];

  // Jobs everybody else has: covers for the bases runners go to, then backups.
  const busy = new Set<Position>([F]);
  const jobs: Partial<Record<Position, Vec>> = {};
  const give = (p: Position, to: Vec) => {
    busy.add(p);
    jobs[p] = to;
  };

  // What everybody's job is, from the textbook (the throws below follow these men).
  const outSteps =
    call.kind === 'double-off' || !air
      ? playOf(call).steps.map((x) => ({ by: x.by, base: x.base }))
      : [];
  const assigned = assignDefense({
    kind: call.kind,
    theta: ball.theta,
    zone: ball.zone,
    fielder: F,
    pickup,
    target: 0,
    moves,
    bases: input.bases,
    steps: outSteps,
  });
  /**
   * The throws of a play: from the catch at `tp` the ball goes (or the fielder walks) to each step's
   * base, and each step puts its man out when the ball is there. Returns when each out is and when
   * the ball is done with.
   */
  const runSteps = (
    play: GroundPlay,
    tp: number,
    pickup: Vec,
    look: number,
    onTo?: { by: Position; batterFast: number; batterUsual: number },
  ): {
    outAt: number[];
    end: number;
    lastThrow: number;
    threw: Partial<Record<Position, number>>;
    /** When the batter, safe, just beats the throw on to first. */
    batterBeats?: number;
  } => {
    const steps = play.steps;
    // Receivers go to their bags (the fielder, if he is one, goes after his throw).
    const ready: number[] = [];
    steps.forEach((step) => {
      if (step.by === F) {
        ready.push(-1);
        return;
      }
      give(step.by, coverSpot(step.base));
      ready.push(run(step.by, coverSpot(step.base)));
    });
    let t = tp;
    let holder: Position = F;
    let holdSpot = at(pickup.x, pickup.z, 1.3);
    let heldBefore = false;
    let lastThrowStart = tp;
    const threw: Partial<Record<Position, number>> = {};
    const outAt: number[] = [];
    steps.forEach((step, i) => {
      const bag = coverSpot(step.base);
      const hand = heldBefore ? 'R' : 'L';
      if (step.by === holder) {
        // He takes it to the bag himself.
        const begin = t + 0.15 + look;
        const reach = run(holder, bag, begin);
        pose(
          holder,
          begin,
          step.touch === 'tag' ? 'tag' : step.base === 1 ? 'stretch' : 'receive',
          bag,
        );
        legs.push({ kind: 'held', start: t, end: reach, by: holder, hand });
        t = reach;
        holdSpot = at(bag.x, bag.z, 1.3);
        outAt.push(reach);
      } else {
        const target = throwSpot(step.base);
        const d = dist(holdSpot, target);
        const timing = throwTiming(holder, d);
        const fresh = holder === F;
        const release = fresh ? timing.release : RELEASE_PIVOT;
        const dur = dist3(holdSpot, target) / timing.speed;
        const readyAt = ready[i] >= 0 ? ready[i] : run(step.by, bag, lastThrowStart + 0.1);
        const start = Math.max(t + release + (fresh && !heldBefore ? look : 0), readyAt - dur);
        legs.push({ kind: 'held', start: t, end: start, by: holder, hand });
        legs.push({
          kind: 'throw',
          start,
          end: start + dur,
          from: holdSpot,
          to: target,
          lift: throwLift(d),
          by: holder,
          to_: step.by,
          style: timing.style,
        });
        const lead = fresh ? (timing.style === 'flip' ? RELEASE_FLIP : RELEASE_IF) : RELEASE_PIVOT;
        pose(
          holder,
          start - lead,
          fresh ? (timing.style === 'flip' ? 'flip' : 'throw') : 'pivot',
          target,
        );
        pose(
          step.by,
          start + dur - 0.3,
          step.base === 1 && step.by === '1B' ? 'stretch' : 'receive',
          holdSpot,
        );
        events.push({ at: start + dur, type: 'catch', by: step.by });
        if (step.touch === 'tag') pose(step.by, start + dur - 0.05, 'tag', baseSpot(step.base));
        lastThrowStart = start;
        threw[holder] ??= start;
        t = start + dur;
        holder = step.by;
        holdSpot = at(target.x, target.z, 1.3);
        outAt.push(step.touch === 'tag' ? t + TAG_DELAY : t);
      }
      heldBefore = true;
    });

    // The out is made with the batter still on his way: the throw goes on to first, where he
    // just beats it. One that could not be close, or that he would not beat, is not thrown.
    let batterBeats: number | undefined;
    if (onTo && onTo.by !== holder) {
      const target = throwSpot(1);
      const d = dist(holdSpot, target);
      const timing = throwTiming(holder, d);
      const dur = dist3(holdSpot, target) / timing.speed;
      const readyAt = agent[onTo.by].t;
      const tagged = steps.at(-1)?.touch === 'tag' ? TAG_DELAY : 0;
      const soonest = Math.max(t + tagged + RELEASE_PIVOT, readyAt - dur) + dur;
      const end = Math.max(soonest, onTo.batterFast + SAFE_MARGIN);
      if (end - soonest <= MOST_DELAY && end - onTo.batterUsual <= SLIDE_IF_WITHIN) {
        const start = end - dur;
        batterBeats = Math.min(end - SAFE_MARGIN, onTo.batterUsual);
        legs.push({ kind: 'held', start: t, end: start, by: holder, hand: 'R' });
        legs.push({
          kind: 'throw',
          start,
          end,
          from: holdSpot,
          to: target,
          lift: throwLift(d),
          by: holder,
          to_: onTo.by,
          style: timing.style,
        });
        pose(holder, start - RELEASE_PIVOT, 'pivot', target);
        pose(onTo.by, end - 0.3, onTo.by === '1B' ? 'stretch' : 'receive', holdSpot);
        events.push({ at: end, type: 'catch', by: onTo.by });
        threw[holder] ??= start;
        lastThrowStart = start;
        holder = onTo.by;
        t = end;
      }
    }

    legs.push({ kind: 'held', start: t, end: t + 0.4, by: holder, hand: heldBefore ? 'R' : 'L' });
    return { outAt, end: t + 0.4, lastThrow: lastThrowStart, threw, batterBeats };
  };

  /** A runner caught off his base on a line drive: he breaks on contact, turns back and is out. */
  const doubledOff = (who: number, catchAt: number, arriveBy: number): RunnerScript => {
    const start = input.leads[who] ?? baseSpot(who);
    const bag = baseSpot(who);
    const forward = toward(bag, baseSpot(who + 1), 4.2);
    const until = catchAt + 0.1;
    const back = dist(forward, bag);
    const speed = Math.min(
      Math.max(speedToCover(back, Math.max(arriveBy - until, 0.05)), OUT_RUN_SLOWEST),
      OUT_RUN_FASTEST,
    );
    let r = walkRunner(who, start, [at(bag.x, bag.z)], RUNNER_START, speed, 'out', {
      p: forward,
      until,
    });
    if (r.arriveAt < arriveBy) {
      r = walkRunner(who, start, [at(bag.x, bag.z)], RUNNER_START, speed, 'out', {
        p: forward,
        until: until + arriveBy - r.arriveAt,
      });
    }
    return r;
  };

  if (air) {
    const stopShort = call.kind === 'diving' ? 1.2 : 0;
    const from = spots[F];
    const dir = toward(from, pickup, 1);
    const stop = stopShort
      ? at(pickup.x - (dir.x - from.x) * stopShort, pickup.z - (dir.z - from.z) * stopShort)
      : pickup;
    const lead = call.kind === 'diving' ? 0.4 : 0.1;
    const needed = speedToCover(dist(from, stop), Math.max(tp - lead - REACTION, 0.2));
    const arrive = run(F, stop, REACTION, needed);
    const ready = Math.min(arrive, tp - lead);
    if (call.kind === 'pop') {
      pose(F, REACTION + 0.05, 'call-for-it', pickup);
      pose(F, Math.max(ready, REACTION + 0.4), 'settle', pickup);
      if (F !== 'P') pose('P', REACTION + 0.1, 'point-up', pickup);
    } else if (call.kind === 'foul-pop') {
      pose(F, REACTION, 'mask-off', pickup);
      pose(F, Math.max(ready, REACTION + 0.35), 'settle', pickup);
    } else if (call.kind === 'fly') {
      pose(F, Math.max(ready, REACTION), 'settle', pickup);
    } else if (call.kind === 'liner' || call.kind === 'double-off') {
      pose(F, Math.max(tp - 0.2, 0), 'receive', pickup);
    } else {
      const d = toward(stop, pickup, 1);
      // Face so that his glove side points at the ball, then dive.
      const facePoint = at(stop.x + -(d.z - stop.z) * 5, stop.z + (d.x - stop.x) * 5);
      face(F, Math.max(arrive, tp - 0.35), facePoint);
      pose(F, tp - 0.3, 'dive', facePoint, 1);
    }
    events.push({ at: tp, type: 'catch', by: F });
    legs.push({ kind: 'batted', start: 0, end: tp, ball });
    // The batter runs for first until the ball is caught, then pulls up; he leaves after the catch.
    const run0 = Math.min(
      runDistance(Math.max(tp - BATTER_START, 0.1), 100, RUN_SPEED),
      dist(plate, firstBag) - 1.5,
    );
    const stopAt = toward(plate, firstBag, Math.max(run0, 0.6));
    runners.push({
      from: 0,
      route: [stopAt],
      leaveAt: BATTER_START,
      speed: RUN_SPEED,
      arriveAt: BATTER_START + runTime(dist(plate, stopAt), RUN_SPEED),
      touches: [],
      doneAt: BATTER_START + runTime(dist(plate, stopAt), RUN_SPEED),
      finish: 'out',
      retireAt: tp + 0.3,
    });
    events.push({ at: tp, type: 'out', who: 0 });
    // Runners tagging up: they go back to the bag and leave at the catch.
    const tagging = moves.filter((m) => m.from > 0);
    const thrown = input.retired.find((w) => w > 0);
    if (call.kind === 'double-off') {
      // The ball is caught on the line, and the throw (or the fielder's step) doubles a runner off.
      const play = playOf(call);
      const done = runSteps(play, tp, pickup, 0);
      ballEnd = done.end;
      play.steps.forEach((step, i) => {
        const who = step.retires;
        events.push({ at: done.outAt[i], type: 'out', who, base: step.base });
        runners.push(doubledOff(who, tp, done.outAt[i] + OUT_MARGIN));
      });
      frames.push({
        from: tp,
        points: [pickup, ...play.steps.map((s) => throwSpot(s.base))],
      });
    } else if (thrown !== undefined) {
      // A runner tagged from third and thrown out at the plate: the catcher takes the throw.
      const home = coverSpot(4);
      give('C', home);
      const readyC = run('C', home);
      const d = dist(pickup, throwSpot(4));
      const timing = throwTiming(F, d);
      const from = at(pickup.x, pickup.z, 1.3);
      const dur = dist3(from, throwSpot(4)) / timing.speed;
      const start = Math.max(tp + timing.release, readyC - dur);
      const end = start + dur;
      legs.push({ kind: 'held', start: tp, end: start, by: F, hand: 'L' });
      legs.push({
        kind: 'throw',
        start,
        end,
        from,
        to: throwSpot(4),
        lift: throwLift(d),
        by: F,
        to_: 'C',
        style: timing.style,
      });
      pose(F, start - RELEASE_OF, 'throw', throwSpot(4));
      pose('C', end - 0.3, 'receive', pickup);
      pose('C', end - 0.05, 'tag', baseSpot(4));
      events.push({ at: end, type: 'catch', by: 'C' });
      events.push({ at: end + TAG_DELAY, type: 'out', who: thrown, base: 4 });
      legs.push({ kind: 'held', start: end, end: end + 0.6, by: 'C', hand: 'R' });
      ballEnd = end + 0.6;
      runners.push(
        taggedRunner(
          thrown,
          4,
          input.leads[thrown] ?? baseSpot(thrown),
          tp,
          end + TAG_DELAY + OUT_MARGIN,
        ),
      );
      for (const m of tagging) {
        runners.push(
          runRunner({
            move: m,
            start: input.leads[m.from] ?? baseSpot(m.from),
            leaveAt: RUNNER_START,
            speed: RUN_SPEED,
            hold: { p: at(baseSpot(m.from).x, baseSpot(m.from).z), until: tp },
            tail: m.to >= 4 ? 'none' : 'turn',
          }),
        );
      }
      frames.push({ from: tp, points: [pickup, throwSpot(4), baseSpot(4)] });
    } else if (tagging.length) {
      const lead = Math.max(...tagging.map((m) => m.to));
      const target = lead >= 4 ? 4 : lead;
      for (const m of tagging) {
        const start = input.leads[m.from] ?? baseSpot(m.from);
        runners.push(
          runRunner({
            move: m,
            start,
            leaveAt: RUNNER_START,
            speed: RUN_SPEED,
            hold: { p: at(baseSpot(m.from).x, baseSpot(m.from).z), until: tp },
            tail: m.to >= 4 ? 'none' : 'turn',
          }),
        );
      }
      const man: Position =
        POSITIONS.find((p) => assigned[p].role === 'cutoff') ?? (ball.theta < 0 ? 'SS' : '2B');
      const baseman: Position =
        POSITIONS.find((p) => {
          const a = assigned[p];
          return a.role === 'cover' && a.base === target;
        }) ?? (target === 4 ? 'C' : target === 3 ? '3B' : '2B');
      give(baseman, coverSpot(target));
      give(man as Position, toward(baseSpot(target), pickup, 9));
      const ready = Math.max(run(baseman, coverSpot(target)), 0);
      const arrival = Math.max(
        ...runners.filter((r) => r.from > 0).map((r) => touchAt(r, target) ?? 0),
      );
      const d = dist(pickup, throwSpot(target));
      const timing = throwTiming(F, d);
      let start = tp + GATHER_FLY + timing.release;
      let end = start + dist3(at(pickup.x, pickup.z, 1.3), throwSpot(target)) / timing.speed;
      if (end < arrival + SAFE_MARGIN) {
        // The rules only send a runner whom the throw does not beat by more than this.
        const extra = arrival + SAFE_MARGIN - end;
        start += extra;
        end += extra;
      }
      start = Math.max(start, ready - (end - start));
      if (end - arrival > SLIDE_IF_WITHIN) {
        // No play: the ball goes to the cutoff man, who holds it.
        const cutAt = toward(baseSpot(target), pickup, 9);
        run(man as Position, cutAt);
        const dd = dist(pickup, cutAt);
        const tm = throwTiming(F, dd);
        start = Math.max(tp + tm.release, 0);
        end = start + dist3(at(pickup.x, pickup.z, 1.3), at(cutAt.x, cutAt.z, 1.3)) / tm.speed;
        legs.push({ kind: 'held', start: tp, end: start, by: F, hand: 'L' });
        legs.push({
          kind: 'throw',
          start,
          end,
          from: at(pickup.x, pickup.z, 1.3),
          to: at(cutAt.x, cutAt.z, 1.3),
          lift: throwLift(dd),
          by: F,
          to_: man as Position,
          style: tm.style,
        });
        pose(F, start - RELEASE_OF, 'throw', cutAt);
        pose(man as Position, end - 0.3, 'receive', pickup);
        events.push({ at: end, type: 'catch', by: man as Position });
        ballEnd = end;
      } else {
        const slow = [...runners]
          .filter((r) => r.from > 0 && touchAt(r, target) !== undefined)
          .sort((a, b) => (touchAt(b, target) ?? 0) - (touchAt(a, target) ?? 0))[0];
        if (slow) {
          slow.slides = true;
          if (slow.finish !== 'score') slow.finish = 'slide';
          sliders.push(slow);
        }
        legs.push({ kind: 'held', start: tp, end: start, by: F, hand: 'L' });
        legs.push({
          kind: 'throw',
          start,
          end,
          from: at(pickup.x, pickup.z, 1.3),
          to: throwSpot(target),
          lift: throwLift(d),
          by: F,
          to_: baseman,
          style: 'overhand',
        });
        pose(F, start - RELEASE_OF, 'throw', throwSpot(target));
        pose(baseman, end - 0.3, 'receive', pickup);
        pose(man as Position, start + 0.1, 'let-go', throwSpot(target));
        events.push({ at: end, type: 'catch', by: baseman });
        ballEnd = end;
      }
      frames.push({ from: tp, points: [pickup, throwSpot(target), baseSpot(target)] });
    } else if (
      isOutfielder(F) &&
      !input.bases.some(Boolean) &&
      POSITIONS.some((p) => assigned[p].role === 'cutoff')
    ) {
      // Nobody is going anywhere: half a second after the catch he throws it in to the cutoff
      // man, who holds it a moment and lobs it to the pitcher.
      const man = POSITIONS.find((p) => assigned[p].role === 'cutoff')!;
      const cutSpot = (assigned[man] as { at: Vec }).at;
      give(man, cutSpot);
      const readyMan = run(man, cutSpot);
      const from = at(pickup.x, pickup.z, 1.3);
      const to = at(cutSpot.x, cutSpot.z, 1.3);
      const d = dist(from, to);
      const timing = throwTiming(F, d);
      const dur = dist3(from, to) / timing.speed;
      const start = Math.max(tp + 0.5, readyMan - dur);
      const end = start + dur;
      legs.push({ kind: 'held', start: tp, end: start, by: F, hand: 'L' });
      legs.push({
        kind: 'throw',
        start,
        end,
        from,
        to,
        lift: throwLift(d),
        by: F,
        to_: man,
        style: timing.style,
      });
      pose(F, start - RELEASE_OF, 'throw', cutSpot);
      pose(man, end - 0.3, 'receive', pickup);
      events.push({ at: end, type: 'catch', by: man });
      const mound = at(spots.P.x, spots.P.z, MOUND_HEIGHT + 1.0);
      const lobD = dist(to, mound);
      const lob = lobD <= 12;
      const release = end + 0.3 + (lob ? RELEASE_FLIP : RELEASE_IF);
      const dur2 = dist3(to, mound) / (lob ? LOB_SPEED : throwTiming(man, lobD).speed);
      if (release + dur2 > PLAY_MAX - 0.4) {
        legs.push({ kind: 'held', start: end, end: end + 0.4, by: man, hand: 'L' });
        ballEnd = end + 0.4;
      } else {
        legs.push({ kind: 'held', start: end, end: release, by: man, hand: 'R' });
        legs.push({
          kind: 'throw',
          start: release,
          end: release + dur2,
          from: to,
          to: mound,
          lift: throwLift(lobD),
          by: man,
          to_: 'P',
          style: lob ? 'lob' : 'overhand',
        });
        pose(man, release - (lob ? RELEASE_FLIP : RELEASE_IF), lob ? 'lob' : 'throw', mound);
        pose('P', release + dur2 - 0.3, 'receive', to);
        events.push({ at: release + dur2, type: 'catch', by: 'P' });
        legs.push({
          kind: 'held',
          start: release + dur2,
          end: release + dur2 + 0.3,
          by: 'P',
          hand: 'L',
        });
        ballEnd = release + dur2 + 0.3;
      }
    } else {
      legs.push({ kind: 'held', start: tp, end: tp + 0.8, by: F, hand: 'L' });
      ballEnd = tp + 0.8;
    }
    for (const r of sliders) {
      events.push({ at: r.arriveAt, type: 'safe', base: moves.find((m) => m.from === r.from)!.to });
    }
  } else {
    // ---- A ground ball: the fielder gets to it and the throws go round ----
    const play = playOf(call);
    const steps = play.steps;
    const arrive = run(
      F,
      pickup,
      REACTION,
      speedToCover(dist(spots[F], pickup), Math.max(tp - 0.1 - REACTION, 0.2)),
    );
    pose(F, Math.max(Math.min(arrive, tp - 0.1), 0), 'scoop', pickup);
    legs.push({ kind: 'batted', start: 0, end: tp, ball });
    events.push({ at: tp, type: 'catch', by: F });
    // The runner on third (or second) is looked back before the throw goes.
    const look = play.lookBack ? LOOK_BACK : 0;
    if (play.lookBack) face(F, tp + 0.02, baseSpot(input.bases[2] ? 3 : 2));
    const firstMan = POSITIONS.find((p) => {
      const a = assigned[p];
      return p !== F && a.role === 'cover' && a.base === 1;
    });
    const goesOn =
      firstMan &&
      !input.retired.includes(0) &&
      input.outs + input.retired.length < 3 &&
      !steps.some((x) => x.by === firstMan);
    let onTo: { by: Position; batterFast: number; batterUsual: number } | undefined;
    if (goesOn) {
      give(firstMan, coverSpot(1));
      pose(firstMan, run(firstMan, coverSpot(1)), 'cover', pickup);
      const toFirst = dist(plate, firstBag);
      onTo = {
        by: firstMan,
        batterFast: BATTER_START + runTime(toFirst, OUT_RUN_FASTEST),
        batterUsual: BATTER_START + runTime(toFirst, RUN_SPEED),
      };
    }
    const done = runSteps(play, tp, pickup, look, onTo);
    const outAt = done.outAt;
    ballEnd = done.end;
    // The third baseman goes back to his bag when the runner from second takes third.
    if (F === '3B' && moves.some((m) => m.to === 3) && assigned['3B'].role === 'field')
      run(F, coverSpot(3), (done.threw[F] ?? done.lastThrow) + 0.1);

    // ---- The runners: who is out when, and who runs on ----
    const retiredSet = new Set(input.retired);
    steps.forEach((step, i) => {
      const who = step.retires;
      if (!retiredSet.has(who)) return;
      const start = who === 0 ? plate : (input.leads[who] ?? baseSpot(who));
      const leave = who === 0 ? BATTER_START : RUNNER_START;
      const speed = speedFor(who, step.base, start, leave, outAt[i] + OUT_MARGIN);
      runners.push(outRunner(who, step.base, start, leave, speed));
      events.push({ at: outAt[i], type: 'out', who, base: step.base });
    });
    for (const m of moves) {
      const batter = m.from === 0;
      const start = input.leads[m.from] ?? baseSpot(m.from);
      const r = runRunner({
        move: m,
        start,
        leaveAt: batter ? BATTER_START : RUNNER_START,
        speed:
          batter && done.batterBeats !== undefined
            ? speedToCover(dist(plate, firstBag), done.batterBeats - BATTER_START)
            : RUN_SPEED,
        tail: m.to >= 4 ? 'none' : batter && done.batterBeats !== undefined ? 'overrun' : 'turn',
      });
      runners.push(r);
      if (batter && !retiredSet.has(0)) events.push({ at: r.arriveAt, type: 'safe', base: 1 });
    }
    frames.push({
      from: Math.max(tp - 0.2, 0),
      points: [pickup, ...steps.map((s) => throwSpot(s.base))],
    });
    busy.add(F);
    for (const s of steps) busy.add(s.by);
  }

  // ---------- Runners who stay: they react to every ball ----------
  const lookedBack = !air && playOf(call).lookBack;
  for (let b = 1; b <= 3; b++) {
    if (!input.bases[b - 1] || runners.some((r) => r.from === b)) continue;
    const start = input.leads[b] ?? baseSpot(b);
    const bag = baseSpot(b);
    const next = baseSpot(b + 1);
    const home = at(bag.x, bag.z);
    if (input.outs >= 2) {
      // With two out they run at the contact and slow to a walk when the out is made.
      runners.push(
        walkRunner(b, start, [toward(bag, next, 5)], RUNNER_START, WALK_SPEED, 'retreat'),
      );
    } else if (air) {
      const route = call.kind === 'fly' && b === 1 ? [toward(bag, next, 6), home] : [home];
      const leave = call.kind === 'liner' || call.kind === 'diving' ? 0.25 : RUNNER_START;
      runners.push(walkRunner(b, start, route, leave, RUN_SPEED, 'retreat'));
    } else {
      // A ground ball he is not forced on: he holds, takes a step towards the next base and goes back.
      const route = lookedBack ? [home] : [toward(bag, next, 3.4), home];
      runners.push(walkRunner(b, start, route, RUNNER_START + LOOK_BACK, RUN_SPEED, 'retreat'));
    }
  }

  // ---------- Everybody else: the textbook jobs of the defence ----------
  const roles = {} as Record<Position, string>;
  for (const p of POSITIONS) {
    const a = assigned[p];
    roles[p] = jobs[p] && p !== F ? (a.role === 'watch' ? 'cover' : a.role) : a.role;
    if (p === F || jobs[p]) continue;
    if ('at' in a && a.at) give(p, a.at);
  }
  const peeling: { p: Position; arrive: number }[] = [];
  for (const p of POSITIONS) {
    const job = jobs[p];
    if (job && p !== F && !fielders[p].some((a) => a.do === 'run')) {
      const arrive = run(p, job);
      pose(p, arrive, roles[p] === 'cover' ? 'cover' : 'watch', pickup);
      if (call.kind === 'pop' && roles[p] === 'backupFielder') peeling.push({ p, arrive });
    }
  }
  // The two who ran in for the pop-up peel off back to their places together, a second later.
  const peelAt = Math.max(0, ...peeling.map((x) => x.arrive)) + 1;
  for (const { p } of peeling) run(p, spots[p], peelAt);
  // Those who are left turn to the play.
  for (const p of POSITIONS) if (!fielders[p].length) face(p, REACTION, pickup);

  // ---------- Runs, outs in order, and the finish ----------
  let credited = 0;
  for (const r of [...runners].sort((a, b) => a.arriveAt - b.arriveAt)) {
    if (r.finish === 'score' && credited < cap) {
      credited++;
      events.push({ at: r.arriveAt, type: 'run', who: r.from });
    }
  }
  const done = Math.max(...runners.map((r) => r.doneAt));
  return {
    legs,
    fielders,
    runners,
    events: events.sort((a, b) => a.at - b.at),
    frames,
    duration: Math.min(PLAY_MAX, Math.max(ballEnd + 0.5, done + 0.4)),
    fielder: F,
    roles,
  };
}

// ---------- Checking a script ----------

/** Every rule of the design's section 6.4 that the script breaks; empty when it is good. */
export function checkScript(script: PlayScript, input: PlayInput): string[] {
  const bad: string[] = [];
  const { legs, runners } = script;
  const tracks = {} as Record<Position, (t: number) => Vec>;
  for (const p of POSITIONS) tracks[p] = fielderTrack(script.fielders[p] ?? [], input.spots[p]);

  // 1. The legs are contiguous, and the first starts at 0.
  if (!legs.length || Math.abs(legs[0].start) > 1e-6) bad.push('the first leg does not start at 0');
  legs.forEach((leg, i) => {
    if (leg.end < leg.start - 1e-9) bad.push(`leg ${i} ends before it starts`);
    if (i && Math.abs(leg.start - legs[i - 1].end) > 1e-6) bad.push(`leg ${i} is not contiguous`);
  });

  // 2. Every throw's receiver is at its spot when the throw arrives.
  for (const leg of legs) {
    if (leg.kind !== 'throw') continue;
    const there = tracks[leg.to_](leg.end);
    if (dist(there, leg.to) > 0.5) {
      bad.push(`${leg.to_} is ${dist(there, leg.to).toFixed(2)} from where ${leg.by} throws`);
    }
  }

  // 3. Every runner ends on the base the rules say; the retired are out.
  for (const m of input.moves) {
    const r = runners.find((x) => x.from === m.from);
    if (!r) {
      bad.push(`no runner from ${m.from}`);
      continue;
    }
    const base = baseSpot(m.to);
    if (!r.route.some((p) => dist(p, base) < 0.5)) bad.push(`runner from ${m.from} misses ${m.to}`);
    if (m.to >= 4 && r.finish !== 'score') bad.push(`runner from ${m.from} does not score`);
    if (m.to < 4 && r.finish === 'score') bad.push(`runner from ${m.from} scores but should not`);
    const last = r.route[r.route.length - 1];
    if (dist(last, base) > 0.5 && r.finish !== 'overrun')
      bad.push(`runner from ${m.from} ends off the base`);
  }
  // Everybody on base reacts, and those who end where they began are `retreat`.
  const acting = runners.filter((r) => r.finish !== 'retreat');
  if (
    acting.length !==
    input.moves.length + input.retired.filter((x) => !input.moves.some((m) => m.from === x)).length
  ) {
    bad.push('the runners are not the moves and the retired');
  }
  for (let b = 1; b <= 3; b++) {
    const moves_ = input.moves.some((m) => m.from === b) || input.retired.includes(b);
    if (input.bases[b - 1] && !moves_ && !runners.some((r) => r.from === b)) {
      bad.push(`the runner on ${b} does nothing`);
    }
  }
  for (const who of input.retired) {
    const r = runners.find((x) => x.from === who);
    if (!r || r.finish !== 'out') {
      bad.push(`${who} is retired but does not finish out`);
      continue;
    }
    // The ball beats him to the base, by at least the margin.
    const outEvent = script.events.find((e) => e.type === 'out' && e.who === who);
    const outAt = outEvent?.at;
    const reached = touchAt(r, (outEvent?.type === 'out' && outEvent.base) || who + 1);
    if (outAt === undefined) bad.push(`no out event for ${who}`);
    else if (reached !== undefined && reached < outAt + OUT_MARGIN - 1e-6) {
      bad.push(`${who} is out only ${(reached - outAt).toFixed(2)} s before the ball`);
    }
  }

  // 4. On hits, runners reach each base the ball is thrown to before the ball does.
  for (const leg of legs) {
    if (leg.kind !== 'throw') continue;
    for (let b = 1; b <= 4; b++) {
      if (dist(leg.to, throwSpot(b)) > 0.6) continue;
      if (typeof input.call !== 'string') continue;
      for (const r of runners) {
        if (r.finish === 'out') continue;
        const t = touchAt(r, b);
        if (t !== undefined && t > leg.end + 1e-6)
          bad.push(`runner from ${r.from} reaches ${b} after the throw`);
      }
    }
  }

  // 5. Runners never pass each other, and no two finish on the same base.
  const finals = input.moves.filter((m) => m.to < 4).map((m) => m.to);
  if (new Set(finals).size !== finals.length) bad.push('two runners finish on the same base');
  const progress = (r: RunnerScript, t: number): number =>
    r.finish !== 'score'
      ? rawProgress(r, t)
      : t >= r.arriveAt
        ? LAP
        : Math.min(rawProgress(r, t), LAP);
  const rawProgress = (r: RunnerScript, t: number): number => {
    let travelled = r.from * BASE_SIDE;
    let pos = input.leads[r.from] ?? baseSpot(r.from);
    let clock = r.leaveAt;
    if (r.holdAt) {
      const d = dist(pos, r.holdAt.p);
      const there = clock + runTime(d, r.speed);
      if (t <= there) return travelled + runDistance(t - clock, d, r.speed);
      travelled += d;
      pos = r.holdAt.p;
      clock = Math.max(there, r.holdAt.until);
    }
    if (t <= clock) return travelled;
    let length = 0;
    for (const p of r.route) {
      length += dist(pos, p);
      pos = p;
    }
    return travelled + runDistance(t - clock, length, r.speed);
  };
  for (const a of runners) {
    for (const b of runners) {
      if (a.from <= b.from || a.finish === 'out' || b.finish === 'out') continue;
      if (a.finish === 'retreat' || b.finish === 'retreat') continue;
      for (let t = 0; t <= script.duration; t += 0.05) {
        if (progress(a, t) < progress(b, t) - 0.05) {
          bad.push(`runner from ${b.from} passes runner from ${a.from} at ${t.toFixed(2)}`);
          t = Infinity;
        }
      }
    }
  }

  // 6. Every base a runner finishes on is covered by the time he gets there.
  for (const r of runners) {
    const move = input.moves.find((m) => m.from === r.from);
    if (!move || r.finish === 'out') continue;
    const spot = baseSpot(move.to);
    const t = r.arriveAt;
    const covered = POSITIONS.some((p) => {
      const pos = tracks[p](t);
      return dist(pos, spot) < 2.4 && (p !== 'C' || move.to === 4 || dist(pos, spot) < 2.4);
    });
    if (!covered) bad.push(`base ${move.to} is not covered when the runner from ${r.from} arrives`);
  }

  // 7. All nine positions have at least one action.
  for (const p of POSITIONS) if (!script.fielders[p]?.length) bad.push(`${p} has nothing to do`);

  // 8. The play is no longer than the longest allowed, home runs excepted.
  const homer = typeof input.call === 'string' && hitOfKind(input.call) === 'homer';
  if (!homer && script.duration > PLAY_MAX + 1e-9)
    bad.push(`it runs ${script.duration.toFixed(2)} s`);

  // 10. Every out is the step's: the man and the base, in order; a tag has the ball there first.
  if (typeof input.call !== 'string') {
    const call = input.call;
    const outsSeen = script.events.filter(
      (e): e is Extract<PlayEvent, { type: 'out' }> => e.type === 'out',
    );
    const steps =
      call.kind === 'double-off' ||
      !['pop', 'foul-pop', 'fly', 'liner', 'diving'].includes(call.kind)
        ? playOf(call).steps
        : [];
    const expected = [
      ...(call.kind === 'double-off' ? [{ who: 0, base: undefined }] : []),
      ...steps.map((st) => ({ who: st.retires, base: st.base as number | undefined })),
    ];
    if (steps.length) {
      expected.forEach((want, i) => {
        const got = outsSeen[i];
        if (!got || got.who !== want.who || (want.base !== undefined && got.base !== want.base)) {
          bad.push(`out ${i} is not the step's`);
        }
      });
    }
    steps.forEach((st) => {
      if (st.touch !== 'tag') return;
      const out = outsSeen.find((e) => e.who === st.retires);
      const there = script.events.find(
        (e) => e.type === 'catch' && e.by === st.by && out && e.at <= out.at,
      );
      const r = runners.find((x) => x.from === st.retires);
      const reached = r ? touchAt(r, st.base) : undefined;
      if (!there || reached === undefined || reached < there.at + 0.1) {
        bad.push('a tag is made without the ball at the base first');
      }
      if (!script.fielders[st.by].some((a) => a.do === 'pose' && a.pose === 'tag')) {
        bad.push('a tag out has no tag pose');
      }
    });
  }

  // 11. Nobody runs through another fielder: two are never closer than 0.8 (a throw's holder and
  // receiver excepted).
  for (let i = 0; i < POSITIONS.length; i++) {
    for (let j = i + 1; j < POSITIONS.length; j++) {
      const a = POSITIONS[i];
      const b = POSITIONS[j];
      const pair = legs.some(
        (l) => l.kind === 'throw' && ((l.by === a && l.to_ === b) || (l.by === b && l.to_ === a)),
      );
      if (pair) continue;
      for (let t = 0; t <= script.duration; t += 0.1) {
        if (dist(tracks[a](t), tracks[b](t)) < 0.8) {
          bad.push(`${a} and ${b} run into each other at ${t.toFixed(1)}`);
          break;
        }
      }
    }
  }

  // 13. The ball never touches a fielder who dives or leaps and misses, and it does not go
  // through him later: he is never within 0.8 of it while it is low (a throw's thrower and
  // receiver excepted).
  {
    const misses = POSITIONS.filter((p) =>
      script.fielders[p].some(
        (a) => a.do === 'pose' && (a.pose === 'dive-miss' || a.pose === 'leap'),
      ),
    );
    const probe = at(0, 0);
    for (const leg of legs) {
      if (leg.kind !== 'batted' && leg.kind !== 'throw') continue;
      for (let t = leg.start; t <= leg.end; t += 0.05) {
        if (leg.kind === 'batted') leg.ball.position(Math.min(t - leg.start, leg.ball.end), probe);
        else
          arcPosition(
            leg.from,
            leg.to,
            (t - leg.start) / Math.max(leg.end - leg.start, 1e-6),
            leg.lift,
            probe,
          );
        if (probe.y > 2.6) continue;
        const hit = misses.find((p) => {
          if (p === script.fielder) return false;
          if (leg.kind === 'throw' && (p === leg.by || p === leg.to_)) return false;
          return dist(tracks[p](t), probe) < 0.8;
        });
        if (hit) {
          bad.push(`the ball runs into ${hit} at ${t.toFixed(2)}`);
          t = Infinity;
        }
      }
    }
  }

  // 12. Nobody is idle: a position with only a `face` action has the role `watch`.
  for (const p of POSITIONS) {
    const actions = script.fielders[p] ?? [];
    if (actions.length && actions.every((a) => a.do === 'face') && script.roles[p] !== 'watch') {
      bad.push(`${p} only turns his head but his role is ${script.roles[p]}`);
    }
  }

  // A runner thrown out on a hit is the step's: his base, the ball there first, and a tag.
  if (input.thrownOut && typeof input.call === 'string') {
    const out = script.events.find((e) => e.type === 'out');
    if (
      !out ||
      out.type !== 'out' ||
      out.who !== input.thrownOut.from ||
      out.base !== input.thrownOut.base
    ) {
      bad.push('the runner thrown out is not the one the rules say');
    }
    const taker = [...legs].reverse().find((l) => l.kind === 'throw');
    const reached = runners.find((r) => r.from === input.thrownOut!.from);
    const reachedAt = reached ? touchAt(reached, input.thrownOut.base) : undefined;
    if (
      !taker ||
      taker.kind !== 'throw' ||
      reachedAt === undefined ||
      reachedAt < taker.end + 0.1
    ) {
      bad.push('a runner thrown out is not beaten by the ball by 0.1 s');
    }
    if (
      !taker ||
      taker.kind !== 'throw' ||
      !script.fielders[taker.to_].some((a) => a.do === 'pose' && a.pose === 'tag')
    ) {
      bad.push('a runner thrown out is not tagged');
    }
  }

  // 14. On a hit nobody gives up on a runner: the ball does not go back to the pitcher while one
  // is still on his way, and the batter, going to second or third, is not a runner the throw could
  // have beaten by more than the fielder is made to wait.
  if (typeof input.call === 'string' && !homer) {
    const running = Math.max(...runners.map((r) => r.arriveAt));
    for (const leg of legs) {
      if (leg.kind === 'throw' && leg.to_ === 'P' && leg.start < running) {
        bad.push('the ball goes to the pitcher while a runner is still running');
      }
    }
    const first = legs[0];
    const picked = first.kind === 'batted' ? first.end : 0;
    for (const r of runners.filter((x) => x.from === 0)) {
      const to = input.moves.find((m) => m.from === r.from)?.to ?? 0;
      if (to < 2) continue;
      const soonest = throwArrival(
        input.call,
        script.fielder,
        picked,
        tracks[script.fielder](picked),
        to,
      );
      if (soonest < r.arriveAt + SAFE_MARGIN - MOST_DELAY - 0.2) {
        bad.push(`the throw could have beaten the runner from ${r.from} to ${to}`);
      }
    }
  }

  // 9. Run events are as many as the runs, in time order; out events as many as retired.
  const scoring = input.moves.filter((m) => m.to >= 4).length;
  const runEvents = script.events.filter((e) => e.type === 'run');
  if (runEvents.length !== Math.min(input.runs ?? scoring, scoring))
    bad.push('wrong number of run events');
  const outEvents = script.events.filter((e) => e.type === 'out');
  if (outEvents.length !== input.retired.length) bad.push('wrong number of out events');
  script.events.forEach((e, i) => {
    if (i && e.at < script.events[i - 1].at - 1e-9) bad.push('events are out of order');
  });

  return bad;
}
