/**
 * Teleport portals (cannon-es only, no three.js, wired from `physics.ts`): a pair of glowing
 * rings. A rock that flies into one comes out of the other at the same speed and spin, and cannot
 * enter any portal for `PORTAL_GAP` seconds so it does not bounce straight back. Only the rock
 * (and the Mega Boulder) teleports: blocks, goblins and boulders pass through a ring untouched.
 */
import { FORT_X } from './forts';

/** Two ring centres, fort-local metres. */
export interface PortalPairSpec {
  a: { x: number; y: number };
  b: { x: number; y: number };
}

/** A ring's radius (m): the rock goes through when its centre gets this close to a ring's centre. */
export const PORTAL_R = 0.8;
/** Seconds after a teleport before the rock can enter a portal again. */
export const PORTAL_GAP = 0.4;
/** Ring `a` may sit out in front of the fort down to this fort-local x. */
export const PORTAL_X_MIN = -8;
/** The ring colours: `a` swirly green, `b` swirly purple, in every pair. */
export const PORTAL_COLOR_A = 0x76ff03;
export const PORTAL_COLOR_B = 0xd500f9;

export interface PortalHit {
  pair: number;
  from: 'a' | 'b';
  /** The ring the rock entered and the ring it comes out of (world metres). */
  enter: { x: number; y: number };
  exit: { x: number; y: number };
}

/** The portal the point (world metres) is inside, or null: the first pair and ring in order. */
export function portalHit(pairs: PortalPairSpec[], x: number, y: number): PortalHit | null {
  for (let i = 0; i < pairs.length; i++) {
    for (const from of ['a', 'b'] as const) {
      const ring = pairs[i][from];
      const other = pairs[i][from === 'a' ? 'b' : 'a'];
      if (Math.hypot(x - FORT_X - ring.x, y - ring.y) <= PORTAL_R) {
        return {
          pair: i,
          from,
          enter: { x: FORT_X + ring.x, y: ring.y },
          exit: { x: FORT_X + other.x, y: other.y },
        };
      }
    }
  }
  return null;
}
