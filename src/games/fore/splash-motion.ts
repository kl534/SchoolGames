/**
 * The numbers of a ball splashing into a pond, pure (no three.js, no DOM): yards and seconds, the
 * splash point is the origin and y = 0 is the water's surface. `splash.ts` draws them.
 */
import { seededRandom } from '../../shared/random';
import type { XZ } from './course';

/** The camera stays on the splash this long before gliding to the drop spot. */
export const SPLASH_HOLD = 1.5;
/** The camera's glide to the drop spot. */
export const DROP_GLIDE = 1.0;
/** Everything has faded by then. */
export const SPLASH_SECONDS = 2.6;
/** yd/s squared (9.8 m/s squared). */
export const GRAVITY = 10.7;
export const DROP_COUNT = 40;
/** The droplets on the low tier (a Chromebook). */
export const DROP_COUNT_LOW = 16;
/** The scale of a ball that ran or skidded in. */
export const SMALL_SPLASH = 0.55;
/** The dropped ball: where it starts above its lie, how long it takes to settle. */
export const DROP_HEIGHT = 0.6;
export const DROP_FALL = 0.5;
const BOUNCE_HEIGHT = 0.12;
const RIPPLE_GAP = 0.35;
const RIPPLE_LIFE = 1.8;
/** The splash must be this close to where the ball landed to count as a plunge. */
const PLUNGE_NEAR = 0.5;

export interface Drop {
  vx: number;
  vy: number;
  vz: number;
  r: number;
}

/** The crown of droplets, the same for the same `seed`. */
export function splashDrops(seed: number, scale: number, count = DROP_COUNT): Drop[] {
  const rand = seededRandom(seed);
  const drops: Drop[] = [];
  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const out = (1.2 + rand() * 1.4) * scale;
    drops.push({
      vx: Math.cos(angle) * out,
      vy: (3.5 + rand() * 2.8) * Math.sqrt(scale),
      vz: Math.sin(angle) * out,
      r: (0.04 + rand() * 0.06) * (0.6 + 0.4 * scale),
    });
  }
  return drops;
}

/** Where a drop is at `t`, or null once it has fallen back to the water (after t > 0). */
export function dropPos(d: Drop, t: number): { x: number; y: number; z: number } | null {
  const y = d.vy * t - (GRAVITY * t * t) / 2;
  if (t > 0 && y < 0) return null;
  return { x: d.vx * t, y, z: d.vz * t };
}

const clamp01 = (u: number): number => Math.min(1, Math.max(0, u));

/** The spray column: it shoots up, holds, and collapses. */
export function columnAt(
  t: number,
  scale: number,
): { height: number; radius: number; opacity: number } {
  if (t >= 0.6) return { height: 0, radius: 0.25 * scale, opacity: 0 };
  const rise = 1 - Math.pow(1 - clamp01(t / 0.12), 3);
  const height = 1.5 * scale * (t <= 0.2 ? rise : 1 - (t - 0.2) / 0.4);
  return {
    height: Math.max(0, height),
    radius: (0.12 + 0.13 * (t / 0.6)) * scale,
    opacity: t <= 0.2 ? 0.85 : 0.85 * (1 - (t - 0.2) / 0.4),
  };
}

/** Ripple `k` spreads from `k * 0.35` s for 1.8 s; null outside that. */
export function rippleAt(
  k: 0 | 1 | 2,
  t: number,
  scale: number,
): { radius: number; opacity: number } | null {
  const age = t - k * RIPPLE_GAP;
  if (age < 0 || age > RIPPLE_LIFE) return null;
  const u = age / RIPPLE_LIFE;
  return { radius: (0.3 + 3.7 * Math.pow(u, 0.7)) * scale, opacity: 0.6 * (1 - u) };
}

/** The patch of foam: it spreads, holds, then fades out by `SPLASH_SECONDS`. */
export function foamAt(t: number, scale: number): { radius: number; opacity: number } {
  const u = clamp01(t / 0.3);
  const radius = (0.4 + 0.7 * (1 - (1 - u) * (1 - u))) * scale;
  const opacity = t <= 0.8 ? 0.75 : 0.75 * clamp01((SPLASH_SECONDS - t) / (SPLASH_SECONDS - 0.8));
  return { radius, opacity };
}

/** 1, or `SMALL_SPLASH` when the ball ran into the water away from where it landed, or was a duff. */
export function splashScale(land: XZ, splash: XZ, duff: boolean): number {
  if (duff) return SMALL_SPLASH;
  return Math.hypot(land.x - splash.x, land.z - splash.z) > PLUNGE_NEAR ? SMALL_SPLASH : 1;
}

/** The seed that makes the same shot splash the same way. */
export const splashSeed = (splash: XZ): number =>
  Math.round(splash.x * 100) * 31 + Math.round(splash.z * 100);

/** When the dropped ball first touches its lie. */
const TOUCH = Math.sqrt((2 * DROP_HEIGHT) / GRAVITY);

/** Height of the dropped ball above its lie, `u` seconds since the drop started. */
export function penaltyDropY(u: number): number {
  if (u <= 0) return DROP_HEIGHT;
  if (u < TOUCH) return DROP_HEIGHT - (GRAVITY * u * u) / 2;
  if (u >= DROP_FALL) return 0;
  const w = (u - TOUCH) / (DROP_FALL - TOUCH);
  return 4 * BOUNCE_HEIGHT * w * (1 - w);
}
