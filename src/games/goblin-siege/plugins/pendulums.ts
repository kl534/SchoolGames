/**
 * Swinging pendulums (`pendulums.ts` has the maths and the design): a log on a rope swings as a
 * kinematic body; the rock (or a boulder, or a blast) cutting the rope turns it into a heavy
 * falling body that still counts as a hard hit. On a fort without pendulums every hook does nothing.
 * The pieces `Physics` has no field for (the logs' poses and their snap events) are on the handle
 * `takePendulumApi()` gives right after `createPhysics()`.
 */
import { Body, Box, Vec3 } from 'cannon-es';
import { FIXED_STEP, type ElementDef } from '../elements';
import { BLOCK_DEPTH, FORT_X } from '../forts';
import {
  drivePendulums,
  makeSwinging,
  nearestOnSegment,
  pendulumAngle,
  pendulumH,
  pendulumW,
  PENDULUM_MASS,
  PENDULUM_ROPE_R,
  placePendulums,
  ropeBottom,
  swingVelocity,
  type PendulumBody,
  type PendulumSpec,
} from '../pendulums';

/** What the view needs of one log, in world metres. */
export interface PendulumPose {
  spec: PendulumSpec;
  x: number;
  y: number;
  angle: number;
  snapped: boolean;
  /** The rope's ends (pivot, log top) while it holds; the two frayed stubs once it is cut. */
  rope: { a: { x: number; y: number }; b: { x: number; y: number } };
  stubs: { a: { x: number; y: number }; b: { x: number; y: number } } | null;
}

export interface PendulumApi {
  poses(): PendulumPose[];
  /** Rope snaps since the last call (world metres), for the sound and the frayed ends. */
  takeSnaps(): { index: number; x: number; y: number }[];
  /** The logs' ropes now (world metres), for the dev aim. */
  snapped(index: number): boolean;
}

let lastApi: PendulumApi | null = null;
/** The handle of the physics world made last (call it right after `createPhysics()`). */
export const takePendulumApi = (): PendulumApi => {
  const api = lastApi;
  lastApi = null;
  if (!api) throw new Error('no pendulum handle: call it right after createPhysics()');
  return api;
};

export const pendulumsElement: ElementDef = {
  id: 'pendulums',
  uses: (_f, fort) => (fort.pendulums?.length ?? 0) > 0,
  create(ctx) {
    let logs: PendulumBody[] = [];
    let stubs: (PendulumPose['stubs'] | null)[] = [];
    let snaps: { index: number; x: number; y: number }[] = [];

    const pivotWorld = (p: PendulumBody) => ({ x: p.px, y: p.py });
    const ropeAt = (p: PendulumBody, a: number) => {
      const end = ropeBottom(p.spec, a);
      return {
        a: pivotWorld(p),
        b: { x: p.px + (end.x - p.spec.pivot.x), y: p.py + (end.y - p.spec.pivot.y) },
      };
    };

    /** The log becomes an ordinary heavy body (the velocity is set by the caller). */
    const turnDynamic = (body: Body) => {
      body.type = Body.DYNAMIC;
      body.mass = PENDULUM_MASS;
      body.updateMassProperties();
      body.allowSleep = true;
      body.sleepSpeedLimit = 0.1;
      body.sleepTimeLimit = 0.5;
    };

    const snap = (i: number, x: number, y: number) => {
      const p = logs[i];
      if (!p || p.snapped) return;
      const a = pendulumAngle(p.spec, ctx.sinceBuild);
      const rope = ropeAt(p, a);
      const cut = Math.min(0.6, p.spec.length * 0.3);
      const dx = rope.b.x - rope.a.x;
      const dy = rope.b.y - rope.a.y;
      const len = Math.hypot(dx, dy) || 1;
      stubs[i] = {
        a: { x: rope.a.x, y: rope.a.y },
        b: { x: rope.a.x + (dx / len) * cut, y: rope.a.y + (dy / len) * cut },
      };
      // (The log's own end of the rope hangs from it: the view draws it on the log.)
      const v = swingVelocity(p.spec, ctx.sinceBuild);
      p.snapped = true;
      turnDynamic(p.body);
      p.body.velocity.set(v.vx, v.vy, 0);
      p.body.angularVelocity.set(0, 0, v.spin);
      p.body.wakeUp();
      snaps.push({ index: i, x, y });
    };

    const api: PendulumApi = {
      poses: () =>
        logs.map((p, i) => {
          const angle = 2 * Math.atan2(p.body.quaternion.z, p.body.quaternion.w);
          return {
            spec: p.spec,
            x: p.body.position.x,
            y: p.body.position.y,
            angle,
            snapped: p.snapped,
            rope: ropeAt(p, p.snapped ? angle : pendulumAngle(p.spec, ctx.sinceBuild)),
            stubs: stubs[i] ?? null,
          };
        }),
      takeSnaps() {
        const taken = snaps;
        snaps = [];
        return taken;
      },
      snapped: (i) => !!logs[i]?.snapped,
    };
    lastApi = api;

    return {
      id: 'pendulums',
      reset() {
        logs = [];
        stubs = [];
        snaps = [];
      },
      // The logs: kinematic boxes of the block's wood, hard like the rock.
      build(fort, dropHeight) {
        (fort.pendulums ?? []).forEach((spec, index) => {
          const body = new Body({
            mass: PENDULUM_MASS,
            shape: new Box(new Vec3(pendulumW(spec) / 2, pendulumH(spec) / 2, BLOCK_DEPTH / 2)),
            material: ctx.materials.block,
          });
          ctx.tag(body, { type: 'pendulum', index, hard: true }, true);
          ctx.setup(body);
          makeSwinging(body);
          logs.push({
            spec,
            body,
            px: FORT_X + spec.pivot.x,
            py: spec.pivot.y + dropHeight,
            snapped: false,
          });
          stubs.push(null);
        });
        placePendulums(logs, 0);
      },
      beforeStep: () => drivePendulums(logs, ctx.sinceBuild, FIXED_STEP),
      afterWorldStep: () => placePendulums(logs, ctx.sinceBuild + FIXED_STEP),
      // The rock (and a boulder) cuts a rope it passes through.
      flying(body, r) {
        logs.forEach((p, i) => {
          if (p.snapped) return;
          const { a, b } = ropeAt(p, pendulumAngle(p.spec, ctx.sinceBuild));
          const hit = nearestOnSegment(body.position.x, body.position.y, a, b);
          if (hit.d <= r + PENDULUM_ROPE_R) snap(i, hit.x, hit.y);
        });
      },
      blast(cx, cy, radius) {
        logs.forEach((p, i) => {
          if (p.snapped) return;
          const { a, b } = ropeAt(p, pendulumAngle(p.spec, ctx.sinceBuild));
          if (Math.hypot((a.x + b.x) / 2 - cx, (a.y + b.y) / 2 - cy) < radius) {
            snap(i, (a.x + b.x) / 2, (a.y + b.y) / 2);
          }
        });
      },
      snapshot: () => ({
        snapped: logs.map((p) => p.snapped),
        stubs: stubs.map((s) => (s ? { a: { ...s.a }, b: { ...s.b } } : null)),
        snaps: snaps.map((s) => ({ ...s })),
      }),
      restore(state) {
        const s = state as {
          snapped: boolean[];
          stubs: PendulumPose['stubs'][];
          snaps: typeof snaps;
        };
        logs.forEach((p, i) => {
          p.snapped = s.snapped[i];
          if (p.snapped) turnDynamic(p.body);
          else makeSwinging(p.body);
        });
        stubs = s.stubs.map((st) => (st ? { a: { ...st.a }, b: { ...st.b } } : null));
        snaps = s.snaps.map((x) => ({ ...x }));
      },
    };
  },
};
