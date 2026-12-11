/** World 9, Candy Land: forts 81 to 90 (the tenth, the Candy King's Gingerbread Castle, is the last fort). */
import { column, frame, tower } from './fort-column';
import type { BlockKind, BlockSpec, Fort, GoblinSpec, MoverSpec } from './forts';
import { Parts, topOf } from './forts-swamp';

/** A lone perch: a thin post and a plank on top, with room for one goblin (and a shield). */
export const perch = (
  x: number,
  h: number,
  w = 1.8,
  post: BlockKind = 'stone',
  plank: BlockKind = 'stone',
): BlockSpec[] => [...column(x, 0.5, [[post, h]]), ...column(x, w, [[plank, 0.3]], h)];

/**
 * A sturdy stack: storeys of three posts under a plank (a middle post besides the two at the ends),
 * so a rock that knocks one post out does not bring the storey down.
 */
export const keep = (
  x: number,
  w: number,
  storeys: number[],
  post: BlockKind = 'stone',
  plank: BlockKind = 'stone',
): BlockSpec[] => {
  const out: BlockSpec[] = [];
  let base = 0;
  for (const h of storeys) {
    out.push(...frame(x, w, base, h, post, plank), ...column(x, 0.4, [[post, h]], base));
    base = Math.round((base + h + 0.3) * 1000) / 1000;
  }
  return out;
};

/** A pane of glass: a thin upright sheet that shatters at a touch. */
export const pane = (x: number, h: number, base = 0): BlockSpec[] =>
  column(x, 0.4, [['glass', h]], base);

/** Parts, and moving platforms: a flat wafer that slides to and fro over empty air. */
export class CandyParts extends Parts {
  movers: MoverSpec[] = [];

  /**
   * A moving platform centred on `x`, its underside at `bottom` when it is at the middle of its
   * swing. Its whole sweep must stay clear of everything else.
   */
  mover(
    x: number,
    bottom: number,
    w: number,
    axis: 'x' | 'y',
    range: number,
    period: number,
    kind: BlockKind = 'wood',
  ): number {
    const i = this.add(column(x, w, [[kind, 0.3]], bottom));
    this.movers.push({ block: i, axis, range, period });
    return i;
  }

  override fort(name: string, goblins: GoblinSpec[]): Fort {
    const fort = super.fort(name, goblins);
    return this.movers.length ? { ...fort, movers: this.movers } : fort;
  }
}

/** A tower on each side of a gap with a rope bridge between (as `bridgeFort`, with movers). */
export const bridge = (
  name: string,
  left: (x: number) => BlockSpec[],
  right: (x: number) => BlockSpec[],
  goblins: GoblinSpec[],
  extra: (p: CandyParts) => void,
  make: () => CandyParts = () => new CandyParts(),
): Fort => {
  const p = make();
  const l = left(-3.5);
  const r = right(3.5);
  const top = topOf(l);
  if (top !== topOf(r)) throw new Error(`${name}: the two towers must be the same height`);
  p.add(l);
  p.add(r);
  const leftHook = p.hook(-5.4, top + 0.15);
  const rightHook = p.hook(5.4, top + 0.15);
  p.bridge(-2.75, top, leftHook, rightHook);
  extra(p);
  return p.fort(name, goblins);
};

export const CANDY_FORTS: Fort[] = (() => {
  // 81: a warm-up: a gumdrop hut of wood and sugar stone.
  const hut = new CandyParts();
  hut.add(tower(-4.0, 2.0, [1.8, 1.8], 0, 'wood', 'wood'));
  hut.add(frame(-0.4, 2.0, 0, 2.2, 'stone', 'wood'));
  hut.add(perch(3.2, 3.4, 1.8, 'stone', 'wood'));

  // 82: the first mover: one slow platform sliding side to side, with a goblin riding it.
  const sweets = new CandyParts();
  sweets.add(tower(-4.8, 1.8, [2, 2], 0, 'stone', 'stone'));
  sweets.mover(-0.3, 4.6, 1.6, 'x', 1.0, 6);
  sweets.add(tower(3.6, 1.8, [2, 2, 2], 0, 'stone', 'stone'));

  // 83: tall thin posts with balloons between them.
  const lane = new CandyParts();
  lane.add(frame(-4.6, 1.6, 0, 4.6, 'stone', 'wood'));
  lane.add(frame(3.6, 1.6, 0, 8.0, 'stone', 'wood'));

  // 84: a rope bridge between two towers, and a platform rising and falling over it.
  const cookie = bridge(
    'Cookie Bridge',
    (x) => tower(x, 2.4, [1.5, 1.5, 1.5], 0, 'stone', 'wood'),
    (x) => tower(x, 2.4, [1.5, 1.5, 1.5], 0, 'stone', 'wood'),
    [
      { x: -4.0, kind: 'shield' },
      { x: 1.65, kind: 'helmet' },
      { x: 4.0, kind: 'shield' },
      { x: 0 },
      { x: -1.65, kind: 'balloon', y: 8.0 },
    ],
    (p) => p.mover(0, 7.0, 1.6, 'y', 0.8, 5),
  );

  // 85: jelly and glass: a jelly bumper, a glass tower under a stone plank, stone perches.
  const bean = new CandyParts();
  bean.add(column(-5.2, 1.2, [['jelly', 1.2]]));
  bean.add(keep(-3.4, 1.8, [2, 2]));
  bean.add(pane(-1.8, 3.8));
  bean.add(tower(0.4, 1.6, [2.0, 2.0], 0, 'glass', 'glass'));
  bean.add(column(0.4, 1.8, [['stone', 0.3]], 4.6));
  bean.add(keep(3.2, 1.8, [2, 2, 2]));
  bean.add(column(5.2, 1.2, [['jelly', 1.2]]));

  // 86: two movers on different axes and a perch between them.
  const taffy = new CandyParts();
  taffy.mover(-2.6, 4.0, 1.6, 'x', 1.0, 5);
  taffy.add(perch(0.4, 6.4, 1.8, 'stone', 'wood'));
  taffy.mover(3.8, 5.6, 1.6, 'y', 1.0, 6);
  taffy.add(perch(-5.5, 3.0, 1.4, 'stone', 'wood'));

  // 87: a castle of sugar stone: shield and helmet goblins, TNT between the towers.
  const cupcake = new CandyParts();
  cupcake.add(tower(-5.0, 1.8, [2.0, 2.0, 2.0], 0, 'stone', 'wood'));
  cupcake.add(perch(-2.8, 3.8, 1.8, 'stone', 'wood'));
  cupcake.add(column(-0.6, 1, [['tnt', 1]]));
  cupcake.add(perch(1.0, 5.4, 1.8, 'stone', 'wood'));
  cupcake.add(column(2.6, 1, [['tnt', 1]]));
  cupcake.add(tower(4.8, 1.8, [2.2, 2.2], 0, 'stone', 'wood'));

  // 88: a pier on pads: a bounce pad, a rising platform and perches.
  const pier = new CandyParts();
  pier.add(perch(-4.8, 4.2, 1.8, 'stone', 'wood'));
  pier.pad(-2.4);
  pier.mover(0.4, 4.6, 1.8, 'y', 0.9, 5);
  pier.add(perch(3.2, 6.0, 1.8, 'stone', 'wood'));
  pier.add(perch(5.5, 3.4, 1.4, 'stone', 'wood'));

  // 89: the gate: two towers and a bridge, with a platform sliding over it.
  const gate = bridge(
    'Sugar Rush Gate',
    (x) => [
      ...frame(x, 2.4, 0, 1.7, 'stone', 'stone'),
      ...frame(x, 2.4, 2.0, 1.7, 'glass', 'stone'),
      ...frame(x, 2.4, 4.0, 1.7, 'stone', 'wood'),
    ],
    (x) => [
      ...frame(x, 2.4, 0, 1.7, 'stone', 'stone'),
      ...frame(x, 2.4, 2.0, 1.7, 'ice', 'stone'),
      ...frame(x, 2.4, 4.0, 1.7, 'stone', 'wood'),
    ],
    [
      { x: -3.8, kind: 'shield' },
      { x: -1.65, kind: 'helmet' },
      { x: 3.9, kind: 'shield' },
      { x: 0.4, kind: 'helmet' },
      { x: -3.1, kind: 'balloon', y: 9.8 },
      { x: 3.5, kind: 'balloon', y: 8.4 },
    ],
    (p) => {
      p.add(column(-1.4, 1.2, [['jelly', 1.2]]));
      p.add(column(0, 1, [['tnt', 1]]));
      p.pad(1.4);
      p.mover(0.4, 7.4, 2.0, 'x', 1.2, 6);
    },
  );

  // 90: the gingerbread castle: two tall towers and a bridge, the King on a platform sliding over it.
  const castle = bridge(
    "Candy King's Gingerbread Castle",
    (x) => [
      ...frame(x, 2.4, 0, 2.0, 'stone', 'stone'),
      ...frame(x, 2.4, 2.3, 2.0, 'ice', 'stone'),
      ...frame(x, 2.4, 4.6, 2.0, 'stone', 'wood'),
    ],
    (x) => [
      ...frame(x, 2.4, 0, 2.0, 'stone', 'stone'),
      ...frame(x, 2.4, 2.3, 2.0, 'glass', 'stone'),
      ...frame(x, 2.4, 4.6, 2.0, 'stone', 'wood'),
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
      p.pad(-1.6);
      p.add(column(0.2, 1, [['tnt', 1]]));
      p.add(column(1.6, 1.2, [['jelly', 1.2]]));
      p.mover(0, 8.6, 2.0, 'x', 1.0, 5);
    },
  );

  return [
    hut.fort('Gumdrop Hut', [
      { x: -4.0 },
      { x: -0.4, kind: 'helmet' },
      { x: 3.2, kind: 'helmet' },
      { x: 5.4, kind: 'balloon', y: 5.0 },
    ]),
    sweets.fort('Sliding Sweets', [
      { x: -4.8, kind: 'shield' },
      { x: -0.3, kind: 'helmet' },
      { x: 3.6, kind: 'helmet' },
      { x: 5.8, kind: 'balloon', y: 8.5 },
    ]),
    lane.fort('Lollipop Lane', [
      { x: -4.6, kind: 'helmet' },
      { x: 3.6, kind: 'helmet' },
      { x: -0.2, kind: 'balloon', y: 9.7 },
      { x: 0.8, kind: 'balloon', y: 6.0 },
    ]),
    cookie,
    bean.fort('Jelly Bean Tower', [
      { x: -3.4, kind: 'helmet' },
      { x: 0.4, kind: 'helmet' },
      { x: 3.2, kind: 'shield' },
      { x: -1.2, kind: 'balloon', y: 7.5 },
      { x: 5.0, kind: 'balloon', y: 5.5 },
    ]),
    taffy.fort('Taffy Twister', [
      { x: -2.6, kind: 'helmet' },
      { x: 0.4, kind: 'helmet' },
      { x: 3.8 },
      { x: -3.9, kind: 'balloon', y: 8.6 },
      { x: 5.4, kind: 'balloon', y: 8.0 },
    ]),
    cupcake.fort('Cupcake Castle', [
      { x: -5.0, kind: 'shield' },
      { x: -2.8, kind: 'helmet' },
      { x: 1.0, kind: 'shield' },
      { x: 4.8, kind: 'shield' },
      { x: -1.0, kind: 'balloon', y: 7.6 },
    ]),
    pier.fort('Peppermint Pier', [
      { x: -4.8, kind: 'helmet' },
      { x: 0.4, kind: 'helmet' },
      { x: 3.2, kind: 'shield' },
      { x: 5.5, kind: 'balloon', y: 6.0 },
      { x: 1.8, kind: 'balloon', y: 8.5 },
    ]),
    gate,
    castle,
  ];
})();
