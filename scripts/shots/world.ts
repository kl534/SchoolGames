/** Pure part of `npm run shots:world`: which pages make up a world's standard set of shots. */
import { FORTS_PER_WORLD } from '../../src/games/goblin-siege/worlds';

export interface WorldShot {
  /** A `npm run shots` target: `goblin-siege?...`. */
  target: string;
  /** Written in the tile's corner. */
  label: string;
  /** Milliseconds to wait after the page loads (the results and finale come later). */
  wait: number;
}

export interface WorldSheet {
  /** File name without the folder: `world-13-forts-1-5.jpg`. */
  file: string;
  shots: WorldShot[];
}

/** A shot that clears the fort with the first fling, so the results come up. */
export const CLEAR_SHOT = '38,0.78';
const FORT_WAIT = 3000;
const BANNER_WAIT = 800;
const RESULTS_WAIT = 12_000;

/**
 * The standard sheets for a world (`world` is 1-based): its ten forts in the fort view (the
 * fling opens without the question), the world banner (its first fort with the intro), its
 * world fort's results and, for the last world, the finale. `worldCount` is how many worlds exist.
 */
export function worldSheets(world: number, worldCount: number): WorldSheet[] {
  if (!Number.isInteger(world) || world < 1 || world > worldCount) {
    throw new Error(`World ${world} does not exist: use a number from 1 to ${worldCount}`);
  }
  const first = (world - 1) * FORTS_PER_WORLD;
  const last = first + FORTS_PER_WORLD - 1;
  const fort = (i: number): WorldShot => ({
    target: `goblin-siege?fort=${i}&fling=1`,
    label: `fort ${i + 1}`,
    wait: FORT_WAIT,
  });
  const range = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, n) => fort(first + from + n));
  const closing: WorldShot[] = [
    { target: `goblin-siege?fort=${first}`, label: `world ${world} banner`, wait: BANNER_WAIT },
    {
      target: `goblin-siege?fort=${last}&fling=1&cleared=1&shot=${CLEAR_SHOT}`,
      label: `fort ${last + 1} results`,
      wait: RESULTS_WAIT,
    },
  ];
  if (world === worldCount) {
    closing.push({ target: 'goblin-siege?finale=1&fling=1', label: 'finale', wait: FORT_WAIT });
  }
  return [
    { file: `world-${world}-forts-1-5.jpg`, shots: range(0, 4) },
    { file: `world-${world}-forts-6-10.jpg`, shots: range(5, 9) },
    { file: `world-${world}-banner-results.jpg`, shots: closing },
  ];
}
