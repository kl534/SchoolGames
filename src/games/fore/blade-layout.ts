/**
 * Where the close grass blades round the ball stand, as plain numbers: pure, no three.js and no
 * DOM, so the blades worker (`blades-worker.ts`) can lay them out off the main thread.
 */
import { seededRandom } from '../../shared/random';
import { grown, inShape, surfaceAt, type Hole } from './course';
import { nearCartPath } from './scenery';
import { groundY } from './terrain';

/** Blades grow within this many yards of the ball. */
export const BLADE_RANGE = 22;
const BLADE_HEIGHT: readonly [number, number] = [0.05, 0.11];

export interface Spot {
  x: number;
  z: number;
  yaw: number;
  /** Height in yards. */
  height: number;
  /** 0..1 along the two colours. */
  mix: number;
}

/**
 * Up to `count` blade spots on the rough within `BLADE_RANGE` of `at`: not on a hazard, the tee box,
 * the cart path or the mown apron round the green. Fewer come back where there is little rough.
 */
export function bladeSpots(
  h: Hole,
  at: { x: number; z: number },
  count: number,
  seed: number,
): Spot[] {
  const rand = seededRandom(seed);
  // The grown shapes are made once, not once per try.
  const hazards = h.hazards.map((hz) => ({
    at: grown(hz.at, 2),
    island: hz.island ? grown(hz.island, -2) : null,
  }));
  const apron = grown(h.green, 6);
  const spots: Spot[] = [];
  for (let tries = 0; spots.length < count && tries < count * 4; tries++) {
    const a = rand() * Math.PI * 2;
    const d = BLADE_RANGE * Math.sqrt(rand());
    const x = at.x + Math.cos(a) * d;
    const z = at.z + Math.sin(a) * d;
    const yaw = rand() * Math.PI * 2;
    const height = BLADE_HEIGHT[0] + (BLADE_HEIGHT[1] - BLADE_HEIGHT[0]) * rand();
    const mix = rand();
    // The cheap tests first.
    if (Math.abs(x) < 5 && z > -6 && z < 6) continue;
    if (inShape(apron, x, z)) continue;
    if (hazards.some((s) => inShape(s.at, x, z) && !(s.island && inShape(s.island, x, z))))
      continue;
    if (surfaceAt(h, x, z) !== 'rough') continue;
    if (nearCartPath(h, x, z, 0.5)) continue;
    spots.push({ x, z, yaw, height, mix });
  }
  return spots;
}

/** The blades ready for an instanced mesh: `count` column-major matrices and linear rgb colours. */
export interface BladeLayout {
  count: number;
  matrices: Float32Array;
  colours: Float32Array;
}

/**
 * `bladeSpots` as instance data: each blade stands on `groundY`, turned by its yaw and scaled by
 * its height, coloured between the linear rgb colours `a` and `b` by its mix.
 */
export function bladeLayout(
  h: Hole,
  at: { x: number; z: number },
  count: number,
  seed: number,
  a: readonly [number, number, number],
  b: readonly [number, number, number],
): BladeLayout {
  const spots = bladeSpots(h, at, count, seed);
  const matrices = new Float32Array(spots.length * 16);
  const colours = new Float32Array(spots.length * 3);
  spots.forEach((s, i) => {
    const c = Math.cos(s.yaw) * s.height;
    const n = Math.sin(s.yaw) * s.height;
    // The same matrix as three's compose(position, rotation about y, uniform scale).
    matrices.set(
      [c, 0, -n, 0, 0, s.height, 0, 0, n, 0, c, 0, s.x, groundY(h, s.x, s.z), s.z, 1],
      i * 16,
    );
    for (let k = 0; k < 3; k++) colours[i * 3 + k] = a[k] + (b[k] - a[k]) * s.mix;
  });
  return { count: spots.length, matrices, colours };
}
