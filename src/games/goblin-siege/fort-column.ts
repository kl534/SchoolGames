/** The `column` and frame helpers the world files build with (apart from `forts.ts`, so no import cycle). */
import type { BlockKind, BlockSpec } from './forts';

const round = (n: number) => Math.round(n * 1000) / 1000;

/** Blocks of one width stacked up from `base`: each entry is a kind and a height. */
export function column(x: number, w: number, parts: [BlockKind, number][], base = 0): BlockSpec[] {
  let bottom = base;
  return parts.map(([kind, h]) => {
    const block = { kind, x, y: round(bottom + h / 2), w, h };
    bottom += h;
    return block;
  });
}

export const POST = 0.4; // m, a thin post
export const PLANK = 0.3; // m, a plank

/**
 * A frame: two posts of height `h` standing on `base` and a plank across their tops. The plank is
 * `w` wide and the posts sit inside its ends; its top is at `base + h + PLANK`. A goblin stands on
 * the plank.
 */
export function frame(
  x: number,
  w: number,
  base: number,
  h: number,
  post: BlockKind = 'wood',
  plank: BlockKind = 'wood',
  postW = POST,
): BlockSpec[] {
  const dx = w / 2 - postW / 2;
  return [
    ...column(x - dx, postW, [[post, h]], base),
    ...column(x + dx, postW, [[post, h]], base),
    ...column(x, w, [[plank, PLANK]], round(base + h)),
  ];
}

/** Frames stacked in storeys of the given heights (each storey's posts stand on the plank below). */
export function tower(
  x: number,
  w: number,
  storeys: number[],
  base = 0,
  post: BlockKind = 'wood',
  plank: BlockKind = 'wood',
): BlockSpec[] {
  const out: BlockSpec[] = [];
  let bottom = base;
  for (const h of storeys) {
    out.push(...frame(x, w, bottom, h, post, plank));
    bottom = round(bottom + h + PLANK);
  }
  return out;
}
