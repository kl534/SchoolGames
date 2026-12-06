/** World 2, Snowy Peaks: forts 11 to 20 (the tenth, the Frost King's Citadel, is the world fort). */
import { column } from './fort-column';
import type { Fort } from './forts';

export const SNOWY_FORTS: Fort[] = [
  {
    // A hut of ice with a wooden roof and a goblin on each upper block and the roof.
    name: 'Snow Hut',
    blocks: [
      ...column(-2.0, 1.0, [
        ['ice', 1.5],
        ['ice', 1.5],
      ]),
      ...column(2.0, 1.0, [
        ['ice', 1.5],
        ['ice', 1.5],
      ]),
      ...column(0, 5.4, [['wood', 0.4]], 3.0),
      ...column(-1.6, 1.4, [['ice', 1.5]], 3.4),
      ...column(1.6, 1.4, [['ice', 1.5]], 3.4),
    ],
    goblins: [{ x: -1.6 }, { x: 1.6 }, { x: 0 }],
  },
  {
    // Four tall thin ice posts, the outer two on stone feet, and a TNT crate between the middle two.
    name: 'Icicle Towers',
    blocks: [
      ...column(-3.6, 1.2, [['stone', 1.0]]),
      ...column(
        -3.6,
        0.8,
        [
          ['ice', 1.5],
          ['ice', 1.5],
          ['ice', 1.5],
          ['ice', 1.5],
          ['ice', 0.8],
        ],
        1.0,
      ),
      ...column(3.6, 1.2, [['stone', 1.0]]),
      ...column(
        3.6,
        0.8,
        [
          ['ice', 1.5],
          ['ice', 1.5],
          ['ice', 1.5],
          ['ice', 1.5],
          ['ice', 0.8],
        ],
        1.0,
      ),
      ...column(-1.2, 0.8, [
        ['ice', 1.5],
        ['ice', 1.5],
        ['ice', 1.5],
        ['ice', 1.0],
      ]),
      ...column(1.2, 0.8, [
        ['ice', 1.5],
        ['ice', 1.5],
        ['ice', 1.5],
        ['ice', 1.0],
      ]),
      ...column(0, 1, [['tnt', 1]]),
    ],
    goblins: [{ x: -3.6 }, { x: 3.6 }, { x: -1.2 }, { x: 1.2 }],
  },
  {
    // A wide stone wall with a helmeted goblin on it and three posts, each with a goblin on top.
    name: 'Frozen Wall',
    blocks: [
      ...column(0, 8.0, [
        ['stone', 1.5],
        ['stone', 1.5],
      ]),
      ...column(
        -3.0,
        1.0,
        [
          ['ice', 1.5],
          ['wood', 1.5],
        ],
        3.0,
      ),
      ...column(
        0,
        1.0,
        [
          ['ice', 1.5],
          ['wood', 1.5],
        ],
        3.0,
      ),
      ...column(
        3.0,
        1.0,
        [
          ['ice', 1.5],
          ['wood', 1.5],
        ],
        3.0,
      ),
    ],
    goblins: [
      { x: -3.0 },
      { x: 0 },
      { x: 3.0 },
      { x: -1.5, kind: 'helmet' },
      { x: 1.5, kind: 'helmet' },
    ],
  },
  {
    // Ice cubes stacked like an igloo, seven, five, three and one, with a TNT crate by the door.
    name: 'Igloo Stack',
    blocks: [
      ...[-4.5, -3, -1.5, 0, 1.5, 3, 4.5].flatMap((x) => column(x, 1.5, [['ice', 1.5]])),
      ...[-3, -1.5, 0, 1.5, 3].flatMap((x) => column(x, 1.5, [['ice', 1.5]], 1.5)),
      ...[-1.5, 0, 1.5].flatMap((x) => column(x, 1.5, [['ice', 1.5]], 3.0)),
      ...column(0, 1.5, [['ice', 1.5]], 4.5),
      ...column(-6.0, 1, [['tnt', 1]]),
    ],
    goblins: [{ x: 0 }, { x: -3.0 }, { x: 3.0 }, { x: -4.5 }],
  },
  {
    // Four stone-and-wood columns climbing to the right, two TNT crates on the ledges that can
    // set each other off, and goblins on every step.
    name: 'Avalanche Ridge',
    blocks: [
      ...column(-4.0, 2.0, [['stone', 2.0]]),
      ...column(-1.6, 2.0, [
        ['stone', 2.0],
        ['wood', 2.0],
      ]),
      ...column(0.8, 2.0, [
        ['stone', 2.0],
        ['wood', 2.0],
        ['wood', 2.0],
      ]),
      ...column(3.2, 2.0, [
        ['stone', 2.0],
        ['wood', 2.0],
        ['wood', 2.0],
        ['ice', 1.5],
      ]),
      ...column(-1.2, 1, [['tnt', 1]], 4.0),
      ...column(0.3, 1, [['tnt', 1]], 6.0),
    ],
    goblins: [
      { x: -4.5 },
      { x: -3.6 },
      { x: -2.2, kind: 'helmet' },
      { x: 1.4, kind: 'helmet' },
      { x: 3.2 },
    ],
  },
  {
    // Stone walls and an ice pillar hold a wooden floor; ice and wood towers and a stone-and-wood
    // keep rise from it. A TNT crate waits in the hall below.
    name: 'Glacier Keep',
    blocks: [
      ...column(-2.6, 1.4, [
        ['stone', 1.5],
        ['stone', 1.5],
      ]),
      ...column(2.6, 1.4, [
        ['stone', 1.5],
        ['stone', 1.5],
      ]),
      ...column(0, 1.0, [
        ['ice', 1.5],
        ['ice', 1.5],
      ]),
      ...column(-1.2, 1, [['tnt', 1]]),
      ...column(0, 7.8, [['wood', 0.4]], 3.0),
      ...[-3.0, 3.0].flatMap((x) =>
        column(
          x,
          1.2,
          [
            ['ice', 1.5],
            ['ice', 1.5],
            ['ice', 1.5],
            ['wood', 1.5],
            ['wood', 0.4],
          ],
          3.4,
        ),
      ),
      ...column(
        0,
        2.0,
        [
          ['stone', 1.5],
          ['stone', 1.5],
          ['wood', 1.5],
          ['wood', 1.5],
        ],
        3.4,
      ),
    ],
    goblins: [
      { x: -3.0 },
      { x: 3.0 },
      { x: -0.45 },
      { x: 0.45 },
      { x: -1.7, kind: 'helmet' },
      { x: 1.7, kind: 'helmet' },
    ],
  },
  // ---------- Balloon goblins arrive: forts 17 to 20 ----------
  {
    // Two stone-and-wood towers with a goblin on top of each, and two balloon goblins floating
    // over the gap, tied to the ground: the first balloons, in the open and easy to hit.
    name: 'Balloon Lookout',
    blocks: [
      ...column(-2.6, 1.4, [
        ['stone', 1.5],
        ['wood', 1.5],
      ]),
      ...column(2.6, 1.4, [
        ['stone', 1.5],
        ['wood', 1.5],
      ]),
    ],
    goblins: [
      { x: -2.6 },
      { x: 2.6 },
      { x: -0.9, kind: 'balloon', y: 5.2 },
      { x: 0.9, kind: 'balloon', y: 6.4 },
    ],
  },
  {
    // Two stone towers hold a high ice bridge with a helmeted goblin in the middle and a plain one
    // at each end; a TNT crate waits on the ground under it and a balloon goblin floats at each side.
    name: 'Sky Bridge',
    blocks: [
      ...column(-3.0, 1.4, [
        ['stone', 1.5],
        ['stone', 1.5],
        ['stone', 1.5],
      ]),
      ...column(3.0, 1.4, [
        ['stone', 1.5],
        ['stone', 1.5],
        ['stone', 1.5],
      ]),
      ...column(0, 6.6, [['ice', 0.3]], 4.5),
      ...column(1.2, 1, [['tnt', 1]]),
    ],
    goblins: [
      { x: -2.0 },
      { x: 2.0 },
      { x: 0, kind: 'helmet' },
      { x: -4.8, kind: 'balloon', y: 6.0 },
      { x: 4.8, kind: 'balloon', y: 7.6 },
    ],
  },
  {
    // A stone wall and an ice wall hold a wooden floor over two TNT crates; two helmeted guards and
    // a goblin stand on the floor and a balloon goblin floats over each wall.
    name: 'Snowball Fort',
    blocks: [
      ...column(-3.5, 1.6, [
        ['stone', 1.5],
        ['stone', 1.5],
        ['stone', 1.5],
      ]),
      ...column(3.5, 1.6, [
        ['ice', 1.5],
        ['ice', 1.5],
        ['ice', 1.5],
      ]),
      ...column(0, 6.0, [['wood', 0.3]], 4.5),
      ...column(-1.0, 1, [['tnt', 1]]),
      ...column(1.0, 1, [['tnt', 1]]),
    ],
    goblins: [
      { x: 0 },
      { x: -1.6, kind: 'helmet' },
      { x: 1.6, kind: 'helmet' },
      { x: -3.5, kind: 'balloon', y: 6.7 },
      { x: 3.5, kind: 'balloon', y: 7.5 },
    ],
  },
  {
    // The Frost King's Citadel: a stone hall with two TNT crates, a floor, a tall tower with the
    // Frost King on top, a goblin at each end of the floor, a helmeted guard each side of him and two balloon goblins high over the walls.
    name: "Frost King's Citadel",
    blocks: [
      ...column(-3.4, 1.6, [
        ['stone', 1.5],
        ['stone', 1.5],
      ]),
      ...column(3.4, 1.6, [
        ['stone', 1.5],
        ['stone', 1.5],
      ]),
      ...column(-1.6, 1, [['tnt', 1]]),
      ...column(1.6, 1, [['tnt', 1]]),
      ...column(0, 7.4, [['wood', 0.4]], 3.0),
      ...column(
        0,
        2.4,
        [
          ['stone', 1.5],
          ['stone', 1.5],
          ['ice', 1.5],
        ],
        3.4,
      ),
      ...column(0, 4.0, [['wood', 0.4]], 7.9),
    ],
    goblins: [
      { x: -3.3 },
      { x: 3.3 },
      { x: -1.5, kind: 'helmet' },
      { x: 1.5, kind: 'helmet' },
      { x: 0, kind: 'king' },
      { x: -3.4, kind: 'balloon', y: 8.5 },
      { x: 3.4, kind: 'balloon', y: 9.4 },
    ],
  },
];
