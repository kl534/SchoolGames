/** The goblin forts (pure data): blocks of wood, stone and ice, with goblins standing on top. */

export type BlockKind = 'wood' | 'stone' | 'ice' | 'tnt';
/** An axis-aligned box: centre in fort-local metres (x = 0 is the fort's middle, y = 0 the ground). */
export interface BlockSpec {
  kind: BlockKind;
  x: number;
  y: number;
  w: number;
  h: number;
}
export type GoblinKind = 'plain' | 'helmet' | 'king';
/** A goblin stands on the highest block top under its x. */
export interface GoblinSpec {
  x: number;
  /** Absent means 'plain'. */
  kind?: GoblinKind;
}
export interface Fort {
  name: string;
  blocks: BlockSpec[];
  goblins: GoblinSpec[];
}

export const FORT_X = 26; // world x of fort-local x = 0
export const BLOCK_DEPTH = 1; // z thickness of every block
export const GOBLIN_W = 0.7;
export const GOBLIN_H = 0.9;
export const KING_W = 1.1;
export const KING_H = 1.4;
export const MAX_FORT_W = 12;
export const MAX_FORT_H = 12;

/** A goblin's box: the King is bigger. */
export function goblinSize(g: GoblinSpec): { w: number; h: number } {
  return g.kind === 'king' ? { w: KING_W, h: KING_H } : { w: GOBLIN_W, h: GOBLIN_H };
}

/** Blocks of one width stacked up from `base`: each entry is a kind and a height. */
function column(x: number, w: number, parts: [BlockKind, number][], base = 0): BlockSpec[] {
  let bottom = base;
  return parts.map(([kind, h]) => {
    const block = { kind, x, y: round(bottom + h / 2), w, h };
    bottom += h;
    return block;
  });
}

const round = (n: number) => Math.round(n * 1000) / 1000;

export const FORTS: Fort[] = [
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
  // ---------- World 2, Snowy Peaks: forts 11 to 16 ----------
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
];

/** Centre y of a goblin: the highest block top under its x, plus half its height. */
export function goblinY(fort: Fort, g: GoblinSpec): number {
  let top = 0;
  for (const b of fort.blocks) {
    if (Math.abs(g.x - b.x) < b.w / 2) top = Math.max(top, b.y + b.h / 2);
  }
  return top + goblinSize(g).h / 2;
}

/** The fort's extent in fort-local metres, goblins included. */
export function fortBounds(fort: Fort): { minX: number; maxX: number; maxY: number } {
  let minX = Infinity;
  let maxX = -Infinity;
  let maxY = 0;
  for (const b of fort.blocks) {
    minX = Math.min(minX, b.x - b.w / 2);
    maxX = Math.max(maxX, b.x + b.w / 2);
    maxY = Math.max(maxY, b.y + b.h / 2);
  }
  for (const g of fort.goblins) {
    const size = goblinSize(g);
    minX = Math.min(minX, g.x - size.w / 2);
    maxX = Math.max(maxX, g.x + size.w / 2);
    maxY = Math.max(maxY, goblinY(fort, g) + size.h / 2);
  }
  return { minX, maxX, maxY };
}
