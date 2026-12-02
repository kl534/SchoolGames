/**
 * How the ball gets to where it rests: a shot flies to where it touches down, hops and rolls on
 * to the rest point, slowing as the ground drags at it; a putt rolls and slows to a stop. The
 * ball still finishes exactly where `finishShot` says, so scoring does not change. Pure.
 */
import { BALL_R, flightPoint, flightSeconds } from './ball';
import type { Surface } from './course';
import { duffApex, DUFF_SKIP, isPutt, type Outcome, type Plan, type Result, type XZ } from './shot';

export interface Travel {
  /** From the club meeting the ball to it coming to rest, seconds. */
  seconds: number;
  /** The first part of that, in the air before the first touchdown, seconds. */
  airSeconds: number;
  /** Yards from the first touchdown to where the ball rests. */
  roll: number;
  /** The ball's centre `t` seconds after it was struck (any t past `seconds` is the rest point). */
  at(t: number): { x: number; y: number; z: number };
}

/** How high the first hop is, as a share of the flight's top: spin keeps wedge shots low. */
const HOP_SHARE: Record<string, number> = {
  driver: 0.04,
  iron3: 0.035,
  iron5: 0.03,
  iron7: 0.025,
  wedge: 0.012,
  sand: 0,
  putter: 0,
};
const SURFACE_HOP: Record<Surface, number> = {
  fairway: 1,
  green: 0.7,
  rough: 0.25,
  sand: 0,
  water: 0,
  tree: 0,
};

/** Share of the flight's ground speed the ball keeps when it touches down. */
const KEEP_SPEED = 0.3;
/** The longest a run takes, seconds. */
const MAX_ROLL_SECONDS = 1.2;
/** Hop gravity (yd/s²; a lively cartoon pull), the share of speed a hop keeps, and the top height. */
const HOP_GRAVITY = 30;
const BOUNCE = 0.55;
const MAX_HOP = 1.5;
/** Hops lower than this (yards) are not drawn. */
const MIN_HOP = 0.03;

export type Spot = { x: number; y: number; z: number };

/**
 * The travel of a struck shot: the flight to where it touches down (`result.land`), then a run in a
 * straight line to the rest point with hops that get lower and an even slowdown. A holed ball runs
 * on its own line into the cup still moving, a lipped-out one bends off the rim, a splash runs to
 * the splash point, a ball that hit a tree stops where it hit. A putt just rolls, slowing evenly,
 * to where it stops (or drops). `ground` is the ground's height under a point;
 * it is added to the ball's height (a ball in a bunker rests below grade).
 */
export function createTravel(
  plan: Plan,
  outcome: Outcome,
  result: Result,
  pin: XZ,
  ground: (x: number, z: number) => number = () => 0,
): Travel {
  const travel = flatTravel(plan, outcome, result, pin);
  return {
    ...travel,
    at(t) {
      const p = travel.at(t);
      return { ...p, y: p.y + ground(p.x, p.z) };
    },
  };
}

/** A run along `pts` (a straight line, or two legs for a lip-out): the point `s` yards along it. */
function polyline(pts: XZ[]): { length: number; at(s: number): XZ } {
  const legs = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.z - pts[i].z));
  const length = legs.reduce((a, b) => a + b, 0);
  return {
    length,
    at(s) {
      let left = Math.min(Math.max(s, 0), length);
      for (let i = 0; i < legs.length; i++) {
        if (left <= legs[i] || i === legs.length - 1) {
          const k = legs[i] > 0 ? Math.min(left / legs[i], 1) : 1;
          const a = pts[i];
          const b = pts[i + 1];
          return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
        }
        left -= legs[i];
      }
      return { ...pts[pts.length - 1] };
    },
  };
}

/**
 * The ground run of a shot or a putt from `start`: to where it rests, round the cup's lip on the
 * way when it lipped out, or into the cup. A holed ball keeps the pace it would have had to roll
 * on to `run`, so it drops in moving, as a real one does. Returns the path and the length of the
 * full run the slowdown is spread over (longer than the path for a holed ball).
 */
function groundRun(
  start: XZ,
  result: Result,
  pin: XZ,
): { path: ReturnType<typeof polyline>; full: number } {
  if (result.kind === 'holed') {
    const drop = result.at ?? pin;
    const path = polyline([start, drop]);
    const run = result.run ?? drop;
    return { path, full: Math.max(Math.hypot(run.x - start.x, run.z - start.z), path.length) };
  }
  const end = result.kind === 'water' ? result.splash : result.at;
  const path = polyline(result.lip ? [start, result.lip, end] : [start, end]);
  return { path, full: path.length };
}

/** For an even slowdown over `full` yards: the share of its time when it has gone `d` yards. */
const timeShare = (d: number, full: number): number =>
  full > 0 ? 1 - Math.sqrt(Math.max(1 - d / full, 0)) : 1;

function flatTravel(plan: Plan, outcome: Outcome, result: Result, pin: XZ): Travel {
  const { from } = plan;
  const { land } = outcome;
  const surface: Surface =
    result.kind === 'holed' ? 'green' : result.kind === 'rest' ? result.surface : 'water';

  if (isPutt(plan)) {
    // Friction slows a putt evenly, so it is quickest off the face and stops dead on the spot
    // (or drops in the cup still rolling).
    const { path, full } = groundRun(from, result, pin);
    // Its time is that of the whole run (only the distance counts), cut short by a drop.
    const fullSeconds = flightSeconds(plan, { ...outcome, land: { x: from.x, z: from.z + full } });
    const flight = Math.max(fullSeconds * timeShare(path.length, full), 1e-3);
    return {
      seconds: flight,
      airSeconds: 0,
      roll: path.length,
      at(t) {
        const u = Math.min(Math.max(t / fullSeconds, 0), 1);
        const s = Math.min(full * (1 - (1 - u) * (1 - u)), path.length);
        const p = path.at(s);
        return { x: p.x, y: BALL_R, z: p.z };
      },
    };
  }

  if (outcome.quality === 'duff') {
    return duffTravel(
      plan,
      result.kind === 'water' ? result.splash : result.kind === 'rest' ? result.at : pin,
    );
  }

  const flight = flightSeconds(plan, outcome);
  const { path, full } = groundRun(land, result, pin);
  const roll = path.length;
  const straight = (): Travel => ({
    seconds: flight,
    airSeconds: flight,
    roll: 0,
    at: (t) => flightPoint(plan, outcome, Math.min(Math.max(t / flight, 0), 1)),
  });
  if (roll < 1e-6) return straight();

  // Slows evenly from touchdown speed `v0` to a stop after `fullTime` seconds (a holed ball is
  // gone before then).
  const groundSpeed = Math.hypot(land.x - from.x, land.z - from.z) / flight;
  const v0 = Math.max(KEEP_SPEED * groundSpeed, (2 * full) / MAX_ROLL_SECONDS);
  const fullTime = (2 * full) / v0;
  const rollTime = fullTime * timeShare(roll, full);

  // Each hop is lower and shorter than the last, and none outlasts most of the run.
  const id = plan.club.id;
  const apex = plan.club.apex * plan.carry;
  const first = Math.min(apex * (HOP_SHARE[id] ?? 0) * SURFACE_HOP[surface], MAX_HOP);
  const hops: { start: number; seconds: number; height: number }[] = [];
  if (first >= MIN_HOP) {
    let start = 0;
    for (let k = 0; k < 6; k++) {
      const height = first * BOUNCE ** (2 * k);
      const seconds = 2 * Math.sqrt((2 * first) / HOP_GRAVITY) * BOUNCE ** k;
      if (height < MIN_HOP || start + seconds > rollTime * 0.75) break;
      hops.push({ start, seconds, height });
      start += seconds;
    }
  }

  return {
    seconds: flight + rollTime,
    airSeconds: flight,
    roll,
    at(t) {
      if (t <= flight) {
        return flightPoint(plan, outcome, Math.min(Math.max(t / flight, 0), 1));
      }
      const tau = Math.min(t - flight, rollTime);
      const s = Math.min(v0 * tau - (v0 / fullTime) * ((tau * tau) / 2), roll);
      let h = 0;
      for (const hop of hops) {
        if (tau >= hop.start && tau < hop.start + hop.seconds) {
          const x = (tau - hop.start) / hop.seconds;
          h = hop.height * 4 * x * (1 - x);
        }
      }
      const p = path.at(s);
      return { x: p.x, y: BALL_R + h, z: p.z };
    },
  };
}

/** The one small hop a duff takes after its skip, yards, for a mis-hit of `d` yards, and where it is (share of the way). */
export const duffHop = (d: number): number => Math.min(0.15, 0.2 * duffApex(d));
const HOP_FROM = DUFF_SKIP + 0.05;
const HOP_TO = DUFF_SKIP + 0.3;

/** A topped ball: a low skip, one small hop, then it slows evenly to rest at `end`. */
function duffTravel(plan: Plan, end: XZ): Travel {
  const { from } = plan;
  const d = Math.hypot(end.x - from.x, end.z - from.z);
  const seconds = 0.5 + d / 20;
  const apex = duffApex(d);
  const hop = duffHop(d);
  return {
    seconds,
    airSeconds: seconds * DUFF_SKIP,
    roll: 0,
    at(t) {
      const u = Math.min(Math.max(t / seconds, 0), 1);
      const s = 1 - (1 - u) * (1 - u); // quickest off the club, dead still at the end
      let h = 0;
      if (s < DUFF_SKIP) {
        const v = s / DUFF_SKIP;
        h = 4 * apex * v * (1 - v);
      } else if (s > HOP_FROM && s < HOP_TO) {
        const v = (s - HOP_FROM) / (HOP_TO - HOP_FROM);
        h = 4 * hop * v * (1 - v);
      }
      return { x: from.x + (end.x - from.x) * s, y: BALL_R + h, z: from.z + (end.z - from.z) * s };
    },
  };
}
