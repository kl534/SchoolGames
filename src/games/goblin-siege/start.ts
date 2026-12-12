/** Where a Goblin Siege run starts: the worlds the picker opens and the fort in each. Pure. */
import { FORTS } from './forts';
import { FORTS_PER_WORLD, worldOf } from './worlds';

/**
 * The furthest fort reached after a clear that leads to `next`: it never goes down, and looping
 * back to the first fort after the grand finish keeps the last one.
 */
export function reachedAfter(reached: number, current: number, next: number): number {
  return Math.max(reached, current, next);
}

/** How many worlds the player may start in: every world up to the one of the furthest fort. */
export function worldsOpen(reached: number, count = FORTS.length): number {
  return worldOf(Math.min(Math.max(0, reached), count - 1)) + 1;
}

/** Where a run in `world` starts: the saved fort when it is in that world, else its first fort. */
export function startFortIn(world: number, current: number): number {
  return worldOf(current) === world ? current : world * FORTS_PER_WORLD;
}
