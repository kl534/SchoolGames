/** World 1, the Meadow: forts 1 to 10 (the tenth, the Goblin King's Hall, is the world fort). */
import { column, frame, tower } from './fort-column';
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
    // A thin wooden tower on a stone slab, with a goblin on each end of the roof beam.
    name: 'Watchtower',
    blocks: [
      ...column(0, 2.8, [['stone', 0.5]]),
      ...column(-1.0, 0.4, [['wood', 2.6]], 0.5),
      ...column(1.0, 0.4, [['wood', 2.6]], 0.5),
      ...column(0, 2.8, [['wood', 0.3]], 3.1),
      ...column(-2.4, 0.5, [['stone', 1.0]]),
      ...column(2.4, 1.0, [['ice', 1.0]]),
    ],
    goblins: [{ x: -0.6 }, { x: 0.6 }],
  },
  {
    // Two frame towers and a middle ice post hold a plank bridge; a goblin on it at each end and
    // one in the middle.
    name: 'Twin Towers',
    blocks: [
      ...frame(-2.6, 1.8, 0, 2.0, 'stone', 'wood'),
      ...frame(2.6, 1.8, 0, 2.0, 'stone', 'wood'),
      ...column(-3.3, 0.4, [['wood', 1.5]], 2.3),
      ...column(-1.9, 0.4, [['wood', 1.5]], 2.3),
      ...column(1.9, 0.4, [['wood', 1.5]], 2.3),
      ...column(3.3, 0.4, [['wood', 1.5]], 2.3),
      ...column(0, 0.8, [['ice', 3.8]]),
      ...column(0, 7.0, [['wood', 0.3]], 3.8),
    ],
    goblins: [{ x: -2.0 }, { x: 2.0 }, { x: 0 }],
  },
  {
    // Ice posts and slabs, two storeys and a roof.
    name: 'Ice Palace',
    blocks: [
      ...column(-3.0, 0.8, [['ice', 2.5]]),
      ...column(0, 0.8, [['ice', 2.5]]),
      ...column(3.0, 0.8, [['ice', 2.5]]),
      ...column(-1.7, 3.4, [['ice', 0.3]], 2.5),
      ...column(1.7, 3.4, [['ice', 0.3]], 2.5),
      ...column(-1.7, 0.6, [['ice', 1.6]], 2.8),
      ...column(1.7, 0.6, [['ice', 1.6]], 2.8),
      ...column(0, 4.2, [['wood', 0.3]], 4.4),
    ],
    goblins: [{ x: -2.8 }, { x: 2.8 }, { x: -1.0 }, { x: 1.0 }],
  },
  {
    // Slim stone posts and planks with two wooden posts on the roof; the stone is most of it.
    name: 'Stone Keep',
    blocks: [
      ...[-2.8, -1.0, 1.0, 2.8].flatMap((x) => column(x, 0.5, [['stone', 2.2]])),
      ...column(0, 6.6, [['stone', 0.5]], 2.2),
      ...column(-1.4, 0.4, [['wood', 1.5]], 2.7),
      ...column(1.4, 0.4, [['wood', 1.5]], 2.7),
      ...column(0, 3.4, [['stone', 0.5]], 4.2),
    ],
    goblins: [{ x: -2.5 }, { x: 2.5 }, { x: -0.6 }, { x: 0.6 }],
  },
  {
    // Three towers and two small turrets; the tallest tower is in the middle.
    name: 'Goblin Castle',
    blocks: [
      ...tower(-3.5, 1.8, [2.0, 1.8], 0, 'stone', 'wood'),
      ...tower(3.7, 1.8, [2.0, 1.2], 0, 'wood', 'wood'),
      ...tower(0, 2.2, [2.0, 2.0, 1.8], 0, 'stone', 'wood'),
      ...frame(-1.85, 1.0, 0, 1.7, 'ice', 'wood'),
      ...frame(1.85, 1.0, 0, 1.7, 'stone', 'wood'),
    ],
    goblins: [{ x: -3.5 }, { x: 3.7 }, { x: 0 }, { x: -1.85 }, { x: 1.85 }],
  },
  // ---------- World 1, Meadow (continued): forts 7 to 10 ----------
  {
    // A windmill: a tall tower with a goblin on each side post frame, and a TNT crate out in front.
    name: 'Windmill',
    blocks: [
      ...frame(0, 2.4, 0, 2.0, 'stone', 'wood'),
      ...tower(0, 2.4, [2.0, 1.8], 2.3),
      ...frame(-3.6, 1.6, 0, 3.0),
      ...frame(3.6, 1.6, 0, 3.0),
      ...column(-5.1, 1, [['tnt', 1]]),
    ],
    goblins: [{ x: -0.8 }, { x: 0.8 }, { x: -3.6 }, { x: 3.6 }],
  },
  {
    // A long hall on two slim stone posts and an ice post, with a turret at each end of the roof.
    name: 'Barracks',
    blocks: [
      ...column(-3.4, 0.5, [['stone', 3.0]]),
      ...column(3.4, 0.5, [['stone', 3.0]]),
      ...column(0, 0.8, [['ice', 3.0]]),
      ...column(0, 7.6, [['wood', 0.3]], 3.0),
      ...frame(-2.5, 1.4, 3.3, 1.8),
      ...frame(2.5, 1.4, 3.3, 1.8),
    ],
    goblins: [{ x: -1.1 }, { x: 1.1 }, { x: -2.5, kind: 'helmet' }, { x: 2.5, kind: 'helmet' }],
  },
  {
    // Two posts-and-planks towers joined by a long plank bridge; a TNT crate on the ground under
    // the bridge with open ground in front, a goblin in the front tower and the helmeted one high
    // on the back tower, reached over the bridge.
    name: 'Bridge Fort',
    blocks: [
      ...column(-0.2, 8.6, [['wood', 0.3]], 2.0),
      ...column(-4.3, 0.4, [['wood', 2.0]]),
      ...column(-3.0, 0.4, [['wood', 2.0]]),
      ...column(2.5, 0.4, [['stone', 2.0]]),
      ...column(3.9, 0.4, [['stone', 2.0]]),
      ...frame(-3.65, 1.7, 2.3, 1.6),
      ...tower(3.2, 1.8, [2.0, 1.8], 2.3),
      ...column(-0.9, 1, [['tnt', 1]]),
    ],
    goblins: [{ x: -3.65 }, { x: -1.5 }, { x: 0.1 }, { x: 1.6 }, { x: 3.2, kind: 'helmet' }],
  },
  {
    // The Goblin King's hall: slim stone posts and a wooden roof over two TNT crates, a stone
    // keep on the roof, a helmeted guard on its floor and the King on top of a wooden tower.
    name: "Goblin King's Hall",
    blocks: [
      ...column(-3.4, 0.5, [['stone', 3.0]]),
      ...column(3.4, 0.5, [['stone', 3.0]]),
      ...column(-1.6, 1, [['tnt', 1]]),
      ...column(1.6, 1, [['tnt', 1]]),
      ...column(0, 7.8, [['wood', 0.3]], 3.0),
      ...column(-0.7, 0.5, [['stone', 3.0]], 3.3),
      ...column(0.7, 0.5, [['stone', 3.0]], 3.3),
      ...column(0, 3.0, [['stone', 0.5]], 6.3),
      ...column(-0.5, 0.4, [['wood', 2.6]], 6.8),
      ...column(0.5, 0.4, [['wood', 2.6]], 6.8),
      ...column(0, 2.0, [['wood', 0.3]], 9.4),
    ],
    goblins: [{ x: -3.0 }, { x: 3.0 }, { x: -1.15, kind: 'helmet' }, { x: 0, kind: 'king' }],
  },
];
