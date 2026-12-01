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

/** The top speed that gets a runner `d` units from standing in `t` seconds (the inverse of `runTime` in speed). */
export function speedToCover(d: number, t: number): number {
  if (d <= 0) return 0;
  const time = Math.max(t, 1e-3);
  // Long enough to reach top speed: d = s * (t - RAMP / 2). Otherwise it speeds up the whole way.
  if (time >= RAMP) return d / (time - RAMP / 2);
  return (2 * d * RAMP) / (time * time);
}

/** Seconds to cover `d` at `speed`: from standing it speeds up first; already running it does not. */
export const travelTime = (d: number, speed: number, running: boolean): number =>
  running ? d / speed : runTime(d, speed);
