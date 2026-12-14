/** The worlds of Goblin Siege (pure data, no three.js): ten forts each, with their own scenery. */

import type { SceneryPart } from './scenery-parts';

export const FORTS_PER_WORLD = 10;

export interface WorldTheme {
  name: string; // 'Meadow'
  sky: number;
  ground: number;
  dirt: number;
  hills: [number, number, number];
  /** The world's own scenery on top of the hills, as data: see `scenery-parts.ts` and `scenery-kit.ts`. */
  scenery: SceneryPart[];
  /** The Goblin King's cape and crown trim in this world. */
  kingCape: number;
  kingTrim: number;
  /** What else he wears: a fur collar, a headscarf instead of the beard, moss or an iron crown. */
  kingGear:
    | 'crown'
    | 'fur'
    | 'scarf'
    | 'moss'
    | 'iron'
    | 'wings'
    | 'crystal'
    | 'pirate'
    | 'candy'
    | 'space'
    | 'feathers'
    | 'ghost'
    | 'robot'
    | 'diver'
    | 'cowboy'
    | 'ninja'
    | 'caveman'
    | 'ringmaster'
    | 'dragon';
  /** The colour of stone blocks here (a dark obsidian in the Volcano). */
  stoneTint: number;
  /** How sturdy the forts here are: 1 in the Meadow, more in each later world (see `physics.build`). */
  sturdiness: number;
}

/** The usual grey of stone blocks. */
export const STONE_GREY = 0x8d8f94;

export const WORLDS: WorldTheme[] = [
  {
    name: 'Meadow',
    sky: 0x9fd8ff,
    ground: 0x6abf4b,
    dirt: 0xb08a5a,
    hills: [0x58b04a, 0x4ea143, 0x63b955],
    scenery: [],
    kingCape: 0x7b3fb5,
    kingTrim: 0xffcc33,
    kingGear: 'crown',
    stoneTint: STONE_GREY,
    sturdiness: 1.0,
  },
  {
    name: 'Snowy Peaks',
    sky: 0xcfe6f5,
    ground: 0xeef4f8,
    dirt: 0xc9d6df,
    hills: [0xdfe9f0, 0xc8d7e2, 0xf4f8fb],
    scenery: [{ part: 'snow', flakes: 150, fall: 1.1 }],
    kingCape: 0x5fb6e8,
    kingTrim: 0xffffff,
    kingGear: 'fur',
    stoneTint: STONE_GREY,
    sturdiness: 1.15,
  },
  {
    name: 'Desert Dunes',
    sky: 0xffd9a0,
    ground: 0xe8c483,
    dirt: 0xcfa565,
    hills: [0xdeb46e, 0xd2a35c, 0xe9c88a],
    scenery: [
      { part: 'dunes' },
      { part: 'sun-disc', scale: 2.2, x: -10, y: 28, color: 0xfff8dc },
      {
        part: 'cacti',
        at: [
          [4, -6, 1],
          [12, -9, 1.3],
          [42, -7, 1.1],
          [48, -10, 1.5],
          [54, -6, 0.9],
          [19, -13, 1.4],
        ],
      },
      { part: 'pyramid' },
    ],
    kingCape: 0xe0a526,
    kingTrim: 0xc0392b,
    kingGear: 'scarf',
    stoneTint: STONE_GREY,
    sturdiness: 1.3,
  },
  {
    name: 'Spooky Swamp',
    sky: 0x7a8f9e,
    ground: 0x4f6b3a,
    dirt: 0x5a4632,
    hills: [0x3e5a32, 0x34502b, 0x4a663b],
    scenery: [
      { part: 'fog', color: 0x7a8f9e, near: 30, far: 90 },
      {
        part: 'dead-trees',
        at: [
          [-3, -7, 1.0, 0.12],
          [8, -11, 1.3, -0.15],
          [16, -8, 0.9, 0.18],
          [37, -9, 1.2, -0.1],
          [45, -12, 1.5, 0.14],
          [55, -7, 1.0, -0.18],
          [28, -16, 1.6, 0.1],
        ],
      },
      {
        part: 'puddles',
        at: [
          [10, 3.5, 1.6],
          [40, 3.2, 1.9],
          [-2, 5.5, 1.4],
          [52, 5.8, 1.7],
          [19, -4.5, 1.8],
          [33, -5, 1.5],
        ],
      },
      { part: 'fireflies', count: 20 },
    ],
    kingCape: 0x4b6b2f,
    kingTrim: 0x9b59b6,
    kingGear: 'moss',
    stoneTint: STONE_GREY,
    sturdiness: 1.55,
  },
  {
    name: 'Volcano',
    sky: 0xf2a07b,
    ground: 0x5b4a45,
    dirt: 0x3d302c,
    hills: [0x4a3b37, 0x6b3f2f, 0x3a2e2b],
    scenery: [
      { part: 'cloud-tint', a: 0x8c7b7a, b: 0x8c7b7a },
      { part: 'volcano' },
      {
        part: 'cracks',
        at: [
          [2, 4.5, 3.2, 0.3],
          [9, 6.5, 2.4, -0.5],
          [-3, 3.2, 2.0, 0.8],
          [15, 4.0, 2.8, -0.2],
          [40, 4.8, 3.0, 0.4],
          [47, 3.4, 2.2, -0.7],
          [54, 6.0, 2.6, 0.1],
          [33, -4.5, 3.5, 0.6],
          [22, -6.0, 3.0, -0.3],
        ],
      },
      { part: 'embers', count: 28 },
    ],
    kingCape: 0xb3261e,
    kingTrim: 0x222222,
    kingGear: 'iron',
    stoneTint: 0x3a3340,
    sturdiness: 1.75,
  },
  {
    name: 'Sky Castle',
    sky: 0xffb38a,
    ground: 0xfdf6ff,
    dirt: 0xf3e6f7,
    hills: [0xffe0ec, 0xf6d0e8, 0xfff2f8],
    scenery: [
      { part: 'cloud-tint', a: 0xffc2d8, b: 0xffe0a0 },
      { part: 'sun-disc', scale: 3.4, x: 14, y: 9, color: 0xff8f3d },
      { part: 'cloud-bank' },
      { part: 'islands', count: 5 },
      { part: 'birds', count: 4 },
    ],
    kingCape: 0x8ec9ff,
    kingTrim: 0xffcc33,
    kingGear: 'wings',
    stoneTint: 0xe9e4f2,
    sturdiness: 1.8,
  },
  {
    name: 'Crystal Caves',
    sky: 0x1d1636,
    ground: 0x3b3150,
    dirt: 0x2c2440,
    hills: [0x4a3d66, 0x3d3258, 0x56487a],
    scenery: [
      { part: 'lighting', hemi: 0xb4b8ff, hemiIntensity: 1.2, sun: 0xc8d0ff, sunIntensity: 1.35 },
      { part: 'no-sky' },
      { part: 'caves' },
    ],
    kingCape: 0x9b59ff,
    kingTrim: 0x7fe7ff,
    kingGear: 'crystal',
    stoneTint: 0x6f6a85,
    sturdiness: 1.9,
  },
  {
    name: 'Pirate Cove',
    sky: 0x8fd6ff,
    ground: 0xf2d9a0,
    dirt: 0xe0c07f,
    hills: [0xe8cf94, 0xdcc283, 0xf0dca8],
    scenery: [{ part: 'dunes' }, { part: 'pirate' }],
    kingCape: 0xc0392b,
    kingTrim: 0xffd54f,
    kingGear: 'pirate',
    stoneTint: 0x9b8b73,
    sturdiness: 2.0,
  },
  {
    name: 'Candy Land',
    sky: 0xffc8e6,
    ground: 0xb8f2d8,
    dirt: 0xffd1dc,
    hills: [0xff9ec7, 0xffb3d6, 0xa8e6cf],
    scenery: [{ part: 'dunes' }, { part: 'candy' }],
    kingCape: 0xff6fb5,
    kingTrim: 0xffffff,
    kingGear: 'candy',
    stoneTint: 0xf5e6c8,
    sturdiness: 2.1,
  },
  {
    name: 'Moon Base',
    sky: 0x0b0f2a,
    ground: 0xb8b8c0,
    dirt: 0x9a9aa4,
    hills: [0xa6a6b0, 0x93939e, 0xc2c2ca],
    scenery: [
      { part: 'lighting', hemi: 0xdfe6ff, hemiIntensity: 1.7, sun: 0xe6edff, sunIntensity: 1.7 },
      { part: 'no-sky' },
      { part: 'dunes' },
      { part: 'moon' },
    ],
    kingCape: 0x3f51b5,
    kingTrim: 0xffd54f,
    kingGear: 'space',
    stoneTint: 0xa8adb8,
    sturdiness: 2.2,
  },
  {
    name: 'Jungle Temple',
    sky: 0xa8e6ff,
    ground: 0x5b8c3a,
    dirt: 0x7a5a3a,
    hills: [0x3f7a2e, 0x356b27, 0x4c8a36],
    scenery: [{ part: 'jungle' }],
    kingCape: 0x2e7d32,
    kingTrim: 0xffc107,
    kingGear: 'feathers',
    stoneTint: 0x8f9a7a,
    sturdiness: 3.0,
  },
  {
    name: 'Haunted Castle',
    sky: 0x2a1f4f,
    ground: 0x4a5a3a,
    dirt: 0x3e3328,
    hills: [0x2f3d2a, 0x283424, 0x37472f],
    scenery: [
      { part: 'lighting', hemi: 0xc9c0ff, hemiIntensity: 1.5, sun: 0xd8d0ff, sunIntensity: 1.55 },
      { part: 'no-sky' },
      { part: 'haunted' },
    ],
    kingCape: 0x5e35b1,
    kingTrim: 0xc6ff00,
    kingGear: 'ghost',
    stoneTint: 0x7d7f8c,
    sturdiness: 3.2,
  },
  {
    name: 'Robot Factory',
    sky: 0x37474f,
    ground: 0x607d8b,
    dirt: 0x546e7a,
    hills: [0x455a64, 0x3d5059, 0x4f6570],
    scenery: [{ part: 'no-sky' }, { part: 'factory' }],
    kingCape: 0xff7043,
    kingTrim: 0xffeb3b,
    kingGear: 'robot',
    stoneTint: 0x90a4ae,
    sturdiness: 3.4,
  },
  {
    name: 'Underwater Reef',
    sky: 0x0e6f8f,
    ground: 0xe3cf98,
    dirt: 0xc9b07a,
    hills: [0x1b8a8f, 0x167a80, 0x22979c],
    scenery: [
      { part: 'lighting', hemi: 0xb8f0e6, hemiIntensity: 1.25, sun: 0xc8ffee, sunIntensity: 1.3 },
      { part: 'no-sky' },
      { part: 'fog', color: 0x0e6f8f, near: 30, far: 130 },
      { part: 'reef' },
    ],
    kingCape: 0x00bfa5,
    kingTrim: 0xffd54f,
    kingGear: 'diver',
    stoneTint: 0xb0bec5,
    sturdiness: 3.55,
  },
  {
    name: 'Wild West Town',
    sky: 0xffa36c,
    ground: 0xd9a066,
    dirt: 0xb07a45,
    hills: [0xc4683a, 0xb35c32, 0xd27a48],
    scenery: [
      { part: 'cloud-tint', a: 0xffc2a0, b: 0xffd9b0 },
      { part: 'sun-disc', scale: 4, x: 8, y: 7, color: 0xff6a2a },
      {
        part: 'cacti',
        at: [
          [-14, -8, 1.2],
          [-6, -12, 1],
          [16, -9, 1.4],
          [30, -12, 1.1],
          [46, -8, 1.3],
          [60, -11, 1],
        ],
      },
      { part: 'western' },
    ],
    kingCape: 0x8d6e63,
    kingTrim: 0xffd54f,
    kingGear: 'cowboy',
    stoneTint: 0xd7a77a,
    sturdiness: 3.7,
  },
  {
    name: 'Ninja Dojo',
    sky: 0x5c4b8a,
    ground: 0x7cb342,
    dirt: 0x6d4c41,
    hills: [0x4a6b3a, 0x40603a, 0x557a44],
    scenery: [
      { part: 'cloud-tint', a: 0xf4a6c0, b: 0xffc0cb },
      { part: 'sun-disc', scale: 3, x: 6, y: 3, color: 0xffd9a8 },
      { part: 'dojo' },
    ],
    kingCape: 0x212121,
    kingTrim: 0xd32f2f,
    kingGear: 'ninja',
    stoneTint: 0xbcaaa4,
    sturdiness: 3.85,
  },
  {
    name: 'Dino Valley',
    sky: 0x9ccc65,
    ground: 0x689f38,
    dirt: 0x795548,
    hills: [0x558b2f, 0x4e7f2b, 0x619b35],
    scenery: [
      { part: 'cloud-tint', a: 0xfff3c4, b: 0xffe9a8 },
      { part: 'volcano' },
      { part: 'embers', count: 12 },
      { part: 'dino' },
    ],
    kingCape: 0xa1887f,
    kingTrim: 0xf5f5f5,
    kingGear: 'caveman',
    stoneTint: 0xa1887f,
    sturdiness: 4.0,
  },
  {
    name: 'Circus Big Top',
    sky: 0x3a1f5c,
    ground: 0xc62828,
    dirt: 0x8e2424,
    hills: [0x6a1b9a, 0x5e1789, 0x7b23ab],
    scenery: [
      { part: 'lighting', hemi: 0xffe0b8, hemiIntensity: 1.3, sun: 0xffd9a0, sunIntensity: 1.3 },
      { part: 'no-sky' },
      { part: 'circus' },
    ],
    kingCape: 0xd50000,
    kingTrim: 0xffd700,
    kingGear: 'ringmaster',
    stoneTint: 0xffe0b2,
    sturdiness: 4.15,
  },
  {
    name: "Dragon's Lair",
    sky: 0x1a1020,
    ground: 0x4e342e,
    dirt: 0x3e2723,
    hills: [0x3b2a2a, 0x332424, 0x443030],
    scenery: [
      { part: 'lighting', hemi: 0xffb878, hemiIntensity: 1.1, sun: 0xff9f55, sunIntensity: 1.1 },
      { part: 'no-sky' },
      { part: 'dragon' },
      { part: 'embers', count: 40 },
    ],
    kingCape: 0x1b5e20,
    kingTrim: 0xffc107,
    kingGear: 'dragon',
    stoneTint: 0x8d6e63,
    sturdiness: 4.3,
  },
];

export const worldOf = (fortIndex: number): number => Math.floor(fortIndex / FORTS_PER_WORLD);
export const isWorldFort = (fortIndex: number): boolean =>
  fortIndex % FORTS_PER_WORLD === FORTS_PER_WORLD - 1;
export const isWorldStart = (fortIndex: number): boolean => fortIndex % FORTS_PER_WORLD === 0;
