/**
 * Rolling boulders and the stone ramps they roll down (`boulders.ts` has the shapes). A boulder is a
 * heavy dynamic ball; a ramp is a static wedge (the ground's material) that never moves or breaks.
 * A rolling boulder bursts balloons and cuts ropes like the rock, and its hit counts as the rock's.
 */
import { Material, type Body } from 'cannon-es';
import { poseOf, type ElementDef } from '../elements';
import {
  BOULDER_ANGULAR_DAMPING,
  BOULDER_FRICTION,
  BOULDER_R,
  BOULDER_RESTITUTION,
  BOULDER_ROLL_SPEED,
  makeBoulder,
  makeRamp,
} from '../boulders';

const BOULDER_GRASS_DAMPING = 0.4;

export const bouldersElement: ElementDef = {
  id: 'boulders',
  uses: (f) => f.boulders + f.ramps > 0,
  create(ctx) {
    const boulderMat = new Material('boulder');
    ctx.materials.boulder = boulderMat;
    /** The fort's boulders, and whether each has already rolled this shot (the `boulderRoll` event). */
    let boulders: Body[] = [];
    let rampBodies: Body[] = [];
    let rolled: boolean[] = [];
    return {
      id: 'boulders',
      // Heavy, grippy, hardly bouncy.
      contacts() {
        const m = ctx.materials;
        // (The static ramps use the ground's material.)
        ctx.contact(boulderMat, m.ground, BOULDER_FRICTION, BOULDER_RESTITUTION);
        ctx.contact(boulderMat, m.block, BOULDER_FRICTION, BOULDER_RESTITUTION);
        ctx.contact(boulderMat, m.goblin, BOULDER_FRICTION, BOULDER_RESTITUTION);
        ctx.contact(boulderMat, boulderMat, BOULDER_FRICTION, BOULDER_RESTITUTION);
        ctx.contact(boulderMat, m.rock, BOULDER_FRICTION, 0.2);
        ctx.contact(boulderMat, m.jelly, 0.4, 0.4);
        ctx.contact(boulderMat, m.pad, BOULDER_FRICTION, 0.3);
      },
      reset() {
        boulders = [];
        rampBodies = [];
        rolled = [];
      },
      // Ramps: static stone wedges, and the boulders resting on blocks and ramps.
      build(fort, dropHeight) {
        (fort.ramps ?? []).forEach((spec) => {
          const body = makeRamp(spec, ctx.materials.ground);
          ctx.world.addBody(body);
          rampBodies.push(body);
        });
        (fort.boulders ?? []).forEach((spec, index) => {
          const body = makeBoulder({ x: spec.x, y: spec.y + dropHeight }, boulderMat);
          ctx.tag(body, { type: 'boulder', index, hard: true }, true);
          ctx.setup(body);
          boulders.push(body);
          rolled.push(false);
        });
      },
      launch() {
        rolled = rolled.map(() => false);
      },
      flyers: () => boulders.map((body) => ({ body, r: BOULDER_R })),
      // A boulder that starts rolling says so once a shot; on the grass it loses speed like the rock.
      afterKnocks() {
        boulders.forEach((body, i) => {
          if (!rolled[i] && ctx.live && body.velocity.length() > BOULDER_ROLL_SPEED) {
            rolled[i] = true;
            ctx.emit({
              type: 'boulderRoll',
              index: i,
              x: body.position.x,
              y: body.position.y,
            });
          }
          const onGrass = body.position.y < BOULDER_R + 0.05;
          body.linearDamping = onGrass ? BOULDER_GRASS_DAMPING : 0.01;
          body.angularDamping = onGrass ? BOULDER_GRASS_DAMPING : BOULDER_ANGULAR_DAMPING;
        });
      },
      snapshot: () => rolled.slice(),
      restore(state) {
        rolled = (state as boolean[]).slice();
      },
      view: {
        boulder: (i) => poseOf(boulders[i]),
        ramp: (i) => poseOf(rampBodies[i]),
      },
    };
  },
};
