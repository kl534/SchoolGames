/** Clubs, the planned shot, how well it was struck and where the ball ends. Pure. */
import {
  lineFrame,
  linePoint,
  pathLength,
  ROUGH_HALF,
  surfaceAt,
  type Hole,
  type Surface,
  type XZ,
} from './course';

export type { XZ };

export interface Club {
  id: string;
  name: string;
  carry: number;
  apex: number;
}

export const CLUBS: readonly Club[] = [
  { id: 'driver', name: 'Driver', carry: 240, apex: 0.22 },
  { id: 'iron3', name: '3-iron', carry: 190, apex: 0.25 },
  { id: 'iron5', name: '5-iron', carry: 160, apex: 0.28 },
  { id: 'iron7', name: '7-iron', carry: 130, apex: 0.32 },
  { id: 'wedge', name: 'Wedge', carry: 95, apex: 0.4 },
  { id: 'sand', name: 'Sand wedge', carry: 50, apex: 0.45 },
  { id: 'putter', name: 'Putter', carry: 0, apex: 0 },
];

const byId = (id: string): Club => CLUBS.find((c) => c.id === id)!;
export const PUTTER = byId('putter');

/** Where the ball sits. */
export type Lie = 'tee' | Surface;

/** A ball in the rough flies this share of the club's carry. */
export const LIE_FACTOR = 0.8;
/** At this distance or less (off the green) the sand wedge is the club. */
export const CHIP_MAX = 30;
export const MIN_SHOT = 10; // yd, any club but the putter
export const MIN_PUTT = 0.5; // yd
export const PUTT_REACH = 40; // yd
export const TURN_MAX = 90; // degrees either side of the line to the pin
export const DIST_STEP = 5; // ▲ ▼, yd (PUTT_DIST_STEP = 1 on the green)
export const PUTT_DIST_STEP = 1;
export const AIM_STEP = 1; // ◀ ▶, degrees

const RAD = Math.PI / 180;

/** Longest landing distance from a lie: green PUTT_REACH, sand 50 (sand wedge), rough 0.8 x 240, else 240. */
export function reachFor(lie: Lie): number {
  if (lie === 'green') return PUTT_REACH;
  if (lie === 'sand') return byId('sand').carry;
  const driver = CLUBS[0].carry;
  return lie === 'rough' ? driver * LIE_FACTOR : driver;
}

/**
 * The club for a landing distance. Green: the putter. At most CHIP_MAX or in sand: the sand wedge.
 * Else the shortest of sand wedge, wedge, 7-iron, 5-iron, 3-iron and driver whose carry (times
 * LIE_FACTOR in the rough) reaches. The returned club's `carry` is the distance: it is swung softer.
 */
export function clubFor(lie: Lie, distance: number): Club {
  if (lie === 'green') return { ...PUTTER, carry: distance };
  if (distance <= CHIP_MAX || lie === 'sand') return { ...byId('sand'), carry: distance };
  const factor = lie === 'rough' ? LIE_FACTOR : 1;
  const club =
    [...CLUBS]
      .filter((c) => c.id !== 'putter')
      .reverse()
      .find((c) => c.carry * factor >= distance) ?? CLUBS[0];
  return { ...club, carry: distance };
}

export interface Plan {
  /** `club.carry === carry`. */
  club: Club;
  from: XZ;
  /** Yards from `from` to `landing`. */
  carry: number;
  /** Flight direction, radians from +z towards +x. */
  dir: number;
  /** The ring centre (a putt: where it stops). */
  landing: XZ;
  /** `ringRadius(carry, putt)`. */
  ringR: number;
  /** The pin of the hole (a duff or a mis-hit putt never stops on it). */
  pin: XZ;
}

export const ringRadius = (carry: number, putt: boolean): number =>
  putt ? Math.max(1, carry * 0.1) : Math.max(3, carry * 0.05);

/**
 * Holds a wanted ring spot inside the limits: the distance clamped to [MIN_SHOT or MIN_PUTT,
 * reachFor(lie)] and the bearing to within +-TURN_MAX of the bearing to the pin (rotated round
 * `from`). A spot on the ball itself goes straight at the pin at the minimum.
 */
export function clampTarget(h: Hole, from: XZ, lie: Lie, want: XZ): XZ {
  const base = Math.atan2(h.pin.x - from.x, h.pin.z - from.z);
  const lo = lie === 'green' ? MIN_PUTT : MIN_SHOT;
  const dx = want.x - from.x;
  const dz = want.z - from.z;
  const raw = Math.hypot(dx, dz);
  const dist = Math.min(Math.max(raw, lo), reachFor(lie));
  let bearing = base;
  if (raw > 1e-9) {
    let turn = Math.atan2(dx, dz) - base;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    const max = TURN_MAX * RAD;
    bearing = base + Math.min(Math.max(turn, -max), max);
  }
  return { x: from.x + dist * Math.sin(bearing), z: from.z + dist * Math.cos(bearing) };
}

/** Clamps the wanted spot, then fills in the club, direction and ring. */
export function planShot(h: Hole, from: XZ, lie: Lie, want: XZ): Plan {
  const landing = clampTarget(h, from, lie, want);
  const carry = Math.hypot(landing.x - from.x, landing.z - from.z);
  const club = clubFor(lie, carry);
  return {
    club,
    from: { ...from },
    carry,
    dir: Math.atan2(landing.x - from.x, landing.z - from.z),
    landing,
    ringR: ringRadius(carry, club.id === 'putter'),
    pin: { ...h.pin },
  };
}

export const isPutt = (plan: Plan): boolean => plan.club.id === 'putter';

// ---------- How well it was struck ----------

export type Quality = 'perfect' | 'miss' | 'duff'; // 'miss' is a wrong putt, 'duff' a wrong shot

export interface Outcome {
  quality: Quality;
  /** Where it touches down; a putt: where it stops. */
  land: XZ;
  /** How far the ball is turned off the aim line, degrees (+ is right on screen). */
  off: number;
}

/** A putt ends this close to the pin or less is holed (a generous "gimme"). */
export const CUP_R = 1.2;
/** The arrow's widest angle either side of the aim, degrees. */
export const AIM_SWING = 8;
export const PUTT_AIM_SWING = 4;
/**
 * Seconds for the arrow to go from one side to the other (it crosses dead straight once a sweep):
 * SWEEP_QUICK after an answer at once, SWEEP_SLOW after one that took the whole clock, linear between.
 */
export const SWEEP_QUICK = 0.9;
export const SWEEP_SLOW = 0.4;
/** A tap within this share of the arrow's widest angle is dead straight (the arrow turns green). */
export const DEAD_STRAIGHT_SHARE = 0.125;
/** A wrong answer goes this share of the planned distance... */
export const MISS_SHARE = 0.2;
/** ...at this many times the arrow's widest angle. */
export const MISS_SPREAD = 3;
/** The share of the way a duff is skipping before it is on the ground. */
export const DUFF_SKIP = 0.45;
/** The highest a topped ball skips, yards, for a mis-hit that goes `d` yards. */
export const duffApex = (d: number): number => Math.min(0.5, 0.025 * d);
/** A mis-hit stops at least this far from the pin. */
export const PIN_CLEAR = CUP_R + 0.5;

export const aimSwingFor = (plan: Plan): number => (isPutt(plan) ? PUTT_AIM_SWING : AIM_SWING);

/** The arrow's sweep for an answer that took `used` of a `clock` second clock: slower answers, faster arrow. */
export function arrowSweep(used: number, clock: number): number {
  const share = clock > 0 ? Math.min(Math.max(used / clock, 0), 1) : 0;
  return SWEEP_QUICK + (SWEEP_SLOW - SWEEP_QUICK) * share;
}

/** When the arrow passes dead straight for the `k`th time (k = 0, 1, ...), seconds after it appeared. */
export const passTime = (k: number, sweep: number): number => sweep / 2 + k * sweep;

/** The first pass over dead straight at `t` seconds or later. */
export const nextPass = (t: number, sweep: number): number =>
  Math.max(0, Math.ceil((t - sweep / 2) / sweep - 1e-9));

/** Whether an angle (degrees) is dead straight for an arrow `max` wide. */
export const isDeadStraight = (off: number, max: number): boolean =>
  Math.abs(off) <= DEAD_STRAIGHT_SHARE * max;

/**
 * The arrow's angle `t` seconds after it appeared, degrees (+ is right on screen). A triangle wave:
 * it starts at -max (left edge), reaches +max at t = sweep, back to -max at 2 * sweep, so it is
 * dead straight at sweep / 2, 3 sweep / 2, ...
 */
export function arrowAngle(t: number, max: number, sweep: number = SWEEP_QUICK): number {
  const p = (((t / sweep) % 2) + 2) % 2;
  return max * (p <= 1 ? 2 * p - 1 : 3 - 2 * p);
}

/** A right answer: the full planned carry, turned `off` degrees (+ right on screen, clamped to the arrow's limit). */
export function strikeShot(plan: Plan, off: number): Outcome {
  const max = aimSwingFor(plan);
  const turn = Math.min(Math.max(off, -max), max);
  const heading = plan.dir - turn * RAD;
  return {
    quality: 'perfect',
    land: {
      x: plan.from.x + plan.carry * Math.sin(heading),
      z: plan.from.z + plan.carry * Math.cos(heading),
    },
    off: turn,
  };
}

/** Where along the ray from `from` (heading `heading`) a point `want` yards out may be, pin clear. */
function pinClear(from: XZ, heading: number, want: number, pin: XZ): number {
  const dx = Math.sin(heading);
  const dz = Math.cos(heading);
  const px = pin.x - from.x;
  const pz = pin.z - from.z;
  const along = px * dx + pz * dz;
  const perp2 = px * px + pz * pz - along * along;
  const hit = PIN_CLEAR * PIN_CLEAR - perp2;
  if (hit <= 0) return want; // the line never gets that close
  const first = along - Math.sqrt(hit);
  return want > first ? Math.max(0, first) : want;
}

/**
 * A wrong answer or a time-out: MISS_SHARE of the carry at MISS_SPREAD times the arrow's widest
 * angle to `side` (+1 right on screen), never ending within PIN_CLEAR of the pin.
 */
export function mishit(plan: Plan, side: 1 | -1): Outcome {
  const off = side * MISS_SPREAD * aimSwingFor(plan);
  const heading = plan.dir - off * RAD;
  const far = pinClear(plan.from, heading, MISS_SHARE * plan.carry, plan.pin);
  return {
    quality: isPutt(plan) ? 'miss' : 'duff',
    land: { x: plan.from.x + far * Math.sin(heading), z: plan.from.z + far * Math.cos(heading) },
    off,
  };
}

// ---------- The roll and the finish ----------

/** The share of its flight that a club's ball runs on after it lands: low irons run, wedges stop. */
export const ROLL_SHARE: Record<string, number> = {
  driver: 0.1,
  iron3: 0.08,
  iron5: 0.065,
  iron7: 0.05,
  wedge: 0.03,
  sand: 0.01,
  putter: 0,
};
/** What the ground does to the run: fast fairway, grabbing rough, dead sand. */
export const SURFACE_ROLL: Record<Surface, number> = {
  fairway: 1,
  green: 0.8,
  rough: 0.3,
  sand: 0,
  water: 0,
  tree: 0,
};

/**
 * Walks the roll from `land` along `dir` in 0.5 yd steps; stops early at the first point that is
 * sand (rests there) or water (enters there). Returns the rest point (before clampEnd).
 */
export function rollFrom(h: Hole, plan: Plan, land: XZ): XZ {
  if (isPutt(plan)) return { ...land };
  const roll =
    plan.carry * (ROLL_SHARE[plan.club.id] ?? 0) * SURFACE_ROLL[surfaceAt(h, land.x, land.z)];
  const sx = Math.sin(plan.dir);
  const sz = Math.cos(plan.dir);
  let at = { ...land };
  for (let s = 0; s < roll;) {
    s = Math.min(s + 0.5, roll);
    at = { x: land.x + sx * s, z: land.z + sz * s };
    const surface = surfaceAt(h, at.x, at.z);
    if (surface === 'sand' || surface === 'water') break;
  }
  return at;
}

export type Result =
  | { kind: 'holed'; land: XZ }
  | { kind: 'rest'; land: XZ; at: XZ; surface: Surface; tree?: number }
  | { kind: 'water'; land: XZ; splash: XZ; drop: XZ };

/** Keeps a ball inside the rough wall and not far behind the tee. */
export function clampEnd(h: Hole, p: XZ): XZ {
  const f = lineFrame(h, p.x, p.z);
  const at = Math.abs(f.off) > ROUGH_HALF ? linePoint(h, f.s, Math.sign(f.off) * ROUGH_HALF) : p;
  return { x: at.x, z: Math.max(at.z, -10) };
}

/** A tree is this tall, yards: a ball flying lower than this through its circle is stopped. */
export const TREE_HEIGHT = 12;

/**
 * Where the ball is `t` (0 to 1) along its flight: a straight run from the tee to the ring with a
 * parabola for height (`h`, above the ground), bending late towards where it touches down so the
 * ball starts on line. A putt rolls straight to where it stops.
 */
export function pathAt(
  plan: Plan,
  outcome: Outcome,
  t: number,
): { x: number; h: number; z: number } {
  const { from, landing } = plan;
  const u = Math.min(Math.max(t, 0), 1);
  if (isPutt(plan)) {
    return {
      x: from.x + (outcome.land.x - from.x) * u,
      h: 0,
      z: from.z + (outcome.land.z - from.z) * u,
    };
  }
  if (outcome.quality === 'duff') {
    // A topped ball: straight at where it stops, skipping once over the first part of the way.
    const v = Math.min(u / DUFF_SKIP, 1);
    const dist = Math.hypot(outcome.land.x - from.x, outcome.land.z - from.z);
    return {
      x: from.x + (outcome.land.x - from.x) * u,
      h: 4 * duffApex(dist) * v * (1 - v),
      z: from.z + (outcome.land.z - from.z) * u,
    };
  }
  const bend = { x: outcome.land.x - landing.x, z: outcome.land.z - landing.z };
  return {
    x: from.x + (landing.x - from.x) * u + bend.x * u * u,
    h: 4 * plan.club.apex * plan.carry * u * (1 - u),
    z: from.z + (landing.z - from.z) * u + bend.z * u * u,
  };
}

/**
 * Walks the flight in 1 yd steps and returns the first point where the ball is inside a tree's
 * circle lower than TREE_HEIGHT, or null. A putt never hits a tree, and a tree the ball already
 * stands in (after a previous hit) is ignored.
 */
export function treeHit(h: Hole, plan: Plan, outcome: Outcome): { t: number; at: XZ } | null {
  if (isPutt(plan) || h.trees.length === 0) return null;
  const trees = h.trees.filter((tr) => Math.hypot(plan.from.x - tr.x, plan.from.z - tr.z) > tr.r);
  const dist = Math.hypot(outcome.land.x - plan.from.x, outcome.land.z - plan.from.z);
  const steps = Math.max(Math.ceil(dist), 1);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const p = pathAt(plan, outcome, t);
    if (p.h >= TREE_HEIGHT) continue;
    if (trees.some((tr) => Math.hypot(p.x - tr.x, p.z - tr.z) <= tr.r)) {
      return { t, at: { x: p.x, z: p.z } };
    }
  }
  return null;
}

/** The drop after water: step back towards where the shot was played from until the ground is dry. */
function dropFor(h: Hole, from: XZ, splash: XZ): XZ {
  const dx = from.x - splash.x;
  const dz = from.z - splash.z;
  const len = Math.hypot(dx, dz);
  let drop = { ...from };
  if (len > 0) {
    for (let i = 1; i <= 200; i++) {
      const step = Math.min(i * 2, len);
      const p = { x: splash.x + (dx / len) * step, z: splash.z + (dz / len) * step };
      if (surfaceAt(h, p.x, p.z) !== 'water') {
        drop = p;
        break;
      }
      if (step >= len) break;
    }
  }
  return drop;
}

/**
 * Where the ball ends: clamp the touchdown, stop in a tree on the way, enter water where it lands,
 * else roll on (a putt rests where it lands), then holed / water / rest by where the roll ends.
 */
export function finishShot(h: Hole, plan: Plan, outcome: Outcome): Result {
  const land = clampEnd(h, outcome.land);
  const hit = treeHit(h, plan, { ...outcome, land });
  if (hit) return { kind: 'rest', land: hit.at, at: hit.at, surface: 'rough', tree: hit.t };
  if (surfaceAt(h, land.x, land.z) === 'water') {
    return { kind: 'water', land, splash: land, drop: dropFor(h, plan.from, land) };
  }
  // A putt or a duff rests where it lands (a duff's distance already includes the dribble).
  const rest =
    isPutt(plan) || outcome.quality === 'duff' ? land : clampEnd(h, rollFrom(h, plan, land));
  if (Math.hypot(rest.x - h.pin.x, rest.z - h.pin.z) <= CUP_R) return { kind: 'holed', land };
  const surface = surfaceAt(h, rest.x, rest.z);
  if (surface === 'water')
    return { kind: 'water', land, splash: rest, drop: dropFor(h, plan.from, rest) };
  return { kind: 'rest', land, at: rest, surface };
}

/** Where a perfect shot with this plan ends (for the guide's tail, the suggestion and tests). */
export const predictRest = (h: Hole, plan: Plan): Result =>
  finishShot(h, plan, { quality: 'perfect', land: plan.landing, off: 0 });

// ---------- The smart suggestion ----------

const SUGGEST_BACK = 40;
const BAD = 10_000;

/** What a result is worth for the suggestion: lower is better. */
function scoreOf(h: Hole, r: Result): number {
  if (r.kind === 'holed') return -1;
  const at = r.kind === 'water' ? r.splash : r.at;
  const d = Math.hypot(at.x - h.pin.x, at.z - h.pin.z);
  const good =
    r.kind === 'rest' && r.tree === undefined && (r.surface === 'fairway' || r.surface === 'green');
  return good ? d : BAD + d;
}

/**
 * Where the ring starts each shot. On the green the pin. Else every spot on the line to the pin
 * within 40 yd short of it, and every spot on the centre line (every 5 yd of it) in the club's far half,
 * is tried with a perfect shot; the best finish wins (a hole, then fairway or green close to the
 * pin, then anything else), ties going to the shorter shot.
 */
export function suggestTarget(h: Hole, from: XZ, lie: Lie): XZ {
  if (lie === 'green') return clampTarget(h, from, lie, h.pin);
  const reach = reachFor(lie);
  const d = Math.hypot(h.pin.x - from.x, h.pin.z - from.z);
  const base = Math.atan2(h.pin.x - from.x, h.pin.z - from.z);
  const candidates: XZ[] = [h.pin];
  for (let s = Math.max(MIN_SHOT, d - SUGGEST_BACK); s <= Math.min(d, reach); s += 1) {
    candidates.push({ x: from.x + s * Math.sin(base), z: from.z + s * Math.cos(base) });
  }
  for (let s = 0; s <= pathLength(h); s += 5) {
    const p = linePoint(h, s);
    const away = Math.hypot(p.x - from.x, p.z - from.z);
    if (away >= 0.5 * reach && away <= reach) candidates.push(p);
  }
  let best = clampTarget(h, from, lie, h.pin);
  let bestScore = Infinity;
  let bestDist = Infinity;
  for (const c of candidates) {
    const plan = planShot(h, from, lie, c);
    const score = scoreOf(h, predictRest(h, plan));
    if (score < bestScore || (score === bestScore && plan.carry < bestDist)) {
      best = plan.landing;
      bestScore = score;
      bestDist = plan.carry;
    }
  }
  return best;
}
