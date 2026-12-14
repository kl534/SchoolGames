/** World 18, Circus Big Top: forts 171 to 180 (the tenth, the Ringmaster King's Big Top, is the last fort for now). */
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
  { shift: 0.2, raise: 0 },
  { shift: -0.6, raise: 1.2 },
  { shift: 0.7, raise: 0 },
  { shift: -1, raise: -0.6 },
  { shift: 0.6, raise: 0.6 },
  { shift: 0, raise: 0 },
  { shift: -0.2, raise: 0 },
  { shift: 0, raise: 0 },
  { shift: 0.6, raise: -1.2 },
];

/** The forts as drawn, before their tuning. */
const drawn = (): Fort[] => {
  // 171: the ticket booth: a wall, a booth tower, jelly perches (the cushions), seven goblins.
  const booth = new DojoParts();
  booth.add(wall(-5.8, 4));
  booth.add(tower(-4.0, 2.0, [2.4, 2.4], stone, 'wood'));
  booth.add(perch(-1.0, 3.8, 1.8, jelly, 'wood'));
  booth.add(perch(2.0, 4.8, 1.8, jelly, 'wood'));
  booth.add(perch(4.6, 3.6, 1.6, jelly, 'wood'));
  booth.add(column(-2.5, 1, [['tnt', 1]]));
  booth.add(wall(-1.7, 3));

  // 172: the trapeze: two bars swing out of step over a keep, TNT crates and perches.
  const trapeze = new DojoParts();
  trapeze.add(keep(-4.6, 2.4, [2.8, 2.8, 2.4], jelly, 'wood'));
  trapeze.add(column(-2.8, 1, [['tnt', 1]]));
  trapeze.add(column(-1.7, 1, [['tnt', 1]]));
  trapeze.add(perch(1.4, 4.2, 1.8, jelly, 'wood'));
  trapeze.add(perch(3.6, 3.4, 1.6, jelly, 'wood'));
  trapeze.add(tower(5.2, 1.4, [2.6, 2.2], stone, 'wood'));
  trapeze.pendulum(-1.7, 11.9, 2.0, 0.4, 3.0);
  trapeze.pendulum(3.0, 11.9, 2.0, 0.4, 3.0, 0.5);

  // 173: the trampoline act: two spring pads in front, perches behind them.
  const trampoline = new DojoParts();
  trampoline.pad(-5.0);
  trampoline.pad(-3.0);
  trampoline.add(perch(-1.2, 3.4, 1.6, stone, 'wood'));
  trampoline.add(perch(1.2, 4.4, 1.6, stone, 'wood'));
  trampoline.add(perch(3.6, 3.8, 1.4, stone, 'wood'));
  trampoline.add(perch(5.6, 3.0, 1.0, stone, 'wood'));
  trampoline.add(column(-0.1, 1, [['tnt', 1]]));
  trampoline.add(column(2.45, 0.4, [[stone, 2.4]]));

  // 174: the tightrope: a rope bridge between two towers, goblins along it.
  const rope = bridge(
    'Tightrope',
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
      p.add(column(4.4, 0.4, [[stone, 1.4]], 3.8));
      p.add(wall(-5.9, 3));
      p.add(column(0, 1, [['tnt', 1]]));
    },
    () => new DojoParts(),
  );

  // 175: the juggling tower: a tall keep with jelly storeys, perches round it.
  const juggle = new DojoParts();
  juggle.add(pane(-5.4, 3.0));
  juggle.add(keep(-0.8, 1.4, [2.0, 2.0, 2.0, 2.0, 2.0], stone, 'wood'));
  juggle.add(column(-2.0, 0.4, [[jelly, 1.2]]));
  juggle.add(perch(1.0, 3.4, 1.2, stone, 'wood'));
  juggle.add(perch(3.2, 4.0, 1.4, stone, 'wood'));
  juggle.add(perch(5.2, 3.0, 1.0, stone, 'wood'));

  // 176: the human cannonball: a ring to fly through, a TNT crate and perches.
  const cannon = new DojoParts();
  cannon.add(perch(-2.2, 3.4, 1.6, stone, 'wood'));
  cannon.add(column(-0.5, 1, [['tnt', 1]]));
  cannon.add(perch(1.8, 4.2, 1.6, jelly, 'wood'));
  cannon.add(perch(3.8, 3.8, 1.4, stone, 'wood'));
  cannon.add(perch(5.4, 3.0, 0.8, stone, 'wood'));
  cannon.add(wall(-5.6, 3));
  cannon.add(column(0.6, 0.4, [[stone, 2.2]]));
  cannon.portal(-7.4, 7.6, -4.0, 10.0);

  // 177: the merry-go-round: two sliding boards carry goblins to and fro over the perches.
  const carousel = new DojoParts();
  carousel.mover(-4.4, 3.0, 1.8, 'x', 0.6, 6);
  carousel.add(perch(-0.4, 3.6, 1.2, stone, 'wood'));
  carousel.add(perch(1.4, 3.0, 1.0, stone, 'wood'));
  carousel.add(perch(5.2, 2.6, 1.2, stone, 'wood'));
  carousel.mover(3.6, 7.0, 1.8, 'x', 0.6, 6);
  carousel.add(column(-2.4, 1, [['tnt', 1]]));

  // 178: the hall of mirrors: glass panes between perches, shield goblins.
  const mirrors = new DojoParts();
  mirrors.add(pane(-4.4, 2.8));
  mirrors.add(perch(-3.2, 2.6, 1.6, stone, 'wood'));
  mirrors.add(pane(-1.8, 3.2));
  mirrors.add(perch(-0.4, 3.8, 1.6, stone, 'wood'));
  mirrors.add(pane(1.0, 3.0));
  mirrors.add(perch(2.4, 3.0, 1.6, stone, 'wood'));
  mirrors.add(perch(4.8, 2.4, 1.6, stone, 'wood'));

  // 179: the centre ring: a belt of goblins, a spring pad, a trapeze over the perches.
  const ring = new DojoParts();
  ring.pad(-5.0);
  ring.add(perch(-3.0, 3.6, 1.6, stone, 'wood'));
  ring.add(perch(-1.0, 3.0, 1.4, stone, 'wood'));
  ring.add(column(0.3, 1, [['tnt', 1]]));
  ring.add(column(-1.95, 0.4, [[stone, 2.4]]));
  ring.add(perch(1.4, 4.4, 1.2, stone, 'wood'));
  ring.belt(4.8, 3.2, 2.6, 'right', [{ goblin: 'plain' }, { goblin: 'helmet' }]);
  ring.pendulum(-0.6, 11.9, 2.0, 0.35, 3.2);

  // 180: the Ringmaster King's big top: a stepped tower, the King on top, trapezes over it.
  const king = new DojoParts();
  king.add(sturdyFrame(0, 6.0, 0, 1.8, stone, 'wood'));
  king.add(column(-1.5, 0.4, [[jelly, 1.8]]));
  king.add(column(1.5, 0.4, [[jelly, 1.8]]));
  king.add(sturdyFrame(0, 4.2, 2.0, 1.8, 'ice', stone));
  king.add(sturdyFrame(0, 2.2, 4.0, 1.8, 'glass', 'wood'));
  king.pad(-5.4);
  king.add(column(3.7, 1, [['tnt', 1]]));
  king.add(perch(5.0, 2.6, 1.4, jelly, 'wood'));
  king.pendulum(-2.6, 11.8, 2.4, 0.3, 3.0);
  king.pendulum(2.4, 11.8, 3.2, 0.3, 3.4, 0.5);

  return [
    booth.fort('Ticket Booth', [
      { x: -4.0, kind: 'shield' },
      { x: -1.0, kind: 'helmet' },
      { x: 2.0, kind: 'shield' },
      { x: 4.6, kind: 'helmet' },
      { x: -2.8, kind: 'balloon', y: 7.6 },
      { x: 3.2, kind: 'balloon', y: 9.2 },
      { x: 0.5, kind: 'balloon', y: 9.8 },
    ]),
    trapeze.fort('Trapeze', [
      { x: -4.6, kind: 'helmet' },
      { x: 1.4, kind: 'helmet' },
      { x: 3.6, kind: 'shield' },
      { x: 5.2, kind: 'helmet' },
      { x: -2.4, kind: 'balloon', y: 7.2 },
      { x: 2.2, kind: 'balloon', y: 6.6 },
      { x: 0.4, kind: 'balloon', y: 6.8 },
    ]),
    trampoline.fort('Trampoline Act', [
      { x: -1.2, kind: 'helmet' },
      { x: 1.2, kind: 'shield' },
      { x: 3.6, kind: 'helmet' },
      { x: 5.6, kind: 'helmet' },
      { x: -2.6, kind: 'balloon', y: 7.4 },
      { x: 1.2, kind: 'balloon', y: 8.8 },
      { x: 3.6, kind: 'balloon', y: 8.4 },
    ]),
    rope,
    juggle.fort('Juggling Tower', [
      { x: -4.2, kind: 'balloon', y: 6.4 },
      { x: -0.8, kind: 'shield' },
      { x: 1.0, kind: 'helmet' },
      { x: 3.2, kind: 'helmet' },
      { x: 5.2, kind: 'helmet' },
      { x: 4.4, kind: 'balloon', y: 7.8 },
      { x: -2.4, kind: 'balloon', y: 8.4 },
      { x: 2.2, kind: 'balloon', y: 8.6 },
    ]),
    cannon.fort('Human Cannonball', [
      { x: -2.2, kind: 'helmet' },
      { x: 1.8, kind: 'shield' },
      { x: 3.8, kind: 'helmet' },
      { x: 5.4, kind: 'helmet' },
      { x: -1.0, kind: 'balloon', y: 7.4 },
      { x: 2.6, kind: 'balloon', y: 8.0 },
      { x: 3.8, kind: 'balloon', y: 8.6 },
    ]),
    carousel.fort('Merry-Go-Round', [
      { x: -4.4, kind: 'helmet' },
      { x: -0.4, kind: 'shield' },
      { x: 1.4, kind: 'helmet' },
      { x: 5.2, kind: 'helmet' },
      { x: 3.6, kind: 'helmet' },
      { x: -2.4, kind: 'balloon', y: 8.4 },
      { x: -3.4, kind: 'balloon', y: 9.8 },
      { x: 5.6, kind: 'balloon', y: 7.6 },
    ]),
    mirrors.fort('Hall of Mirrors', [
      { x: -3.2, kind: 'shield' },
      { x: -0.4, kind: 'helmet' },
      { x: 2.4, kind: 'helmet' },
      { x: 4.8, kind: 'helmet' },
      { x: -2.0, kind: 'balloon', y: 7.2 },
      { x: 1.0, kind: 'balloon', y: 7.8 },
      { x: 3.6, kind: 'balloon', y: 7.4 },
    ]),
    ring.fort('Center Ring', [
      { x: -3.0, kind: 'helmet' },
      { x: -1.0, kind: 'shield' },
      { x: 1.4, kind: 'helmet' },
      { x: -2.0, kind: 'balloon', y: 7.4 },
      { x: 2.6, kind: 'balloon', y: 8.4 },
      { x: 4.6, kind: 'balloon', y: 7.8 },
    ]),
    king.fort("Ringmaster King's Big Top", [
      { x: 0, kind: 'king' },
      { x: 1.7, kind: 'shield' },
      { x: -1.7, kind: 'helmet' },
      { x: 5.0, kind: 'shield' },
      { x: -0.2, kind: 'balloon', y: 9.8 },
      { x: -5.4, kind: 'balloon', y: 9.6 },
      { x: 5.4, kind: 'balloon', y: 8.4 },
    ]),
  ];
};

/** The world's forts with the given tuning (the tuner tries others). */
export const buildCircusForts = (tuning: Tuning[]): Fort[] => tunedForts(drawn(), tuning);

export const CIRCUS_FORTS: Fort[] = buildCircusForts(TUNING);
