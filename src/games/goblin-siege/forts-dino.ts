/** World 17, Dino Valley: forts 161 to 170 (the tenth, the Caveman King's Rock Fortress, is the last fort for now). */
import { tunedForts, type Tuning } from './tuning';
import { column } from './fort-column';
import type { BlockKind, Fort } from './forts';
import { bridge, pane } from './forts-candy';
import { DojoParts } from './forts-dojo';
import { keep, perch, sturdyFrame, tower } from './forts-moon';

const stone: BlockKind = 'stone';
const jelly: BlockKind = 'jelly';

/** A thin stone wall of `n` metres, 0.5 m wide. */
const wall = (x: number, n: number) =>
  column(
    x,
    0.5,
    Array.from({ length: n }, (): [BlockKind, number] => [stone, 1]),
  );

/** Each fort's tuning, found with `npm run tune` (a fort's layout is chaotic: a hand's breadth either way decides how many rocks the sloppy player needs). */
export const TUNING: Tuning[] = [
  { shift: -1, raise: -1.2 },
  { shift: -0.2, raise: 0.6 },
  { shift: 0, raise: 0 },
  { shift: 0.6, raise: -1.2 },
  { shift: 0, raise: 0 },
  { shift: 0.2, raise: -0.6 },
  { shift: 0, raise: 0 },
  { shift: 0, raise: 0 },
  { shift: -0.6, raise: -0.6 },
  { shift: 0.2, raise: 0.6 },
];

/** The forts as drawn, before their tuning. */
const drawn = (): Fort[] => {
  // 161: a warm-up: a cave mouth of stone, a tower, jelly perches, seven goblins.
  const cave = new DojoParts();
  cave.add(wall(-5.8, 4));
  cave.add(tower(-4.0, 2.0, [2.4, 2.4], stone, 'wood'));
  cave.add(perch(-1.0, 3.8, 1.8, jelly, 'wood'));
  cave.add(perch(2.0, 4.8, 1.8, jelly, 'wood'));
  cave.add(perch(4.6, 3.6, 1.6, jelly, 'wood'));
  cave.add(column(-2.5, 1, [['tnt', 1]]));

  // 162: the bone hut: a tall keep, a TNT crate, a tower and perches.
  const bone = new DojoParts();
  bone.add(tower(-4.2, 2.2, [2.2, 2.2], stone, 'wood'));
  bone.add(column(-2.4, 1, [['tnt', 1]]));
  bone.add(tower(-0.6, 2.0, [2.2, 2.2], stone, 'wood'));
  bone.add(perch(2.2, 4.4, 1.6, stone, 'wood'));
  bone.add(perch(4.0, 3.4, 1.4, stone, 'wood'));
  bone.add(perch(5.6, 4.0, 1.0, stone, 'wood'));

  // 163: the tar pit: jelly perches (the tar) round a TNT crate.
  const tar = new DojoParts();
  tar.add(wall(-6.1, 4));
  tar.add(perch(-4.4, 3.0, 1.8, jelly, 'wood'));
  tar.add(tower(-1.4, 2.0, [2.2, 2.2], jelly, 'wood'));
  tar.add(column(0.7, 1, [['tnt', 1]]));
  tar.add(perch(2.6, 4.2, 1.6, jelly, 'wood'));
  tar.add(perch(4.8, 3.4, 1.4, jelly, 'wood'));

  // 164: the boulder run: a boulder at the head of a ramp rolls into a tower and perches.
  const run = new DojoParts();
  run.headBoulder(run.ramp(-5.0, 2.6, 0.8));
  run.add(tower(-2.4, 1.8, [2.4, 2.4], stone, 'wood'));
  run.add(perch(-0.4, 3.0, 1.2, stone, 'wood'));
  run.add(perch(1.6, 3.8, 1.6, stone, 'wood'));
  run.add(tower(3.4, 1.6, [2.2, 2.2], stone, 'wood'));
  run.add(perch(5.0, 3.0, 1.2, stone, 'wood'));

  // 165: the vine swing: a log on a vine swings over the rope bridge between two towers.
  const vine = bridge(
    'Vine Swing',
    (x) => [
      ...sturdyFrame(x, 2.4, 0, 1.7, stone, 'wood'),
      ...sturdyFrame(x, 2.4, 1.9, 1.7, jelly, 'wood'),
    ],
    (x) => [
      ...sturdyFrame(x, 2.4, 0, 1.7, stone, 'wood'),
      ...sturdyFrame(x, 2.4, 1.9, 1.7, jelly, 'wood'),
    ],
    [
      { x: -2.75, kind: 'helmet' },
      { x: -0.55, kind: 'helmet' },
      { x: 0.55, kind: 'helmet' },
      { x: 2.75, kind: 'helmet' },
      { x: -4.1, kind: 'shield' },
      { x: -3.4, kind: 'balloon', y: 8.4 },
      { x: 3.4, kind: 'balloon', y: 8.0 },
      { x: -5.2, kind: 'balloon', y: 9.6 },
    ],
    (p) => {
      const f = p as DojoParts;
      f.add(column(4.4, 0.4, [[stone, 1.4]], 3.8));
      f.add(wall(-5.9, 3));
      f.add(column(0, 1, [['tnt', 1]]));
      f.pendulum(0, 10.6, 3.4, 0.35, 3.2);
    },
    () => new DojoParts(),
  );

  // 166: the nest tower: a tall keep with glass panes before the perches round it.
  const nest = new DojoParts();
  nest.add(pane(-5.4, 3.0));
  nest.add(keep(-0.8, 1.4, [2.0, 2.0, 2.0, 2.0, 2.0], stone, 'wood'));
  nest.add(perch(1.0, 3.4, 1.2, stone, 'wood'));

  // 167: the geyser springs: spring pads in front, a patch of low gravity over the perches.
  const geyser = new DojoParts();
  geyser.pad(-5.0);
  geyser.pad(-3.0);
  geyser.add(perch(-1.2, 3.4, 1.6, stone, 'wood'));
  geyser.add(perch(1.2, 4.4, 1.6, stone, 'wood'));
  geyser.add(perch(3.6, 3.8, 1.4, stone, 'wood'));
  geyser.add(perch(5.6, 3.0, 1.0, stone, 'wood'));
  geyser.zone(0.8, 8.2, 2.6);

  // 168: the stampede: two sliding boards carry goblins to and fro over the perches.
  const stampede = new DojoParts();
  stampede.mover(-4.4, 3.0, 1.8, 'x', 0.6, 6);
  stampede.add(perch(-0.4, 3.6, 1.2, stone, 'wood'));
  stampede.add(perch(1.4, 3.0, 1.0, stone, 'wood'));
  stampede.add(perch(5.2, 2.6, 1.2, stone, 'wood'));
  stampede.mover(3.6, 7.0, 1.8, 'x', 0.6, 6);
  stampede.add(column(-2.4, 1, [['tnt', 1]]));

  // 169: the meteor gate: a boulder on a ramp, two TNT crates, a log and a portal pair.
  const meteor = new DojoParts();
  meteor.headBoulder(meteor.ramp(-4.8, 2.6, 0.8));
  meteor.add(perch(-2.2, 3.4, 1.6, stone, 'wood'));
  meteor.add(column(-0.5, 1, [['tnt', 1]]));
  meteor.add(column(0.55, 1, [['tnt', 1]]));
  meteor.add(perch(1.8, 4.2, 1.6, jelly, 'wood'));
  meteor.add(perch(3.8, 3.8, 1.4, stone, 'wood'));
  meteor.add(perch(5.4, 3.0, 0.8, stone, 'wood'));
  meteor.portal(-7.4, 7.6, -4.0, 10.0);
  meteor.pendulum(0.6, 11.9, 2.0, 0.35, 3.2);

  // 170: the Caveman King's rock fortress: a stepped tower, the King on top, a boulder and a log.
  const king = new DojoParts();
  king.add(sturdyFrame(0, 6.0, 0, 1.8, stone, 'wood'));
  king.add(column(-1.5, 0.4, [[jelly, 1.8]]));
  king.add(column(1.5, 0.4, [[jelly, 1.8]]));
  king.add(sturdyFrame(0, 4.2, 2.0, 1.8, 'ice', stone));
  king.add(sturdyFrame(0, 2.2, 4.0, 1.8, 'glass', 'wood'));
  king.headBoulder(king.ramp(-4.9, 2.6, 0.8));
  king.add(column(3.7, 1, [['tnt', 1]]));
  king.add(perch(5.0, 2.6, 1.4, jelly, 'wood'));
  king.pendulum(2.0, 11.8, 3.4, 0.3, 3.4);

  return [
    cave.fort('Cave Shelter', [
      { x: -4.0, kind: 'shield' },
      { x: -1.0, kind: 'helmet' },
      { x: 2.0, kind: 'shield' },
      { x: 4.6, kind: 'helmet' },
      { x: -2.8, kind: 'balloon', y: 7.6 },
      { x: 3.2, kind: 'balloon', y: 9.2 },
      { x: 0.5, kind: 'balloon', y: 9.8 },
    ]),
    bone.fort('Bone Hut', [
      { x: -4.2, kind: 'helmet' },
      { x: -0.6, kind: 'helmet' },
      { x: 2.2, kind: 'shield' },
      { x: 4.0, kind: 'helmet' },
      { x: 5.6, kind: 'helmet' },
      { x: -2.4, kind: 'balloon', y: 9.4 },
      { x: 2.2, kind: 'balloon', y: 9.4 },
      { x: 1.0, kind: 'balloon', y: 8.4 },
    ]),
    tar.fort('Tar Pit', [
      { x: -4.4, kind: 'helmet' },
      { x: -1.4, kind: 'shield' },
      { x: 2.6, kind: 'shield' },
      { x: 4.8, kind: 'shield' },
      { x: -2.8, kind: 'balloon', y: 7.2 },
      { x: 0.8, kind: 'balloon', y: 8.6 },
      { x: -1.4, kind: 'balloon', y: 8.8 },
      { x: 4.8, kind: 'balloon', y: 8.0 },
    ]),
    run.fort('Boulder Rush', [
      { x: -2.4, kind: 'helmet' },
      { x: -0.4, kind: 'helmet' },
      { x: 1.6, kind: 'shield' },
      { x: 3.4, kind: 'helmet' },
      { x: 5.0, kind: 'helmet' },
      { x: -3.8, kind: 'balloon', y: 7.2 },
      { x: 0.6, kind: 'balloon', y: 7.4 },
      { x: 4.4, kind: 'balloon', y: 7.8 },
      { x: 2.6, kind: 'balloon', y: 8.8 },
    ]),
    vine,
    nest.fort('Nest Tower', [
      { x: -4.2, kind: 'balloon', y: 6.4 },
      { x: -0.8, kind: 'shield' },
      { x: 1.0, kind: 'balloon', y: 7.2 },
      { x: 4.4, kind: 'balloon', y: 7.6 },
      { x: 6.0, kind: 'balloon', y: 7.0 },
      { x: -2.4, kind: 'balloon', y: 8.4 },
      { x: 2.2, kind: 'balloon', y: 8.6 },
      { x: 3.2, kind: 'balloon', y: 7.4 },
    ]),
    geyser.fort('Geyser Springs', [
      { x: -1.2, kind: 'helmet' },
      { x: 1.2, kind: 'shield' },
      { x: 3.6, kind: 'helmet' },
      { x: 5.6, kind: 'helmet' },
      { x: -2.6, kind: 'balloon', y: 7.4 },
      { x: 1.2, kind: 'balloon', y: 8.8 },
      { x: 3.6, kind: 'balloon', y: 8.4 },
      { x: -1.2, kind: 'balloon', y: 7.6 },
    ]),
    stampede.fort('Stampede', [
      { x: -4.4, kind: 'helmet' },
      { x: -0.4, kind: 'shield' },
      { x: 1.4, kind: 'helmet' },
      { x: 5.2, kind: 'helmet' },
      { x: 3.6, kind: 'helmet' },
      { x: -2.4, kind: 'balloon', y: 8.4 },
      { x: -3.4, kind: 'balloon', y: 9.8 },
      { x: 5.6, kind: 'balloon', y: 7.6 },
    ]),
    meteor.fort('Meteor Gate', [
      { x: -2.2, kind: 'helmet' },
      { x: 1.8, kind: 'shield' },
      { x: 3.8, kind: 'helmet' },
      { x: 5.4, kind: 'helmet' },
      { x: -1.0, kind: 'balloon', y: 7.4 },
      { x: 2.6, kind: 'balloon', y: 8.0 },
      { x: 3.8, kind: 'balloon', y: 8.6 },
      { x: 5.4, kind: 'balloon', y: 7.4 },
    ]),
    king.fort("Caveman King's Rock Fortress", [
      { x: 0, kind: 'king' },
      { x: 1.7, kind: 'shield' },
      { x: -1.7, kind: 'helmet' },
      { x: 5.0, kind: 'shield' },
      { x: -0.2, kind: 'balloon', y: 9.8 },
      { x: -3.0, kind: 'balloon', y: 8.4 },
      { x: 5.4, kind: 'balloon', y: 8.4 },
    ]),
  ];
};

/** The world's forts with the given tuning (the tuner tries others). */
export const buildDinoForts = (tuning: Tuning[]): Fort[] => tunedForts(drawn(), tuning);

export const DINO_FORTS: Fort[] = buildDinoForts(TUNING);
