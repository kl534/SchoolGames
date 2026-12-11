/** World 10, Moon Base: forts 91 to 100 (the tenth, the Goblin Emperor's Moon Fortress, is the last fort). */
import { column } from './fort-column';
import type { BlockKind, BlockSpec, Fort, GoblinSpec, ZoneSpec } from './forts';
import { bridge, CandyParts, pane } from './forts-candy';

/**
 * Moon Base planks are thin (0.2 m) and its posts slim (0.4 m): a goblin that falls and lands on a
 * fallen plank is then low enough to be out (under 0.25 m), so no goblin is left lying on rubble
 * where the sloppy player cannot reach him.
 */
const SLAB = 0.2;
const POST_W = 0.4;
const round = (n: number) => Math.round(n * 1000) / 1000;

/** A lone perch: a slim post and a thin plank on top, with room for one goblin (and a shield). */
export const perch = (
  x: number,
  h: number,
  w = 1.6,
  post: BlockKind = 'stone',
  plank: BlockKind = 'wood',
): BlockSpec[] => [...column(x, POST_W, [[post, h]]), ...column(x, w, [[plank, SLAB]], h)];

/** Two posts and a thin plank across their tops (the posts sit inside the plank's ends). */
export const frame = (
  x: number,
  w: number,
  base: number,
  h: number,
  post: BlockKind = 'stone',
  plank: BlockKind = 'wood',
): BlockSpec[] => {
  const dx = w / 2 - POST_W / 2;
  return [
    ...column(x - dx, POST_W, [[post, h]], base),
    ...column(x + dx, POST_W, [[post, h]], base),
    ...column(x, w, [[plank, SLAB]], round(base + h)),
  ];
};

/** Frames stacked in storeys of the given heights. */
export const tower = (
  x: number,
  w: number,
  storeys: number[],
  post: BlockKind = 'stone',
  plank: BlockKind = 'wood',
): BlockSpec[] => {
  const out: BlockSpec[] = [];
  let base = 0;
  for (const h of storeys) {
    out.push(...frame(x, w, base, h, post, plank));
    base = round(base + h + SLAB);
  }
  return out;
};

/** A frame with a third post in the middle, so one post knocked out does not bring it down. */
export const sturdyFrame = (
  x: number,
  w: number,
  base: number,
  h: number,
  post: BlockKind = 'stone',
  plank: BlockKind = 'wood',
): BlockSpec[] => [...frame(x, w, base, h, post, plank), ...column(x, POST_W, [[post, h]], base)];

/** The whole fort moved sideways by `dx` (a small nudge that was found with the audit). */
export const shifted = (fort: Fort, dx: number): Fort => {
  if (dx === 0) return fort;
  const mv = <T extends { x: number }>(o: T): T => ({ ...o, x: round(o.x + dx) });
  return {
    ...fort,
    blocks: fort.blocks.map(mv),
    goblins: fort.goblins.map(mv),
    ...(fort.hooks ? { hooks: fort.hooks.map(mv) } : {}),
    ...(fort.pads ? { pads: fort.pads.map(mv) } : {}),
    ...(fort.zones ? { zones: fort.zones.map(mv) } : {}),
  };
};

/** Storeys of three posts under a plank, so one post knocked out does not bring the storey down. */
export const keep = (
  x: number,
  w: number,
  storeys: number[],
  post: BlockKind = 'stone',
  plank: BlockKind = 'wood',
): BlockSpec[] => {
  const out: BlockSpec[] = [];
  let base = 0;
  for (const h of storeys) {
    out.push(...frame(x, w, base, h, post, plank), ...column(x, POST_W, [[post, h]], base));
    base = round(base + h + SLAB);
  }
  return out;
};

/** Parts, and low gravity zones: round patches of half gravity (fort-local centre and radius). */
class MoonParts extends CandyParts {
  zones: ZoneSpec[] = [];

  /** A low gravity zone centred on (x, y) with radius r. */
  zone(x: number, y: number, r: number): void {
    this.zones.push({ x, y, r });
  }

  override fort(name: string, goblins: GoblinSpec[]): Fort {
    const fort = super.fort(name, goblins);
    return this.zones.length ? { ...fort, zones: this.zones } : fort;
  }
}

const stone: BlockKind = 'stone';

/**
 * Each fort's nudge sideways (m), found with the audit: a fort's layout is chaotic, and a hand's
 * breadth either way decides whether the sloppy player ever gets stuck.
 */
const SHIFT = [-0.4, 0.2, -0.2, 0, 0.3, -0.4, 0, 0.2, 0, 0.2];

export const MOON_FORTS: Fort[] = (() => {
  // 91: a warm-up: a crater camp of wood and stone with four goblins.
  const camp = new MoonParts();
  camp.add(tower(-4.2, 2.0, [1.8, 1.8], 'wood', 'wood'));
  camp.add(frame(-0.6, 2.0, 0, 2.2, stone, 'wood'));
  camp.add(perch(3.0, 3.4, 1.8, stone, 'wood'));

  // 92: the first zone, over a small fort, so a hit makes blocks drift.
  const floaty = new MoonParts();
  floaty.add(perch(-4.2, 2.6, 1.6, stone, 'wood'));
  floaty.add(perch(-1.9, 3.8, 1.6, stone, 'wood'));
  floaty.add(perch(0.4, 2.8, 1.6, stone, 'wood'));
  floaty.add(perch(2.7, 4.4, 1.6, stone, 'wood'));
  floaty.add(perch(5.0, 3.2, 1.6, stone, 'wood'));
  floaty.zone(0.2, 3.4, 3.0);

  // 93: tall thin posts with balloons between them.
  const array = new MoonParts();
  array.add(keep(-4.6, 1.6, [2, 2], stone, 'wood'));
  array.add(keep(-1.4, 1.6, [2.2, 2.2, 2.2], stone, 'wood'));
  array.add(keep(2.2, 1.6, [2.2, 2.2, 2.2, 2.0], stone, 'wood'));
  array.add(perch(5.4, 3.6, 1.8, stone, 'wood'));

  // 94: domes of stone, with panes of glass in front and shields over the perches.
  const village = new MoonParts();
  village.add(pane(-5.0, 2.8));
  village.add(perch(-3.6, 2.6, 1.8, stone, 'wood'));
  village.add(perch(-0.8, 3.4, 1.8, stone, 'wood'));
  village.add(pane(0.6, 2.8));
  village.add(perch(2.0, 2.6, 1.8, stone, 'wood'));
  village.add(perch(4.9, 3.4, 1.8, stone, 'wood'));

  // 95: a rover garage: a platform sliding over a bay, TNT between the walls.
  const garage = new MoonParts();
  garage.add(keep(-4.8, 1.8, [2, 2], stone, 'wood'));
  garage.add(column(-2.9, 1, [['tnt', 1]]));
  garage.mover(-0.3, 4.4, 1.8, 'x', 1.0, 6);
  garage.add(perch(1.9, 3.0, 1.6, stone, 'wood'));
  garage.add(perch(4.5, 4.6, 1.6, stone, 'wood'));

  // 96: a rocket pad: a bounce pad with a low gravity zone over it, perches around.
  const pad = new MoonParts();
  pad.add(perch(-4.8, 3.4, 1.6, stone, 'wood'));
  pad.pad(-2.3);
  pad.zone(-1.8, 4.0, 3.0);
  pad.add(keep(0.6, 1.6, [2.2, 2.2], stone, 'wood'));
  pad.add(perch(3.0, 3.0, 1.6, stone, 'wood'));
  pad.add(perch(5.2, 4.4, 1.6, stone, 'wood'));

  // 97: an asteroid belt: two zones out in front of the fort bend the flights, balloons over it.
  const belt = new MoonParts();
  belt.add(perch(-2.4, 3.4, 1.6, stone, 'wood'));
  belt.add(perch(0.0, 5.0, 1.6, stone, 'wood'));
  belt.add(perch(2.4, 3.4, 1.6, stone, 'wood'));
  belt.add(perch(4.8, 4.6, 1.6, stone, 'wood'));
  belt.zone(-7, 5.5, 2.6);
  belt.zone(-4.4, 9.0, 2.0);

  // 98: a satellite dish: platforms hung from the rigging and a zone between them.
  const dish = new MoonParts();
  dish.platform(-3.4, 4.0, 2.6, 'stone', dish.hook(-5.6, 6.6), dish.hook(-1.2, 6.6));
  dish.platform(3.2, 4.8, 2.6, 'stone', dish.hook(1.0, 7.4), dish.hook(5.4, 7.4));
  dish.add(perch(0.0, 3.4, 1.4, stone, 'wood'));
  dish.zone(0, 5.0, 3.0);

  // 99: the star gate: two towers and a bridge, every element.
  const gate = bridge(
    'Star Gate',
    (x) => [
      ...sturdyFrame(x, 2.4, 0, 1.7, stone, stone),
      ...sturdyFrame(x, 2.4, 1.9, 1.7, 'glass', stone),
      ...sturdyFrame(x, 2.4, 3.8, 1.7, stone, 'wood'),
    ],
    (x) => [
      ...sturdyFrame(x, 2.4, 0, 1.7, stone, stone),
      ...sturdyFrame(x, 2.4, 1.9, 1.7, 'ice', stone),
      ...sturdyFrame(x, 2.4, 3.8, 1.7, stone, 'wood'),
    ],
    [
      { x: -4.0, kind: 'shield' },
      { x: -2.75, kind: 'helmet' },
      { x: -1.65, kind: 'helmet' },
      { x: 0.55, kind: 'helmet' },
      { x: 2.75, kind: 'helmet' },
      { x: 4.1, kind: 'shield' },
      { x: -3.5, kind: 'balloon', y: 9.8 },
      { x: 3.5, kind: 'balloon', y: 8.4 },
    ],
    (p) => {
      const m = p as MoonParts;
      m.add(column(-1.4, 1.2, [['jelly', 1.2]]));
      m.add(column(0, 1, [['tnt', 1]]));
      m.pad(1.4);
      m.mover(0.4, 7.4, 2.0, 'x', 1.2, 6);
      m.zone(-7, 5, 2.4);
      m.zone(0, 4.8, 2.4);
    },
    () => new MoonParts(),
  );

  // 100: the emperor's fortress: two tall towers and a bridge, the King on a sliding platform.
  const fortress = bridge(
    "Goblin Emperor's Moon Fortress",
    (x) => [
      ...sturdyFrame(x, 2.4, 0, 2.0, stone, stone),
      ...sturdyFrame(x, 2.4, 2.2, 2.0, 'ice', stone),
      ...sturdyFrame(x, 2.4, 4.4, 2.0, stone, 'wood'),
    ],
    (x) => [
      ...sturdyFrame(x, 2.4, 0, 2.0, stone, stone),
      ...sturdyFrame(x, 2.4, 2.2, 2.0, 'glass', stone),
      ...sturdyFrame(x, 2.4, 4.4, 2.0, stone, 'wood'),
    ],
    [
      { x: 0, kind: 'king' },
      { x: -3.8, kind: 'shield' },
      { x: 3.9, kind: 'shield' },
      { x: -1.65, kind: 'helmet' },
      { x: 1.65, kind: 'helmet' },
      { x: -2.2, kind: 'balloon', y: 10.2 },
      { x: 2.8, kind: 'balloon', y: 10.3 },
    ],
    (p) => {
      const m = p as MoonParts;
      m.pad(-1.6);
      m.add(column(0.2, 1, [['tnt', 1]]));
      m.add(column(1.6, 1.2, [['jelly', 1.2]]));
      m.mover(0, 8.6, 2.0, 'x', 1.0, 5);
      m.zone(-6.5, 6, 2.4);
      m.zone(0, 6.4, 2.6);
    },
    () => new MoonParts(),
  );

  return [
    camp.fort('Crater Camp', [
      { x: -4.2, kind: 'helmet' },
      { x: -0.6, kind: 'helmet' },
      { x: 3.0, kind: 'shield' },
      { x: 5.4, kind: 'balloon', y: 5.0 },
    ]),
    floaty.fort('Floaty Hut', [
      { x: -4.2, kind: 'helmet' },
      { x: -1.9, kind: 'helmet' },
      { x: 0.4, kind: 'helmet' },
      { x: 2.7, kind: 'helmet' },
      { x: 5.0, kind: 'helmet' },
      { x: -3.0, kind: 'balloon', y: 6.2 },
    ]),
    array.fort('Antenna Array', [
      { x: -4.6, kind: 'helmet' },
      { x: -1.4, kind: 'helmet' },
      { x: 2.2, kind: 'helmet' },
      { x: 5.4, kind: 'helmet' },
      { x: -3.0, kind: 'balloon', y: 8.4 },
      { x: 0.4, kind: 'balloon', y: 10.2 },
    ]),
    village.fort('Dome Village', [
      { x: -3.6, kind: 'shield' },
      { x: -0.8, kind: 'helmet' },
      { x: 2.0, kind: 'helmet' },
      { x: 4.9, kind: 'shield' },
      { x: -1.5, kind: 'balloon', y: 6.2 },
      { x: 3.3, kind: 'balloon', y: 6.4 },
    ]),
    garage.fort('Moon Rover Garage', [
      { x: -4.8, kind: 'helmet' },
      { x: -0.3, kind: 'helmet' },
      { x: 1.9, kind: 'helmet' },
      { x: 4.5, kind: 'helmet' },
      { x: -2.6, kind: 'balloon', y: 5.4 },
      { x: 3.2, kind: 'balloon', y: 7.8 },
    ]),
    pad.fort('Rocket Pad', [
      { x: -4.8, kind: 'helmet' },
      { x: 0.6, kind: 'helmet' },
      { x: 3.0, kind: 'helmet' },
      { x: 5.2, kind: 'helmet' },
      { x: -1.6, kind: 'balloon', y: 7.6 },
      { x: 1.9, kind: 'balloon', y: 8.2 },
    ]),
    belt.fort('Asteroid Belt', [
      { x: -2.4, kind: 'helmet' },
      { x: 0.0, kind: 'helmet' },
      { x: 2.4, kind: 'helmet' },
      { x: 4.8, kind: 'helmet' },
      { x: -1.2, kind: 'balloon', y: 7.8 },
      { x: 3.6, kind: 'balloon', y: 9.4 },
    ]),
    dish.fort('Satellite Dish', [
      { x: -3.4, kind: 'helmet' },
      { x: 3.2, kind: 'helmet' },
      { x: 0.0, kind: 'helmet' },
      { x: -3.4, kind: 'balloon', y: 7.9 },
      { x: 3.2, kind: 'balloon', y: 8.7 },
      { x: 0.0, kind: 'balloon', y: 8.2 },
    ]),
    gate,
    fortress,
  ].map((fort, n) => shifted(fort, SHIFT[n]));
})();
