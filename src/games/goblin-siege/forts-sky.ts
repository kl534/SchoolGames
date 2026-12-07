/** World 6, Sky Castle: forts 51 to 60 (the tenth, the Cloud King's Sky Palace, is the last fort). */
import { column, frame, tower } from './fort-column';
import type { BlockKind, BlockSpec, Fort } from './forts';
import { bridgeFort, Parts } from './forts-swamp';

/** A lone perch: a thin marble post and a plank on top, with room for one goblin. */
const perch = (
  x: number,
  h: number,
  w = 1.8,
  post: BlockKind = 'stone',
  plank: BlockKind = 'stone',
): BlockSpec[] => [...column(x, 0.5, [[post, h]]), ...column(x, w, [[plank, 0.3]], h)];

export const SKY_FORTS: Fort[] = (() => {
  // 51: a warm-up: a marble and wood tower, a low frame with two goblins and a perch.
  const hut = new Parts();
  hut.add(tower(-3.2, 2.2, [1.8, 1.8], 0, 'stone', 'wood'));
  hut.add(frame(0.6, 2.0, 0, 2.0, 'stone', 'wood'));
  hut.add(perch(4.4, 3.0, 1.8, 'stone', 'wood'));

  // 52: the first bounce pad: a tall thin wall in front, a high perch behind it, a low perch and a
  // high balloon goblin (goblins in a valley, so no single flight reaches them all). Bounce
  // over the wall off the pad, or topple the wall.
  const hop = new Parts();
  hop.pad(-5.3);
  hop.add(
    column(-3.8, 0.5, [
      ['stone', 2.5],
      ['stone', 2.5],
    ]),
  );
  hop.add(perch(-1.0, 4.2));
  hop.add(perch(1.8, 1.6, 1.8, 'stone', 'wood'));

  // 53: a tall thin perch at the front, a low hung platform and two high balloon goblins.
  const windy = new Parts();
  windy.add(perch(-4.2, 5.6));
  windy.platform(0.6, 2.6, 2.4, 'wood', windy.hook(-1.0, 5.0), windy.hook(2.2, 5.0));

  // 54: a rope bridge between two marble towers, with a bounce pad under it.
  const rainbow = bridgeFort(
    'Rainbow Bridge',
    (x) => tower(x, 2.4, [1.5, 1.5], 0, 'stone', 'wood'),
    (x) => tower(x, 2.4, [1.5, 1.5], 0, 'stone', 'wood'),
    [{ x: -4.0 }, { x: -1.65 }, { x: 1.65 }, { x: 4.0, kind: 'helmet' }],
    (p) => p.pad(0),
  );

  // 55: the tallest single tower on the far side with a TNT crate on each side of its foot, a low
  // perch and a high hung platform in front of it.
  const thunder = new Parts();
  thunder.add(tower(4.2, 1.6, [1.9, 1.9, 1.9, 1.9, 1.5], 0, 'stone', 'wood'));
  thunder.add(column(2.7, 1, [['tnt', 1]]));
  thunder.add(column(5.5, 1, [['tnt', 1]]));
  thunder.add(perch(0.6, 1.8, 1.8, 'stone', 'wood'));
  thunder.platform(-3.4, 6.2, 2.4, 'stone', thunder.hook(-5.7, 8.6), thunder.hook(-1.0, 8.6));

  // 56: two hanging platforms, a perch and two balloon goblins.
  const kite = new Parts();
  kite.platform(-2.4, 3.2, 2.4, 'stone', kite.hook(-5.4, 5.7), kite.hook(0.6, 5.7));
  kite.platform(3.2, 5.6, 2.4, 'wood', kite.hook(0.6, 7.8), kite.hook(5.8, 7.8));

  // 57: three bounce pads between marble perches (high, low, high), helmets on the first three and a high balloon goblin.
  const bastion = new Parts();
  bastion.pad(-5.0);
  bastion.pad(-1.3);
  bastion.pad(1.7);
  bastion.add(perch(-2.8, 4.2));
  bastion.add(perch(0.2, 1.8, 1.8, 'stone', 'wood'));
  bastion.add(perch(3.2, 4.6));

  // 58: a spire of ice planks on the far side, a jelly bumper under a low perch, an ice perch and
  // two high balloon goblins, with a pad in front.
  const spire = new Parts();
  spire.pad(-5.0);
  spire.add(tower(4.0, 1.6, [1.9, 1.9, 1.9, 1.9, 1.5], 0, 'stone', 'ice'));
  spire.add(
    column(-1.6, 0.5, [
      ['jelly', 1.2],
      ['stone', 0.6],
    ]),
  );
  spire.add(column(-1.6, 1.8, [['wood', 0.3]], 1.8));
  spire.add(perch(0.8, 1.8, 1.8, 'ice'));

  // 59: the gate: two towers and a bridge, jelly, TNT, helmets, balloons and a pad.
  const storm = bridgeFort(
    'Storm Gate',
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
      p.add(column(-1.4, 1.2, [['jelly', 1.2]]));
      p.add(column(0, 1, [['tnt', 1]]));
      p.pad(1.4);
      p.platform(0, 7.6, 2.0, 'wood', p.hook(-5.4, 9.0), p.hook(5.4, 9.0));
    },
  );

  // 60: the Cloud King on a hung platform, two pads, tall perches (ice and marble), a jelly foot,
  // a TNT crate, helmets and balloons.
  const palace = new Parts();
  palace.add(perch(-4.2, 3.4, 1.8, 'ice'));
  palace.pad(-3.1);
  palace.add(perch(-1.7, 5.0));
  palace.add(column(-0.1, 1, [['tnt', 1]]));
  palace.pad(1.3);
  palace.add(
    column(2.8, 0.5, [
      ['jelly', 1.2],
      ['stone', 3.0],
    ]),
  );
  palace.add(column(2.8, 1.8, [['wood', 0.3]], 4.2));
  palace.add(perch(4.5, 5.8));
  palace.platform(0, 9.0, 2.4, 'wood', palace.hook(-5.7, 11.4), palace.hook(5.7, 11.4));

  return [
    hut.fort('Cloud Hut', [
      { x: -3.2 },
      { x: 0.6, kind: 'helmet' },
      { x: 4.4, kind: 'helmet' },
      { x: 2.5, kind: 'balloon', y: 5.2 },
    ]),
    hop.fort('Mushroom Hop', [
      { x: -1.0, kind: 'helmet' },
      { x: 1.8, kind: 'helmet' },
      { x: 4.8, kind: 'balloon', y: 7.5 },
    ]),
    windy.fort('Windy Perch', [
      { x: -4.2, kind: 'helmet' },
      { x: 0.6 },
      { x: 3.6, kind: 'balloon', y: 6.5 },
      { x: 5.6, kind: 'balloon', y: 8.0 },
    ]),
    rainbow,
    thunder.fort('Thunder Tower', [
      { x: 4.2, kind: 'helmet' },
      { x: -3.9, kind: 'helmet' },
      { x: -2.9 },
      { x: 0.6, kind: 'helmet' },
    ]),
    kite.fort('Kite Fort', [
      { x: -3.0 },
      { x: -1.8 },
      { x: 3.2 },
      { x: -4.6, kind: 'balloon', y: 4.2 },
      { x: 5.1, kind: 'balloon', y: 4.2 },
    ]),
    bastion.fort('Bounce Bastion', [
      { x: -2.8, kind: 'helmet' },
      { x: 0.2, kind: 'helmet' },
      { x: 3.2, kind: 'helmet' },
      { x: 5.5, kind: 'balloon', y: 8.0 },
    ]),
    spire.fort('Starlight Spire', [
      { x: 4.0, kind: 'helmet' },
      { x: -1.6, kind: 'helmet' },
      { x: 0.8 },
      { x: -4.2, kind: 'balloon', y: 7.5 },
      { x: 5.8, kind: 'balloon', y: 8.5 },
    ]),
    storm,
    palace.fort("Cloud King's Sky Palace", [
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
