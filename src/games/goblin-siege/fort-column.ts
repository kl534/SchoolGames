/** The `column` helper the world files build with (apart from `forts.ts`, so no import cycle). */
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
