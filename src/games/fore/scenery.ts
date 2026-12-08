/**
 * Where the trees, bushes, rocks and flowers around a hole go, and where its cart path runs. Pure:
 * no DOM, no three.js. Seeded by the hole's length and pin, so a hole always looks the same.
 * Gameplay trees (`Hole.trees`) are not here; `hole.ts` draws those from `Hole.trees`.
 */
import { seededRandom, type Random } from '../../shared/random';
import {
  APRON,
  grown,
  HOLES,
  inFairway,
  inShape,
  lineFrame,
  linePoint,
  noise1,
  offLine,
  pathLength,
  shapeOutline,
  type Hazard,
  type Hole,
  type Shape,
  type XZ,
} from './course';

export type Species = 'pine' | 'oak' | 'birch';

export interface SceneryTree {
  x: number;
  z: number;
  species: Species;
  /** The random size factor, 0.85 to 1.15. */
  scale: number;
  yaw: number;
  /** Final height and crown radius in yards (the factor included). */
  height: number;
  r: number;
}
export interface Bush {
  x: number;
  z: number;
  r: number;
}
export interface Rock extends Bush {
  yaw: number;
}
export interface Flower {
  x: number;
  z: number;
  color: number;
}
export interface Scenery {
  trees: SceneryTree[];
  /** The woods line: a dense band of far trees 100 to 170 yd off the line and behind the green. */
  woods: SceneryTree[];
  bushes: Bush[];
  rocks: Rock[];
  flowers: Flower[];
  /** The side (-1 left, 1 right) with the thick grove and the cart path. */
  groveSide: -1 | 1;
}

/** No scenery tree stands nearer than this to the centre line (a ball can land 60 off it). */
export const LINE_CLEAR = 62;
/** Bushes and rocks stay at least this far off the centre line. */
export const LOW_MIN_OFF = 22;
/** The rough ends here for low things. */
const LOW_MAX_OFF = 58;
export const MAX_TREES = 250;
/** The woods line stands this far off the centre line, yards. */
export const WOODS_FROM = 100;
export const WOODS_TO = 170;
/** Nothing grows or lies within this many yards of a clubhouse's centre. */
export const CLUBHOUSE_CLEAR = 30;

/** Where a hole's clubhouse stands (`yaw` turns its porch to face +x at 0), or null. */
export interface ClubhouseSite {
  x: number;
  z: number;
  yaw: number;
}

/**
 * Holes 1 and 10 have one beside the first tee, and holes 9 and 18 behind the green (the clubhouse
 * is by the first tee and the last green of each nine).
 */
export function clubhouseSite(h: Hole): ClubhouseSite | null {
  const i = HOLES.indexOf(h);
  if (i >= 0 && i % 9 === 0) return { x: -85, z: -25, yaw: 0 };
  if (i >= 0 && i % 9 === 8) return { x: h.green.x, z: h.green.z + 90, yaw: Math.PI / 2 };
  return null;
}

const FLOWER_COLOURS = [0xffd84a, 0xffffff, 0xff8fb0];

const range = (rand: Random, a: number, b: number) => a + (b - a) * rand();

export function sceneryTrees(rand: Random, h: Hole, groveSide: -1 | 1): SceneryTree[] {
  const trees: SceneryTree[] = [];
  const end = pathLength(h);
  const add = (x: number, z: number) => {
    const u = rand();
    const species: Species = u < 0.45 ? 'pine' : u < 0.8 ? 'oak' : 'birch';
    const scale = range(rand, 0.85, 1.15);
    trees.push({
      x,
      z,
      species,
      scale,
      yaw: rand() * Math.PI * 2,
      height: range(rand, 10.6, 13.9) * scale,
      r: range(rand, 3.53, 5.2) * scale,
    });
  };
  // Tree lines on both sides, three rows deep, with clearings where the hills show through.
  for (const side of [-1, 1]) {
    const clearings: [number, number][] = [];
    for (let s = range(rand, 120, 200) - 40; s < end + 60; s += range(rand, 120, 200)) {
      clearings.push([s, s + range(rand, 25, 45)]);
    }
    for (let row = 0; row < 2; row++) {
      const base = 64 + row * 24;
      let s = -40 + rand() * 4;
      while (s < end + 60) {
        const clearing = clearings.find(([a, b]) => s >= a && s <= b);
        if (clearing) {
          s = clearing[1] + 1;
          continue;
        }
        const off = Math.min(base + range(rand, -2, 8), 128);
        const p = linePoint(h, s, side * off);
        add(p.x, p.z);
        s += range(rand, 9, 15);
      }
    }
  }
  // Behind the tee, and a grove behind the green that is thickest on one side.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const off = range(rand, LINE_CLEAR, 100);
      const p = linePoint(h, range(rand, -60, -22), side * off);
      add(p.x, p.z);
    }
    const count = side === groveSide ? 34 : 12;
    for (let i = 0; i < count; i++) {
      const off = range(rand, LINE_CLEAR, 90);
      const p = linePoint(h, end + range(rand, 26, 90), side * off);
      add(p.x, p.z);
    }
  }
  if (trees.length <= MAX_TREES) return trees;
  const keep = (MAX_TREES - 10) / trees.length;
  return trees.filter(() => rand() < keep).slice(0, MAX_TREES);
}

/**
 * The woods line: two staggered rows of trees 7 to 10 yd apart along both sides, 100 to 170 yd off
 * the line, and two more rows beyond the green. Its own seed, so it leaves the other placements be.
 */
export function sceneryWoods(h: Hole): SceneryTree[] {
  const rand = seededRandom(Math.round(h.length * 53 + h.pin.x * 211 + 99));
  const woods: SceneryTree[] = [];
  const end = pathLength(h);
  const add = (x: number, z: number) => {
    const u = rand();
    const scale = range(rand, 0.9, 1.2);
    woods.push({
      x,
      z,
      species: u < 0.4 ? 'pine' : u < 0.85 ? 'oak' : 'birch',
      scale,
      yaw: rand() * Math.PI * 2,
      height: range(rand, 11, 14.5) * scale,
      r: range(rand, 3.8, 5) * scale,
    });
  };
  for (const side of [-1, 1]) {
    for (let row = 0; row < 2; row++) {
      const base = WOODS_FROM + row * 30 + range(rand, 0, 12);
      for (let s = -40 + row * 4; s < end + 60; s += range(rand, 7, 10)) {
        const off = Math.min(base + range(rand, -6, 10), WOODS_TO);
        const p = linePoint(h, s, side * off);
        add(p.x, p.z);
      }
    }
  }
  for (let row = 0; row < 2; row++) {
    const base = end + WOODS_FROM + row * 30;
    for (let x = -WOODS_TO; x <= WOODS_TO; x += range(rand, 7, 10)) {
      const p = linePoint(h, base + range(rand, -6, 10), x);
      add(p.x, p.z);
    }
  }
  return woods;
}

export interface PathRun {
  /** Centre points, about PATH_STEP_YD apart; consecutive runs share their joining point. */
  points: XZ[];
  /** True for a footbridge span over water. */
  bridge: boolean;
}
/** Concrete width (a real 8 ft path) and the worn grass each side of it, yards. */
export const PATH_WIDTH = 2.4;
export const PATH_EDGE = 0.35;
/** Sample spacing along the route. */
export const PATH_STEP_YD = 2;
/** The base route is never nearer the line than this, and wanders round PATH_CRUISE by PATH_WANDER. */
export const PATH_MIN_OFF = 22;
export const PATH_CRUISE = 31;
export const PATH_WANDER = 9;
/** Yards per noise lattice step: long, easy curves. */
export const PATH_WAVE = 110;
/** A pushed path is never further out than this (trees start at LINE_CLEAR). */
export const PATH_MAX_OFF = 58;
/** Yards kept from sand, water and the green's apron edge, off a gameplay tree's r, off a fairway. */
export const PATH_CLEAR = 2.5;
export const PATH_TREE_CLEAR = 2.5;
export const PATH_FAIRWAY_CLEAR = 3;
/** Yards out per yard along when easing into a swing-out. */
export const PATH_RAMP = 0.3;
/** Yards a bridge reaches onto dry land at each end. */
export const BRIDGE_OVERHANG = 2;

/** The path's side for a hole: the same value `placeScenery` gets (first draw of its seed). */
export function groveSideOf(h: Hole): -1 | 1 {
  return groveDraw(h) < 0.5 ? -1 : 1;
}

const groveSeed = (h: Hole) => Math.round(h.length * 31 + h.pin.x * 977 + 12345);
const groveDraw = (h: Hole) => seededRandom(groveSeed(h))();

const smooth = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

interface Sample {
  c: XZ;
  u: XZ;
  /** Base offset magnitude (side samples only). */
  off: number;
  tail: boolean;
}

/**
 * How far a swing-out falls away `dist` yards from where it is needed: a round shoulder (so the
 * path has no corner at the top) turning into the PATH_RAMP slope.
 */
const RAMP_ROUND = 50;
function rampDrop(dist: number): number {
  const knee = RAMP_ROUND * PATH_RAMP;
  return dist <= knee
    ? (dist * dist) / (2 * RAMP_ROUND)
    : (knee * knee) / (2 * RAMP_ROUND) + PATH_RAMP * (dist - knee);
}

/** The path for a hole on a side: pure, deterministic. */
export function cartPath(h: Hole, side: -1 | 1): PathRun[] {
  const half = PATH_WIDTH / 2;
  const waters = h.hazards.filter((hz) => hz.kind === 'water');
  const seed = Math.round(h.length * 7 + h.pin.x * 101) + 77;
  // An island green stands in its pond: the path goes round the whole pond, not the green.
  const pond = h.hazards.find((hz) => hz.island)?.at;
  const ground: Shape = pond ?? h.green;
  const SG = lineFrame(h, ground.x, ground.z).s;
  const gMax = Math.max(ground.rx, ground.rz);
  const TEE_OFF = h.tee.w / 2 + 4.5;
  const GREEN_OFF = pond ? gMax + PATH_CLEAR + half + 1 : gMax + PATH_CLEAR + APRON + 3;
  const S0 = 2;

  // 1. The side section.
  const samples: Sample[] = [];
  // The point `off` yards to the path's side at arc length s, and the unit direction outwards.
  // The normal comes from the line's chord over 8 yd, not from `linePoint`'s own (a far-out
  // offset curve of that one is jagged: its heading steps at every 2 yd sample, times the offset).
  const frame = (s: number, off: number): { c: XZ; u: XZ } => {
    const foot = linePoint(h, s, 0);
    const a = linePoint(h, s - 4, 0);
    const b = linePoint(h, s + 4, 0);
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const u = { x: (side * (b.z - a.z)) / len, z: (-side * (b.x - a.x)) / len };
    return { c: { x: foot.x + u.x * off, z: foot.z + u.z * off }, u };
  };
  // The last side sample is exactly at SG, where the tail begins.
  const sideSteps = Math.max(1, Math.ceil((SG - S0) / PATH_STEP_YD));
  for (let k = 0; k <= sideSteps; k++) {
    const s = S0 + ((SG - S0) * k) / sideSteps;
    const wander = PATH_CRUISE + PATH_WANDER * noise1(s / PATH_WAVE, seed);
    const toTee = smooth((s - S0) / 50);
    const toGreen = smooth((s - (SG - 60)) / 60);
    let off = wander;
    off = TEE_OFF + (off - TEE_OFF) * toTee;
    off = off + (GREEN_OFF - off) * toGreen;
    if (s - S0 >= 50) off = Math.max(PATH_MIN_OFF, Math.min(PATH_MAX_OFF, off));
    else off = Math.min(PATH_MAX_OFF, off);
    samples.push({ ...frame(s, off), off, tail: false });
  }
  // 2. The tail: a quarter ellipse round behind the green.
  const A = GREEN_OFF;
  const B = pond ? gMax + PATH_CLEAR + half + 4 : gMax + APRON + PATH_CLEAR + 6;
  const o = frame(SG, 0).c;
  const steps = Math.max(2, Math.ceil(((Math.PI / 2) * ((A + B) / 2)) / PATH_STEP_YD));
  for (let k = 1; k <= steps; k++) {
    const t = ((Math.PI / 2) * k) / steps;
    const c = frame(SG + B * Math.sin(t), A * Math.cos(t)).c;
    const len = Math.hypot(c.x - o.x, c.z - o.z) || 1;
    samples.push({ c, u: { x: (c.x - o.x) / len, z: (c.z - o.z) / len }, off: 0, tail: true });
  }

  // 3. What each sample needs, and 4. which are bridges.
  // Water that reaches past the path's furthest swing on its side (the creek on hole 4) cannot be
  // walked round. It is stretched out past the play area, the path keeps only a small gap from it
  // and every sample whose base point falls in it is a bridge sample.
  const creekGap = half + 1.2;
  const isCreek = (w: Hazard): boolean => {
    const reach = shapeOutline(w.at, 48).map((p) => side * lineFrame(h, p.x, p.z).off);
    return Math.max(...reach) + creekGap > PATH_MAX_OFF;
  };
  const creeks = h.hazards
    .filter((hz) => hz.kind === 'water' && isCreek(hz))
    .map((hz) => grown({ ...hz.at, rx: hz.at.rx + 80 }, creekGap));
  const blockers = h.hazards.map((hz) => grown(hz.at, PATH_CLEAR + half));
  const clearAt = (x: number, z: number): boolean => {
    for (const b of blockers) if (inShape(b, x, z)) return false;
    for (const b of creeks) if (inShape(b, x, z)) return false;
    if (inShape(grown(h.green, APRON + PATH_CLEAR), x, z)) return false;
    for (const tr of h.trees) {
      if (Math.hypot(x - tr.x, z - tr.z) <= tr.r + PATH_TREE_CLEAR + half) return false;
    }
    const near = PATH_FAIRWAY_CLEAR + half;
    if (inFairway(h, x, z)) return false;
    const f = lineFrame(h, x, z);
    const towards = f.off === 0 ? 0 : -Math.sign(f.off) * near;
    const q = linePoint(h, f.s, f.off + towards);
    return !inFairway(h, q.x, q.z);
  };
  const n = samples.length;
  const need = new Array<number>(n).fill(0);
  const bridge = new Array<boolean>(n).fill(false);
  samples.forEach((sm, i) => {
    if (!sm.tail && creeks.some((b) => inShape(b, sm.c.x, sm.c.z))) {
      bridge[i] = true;
      return;
    }
    const maxD = sm.tail ? 20 : Math.max(0, PATH_MAX_OFF - sm.off);
    let found = -1;
    for (let d = 0; d <= maxD + 1e-9; d += 0.5) {
      if (clearAt(sm.c.x + sm.u.x * d, sm.c.z + sm.u.z * d)) {
        found = d;
        break;
      }
    }
    // Nothing clear: (a pond right across the route is not expected) take the furthest swing.
    need[i] = found >= 0 ? found : maxD;
  });

  // 5. Ease in and out, then smooth without ever dropping below the need.
  // A ramp can lift a sample into a hazard further out (the end of a long pond), so any point
  // that ends up blocked raises its need to the next clear distance and the route is eased again.
  const maxOf = (i: number) => (samples[i].tail ? 20 : Math.max(0, PATH_MAX_OFF - samples[i].off));
  const at = (i: number, dist: number): XZ => ({
    x: samples[i].c.x + samples[i].u.x * dist,
    z: samples[i].c.z + samples[i].u.z * dist,
  });
  let d: number[] = [];
  for (let round = 0; round < 40; round++) {
    // The swing-outs start early and end late...
    const ramped = need.map((_, i) => {
      let m = need[i];
      for (let j = 0; j < n; j++)
        m = Math.max(m, need[j] - rampDrop(Math.abs(i - j) * PATH_STEP_YD));
      return m;
    });
    // ...then smoothed as the push `d`, never below what is needed.
    d = ramped.slice();
    for (let pass = 0; pass < 60; pass++) {
      const next = d.slice();
      for (let i = 1; i < n - 1; i++) {
        next[i] = Math.max(ramped[i], (d[i - 1] + 2 * d[i] + d[i + 1]) / 4);
      }
      d = next;
    }
    let raised = false;
    for (let i = 0; i < n; i++) {
      if (bridge[i]) continue;
      const p = at(i, d[i]);
      if (clearAt(p.x, p.z)) continue;
      let up = d[i];
      while (up < maxOf(i) && !clearAt(at(i, up).x, at(i, up).z)) up += 0.5;
      need[i] = Math.max(need[i], Math.min(up, maxOf(i)));
      raised = true;
    }
    if (!raised) break;
  }
  const pts = samples.map((_, i) => at(i, d[i]));

  // 6. Runs of bridge and not-bridge, bridges reaching onto dry land.
  const wet = (p: XZ) => waters.some((w) => inShape(grown(w.at, half + 1), p.x, p.z));
  const span: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    if (!bridge[i]) continue;
    let j = i;
    while (j + 1 < n && bridge[j + 1]) j++;
    let a = i;
    let b = j;
    const reach = Math.ceil(BRIDGE_OVERHANG / PATH_STEP_YD);
    // Out to the first dry point, then the overhang beyond it.
    while (a > 0 && wet(pts[a])) a--;
    while (b < n - 1 && wet(pts[b])) b++;
    a = Math.max(0, a - (reach - 1));
    b = Math.min(n - 1, b + (reach - 1));
    const last = span[span.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else span.push([a, b]);
    i = j;
  }
  const runs: PathRun[] = [];
  const add = (from: number, to: number, isBridge: boolean) => {
    if (to - from + 1 >= 2) runs.push({ points: pts.slice(from, to + 1), bridge: isBridge });
  };
  let from = 0;
  for (const [a, b] of span) {
    add(from, a, false);
    add(a, b, true);
    from = b;
  }
  add(from, n - 1, false);
  return runs;
}

const pathCache = new WeakMap<Hole, PathRun[]>();
/** `cartPath(h, groveSideOf(h))`, cached per hole. */
export function cartPathOf(h: Hole): PathRun[] {
  let runs = pathCache.get(h);
  if (!runs) {
    runs = cartPath(h, groveSideOf(h));
    pathCache.set(h, runs);
  }
  return runs;
}

interface Seg {
  ax: number;
  az: number;
  dx: number;
  dz: number;
  len2: number;
}
const segCache = new WeakMap<Hole, Seg[]>();

/** True if (x, z) is within PATH_WIDTH / 2 + PATH_EDGE + room of the path (bridges included). */
export function nearCartPath(h: Hole, x: number, z: number, room: number): boolean {
  let segs = segCache.get(h);
  if (!segs) {
    segs = [];
    for (const run of cartPathOf(h)) {
      for (let i = 1; i < run.points.length; i++) {
        const a = run.points[i - 1];
        const b = run.points[i];
        segs.push({
          ax: a.x,
          az: a.z,
          dx: b.x - a.x,
          dz: b.z - a.z,
          len2: (b.x - a.x) ** 2 + (b.z - a.z) ** 2,
        });
      }
    }
    segCache.set(h, segs);
  }
  const r = PATH_WIDTH / 2 + PATH_EDGE + room;
  const r2 = r * r;
  for (const sg of segs) {
    const px = x - sg.ax;
    const pz = z - sg.az;
    if (Math.abs(px) > r + Math.abs(sg.dx) || Math.abs(pz) > r + Math.abs(sg.dz)) continue;
    const t = sg.len2 > 0 ? Math.max(0, Math.min(1, (px * sg.dx + pz * sg.dz) / sg.len2)) : 0;
    const ex = px - sg.dx * t;
    const ez = pz - sg.dz * t;
    if (ex * ex + ez * ez <= r2) return true;
  }
  return false;
}

export function placeScenery(h: Hole): Scenery {
  const rand = seededRandom(groveSeed(h));
  const groveSide: -1 | 1 = rand() < 0.5 ? -1 : 1;
  const trees = sceneryTrees(rand, h, groveSide);
  const woods = sceneryWoods(h);

  const onPath = (x: number, z: number) => nearCartPath(h, x, z, 2);
  // A low thing is not on a hazard (with 2 yd room), a gameplay tree, the path or the green.
  const clear = (x: number, z: number, r: number) =>
    !h.hazards.some((hz) => inShape(grown(hz.at, 2 + r), x, z)) &&
    !h.trees.some((tr) => Math.hypot(x - tr.x, z - tr.z) < tr.r + r + 2) &&
    !onPath(x, z) &&
    !inShape(grown(h.green, 4), x, z);

  const bushes: Bush[] = [];
  const target = 90 + Math.floor(rand() * 60);
  for (let tries = 0; bushes.length < target && tries < 400; tries++) {
    const side = rand() < 0.5 ? -1 : 1;
    const centre = linePoint(h, range(rand, -10, pathLength(h) + 20), side * range(rand, 27, 52));
    const n = 3 + Math.floor(rand() * 3);
    for (let i = 0; i < n && bushes.length < 200; i++) {
      const x = centre.x + range(rand, -2.5, 2.5);
      const bz = centre.z + range(rand, -2.5, 2.5);
      const r = range(rand, 0.5, 1.2);
      const off = offLine(h, x, bz);
      if (off >= LOW_MIN_OFF + 0.5 && off <= LOW_MAX_OFF && clear(x, bz, r)) {
        bushes.push({ x, z: bz, r });
      }
    }
  }

  const rocks: Rock[] = [];
  const rockCount = 4 + Math.floor(rand() * 5);
  for (let tries = 0; rocks.length < rockCount && tries < 200; tries++) {
    const side = rand() < 0.5 ? -1 : 1;
    const { x, z } = linePoint(h, range(rand, 10, pathLength(h) + 10), side * range(rand, 24, 56));
    const r = range(rand, 0.3, 0.9);
    if (clear(x, z, r)) rocks.push({ x, z, r, yaw: rand() * Math.PI * 2 });
  }

  const flowers: Flower[] = [];
  const patches = 6 + Math.floor(rand() * 5);
  for (let tries = 0, made = 0; made < patches && tries < 200; tries++) {
    const side = rand() < 0.5 ? -1 : 1;
    // The first two patches sit around the tee box, the rest in the rough.
    const atTee = made < 2;
    const spot = atTee
      ? { z: range(rand, -4, 6), x: side * range(rand, 6.5, 11) }
      : linePoint(h, range(rand, 0, pathLength(h)), side * range(rand, 30, 55));
    const { x, z } = spot;
    if (!clear(x, z, 2)) continue;
    made++;
    const colour = FLOWER_COLOURS[Math.floor(rand() * FLOWER_COLOURS.length)];
    const n = 12 + Math.floor(rand() * 13);
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * 1.8;
      flowers.push({
        x: x + Math.cos(a) * d,
        z: z + Math.sin(a) * d,
        color: rand() < 0.8 ? colour : FLOWER_COLOURS[Math.floor(rand() * 3)],
      });
    }
  }

  const house = clubhouseSite(h);
  if (!house) return { trees, woods, bushes, rocks, flowers, groveSide };
  const free = (p: { x: number; z: number }) =>
    Math.hypot(p.x - house.x, p.z - house.z) >= CLUBHOUSE_CLEAR;
  return {
    trees: trees.filter(free),
    woods: woods.filter(free),
    bushes: bushes.filter(free),
    rocks: rocks.filter(free),
    flowers: flowers.filter(free),
    groveSide,
  };
}
