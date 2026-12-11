/**
 * Low gravity zones (cannon-es only, no three.js): a round patch of the Moon where everything
 * feels half gravity. Each step a moving body whose centre is inside gets an upward force of
 * `mass x GRAVITY x (1 - ZONE_GRAVITY)`, so the rock curves upward through it and blocks drift down.
 */
import { Body } from 'cannon-es';
import { FORT_X, type ZoneSpec } from './forts';
import { GRAVITY } from './rules';

/** The share of normal gravity felt inside a zone. */
export const ZONE_GRAVITY = 0.5;
/** A zone's radius (m) is between these. */
export const ZONE_R_MIN = 1.5;
export const ZONE_R_MAX = 3.5;
/** A zone may reach out in front of the fort down to this fort-local x. */
export const ZONE_X_MIN = -8;

/** Whether the point (world metres) is inside the zone (fort-local spec). */
export const inZone = (z: ZoneSpec, x: number, y: number): boolean =>
  (x - FORT_X - z.x) ** 2 + (y - z.y) ** 2 <= z.r * z.r;

/** Adds the zones' lift to every awake dynamic body whose centre is inside one. */
export function applyZones(zones: ZoneSpec[], bodies: Body[]): void {
  if (zones.length === 0) return;
  for (const body of bodies) {
    if (body.type !== Body.DYNAMIC || body.sleepState === Body.SLEEPING) continue;
    if (zones.some((z) => inZone(z, body.position.x, body.position.y))) {
      body.force.y += body.mass * GRAVITY * (1 - ZONE_GRAVITY);
    }
  }
}
