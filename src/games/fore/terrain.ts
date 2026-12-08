/**
 * The visual ground height. The play area is flat (so `surfaceAt` and the ball are untouched); the
 * rough rises into mounds away from the line, bunkers are dished and ponds sit below their banks.
 * Pure: no DOM, no three.js.
 */
import {
  APRON,
  CROWN_SLOPE,
  FIRST_CUT,
  FRINGE,
  inFairway,
  inTeeBox,
  GREEN_DOME,
  GREEN_RISE,
  HOLES,
  inHazard,
  lineFrame,
  pathLength,
  shapeQ,
  surfaceAt,
  type Hole,
  type Shape,
} from './course';

/** Yards off the centre line that stay flat (the ball is clamped at ROUGH_HALF = 60). */
export const FLAT_HALF = 62;
/** Full mound height is reached here. */
export const RISE_TO = 110;
/** Tallest mound, yards. */
export const MOUND_MAX = 4;
/** Depth of a bunker at its middle, yards. */
export const BUNKER_DEPTH = 0.3;
/** The water surface sits this far below grade; the banks slope over `SHORE` yards. */
export const POND_DEPTH = 0.25;
export const SHORE = 1.4;

/** A seeded 0..1 per lattice point. */
function hash(i: number, j: number, seed: number): number {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(seed, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise, 0..1, with one lattice cell `wavelength` yards across. */
function valueNoise(x: number, z: number, wavelength: number, seed: number): number {
  const fx = x / wavelength;
  const fz = z / wavelength;
  const i = Math.floor(fx);
  const j = Math.floor(fz);
  const u = fx - i;
  const v = fz - j;
  const sx = u * u * (3 - 2 * u);
  const sz = v * v * (3 - 2 * v);
  const a = hash(i, j, seed) + (hash(i + 1, j, seed) - hash(i, j, seed)) * sx;
  const b = hash(i, j + 1, seed) + (hash(i + 1, j + 1, seed) - hash(i, j + 1, seed)) * sx;
  return a + (b - a) * sz;
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/** The seed of a hole's mounds: its place in the course (any distinct number would do). */
export function holeSeed(h: Hole): number {
  const i = HOLES.indexOf(h);
  return i >= 0 ? i + 1 : Math.round(h.length * 13 + h.pin.x * 101 + 3);
}

/** Off-line distance for the mounds: grows behind the tee and past the green so those end flat. */
function moundOff(h: Hole, x: number, z: number): number {
  const f = lineFrame(h, x, z);
  let d = Math.abs(f.off);
  if (f.s < 0) d = Math.max(d, -f.s - 30);
  else {
    const end = pathLength(h);
    if (f.s > end) d = Math.max(d, f.s - end - 45);
  }
  return d;
}

/** The mounds alone (0 inside FLAT_HALF), 0..MOUND_MAX. */
export function moundY(h: Hole, x: number, z: number): number {
  const r = smoothstep(FLAT_HALF, RISE_TO, moundOff(h, x, z));
  if (r <= 0) return 0;
  const seed = holeSeed(h);
  const m =
    0.25 + 0.75 * (0.65 * valueNoise(x, z, 70, seed) + 0.35 * valueNoise(x, z, 25, seed + 50));
  return r * MOUND_MAX * m;
}

/** About how many yards (x, z) is outside the shape's edge (0 inside): (q - 1) / q of the way out. */
export function outsideBy(sh: Shape, x: number, z: number): number {
  const q = shapeQ(sh, x, z);
  if (q <= 1) return 0;
  return ((q - 1) / q) * Math.hypot(x - sh.x, z - sh.z);
}

/**
 * About how many yards (x, z) is inside the shape's edge (0 outside): 0 on the edge, growing
 * smoothly inwards ((1 - q) / q of the way in along the ray from the middle).
 */
export function insideBy(sh: Shape, x: number, z: number): number {
  const q = shapeQ(sh, x, z);
  if (q >= 1) return 0;
  if (q === 0) return Math.min(sh.rx, sh.rz);
  return ((1 - q) / q) * Math.hypot(x - sh.x, z - sh.z);
}

/** Width of the slope from the top of a tee box down to the grass, yards. */
export const TEE_SLOPE = 1.5;

/** Height of the tee box and its slope at (x, z). */
function teeY(h: Hole, x: number, z: number): number {
  const t = h.tee;
  if (t.height <= 0) return 0;
  const f = lineFrame(h, x, z);
  const along = f.s;
  const across = f.off;
  const dAlong = Math.max(-t.back - along, along - (t.d - t.back), 0);
  const dAcross = Math.max(Math.abs(across) - t.w / 2, 0);
  const out = Math.hypot(dAlong, dAcross);
  return t.height * Math.max(0, 1 - out / TEE_SLOPE);
}

/** The height of a green's crown (0 outside its slope), looks only. */
function crownY(h: Hole, x: number, z: number): number {
  if (GREEN_RISE <= 0 && GREEN_DOME <= 0) return 0;
  const q = shapeQ(h.green, x, z);
  if (q <= 1) return GREEN_RISE + GREEN_DOME * (1 - q * q);
  const out = outsideBy(h.green, x, z);
  if (out >= CROWN_SLOPE) return 0;
  const t = out / CROWN_SLOPE;
  return GREEN_RISE * (1 - t * t * (3 - 2 * t));
}

/** The height of the ground at (x, z): 0 in play, the tee box and green crown, mounds, dishes. */
export function groundY(h: Hole, x: number, z: number): number {
  let y = Math.max(moundY(h, x, z), teeY(h, x, z), crownY(h, x, z));
  for (const hz of h.hazards) {
    if (hz.kind === 'sand') {
      const q = shapeQ(hz.at, x, z);
      if (q < 1) y = Math.min(y, -BUNKER_DEPTH * (1 - q * q));
    } else {
      const out = outsideBy(hz.at, x, z);
      if (hz.island && shapeQ(hz.island, x, z) <= 1) {
        // Dry ground at grade, sloping down into the water over SHORE yd at the island's edge.
        const inside = insideBy(hz.island, x, z);
        if (inside < SHORE) y = Math.min(y, -POND_DEPTH * (1 - inside / SHORE));
      } else if (inHazard(hz, x, z)) y = Math.min(y, -POND_DEPTH);
      else if (out < SHORE) y = Math.min(y, -POND_DEPTH * (1 - out / SHORE));
    }
  }
  return y;
}

// ---------- The drawn surface ----------

/**
 * How far each grass layer is drawn above `groundY` (hole.ts lifts them so they never fight the
 * rough): the tee box top, the green, its fringe and apron, the fairway, and the first cuts.
 */
export const LAYER_LIFT = {
  tee: 0.08,
  green: 0.08,
  fringe: 0.06,
  apron: 0.05,
  fairway: 0.04,
  cut: 0.02,
} as const;

/** How far the drawn grass at (x, z) sits above `groundY` (sand and water are drawn at it). */
export function layerLift(h: Hole, x: number, z: number): number {
  const surface = surfaceAt(h, x, z);
  if (surface === 'sand' || surface === 'water') return 0;
  if (inTeeBox(h, x, z)) return LAYER_LIFT.tee;
  const out = outsideBy(h.green, x, z);
  if (out === 0) return LAYER_LIFT.green;
  if (out <= FRINGE) return LAYER_LIFT.fringe;
  if (out <= APRON) return LAYER_LIFT.apron;
  if (inFairway(h, x, z)) return LAYER_LIFT.fairway;
  if (out <= APRON + FIRST_CUT) return LAYER_LIFT.cut;
  return 0;
}

/**
 * The height of the drawn ground at (x, z): `groundY` plus the grass layer drawn there. Whatever
 * stands or rests on the ground (the golfer, the caddie, the ball, the ring) goes on this, so it
 * is never sunk into the tee box, the green or the fairway.
 */
export const surfaceY = (h: Hole, x: number, z: number): number =>
  groundY(h, x, z) + layerLift(h, x, z);

/**
 * The height for someone standing with their feet within `spread` yd of (x, z): the highest drawn
 * ground under them, so neither foot is ever below it (on a slope one foot may float a little).
 */
export function standY(h: Hole, x: number, z: number, spread = 0.35): number {
  let y = surfaceY(h, x, z);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    y = Math.max(y, surfaceY(h, x + spread * Math.cos(a), z + spread * Math.sin(a)));
  }
  return y;
}
