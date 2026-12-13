/** World 14, Underwater Reef: forts 131 to 140 (the tenth, the Mer-King's Coral Palace, is the last fort for now). */
import { tunedForts, type Tuning } from './tuning';
import { column } from './fort-column';
import type { BlockKind, Fort } from './forts';
import { bridge, pane } from './forts-candy';
import { FactoryParts } from './forts-factory';
import { frame, keep, perch, sturdyFrame, tower } from './forts-moon';

const stone: BlockKind = 'stone';

/** Each fort's tuning, found with `npm run tune` (a fort's layout is chaotic: a hand's breadth either way decides how many rocks the sloppy player needs). */
export const TUNING: Tuning[] = [
  { shift: 0, raise: 0 },
  { shift: 0, raise: 0 },
  { shift: 0, raise: 0 },
  { shift: 0, raise: 0 },
  { shift: 0, raise: 0 },
  { shift: 0, raise: 0 },
  { shift: 0, raise: 0 },
  { shift: 0, raise: 0 },
  { shift: 0, raise: 0 },
  { shift: 0, raise: 0 },
];

/** The forts as drawn, before their tuning. */
const drawn = (): Fort[] => {
  // 131: a warm-up: a coral hut of stone and wood, five goblins.
  const hut = new FactoryParts();
  hut.add(tower(-4.4, 2.0, [1.8, 1.8], stone, 'wood'));
  hut.add(perch(-1.0, 2.6, 1.8, stone, 'wood'));
  hut.add(perch(2.0, 3.6, 1.8, stone, 'wood'));
  hut.add(perch(4.8, 2.4, 1.6, stone, 'wood'));

  // 132: a goblin floats in a bubble: a low gravity zone round a balloon goblin.
  const lift = new FactoryParts();
  lift.add(perch(-4.5, 3.0, 1.6, stone, 'wood'));
  lift.add(keep(-1.0, 2.0, [2.0, 2.0], stone, 'wood'));
  lift.add(perch(2.0, 2.4, 1.6, stone, 'wood'));
  lift.add(perch(5.0, 3.4, 1.6, stone, 'wood'));
  lift.zone(2.0, 6.4, 2.4);

  // 133: two thin tall towers like kelp, a perch between them.
  const kelp = new FactoryParts();
  kelp.add(keep(-3.4, 1.6, [1.9, 1.9, 1.9, 1.9, 1.9], stone, 'wood'));
  kelp.add(keep(2.8, 1.6, [1.9, 1.9, 1.9, 1.9], stone, 'wood'));
  kelp.add(perch(-0.2, 2.6, 1.4, stone, 'wood'));
  kelp.add(perch(5.8, 2.8, 1.2, stone, 'wood'));

  // 134: a rope bridge between two towers, jelly in the right one.
  const clam = bridge(
    'Clam Bridge',
    (x) => [
      ...sturdyFrame(x, 2.4, 0, 1.7, stone, stone),
      ...sturdyFrame(x, 2.4, 1.9, 1.7, stone, stone),
      ...sturdyFrame(x, 2.4, 3.8, 1.7, stone, 'wood'),
    ],
    (x) => [
      ...sturdyFrame(x, 2.4, 0, 1.7, stone, stone),
      ...sturdyFrame(x, 2.4, 1.9, 1.7, stone, stone),
      ...sturdyFrame(x, 2.4, 3.8, 1.7, 'jelly', 'wood'),
    ],
    [
      { x: -4.2, kind: 'helmet' },
      { x: 4.1, kind: 'helmet' },
      { x: -1.65, kind: 'plain' },
      { x: 1.65, kind: 'plain' },
      { x: -3.4, kind: 'balloon', y: 9.4 },
      { x: 3.4, kind: 'balloon', y: 8.8 },
    ],
    () => undefined,
    () => new FactoryParts(),
  );

  // 135: a broken hull of wood, powder kegs in the gap between stern and mast.
  const hull = new FactoryParts();
  hull.add(tower(-4.6, 2.2, [2.2, 2.0], 'wood', 'wood'));
  hull.add(column(-2.7, 1, [['tnt', 1]]));
  hull.add(column(-1.5, 1, [['tnt', 1]]));
  hull.add(perch(0.4, 4.0, 1.4, 'wood', 'wood'));
  hull.add(tower(3.6, 2.2, [1.6, 1.6], 'wood', 'wood'));
  hull.add(perch(5.6, 2.4, 1.2, stone, 'wood'));

  // 136: glass panes between perches, one perch topped with glass, a shield goblin.
  const grotto = new FactoryParts();
  grotto.add(pane(-5.0, 2.8));
  grotto.add(perch(-3.6, 2.6, 1.8, stone, 'wood'));
  grotto.add(pane(-2.2, 3.2));
  grotto.add(perch(-0.8, 3.8, 1.8, stone, 'wood'));
  grotto.add(pane(0.6, 3.0));
  grotto.add(perch(2.0, 3.0, 1.8, stone, 'glass'));
  grotto.add(pane(3.6, 2.8));
  grotto.add(perch(5.0, 2.4, 1.6, stone, 'wood'));

  // 137: the current: a belt carries two goblins to a stop at the edge of a drop, in a bubble zone.
  const slide = new FactoryParts();
  slide.add(perch(-5.0, 3.0, 1.4, stone, 'wood'));
  slide.add(perch(-2.8, 4.2, 1.4, stone, 'wood'));
  slide.add(perch(-0.6, 3.0, 1.4, stone, 'wood'));
  slide.add(perch(1.6, 4.4, 1.4, stone, 'wood'));
  slide.belt(4.8, 3.4, 2.4, 'right', [{ goblin: 'plain' }, { goblin: 'helmet' }]);
  slide.zone(-1.4, 7.0, 2.4);

  // 138: jelly perches, a sliding platform and two balloons drifting like jellyfish.
  const drift = new FactoryParts();
  drift.mover(-4.6, 3.0, 1.8, 'x', 0.5, 6);
  drift.add(perch(-2.2, 3.4, 1.6, 'jelly', 'wood'));
  drift.add(perch(2.6, 3.0, 1.6, 'jelly', 'wood'));
  drift.add(perch(5.0, 4.0, 1.2, stone, 'wood'));

  // 139: the trench gate: a hanging platform, a spring pad under it, a portal pair and a bubble.
  const gate = new FactoryParts();
  gate.platform(-2.4, 3.2, 2.4, stone, gate.hook(-5.4, 5.7), gate.hook(0.6, 5.7));
  gate.add(perch(-4.4, 2.6, 1.2, stone, 'wood'));
  gate.add(perch(-0.4, 4.4, 1.2, stone, 'wood'));
  gate.add(perch(3.2, 3.4, 1.6, stone, 'wood'));
  gate.add(perch(5.4, 2.6, 1.2, stone, 'wood'));
  gate.pad(-2.4);
  gate.portal(-7.0, 7.6, 4.2, 9.8);
  gate.zone(1.6, 8.4, 2.4);

  // 140: the Mer-King's Coral Palace: a stepped tower, the King on top, a bubble round a balloon.
  const palace = new FactoryParts();
  palace.add(frame(0, 6.0, 0, 1.8, stone, stone));
  palace.add(column(0, 0.4, [['jelly', 1.8]]));
  palace.add(sturdyFrame(0, 4.2, 2.0, 1.8, 'ice', stone));
  palace.add(sturdyFrame(0, 2.2, 4.0, 1.8, 'glass', 'wood'));
  palace.add(column(-4.6, 1, [['tnt', 1]]));
  palace.add(perch(4.6, 2.6, 1.6, stone, 'wood'));
  palace.zone(3.2, 8.4, 2.4);

  return [
    hut.fort('Coral Hut', [
      { x: -4.4, kind: 'helmet' },
      { x: -1.0, kind: 'helmet' },
      { x: 2.0, kind: 'helmet' },
      { x: 4.8, kind: 'helmet' },
      { x: -2.8, kind: 'balloon', y: 6.0 },
    ]),
    lift.fort('Bubble Lift', [
      { x: -4.5, kind: 'helmet' },
      { x: -1.0, kind: 'helmet' },
      { x: 2.0, kind: 'helmet' },
      { x: 5.0, kind: 'helmet' },
      { x: 2.0, kind: 'balloon', y: 6.4 },
    ]),
    kelp.fort('Kelp Towers', [
      { x: -3.4, kind: 'helmet' },
      { x: 2.8, kind: 'helmet' },
      { x: -0.2, kind: 'plain' },
      { x: 5.8, kind: 'plain' },
      { x: 0.8, kind: 'balloon', y: 8.0 },
    ]),
    clam,
    hull.fort('Shipwreck Hull', [
      { x: -4.6, kind: 'helmet' },
      { x: 0.4, kind: 'helmet' },
      { x: 3.6, kind: 'helmet' },
      { x: 5.6, kind: 'plain' },
      { x: -2.1, kind: 'balloon', y: 7.0 },
    ]),
    grotto.fort('Sea Glass Grotto', [
      { x: -3.6, kind: 'helmet' },
      { x: -0.8, kind: 'shield' },
      { x: 2.0, kind: 'helmet' },
      { x: 5.0, kind: 'helmet' },
      { x: -2.2, kind: 'balloon', y: 7.0 },
      { x: 3.6, kind: 'balloon', y: 6.6 },
    ]),
    slide.fort('Current Slide', [
      { x: -5.0, kind: 'helmet' },
      { x: -2.8, kind: 'helmet' },
      { x: -0.6, kind: 'helmet' },
      { x: 1.6, kind: 'helmet' },
    ]),
    drift.fort('Jellyfish Drift', [
      { x: -4.6, kind: 'helmet' },
      { x: -2.2, kind: 'helmet' },
      { x: 2.6, kind: 'helmet' },
      { x: 5.0, kind: 'helmet' },
      { x: 0.2, kind: 'balloon', y: 8.0 },
      { x: -3.6, kind: 'balloon', y: 7.8 },
    ]),
    gate.fort('Trench Gate', [
      { x: -2.4, kind: 'helmet' },
      { x: -4.4, kind: 'helmet' },
      { x: -0.4, kind: 'helmet' },
      { x: 3.2, kind: 'helmet' },
      { x: 5.4, kind: 'helmet' },
      { x: 1.6, kind: 'balloon', y: 8.4 },
    ]),
    palace.fort("Mer-King's Coral Palace", [
      { x: 0, kind: 'king' },
      { x: 1.55, kind: 'helmet' },
      { x: -1.55, kind: 'helmet' },
      { x: -2.55, kind: 'helmet' },
      { x: 4.6, kind: 'shield' },
      { x: -3.0, kind: 'balloon', y: 8.4 },
      { x: 3.2, kind: 'balloon', y: 8.4 },
    ]),
  ];
};

/** The world's forts with the given tuning (the tuner tries others). */
export const buildReefForts = (tuning: Tuning[]): Fort[] => tunedForts(drawn(), tuning);

export const REEF_FORTS: Fort[] = buildReefForts(TUNING);
