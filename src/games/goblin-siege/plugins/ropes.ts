/**
 * Ropes and plank links: a rope ties a block's end to a hook (a knot body and two stiff
 * constraints), a link joins two planks; a rope snaps when the rock or a boulder passes through it
 * or a blast goes off in range, and lets go quietly when its block breaks. Hanging blocks never
 * sleep and swing a little.
 */
import { Body, DistanceConstraint, PointToPointConstraint, Vec3 } from 'cannon-es';
import { FIXED_STEP, type ElementDef, type ElementPlugin } from '../elements';
import { FORT_X, ropeEnd } from '../forts';

export const ROPE_R = 0.12; // m, a rope's thickness for the rock's snap
const BRIDGE_SAG_STEPS = 180; // 1.5 s of silent settling for a rope bridge
export const ROPE_STIFFNESS = 1e12;
export const ROPE_RELAXATION = 1;
const ROPE_KNOT_MASS = 2; // kg, the little knot where a rope ties on to a block
const ROPE_BLOCK_DAMPING = 0.3; // a hanging block's swing dies away

interface Rope {
  cons: (DistanceConstraint | PointToPointConstraint)[];
  knot: Body | null;
  snapped: boolean;
  blocks: number[];
  /** The ends as of the last step, kept for drawing the stubs of a snapped rope. */
  last: { a: { x: number; y: number }; b: { x: number; y: number } };
  ends(): { a: { x: number; y: number }; b: { x: number; y: number } };
}

export const ropesElement: ElementDef = {
  id: 'ropes',
  uses: (f) => f.ropes + f.links + f.hooks > 0,
  create(ctx) {
    /** The ropes of the fort (then its plank links): constraints, the knot body and both ends. */
    let ropeList: Rope[] = [];
    let ropeSnaps = 0;

    const snapRope = (index: number, x?: number, y?: number) => {
      const rope = ropeList[index];
      if (!rope || rope.snapped) return;
      rope.snapped = true;
      ropeSnaps++;
      for (const c of rope.cons) ctx.world.removeConstraint(c);
      if (rope.knot) ctx.world.removeBody(rope.knot);
      const { a, b } = rope.ends();
      ctx.emit({
        type: 'ropeSnap',
        index,
        x: x ?? (a.x + b.x) / 2,
        y: y ?? (a.y + b.y) / 2,
      });
    };

    const plugin: ElementPlugin = {
      id: 'ropes',
      reset() {
        ropeList = [];
        ropeSnaps = 0;
      },
      // A knot body is pinned to the block's end (the distance constraint only joins centres) and a
      // distance constraint ties the knot to a static hook body.
      build(fort, dropHeight) {
        const { world, blocks } = ctx;
        const hookBodies = (fort.hooks ?? []).map((h) => {
          const hook = new Body({ mass: 0, position: new Vec3(FORT_X + h.x, h.y, 0) });
          world.addBody(hook);
          return hook;
        });
        // Stiff, quick constraints, so a loaded rope bridge hardly sags.
        const stiffen = (c: DistanceConstraint | PointToPointConstraint) => {
          for (const eq of c.equations)
            eq.setSpookParams(ROPE_STIFFNESS, ROPE_RELAXATION, FIXED_STEP);
        };
        const hang = (i: number) => {
          const body = blocks[i]!;
          body.allowSleep = false;
          body.linearDamping = ROPE_BLOCK_DAMPING / 3;
          body.angularDamping = ROPE_BLOCK_DAMPING;
        };
        const worldOfPivot = (body: Body, local: Vec3) => {
          const a = 2 * Math.atan2(body.quaternion.z, body.quaternion.w);
          const c = Math.cos(a);
          const sn = Math.sin(a);
          return {
            x: body.position.x + local.x * c - local.y * sn,
            y: body.position.y + local.x * sn + local.y * c,
          };
        };
        (fort.ropes ?? []).forEach((r) => {
          const spec = fort.blocks[r.block];
          const hookSpec = fort.hooks![r.hook];
          const body = blocks[r.block]!;
          const end = ropeEnd(spec, r.end);
          const local = new Vec3(end.x - spec.x, end.y - spec.y, 0);
          const knot = new Body({
            mass: ROPE_KNOT_MASS,
            position: new Vec3(FORT_X + end.x, end.y + dropHeight, 0),
            linearDamping: ROPE_BLOCK_DAMPING,
          });
          knot.linearFactor.set(1, 1, 0);
          knot.angularFactor.set(0, 0, 0);
          knot.allowSleep = false;
          world.addBody(knot);
          const pin = new PointToPointConstraint(body, local, knot, new Vec3(0, 0, 0));
          const tie = new DistanceConstraint(
            knot,
            hookBodies[r.hook],
            Math.hypot(end.x - hookSpec.x, end.y - hookSpec.y),
          );
          stiffen(pin);
          stiffen(tie);
          world.addConstraint(pin);
          world.addConstraint(tie);
          hang(r.block);
          ropeList.push({
            cons: [pin, tie],
            knot,
            snapped: false,
            blocks: [r.block],
            last: { a: { x: 0, y: 0 }, b: { x: 0, y: 0 } },
            ends: () => ({
              a: { x: knot.position.x, y: knot.position.y },
              b: { x: hookBodies[r.hook].position.x, y: hookBodies[r.hook].position.y },
            }),
          });
        });
        (fort.links ?? []).forEach(([ia, ib]) => {
          const a = fort.blocks[ia];
          const b = fort.blocks[ib];
          const gap = b.x - b.w / 2 - (a.x + a.w / 2);
          const pa = new Vec3(a.w / 2 + gap / 2, a.h / 2, 0);
          const pb = new Vec3(-b.w / 2 - gap / 2, b.h / 2, 0);
          const pin = new PointToPointConstraint(blocks[ia]!, pa, blocks[ib]!, pb);
          stiffen(pin);
          world.addConstraint(pin);
          hang(ia);
          hang(ib);
          ropeList.push({
            cons: [pin],
            knot: null,
            snapped: false,
            blocks: [ia, ib],
            last: { a: { x: 0, y: 0 }, b: { x: 0, y: 0 } },
            ends: () => ({
              a: worldOfPivot(blocks[ia]!, new Vec3(a.w / 2, a.h / 2, 0)),
              b: worldOfPivot(blocks[ib]!, new Vec3(-b.w / 2, b.h / 2, 0)),
            }),
          });
        });
      },
      // A rope bridge sags a little under its load: it settles before the fort shows.
      settleSteps: (fort) => ((fort.links?.length ?? 0) > 0 ? BRIDGE_SAG_STEPS : 0),
      afterWorldStep() {
        for (const rope of ropeList) if (!rope.snapped) rope.last = rope.ends();
      },
      // The rock (and a boulder) cuts a rope it passes through.
      flying(body, r) {
        const { x: rx, y: ry } = body.position;
        ropeList.forEach((rope, i) => {
          if (rope.snapped) return;
          const { a, b } = rope.ends();
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const len2 = dx * dx + dy * dy || 1;
          const t = Math.min(1, Math.max(0, ((rx - a.x) * dx + (ry - a.y) * dy) / len2));
          const px = a.x + dx * t;
          const py = a.y + dy * t;
          if (Math.hypot(rx - px, ry - py) <= r + ROPE_R) snapRope(i, px, py);
        });
      },
      // A block that breaks or blows up lets go of its ropes, quietly.
      blockGone(block) {
        ropeList.forEach((rope) => {
          if (rope.snapped || !rope.blocks.includes(block)) return;
          rope.snapped = true;
          for (const c of rope.cons) ctx.world.removeConstraint(c);
          if (rope.knot) ctx.world.removeBody(rope.knot);
        });
      },
      blast(cx, cy, radius) {
        ropeList.forEach((r, i) => {
          if (r.snapped) return;
          const { a, b } = r.ends();
          if (Math.hypot((a.x + b.x) / 2 - cx, (a.y + b.y) / 2 - cy) < radius) snapRope(i);
        });
      },
      progress: () => ({ ropesSnapped: ropeSnaps }),
      snapshot: () => ({
        ropeSnaps,
        ropeStates: ropeList.map((r) => ({ snapped: r.snapped, last: r.last })),
      }),
      restore(state) {
        const s = state as {
          ropeSnaps: number;
          ropeStates: { snapped: boolean; last: Rope['last'] }[];
        };
        ropeSnaps = s.ropeSnaps;
        s.ropeStates.forEach((st, i) => {
          ropeList[i].snapped = st.snapped;
          ropeList[i].last = st.last;
        });
      },
      view: {
        ropes: () =>
          ropeList.map((r) => {
            const { a, b } = r.snapped ? r.last : r.ends();
            return { a, b, snapped: r.snapped };
          }),
      },
    };
    return plugin;
  },
};
