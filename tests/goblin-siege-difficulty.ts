/**
 * How many rocks the sloppy-player audit needs, per world (the table the difficulty test checks
 * against the saved audit results). Worlds 1 to 7 are checked against their old baselines
 * (`goblin-siege-baseline.ts`) in `goblin-siege-audit.test.ts`; every world from 8 on has a row.
 *
 * - `minAverage`: the world's forts average at least this many rocks (seeds 1 to 3).
 * - `minFort`: no single fort averages under this.
 * - `overPrevious`: the world averages at least this much more than the world before.
 *
 * A world added after the last row needs no row: its average must be at least the previous world's
 * saved average + `NEXT_WORLD_STEP`, and no fort under `NEXT_WORLD_MIN_FORT`.
 */
export interface WorldDifficulty {
  /** The world's number, 1-based (Pirate Cove is 8). */
  world: number;
  minAverage?: number;
  minFort?: number;
  overPrevious?: number;
}

export const NEXT_WORLD_STEP = 0.2;
export const NEXT_WORLD_MIN_FORT = 4.5;

export const DIFFICULTY: WorldDifficulty[] = [
  { world: 8, minAverage: 5.5, minFort: 3 },
  { world: 9, minAverage: 5.8, minFort: 3 },
  { world: 10, minAverage: 7.4, minFort: 4 },
  { world: 11, minAverage: 8.0, minFort: 4.5 },
  { world: 12, minAverage: 9.73, minFort: 4.5, overPrevious: 0.2 },
  { world: 13, minAverage: 10.57, minFort: 4.5, overPrevious: 0.2 },
  // From World 14 on the owner chose to hold steady at 10.0 (2026-12-13): sturdiness above 3 adds
  // no difficulty any more (block friction is capped at 0.7), so a climb of 0.2 a world stalled.
  { world: 14, minAverage: 10.0, minFort: 4.5 },
  { world: 15, minAverage: 10.0, minFort: 4.5 },
  // The owner set 8.0 for the pendulum worlds (16 to 19) on 2026-12-14.
  { world: 16, minAverage: 8.0, minFort: 4.5 },
  { world: 17, minAverage: 8.0, minFort: 4.5 },
  { world: 18, minAverage: 8.0, minFort: 4.5 },
  { world: 19, minAverage: 8.0, minFort: 4.5 },
];
