/** World 2, Snowy Peaks: forts 11 to 20 (the tenth, the Frost King's Citadel, is the world fort). */
import { column, frame, tower } from './fort-column';
import type { Fort } from './forts';

export const SNOWY_FORTS: Fort[] = [
  {
    // A hut of ice posts with a wooden roof and a goblin on each ice cube and the roof.
    name: 'Snow Hut',
    blocks: [
      ...column(-2.0, 0.8, [['ice', 3.0]]),
      ...column(2.0, 0.8, [['ice', 3.0]]),
      ...column(0, 5.4, [['wood', 0.3]], 3.0),
      ...column(-1.6, 1.0, [['ice', 1.5]], 3.3),
      ...column(1.6, 1.0, [['ice', 1.5]], 3.3),
    ],
    goblins: [{ x: -1.6 }, { x: 1.6 }, { x: 0 }],
  },
  {
    // Four tall thin ice posts, the outer two on stone feet, and a TNT crate between the middle two.
    name: 'Icicle Towers',
    blocks: [
      ...column(-3.6, 1.2, [['stone', 0.5]]),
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
        0.5,
      ),
      ...column(3.6, 1.2, [['stone', 0.5]]),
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
        0.5,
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
    // A wide stone wall on slim posts, a helmeted goblin on each side of it and three tall posts
    // with a goblin on top of each.
    name: 'Frozen Wall',
    blocks: [
      ...[-3.5, -1.75, 0, 1.75, 3.5].flatMap((x) => column(x, 0.5, [['stone', 2.0]])),
      ...column(0, 8.0, [['stone', 0.5]], 2.0),
      ...[-3.0, 0, 3.0].flatMap((x) => [
        ...column(x, 0.8, [['ice', 1.5]], 2.5),
        ...column(x, 0.5, [['wood', 1.7]], 4.0),
        ...column(x, 1.0, [['wood', 0.3]], 5.7),
      ]),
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
    // Ice cubes stacked like an igloo, nine, seven, five, three and one, with a TNT crate by the door.
    name: 'Igloo Stack',
    blocks: [
      ...[-4, -3, -2, -1, 0, 1, 2, 3, 4].flatMap((x) => column(x, 1.0, [['ice', 1.5]])),
      ...[-3, -2, -1, 0, 1, 2, 3].flatMap((x) => column(x, 1.0, [['ice', 1.0]], 1.5)),
      ...[-2, -1, 0, 1, 2].flatMap((x) => column(x, 1.0, [['ice', 1.0]], 2.5)),
      ...[-1, 0, 1].flatMap((x) => column(x, 1.0, [['ice', 1.0]], 3.5)),
      ...column(0, 1.0, [['ice', 1.0]], 4.5),
      ...column(-5.5, 1, [['tnt', 1]]),
    ],
    goblins: [{ x: 0 }, { x: -3.0 }, { x: 3.0 }, { x: -4.0 }],
  },
  {
    // Steps climbing to the right: two TNT crates side by side on the first two steps that can
    // set each other off, a tall tower and a goblin on every step.
    name: 'Avalanche Ridge',
    blocks: [
      ...frame(-4.0, 2.4, 0, 2.0, 'stone', 'wood'),
      ...frame(-1.4, 2.4, 0, 2.0, 'stone', 'wood'),
      ...tower(1.4, 2.4, [2.2, 2.2, 2.0], 0, 'stone', 'wood'),
      ...frame(4.4, 2.4, 0, 2.0, 'wood', 'wood'),
      ...column(-3.4, 1, [['tnt', 1]], 2.3),
      ...column(-1.4, 1, [['tnt', 1]], 2.3),
    ],
    goblins: [
      { x: -4.7 },
      { x: -0.55, kind: 'helmet' },
      { x: 1.4 },
      { x: 3.8 },
      { x: 4.9, kind: 'helmet' },
    ],
  },
  {
    // Slim stone posts and an ice post hold a wooden floor over a TNT crate; ice and wood towers
    // rise from it, with a helmeted guard on the floor between them.
    name: 'Glacier Keep',
    blocks: [
      ...column(-3.4, 0.5, [['stone', 3.0]]),
      ...column(3.4, 0.5, [['stone', 3.0]]),
      ...column(0, 0.8, [['ice', 3.0]]),
      ...column(-1.6, 1, [['tnt', 1]]),
      ...column(0, 7.8, [['wood', 0.3]], 3.0),
      ...tower(-3.0, 1.4, [2.0, 2.0, 1.8], 3.3, 'ice', 'wood'),
      ...tower(3.0, 1.4, [2.0, 2.0, 1.8], 3.3, 'ice', 'wood'),
      ...tower(0, 1.6, [2.0, 2.0], 3.3, 'stone', 'wood'),
    ],
    goblins: [
      { x: -3.0 },
      { x: 3.0 },
      { x: -0.45 },
      { x: 0.45 },
      { x: -1.55, kind: 'helmet' },
      { x: 1.55, kind: 'helmet' },
    ],
  },
  // ---------- Balloon goblins arrive: forts 17 to 20 ----------
  {
    // Two stone-and-wood frame towers with a goblin on top of each, and two balloon goblins
    // floating over the gap, tied to the ground: the first balloons, in the open and easy to hit.
    name: 'Balloon Lookout',
    blocks: [
      ...frame(-2.6, 1.6, 0, 2.4, 'stone', 'wood'),
      ...frame(2.6, 1.6, 0, 2.4, 'stone', 'wood'),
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
      ...tower(-3.0, 1.6, [2.0, 2.0], 0, 'stone', 'stone'),
      ...tower(3.0, 1.6, [2.0, 2.0], 0, 'stone', 'stone'),
      ...column(0, 6.6, [['ice', 0.3]], 4.6),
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
    // A stone tower and an ice tower hold a wooden floor over two TNT crates; two helmeted guards
    // and a goblin stand on the floor and a balloon goblin floats over each tower.
    name: 'Snowball Fort',
    blocks: [
      ...tower(-3.5, 1.6, [2.0, 2.0], 0, 'stone', 'stone'),
      ...tower(3.5, 1.6, [2.0, 2.0], 0, 'ice', 'ice'),
      ...column(0, 6.0, [['wood', 0.3]], 4.6),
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
    // The Frost King's Citadel: slim stone posts and a floor over two TNT crates, a tall tower
    // with the Frost King on top, a goblin at each end of the floor, a helmeted guard each side of
    // him and two balloon goblins high over the walls.
    name: "Frost King's Citadel",
    blocks: [
      ...column(-3.4, 0.5, [['stone', 3.0]]),
      ...column(3.4, 0.5, [['stone', 3.0]]),
      ...column(-1.6, 1, [['tnt', 1]]),
      ...column(1.6, 1, [['tnt', 1]]),
      ...column(0, 7.8, [['wood', 0.3]], 3.0),
      ...tower(0, 2.0, [2.2, 2.0, 1.8], 3.3, 'ice', 'wood'),
    ],
    goblins: [
      { x: -3.0 },
      { x: 3.0 },
      { x: -1.6, kind: 'helmet' },
      { x: 1.6, kind: 'helmet' },
      { x: 0, kind: 'king' },
      { x: -3.4, kind: 'balloon', y: 8.5 },
      { x: 3.4, kind: 'balloon', y: 9.4 },
    ],
  },
];
