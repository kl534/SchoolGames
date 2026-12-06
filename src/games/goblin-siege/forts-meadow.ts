/** World 1, the Meadow: forts 1 to 10 (the tenth, the Goblin King's Hall, is the world fort). */
import { column } from './fort-column';
import type { Fort } from './forts';

export const MEADOW_FORTS: Fort[] = [
  {
    name: 'Hut',
    blocks: [
      { kind: 'wood', x: -1.5, y: 1.0, w: 0.3, h: 2.0 },
      { kind: 'wood', x: 1.5, y: 1.0, w: 0.3, h: 2.0 },
      { kind: 'ice', x: 0, y: 0.5, w: 1.0, h: 1.0 },
      { kind: 'wood', x: 0, y: 2.15, w: 3.6, h: 0.3 },
    ],
    goblins: [{ x: -1.0 }, { x: 1.0 }],
  },
  {
    // A thin wooden tower on a stone base, with a goblin on each end of the roof beam.
    name: 'Watchtower',
    blocks: [
      ...column(0, 2.4, [['stone', 1.2]]),
      ...column(-0.8, 0.4, [['wood', 2.0]], 1.2),
      ...column(0.8, 0.4, [['wood', 2.0]], 1.2),
      ...column(0, 2.4, [['wood', 0.3]], 3.2),
      ...column(-2.0, 1.0, [['stone', 1.0]]),
      ...column(2.0, 1.0, [['ice', 1.0]]),
    ],
    goblins: [{ x: -0.5 }, { x: 0.5 }],
  },
  {
    // Two towers and a middle pillar hold a bridge; a goblin on each end and one on the roof block.
    name: 'Twin Towers',
    blocks: [
      ...column(-2.5, 1.2, [
        ['stone', 1.2],
        ['wood', 1.2],
        ['wood', 1.2],
      ]),
      ...column(2.5, 1.2, [
        ['stone', 1.2],
        ['wood', 1.2],
        ['wood', 1.2],
      ]),
      ...column(0, 1.2, [
        ['ice', 1.2],
        ['ice', 1.2],
        ['ice', 1.2],
      ]),
      ...column(0, 5.0, [['wood', 0.3]], 3.6),
      ...column(0, 1.2, [['wood', 0.6]], 3.9),
    ],
    goblins: [{ x: -2.0 }, { x: 2.0 }, { x: 0 }],
  },
  {
    // Ice pillars and slabs, two storeys and a roof.
    name: 'Ice Palace',
    blocks: [
      ...column(-3.0, 0.8, [['ice', 2.5]]),
      ...column(0, 0.8, [['ice', 2.5]]),
      ...column(3.0, 0.8, [['ice', 2.5]]),
      ...column(-1.7, 3.4, [['ice', 0.3]], 2.5),
      ...column(1.7, 3.4, [['ice', 0.3]], 2.5),
      ...column(-1.7, 0.6, [['ice', 1.6]], 2.8),
      ...column(1.7, 0.6, [['ice', 1.6]], 2.8),
      ...column(0, 4.2, [['ice', 0.3]], 4.4),
      ...column(0, 1.2, [['wood', 0.6]], 4.7),
    ],
    goblins: [{ x: -2.8 }, { x: 2.8 }, { x: -1.0 }, { x: 1.0 }],
  },
  {
    // Heavy stone with a wooden lintel; one goblin hides in the gap beside the middle column.
    name: 'Stone Keep',
    blocks: [
      ...column(-2.4, 1.8, [['stone', 1.5]]),
      ...column(2.4, 1.8, [['stone', 1.5]]),
      ...column(0, 6.6, [['wood', 0.3]], 1.5),
      ...column(
        -2.4,
        1.4,
        [
          ['stone', 1.5],
          ['stone', 1.0],
        ],
        1.8,
      ),
      ...column(
        2.4,
        1.4,
        [
          ['stone', 1.5],
          ['stone', 1.0],
        ],
        1.8,
      ),
      ...column(
        0,
        1.0,
        [
          ['stone', 1.0],
          ['stone', 1.0],
          ['stone', 1.0],
        ],
        1.8,
      ),
    ],
    goblins: [{ x: -2.4 }, { x: 2.4 }, { x: 0 }, { x: -1.1 }],
  },
  {
    // Three towers and two small turrets; the tallest tower is in the middle.
    name: 'Goblin Castle',
    blocks: [
      ...column(-3.5, 1.4, [
        ['stone', 1.6],
        ['stone', 1.6],
        ['wood', 1.4],
      ]),
      ...column(3.5, 1.4, [
        ['stone', 1.6],
        ['wood', 1.4],
        ['stone', 1.4],
      ]),
      ...column(0, 1.8, [
        ['stone', 1.6],
        ['stone', 1.6],
        ['wood', 1.4],
        ['ice', 1.2],
        ['wood', 1.0],
      ]),
      ...column(-1.85, 1.0, [
        ['ice', 1.0],
        ['wood', 1.0],
      ]),
      ...column(1.85, 1.0, [
        ['wood', 1.0],
        ['stone', 0.8],
      ]),
    ],
    goblins: [{ x: -3.5 }, { x: 3.5 }, { x: 0 }, { x: -1.85 }, { x: 1.85 }],
  },
  // ---------- World 1, Meadow (continued): forts 7 to 10 ----------
  {
    // A windmill: a tall tower with a roof, a goblin on each side post, and a TNT crate out in front.
    name: 'Windmill',
    blocks: [
      ...column(0, 2.4, [['stone', 1.2]]),
      ...column(
        0,
        1.8,
        [
          ['wood', 1.7],
          ['wood', 1.7],
          ['wood', 1.7],
        ],
        1.2,
      ),
      ...column(0, 3.4, [['wood', 0.3]], 6.3),
      ...column(-3.6, 0.5, [['wood', 3.5]]),
      ...column(3.6, 0.5, [['wood', 3.5]]),
      ...column(-3.6, 1.4, [['wood', 0.3]], 3.5),
      ...column(3.6, 1.4, [['wood', 0.3]], 3.5),
      ...column(-5.0, 1, [['tnt', 1]]),
    ],
    goblins: [{ x: -1.0 }, { x: 1.0 }, { x: -3.6 }, { x: 3.6 }],
  },
  {
    // A long hall on two stone walls and an ice pillar, with a turret at each end of the roof.
    name: 'Barracks',
    blocks: [
      ...column(-3.0, 1.4, [
        ['stone', 1.5],
        ['stone', 1.5],
      ]),
      ...column(3.0, 1.4, [
        ['stone', 1.5],
        ['stone', 1.5],
      ]),
      ...column(0, 1.2, [
        ['ice', 1.5],
        ['ice', 1.5],
      ]),
      ...column(0, 7.4, [['wood', 0.4]], 3.0),
      ...column(
        -2.5,
        1.4,
        [
          ['wood', 1.2],
          ['wood', 1.2],
        ],
        3.4,
      ),
      ...column(
        2.5,
        1.4,
        [
          ['wood', 1.2],
          ['wood', 1.2],
        ],
        3.4,
      ),
    ],
    goblins: [{ x: -1.1 }, { x: 1.1 }, { x: -2.5, kind: 'helmet' }, { x: 2.5, kind: 'helmet' }],
  },
  {
    // A bridge between two stone piers with a TNT crate under it, a tower at each end and a post
    // in the middle.
    name: 'Bridge Fort',
    blocks: [
      ...column(-3.4, 1.6, [
        ['stone', 1.6],
        ['stone', 1.7],
      ]),
      ...column(3.4, 1.6, [
        ['stone', 1.6],
        ['stone', 1.7],
      ]),
      ...column(0, 8.0, [['wood', 0.3]], 3.3),
      ...column(
        -3.4,
        1.2,
        [
          ['wood', 1.4],
          ['wood', 1.4],
        ],
        3.6,
      ),
      ...column(
        3.4,
        1.2,
        [
          ['wood', 1.4],
          ['wood', 1.4],
        ],
        3.6,
      ),
      ...column(0, 0.8, [['wood', 1.4]], 3.6),
      ...column(-1.0, 1, [['tnt', 1]]),
    ],
    goblins: [{ x: -3.4 }, { x: 3.4 }, { x: 0 }, { x: -1.5 }, { x: 1.5, kind: 'helmet' }],
  },
  {
    // The Goblin King's hall: a stone hall with two TNT crates inside, a stone keep, a roof with a
    // helmeted guard and the King on top of a wooden tower.
    name: "Goblin King's Hall",
    blocks: [
      ...column(-3.0, 1.4, [
        ['stone', 1.5],
        ['stone', 1.5],
      ]),
      ...column(3.0, 1.4, [
        ['stone', 1.5],
        ['stone', 1.5],
      ]),
      ...column(-1.4, 1, [['tnt', 1]]),
      ...column(1.4, 1, [['tnt', 1]]),
      ...column(0, 7.4, [['wood', 0.4]], 3.0),
      ...column(
        0,
        3.0,
        [
          ['stone', 1.5],
          ['stone', 1.5],
        ],
        3.4,
      ),
      ...column(0, 4.0, [['wood', 0.4]], 6.4),
      ...column(
        0,
        1.6,
        [
          ['wood', 1.5],
          ['wood', 1.5],
        ],
        6.8,
      ),
      ...column(0, 2.2, [['wood', 0.3]], 9.8),
    ],
    goblins: [{ x: -3.3 }, { x: -2.4 }, { x: -1.4, kind: 'helmet' }, { x: 0, kind: 'king' }],
  },
];
