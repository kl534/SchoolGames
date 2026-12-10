/** World 7, Crystal Caves: forts 61 to 70 (the tenth, the Crystal King's Geode, is the last fort). */
import { column, frame, tower } from './fort-column';
import type { BlockKind, BlockSpec, Fort } from './forts';
import { bridgeFort, Parts } from './forts-swamp';

/** A lone perch: a thin post and a plank on top, with room for one goblin. */
const perch = (
  x: number,
  h: number,
  w = 1.8,
  post: BlockKind = 'stone',
  plank: BlockKind = 'stone',
): BlockSpec[] => [...column(x, 0.5, [[post, h]]), ...column(x, w, [[plank, 0.3]], h)];

/** A pane of glass: a thin upright sheet that shatters at a touch. */
const pane = (x: number, h: number, base = 0): BlockSpec[] => column(x, 0.4, [['glass', h]], base);

export const CAVE_FORTS: Fort[] = (() => {
  // 61: a warm-up: a stone and wood tower, a low frame and a perch, with a balloon goblin.
  const hut = new Parts();
  hut.add(tower(-3.8, 2.2, [1.8, 1.8], 0, 'stone', 'wood'));
  hut.add(frame(0.0, 2.0, 0, 2.0, 'stone', 'wood'));
  hut.add(perch(3.8, 3.0, 1.8, 'stone', 'wood'));

  // 62: the first glass: a small glass tower and a glass pane in front of stone perches.
  const house = new Parts();
  house.add(tower(-5.0, 1.6, [1.6, 1.6], 0, 'glass', 'glass'));
  house.add(pane(-3.6, 2.6));
  house.add(perch(-1.8, 3.4));
  house.add(perch(0.9, 2.0, 1.8, 'stone', 'wood'));
  house.add(perch(3.6, 4.4));

  // 63: steps of stone going up, every other one a frame.
  const steps = new Parts();
  steps.add(frame(-4.4, 1.8, 0, 1.7, 'stone', 'stone'));
  steps.add(perch(-1.8, 3.6, 1.8, 'stone', 'wood'));
  steps.add(frame(0.8, 1.8, 0, 3.4, 'stone', 'stone'));
  steps.add(perch(3.4, 6.8, 1.8, 'stone', 'wood'));

  // 64: TNT, a glass tower and stone perches.
  const mine = new Parts();
  mine.add(perch(-4.0, 3.0));
  mine.add(column(-1.6, 1, [['tnt', 1]]));
  mine.add(tower(1.4, 1.8, [1.6, 1.6], 0, 'glass', 'glass'));
  mine.add(perch(4.4, 2.0, 1.8, 'stone', 'wood'));

  // 65: a rope bridge between two tall towers, glass pillars under it.
  const glow = bridgeFort(
    'Glow Bridge',
    (x) => tower(x, 2.4, [1.5, 1.5, 1.5], 0, 'stone', 'wood'),
    (x) => tower(x, 2.4, [1.5, 1.5, 1.5], 0, 'stone', 'wood'),
    [
      { x: -4.0, kind: 'helmet' },
      { x: 1.65, kind: 'helmet' },
      { x: 4.0, kind: 'helmet' },
      { x: -1.35, kind: 'balloon', y: 8.2 },
      { x: 6.0, kind: 'balloon', y: 5.5 },
    ],
    (p) => {
      p.add(pane(-0.7, 2.2));
      p.add(pane(0.7, 2.2));
    },
  );

  // 66: a tall thin tower of stone and glass storeys.
  const echo = new Parts();
  echo.add(frame(4.2, 1.6, 0, 1.9, 'stone', 'stone'));
  echo.add(tower(4.2, 1.6, [1.9, 1.9, 1.9, 1.5], 2.2, 'glass', 'glass'));
  echo.add(perch(0.4, 1.8, 1.8, 'stone', 'wood'));
  echo.platform(-3.4, 6.2, 2.4, 'stone', echo.hook(-5.7, 8.6), echo.hook(-1.0, 8.6));

  // 67: rows of glass panes in front of stone perches.
  const maze = new Parts();
  maze.add(pane(-4.6, 3.4));
  maze.add(perch(-3.2, 2.2));
  maze.add(pane(-1.8, 3.8));
  maze.add(perch(-0.4, 2.6, 1.8, 'stone', 'wood'));
  maze.add(pane(1.0, 3.4));
  maze.add(perch(2.4, 3.2));
  maze.add(pane(3.8, 2.6));

  // 68: jelly and glass with a pad in front.
  const keep = new Parts();
  keep.pad(-5.0);
  keep.add(
    column(-2.4, 0.5, [
      ['jelly', 1.2],
      ['stone', 1.8],
    ]),
  );
  keep.add(column(-2.4, 1.8, [['glass', 0.3]], 3.0));
  keep.add(tower(1.4, 1.8, [1.6, 1.6], 0, 'glass', 'stone'));
  keep.add(perch(4.4, 3.4));

  // 69: the gate: two towers and a bridge, every element.
  const prism = bridgeFort(
    'Prism Gate',
    (x) => [
      ...frame(x, 2.4, 0, 1.7, 'stone', 'stone'),
      ...frame(x, 2.4, 2.0, 1.7, 'glass', 'stone'),
      ...frame(x, 2.4, 4.0, 1.7, 'stone', 'wood'),
    ],
    (x) => [
      ...frame(x, 2.4, 0, 1.7, 'stone', 'stone'),
      ...frame(x, 2.4, 2.0, 1.7, 'ice', 'stone'),
      ...frame(x, 2.4, 4.0, 1.7, 'glass', 'wood'),
    ],
    [
      { x: -4.2, kind: 'helmet' },
      { x: -1.65, kind: 'helmet' },
      { x: 1.65, kind: 'helmet' },
      { x: 0, kind: 'helmet' },
      { x: -3.8, kind: 'balloon', y: 8.4 },
      { x: 3.5, kind: 'balloon', y: 8.4 },
    ],
    (p) => {
      p.add(column(-1.4, 1.2, [['jelly', 1.2]]));
      p.add(column(0, 1, [['tnt', 1]]));
      p.pad(1.4);
      p.platform(0, 7.6, 2.0, 'wood', p.hook(-5.4, 9.0), p.hook(5.4, 9.0));
    },
  );

  // 70: the King on a hung platform, tall perches, glass panes, a jelly foot, a TNT crate.
  const geode = new Parts();
  geode.add(perch(-4.2, 3.4, 1.8, 'ice'));
  geode.pad(-3.1);
  geode.add(perch(-1.7, 5.0));
  geode.add(column(-0.1, 1, [['tnt', 1]]));
  geode.add(pane(0.9, 3.4));
  geode.add(
    column(2.8, 0.5, [
      ['jelly', 1.2],
      ['stone', 3.0],
    ]),
  );
  geode.add(column(2.8, 1.8, [['wood', 0.3]], 4.2));
  geode.add(perch(4.5, 5.8, 1.8, 'glass', 'stone'));
  geode.platform(0, 9.0, 2.4, 'wood', geode.hook(-5.7, 11.4), geode.hook(5.7, 11.4));

  return [
    hut.fort('Crystal Hut', [
      { x: -3.8, kind: 'helmet' },
      { x: 0.0, kind: 'helmet' },
      { x: 3.8, kind: 'helmet' },
      { x: 2.0, kind: 'balloon', y: 5.2 },
    ]),
    house.fort('Glass House', [
      { x: -1.8, kind: 'helmet' },
      { x: 0.9, kind: 'helmet' },
      { x: 3.6 },
      { x: 5.6, kind: 'balloon', y: 5.5 },
    ]),
    steps.fort('Stalagmite Steps', [
      { x: -4.4, kind: 'helmet' },
      { x: -1.8, kind: 'helmet' },
      { x: 0.8, kind: 'helmet' },
      { x: 3.4, kind: 'helmet' },
    ]),
    mine.fort('Gem Mine', [
      { x: -4.0, kind: 'helmet' },
      { x: 1.4 },
      { x: 4.4, kind: 'helmet' },
      { x: -1.9, kind: 'balloon', y: 4.0 },
      { x: -5.6, kind: 'balloon', y: 7.0 },
    ]),
    glow,
    echo.fort('Echo Tower', [
      { x: 4.2, kind: 'helmet' },
      { x: 0.4, kind: 'helmet' },
      { x: -3.4 },
      { x: 5.6, kind: 'balloon', y: 4.5 },
      { x: 2.6, kind: 'balloon', y: 8.0 },
    ]),
    maze.fort('Mirror Maze', [
      { x: -3.2, kind: 'helmet' },
      { x: -0.4, kind: 'helmet' },
      { x: 2.4 },
      { x: 5.1, kind: 'balloon', y: 5.5 },
      { x: 0.9, kind: 'balloon', y: 7.5 },
    ]),
    keep.fort('Amethyst Keep', [
      { x: -2.4, kind: 'helmet' },
      { x: 1.4 },
      { x: 4.4, kind: 'helmet' },
      { x: -3.6, kind: 'balloon', y: 5.5 },
      { x: 2.3, kind: 'balloon', y: 7.5 },
      { x: 5.8, kind: 'balloon', y: 6.5 },
    ]),
    prism,
    geode.fort("Crystal King's Geode", [
      { x: 0, kind: 'king' },
      { x: -4.2, kind: 'helmet' },
      { x: -1.7, kind: 'helmet' },
      { x: 2.8, kind: 'helmet' },
      { x: 4.5, kind: 'helmet' },
      { x: -2.9, kind: 'balloon', y: 3.2 },
      { x: 1.3, kind: 'balloon', y: 6.5 },
    ]),
  ];
})();
