/**
 * Bounce pads: static boxes on the ground that launch the rock (never blocks: they never move or
 * break). Blocks and goblins that fall on a pad just bounce; the rock is launched by hand, once the
 * step is done, because the contact solver would otherwise eat part of the launch.
 */
import { Body, Box, Material, Vec3 } from 'cannon-es';
import { poseOf, type ElementDef, type ElementPlugin } from '../elements';
import { BLOCK_DEPTH, FORT_X, PAD_H, PAD_W } from '../forts';

export const PAD_LAUNCH = 11; // m/s upward speed a bounce pad gives the rock
export const PAD_KEEP_X = 0.9; // share of the rock's horizontal speed it keeps
export const PAD_GAP = 0.25; // s before the same pad can launch again

export const padsElement: ElementDef = {
  id: 'pads',
  uses: (f) => f.pads > 0,
  create(ctx) {
    const padMat = new Material('pad');
    ctx.materials.pad = padMat;
    let padBodies: Body[] = [];
    /** Per bounce pad: the clock time of its last launch. */
    let lastPad: number[] = [];
    /** Rocks that landed on a pad this step: launched when the step is done. */
    let padLaunches: { body: Body; vx: number; vy: number }[] = [];
    const plugin: ElementPlugin = {
      id: 'pads',
      contacts() {
        const m = ctx.materials;
        ctx.contact(padMat, m.block, 0.6, 0.5);
        ctx.contact(padMat, m.goblin, 0.8, 0.5);
        ctx.contact(padMat, m.jelly, 0.4, 0.5);
        ctx.contact(padMat, m.rock, 0, 0.2);
      },
      reset() {
        lastPad = [];
        padBodies = [];
        padLaunches = [];
      },
      build(fort) {
        (fort.pads ?? []).forEach((spec, index) => {
          const body = new Body({
            mass: 0,
            shape: new Box(new Vec3(PAD_W / 2, PAD_H / 2, BLOCK_DEPTH / 2)),
            material: padMat,
            position: new Vec3(FORT_X + spec.x, PAD_H / 2, 0),
          });
          ctx.tag(body, { type: 'pad', index });
          ctx.world.addBody(body);
          padBodies.push(body);
        });
      },
      afterWorldStep() {
        for (const l of padLaunches) l.body.velocity.set(l.vx, l.vy, 0);
        padLaunches = [];
      },
      collide(self, tag, e) {
        const other = ctx.tags.get(e.body);
        if (tag.type !== 'rock' || other?.type !== 'pad') return;
        const pad = e.body;
        const onTop = self.position.y > pad.position.y + PAD_H / 2 - 0.05;
        if (onTop && ctx.clock - (lastPad[other.index] ?? -Infinity) >= PAD_GAP) {
          lastPad[other.index] = ctx.clock;
          // Set once the step is done: the contact solver would otherwise eat part of it.
          padLaunches.push({
            body: self,
            vx: self.velocity.x * PAD_KEEP_X,
            vy: Math.max(PAD_LAUNCH, Math.abs(self.velocity.y)),
          });
          ctx.emit({
            type: 'padBoing',
            index: other.index,
            x: self.position.x,
            y: self.position.y,
          });
        }
      },
      snapshot: () => lastPad.slice(),
      restore(state) {
        lastPad = (state as number[]).slice();
      },
      view: { pad: (i) => poseOf(padBodies[i]) },
    };
    return plugin;
  },
};
