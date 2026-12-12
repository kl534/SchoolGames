/** The worlds of Goblin Siege (pure data, no three.js): ten forts each, with their own scenery. */

export const FORTS_PER_WORLD = 10;

export interface WorldTheme {
  name: string; // 'Meadow'
  sky: number;
  ground: number;
  dirt: number;
  hills: [number, number, number];
  /** The world's own scenery on top of the hills: snow, desert dunes and cacti, and so on. */
  extras:
    | 'none'
    | 'snow'
    | 'desert'
    | 'swamp'
    | 'volcano'
    | 'sky'
    | 'caves'
    | 'pirate'
    | 'candy'
    | 'moon'
    | 'jungle'
    | 'haunted'
    | 'factory';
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
    | 'robot';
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
    extras: 'none',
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
    extras: 'snow',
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
    extras: 'desert',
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
    extras: 'swamp',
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
    extras: 'volcano',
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
    extras: 'sky',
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
    extras: 'caves',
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
    extras: 'pirate',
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
    extras: 'candy',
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
    extras: 'moon',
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
    extras: 'jungle',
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
    extras: 'haunted',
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
    extras: 'factory',
    kingCape: 0xff7043,
    kingTrim: 0xffeb3b,
    kingGear: 'robot',
    stoneTint: 0x90a4ae,
    sturdiness: 3.4,
  },
];

export const worldOf = (fortIndex: number): number => Math.floor(fortIndex / FORTS_PER_WORLD);
export const isWorldFort = (fortIndex: number): boolean =>
  fortIndex % FORTS_PER_WORLD === FORTS_PER_WORLD - 1;
export const isWorldStart = (fortIndex: number): boolean => fortIndex % FORTS_PER_WORLD === 0;
