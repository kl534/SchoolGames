/**
 * Conveyor belts (`belts.ts` has the rules): static boxes that pull the x speed of what rides them
 * toward the belt's, hold their stop block, and keep what rides them awake.
 */
import { Body, Box, Material, Vec3 } from 'cannon-es';
import { FIXED_STEP, type ElementDef } from '../elements';
import { BELT_H, beltStop, driveBelts, startingBeltRiders, type BeltBody } from '../belts';
import { BLOCK_DEPTH, FORT_X } from '../forts';

export const beltsElement: ElementDef = {
  id: 'belts',
  uses: (f) => f.belts > 0,
  create(ctx) {
    const beltMat = new Material('belt');
    ctx.materials.belt = beltMat;
    /** The fort's conveyor belts, and the bodies whose sleep a belt has turned off while they ride. */
    let belts: BeltBody[] = [];
    let beltRiders = new Set<Body>();
    const drive = () => {
      if (belts.length === 0) return;
      driveBelts(
        belts,
        ctx.world.contacts,
        (b) => (b.stop >= 0 ? ctx.blocks[b.stop] : null),
        beltRiders,
        FIXED_STEP,
      );
    };
    return {
      id: 'belts',
      // A belt carries by pulling speeds, so it has no friction of its own.
      contacts() {
        const m = ctx.materials;
        for (const other of [m.ground, m.block, m.goblin, m.rock, m.jelly, m.boulder]) {
          ctx.contact(beltMat, other, 0, 0.05);
        }
      },
      reset() {
        belts = [];
        beltRiders = new Set();
      },
      // Static boxes (never blocks), each with the index of its stop block.
      built(fort) {
        (fort.belts ?? []).forEach((spec, index) => {
          const body = new Body({
            mass: 0,
            shape: new Box(new Vec3(spec.w / 2, BELT_H / 2, BLOCK_DEPTH / 2)),
            material: beltMat,
            position: new Vec3(FORT_X + spec.x, spec.y - BELT_H / 2, 0),
          });
          ctx.tag(body, { type: 'belt', index });
          ctx.world.addBody(body);
          const stop = beltStop(fort, spec);
          belts.push({
            spec,
            body,
            stop,
            stopX: stop >= 0 ? FORT_X + fort.blocks[stop].x : 0,
          });
        });
        // Whatever starts on a belt never sleeps.
        for (const r of startingBeltRiders(fort)) {
          (r.kind === 'block' ? ctx.blocks[r.index]! : ctx.goblins[r.index]).allowSleep = false;
        }
      },
      settleStep: drive,
      // Belts pull the x speed of what rides them, and hold their stops.
      afterSupport: drive,
      snapshot: () => [...beltRiders],
      restore(state) {
        beltRiders = new Set(state as Body[]);
      },
    };
  },
};
