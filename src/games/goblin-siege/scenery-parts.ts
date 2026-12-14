/**
 * The scenery of a world as data (pure, no three.js): `WorldTheme.scenery` is a list of these, built
 * by `scenery-kit.ts` (one builder per `part`). A part is either a reusable prop with numbers and
 * colours (trees, hills, stars, particles, fog, lighting) or a named one-off (the pirate ship's cove,
 * the factory). A world with no parts is the plain Meadow.
 */

/** [x, z, scale]. */
export type Spot = [number, number, number];

export type SceneryPart =
  /** White caps on the hills and falling snowflakes. */
  | { part: 'snow'; flakes: number; fall: number }
  /** Hills wider and lower, like dunes. */
  | { part: 'dunes' }
  /** No clouds and no sun disc (underground, in space, at night, indoors). */
  | { part: 'no-sky' }
  /** The hemisphere light and the sun light of this world. */
  | { part: 'lighting'; hemi: number; hemiIntensity: number; sun: number; sunIntensity: number }
  /** The sun disc far back. */
  | { part: 'sun-disc'; scale: number; x: number; y: number; color: number }
  /** The two whites of the drifting clouds. */
  | { part: 'cloud-tint'; a: number; b: number }
  /** A mist over the whole scene. */
  | { part: 'fog'; color: number; near: number; far: number }
  /** Cartoon cacti behind the play line. */
  | { part: 'cacti'; at: Spot[] }
  /** A distant pyramid. */
  | { part: 'pyramid' }
  /** Crooked dead trees: [x, z, scale, lean]. */
  | { part: 'dead-trees'; at: [number, number, number, number][] }
  /** Dark puddles with lily pads: [x, z, radius]. */
  | { part: 'puddles'; at: Spot[] }
  /** Glowing points drifting about. */
  | { part: 'fireflies'; count: number }
  /** A big dark cone with a glowing crater, lava runs and a rising smoke plume. */
  | { part: 'volcano' }
  /** Glowing cracks in the ground: [x, z, length, turn]. */
  | { part: 'cracks'; at: [number, number, number, number][] }
  /** Embers drifting up. */
  | { part: 'embers'; count: number }
  /** The ground as a soft white cloud bank. */
  | { part: 'cloud-bank' }
  /** Floating islands that bob slowly. */
  | { part: 'islands'; count: number }
  /** Birds gliding across. */
  | { part: 'birds'; count: number }
  /** One-off scenes with their own module. */
  | { part: 'caves' }
  | { part: 'pirate' }
  | { part: 'candy' }
  | { part: 'moon' }
  | { part: 'jungle' }
  | { part: 'haunted' }
  | { part: 'factory' }
  | { part: 'reef' }
  | { part: 'western' }
  | { part: 'dojo' }
  | { part: 'dino' }
  | { part: 'circus' }
  | { part: 'dragon' };
