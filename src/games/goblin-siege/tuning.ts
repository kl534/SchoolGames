/**
 * Per-fort tuning knobs (pure data). A world's fort file keeps the forts as drawn and applies one
 * `Tuning` to each: a sideways nudge of the whole fort and a height offset for its balloon goblins.
 * They change how many rocks the sloppy player needs, never the shape of the fort. `npm run tune`
 * (`scripts/tune.ts`) finds the values and rewrites the `TUNING` array in the world's file.
 */
import type { Fort } from './forts';
import './pendulums';

export interface Tuning {
  /** Sideways nudge of the whole fort (m), -1 to 1 in steps of 0.1. */
  shift: number;
  /** Balloon goblins moved up (positive) or down (m), -1.2 to 1.2 in steps of 0.3. */
  raise: number;
}

/** The fort as drawn. */
export const NO_TUNING: Tuning = { shift: 0, raise: 0 };

const round = (n: number) => Math.round(n * 1000) / 1000;

/** The whole fort moved sideways by `dx`. */
export const shifted = (fort: Fort, dx: number): Fort => {
  if (dx === 0) return fort;
  const mv = <T extends { x: number }>(o: T): T => ({ ...o, x: round(o.x + dx) });
  return {
    ...fort,
    blocks: fort.blocks.map(mv),
    goblins: fort.goblins.map(mv),
    ...(fort.hooks ? { hooks: fort.hooks.map(mv) } : {}),
    ...(fort.pads ? { pads: fort.pads.map(mv) } : {}),
    ...(fort.boulders ? { boulders: fort.boulders.map(mv) } : {}),
    ...(fort.ramps ? { ramps: fort.ramps.map(mv) } : {}),
    ...(fort.zones ? { zones: fort.zones.map(mv) } : {}),
    ...(fort.portals ? { portals: fort.portals.map((p) => ({ a: mv(p.a), b: mv(p.b) })) } : {}),
    ...(fort.belts ? { belts: fort.belts.map(mv) } : {}),
    ...(fort.pendulums
      ? {
          pendulums: fort.pendulums.map((p) => ({
            ...p,
            pivot: { ...p.pivot, x: round(p.pivot.x + dx) },
          })),
        }
      : {}),
  };
};

/** The balloon goblins moved up or down by `dy`. */
export const raised = (fort: Fort, dy: number): Fort =>
  dy === 0
    ? fort
    : {
        ...fort,
        goblins: fort.goblins.map((g) =>
          g.kind === 'balloon' ? { ...g, y: round(g.y! + dy) } : g,
        ),
      };

/** One fort with its tuning applied: shifted, then its balloons raised. */
export const tuned = (fort: Fort, t: Tuning): Fort => raised(shifted(fort, t.shift), t.raise);

/** Every fort of a world with its own tuning (a missing entry is `NO_TUNING`). */
export const tunedForts = (forts: Fort[], tuning: Tuning[]): Fort[] =>
  forts.map((fort, n) => tuned(fort, tuning[n] ?? NO_TUNING));
