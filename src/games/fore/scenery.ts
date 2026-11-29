/**
 * Where the trees, bushes, rocks and flowers around a hole go, and where its cart path runs. Pure:
 * no DOM, no three.js. Seeded by the hole's length and pin, so a hole always looks the same.
 * Gameplay trees (`Hole.trees`) are not here; `hole.ts` draws those from `Hole.trees`.
 */
import { seededRandom, type Random } from '../../shared/random';
import {
  grown,
  HOLES,
  inShape,
  lineFrame,
  linePoint,
  offLine,
  pathLength,
  type Hole,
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
/** The cart path runs this far off the centre line and is this wide. */
export const PATH_OFF = 26;
export const PATH_WIDTH = 1.4;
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

/** Holes 1 and 9 have one: beside the first tee, and behind the ninth green. */
export function clubhouseSite(h: Hole): ClubhouseSite | null {
  const i = HOLES.indexOf(h);
  if (i === 0) return { x: -85, z: -25, yaw: 0 };
  if (i === HOLES.length - 1) return { x: h.green.x, z: h.green.z + 90, yaw: Math.PI / 2 };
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

/** The path's centre points in runs, with the runs broken where it would cross a hazard or tree. */
export function cartPath(h: Hole, side: -1 | 1): { x: number; z: number }[][] {
  const runs: { x: number; z: number }[][] = [];
  let run: { x: number; z: number }[] = [];
  const flush = () => {
    if (run.length > 1) runs.push(run);
    run = [];
  };
  for (let s = 0; s <= pathLength(h); s += 5) {
    const p = linePoint(h, s, side * PATH_OFF);
    const blocked =
      h.hazards.some((hz) => inShape(grown(hz.at, 1.5), p.x, p.z)) ||
      h.trees.some((tr) => Math.hypot(p.x - tr.x, p.z - tr.z) < tr.r + 2.5);
    if (blocked) flush();
    else run.push(p);
  }
  flush();
  return runs;
}

export function placeScenery(h: Hole): Scenery {
  const rand = seededRandom(Math.round(h.length * 31 + h.pin.x * 977 + 12345));
  const groveSide: -1 | 1 = rand() < 0.5 ? -1 : 1;
  const trees = sceneryTrees(rand, h, groveSide);
  const woods = sceneryWoods(h);

  const onPath = (x: number, z: number) => {
    const f = lineFrame(h, x, z);
    return (
      f.s >= -3 &&
      f.s <= pathLength(h) + 3 &&
      Math.abs(f.off - groveSide * PATH_OFF) < PATH_WIDTH / 2 + 2
    );
  };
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
