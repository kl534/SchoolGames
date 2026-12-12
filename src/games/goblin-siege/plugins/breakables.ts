/** Ice and glass blocks: they break (and are gone) when hit hard enough, by anything. */
import type { ElementDef } from '../elements';

export const ICE_BREAK = 4; // m/s impact along the normal
export const GLASS_BREAK = 1.2; // m/s impact along the normal, from anything

export const breakablesElement: ElementDef = {
  id: 'breakables',
  uses: (f) => f.ice + f.glass > 0,
  create(ctx) {
    return {
      id: 'breakables',
      collideLive(self, tag, _e, impact) {
        if (tag.type !== 'block') return;
        const type =
          tag.kind === 'ice' && impact >= ICE_BREAK
            ? 'iceBreak'
            : tag.kind === 'glass' && impact >= GLASS_BREAK
              ? 'glassBreak'
              : null;
        if (!type) return;
        if (ctx.blocks[tag.index] === self && !ctx.removing(self)) {
          ctx.emit({ type, index: tag.index, x: self.position.x, y: self.position.y });
          ctx.remove(self);
        }
      },
    };
  },
};
