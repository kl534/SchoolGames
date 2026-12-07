/** The goblin forts (pure data): blocks of wood, stone and ice, with goblins standing on top. */
import { MEADOW_FORTS } from './forts-meadow';
import { DESERT_FORTS } from './forts-desert';
import { SNOWY_FORTS } from './forts-snowy';

export type BlockKind = 'wood' | 'stone' | 'ice' | 'tnt' | 'jelly';
/** An axis-aligned box: centre in fort-local metres (x = 0 is the fort's middle, y = 0 the ground). */
export interface BlockSpec {
  kind: BlockKind;
  x: number;
  y: number;
  w: number;
  h: number;
}
/**
 * How thick a block of each kind may be: its shorter side (`min(w, h)`) is at most this. Forts are
 * made of thin posts, planks and small cubes, so rubble never piles up into a shield.
 */
export const MAX_THICK: Record<BlockKind, number> = {
  wood: 0.5,
  stone: 0.5,
  ice: 1.0,
  tnt: 1.0,
  jelly: 1.2,
};
export type GoblinKind = 'plain' | 'helmet' | 'king' | 'balloon';
/** A goblin stands on the highest block top under its x. */
export interface GoblinSpec {
  x: number;
  /** Absent means 'plain'. */
  kind?: GoblinKind;
  /** A balloon goblin's centre height (required for `balloon`; the others stand on a block). */
  y?: number;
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
export const BALLOON_R = 0.45; // m, the red balloon
export const BALLOON_UP = 0.95; // m from the goblin's centre to the balloon's centre
export const MAX_FORT_W = 12;
export const MAX_FORT_H = 12;

/** A goblin's box: the King is bigger. */
export function goblinSize(g: GoblinSpec): { w: number; h: number } {
  return g.kind === 'king' ? { w: KING_W, h: KING_H } : { w: GOBLIN_W, h: GOBLIN_H };
}

export { column } from './fort-column';

/** Every fort in order; a world's forts are in its own file. */
export const FORTS: Fort[] = [...MEADOW_FORTS, ...SNOWY_FORTS, ...DESERT_FORTS];

/**
 * The tie point of a balloon goblin: the top of the highest block under its x (or the ground),
 * and that block's index (-1 for the ground).
 */
export function balloonTie(fort: Fort, g: GoblinSpec): { x: number; top: number; block: number } {
  let top = 0;
  let block = -1;
  fort.blocks.forEach((b, i) => {
    if (Math.abs(g.x - b.x) < b.w / 2 && b.y + b.h / 2 > top) {
      top = b.y + b.h / 2;
      block = i;
    }
  });
  return { x: g.x, top, block };
}

/** Centre y of a goblin: a balloon goblin's own height, else the highest block top under its x plus half its height. */
export function goblinY(fort: Fort, g: GoblinSpec): number {
  if (g.kind === 'balloon') return g.y ?? 0;
  return balloonTie(fort, g).top + goblinSize(g).h / 2;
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
    maxY = Math.max(
      maxY,
      g.kind === 'balloon'
        ? goblinY(fort, g) + BALLOON_UP + BALLOON_R
        : goblinY(fort, g) + size.h / 2,
    );
  }
  return { minX, maxX, maxY };
}
