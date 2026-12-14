/**
 * The look of every world as agreed: one row per world, in order (the table the theme test checks
 * `WORLDS` against). A new world adds one row.
 */
import type { WorldTheme } from '../src/games/goblin-siege/worlds';

// prettier-ignore
export const THEMES: Omit<WorldTheme, 'scenery'>[] = [
  { name: 'Meadow', sky: 0x9fd8ff, ground: 0x6abf4b, dirt: 0xb08a5a, hills: [0x58b04a, 0x4ea143, 0x63b955], stoneTint: 0x8d8f94, kingCape: 0x7b3fb5, kingTrim: 0xffcc33, kingGear: 'crown', sturdiness: 1 },
  { name: 'Snowy Peaks', sky: 0xcfe6f5, ground: 0xeef4f8, dirt: 0xc9d6df, hills: [0xdfe9f0, 0xc8d7e2, 0xf4f8fb], stoneTint: 0x8d8f94, kingCape: 0x5fb6e8, kingTrim: 0xffffff, kingGear: 'fur', sturdiness: 1.15 },
  { name: 'Desert Dunes', sky: 0xffd9a0, ground: 0xe8c483, dirt: 0xcfa565, hills: [0xdeb46e, 0xd2a35c, 0xe9c88a], stoneTint: 0x8d8f94, kingCape: 0xe0a526, kingTrim: 0xc0392b, kingGear: 'scarf', sturdiness: 1.3 },
  { name: 'Spooky Swamp', sky: 0x7a8f9e, ground: 0x4f6b3a, dirt: 0x5a4632, hills: [0x3e5a32, 0x34502b, 0x4a663b], stoneTint: 0x8d8f94, kingCape: 0x4b6b2f, kingTrim: 0x9b59b6, kingGear: 'moss', sturdiness: 1.55 },
  { name: 'Volcano', sky: 0xf2a07b, ground: 0x5b4a45, dirt: 0x3d302c, hills: [0x4a3b37, 0x6b3f2f, 0x3a2e2b], stoneTint: 0x3a3340, kingCape: 0xb3261e, kingTrim: 0x222222, kingGear: 'iron', sturdiness: 1.75 },
  { name: 'Sky Castle', sky: 0xffb38a, ground: 0xfdf6ff, dirt: 0xf3e6f7, hills: [0xffe0ec, 0xf6d0e8, 0xfff2f8], stoneTint: 0xe9e4f2, kingCape: 0x8ec9ff, kingTrim: 0xffcc33, kingGear: 'wings', sturdiness: 1.8 },
  { name: 'Crystal Caves', sky: 0x1d1636, ground: 0x3b3150, dirt: 0x2c2440, hills: [0x4a3d66, 0x3d3258, 0x56487a], stoneTint: 0x6f6a85, kingCape: 0x9b59ff, kingTrim: 0x7fe7ff, kingGear: 'crystal', sturdiness: 1.9 },
  { name: 'Pirate Cove', sky: 0x8fd6ff, ground: 0xf2d9a0, dirt: 0xe0c07f, hills: [0xe8cf94, 0xdcc283, 0xf0dca8], stoneTint: 0x9b8b73, kingCape: 0xc0392b, kingTrim: 0xffd54f, kingGear: 'pirate', sturdiness: 2 },
  { name: 'Candy Land', sky: 0xffc8e6, ground: 0xb8f2d8, dirt: 0xffd1dc, hills: [0xff9ec7, 0xffb3d6, 0xa8e6cf], stoneTint: 0xf5e6c8, kingCape: 0xff6fb5, kingTrim: 0xffffff, kingGear: 'candy', sturdiness: 2.1 },
  { name: 'Moon Base', sky: 0x0b0f2a, ground: 0xb8b8c0, dirt: 0x9a9aa4, hills: [0xa6a6b0, 0x93939e, 0xc2c2ca], stoneTint: 0xa8adb8, kingCape: 0x3f51b5, kingTrim: 0xffd54f, kingGear: 'space', sturdiness: 2.2 },
  { name: 'Jungle Temple', sky: 0xa8e6ff, ground: 0x5b8c3a, dirt: 0x7a5a3a, hills: [0x3f7a2e, 0x356b27, 0x4c8a36], stoneTint: 0x8f9a7a, kingCape: 0x2e7d32, kingTrim: 0xffc107, kingGear: 'feathers', sturdiness: 3 },
  { name: 'Haunted Castle', sky: 0x2a1f4f, ground: 0x4a5a3a, dirt: 0x3e3328, hills: [0x2f3d2a, 0x283424, 0x37472f], stoneTint: 0x7d7f8c, kingCape: 0x5e35b1, kingTrim: 0xc6ff00, kingGear: 'ghost', sturdiness: 3.2 },
  { name: 'Robot Factory', sky: 0x37474f, ground: 0x607d8b, dirt: 0x546e7a, hills: [0x455a64, 0x3d5059, 0x4f6570], stoneTint: 0x90a4ae, kingCape: 0xff7043, kingTrim: 0xffeb3b, kingGear: 'robot', sturdiness: 3.4 },
  { name: 'Underwater Reef', sky: 0x0e6f8f, ground: 0xe3cf98, dirt: 0xc9b07a, hills: [0x1b8a8f, 0x167a80, 0x22979c], stoneTint: 0xb0bec5, kingCape: 0x00bfa5, kingTrim: 0xffd54f, kingGear: 'diver', sturdiness: 3.55 },
  { name: 'Wild West Town', sky: 0xffa36c, ground: 0xd9a066, dirt: 0xb07a45, hills: [0xc4683a, 0xb35c32, 0xd27a48], stoneTint: 0xd7a77a, kingCape: 0x8d6e63, kingTrim: 0xffd54f, kingGear: 'cowboy', sturdiness: 3.7 },
  { name: 'Ninja Dojo', sky: 0x5c4b8a, ground: 0x7cb342, dirt: 0x6d4c41, hills: [0x4a6b3a, 0x40603a, 0x557a44], stoneTint: 0xbcaaa4, kingCape: 0x212121, kingTrim: 0xd32f2f, kingGear: 'ninja', sturdiness: 3.85 },
  { name: 'Dino Valley', sky: 0x9ccc65, ground: 0x689f38, dirt: 0x795548, hills: [0x558b2f, 0x4e7f2b, 0x619b35], stoneTint: 0xa1887f, kingCape: 0xa1887f, kingTrim: 0xf5f5f5, kingGear: 'caveman', sturdiness: 4.0 },
  { name: 'Circus Big Top', sky: 0x3a1f5c, ground: 0xc62828, dirt: 0x8e2424, hills: [0x6a1b9a, 0x5e1789, 0x7b23ab], stoneTint: 0xffe0b2, kingCape: 0xd50000, kingTrim: 0xffd700, kingGear: 'ringmaster', sturdiness: 4.15 },
  { name: "Dragon's Lair", sky: 0x1a1020, ground: 0x4e342e, dirt: 0x3e2723, hills: [0x3b2a2a, 0x332424, 0x443030], stoneTint: 0x8d6e63, kingCape: 0x1b5e20, kingTrim: 0xffc107, kingGear: 'dragon', sturdiness: 4.3 },
];
