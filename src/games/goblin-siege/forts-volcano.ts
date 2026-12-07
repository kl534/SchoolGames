/** World 5, Volcano: forts 41 to 50 (the tenth, the Goblin King's Volcano Castle, is the last fort). */
import { column, frame, tower } from './fort-column';
import type { BlockKind, BlockSpec, Fort } from './forts';
import { bridgeFort, Parts } from './forts-swamp';

/** A lone stand: a thin post and a plank on top, with room for one goblin. */
const stand = (x: number, h: number, w = 1.8, post: BlockKind = 'stone'): BlockSpec[] => [
  ...column(x, 0.5, [[post, h]]),
  ...column(x, w, [['wood', 0.3]], h),
];

export const VOLCANO_FORTS: Fort[] = (() => {
  // 41: two lone stands (a stone post and a plank) and two balloon goblins.
  const hut = new Parts();
  hut.add(stand(-3.2, 2.6));
  hut.add(stand(1.0, 3.6));

  // 42: three stone steps going up, helmets on the first and third, and a balloon goblin.
  const steps = new Parts();
  steps.add(stand(-3.2, 2.2));
  steps.add(stand(-0.6, 3.0));
  steps.add(stand(2.0, 3.8));

  // 43: a rope bridge between two stone towers, a TNT crate on a stone stand under it.
  const lava = bridgeFort(
    'Lava Bridge',
    (x) => tower(x, 2.4, [1.6, 1.6], 0, 'stone', 'stone'),
    (x) => tower(x, 2.4, [1.6, 1.6], 0, 'stone', 'stone'),
    [
      { x: -4.0, kind: 'helmet' },
      { x: 4.0, kind: 'helmet' },
      { x: -0.8, kind: 'balloon', y: 6.0 },
      { x: 1.8, kind: 'balloon', y: 8.2 },
    ],
    (p) => {
      p.add(column(1.2, 0.5, [['stone', 2.0]]));
      p.add(column(1.2, 1, [['tnt', 1]], 2.0));
    },
  );

  // 44: a mill with a jelly bumper, lone stands, a TNT stand, a hanging platform and two balloons.
  const mill = new Parts();
  mill.add(column(-5.6, 1.2, [['jelly', 1.2]]));
  mill.add(stand(-4.2, 2.6));
  mill.add(stand(-2.4, 3.2));
  mill.add(column(0, 0.5, [['stone', 2.2]]));
  mill.add(column(0, 1, [['tnt', 1]], 2.2));
  mill.platform(1.8, 5.0, 2.6, 'stone', mill.hook(-1.2, 7.5), mill.hook(4.8, 7.5));

  // 45: one very tall tower with a lone goblin on top, stands and two balloon goblins.
  const spire = new Parts();
  spire.add(tower(0, 1.6, [1.9, 1.9, 1.9, 1.9, 1.5], 0, 'stone', 'stone'));
  spire.add(stand(-3.2, 2.6));
  spire.add(stand(4.6, 3.2));

  // 46: a stone barracks with a pair of helmets, two lone helmet stands and a balloon goblin.
  const barracks = new Parts();
  barracks.add(frame(-3.6, 2.6, 0, 2.2, 'stone', 'wood'));
  barracks.add(stand(0.4, 3.2));
  barracks.add(stand(4.4, 2.0));
  barracks.add(
    column(-5.8, 1.2, [
      ['jelly', 1.2],
      ['jelly', 1.2],
      ['jelly', 1.2],
    ]),
  );

  // 47: a chimney, lone stands, a balloon goblin, and three TNT crates in a pile that chain.
  const stack = new Parts();
  stack.add(tower(4.8, 2.0, [2.0, 2.0, 2.0], 0, 'stone', 'stone'));
  stack.add(stand(-4.8, 1.8));
  stack.add(stand(-3.0, 2.8));
  stack.add(column(0.0, 1, [['tnt', 1]]));
  stack.add(column(1.05, 1, [['tnt', 1]]));
  stack.add(column(0.525, 1, [['tnt', 1]], 1));

  // 48: four hanging platforms from tall dead trees, and balloons.
  const fall = new Parts();
  const h0 = fall.hook(-5.4, 5.5);
  const h1 = fall.hook(-1.6, 5.5);
  const h2 = fall.hook(-1.6, 7.5);
  const h3 = fall.hook(2.0, 7.5);
  const h4 = fall.hook(2.0, 9.5);
  const h5 = fall.hook(5.8, 9.5);
  fall.platform(-3.4, 3.0, 2.0, 'wood', h0, h1);
  fall.platform(0.2, 5.0, 2.0, 'stone', h2, h3);
  fall.platform(3.8, 7.0, 2.0, 'wood', h4, h5);

  // 49: the gate: two stone towers, a bridge, jelly, TNT and a platform.
  const gate = bridgeFort(
    'Molten Gate',
    (x) => [
      ...frame(x, 2.4, 0, 1.7, 'stone', 'stone'),
      ...frame(x, 2.4, 2.0, 1.7, 'ice', 'stone'),
      ...frame(x, 2.4, 4.0, 1.7, 'stone', 'wood'),
    ],
    (x) => [
      ...frame(x, 2.4, 0, 1.7, 'stone', 'stone'),
      ...frame(x, 2.4, 2.0, 1.7, 'stone', 'stone'),
      ...frame(x, 2.4, 4.0, 1.7, 'ice', 'wood'),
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

  // 50: the biggest fort: the King on a hung platform, four tall lone stands (ice and stone
  // posts, a jelly foot), a TNT crate on the ground, helmets and balloons.
  const castle = new Parts();
  castle.add(stand(-4.2, 3.4, 1.8, 'ice'));
  castle.add(stand(-2.3, 5.0));
  castle.add(
    column(2.4, 0.5, [
      ['jelly', 1.2],
      ['stone', 3.0],
    ]),
  );
  castle.add(column(2.4, 1.8, [['wood', 0.3]], 4.2));
  castle.add(stand(4.3, 5.8));
  castle.add(column(0, 1, [['tnt', 1]]));
  castle.platform(0, 9.0, 2.4, 'wood', castle.hook(-5.4, 11.4), castle.hook(5.4, 11.4));

  return [
    hut.fort('Ash Hut', [
      { x: -3.2 },
      { x: 1.0 },
      { x: -1.2, kind: 'balloon', y: 4.5 },
      { x: 4.2, kind: 'balloon', y: 6.0 },
    ]),
    steps.fort('Cinder Steps', [
      { x: -3.2, kind: 'helmet' },
      { x: -0.6 },
      { x: 2.0, kind: 'helmet' },
      { x: 4.6, kind: 'balloon', y: 5.6 },
    ]),
    lava,
    mill.fort('Magma Mill', [
      { x: -4.2, kind: 'helmet' },
      { x: -2.4 },
      { x: 2.0 },
      { x: 0, kind: 'balloon', y: 5.4 },
      { x: 5.4, kind: 'balloon', y: 4.0 },
    ]),
    spire.fort('Obsidian Spire', [
      { x: 0 },
      { x: -3.2, kind: 'helmet' },
      { x: 4.6 },
      { x: -1.9, kind: 'balloon', y: 5.5 },
      { x: 2.6, kind: 'balloon', y: 8.0 },
    ]),
    barracks.fort('Ember Barracks', [
      { x: -4.2, kind: 'helmet' },
      { x: -3.0, kind: 'helmet' },
      { x: 0.4, kind: 'helmet' },
      { x: 4.4, kind: 'helmet' },
      { x: 2.4, kind: 'balloon', y: 5.0 },
    ]),
    stack.fort('Smoke Stack', [
      { x: -4.8 },
      { x: -3.0, kind: 'helmet' },
      { x: 4.8, kind: 'helmet' },
      { x: 2.4, kind: 'balloon', y: 5.0 },
      { x: -1.2, kind: 'balloon', y: 5.2 },
    ]),
    fall.fort('Firefall Fort', [
      { x: -3.9 },
      { x: -2.9 },
      { x: 0.2, kind: 'helmet' },
      { x: 3.3 },
      { x: 4.3 },
      { x: -0.6, kind: 'balloon', y: 9.0 },
    ]),
    gate,
    castle.fort("Goblin King's Volcano Castle", [
      { x: 0, kind: 'king' },
      { x: -4.2, kind: 'helmet' },
      { x: -2.3, kind: 'helmet' },
      { x: 2.4, kind: 'helmet' },
      { x: 4.3 },
      { x: -1.3, kind: 'balloon', y: 3.2 },
      { x: 1.3, kind: 'balloon', y: 6.5 },
    ]),
  ];
})();
