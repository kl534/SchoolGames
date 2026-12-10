/** World 8, Pirate Cove: forts 71 to 80 (the tenth, the Pirate King's Galleon, is the last fort). */
import { column, frame, tower } from './fort-column';
import type { BlockKind, BlockSpec, Fort } from './forts';
import { bridgeFort, Parts } from './forts-swamp';

/** A lone perch: a thin post and a plank on top, with room for one goblin (and a shield). */
const perch = (
  x: number,
  h: number,
  w = 1.8,
  post: BlockKind = 'stone',
  plank: BlockKind = 'stone',
): BlockSpec[] => [...column(x, 0.5, [[post, h]]), ...column(x, w, [[plank, 0.3]], h)];

/** A pane of glass: a thin upright sheet that shatters at a touch. */
const pane = (x: number, h: number, base = 0): BlockSpec[] => column(x, 0.4, [['glass', h]], base);

export const PIRATE_FORTS: Fort[] = (() => {
  // 71: a warm-up: a driftwood shack, plain goblins and helmets on wood.
  const shack = new Parts();
  shack.add(tower(-4.0, 2.2, [1.8, 1.8], 0, 'wood', 'wood'));
  shack.add(frame(-0.6, 2.0, 0, 2.2, 'wood', 'wood'));
  shack.add(perch(3.0, 3.2, 1.8, 'stone', 'wood'));

  // 72: the first shield goblins, on perches a lob can drop onto.
  const wall = new Parts();
  wall.add(perch(-4.2, 2.6, 1.8, 'stone', 'wood'));
  wall.add(perch(-1.0, 3.8, 1.8, 'stone', 'wood'));
  wall.add(frame(2.2, 2.0, 0, 2.0, 'wood', 'wood'));
  wall.add(perch(4.9, 3.2, 1.8, 'stone', 'wood'));

  // 73: a tall mast-like tower with a crow's nest, and a balloon.
  const nest = new Parts();
  nest.add(frame(-3.6, 2.0, 0, 2.2, 'stone', 'wood'));
  nest.add(perch(0.0, 3.4, 1.8, 'stone', 'wood'));
  nest.add(tower(3.8, 1.6, [2, 2, 2, 2], 0, 'wood', 'wood'));
  nest.add(column(3.8, 2.6, [['wood', 0.3]], 9.2));

  // 74: a long plank hung out over the sand on ropes, with goblins on it.
  const plank = new Parts();
  plank.add(frame(-4.2, 1.8, 0, 2.0, 'wood', 'wood'));
  plank.add(tower(4.0, 1.8, [2, 2], 0, 'stone', 'wood'));
  plank.add(perch(0.4, 1.9, 1.6, 'wood', 'wood'));
  plank.platform(-1.4, 3.8, 4.6, 'wood', plank.hook(-5.4, 6.7), plank.hook(2.2, 6.7));

  // 75: three TNT crates in a row, a stone tower on each side.
  const battery = new Parts();
  battery.add(tower(-5.1, 1.6, [1.8, 1.8, 1.8], 0, 'stone', 'wood'));
  battery.add(perch(-3.3, 2.0, 1.6, 'wood', 'wood'));
  battery.add(column(-1.0, 1, [['tnt', 1]]));
  battery.add(column(0.0, 1, [['tnt', 1]]));
  battery.add(column(1.0, 1, [['tnt', 1]]));
  battery.add(perch(3.3, 3.4, 1.6, 'wood', 'wood'));
  battery.add(tower(5.1, 1.6, [1.8, 1.8, 1.8], 0, 'stone', 'wood'));

  // 76: platforms hung from the rigging, balloons over them, a frame between.
  const rigging = new Parts();
  rigging.platform(-3.4, 4.0, 2.6, 'wood', rigging.hook(-5.6, 6.6), rigging.hook(-1.2, 6.6));
  rigging.platform(3.2, 4.8, 2.6, 'wood', rigging.hook(1.0, 7.4), rigging.hook(5.4, 7.4));
  rigging.add(perch(0, 3.4, 1.4, 'stone', 'wood'));

  // 77: glass panes in front of stone perches.
  const vault = new Parts();
  vault.add(pane(-4.8, 2.8));
  vault.add(perch(-3.4, 2.4));
  vault.add(pane(-2.0, 3.6));
  vault.add(perch(-0.6, 3.0, 1.8, 'stone', 'wood'));
  vault.add(pane(0.8, 3.0));
  vault.add(perch(2.2, 2.8));
  vault.add(pane(3.6, 2.4));
  vault.add(perch(5.0, 3.4, 1.8, 'stone', 'wood'));

  // 78: the lighthouse: the tallest tower, 11 m of stone.
  const light = new Parts();
  light.add(perch(-3.8, 2.2, 1.8, 'stone', 'wood'));
  light.add(perch(-0.2, 3.0, 1.8, 'stone', 'wood'));
  light.add(tower(4.2, 1.8, [2, 2, 2, 2, 1.5], 0, 'stone', 'stone'));

  // 79: the reef: two towers and a bridge, every element so far.
  const reef = bridgeFort(
    'Shipwreck Reef',
    (x) => [
      ...frame(x, 2.4, 0, 1.7, 'stone', 'stone'),
      ...frame(x, 2.4, 2.0, 1.7, 'glass', 'stone'),
      ...frame(x, 2.4, 4.0, 1.7, 'stone', 'wood'),
    ],
    (x) => [
      ...frame(x, 2.4, 0, 1.7, 'stone', 'stone'),
      ...frame(x, 2.4, 2.0, 1.7, 'ice', 'stone'),
      ...frame(x, 2.4, 4.0, 1.7, 'stone', 'wood'),
    ],
    [
      { x: -3.8, kind: 'shield' },
      { x: -1.65, kind: 'helmet' },
      { x: 0, kind: 'helmet' },
      { x: 3.9, kind: 'shield' },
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

  // 80: the galleon: a hull of planks, a mast with a crow's nest, the King on the deck.
  const galleon = new Parts();
  galleon.add(column(0, 6.4, [['wood', 0.3]]));
  for (const x of [-3.0, -1.0, 1.0, 3.0]) galleon.add(column(x, 0.4, [['wood', 1.4]], 0.3));
  galleon.add(column(0, 8.4, [['wood', 0.3]], 1.7));
  galleon.add(column(-3.8, 0.4, [['stone', 1.2]], 2.0));
  galleon.add(column(-3.8, 1.8, [['wood', 0.3]], 3.2));
  galleon.add(column(3.6, 0.4, [['stone', 0.9]], 2.0));
  galleon.add(column(3.6, 1.8, [['wood', 0.3]], 2.9));
  galleon.add(column(1.6, 0.4, [['wood', 3.4]], 2.0));
  galleon.add(column(1.6, 2.2, [['wood', 0.3]], 5.4));

  return [
    shack.fort('Driftwood Shack', [
      { x: -4.0 },
      { x: -0.6, kind: 'helmet' },
      { x: 3.0, kind: 'helmet' },
      { x: 5.4, kind: 'balloon', y: 5.0 },
    ]),
    wall.fort('Shield Wall', [
      { x: -4.2, kind: 'shield' },
      { x: -1.0, kind: 'shield' },
      { x: 2.2 },
      { x: 4.9, kind: 'helmet' },
    ]),
    nest.fort("Crow's Nest", [
      { x: -3.6, kind: 'shield' },
      { x: 0.0 },
      { x: 3.8, kind: 'helmet' },
      { x: -1.8, kind: 'balloon', y: 7.0 },
    ]),
    plank.fort('Plank Walk', [
      { x: -2.4, kind: 'shield' },
      { x: 0.4, kind: 'helmet' },
      { x: 4.0, kind: 'helmet' },
      { x: -4.2, kind: 'shield' },
      { x: 5.6, kind: 'balloon', y: 6.0 },
    ]),
    battery.fort('Cannon Battery', [
      { x: -5.1, kind: 'shield' },
      { x: -3.3, kind: 'helmet' },
      { x: 3.3, kind: 'helmet' },
      { x: 5.1, kind: 'shield' },
      { x: 0.0, kind: 'balloon', y: 4.3 },
    ]),
    rigging.fort('Rope Rigging', [
      { x: -3.4, kind: 'shield' },
      { x: 3.2, kind: 'helmet' },
      { x: 0.2, kind: 'shield' },
      { x: -3.4, kind: 'balloon', y: 7.9 },
      { x: 3.2, kind: 'balloon', y: 8.7 },
    ]),
    vault.fort('Treasure Vault', [
      { x: -3.4, kind: 'shield' },
      { x: -0.6, kind: 'shield' },
      { x: 2.2, kind: 'shield' },
      { x: 5.0, kind: 'helmet' },
      { x: -2.0, kind: 'balloon', y: 7.5 },
    ]),
    light.fort('Lighthouse', [
      { x: 4.4, kind: 'helmet' },
      { x: -0.2, kind: 'helmet' },
      { x: -3.6, kind: 'shield' },
      { x: 1.8, kind: 'balloon', y: 6.5 },
      { x: -2.0, kind: 'balloon', y: 7.5 },
    ]),
    reef,
    galleon.fort("Pirate King's Galleon", [
      { x: -1.2, kind: 'king' },
      { x: -3.7, kind: 'shield' },
      { x: 3.6, kind: 'shield' },
      { x: 0.3, kind: 'helmet' },
      { x: -2.5 },
      { x: 1.6, kind: 'helmet' },
      { x: -0.6, kind: 'balloon', y: 6.6 },
    ]),
  ];
})();
