/**
 * A shield goblin's wooden shield (`shields.ts`): a second box on the goblin's body. A hit on it is
 * never a knock (the push still moves the goblin); a rock's hard hit says Blocked!, once a shot.
 */
import type { Shape } from 'cannon-es';
import { GOBLIN_KNOCK, type ElementDef } from '../elements';
import { addShield, onShield } from '../shields';

export const shieldsElement: ElementDef = {
  id: 'shields',
  uses: (f) => f.shield > 0,
  create(ctx) {
    /** Per goblin: its shield's box (null for a goblin without one), and whether this shot has been blocked. */
    let shields: (Shape | null)[] = [];
    let shieldShot = false;
    return {
      id: 'shields',
      reset() {
        shields = [];
        shieldShot = false;
      },
      buildGoblin(_fort, spec, _index, body) {
        shields.push(spec.kind === 'shield' ? addShield(body) : null);
      },
      launch() {
        shieldShot = false;
      },
      collideLive(self, tag, e, impact) {
        if (tag.type !== 'goblin' || !onShield(e.contact, self, shields[tag.index])) return false;
        const other = ctx.tags.get(e.body);
        if (
          other?.type === 'rock' &&
          impact >= GOBLIN_KNOCK &&
          !shieldShot &&
          !ctx.out[tag.index]
        ) {
          shieldShot = true;
          ctx.emit({
            type: 'shieldBlock',
            index: tag.index,
            x: self.position.x,
            y: self.position.y,
          });
        }
        return true;
      },
      snapshot: () => shieldShot,
      restore(state) {
        shieldShot = state as boolean;
      },
    };
  },
};
