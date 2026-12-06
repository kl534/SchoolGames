/** World 3, Desert Dunes: forts 21 to 30 (the tenth, the Sand King's Pyramid, is the world fort). */
import { column } from './fort-column';
import type { Fort } from './forts';

export const DESERT_FORTS: Fort[] = [
  {
    // A palm-post hut: three wooden posts on sandstone feet hold a wooden roof with a goblin each.
    name: 'Sand Hut',
    blocks: [
      ...column(-2.2, 1.0, [
        ['stone', 0.5],
        ['wood', 1.5],
        ['wood', 1.5],
        ['wood', 1.5],
      ]),
      ...column(0, 1.0, [
        ['stone', 0.5],
        ['wood', 1.5],
        ['wood', 1.5],
        ['wood', 1.5],
      ]),
      ...column(2.2, 1.0, [
        ['stone', 0.5],
        ['wood', 1.5],
        ['wood', 1.5],
        ['wood', 1.5],
      ]),
      ...column(0, 5.8, [['wood', 0.4]], 5.0),
    ],
    goblins: [{ x: -2.0 }, { x: 0 }, { x: 2.0 }],
  },
  {
    // The first jelly: a jelly block in front of four towers; a rock that lands on it bounces on
    // into the fort.
    name: 'Cactus Corral',
    blocks: [
      ...column(-3.2, 1.6, [['jelly', 1.2]]),
      ...column(-0.8, 1.2, [
        ['wood', 1.5],
        ['wood', 1.5],
        ['wood', 1.5],
        ['wood', 1.5],
      ]),
      ...column(1.2, 1.2, [
        ['wood', 1.5],
        ['stone', 1.5],
        ['wood', 1.5],
        ['wood', 1.5],
      ]),
      ...column(3.2, 1.2, [
        ['stone', 1.5],
        ['stone', 1.5],
        ['stone', 1.5],
      ]),
      ...column(5.0, 1.2, [
        ['wood', 1.5],
        ['wood', 1.5],
      ]),
    ],
    goblins: [{ x: -0.8 }, { x: 1.2 }, { x: 3.2 }, { x: 5.0 }],
  },
  {
    // A tall jelly wall in front (the rock bounces off it, so it must go over) and three towers
    // behind it with a goblin on each.
    name: 'Jelly Wall',
    blocks: [
      ...column(-2.8, 1.4, [['jelly', 4.0]]),
      ...column(0, 1.4, [
        ['stone', 1.5],
        ['wood', 1.5],
        ['wood', 1.5],
        ['wood', 0.5],
      ]),
      ...column(2.2, 1.4, [
        ['stone', 1.5],
        ['wood', 1.5],
        ['wood', 1.5],
        ['wood', 0.5],
      ]),
      ...column(4.4, 1.4, [
        ['stone', 1.5],
        ['stone', 1.5],
        ['wood', 1.5],
      ]),
    ],
    goblins: [{ x: 0 }, { x: 2.2 }, { x: 4.4 }],
  },
  {
    // A tall tower between two low posts with a TNT crate beside it, and a balloon goblin floating
    // over the gap on the other side.
    name: 'Oasis Tower',
    blocks: [
      ...column(0, 1.6, [
        ['stone', 1.5],
        ['wood', 1.5],
        ['wood', 1.5],
        ['wood', 1.5],
      ]),
      ...column(-2.6, 1.2, [
        ['wood', 1.5],
        ['wood', 1.5],
      ]),
      ...column(2.6, 1.2, [
        ['wood', 1.5],
        ['wood', 1.5],
      ]),
      ...column(1.3, 1, [['tnt', 1]]),
    ],
    goblins: [{ x: 0 }, { x: -2.6 }, { x: 2.6 }, { x: -1.4, kind: 'balloon', y: 5.6 }],
  },
  {
    // A wide stone arch: two pillars and a lintel with a capstone, a helmeted goblin on each end.
    name: 'Sandstone Arch',
    blocks: [
      ...column(-3.2, 1.6, [
        ['stone', 1.5],
        ['stone', 1.5],
        ['stone', 1.5],
      ]),
      ...column(3.2, 1.6, [
        ['stone', 1.5],
        ['stone', 1.5],
        ['stone', 1.5],
      ]),
      ...column(0, 8.0, [['stone', 1.0]], 4.5),
      ...column(0, 2.0, [['wood', 1.0]], 5.5),
    ],
    goblins: [
      { x: -3.0, kind: 'helmet' },
      { x: 3.0, kind: 'helmet' },
      { x: -1.5 },
      { x: 1.5 },
      { x: 0 },
    ],
  },
  {
    // Market stalls: an awning on two posts with a stone block and a goblin on it, a jelly cube on
    // each side of that, TNT underneath, a third jelly behind and a goblin on a wooden step in front.
    name: 'Bouncy Bazaar',
    blocks: [
      ...column(-3.6, 1.2, [
        ['wood', 1.5],
        ['wood', 1.5],
        ['wood', 1.5],
      ]),
      ...column(3.6, 1.2, [
        ['wood', 1.5],
        ['wood', 1.5],
        ['wood', 1.5],
      ]),
      ...column(0, 9.0, [['wood', 0.3]], 4.5),
      ...column(0, 2.0, [['stone', 1.5]], 4.8),
      ...column(-1.8, 1.2, [['jelly', 1.2]], 4.8),
      ...column(1.8, 1.2, [['jelly', 1.2]], 4.8),
      ...column(-1.6, 1, [['tnt', 1]]),
      ...column(1.6, 1, [['tnt', 1]]),
      ...column(5.3, 1.2, [['jelly', 1.2]]),
      ...column(-5.4, 1.0, [['wood', 2.0]]),
    ],
    goblins: [{ x: 0 }, { x: -3.6 }, { x: 3.6 }, { x: -5.4 }],
  },
  {
    // A stone fortress: two walls, a floor with two helmeted guards, a wooden tower on the left and two
    // balloon goblins floating outside the walls.
    name: 'Dune Fortress',
    blocks: [
      ...column(-3.4, 1.6, [
        ['stone', 1.5],
        ['stone', 1.5],
        ['stone', 1.5],
      ]),
      ...column(3.4, 1.6, [
        ['stone', 1.5],
        ['stone', 1.5],
        ['stone', 1.5],
      ]),
      ...column(0, 8.4, [['stone', 0.5]], 4.5),
      ...column(
        -2.6,
        1.8,
        [
          ['wood', 1.5],
          ['stone', 1.5],
        ],
        5.0,
      ),
    ],
    goblins: [
      { x: -2.6 },
      { x: 0.4, kind: 'helmet' },
      { x: 2.6, kind: 'helmet' },
      { x: -5.0, kind: 'balloon', y: 6.4 },
      { x: 5.0, kind: 'balloon', y: 7.6 },
    ],
  },
  {
    // One tall thin tower with a wide cap and a goblin on each end of it, two low posts, and
    // jelly at its foot (a toppling tower lands on it).
    name: 'Scorpion Spire',
    blocks: [
      ...column(0, 1.2, [
        ['stone', 1.5],
        ['wood', 1.5],
        ['wood', 1.5],
        ['wood', 1.5],
        ['wood', 1.5],
        ['stone', 1.5],
        ['wood', 0.5],
      ]),
      ...column(0, 2.6, [['wood', 0.4]], 9.5),
      ...column(-1.5, 1.6, [['jelly', 1.0]]),
      ...column(1.5, 1.6, [['jelly', 1.0]]),
      ...column(-3.2, 1.2, [
        ['wood', 1.5],
        ['wood', 1.5],
      ]),
      ...column(3.2, 1.2, [
        ['stone', 1.5],
        ['wood', 1.5],
      ]),
    ],
    goblins: [
      { x: -0.9 },
      { x: 0.9 },
      { x: -3.2 },
      { x: 3.2 },
      { x: -2.3, kind: 'balloon', y: 6.5 },
    ],
  },
  {
    // Everything so far: ice and stone walls under a floor, TNT, a jelly cube, helmeted and plain
    // goblins, a stone and wood tower and a balloon goblin.
    name: 'Mirage Palace',
    blocks: [
      ...column(-3.2, 1.6, [
        ['ice', 1.5],
        ['ice', 1.5],
        ['ice', 1.5],
      ]),
      ...column(3.2, 1.6, [
        ['stone', 1.5],
        ['stone', 1.5],
        ['stone', 1.5],
      ]),
      ...column(0, 8.0, [['wood', 0.4]], 4.5),
      ...column(
        0,
        1.6,
        [
          ['stone', 1.5],
          ['wood', 1.5],
        ],
        4.9,
      ),
      ...column(1.7, 1.2, [['jelly', 1.2]], 4.9),
      ...column(-0.8, 1, [['tnt', 1]]),
    ],
    goblins: [
      { x: 0 },
      { x: -2.6, kind: 'helmet' },
      { x: 2.9 },
      { x: -3.6, kind: 'helmet' },
      { x: -5.0, kind: 'balloon', y: 7.0 },
    ],
  },
  {
    // The Sand King's Pyramid: four stone steps with the Sand King on top, helmeted guards on the
    // third step, plain goblins on the second, a TNT crate and a jelly block on each side.
    name: "Sand King's Pyramid",
    blocks: [
      ...column(0, 7.0, [['stone', 2.0]]),
      ...column(0, 5.0, [['stone', 2.0]], 2.0),
      ...column(0, 3.0, [['stone', 2.0]], 4.0),
      ...column(0, 1.6, [['stone', 2.0]], 6.0),
      ...column(-4.1, 1, [['tnt', 1]]),
      ...column(4.1, 1, [['tnt', 1]]),
      ...column(-5.3, 1.2, [['jelly', 1.2]]),
      ...column(5.3, 1.2, [['jelly', 1.2]]),
    ],
    goblins: [
      { x: 0, kind: 'king' },
      { x: -1.15, kind: 'helmet' },
      { x: 1.15, kind: 'helmet' },
      { x: -2.15 },
      { x: 2.15 },
    ],
  },
];
