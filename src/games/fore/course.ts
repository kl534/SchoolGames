/** The nine holes and what is under a point of the course. Pure: no DOM, no three.js. */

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
  /** A second fairway part past a crossing hazard; null on every hole for now. */
  fairway2: Fairway | null;
  hazards: readonly Hazard[];
  /** Trees in the rough, 22 yd or more off the centre line; the ball can hit them in flight. */
  trees: readonly { x: number; z: number; r: number }[];
}

/** Yards cut back each side of an interior control point (at most 0.4 of the shorter segment). */
export const CORNER_ROUND = 50;
/** Spacing of the samples of the centre line, yards. */
export const PATH_STEP = 2;
/** The last yards at each end of a fairway narrow as a quarter ellipse. */
export const FAIRWAY_CAP = 10;
/** Beyond this offset from the line is the rough boundary wall (a ball is clamped to it). */
export const ROUGH_HALF = 60;
export const APRON = 5;
export const FRINGE = 2;
export const FIRST_CUT = 2;
/** How high the middle of a green stands, yards (looks only; 0 until the layouts come). */
export const GREEN_RISE = 0;
export const GREEN_DOME = 0;
/** Yards outside the green's edge over which the crown falls to 0. */
export const CROWN_SLOPE = 4;

const NO_WOBBLE: Wobble = [0, 0, 0, 0, 0, 0];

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

/** Fairway half width at arc length s: 0 outside [start, end] or with no fairway. */
export function fairwayHalf(h: Hole, s: number, fw: Fairway | null = h.fairway): number {
  if (!fw || s < fw.start || s > fw.end) return 0;
  const k = fw.half;
  let half = k[k.length - 1][1];
  if (s <= k[0][0]) half = k[0][1];
  else {
    for (let i = 1; i < k.length; i++) {
      if (s <= k[i][0]) {
        const t = (s - k[i - 1][0]) / (k[i][0] - k[i - 1][0]);
        half = k[i - 1][1] + (k[i][1] - k[i - 1][1]) * t;
        break;
      }
    }
  }
  const cap = Math.min(FAIRWAY_CAP, (fw.end - fw.start) / 2);
  if (s < fw.start + cap) {
    const u = (fw.start + cap - s) / cap;
    half *= Math.sqrt(Math.max(0, 1 - u * u));
  } else if (s > fw.end - cap) {
    const u = (s - (fw.end - cap)) / cap;
    half *= Math.sqrt(Math.max(0, 1 - u * u));
  }
  return half;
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

/** The arc lengths where a fairway's edge is sampled: every `step` yd plus the caps. */
export function fairwaySamples(fw: Fairway, step = 5): number[] {
  const out: number[] = [];
  const cap = Math.min(FAIRWAY_CAP, (fw.end - fw.start) / 2);
  for (let s = fw.start; s < fw.end; s += step) out.push(s);
  out.push(fw.end);
  for (let s = 1; s < cap; s++) out.push(fw.start + s, fw.end - s);
  return [...new Set(out)].sort((a, b) => a - b);
}

/** One polygon per fairway part: the left edge, then the right edge reversed. */
export function fairwayOutlines(h: Hole): XZ[][] {
  const outlines: XZ[][] = [];
  for (const fw of [h.fairway, h.fairway2]) {
    if (!fw) continue;
    const ss = fairwaySamples(fw);
    const left = ss.map((s) => linePoint(h, s, fairwayHalf(h, s, fw)));
    const right = ss.map((s) => linePoint(h, s, -fairwayHalf(h, s, fw))).reverse();
    outlines.push([...left, ...right]);
  }
  return outlines;
}

// ---------------------------------------------------------------------------------------------
// The nine holes (today's look: a sine bend, a round green on the line)
// ---------------------------------------------------------------------------------------------

/** A tree as [z down the hole, yards off the centre line, radius]. */
type TreeSpec = [number, number, number];

const bendAt = (bend: number, length: number, z: number) => bend * Math.sin((Math.PI * z) / length);

const sand = (x: number, z: number, rx: number, rz: number): Hazard => ({
  kind: 'sand',
  at: { x, z, rx, rz, angle: 0, wobble: NO_WOBBLE },
});
const water = (x: number, z: number, rx: number, rz: number): Hazard => ({
  kind: 'water',
  at: { x, z, rx, rz, angle: 0, wobble: NO_WOBBLE },
});

const hole = (
  par: 3 | 4 | 5,
  length: number,
  bend: number,
  hazards: Hazard[],
  trees: TreeSpec[] = [],
): Hole => {
  const line: XZ[] = [];
  for (let z = 0; z < length - 1e-9; z += 30) line.push({ x: bendAt(bend, length, z), z });
  line.push({ x: 0, z: length });
  return {
    par,
    length,
    shape: '',
    line,
    fairway: { start: 0, end: length, half: [[0, 18]] },
    green: { x: 0, z: length, rx: 16, rz: 16, angle: 0, wobble: NO_WOBBLE },
    pin: { x: 0, z: length },
    tee: { w: 8, d: 10, back: 5, height: 0 },
    fairway2: null,
    hazards,
    trees: trees.map(([z, off, r]) => ({ x: bendAt(bend, length, z) + off, z, r })),
  };
};

export const HOLES: readonly Hole[] = [
  hole(4, 340, 0, []),
  hole(3, 140, 0, [sand(-10, 128, 9, 7)]),
  hole(
    4,
    360,
    14,
    [sand(20, 230, 10, 14)],
    [
      [150, -28, 4],
      [215, -34, 4.5],
      [290, 30, 4],
    ],
  ),
  hole(5, 470, -12, [water(12, 340, 16, 12)]),
  hole(4, 330, 0, [water(-14, 200, 10, 30)]),
  hole(
    3,
    165,
    0,
    [water(0, 140, 22, 10)],
    [
      [60, -30, 4],
      [100, 32, 4.5],
      [122, -27, 4],
    ],
  ),
  hole(
    4,
    380,
    -16,
    [sand(-24, 250, 8, 16), sand(8, 352, 9, 8)],
    [
      [120, 30, 4.5],
      [200, -32, 4],
      [310, 28, 4],
    ],
  ),
  hole(5, 490, 10, [sand(14, 250, 10, 14), water(-6, 400, 14, 10)]),
  hole(
    4,
    350,
    0,
    [sand(0, 320, 12, 8)],
    [
      [90, -28, 4],
      [170, 30, 4.5],
      [250, -30, 4],
    ],
  ),
];

/** What a ball lying at (x, z) is on. Water wins over sand, sand over the green. */
export function surfaceAt(h: Hole, x: number, z: number): Surface {
  if (h.hazards.some((hz) => hz.kind === 'water' && inShape(hz.at, x, z))) return 'water';
  if (h.hazards.some((hz) => hz.kind === 'sand' && inShape(hz.at, x, z))) return 'sand';
  if (inShape(h.green, x, z)) return 'green';
  if (inTeeBox(h, x, z)) return 'fairway';
  const f = lineFrame(h, x, z);
  for (const fw of [h.fairway, h.fairway2]) {
    if (fw && Math.abs(f.off) <= fairwayHalf(h, f.s, fw) && f.s > fw.start && f.s < fw.end) {
      return 'fairway';
    }
  }
  return 'rough';
}
