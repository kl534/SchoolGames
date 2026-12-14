/** World 19, Dragon's Lair: forts 181 to 190 (the tenth, the Dragon King's Hoard, is the last fort: clearing it is the grand finish). */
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
  { shift: 0, raise: 0 },
  { shift: -0.2, raise: -0.6 },
  { shift: -1, raise: -0.6 },
  { shift: -0.2, raise: 0 },
  { shift: 0.2, raise: 0.6 },
  { shift: -0.6, raise: 1.2 },
  { shift: 1, raise: 0.6 },
  { shift: 1, raise: 0.6 },
  { shift: 0.2, raise: 0 },
  { shift: 1, raise: 0.6 },
];

/** The forts as drawn, before their tuning. */
const drawn = (): Fort[] => {
  // 181: the gold pile: a wall and a tower in front, jelly perches (heaps of coins), seven goblins.
  const pile = new DojoParts();
  pile.add(wall(-5.8, 4));
  pile.add(tower(-4.0, 2.0, [2.4, 2.4], stone, 'wood'));
  pile.add(perch(-1.0, 3.8, 1.8, jelly, 'wood'));
  pile.add(perch(2.0, 4.8, 1.8, jelly, 'wood'));
  pile.add(perch(4.6, 3.6, 1.6, jelly, 'wood'));
  pile.add(column(-2.5, 1, [['tnt', 1]]));
  pile.add(wall(-1.7, 3));

  // 182: the treasure tower: a tall keep with perches round it.
  const treasure = new DojoParts();
  treasure.add(pane(-5.4, 3.0));
  treasure.add(keep(-0.8, 1.4, [2.0, 2.0, 2.0, 2.0, 2.0], stone, 'wood'));
  treasure.add(column(-2.0, 0.4, [[jelly, 1.2]]));
  treasure.add(perch(1.0, 3.4, 1.2, stone, 'wood'));
  treasure.add(perch(3.2, 4.0, 1.4, stone, 'wood'));
  treasure.add(perch(5.2, 3.0, 1.0, stone, 'wood'));

  // 183: the dragon egg vault: ice posts and panes of glass round perches, TNT between them.
  const vault = new DojoParts();
  vault.add(pane(-4.9, 2.8));
  vault.add(perch(-3.4, 2.6, 1.6, 'ice', 'wood'));
  vault.add(pane(-1.9, 3.2));
  vault.add(perch(-0.5, 4.2, 1.6, stone, 'wood'));
  vault.add(column(1.3, 1, [['tnt', 1]]));
  vault.add(perch(2.7, 3.0, 1.6, stone, 'wood'));
  vault.add(perch(5.0, 3.0, 1.6, 'ice', 'wood'));
  vault.add(wall(-5.9, 3));

  // 184: the chain bridge: a rope bridge between two towers, a log swinging over it.
  const chain = bridge(
    'Chain Bridge',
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
    ],
    (p) => {
      p.add(column(4.4, 0.4, [[stone, 1.4]], 3.8));
      p.add(wall(-5.9, 3));
      (p as DojoParts).pendulum(0, 11.9, 2.4, 0.35, 3.2);
    },
    () => new DojoParts(),
  );

  // 185: the torch hall: TNT crates between perches, balloons over the torches.
  const hall = new DojoParts();
  hall.add(perch(-4.4, 3.0, 1.6, stone, 'wood'));
  hall.add(column(-2.8, 1, [['tnt', 1]]));
  hall.add(perch(-1.2, 4.6, 1.6, stone, 'wood'));
  hall.add(perch(1.4, 3.8, 1.6, jelly, 'wood'));
  hall.add(column(3.0, 1, [['tnt', 1]]));
  hall.add(perch(4.4, 4.8, 1.6, stone, 'wood'));
  hall.add(wall(-5.9, 3));

  // 186: the gem chute: a boulder at the head of a ramp, a belt of goblins over the perches.
  const chute = new DojoParts();
  chute.headBoulder(chute.ramp(-4.8, 2.6, 0.8));
  chute.add(wall(-3.2, 3));
  chute.add(perch(-2.4, 3.8, 1.6, stone, 'wood'));
  chute.add(perch(-0.4, 4.6, 1.4, stone, 'wood'));
  chute.add(column(1.0, 1, [['tnt', 1]]));
  chute.add(perch(2.4, 3.6, 1.2, stone, 'wood'));
  chute.mover(1.0, 6.4, 1.6, 'x', 0.5, 6);
  chute.belt(4.4, 3.6, 2.6, 'right', [{ goblin: 'plain' }, { goblin: 'helmet' }]);

  // 187: the bat roost: a platform hung from two ropes, a gravity zone over the perches.
  const roost = new DojoParts();
  roost.platform(-2.8, 4.0, 2.6, stone, roost.hook(-5.2, 7.0), roost.hook(-0.4, 7.0));
  roost.add(wall(0.2, 3));
  roost.add(perch(0.8, 3.8, 1.4, stone, 'wood'));
  roost.add(perch(2.8, 4.8, 1.4, stone, 'wood'));
  roost.add(perch(5.0, 3.2, 1.2, stone, 'wood'));
  roost.add(wall(-5.9, 3));
  roost.mover(4.0, 6.4, 1.6, 'x', 0.5, 6);
  roost.zone(3.0, 8.4, 2.4);

  // 188: the knight's graveyard: headstones with shield goblins, a platform sliding over them.
  const grave = new DojoParts();
  grave.add(perch(-4.6, 2.8, 1.4, stone, 'wood'));
  grave.add(perch(-2.2, 3.4, 1.4, stone, 'wood'));
  grave.add(column(-0.6, 1, [['tnt', 1]]));
  grave.add(perch(0.8, 3.0, 1.4, stone, 'wood'));
  grave.mover(3.0, 4.2, 1.8, 'x', 0.7, 6);
  grave.add(perch(5.2, 2.6, 1.2, stone, 'wood'));

  // 189: the dragon's gate: a ring to fly through, a spring pad, two logs, a TNT crate.
  const gate = new DojoParts();
  gate.pad(-5.0);
  gate.add(wall(-3.7, 3));
  gate.add(perch(-2.8, 3.8, 1.6, stone, 'wood'));
  gate.add(column(-1.2, 1, [['tnt', 1]]));
  gate.add(wall(-0.45, 3));
  gate.add(perch(0.6, 4.2, 1.6, jelly, 'wood'));
  gate.add(perch(3.0, 3.6, 1.4, stone, 'wood'));
  gate.add(perch(5.2, 3.0, 1.0, stone, 'wood'));
  gate.add(column(1.9, 0.4, [[stone, 2.2]]));
  gate.portal(-7.4, 7.6, -3.4, 10.0);
  gate.pendulum(0.8, 11.9, 1.8, 0.35, 3.0);
  gate.pendulum(4.2, 11.9, 1.8, 0.35, 3.4, 0.5);

  // 190: the Dragon King's hoard: a stepped tower, the King on top, a log over it and a belt.
  const king = new DojoParts();
  king.add(sturdyFrame(0, 6.0, 0, 1.8, stone, 'wood'));
  king.add(column(-1.5, 0.4, [[jelly, 1.8]]));
  king.add(column(1.5, 0.4, [[jelly, 1.8]]));
  king.add(sturdyFrame(0, 4.2, 2.0, 1.8, 'ice', stone));
  king.add(sturdyFrame(0, 2.2, 4.0, 1.8, 'glass', 'wood'));
  king.pad(-5.4);
  king.add(wall(-4.2, 3));
  king.add(column(3.7, 1, [['tnt', 1]]));
  king.belt(4.5, 2.6, 2.4, 'right', [{ goblin: 'helmet' }, { goblin: 'plain' }]);
  king.pendulum(-2.6, 11.8, 2.4, 0.3, 3.0);

  return [
    pile.fort('Gold Pile', [
      { x: -4.0, kind: 'shield' },
      { x: -1.0, kind: 'helmet' },
      { x: 2.0, kind: 'shield' },
      { x: 4.6, kind: 'helmet' },
      { x: -2.8, kind: 'balloon', y: 7.6 },
      { x: 3.2, kind: 'balloon', y: 9.2 },
      { x: 0.5, kind: 'balloon', y: 9.8 },
    ]),
    treasure.fort('Treasure Tower', [
      { x: -0.8, kind: 'shield' },
      { x: 1.0, kind: 'helmet' },
      { x: 3.2, kind: 'helmet' },
      { x: 5.2, kind: 'helmet' },
      { x: -4.2, kind: 'balloon', y: 6.4 },
      { x: 4.4, kind: 'balloon', y: 7.8 },
      { x: -2.4, kind: 'balloon', y: 8.4 },
    ]),
    vault.fort('Dragon Egg Vault', [
      { x: -3.4, kind: 'shield' },
      { x: -0.5, kind: 'shield' },
      { x: 2.7, kind: 'shield' },
      { x: 5.0, kind: 'shield' },
      { x: -2.0, kind: 'balloon', y: 7.2 },
      { x: 1.0, kind: 'balloon', y: 7.8 },
      { x: 3.6, kind: 'balloon', y: 7.4 },
    ]),
    chain,
    hall.fort('Torch Hall', [
      { x: -4.4, kind: 'shield' },
      { x: -1.2, kind: 'shield' },
      { x: 1.4, kind: 'shield' },
      { x: 4.4, kind: 'shield' },
      { x: -2.8, kind: 'balloon', y: 7.4 },
      { x: 0.2, kind: 'balloon', y: 8.4 },
      { x: 3.4, kind: 'balloon', y: 8.2 },
    ]),
    chute.fort('Gem Chute', [
      { x: -2.4, kind: 'shield' },
      { x: -0.4, kind: 'shield' },
      { x: 2.4, kind: 'shield' },
      { x: -1.2, kind: 'balloon', y: 7.4 },
      { x: 1.2, kind: 'balloon', y: 8.0 },
    ]),
    roost.fort('Bat Roost', [
      { x: -2.8, kind: 'shield' },
      { x: 0.8, kind: 'shield' },
      { x: 2.8, kind: 'shield' },
      { x: 5.0, kind: 'helmet' },
      { x: -1.4, kind: 'balloon', y: 8.4 },
      { x: 1.8, kind: 'balloon', y: 8.8 },
      { x: 4.0, kind: 'balloon', y: 8.8 },
    ]),
    grave.fort("Knight's Graveyard", [
      { x: -4.6, kind: 'shield' },
      { x: -2.2, kind: 'shield' },
      { x: 0.8, kind: 'shield' },
      { x: 5.2, kind: 'helmet' },
      { x: -3.2, kind: 'balloon', y: 7.4 },
      { x: 2.0, kind: 'balloon', y: 8.4 },
      { x: 4.2, kind: 'balloon', y: 8.0 },
    ]),
    gate.fort("Dragon's Gate", [
      { x: -2.8, kind: 'shield' },
      { x: 0.6, kind: 'shield' },
      { x: 3.0, kind: 'shield' },
      { x: 5.2, kind: 'helmet' },
      { x: -1.0, kind: 'balloon', y: 7.4 },
      { x: 2.0, kind: 'balloon', y: 7.6 },
      { x: 4.2, kind: 'balloon', y: 7.2 },
    ]),
    king.fort("Dragon King's Hoard", [
      { x: 0, kind: 'king' },
      { x: 1.7, kind: 'shield' },
      { x: -1.7, kind: 'helmet' },
      { x: -0.2, kind: 'balloon', y: 9.8 },
      { x: 5.4, kind: 'balloon', y: 8.4 },
    ]),
  ];
};

/** The world's forts with the given tuning (the tuner tries others). */
export const buildDragonForts = (tuning: Tuning[]): Fort[] => tunedForts(drawn(), tuning);

export const DRAGON_FORTS: Fort[] = buildDragonForts(TUNING);
