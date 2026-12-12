/**
 * Teleport portals (`portals.ts` has the rings): the rock that flies into a ring comes out of the
 * other, same velocity and spin. Nothing else teleports.
 */
import { PORTAL_GAP, portalHit, type PortalPairSpec } from '../portals';
import type { ElementDef } from '../elements';

export const portalsElement: ElementDef = {
  id: 'portals',
  uses: (f) => f.portals > 0,
  create(ctx) {
    /** The fort's teleport portals, and the clock time the rock may next enter one. */
    let portals: PortalPairSpec[] = [];
    let portalUntil = -Infinity;
    return {
      id: 'portals',
      reset() {
        portals = [];
        portalUntil = -Infinity;
      },
      built(fort) {
        portals = (fort.portals ?? []).slice();
      },
      launch() {
        portalUntil = -Infinity;
      },
      afterClock() {
        const rockBody = ctx.rock;
        if (!rockBody || portals.length === 0 || ctx.clock < portalUntil) return;
        const hit = portalHit(portals, rockBody.position.x, rockBody.position.y);
        if (!hit) return;
        rockBody.position.set(hit.exit.x, hit.exit.y, 0);
        rockBody.previousPosition.copy(rockBody.position);
        rockBody.interpolatedPosition.copy(rockBody.position);
        rockBody.aabbNeedsUpdate = true;
        portalUntil = ctx.clock + PORTAL_GAP;
        ctx.emit({
          type: 'portal',
          pair: hit.pair,
          from: hit.from,
          x: hit.enter.x,
          y: hit.enter.y,
        });
      },
      snapshot: () => portalUntil,
      restore(state) {
        portalUntil = state as number;
      },
    };
  },
};
