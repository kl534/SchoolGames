/** World 16, Ninja Dojo: forts 151 to 160 (the tenth, the Shogun King's Pagoda, is the last fort for now). */
import { tunedForts, type Tuning } from './tuning';
import { column } from './fort-column';
import type { BlockKind, Fort, GoblinSpec } from './forts';
import { bridge, pane } from './forts-candy';
import { FactoryParts } from './forts-factory';
import { keep, perch, sturdyFrame, tower } from './forts-moon';
import type { PendulumSpec } from './pendulums';

const stone: BlockKind = 'stone';

/** A thin stone wall of `n` metres, 0.5 m wide. */
const wall = (x: number, n: number) =>
  column(
    x,
    0.5,
    Array.from({ length: n }, (): [BlockKind, number] => [stone, 1]),
  );

/** Parts, and swinging logs (a hook in the air, a rope and a log). */
export class DojoParts extends FactoryParts {
  pendulums: PendulumSpec[] = [];

  /** A log on a rope of `length` from a hook at (x, y), swinging `amp` radians each way every `period` seconds. */
  pendulum(x: number, y: number, length: number, amp: number, period: number, phase = 0): void {
    this.pendulums.push({
      pivot: { x, y },
      length,
      amp,
      period,
      ...(phase ? { phase } : {}),
    });
  }

  override fort(name: string, goblins: GoblinSpec[]): Fort {
    const fort = super.fort(name, goblins);
    return this.pendulums.length ? { ...fort, pendulums: this.pendulums } : fort;
  }
}

/** Each fort's tuning, found with `npm run tune` (a fort's layout is chaotic: a hand's breadth either way decides how many rocks the sloppy player needs). */
export const TUNING: Tuning[] = [
  { shift: -0.1, raise: 0 },
  { shift: -0.6, raise: 0 },
  { shift: 0.6, raise: 0 },
  { shift: -0.6, raise: 0 },
  { shift: -0.6, raise: -0.6 },
  { shift: -1, raise: 0.6 },
  { shift: 0.6, raise: 1.2 },
  { shift: 1, raise: 0 },
  { shift: -0.4, raise: 0 },
  { shift: -1, raise: -0.3 },
];

/** The forts as drawn, before their tuning. */
const drawn = (): Fort[] => {
  // 151: a warm-up: a bamboo hut behind a stone wall, a tower, jelly perches, seven goblins.
  const hut = new DojoParts();
  hut.add(wall(-5.8, 4));
  hut.add(tower(-4.0, 2.0, [2.4, 2.4], stone, 'wood'));
  hut.add(perch(-1.0, 3.8, 1.8, 'jelly', 'wood'));
  hut.add(perch(2.0, 4.8, 1.8, 'jelly', 'wood'));
  hut.add(perch(4.6, 3.6, 1.6, 'jelly', 'wood'));
  hut.zone(3.2, 9.2, 2.4);
  hut.add(column(-2.5, 1, [['tnt', 1]]));

  // 152: the first log: a tall keep, a TNT crate, a tower and perches, and a log over the middle.
  const log = new DojoParts();
  log.add(keep(-4.4, 2.0, [2.4, 2.4, 2.4], stone, 'wood'));
  log.add(column(-2.6, 1, [['tnt', 1]]));
  log.add(tower(-0.8, 1.8, [2.2, 2.2], stone, 'wood'));
  log.add(perch(2.0, 4.4, 1.6, stone, 'wood'));
  log.add(perch(4.0, 3.4, 1.4, stone, 'wood'));
  log.add(perch(5.6, 4.0, 1.0, stone, 'wood'));
  log.pendulum(-0.4, 10.4, 3.0, 0.3, 3.4);

  // 153: the pagoda tower: a tank of planks on tall stilts, helmets on perches round it.
  const pagoda = new DojoParts();
  pagoda.add(keep(0.4, 2.6, [3.4, 3.4, 3.3], stone, 'wood'));
  pagoda.add(perch(-4.4, 2.8, 1.8, stone, 'wood'));
  pagoda.add(perch(-2.4, 3.6, 1.2, stone, 'wood'));
  pagoda.add(perch(3.4, 3.4, 1.6, stone, 'wood'));
  pagoda.add(perch(5.4, 2.4, 1.2, stone, 'wood'));

  // 154: two logs swinging out of step over a row of TNT crates and the goblins' perches.
  const twin = new DojoParts();
  twin.add(keep(-4.6, 2.4, [2.8, 2.8, 2.4], 'jelly', 'wood'));
  twin.add(column(-2.8, 1, [['tnt', 1]]));
  twin.add(column(-1.7, 1, [['tnt', 1]]));
  twin.add(column(-0.6, 1, [['tnt', 1]]));
  twin.add(perch(1.4, 4.2, 1.8, 'jelly', 'wood'));
  twin.add(perch(3.6, 3.4, 1.6, 'jelly', 'wood'));
  twin.add(tower(5.2, 1.4, [2.6, 2.2], stone, 'wood'));
  twin.pendulum(-1.7, 11.9, 2.0, 0.4, 3.0);
  twin.pendulum(3.0, 11.9, 2.0, 0.4, 3.0, 0.5);

  // 155: the paper wall: panes of rice paper (glass) before the cells and perches.
  const paper = new DojoParts();
  paper.add(wall(-5.0, 4));
  paper.add(sturdyFrame(-2.8, 2.4, 0, 2.1, stone, stone));
  paper.add(sturdyFrame(-2.8, 2.4, 2.3, 2.1, stone, stone));
  paper.add(pane(-1.0, 3.4));
  paper.add(perch(0.6, 3.8, 1.8, 'jelly', stone));
  paper.add(pane(1.8, 3.0));
  paper.add(perch(2.9, 4.6, 1.8, 'jelly', 'wood'));
  paper.add(keep(5.0, 1.8, [2.6, 2.6], stone, 'wood'));
  paper.zone(2.9, 9.4, 2.4);

  // 156: a rope bridge pass: a log swings over the planks between two towers.
  const pass = bridge(
    'Rope Bridge Pass',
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

  // 157: the lantern garden: balloons float over perches round a patch of low gravity.
  const garden = new DojoParts();
  garden.add(wall(-6.1, 4));
  garden.add(perch(-4.6, 3.0, 1.8, 'jelly', 'wood'));
  garden.add(tower(-1.4, 2.0, [2.2, 2.2], 'jelly', 'wood'));
  garden.add(column(0.7, 1, [['tnt', 1]]));
  garden.add(perch(2.6, 4.2, 1.6, 'jelly', 'wood'));
  garden.add(perch(4.8, 3.4, 1.4, 'jelly', 'wood'));
  garden.zone(0.8, 8.6, 2.4);

  // 158: the training yard: a log over the dummies, a sliding board and a spring pad.
  const yard = new DojoParts();
  yard.add(perch(-4.4, 2.6, 1.2, stone, 'wood'));
  yard.add(perch(-0.4, 3.6, 1.2, stone, 'wood'));
  yard.add(perch(1.4, 3.0, 1.0, stone, 'wood'));
  yard.add(perch(5.6, 2.6, 1.2, stone, 'wood'));
  yard.mover(3.6, 7.0, 1.8, 'x', 0.6, 6);
  yard.pad(-2.4);
  yard.pendulum(0.5, 11.8, 3.2, 0.3, 3.4);

  // 159: the shadow gate: two logs over the gate, a pair of portals and a TNT crate.
  const shadow = new DojoParts();
  shadow.add(wall(-5.4, 4));
  shadow.add(keep(-3.0, 2.4, [2.4, 2.4], stone, 'wood'));
  shadow.add(column(-1.0, 1, [['tnt', 1]]));
  shadow.add(perch(1.0, 4.2, 1.6, 'jelly', 'wood'));
  shadow.add(tower(3.6, 1.8, [2.2, 2.2], stone, 'wood'));
  shadow.add(perch(5.4, 3.4, 1.0, stone, 'wood'));
  shadow.portal(-7.2, 7.6, -4.4, 10.0);
  shadow.pendulum(-0.6, 11.9, 2.0, 0.35, 3.2);
  shadow.pendulum(3.4, 11.9, 2.0, 0.35, 3.2, 0.5);

  // 160: the Shogun King's pagoda: a stepped tower, the King on top, a log over it all.
  const shogun = new DojoParts();
  shogun.add(sturdyFrame(0, 6.0, 0, 1.8, stone, stone));
  shogun.add(column(-1.5, 0.4, [['jelly', 1.8]]));
  shogun.add(column(1.5, 0.4, [['jelly', 1.8]]));
  shogun.add(sturdyFrame(0, 4.2, 2.0, 1.8, 'ice', stone));
  shogun.add(sturdyFrame(0, 2.2, 4.0, 1.8, 'glass', 'wood'));
  shogun.add(wall(-5.6, 4));
  shogun.add(column(-4.4, 1, [['tnt', 1]]));
  shogun.add(perch(4.8, 2.6, 1.6, 'jelly', 'wood'));
  shogun.zone(3.2, 8.4, 2.4);
  shogun.pendulum(2.0, 11.8, 3.4, 0.3, 3.4);

  return [
    hut.fort('Bamboo Hut', [
      { x: -4.0, kind: 'shield' },
      { x: -1.0, kind: 'shield' },
      { x: 2.0, kind: 'shield' },
      { x: 4.6, kind: 'shield' },
      { x: -2.8, kind: 'balloon', y: 7.6 },
      { x: 3.2, kind: 'balloon', y: 9.2 },
      { x: 0.5, kind: 'balloon', y: 9.8 },
    ]),
    log.fort('Swinging Log', [
      { x: -4.4, kind: 'helmet' },
      { x: -0.8, kind: 'helmet' },
      { x: 2.0, kind: 'shield' },
      { x: 4.0, kind: 'helmet' },
      { x: 5.6, kind: 'helmet' },
      { x: -2.6, kind: 'balloon', y: 9.8 },
      { x: 2.0, kind: 'balloon', y: 9.4 },
      { x: 4.8, kind: 'balloon', y: 8.2 },
      { x: -4.4, kind: 'balloon', y: 10.2 },
    ]),
    pagoda.fort('Pagoda Tower', [
      { x: 0.0, kind: 'shield' },
      { x: 0.9, kind: 'helmet' },
      { x: -4.4, kind: 'helmet' },
      { x: -2.4, kind: 'helmet' },
      { x: 3.4, kind: 'shield' },
      { x: 5.4, kind: 'helmet' },
      { x: -3.4, kind: 'balloon', y: 7.4 },
      { x: 4.4, kind: 'balloon', y: 7.8 },
    ]),
    twin.fort('Twin Logs', [
      { x: -4.6, kind: 'helmet' },
      { x: 1.4, kind: 'shield' },
      { x: 3.6, kind: 'shield' },
      { x: 5.2, kind: 'shield' },
      { x: -2.4, kind: 'balloon', y: 6.6 },
      { x: 0.0, kind: 'balloon', y: 7.4 },
      { x: 2.4, kind: 'balloon', y: 6.8 },
      { x: 4.4, kind: 'balloon', y: 7.2 },
    ]),
    paper.fort('Paper Wall', [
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
    pass,
    garden.fort('Lantern Garden', [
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
    yard.fort('Training Yard', [
      { x: -4.4, kind: 'helmet' },
      { x: -0.4, kind: 'shield' },
      { x: 1.4, kind: 'helmet' },
      { x: 5.6, kind: 'helmet' },
      { x: 3.6, kind: 'helmet' },
      { x: -2.4, kind: 'balloon', y: 8.4 },
      { x: -3.4, kind: 'balloon', y: 9.8 },
      { x: 5.6, kind: 'balloon', y: 7.6 },
    ]),
    shadow.fort('Shadow Gate', [
      { x: -3.0, kind: 'helmet' },
      { x: 1.0, kind: 'shield' },
      { x: 3.6, kind: 'shield' },
      { x: 5.4, kind: 'shield' },
      { x: -4.8, kind: 'balloon', y: 7.2 },
      { x: -1.0, kind: 'balloon', y: 7.4 },
      { x: 1.0, kind: 'balloon', y: 7.6 },
      { x: 5.4, kind: 'balloon', y: 6.6 },
    ]),
    shogun.fort("Shogun King's Pagoda", [
      { x: 0, kind: 'king' },
      { x: 1.7, kind: 'shield' },
      { x: -2.55, kind: 'helmet' },
      { x: 4.8, kind: 'shield' },
      { x: -0.2, kind: 'balloon', y: 9.8 },
      { x: -3.0, kind: 'balloon', y: 8.4 },
      { x: 5.6, kind: 'balloon', y: 8.4 },
    ]),
  ];
};

/** The world's forts with the given tuning (the tuner tries others). */
export const buildDojoForts = (tuning: Tuning[]): Fort[] => tunedForts(drawn(), tuning);

export const DOJO_FORTS: Fort[] = buildDojoForts(TUNING);
