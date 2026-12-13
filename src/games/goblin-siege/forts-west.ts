/** World 15, Wild West Town: forts 141 to 150 (the tenth, the Outlaw King's Saloon, is the last fort for now). */
import { tunedForts, type Tuning } from './tuning';
import { column } from './fort-column';
import type { BlockKind, Fort } from './forts';
import { bridge, pane } from './forts-candy';
import { FactoryParts } from './forts-factory';
import { keep, perch, sturdyFrame, tower } from './forts-moon';

const stone: BlockKind = 'stone';

/** A thin stone wall of `n` metres, 0.5 m wide. */
const wall = (x: number, n: number) =>
  column(
    x,
    0.5,
    Array.from({ length: n }, (): [BlockKind, number] => [stone, 1]),
  );

/** Each fort's tuning, found with `npm run tune` (a fort's layout is chaotic: a hand's breadth either way decides how many rocks the sloppy player needs). */
export const TUNING: Tuning[] = [
  { shift: -0.1, raise: 0 },
  { shift: 1, raise: 0 },
  { shift: 0.6, raise: 0 },
  { shift: 1, raise: 1.2 },
  { shift: 0, raise: 0 },
  { shift: -0.9, raise: 0 },
  { shift: -0.1, raise: -1.2 },
  { shift: -1, raise: 0.6 },
  { shift: 0.2, raise: -0.9 },
  { shift: -0.6, raise: 0.6 },
];

/** The forts as drawn, before their tuning. */
const drawn = (): Fort[] => {
  // 141: a warm-up: a hitching post of stone and wood, seven goblins.
  const post = new FactoryParts();
  post.add(wall(-5.8, 4));
  post.add(tower(-4.0, 2.0, [2.4, 2.4], stone, 'wood'));
  post.add(perch(-1.0, 3.8, 1.8, 'jelly', 'wood'));
  post.add(perch(2.0, 4.8, 1.8, 'jelly', 'wood'));
  post.add(perch(4.6, 3.6, 1.6, 'jelly', 'wood'));
  post.zone(3.2, 9.2, 2.4);
  post.add(column(-2.5, 1, [['tnt', 1]]));

  // 142: the general store: a TNT crate between a tall shelf and a row of perches.
  const store = new FactoryParts();
  store.add(keep(-4.4, 2.0, [2.4, 2.4, 2.4], stone, 'wood'));
  store.add(column(-2.6, 1, [['tnt', 1]]));
  store.add(tower(-0.8, 1.8, [2.2, 2.2], stone, 'wood'));
  store.add(perch(2.0, 4.4, 1.6, stone, 'wood'));
  store.add(perch(4.0, 3.4, 1.4, stone, 'wood'));
  store.add(perch(5.6, 4.0, 1.0, stone, 'wood'));

  // 143: the water tower: a tank of planks on four tall stilts, perches round it.
  const water = new FactoryParts();
  water.add(keep(0.4, 2.6, [3.4, 3.4, 3.3], stone, 'wood'));
  water.add(perch(-4.4, 2.8, 1.8, stone, 'wood'));
  water.add(perch(-2.4, 3.6, 1.2, stone, 'wood'));
  water.add(perch(3.4, 3.4, 1.6, stone, 'wood'));
  water.add(perch(5.4, 2.4, 1.2, stone, 'wood'));

  // 144: the mine cart track: a cart slides to and fro, a TNT crate by the rails.
  const mine = new FactoryParts();
  mine.mover(-4.6, 3.0, 1.8, 'x', 0.6, 6);
  mine.add(tower(-1.4, 2.0, [2.2, 2.2], 'jelly', 'wood'));
  mine.add(column(0.7, 1, [['tnt', 1]]));
  mine.add(perch(2.6, 4.2, 1.6, 'jelly', 'wood'));
  mine.add(perch(4.8, 3.4, 1.4, 'jelly', 'wood'));
  mine.zone(0.8, 8.6, 2.4);

  // 145: a rope bridge over the canyon between two towers, a boulder on a ledge over the left one.
  const canyon = bridge(
    'Canyon Bridge',
    (x) => [
      ...sturdyFrame(x, 2.4, 0, 1.7, stone, stone),
      ...sturdyFrame(x, 2.4, 1.9, 1.7, 'jelly', 'wood'),
    ],
    (x) => [
      ...sturdyFrame(x, 2.4, 0, 1.7, stone, stone),
      ...sturdyFrame(x, 2.4, 1.9, 1.7, 'jelly', 'wood'),
    ],
    [
      { x: -2.75, kind: 'helmet' },
      { x: -0.55, kind: 'helmet' },
      { x: 0.55, kind: 'helmet' },
      { x: 2.75, kind: 'helmet' },
      { x: -4.1, kind: 'shield' },
      { x: -3.4, kind: 'balloon', y: 8.4 },
      { x: 3.4, kind: 'balloon', y: 8.0 },
      { x: 0, kind: 'balloon', y: 8.8 },
      { x: -1.6, kind: 'balloon', y: 9.6 },
    ],
    (p) => {
      const f = p as FactoryParts;
      f.add(column(4.4, 0.4, [[stone, 1.4]], 3.8));
      f.add(column(4.4, 1.2, [[stone, 0.3]], 5.2));
      f.boulder(4.4, 5.5);
      f.zone(0, 8.8, 2.4);
      f.add(column(0, 1, [['tnt', 1]]));
    },
    () => new FactoryParts(),
  );

  // 146: the dynamite shack: three TNT crates in a row that chain, goblins on perches round them.
  const shack = new FactoryParts();
  shack.add(keep(-5.0, 1.8, [2.8, 2.8, 2.4], 'jelly', 'wood'));
  shack.add(column(-2.8, 1, [['tnt', 1]]));
  shack.add(column(-1.7, 1, [['tnt', 1]]));
  shack.add(column(-0.6, 1, [['tnt', 1]]));
  shack.add(perch(1.4, 4.2, 1.8, 'jelly', 'wood'));
  shack.add(perch(3.6, 3.4, 1.6, 'jelly', 'wood'));
  shack.add(tower(5.4, 1.4, [2.6, 2.2], stone, 'wood'));
  shack.zone(1.4, 8.2, 2.4);

  // 147: the sheriff's jail: a stone cell behind a stone wall, a glass window beside it.
  const jail = new FactoryParts();
  jail.add(wall(-5.0, 4));
  jail.add(sturdyFrame(-2.8, 2.4, 0, 2.1, stone, stone));
  jail.add(sturdyFrame(-2.8, 2.4, 2.3, 2.1, stone, stone));
  jail.add(pane(-1.0, 3.4));
  jail.add(perch(0.6, 3.8, 1.8, 'jelly', stone));
  jail.add(perch(2.9, 4.6, 1.8, 'jelly', 'wood'));
  jail.add(keep(5.0, 1.8, [2.6, 2.6], stone, 'wood'));
  jail.zone(2.9, 9.4, 2.4);

  // 148: the mesa rockslide: a stepped mesa, a boulder on a ledge and one at the head of a ramp.
  const mesa = new FactoryParts();
  mesa.add(tower(1.2, 2.0, [1.8, 1.8], stone, 'wood'));
  mesa.add(perch(-1.4, 3.6, 1.8, stone, 'wood'));
  mesa.boulder(-1.4, 3.8);
  mesa.headBoulder(mesa.ramp(-4.4, 3.0, 1.0));
  mesa.add(perch(3.6, 2.8, 1.6, stone, 'wood'));

  // 149: the ghost town gate: a hanging platform, a spring pad under it, a portal pair and a cart.
  const gate = new FactoryParts();
  gate.platform(-2.4, 3.2, 2.4, stone, gate.hook(-5.4, 5.7), gate.hook(0.6, 5.7));
  gate.add(perch(-4.4, 2.6, 1.2, stone, 'wood'));
  gate.add(perch(-0.4, 3.6, 1.2, stone, 'wood'));
  gate.add(perch(1.4, 3.0, 1.0, stone, 'wood'));
  gate.add(perch(5.6, 2.6, 1.2, stone, 'wood'));
  gate.mover(3.6, 7.0, 1.8, 'x', 0.6, 6);
  gate.pad(-2.4);
  gate.portal(-7.0, 7.6, 4.2, 9.8);

  // 150: the Outlaw King's Saloon: a stepped tower, the King on top, a boulder on a ledge.
  const saloon = new FactoryParts();
  saloon.add(sturdyFrame(0, 6.0, 0, 1.8, stone, stone));
  saloon.add(column(-1.5, 0.4, [['jelly', 1.8]]));
  saloon.add(column(1.5, 0.4, [['jelly', 1.8]]));
  saloon.add(sturdyFrame(0, 4.2, 2.0, 1.8, 'ice', stone));
  saloon.add(sturdyFrame(0, 2.2, 4.0, 1.8, 'glass', 'wood'));
  saloon.add(wall(-5.6, 3));
  saloon.add(column(-4.4, 1, [['tnt', 1]]));
  saloon.add(perch(4.8, 2.6, 1.6, 'jelly', 'wood'));
  saloon.boulder(-1.6, 4.0);
  saloon.zone(3.2, 8.4, 2.4);

  return [
    post.fort('Hitching Post', [
      { x: -4.0, kind: 'shield' },
      { x: -1.0, kind: 'shield' },
      { x: 2.0, kind: 'shield' },
      { x: 4.6, kind: 'shield' },
      { x: -2.8, kind: 'balloon', y: 7.6 },
      { x: 3.2, kind: 'balloon', y: 9.2 },
      { x: 0.5, kind: 'balloon', y: 9.8 },
    ]),
    store.fort('General Store', [
      { x: -4.4, kind: 'helmet' },
      { x: -0.8, kind: 'helmet' },
      { x: 2.0, kind: 'shield' },
      { x: 4.0, kind: 'helmet' },
      { x: 5.6, kind: 'helmet' },
      { x: -2.6, kind: 'balloon', y: 8.0 },
      { x: 2.0, kind: 'balloon', y: 9.0 },
      { x: 4.8, kind: 'balloon', y: 8.2 },
      { x: -4.4, kind: 'balloon', y: 9.8 },
    ]),
    water.fort('Water Tower', [
      { x: 0.0, kind: 'shield' },
      { x: 0.9, kind: 'helmet' },
      { x: -4.4, kind: 'helmet' },
      { x: -2.4, kind: 'helmet' },
      { x: 3.4, kind: 'shield' },
      { x: 5.4, kind: 'helmet' },
      { x: -3.4, kind: 'balloon', y: 7.4 },
      { x: 4.4, kind: 'balloon', y: 7.8 },
    ]),
    mine.fort('Mine Cart Track', [
      { x: -4.6, kind: 'helmet' },
      { x: -1.4, kind: 'shield' },
      { x: 2.6, kind: 'shield' },
      { x: 4.8, kind: 'shield' },
      { x: -2.8, kind: 'balloon', y: 7.2 },
      { x: 2.6, kind: 'balloon', y: 8.0 },
      { x: 0.8, kind: 'balloon', y: 8.6 },
      { x: -1.4, kind: 'balloon', y: 8.8 },
      { x: 4.8, kind: 'balloon', y: 8.0 },
    ]),
    canyon,
    shack.fort('Dynamite Shack', [
      { x: -5.0, kind: 'helmet' },
      { x: 1.4, kind: 'shield' },
      { x: 4.0, kind: 'shield' },
      { x: 5.4, kind: 'shield' },
      { x: -3.6, kind: 'balloon', y: 7.4 },
      { x: 1.4, kind: 'balloon', y: 8.2 },
      { x: 4.6, kind: 'balloon', y: 7.6 },
      { x: 0.6, kind: 'balloon', y: 10.2 },
      { x: 3.6, kind: 'balloon', y: 8.8 },
    ]),
    jail.fort("Sheriff's Jail", [
      { x: -2.8, kind: 'shield' },
      { x: 0.6, kind: 'shield' },
      { x: 2.9, kind: 'shield' },
      { x: 5.0, kind: 'shield' },
      { x: -2.8, kind: 'balloon', y: 8.2 },
      { x: 0.6, kind: 'balloon', y: 8.4 },
      { x: 2.9, kind: 'balloon', y: 9.4 },
      { x: 5.0, kind: 'balloon', y: 9.0 },
      { x: -5.0, kind: 'balloon', y: 7.4 },
    ]),
    mesa.fort('Mesa Rockslide', [
      { x: 0.7, kind: 'shield' },
      { x: 1.7, kind: 'helmet' },
      { x: 3.6, kind: 'helmet' },
      { x: 3.6, kind: 'balloon', y: 7.0 },
      { x: 3.6, kind: 'balloon', y: 9.2 },
      { x: 1.2, kind: 'balloon', y: 6.6 },
      { x: 1.2, kind: 'balloon', y: 8.8 },
      { x: -1.4, kind: 'balloon', y: 6.8 },
    ]),
    gate.fort('Ghost Town Gate', [
      { x: -2.4, kind: 'helmet' },
      { x: -4.4, kind: 'helmet' },
      { x: -0.4, kind: 'shield' },
      { x: 1.4, kind: 'helmet' },
      { x: 5.6, kind: 'helmet' },
      { x: 3.6, kind: 'helmet' },
      { x: 1.6, kind: 'balloon', y: 8.4 },
      { x: -3.4, kind: 'balloon', y: 8.8 },
      { x: 5.6, kind: 'balloon', y: 7.6 },
    ]),
    saloon.fort("Outlaw King's Saloon", [
      { x: 0, kind: 'king' },
      { x: 1.7, kind: 'shield' },
      { x: -2.55, kind: 'helmet' },
      { x: 4.8, kind: 'shield' },
      { x: 0.2, kind: 'balloon', y: 9.8 },
      { x: -3.0, kind: 'balloon', y: 8.4 },
      { x: 3.2, kind: 'balloon', y: 8.4 },
    ]),
  ];
};

/** The world's forts with the given tuning (the tuner tries others). */
export const buildWestForts = (tuning: Tuning[]): Fort[] => tunedForts(drawn(), tuning);

export const WEST_FORTS: Fort[] = buildWestForts(TUNING);
