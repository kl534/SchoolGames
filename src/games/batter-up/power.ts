/**
 * The power bar: after a right answer a bar swings empty and full again and again, and the height
 * it is tapped at sets the odds of the play. Pure maths; the picture is in `powerbar.ts`.
 */

/** Seconds for one empty-to-full swing after an instant answer. */
export const BAR_QUICK = 0.7;
/** The same, when the whole clock was used. */
export const BAR_SLOW = 0.3;
/** The bar's height is the triangle wave to this power: fast at the top, slow at the bottom. */
export const BAR_CURVE = 2;
/** The top 6 % of the bar: a perfect tap. */
export const PERFECT = 0.94;
/** Batting bands: at least HIGH is strong, at least LOW is solid, under it is weak. */
export const HIGH = 0.8;
export const LOW = 0.3;
/** Pitching bands: LOW, PITCH_HIGH and PERFECT. */
export const PITCH_HIGH = 0.7;

/** The sweep for an answer that took `used` of a `clock` second clock: slower answers, faster bar. */
export function barSweep(used: number, clock: number): number {
  const share = clock > 0 ? Math.min(Math.max(used / clock, 0), 1) : 0;
  return BAR_QUICK + (BAR_SLOW - BAR_QUICK) * share;
}

/**
 * The bar's height, 0 to 1, `t` seconds after it opened: 0 at t = 0, 1 at t = sweep, 0 at
 * 2 * sweep, and so on. The triangle wave goes through `BAR_CURVE`.
 */
export function barPower(t: number, sweep: number): number {
  const p = (((t / sweep) % 2) + 2) % 2;
  const u = p <= 1 ? p : 2 - p;
  return u ** BAR_CURVE;
}

/** When the bar is full for the `k`th time (k = 0, 1, ...), seconds after it opened. */
export const passTime = (k: number, sweep: number): number => sweep * (2 * k + 1);

/** The first time it is full at `t` seconds or later (as `k`). */
export const nextPass = (t: number, sweep: number): number =>
  Math.max(0, Math.ceil((t / sweep - 1) / 2 - 1e-9));

export type BatZone = 'perfect' | 'strong' | 'solid' | 'weak';
export type PitchZone = 'perfect' | 'high' | 'middle' | 'low';

export function batZone(p: number): BatZone {
  if (p >= PERFECT) return 'perfect';
  if (p >= HIGH) return 'strong';
  if (p >= LOW) return 'solid';
  return 'weak';
}

export function pitchZone(p: number): PitchZone {
  if (p >= PERFECT) return 'perfect';
  if (p >= PITCH_HIGH) return 'high';
  if (p >= LOW) return 'middle';
  return 'low';
}
