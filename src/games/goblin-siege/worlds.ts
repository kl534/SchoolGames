/** The worlds of Goblin Siege (pure data, no three.js): ten forts each, with their own scenery. */

export const FORTS_PER_WORLD = 10;

export interface WorldTheme {
  name: string; // 'Meadow'
  sky: number;
  ground: number;
  dirt: number;
  hills: [number, number, number];
  /** Snowfall and white hill caps (Snowy Peaks only for now). */
  snow: boolean;
}

export const WORLDS: WorldTheme[] = [
  {
    name: 'Meadow',
    sky: 0x9fd8ff,
    ground: 0x6abf4b,
    dirt: 0xb08a5a,
    hills: [0x58b04a, 0x4ea143, 0x63b955],
    snow: false,
  },
  {
    name: 'Snowy Peaks',
    sky: 0xcfe6f5,
    ground: 0xeef4f8,
    dirt: 0xc9d6df,
    hills: [0xdfe9f0, 0xc8d7e2, 0xf4f8fb],
    snow: true,
  },
  {
    name: 'Desert Dunes',
    sky: 0xffd9a0,
    ground: 0xe8c483,
    dirt: 0xcfa565,
    hills: [0xdeb46e, 0xd2a35c, 0xe9c88a],
    snow: false,
  },
  {
    name: 'Spooky Swamp',
    sky: 0x7a8f9e,
    ground: 0x4f6b3a,
    dirt: 0x5a4632,
    hills: [0x3e5a32, 0x34502b, 0x4a663b],
    snow: false,
  },
  {
    name: 'Volcano',
    sky: 0xf2a07b,
    ground: 0x5b4a45,
    dirt: 0x3d302c,
    hills: [0x4a3b37, 0x6b3f2f, 0x3a2e2b],
    snow: false,
  },
];

export const worldOf = (fortIndex: number): number => Math.floor(fortIndex / FORTS_PER_WORLD);
export const isWorldFort = (fortIndex: number): boolean =>
  fortIndex % FORTS_PER_WORLD === FORTS_PER_WORLD - 1;
export const isWorldStart = (fortIndex: number): boolean => fortIndex % FORTS_PER_WORLD === 0;
