/** World 4, Spooky Swamp: forts 31 to 40 (the tenth, the Bog King's Tree Fort, is the world fort). */
import { column, frame, tower } from './fort-column';
import type { BlockKind, BlockSpec, Fort, GoblinSpec, HookSpec, PadSpec, RopeSpec } from './forts';

const round = (n: number) => Math.round(n * 1000) / 1000;

/** Collects a fort's blocks, hooks, ropes and plank links, so ropes can name block indices. */
export class Parts {
  blocks: BlockSpec[] = [];
  hooks: HookSpec[] = [];
  ropes: RopeSpec[] = [];
  links: [number, number][] = [];
  pads: PadSpec[] = [];

  /** Adds blocks and returns the index of the first. */
  add(blocks: BlockSpec[]): number {
    this.blocks.push(...blocks);
    return this.blocks.length - blocks.length;
  }

  /** A bounce pad on the ground at fort-local x. */
  pad(x: number): void {
    this.pads.push({ x });
  }

  hook(x: number, y: number, base?: number): number {
    this.hooks.push(base === undefined ? { x, y } : { x, y, base });
    return this.hooks.length - 1;
  }

  /** A platform hanging from two ropes that slant out to a hook on each side. */
  platform(x: number, y: number, w: number, kind: BlockKind, left: number, right: number): number {
    const [block] = column(x, w, [[kind, 0.4]], y - 0.2);
    const i = this.add([block]);
    this.ropes.push({ block: i, end: 'left', hook: left }, { block: i, end: 'right', hook: right });
    return i;
  }

  /** Six planks side by side (the first and last on the towers) joined by links, with ropes out to two hooks. */
  bridge(xFirst: number, y: number, left: number, right: number): number {
    const planks: BlockSpec[] = [0, 1, 2, 3, 4, 5].map((n) => ({
      kind: 'wood',
      x: round(xFirst + n * 1.1),
      y: round(y + 0.075),
      w: 0.9,
      h: 0.15,
    }));
    const first = this.add(planks);
    this.ropes.push(
      { block: first, end: 'left', hook: left },
      { block: first + 5, end: 'right', hook: right },
    );
    for (let n = 0; n < 5; n++) this.links.push([first + n, first + n + 1]);
    return first;
  }

  fort(name: string, goblins: GoblinSpec[]): Fort {
    return {
      name,
      blocks: this.blocks,
      goblins,
      ...(this.hooks.length ? { hooks: this.hooks } : {}),
      ...(this.ropes.length ? { ropes: this.ropes } : {}),
      ...(this.links.length ? { links: this.links } : {}),
      ...(this.pads.length ? { pads: this.pads } : {}),
    };
  }
}

export const topOf = (blocks: BlockSpec[]) => Math.max(...blocks.map((b) => round(b.y + b.h / 2)));

/** A tower on each side of a gap with a rope bridge between, hung from a tree beyond each tower. */
export const bridgeFort = (
  name: string,
  leftTower: (x: number) => BlockSpec[],
  rightTower: (x: number) => BlockSpec[],
  goblins: GoblinSpec[],
  extra?: (p: Parts) => void,
): Fort => {
  const p = new Parts();
  const l = leftTower(-3.5);
  const r = rightTower(3.5);
  const top = topOf(l);
  if (top !== topOf(r)) throw new Error(`${name}: the two towers must be the same height`);
  p.add(l);
  p.add(r);
  const left = p.hook(-5.4, top + 0.15);
  const right = p.hook(5.4, top + 0.15);
  p.bridge(-2.75, top, left, right);
  extra?.(p);
  return p.fort(name, goblins);
};

/** A stilt: a thin stone foot and a tall thin post, 0.5 m wide. */
const stilt = (x: number): BlockSpec[] =>
  column(x, 0.5, [
    ['stone', 0.5],
    ['wood', 3.0],
  ]);

export const SWAMP_FORTS: Fort[] = (() => {
  // 31: a hut on tall thin posts.
  const hut = new Parts();
  hut.add([...stilt(-1.6), ...stilt(1.6)]);
  hut.add(column(0, 4.4, [['wood', 0.4]], 3.5));
  hut.add(column(-1.6, 0.5, [['wood', 1.5]], 3.9));
  hut.add(column(1.6, 0.5, [['wood', 1.5]], 3.9));
  hut.add(column(0, 4.4, [['wood', 0.4]], 5.4));
  hut.add(stilt(0));

  // 32: the first hanging platform, with two goblins on it, and two towers.
  const hollow = new Parts();
  hollow.add(tower(4.4, 1.6, [1.6, 1.6], 0, 'stone', 'wood'));
  hollow.add(frame(6.4, 1.4, 0, 2.0));
  hollow.platform(-1.5, 4.2, 3, 'wood', hollow.hook(-4.7, 6.9), hollow.hook(1.7, 6.9));

  // 33: a rope bridge between two towers, with goblins on it.
  const bridge = bridgeFort(
    'Rope Bridge',
    (x) => tower(x, 2.4, [1.5, 1.5, 1.5], 0, 'stone', 'wood'),
    (x) => tower(x, 2.4, [1.5, 1.5, 1.5], 0, 'stone', 'wood'),
    [{ x: -4.0 }, { x: -1.65 }, { x: 1.65 }, { x: 4.0 }],
  );

  // 34: a mill with a jelly bumper in front, a TNT pedestal and a hanging platform.
  const mill = new Parts();
  mill.add(column(-5.4, 1.2, [['jelly', 1.2]]));
  mill.add(tower(-3.5, 2.6, [1.6, 1.6], 0, 'stone', 'wood'));
  mill.add(column(0, 0.5, [['stone', 2.0]]));
  mill.add(column(0, 1, [['tnt', 1]], 2.0));
  mill.platform(1.8, 4.4, 2.6, 'wood', mill.hook(-1.2, 6.9), mill.hook(4.8, 6.9));

  // 35: three hanging platforms at different heights, hung from four trees.
  const gardens = new Parts();
  const t0 = gardens.hook(-5.4, 5.5);
  const t1a = gardens.hook(-1.6, 5.5);
  const t1b = gardens.hook(-1.6, 7.5);
  const t2a = gardens.hook(2.0, 7.5);
  const t2b = gardens.hook(2.0, 9.5);
  const t3 = gardens.hook(5.8, 9.5);
  gardens.platform(-3.4, 3.0, 2.0, 'wood', t0, t1a);
  gardens.platform(0.2, 5.0, 2.0, 'stone', t1b, t2a);
  gardens.platform(3.8, 7.0, 2.0, 'wood', t2b, t3);

  // 36: a tall tower with two balloon goblins.
  const tall = new Parts();
  tall.add(tower(0, 1.8, [1.8, 1.8, 1.8, 1.8, 1.8], 0, 'stone', 'wood'));
  tall.add(column(0, 3.2, [['wood', 0.4]], 10.5));
  tall.add(frame(4.5, 1.4, 0, 1.6));

  // 37: a stone keep: two stone towers and a bridge, a frame under it.
  const keep = bridgeFort(
    'Croaker Keep',
    (x) => tower(x, 2.4, [1.6, 1.6, 1.6], 0, 'stone', 'stone'),
    (x) => tower(x, 2.4, [1.6, 1.6, 1.6], 0, 'stone', 'stone'),
    [{ x: -4.0, kind: 'helmet' }, { x: 4.0, kind: 'helmet' }, { x: -1.65 }, { x: 1.65 }, { x: 0 }],
    (p) => {
      p.add(frame(0, 1.6, 0, 2.0));
    },
  );

  // 38: a platform on one rope from a leaning tree, swinging between two towers.
  const willow = new Parts();
  willow.add(tower(-3.8, 1.6, [1.5, 1.5], 0, 'stone', 'wood'));
  willow.add(tower(3.8, 1.6, [1.5, 1.5], 0, 'stone', 'wood'));
  willow.add(frame(-5.8, 1.2, 0, 2.4));
  const swing = willow.add(column(0, 3.0, [['wood', 0.4]], 4.8));
  willow.ropes.push({ block: swing, end: 'centre', hook: willow.hook(0, 8.2, 5.2) });

  // 39: everything so far: ice, stone, jelly, TNT, helmets, balloons, a bridge and a platform
  // hung from the bridge's trees.
  const manor = bridgeFort(
    'Mire Manor',
    (x) => [
      ...frame(x, 2.4, 0, 1.7, 'ice', 'wood'),
      ...frame(x, 2.4, 2.0, 1.7, 'stone', 'wood'),
      ...frame(x, 2.4, 4.0, 1.7, 'wood', 'wood'),
    ],
    (x) => [
      ...frame(x, 2.4, 0, 1.7, 'stone', 'stone'),
      ...frame(x, 2.4, 2.0, 1.7, 'ice', 'wood'),
      ...frame(x, 2.4, 4.0, 1.7, 'wood', 'wood'),
    ],
    [
      { x: -4.2, kind: 'helmet' },
      { x: -1.65 },
      { x: 1.65 },
      { x: 0, kind: 'helmet' },
      { x: -3.5, kind: 'balloon', y: 8.4 },
      { x: 3.5, kind: 'balloon', y: 8.4 },
    ],
    (p) => {
      p.add(column(-0.9, 1.2, [['jelly', 1.2]]));
      p.add(column(0.5, 1, [['tnt', 1]]));
      p.platform(0, 7.6, 2.0, 'wood', p.hook(-5.4, 9.0), p.hook(5.4, 9.0));
    },
  );

  // 40: the Bog King on a platform hung over a bridge, with two TNT crates under the bridge.
  const kingFort = bridgeFort(
    "Bog King's Tree Fort",
    (x) => tower(x, 2.4, [1.5, 1.5, 1.5, 1.5], 0, 'stone', 'stone'),
    (x) => tower(x, 2.4, [1.5, 1.5, 1.5, 1.5], 0, 'stone', 'stone'),
    [
      { x: 0, kind: 'king' },
      { x: -1.65 },
      { x: 1.65 },
      { x: -4.2, kind: 'helmet' },
      { x: 4.2, kind: 'helmet' },
    ],
    (p) => {
      p.add(column(-1.0, 0.5, [['stone', 4.5]]));
      p.add(column(1.0, 0.5, [['stone', 4.5]]));
      p.add(column(-1.0, 1, [['tnt', 1]], 4.5));
      p.add(column(1.0, 1, [['tnt', 1]], 4.5));
      p.platform(0, 8.8, 2.4, 'wood', p.hook(-5.4, 11.0), p.hook(5.4, 11.0));
    },
  );

  return [
    hut.fort('Stilt Hut', [{ x: -1.65 }, { x: -0.55 }, { x: 0.55 }, { x: 1.65 }]),
    hollow.fort('Lantern Hollow', [{ x: -2.3 }, { x: -0.7 }, { x: 4.4 }, { x: 6.2 }]),
    bridge,
    mill.fort('Mossy Mill', [{ x: -4.2 }, { x: -2.8 }, { x: 1.2 }, { x: 2.4 }]),
    gardens.fort('Hanging Gardens', [{ x: -3.9 }, { x: -2.9 }, { x: 0.2 }, { x: 3.3 }, { x: 4.3 }]),
    tall.fort('Bog Tower', [
      { x: -0.8 },
      { x: 0.8 },
      { x: 4.5 },
      { x: -3.0, kind: 'balloon', y: 4.0 },
      { x: 3.0, kind: 'balloon', y: 7.5 },
    ]),
    keep,
    willow.fort('Willow Watch', [
      { x: -0.7 },
      { x: 0.7 },
      { x: -3.8, kind: 'helmet' },
      { x: 3.8 },
      { x: -5.8 },
    ]),
    manor,
    kingFort,
  ];
})();
