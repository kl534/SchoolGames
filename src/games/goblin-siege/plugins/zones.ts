/** Low gravity zones (`zones.ts` has the maths): a force on every body inside one, before each step. */
import type { ElementDef } from '../elements';
import type { ZoneSpec } from '../forts';
import { applyZones } from '../zones';

export const zonesElement: ElementDef = {
  id: 'zones',
  uses: (f) => f.zones > 0,
  create(ctx) {
    let zones: ZoneSpec[] = [];
    return {
      id: 'zones',
      reset: () => {
        zones = [];
      },
      built: (fort) => {
        zones = (fort.zones ?? []).slice();
      },
      beforeStep: () => applyZones(zones, ctx.world.bodies),
    };
  },
};
