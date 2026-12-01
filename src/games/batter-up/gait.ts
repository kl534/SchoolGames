/**
 * How a person gets up to speed: from a standing start he speeds up evenly for `RAMP` seconds, then
 * runs at his top speed. Pure maths shared by the planner and the people, so the script and the
 * runner agree on when he arrives.
 */

/** Seconds to reach top speed from standing. */
export const RAMP = 0.35;

/** Seconds to run `d` from standing at top speed `speed`. */
export function runTime(d: number, speed: number): number {
  if (d <= 0) return 0;
  return d < (speed * RAMP) / 2 ? Math.sqrt((2 * d * RAMP) / speed) : d / speed + RAMP / 2;
}

/** How far along a run of `d` he is `t` seconds after setting off from standing (the inverse of `runTime`). */
export function runDistance(t: number, d: number, speed: number): number {
  if (t <= 0) return 0;
  const along = t < RAMP ? (speed * t * t) / (2 * RAMP) : speed * t - (speed * RAMP) / 2;
  return Math.min(along, d);
}
