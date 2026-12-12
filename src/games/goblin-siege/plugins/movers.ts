/**
 * Moving platforms (`movers.ts` has the maths): a mover's block turns kinematic and swings; what it
 * carries is judged against it (for the settled check) and never sleeps.
 */
import { Body } from 'cannon-es';
import { FIXED_STEP, type ElementDef } from '../elements';
import {
  carriedBodies,
  driveMovers,
  makeKinematic,
  moverSpeed,
  placeMovers,
  startingRiders,
  type MoverBody,
} from '../movers';

export const moversElement: ElementDef = {
  id: 'movers',
  uses: (f) => f.movers > 0,
  create(ctx) {
    /** The fort's moving platforms (kinematic blocks), and what each carries right now. */
    let movers: MoverBody[] = [];
    let carried = new Map<Body, { x: number; y: number }>();
    return {
      id: 'movers',
      reset() {
        movers = [];
        carried = new Map();
      },
      // Their blocks turn kinematic.
      built(fort) {
        (fort.movers ?? []).forEach((spec) => {
          const body = ctx.blocks[spec.block]!;
          makeKinematic(body);
          movers.push({ spec, body, x0: body.position.x, y0: body.position.y });
        });
        if (movers.length > 0) placeMovers(movers, 0);
      },
      // What stands on them starts at their speed and never sleeps.
      ready(fort) {
        if (movers.length === 0) return;
        for (const r of startingRiders(fort)) {
          const body = r.kind === 'block' ? ctx.blocks[r.index]! : ctx.goblins[r.index];
          const m = movers[r.mover];
          body.allowSleep = false;
          body.wakeUp();
          body.velocity.set(
            m.spec.axis === 'x' ? moverSpeed(m.spec, 0) : 0,
            m.spec.axis === 'y' ? moverSpeed(m.spec, 0) : 0,
            0,
          );
        }
      },
      beforeStep: () => driveMovers(movers, ctx.sinceBuild, FIXED_STEP),
      afterWorldStep: () => placeMovers(movers, ctx.sinceBuild + FIXED_STEP),
      // What a mover carries is judged against the mover, and never sleeps (the mover never rests).
      afterSupport() {
        if (movers.length === 0) return;
        carried = carriedBodies(ctx.world.contacts, movers, (b) => {
          const t = ctx.tags.get(b)?.type;
          return t === 'block' || t === 'goblin';
        });
        for (const [body] of carried) {
          if (body.type !== Body.DYNAMIC) continue;
          body.allowSleep = false;
          if (body.sleepState === Body.SLEEPING) body.wakeUp();
        }
      },
      frame: (body) => carried.get(body),
      snapshot: () => [...carried].map(([b, v]) => [b, { ...v }]),
      restore(state) {
        carried = new Map(
          (state as [Body, { x: number; y: number }][]).map(([b, v]) => [b, { ...v }]),
        );
      },
    };
  },
};
