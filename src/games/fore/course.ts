/** The eighteen holes and what is under a point of the course. Pure: no DOM, no three.js. */

export type Surface = 'fairway' | 'rough' | 'sand' | 'green' | 'water' | 'tree';

export type XZ = { x: number; z: number };

/** Polar wobble on the unit circle: r(θ) = 1 + a1 cos(θ−p1) + a2 cos(2(θ−p2)) + a3 cos(3(θ−p3)). */
export type Wobble = readonly [
  a1: number,
  p1: number,
  a2: number,
  p2: number,
  a3: number,
  p3: number,
];

export interface Shape {
  x: number;
  z: number;
  rx: number;
  rz: number;
  /** Turn of the local x axis from +x towards +z, radians. */
  angle: number;
  wobble: Wobble;
}

export interface Hazard {
  kind: 'sand' | 'water';
  at: Shape;
  /** Water only: dry ground inside the water (an island green). */
  island?: Shape;
}

export interface Fairway {
  /** Arc length along the line where the fairway starts and ends, yards. */
  start: number;
  end: number;
  /** Half-width knots [s, half], linear between, clamped outside. */
  half: readonly (readonly [number, number])[];
}

export interface TeeBox {
  /** Across, along the first heading, how far it reaches behind the ball spot, raise; yards. */
  w: number;
  d: number;
  back: number;
  height: number;
}

/**
 * World units are yards. The tee ball spot is (0, 0); z runs down the hole and +x is LEFT on
 * screen (the camera behind the ball looks down +z). A signed lateral offset `off` is positive on
 * the +x side of the centre line.
 */
export interface Hole {
  par: 3 | 4 | 5;
  /** pin.z (views, maps and the intro use it as the hole's extent down z). */
  length: number;
  /** Banner text, e.g. 'Dogleg left'. */
  shape: string;
  /** Control points; first {0,0}, last the green centre. Corners are rounded (CORNER_ROUND). */
  line: readonly XZ[];
  fairway: Fairway | null;
  green: Shape;
  pin: XZ;
  tee: TeeBox;
  /** A second fairway part past a crossing hazard (hole 4); null elsewhere. */
  fairway2: Fairway | null;
  hazards: readonly Hazard[];
  /** Trees in the rough, 22 yd or more off the centre line; the ball can hit them in flight. */
  trees: readonly { x: number; z: number; r: number }[];
}

/** Yards cut back each side of an interior control point (at most 0.4 of the shorter segment). */
export const CORNER_ROUND = 50;
/** Spacing of the samples of the centre line, yards. */
export const PATH_STEP = 2;
/** Beyond this offset from the line is the rough boundary wall (a ball is clamped to it). */
export const ROUGH_HALF = 60;
export const APRON = 5;
export const FRINGE = 2;
export const FIRST_CUT = 2;
/** How high the middle of a green stands, yards (looks only). */
export const GREEN_RISE = 0.25;
export const GREEN_DOME = 0.05;
/** Yards outside the green's edge over which the crown falls to 0. */
export const CROWN_SLOPE = 4;

// ---------------------------------------------------------------------------------------------
// The centre line
// ---------------------------------------------------------------------------------------------

export interface PathPoint {
  x: number;
  z: number;
  /** Arc length from the tee. */
  s: number;
  /** Direction of travel, radians from +z towards +x: (sin, cos) is the unit tangent. */
  heading: number;
}

const BEZIER_STEPS = 12;

/** The control points with each interior corner rounded by a quadratic Bézier. */
function roundedLine(line: readonly XZ[]): XZ[] {
  const out: XZ[] = [line[0]];
  for (let i = 1; i < line.length - 1; i++) {
    const a = line[i - 1];
    const p = line[i];
    const b = line[i + 1];
    const la = Math.hypot(a.x - p.x, a.z - p.z);
    const lb = Math.hypot(b.x - p.x, b.z - p.z);
    const cut = Math.min(CORNER_ROUND, 0.4 * Math.min(la, lb));
    const s = { x: p.x + ((a.x - p.x) * cut) / la, z: p.z + ((a.z - p.z) * cut) / la };
    const e = { x: p.x + ((b.x - p.x) * cut) / lb, z: p.z + ((b.z - p.z) * cut) / lb };
    for (let k = 0; k <= BEZIER_STEPS; k++) {
      const t = k / BEZIER_STEPS;
      const u = 1 - t;
      out.push({
        x: u * u * s.x + 2 * u * t * p.x + t * t * e.x,
        z: u * u * s.z + 2 * u * t * p.z + t * t * e.z,
      });
    }
  }
  out.push(line[line.length - 1]);
  return out;
}

const pathCache = new WeakMap<readonly XZ[], readonly PathPoint[]>();

/** The centre line sampled every PATH_STEP yards (the last step may be shorter). Cached. */
export function pathOf(h: Hole): readonly PathPoint[] {
  const hit = pathCache.get(h.line);
  if (hit) return hit;
  const dense = roundedLine(h.line);
  const cum = [0];
  for (let i = 1; i < dense.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(dense[i].x - dense[i - 1].x, dense[i].z - dense[i - 1].z));
  }
  const total = cum[cum.length - 1];
  const ss: number[] = [];
  for (let s = 0; s < total - 1e-9; s += PATH_STEP) ss.push(s);
  ss.push(total);
  const pts: XZ[] = [];
  let j = 0;
  for (const s of ss) {
    while (j < dense.length - 2 && cum[j + 1] < s) j++;
    const span = cum[j + 1] - cum[j];
    const t = span > 0 ? Math.min(Math.max((s - cum[j]) / span, 0), 1) : 0;
    pts.push({
      x: dense[j].x + (dense[j + 1].x - dense[j].x) * t,
      z: dense[j].z + (dense[j + 1].z - dense[j].z) * t,
    });
  }
  const path = pts.map((p, i): PathPoint => {
    const a = pts[Math.max(i - 1, 0)];
    const b = pts[Math.min(i + 1, pts.length - 1)];
    return { x: p.x, z: p.z, s: ss[i], heading: Math.atan2(b.x - a.x, b.z - a.z) };
  });
  pathCache.set(h.line, path);
  return path;
}

/** The x of the centre line at distance z down the hole (clamped to the ends). */
export function centreX(h: Hole, z: number): number {
  const p = pathOf(h);
  if (z <= p[0].z) return p[0].x;
  const last = p[p.length - 1];
  if (z >= last.z) return last.x;
  let lo = 0;
  let hi = p.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (p[mid].z <= z) lo = mid;
    else hi = mid;
  }
  const t = (z - p[lo].z) / (p[hi].z - p[lo].z);
  return p[lo].x + (p[hi].x - p[lo].x) * t;
}

export interface LineFrame extends XZ {
  s: number;
  off: number;
  heading: number;
}

/** The point at arc length s on the line (extended straight past the ends) and its heading. */
function pathAt(p: readonly PathPoint[], s: number): PathPoint {
  const last = p.length - 1;
  if (s <= 0) {
    const a = p[0];
    return {
      x: a.x + Math.sin(a.heading) * s,
      z: a.z + Math.cos(a.heading) * s,
      s,
      heading: a.heading,
    };
  }
  if (s >= p[last].s) {
    const a = p[last];
    const d = s - a.s;
    return {
      x: a.x + Math.sin(a.heading) * d,
      z: a.z + Math.cos(a.heading) * d,
      s,
      heading: a.heading,
    };
  }
  let i = Math.min(Math.floor(s / PATH_STEP), last - 1);
  while (i > 0 && p[i].s > s) i--;
  while (i < last - 1 && p[i + 1].s < s) i++;
  const a = p[i];
  const b = p[i + 1];
  const t = (s - a.s) / (b.s - a.s);
  return {
    x: a.x + (b.x - a.x) * t,
    z: a.z + (b.z - a.z) * t,
    s,
    heading: a.heading + (b.heading - a.heading) * t,
  };
}

/**
 * The point `off` yards to the +x side of the line at arc length `s` (the end segments extend
 * straight, so `s` can be below 0 or past the end). The normal turns smoothly with `s`.
 */
export function linePoint(h: Hole, s: number, off = 0): XZ {
  const a = pathAt(pathOf(h), s);
  return { x: a.x + Math.cos(a.heading) * off, z: a.z - Math.sin(a.heading) * off };
}

/** Samples packed for the nearest-point search, with every COARSE-th one for a first pass. */
interface PathIndex {
  x: Float64Array;
  z: Float64Array;
  s: Float64Array;
  heading: Float64Array;
  coarse: number[];
}
const COARSE = 8;
const indexCache = new WeakMap<readonly PathPoint[], PathIndex>();

function indexOf(p: readonly PathPoint[]): PathIndex {
  const hit = indexCache.get(p);
  if (hit) return hit;
  const index: PathIndex = {
    x: Float64Array.from(p, (q) => q.x),
    z: Float64Array.from(p, (q) => q.z),
    s: Float64Array.from(p, (q) => q.s),
    heading: Float64Array.from(p, (q) => q.heading),
    coarse: [],
  };
  for (let i = 0; i < p.length; i += COARSE) index.coarse.push(i);
  indexCache.set(p, index);
  return index;
}

/**
 * g(s) = (Q - P(s)) . tangent(s) for Q = (x, z): it falls by about 1 a yard along the line, and is
 * zero at the foot of the perpendicular (P linear between samples, the heading turning linearly).
 */
function footG(ix: PathIndex, x: number, z: number, s: number): number {
  const last = ix.s.length - 1;
  let px: number;
  let pz: number;
  let hd: number;
  if (s <= 0) {
    hd = ix.heading[0];
    px = ix.x[0] + Math.sin(hd) * s;
    pz = ix.z[0] + Math.cos(hd) * s;
  } else if (s >= ix.s[last]) {
    hd = ix.heading[last];
    px = ix.x[last] + Math.sin(hd) * (s - ix.s[last]);
    pz = ix.z[last] + Math.cos(hd) * (s - ix.s[last]);
  } else {
    let i = Math.min(Math.floor(s / PATH_STEP), last - 1);
    while (i > 0 && ix.s[i] > s) i--;
    while (i < last - 1 && ix.s[i + 1] < s) i++;
    const t = (s - ix.s[i]) / (ix.s[i + 1] - ix.s[i]);
    px = ix.x[i] + (ix.x[i + 1] - ix.x[i]) * t;
    pz = ix.z[i] + (ix.z[i + 1] - ix.z[i]) * t;
    hd = ix.heading[i] + (ix.heading[i + 1] - ix.heading[i]) * t;
  }
  return (x - px) * Math.sin(hd) + (z - pz) * Math.cos(hd);
}

/**
 * Nearest point on the line to (x, z); `s` can be below 0 or past the end. The foot is where
 * (Q - P(s)) . tangent(s) = 0, with P linear between samples and the heading turning linearly, so
 * it is exactly what `linePoint` inverts.
 */
export function lineFrame(h: Hole, x: number, z: number): LineFrame {
  const p = pathOf(h);
  const ix = indexOf(p);
  const last = p.length - 1;
  // The nearest sample: the nearest coarse one, then every sample within two coarse steps.
  let c = 0;
  let cd = Infinity;
  for (const i of ix.coarse) {
    const d = (ix.x[i] - x) ** 2 + (ix.z[i] - z) ** 2;
    if (d < cd) {
      cd = d;
      c = i;
    }
  }
  let best = c;
  let bestD = cd;
  const from = Math.max(c - 2 * COARSE, 0);
  const to = Math.min(c + 2 * COARSE, last);
  for (let i = from; i <= to; i++) {
    const d = (ix.x[i] - x) ** 2 + (ix.z[i] - z) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  let s = ix.s[best];
  for (let k = 0; k < 8; k++) {
    const d = footG(ix, x, z, s);
    s += d;
    if (Math.abs(d) < 1e-9) break;
  }
  const at = pathAt(p, s);
  const off = (x - at.x) * Math.cos(at.heading) - (z - at.z) * Math.sin(at.heading);
  return { s, off, x: at.x, z: at.z, heading: at.heading };
}

/** Distance from the centre line. */
export const offLine = (h: Hole, x: number, z: number): number => Math.abs(lineFrame(h, x, z).off);

/** Total length of the centre line, yards. */
export function pathLength(h: Hole): number {
  const p = pathOf(h);
  return p[p.length - 1].s;
}

// ---------------------------------------------------------------------------------------------
// Fairways, shapes, tee box
// ---------------------------------------------------------------------------------------------

// ---------------------------------------------------------------------------------------------
// Natural fairway edges
// ---------------------------------------------------------------------------------------------

/** Yards the fairway's middle may sit off the route, and the wavelength of that drift. */
export const DRIFT_MAX = 6;
export const DRIFT_WAVE = 150;
/** Yards an edge moves in or out of its base, as two octaves [wavelength yd, weight]. */
export const BULGE_MAX = 4;
export const BULGE_WAVES: readonly (readonly [number, number])[] = [
  [60, 0.7],
  [25, 0.3],
];
/** Yards kept between an edge and a hazard's outline or a tree's crown. */
export const KEEP_GAP = { sand: 2, water: 6, tree: 3 } as const;
/** Yards along `s` each side over which the curve in round a keep-out eases back. */
export const KEEP_EASE = 12;
/** Never narrower than this outside the end caps, yards. */
export const MIN_WIDTH = 24;
/** Range of each side's cap length at the start and at the end, yards. */
export const CAP_START = [8, 22] as const;
export const CAP_END = [14, 28] as const;
/** The two sides' cap lengths at one end differ by at least this, yards. */
export const CAP_SKEW_MIN = 5;
/** The most an edge may fall away round a keep-out, yards per yard along the route. */
const SLEW = 0.6;
/** Yards before the last part's end over which the drift eases to 0. */
export const END_TAPER = 40;

const NOISE_GAIN = 1.6;

/** Seeded 1D value noise in [-1, 1]: hashed lattice, smoothstep between. */
export function noise1(t: number, seed: number): number {
  const lat = (i: number) => {
    let x = Math.imul(i | 0, 374761393) ^ Math.imul(seed | 0, 668265263);
    x = Math.imul(x ^ (x >>> 15), 2246822519);
    x = Math.imul(x ^ (x >>> 13), 3266489917);
    x ^= x >>> 16;
    return ((x >>> 0) / 4294967296) * 2 - 1;
  };
  const i = Math.floor(t);
  const f = t - i;
  const k = f * f * (3 - 2 * f);
  // Value noise rarely nears its ends; stretch it so the edges use their whole range.
  return Math.max(-1, Math.min(1, (lat(i) + (lat(i + 1) - lat(i)) * k) * NOISE_GAIN));
}

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

interface EdgeTable {
  start: number;
  end: number;
  step: number;
  left: Float64Array;
  right: Float64Array;
  /** Cap lengths [capL, capR] at the start and at the end. */
  caps: { start: [number, number]; end: [number, number] };
}
const edgeCache = new WeakMap<Fairway, EdgeTable>();

/** Half-width knots interpolated with a smoothstep between knots. */
function baseHalf(fw: Fairway, s: number): number {
  const k = fw.half;
  if (s <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) {
    if (s <= k[i][0]) {
      const t = smooth((s - k[i - 1][0]) / (k[i][0] - k[i - 1][0]));
      return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * t;
    }
  }
  return k[k.length - 1][1];
}

function holeSeed(h: Hole, fw: Fairway): { index: number; part: number } {
  let index = HOLES.findIndex((x) => x.fairway === fw || x.fairway2 === fw);
  if (index < 0) index = HOLES.indexOf(h);
  if (index < 0) index = Math.round(h.length);
  return { index, part: h.fairway === fw ? 0 : 1 };
}

/** One keep-out: the outline of a hazard or a tree's crown, and the gap it needs. */
function keepOuts(h: Hole): { at: XZ; pts: XZ[]; gap: number }[] {
  const out: { at: XZ; pts: XZ[]; gap: number }[] = [];
  for (const hz of h.hazards) {
    out.push({ at: hz.at, pts: shapeOutline(hz.at, 48), gap: KEEP_GAP[hz.kind] });
  }
  for (const t of h.trees) {
    const pts = Array.from({ length: 48 }, (_, i) => ({
      x: t.x + t.r * Math.cos((i / 48) * Math.PI * 2),
      z: t.z + t.r * Math.sin((i / 48) * Math.PI * 2),
    }));
    out.push({ at: t, pts, gap: KEEP_GAP.tree });
  }
  return out;
}

function buildEdges(h: Hole, fw: Fairway): EdgeTable {
  const { index, part } = holeSeed(h, fw);
  const seed = (side: number) => 1000 * index + 100 * part + 10 * side;
  const last = fw === (h.fairway2 ?? h.fairway);
  const len = Math.max(fw.end - fw.start, 1e-6);
  const n = Math.max(1, Math.ceil(len));
  const step = len / n;
  const at = (i: number) => fw.start + i * step;
  const left = new Float64Array(n + 1);
  const right = new Float64Array(n + 1);
  const bulge = (s: number, sd: number) =>
    BULGE_MAX *
    BULGE_WAVES.reduce((sum, [wave, w], k) => sum + w * noise1(s / wave, sd + 5 * k), 0);
  for (let i = 0; i <= n; i++) {
    const s = at(i);
    const taper = last ? smooth((fw.end - s) / END_TAPER) : 1;
    const drift = DRIFT_MAX * noise1(s / DRIFT_WAVE, seed(0)) * taper;
    const base = baseHalf(fw, s);
    left[i] = drift + base + bulge(s, seed(1));
    right[i] = drift - base - bulge(s, seed(2));
  }
  // Keep-outs: curve in round every hazard and tree whose centre is outside the fairway.
  const limL = new Float64Array(n + 1).fill(Infinity);
  const limR = new Float64Array(n + 1).fill(-Infinity);
  for (const k of keepOuts(h)) {
    const c = lineFrame(h, k.at.x, k.at.z);
    if (c.s >= fw.start && c.s <= fw.end) {
      const f = Math.min(n, Math.max(0, Math.round((c.s - fw.start) / step)));
      if (c.off >= right[f] && c.off <= left[f]) continue;
    }
    for (const p of k.pts) {
      const q = lineFrame(h, p.x, p.z);
      if (q.s < fw.start - KEEP_EASE || q.s > fw.end + KEEP_EASE) continue;
      const lo = Math.max(0, Math.ceil((q.s - KEEP_EASE - fw.start) / step));
      const hi = Math.min(n, Math.floor((q.s + KEEP_EASE - fw.start) / step));
      for (let i = lo; i <= hi; i++) {
        const d = Math.abs(q.s - at(i));
        // A little over the cosine so the edge is all the way in at the point itself.
        const w = Math.min(1, 1.15 * (0.5 + 0.5 * Math.cos((Math.PI * d) / KEEP_EASE)));
        if (q.off > 0) {
          const v = left[i] + (q.off - k.gap - left[i]) * w;
          if (v < left[i]) {
            left[i] = v;
            limL[i] = Math.min(limL[i], v);
          }
        } else if (q.off < 0) {
          const v = right[i] + (q.off + k.gap - right[i]) * w;
          if (v > right[i]) {
            right[i] = v;
            limR[i] = Math.max(limR[i], v);
          }
        }
      }
    }
  }
  const l0 = Float64Array.from(left);
  const r0 = Float64Array.from(right);
  // Round a keep-out the edge may only fall away at SLEW yd a yard (pulling in never crosses one).
  const slew = () => {
    for (let i = 1; i <= n; i++) {
      left[i] = Math.min(left[i], left[i - 1] + SLEW * step);
      right[i] = Math.max(right[i], right[i - 1] - SLEW * step);
    }
    for (let i = n - 1; i >= 0; i--) {
      left[i] = Math.min(left[i], left[i + 1] + SLEW * step);
      right[i] = Math.max(right[i], right[i + 1] - SLEW * step);
    }
  };
  slew();
  for (let i = 0; i <= n; i++) {
    if (left[i] < l0[i]) limL[i] = Math.min(limL[i], left[i]);
    if (right[i] > r0[i]) limR[i] = Math.max(limR[i], right[i]);
  }
  // Never narrower than MIN_WIDTH, but never back over a keep-out.
  for (let i = 0; i <= n; i++) {
    const need = MIN_WIDTH - (left[i] - right[i]);
    if (need <= 0) continue;
    // How far each side may move out before it would pass its keep-out bound.
    const rl = limL[i] === Infinity ? Infinity : Math.max(0, limL[i] - left[i]);
    const rr = limR[i] === -Infinity ? Infinity : Math.max(0, right[i] - limR[i]);
    const gl = Math.min(need / 2, rl);
    const gr = Math.min(need / 2, rr);
    // What one side cannot give the other may.
    const moreL = Math.min(need - gl - gr, rl - gl);
    const moreR = Math.min(need - gl - gr - moreL, rr - gr);
    left[i] += gl + moreL;
    right[i] -= gr + moreR;
  }
  slew();
  // Ragged ends: each side has its own cap length, and they differ by CAP_SKEW_MIN or more.
  const pick = (range: readonly [number, number], k: number) =>
    range[0] + ((noise1(0, seed(3) + k) + 1) / 2) * (range[1] - range[0]);
  const capPair = (range: readonly [number, number], k: number): [number, number] => {
    let a = Math.min(pick(range, k), len);
    let b = Math.min(pick(range, k + 1), len);
    if (Math.abs(a - b) < CAP_SKEW_MIN) {
      if (a >= b) {
        a = Math.min(len, b + CAP_SKEW_MIN);
        if (a - b < CAP_SKEW_MIN) b = a - CAP_SKEW_MIN;
      } else {
        b = Math.min(len, a + CAP_SKEW_MIN);
        if (b - a < CAP_SKEW_MIN) a = b - CAP_SKEW_MIN;
      }
    }
    return [Math.max(0, a), Math.max(0, b)];
  };
  const caps = { start: capPair(CAP_START, 1), end: capPair(CAP_END, 3) };
  const ease = (dist: number, cap: number) =>
    dist >= cap ? 1 : Math.sqrt(Math.max(0, 1 - ((cap - dist) / cap) ** 2));
  for (let i = 0; i <= n; i++) {
    const s = at(i);
    const m = (left[i] + right[i]) / 2;
    const fl = ease(s - fw.start, caps.start[0]) * ease(fw.end - s, caps.end[0]);
    const fr = ease(s - fw.start, caps.start[1]) * ease(fw.end - s, caps.end[1]);
    left[i] = m + (left[i] - m) * fl;
    right[i] = m + (right[i] - m) * fr;
  }
  return { start: fw.start, end: fw.end, step, left, right, caps };
}

function tableFor(h: Hole, fw: Fairway): EdgeTable {
  let t = edgeCache.get(fw);
  if (!t) {
    t = buildEdges(h, fw);
    edgeCache.set(fw, t);
  }
  return t;
}

/** The cap lengths [left, right] at the start and end of a fairway part. */
export function fairwayCaps(
  h: Hole,
  fw: Fairway,
): { start: readonly [number, number]; end: readonly [number, number] } {
  return tableFor(h, fw).caps;
}

/** The fairway's signed edges [right, left] at arc length s, or null where there is no fairway. */
export function fairwayEdges(
  h: Hole,
  s: number,
  fw: Fairway | null = h.fairway,
): readonly [number, number] | null {
  if (!fw || s < fw.start || s > fw.end) return null;
  const t = tableFor(h, fw);
  const f = (s - t.start) / t.step;
  const i = Math.min(t.left.length - 2, Math.max(0, Math.floor(f)));
  const u = Math.min(1, f - i);
  return [
    t.right[i] + (t.right[i + 1] - t.right[i]) * u,
    t.left[i] + (t.left[i + 1] - t.left[i]) * u,
  ];
}

/** True if (x, z) is on either fairway part. */
export function inFairway(h: Hole, x: number, z: number): boolean {
  if (!h.fairway && !h.fairway2) return false;
  const f = lineFrame(h, x, z);
  for (const fw of [h.fairway, h.fairway2]) {
    const e = fairwayEdges(h, f.s, fw);
    if (e && f.off >= e[0] && f.off <= e[1]) return true;
  }
  return false;
}

/** r(θ) of a wobble. */
export function shapeRadius(sh: Shape, theta: number): number {
  const [a1, p1, a2, p2, a3, p3] = sh.wobble;
  return (
    1 +
    a1 * Math.cos(theta - p1) +
    a2 * Math.cos(2 * (theta - p2)) +
    a3 * Math.cos(3 * (theta - p3))
  );
}

/** Normalised radius of (x, z) in a shape: at most 1 is inside. */
export function shapeQ(sh: Shape, x: number, z: number): number {
  const dx = x - sh.x;
  const dz = z - sh.z;
  const c = Math.cos(sh.angle);
  const s = Math.sin(sh.angle);
  const u = (dx * c + dz * s) / sh.rx;
  const v = (-dx * s + dz * c) / sh.rz;
  const rho = Math.hypot(u, v);
  if (rho === 0) return 0;
  return rho / shapeRadius(sh, Math.atan2(v, u));
}

export const inShape = (sh: Shape, x: number, z: number): boolean => shapeQ(sh, x, z) <= 1;

/** The outline point at polar angle θ, with the radii grown by `grow` yards. */
export function shapePoint(sh: Shape, theta: number, grow = 0): XZ {
  const r = shapeRadius(sh, theta);
  const u = (sh.rx + grow) * r * Math.cos(theta);
  const v = (sh.rz + grow) * r * Math.sin(theta);
  const c = Math.cos(sh.angle);
  const s = Math.sin(sh.angle);
  return { x: sh.x + u * c - v * s, z: sh.z + u * s + v * c };
}

export const grown = (sh: Shape, yd: number): Shape => ({
  ...sh,
  rx: sh.rx + yd,
  rz: sh.rz + yd,
});

export function shapeOutline(sh: Shape, n = 48, grow = 0): XZ[] {
  return Array.from({ length: n }, (_, i) => shapePoint(sh, (i / n) * Math.PI * 2, grow));
}

/** In the tee box rectangle, aligned with the first heading. */
export function inTeeBox(h: Hole, x: number, z: number): boolean {
  const a = pathOf(h)[0];
  const dx = x - a.x;
  const dz = z - a.z;
  const along = dx * Math.sin(a.heading) + dz * Math.cos(a.heading);
  const across = dx * Math.cos(a.heading) - dz * Math.sin(a.heading);
  return along >= -h.tee.back && along <= h.tee.d - h.tee.back && Math.abs(across) <= h.tee.w / 2;
}

/** Yards from tee to pin along the line. */
export const holeYards = (h: Hole): number => Math.round(lineFrame(h, h.pin.x, h.pin.z).s);

/** The arc lengths where a fairway's edge is sampled for drawing: every `step` yd, and the end. */
export function fairwaySamples(fw: Fairway, step = 3): number[] {
  const out: number[] = [];
  for (let s = fw.start; s < fw.end; s += step) out.push(s);
  out.push(fw.end);
  return out;
}

/** One polygon per fairway part: the left edge, then the right edge reversed. */
export function fairwayOutlines(h: Hole): XZ[][] {
  const outlines: XZ[][] = [];
  for (const fw of [h.fairway, h.fairway2]) {
    if (!fw) continue;
    const ss = fairwaySamples(fw);
    const edges = ss.map((s) => fairwayEdges(h, s, fw)!);
    const left = ss.map((s, i) => linePoint(h, s, edges[i][1]));
    const right = ss.map((s, i) => linePoint(h, s, edges[i][0])).reverse();
    outlines.push([...left, ...right]);
  }
  return outlines;
}

// ---------------------------------------------------------------------------------------------
// The eighteen holes: the parkland front nine, then the lakeside back nine
// ---------------------------------------------------------------------------------------------

/** Wobble presets: greens and hazards are told apart by these. */
export const OVAL: Wobble = [0, 0, 0, 0, 0, 0];
/** Fat end towards local +z. */
export const PEAR: Wobble = [0.16, Math.PI / 2, 0, 0, 0, 0];
export const KIDNEY: Wobble = [0.1, 0, -0.18, 0, 0, 0];
export const BLOB: Wobble = [0.06, 0.7, 0.1, 1.9, 0.07, 0.4];
export const BLOB2: Wobble = [0.08, 2.4, 0.12, 0.3, 0.05, 1.1];

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Where a hazard or tree goes: a spot, or arc length along the line and yards to the +x side. */
type Place = XZ | { s: number; off: number };
type HazardSpec = [
  kind: 'sand' | 'water',
  at: Place,
  rx: number,
  rz: number,
  angleDeg: number,
  wobble?: Wobble,
];

/** Trees in a clump on the inside of a corner. */
const CLUMP_DEGREES = [-3, -1, 1, 3];
const CLUMP_YARDS = 230;

const placeAt = (h: Hole, p: Place): XZ => ('s' in p ? linePoint(h, p.s, p.off) : p);

interface LayoutSpec {
  par: 3 | 4 | 5;
  shape: string;
  line: XZ[];
  fairway: Fairway;
  fairway2?: Fairway;
  green: { rx: number; rz: number; angleDeg: number; wobble: Wobble };
  pin: XZ;
  hazards: HazardSpec[];
  /** Trees as [s, off, r] along the line. */
  trees?: [number, number, number][];
  /** Dry ground inside the hole's first water hazard (an oval, angle 0): an island green. */
  island?: { x: number; z: number; rx: number; rz: number };
  /** A clump of four on the inside of the corner towards this control point of the line. */
  clumpTo?: number;
}

/**
 * A hazard that overlaps the green's apron (sand) or 6 yd of its surroundings (water) is pushed
 * straight away from the green's middle until it just clears: greenside bunkers hug the apron.
 */
function hugGreen(green: Shape, kind: 'sand' | 'water', at: Shape): Shape {
  const keep = grown(green, kind === 'sand' ? APRON + 0.3 : 6.3);
  const clear = (sh: Shape) => shapeOutline(sh, 48).every((q) => !inShape(keep, q.x, q.z));
  let dx = at.x - green.x;
  let dz = at.z - green.z;
  const len = Math.hypot(dx, dz) || 1;
  dx /= len;
  dz /= len;
  let sh = at;
  for (let i = 0; i < 100 && !clear(sh); i++)
    sh = { ...sh, x: sh.x + dx * 0.25, z: sh.z + dz * 0.25 };
  return sh;
}

const layout = (spec: LayoutSpec): Hole => {
  const end = spec.line[spec.line.length - 1];
  const base: Hole = {
    par: spec.par,
    length: end.z,
    shape: spec.shape,
    line: spec.line,
    fairway: spec.fairway,
    fairway2: spec.fairway2 ?? null,
    green: { x: end.x, z: end.z, ...spec.green, angle: rad(spec.green.angleDeg) },
    pin: spec.pin,
    tee: { w: 8, d: 12, back: 8, height: 0.3 },
    hazards: [],
    trees: [],
  };
  // The last fairway part runs on into the green's apron (the green layers hide it).
  const greenS = lineFrame(base, end.x, end.z).s;
  const run = (fw: Fairway): Fairway => ({ ...fw, end: greenS });
  const firstWater = spec.hazards.findIndex((hz) => hz[0] === 'water');
  const trees = (spec.trees ?? []).map(([s, off, r]) => ({ ...linePoint(base, s, off), r }));
  if (spec.clumpTo !== undefined) {
    const to = spec.line[spec.clumpTo];
    const aim = Math.atan2(to.x, to.z);
    CLUMP_DEGREES.forEach((d, i) => {
      const a = aim + rad(d);
      const r = CLUMP_YARDS + (i % 2 === 0 ? -2 : 2);
      trees.push({ x: Math.sin(a) * r, z: Math.cos(a) * r, r: 4.5 });
    });
  }
  return {
    ...base,
    fairway: spec.fairway2 ? base.fairway : run(spec.fairway),
    fairway2: spec.fairway2 ? run(spec.fairway2) : null,
    hazards: spec.hazards.map(([kind, at, rx, rz, angleDeg, wobble = BLOB], i): Hazard => {
      const p = placeAt(base, at);
      const shape: Shape = { x: p.x, z: p.z, rx, rz, angle: rad(angleDeg), wobble };
      if (spec.island && kind === 'water' && i === firstWater) {
        const { x, z, rx: irx, rz: irz } = spec.island;
        return { kind, at: shape, island: { x, z, rx: irx, rz: irz, angle: 0, wobble: OVAL } };
      }
      return { kind, at: hugGreen(base.green, kind, shape) };
    }),
    trees,
  };
};

const WIDE = (start: number, end: number): Fairway => ({
  start,
  end,
  half: [
    [start, 19],
    [230, 16],
    [end, 17],
  ],
});

export const HOLES: readonly Hole[] = [
  layout({
    par: 4,
    shape: 'Straight',
    line: [
      { x: 0, z: 0 },
      { x: 0, z: 358 },
    ],
    fairway: WIDE(45, 342),
    green: { rx: 12, rz: 16, angleDeg: 0, wobble: OVAL },
    pin: { x: 3, z: 362 },
    hazards: [
      ['sand', { s: 228, off: -27 }, 9, 5, 15, BLOB],
      ['sand', { x: 17, z: 340 }, 7, 4, -35, BLOB2],
      ['sand', { x: -20, z: 362 }, 4, 9, 0, BLOB],
    ],
  }),
  layout({
    par: 3,
    shape: 'Over the bunker',
    line: [
      { x: 0, z: 0 },
      { x: 5, z: 152 },
    ],
    fairway: { start: 105, end: 140, half: [[105, 12]] },
    green: { rx: 11, rz: 14, angleDeg: 10, wobble: PEAR },
    pin: { x: 3, z: 156 },
    hazards: [
      ['sand', { x: 4, z: 133 }, 11, 4, 5, BLOB],
      ['sand', { x: -8, z: 172 }, 6, 4, 0, BLOB2],
    ],
  }),
  layout({
    par: 4,
    shape: 'Dogleg left',
    line: [
      { x: 0, z: 0 },
      { x: -8, z: 240 },
      { x: 55, z: 382 },
    ],
    fairway: WIDE(55, 368),
    green: { rx: 12, rz: 17, angleDeg: -25, wobble: KIDNEY },
    pin: { x: 53, z: 386 },
    hazards: [
      ['sand', { s: 250, off: -25 }, 10, 6, 0, BLOB],
      ['sand', { x: 40, z: 368 }, 4, 8, -25, BLOB2],
      ['sand', { x: 69, z: 397 }, 5, 4, 0, BLOB],
    ],
    clumpTo: 2,
  }),
  layout({
    par: 5,
    shape: 'Over the creek',
    line: [
      { x: 0, z: 0 },
      { x: 2, z: 262 },
      { x: -28, z: 500 },
    ],
    fairway: {
      start: 40,
      end: 288,
      half: [
        [40, 19],
        [230, 16],
        [288, 17],
      ],
    },
    fairway2: {
      start: 322,
      end: 486,
      half: [
        [322, 18],
        [486, 17],
      ],
    },
    green: { rx: 13, rz: 18, angleDeg: 8, wobble: OVAL },
    pin: { x: -25, z: 505 },
    hazards: [
      ['water', { s: 305, off: 0 }, 48, 7, -6, BLOB2],
      ['sand', { s: 235, off: 26 }, 9, 5, 10, BLOB],
      ['sand', { x: -10, z: 497 }, 4, 9, 0, BLOB2],
      ['sand', { x: -46, z: 503 }, 4, 8, 0, BLOB],
    ],
  }),
  layout({
    par: 4,
    shape: 'Lake on the right',
    line: [
      { x: 0, z: 0 },
      { x: 4, z: 365 },
    ],
    fairway: WIDE(50, 350),
    green: { rx: 13, rz: 15, angleDeg: 15, wobble: KIDNEY },
    pin: { x: 7, z: 369 },
    hazards: [
      ['water', { x: -37, z: 235 }, 15, 75, 0, BLOB],
      ['sand', { x: 22, z: 360 }, 4, 9, 0, BLOB2],
      ['sand', { x: 2, z: 384 }, 8, 3, 0, BLOB],
    ],
  }),
  layout({
    par: 3,
    shape: 'Over the water',
    line: [
      { x: 0, z: 0 },
      { x: 0, z: 172 },
    ],
    fairway: { start: 150, end: 157, half: [[150, 10]] },
    green: { rx: 12, rz: 14, angleDeg: 0, wobble: OVAL },
    pin: { x: -3, z: 174 },
    hazards: [
      ['water', { x: 0, z: 122 }, 26, 20, 0, BLOB],
      ['sand', { x: 14, z: 189 }, 6, 4, 0, BLOB2],
    ],
    trees: [
      [60, 30, 4],
      [100, -32, 4.5],
    ],
  }),
  layout({
    par: 4,
    shape: 'Dogleg right',
    line: [
      { x: 0, z: 0 },
      { x: 12, z: 245 },
      { x: -48, z: 392 },
    ],
    fairway: WIDE(55, 378),
    green: { rx: 12, rz: 16, angleDeg: 20, wobble: PEAR },
    pin: { x: -46, z: 397 },
    hazards: [
      ['sand', { s: 255, off: 25 }, 10, 6, 0, BLOB],
      ['sand', { x: -63, z: 380 }, 7, 4, 30, BLOB2],
      ['sand', { x: -33, z: 398 }, 4, 8, 0, BLOB],
    ],
    clumpTo: 2,
  }),
  layout({
    par: 5,
    shape: 'Double dogleg',
    line: [
      { x: 0, z: 0 },
      { x: -23, z: 235 },
      { x: 32, z: 400 },
      { x: 8, z: 508 },
    ],
    fairway: WIDE(45, 494),
    green: { rx: 13, rz: 17, angleDeg: -10, wobble: OVAL },
    pin: { x: 10, z: 509 },
    hazards: [
      ['sand', { s: 245, off: -26 }, 10, 6, 0, BLOB],
      ['sand', { s: 395, off: -14 }, 7, 4, 0, BLOB2],
      ['sand', { s: 395, off: 14 }, 7, 4, 0, BLOB],
      ['sand', { x: -8, z: 511 }, 4, 8, 0, BLOB2],
      ['water', { x: 26, z: 488 }, 11, 8, 0, BLOB2],
    ],
    clumpTo: 2,
  }),
  layout({
    par: 4,
    shape: 'Bunkers both sides',
    line: [
      { x: 0, z: 0 },
      { x: -8, z: 222 },
      { x: 0, z: 402 },
    ],
    fairway: {
      start: 50,
      end: 388,
      half: [
        [50, 19],
        [235, 15],
        [388, 17],
      ],
    },
    green: { rx: 13, rz: 17, angleDeg: 0, wobble: KIDNEY },
    pin: { x: -4, z: 405 },
    hazards: [
      ['sand', { s: 235, off: 23 }, 9, 5, 0, BLOB],
      ['sand', { s: 235, off: -23 }, 9, 5, 0, BLOB2],
      ['sand', { x: 16, z: 385 }, 6, 4, 0, BLOB2],
      ['sand', { x: -16, z: 386 }, 6, 4, 0, BLOB],
      ['sand', { x: 0, z: 424 }, 6, 4, 0, BLOB2],
    ],
    trees: [
      [90, -28, 4],
      [170, 30, 4.5],
      [290, -30, 4],
    ],
  }),
  layout({
    par: 4,
    shape: 'Lake on the left',
    line: [
      { x: 0, z: 0 },
      { x: 3, z: 372 },
    ],
    fairway: WIDE(50, 356),
    green: { rx: 13, rz: 15, angleDeg: -10, wobble: KIDNEY },
    pin: { x: 1, z: 376 },
    hazards: [
      ['water', { x: 41, z: 230 }, 15, 75, 0, BLOB],
      ['sand', { x: -22, z: 362 }, 4, 9, 0, BLOB],
      ['sand', { x: 2, z: 390 }, 8, 3, 0, BLOB2],
      ['sand', { s: 225, off: -26 }, 9, 5, 15, BLOB],
    ],
  }),
  layout({
    par: 5,
    shape: 'Lakeside',
    line: [
      { x: 0, z: 0 },
      { x: -4, z: 250 },
      { x: -36, z: 515 },
    ],
    fairway: WIDE(45, 500),
    green: { rx: 13, rz: 18, angleDeg: 6, wobble: OVAL },
    pin: { x: -35, z: 519 },
    hazards: [
      ['water', { s: 345, off: -40 }, 12, 120, 7, BLOB],
      ['sand', { s: 240, off: 26 }, 10, 5, 0, BLOB2],
      ['sand', { x: -18, z: 508 }, 4, 9, 0, BLOB],
      ['sand', { x: -36, z: 540 }, 7, 3, 0, BLOB2],
    ],
  }),
  layout({
    par: 3,
    shape: 'Island green',
    line: [
      { x: 0, z: 0 },
      { x: 0, z: 142 },
    ],
    fairway: { start: 96, end: 140, half: [[96, 10]] },
    green: { rx: 12, rz: 13, angleDeg: 0, wobble: OVAL },
    pin: { x: 2, z: 144 },
    hazards: [
      ['water', { x: 0, z: 146 }, 44, 40, 0, OVAL],
      ['sand', { x: -14, z: 156 }, 5, 3, 0, BLOB2],
    ],
    island: { x: -2, z: 146, rx: 26, rz: 26 },
  }),
  layout({
    par: 4,
    shape: 'Short dogleg right',
    line: [
      { x: 0, z: 0 },
      { x: 14, z: 214 },
      { x: -52, z: 300 },
    ],
    fairway: WIDE(50, 290),
    green: { rx: 12, rz: 15, angleDeg: 25, wobble: PEAR },
    pin: { x: -50, z: 304 },
    hazards: [
      ['water', { x: -14, z: 322 }, 10, 7, 20, BLOB2],
      ['sand', { s: 210, off: 24 }, 9, 5, 0, BLOB],
      ['sand', { x: -66, z: 292 }, 4, 8, 0, BLOB2],
    ],
    clumpTo: 2,
  }),
  layout({
    par: 4,
    shape: 'Dogleg left by the pond',
    line: [
      { x: 0, z: 0 },
      { x: -12, z: 240 },
      { x: 50, z: 385 },
    ],
    fairway: WIDE(50, 370),
    green: { rx: 12, rz: 16, angleDeg: -20, wobble: KIDNEY },
    pin: { x: 48, z: 389 },
    hazards: [
      ['water', { s: 262, off: -34 }, 16, 12, 0, BLOB],
      ['sand', { x: 35, z: 371 }, 4, 8, -20, BLOB2],
      ['sand', { x: 63, z: 400 }, 6, 4, 0, BLOB],
    ],
    clumpTo: 2,
  }),
  layout({
    par: 3,
    shape: 'Long par three',
    line: [
      { x: 0, z: 0 },
      { x: -4, z: 182 },
    ],
    fairway: { start: 140, end: 170, half: [[140, 12]] },
    green: { rx: 13, rz: 16, angleDeg: 0, wobble: PEAR },
    pin: { x: -6, z: 186 },
    hazards: [
      ['sand', { x: 10, z: 168 }, 6, 4, -30, BLOB],
      ['sand', { x: -20, z: 170 }, 6, 4, 30, BLOB2],
      ['sand', { x: -4, z: 206 }, 7, 3, 0, BLOB],
    ],
    trees: [
      [70, 30, 4],
      [120, -32, 4.5],
    ],
  }),
  layout({
    par: 4,
    shape: 'Water in front',
    line: [
      { x: 0, z: 0 },
      { x: 5, z: 362 },
    ],
    fairway: WIDE(50, 346),
    green: { rx: 13, rz: 16, angleDeg: 5, wobble: BLOB },
    pin: { x: 7, z: 366 },
    hazards: [
      ['water', { s: 300, off: 0 }, 40, 9, -4, BLOB2],
      ['sand', { x: 24, z: 352 }, 4, 8, 0, BLOB],
      ['sand', { x: -12, z: 382 }, 7, 3, 0, BLOB2],
    ],
  }),
  layout({
    par: 5,
    shape: 'Twin creeks',
    line: [
      { x: 0, z: 0 },
      { x: -2, z: 265 },
      { x: 24, z: 512 },
    ],
    fairway: {
      start: 40,
      end: 280,
      half: [
        [40, 19],
        [230, 16],
        [280, 17],
      ],
    },
    fairway2: {
      start: 322,
      end: 486,
      half: [
        [322, 18],
        [486, 17],
      ],
    },
    green: { rx: 13, rz: 18, angleDeg: -8, wobble: OVAL },
    pin: { x: 22, z: 516 },
    hazards: [
      ['water', { s: 300, off: 0 }, 48, 7, 5, BLOB2],
      ['water', { s: 462, off: 0 }, 48, 6, -5, BLOB2],
      ['sand', { s: 240, off: -26 }, 9, 5, 0, BLOB],
      ['sand', { x: 40, z: 505 }, 4, 9, 0, BLOB2],
    ],
  }),
  layout({
    par: 4,
    shape: 'Home by the lake',
    line: [
      { x: 0, z: 0 },
      { x: -17, z: 250 },
      { x: 46, z: 402 },
    ],
    fairway: WIDE(50, 388),
    green: { rx: 13, rz: 17, angleDeg: -15, wobble: KIDNEY },
    pin: { x: 44, z: 406 },
    hazards: [
      ['water', { x: 30, z: 266 }, 15, 38, -20, BLOB],
      ['sand', { s: 255, off: -26 }, 10, 6, 0, BLOB2],
      ['sand', { x: 30, z: 390 }, 4, 8, 0, BLOB],
      ['sand', { x: 60, z: 418 }, 6, 4, 0, BLOB2],
    ],
  }),
];

/** In the hazard's shape, and not on the dry island inside it. */
export const inHazard = (hz: Hazard, x: number, z: number): boolean =>
  inShape(hz.at, x, z) && !(hz.island && inShape(hz.island, x, z));

/** What a ball lying at (x, z) is on. Water wins over sand, sand over the green. */
export function surfaceAt(h: Hole, x: number, z: number): Surface {
  if (h.hazards.some((hz) => hz.kind === 'water' && inHazard(hz, x, z))) return 'water';
  if (h.hazards.some((hz) => hz.kind === 'sand' && inShape(hz.at, x, z))) return 'sand';
  if (inShape(h.green, x, z)) return 'green';
  if (inTeeBox(h, x, z)) return 'fairway';
  return inFairway(h, x, z) ? 'fairway' : 'rough';
}
