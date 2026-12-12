/**
 * Balloon goblins: a goblin floats on a string tied to the block under him (or the ground) until a
 * rock, a boulder, a blast or a hard knock pops his balloon, then he falls. A popped goblin that
 * lands softly on a block that is nearly still stays in the game.
 */
import { Body, Box, DistanceConstraint, Vec3 } from 'cannon-es';
import { poseOf, type ElementDef, type ElementPlugin } from '../elements';
import { balloonTie, BALLOON_R, BALLOON_UP, FORT_X } from '../forts';
import { GRAVITY } from '../rules';

export const BALLOON_LINEAR_DAMPING = 0.6; // a floating goblin drifts slowly
export const BALLOON_ANGULAR_DAMPING = 0.9;
const SOFT_LANDING_SPEED = 2;
const SOFT_LANDING_TIME = 0.25; // s

interface Balloon {
  rope: DistanceConstraint;
  anchor: Body | null;
  block: number;
  x: number;
}

export const balloonsElement: ElementDef = {
  id: 'balloons',
  uses: (f) => f.balloon > 0,
  create(ctx) {
    /** Per goblin: the balloon tie, or null for a goblin without a balloon (or a popped one). */
    let balloons: (Balloon | null)[] = [];
    let stringCuts: Balloon[] = [];
    /** Balloon goblins whose balloon has popped, and the clock time their soft landing ends. */
    let popped: boolean[] = [];
    let softUntil: number[] = [];
    let balloonsPopped = 0;

    /** Drops a goblin's string (its removal waits for the end of the step, as it may be called in one). */
    const cutString = (i: number) => {
      const b = balloons[i];
      if (!b) return;
      balloons[i] = null;
      stringCuts.push(b);
    };
    const flushStrings = () => {
      for (const b of stringCuts) {
        ctx.world.removeConstraint(b.rope);
        if (b.anchor) ctx.world.removeBody(b.anchor);
      }
      stringCuts = [];
    };
    /** Cuts the balloon loose: the string and the lift go and the goblin falls. */
    const popBalloon = (i: number) => {
      const b = balloons[i];
      if (!b) return;
      cutString(i);
      const body = ctx.goblins[i];
      body.linearDamping = 0.01;
      body.angularDamping = 0.01;
      body.wakeUp();
      popped[i] = true;
      balloonsPopped++;
      ctx.emit({
        type: 'balloonPop',
        index: i,
        x: body.position.x,
        y: body.position.y + BALLOON_UP,
      });
    };

    const plugin: ElementPlugin = {
      id: 'balloons',
      reset() {
        stringCuts = [];
        balloons = [];
        popped = [];
        softUntil = [];
        balloonsPopped = 0;
      },
      goblinAdded(fort, spec, index, body) {
        popped.push(false);
        softUntil.push(-Infinity);
        balloons.push(null);
        if (spec.kind !== 'balloon') return;
        // The balloon goblin never sleeps; a string ties him to the block under him (or the ground).
        body.allowSleep = false;
        body.linearDamping = BALLOON_LINEAR_DAMPING;
        body.angularDamping = BALLOON_ANGULAR_DAMPING;
        const tie = balloonTie(fort, spec);
        let anchor: Body | null = null;
        let other: Body;
        if (tie.block >= 0) other = ctx.blocks[tie.block]!;
        else {
          anchor = new Body({ mass: 0, position: new Vec3(FORT_X + tie.x, 0, 0) });
          ctx.world.addBody(anchor);
          other = anchor;
        }
        const rope = new DistanceConstraint(body, other, body.position.distanceTo(other.position));
        ctx.world.addConstraint(rope);
        balloons[index] = { rope, anchor, block: tie.block, x: tie.x };
      },
      beforeStep() {
        flushStrings();
        // A balloon lifts its goblin by exactly his weight, so he floats where he is tied.
        ctx.goblins.forEach((body, i) => {
          if (balloons[i]) body.force.y += body.mass * GRAVITY;
        });
      },
      afterWorldStep: flushStrings,
      // The rock (and a boulder) bursts a balloon it touches.
      flying(body, r) {
        balloons.forEach((b, i) => {
          if (!b) return;
          const g = ctx.goblins[i].position;
          if (
            Math.hypot(body.position.x - g.x, body.position.y - (g.y + BALLOON_UP)) <=
            r + BALLOON_R
          ) {
            popBalloon(i);
          }
        });
      },
      hardKnock: popBalloon,
      goblinOut: cutString,
      // A balloon tied to a block that breaks loses its string.
      blockGone(index) {
        balloons.forEach((b, i) => b && b.block === index && popBalloon(i));
      },
      blastReach(tag, dx, dy, radius) {
        if (tag.type === 'goblin' && balloons[tag.index]) {
          if (Math.hypot(dx, dy + BALLOON_UP) < radius) popBalloon(tag.index);
        }
      },
      // A popped balloon goblin landing on a block that is nearly still stays in the game: the
      // landing is soft from the first touch until a moment after (a box lands in several contacts).
      collideLive(_self, tag, e) {
        const other = ctx.tags.get(e.body);
        if (tag.type !== 'goblin' || other?.type !== 'block' || !popped[tag.index]) return false;
        if (e.body.velocity.length() < SOFT_LANDING_SPEED) {
          softUntil[tag.index] = ctx.clock + SOFT_LANDING_TIME;
        }
        return ctx.clock < softUntil[tag.index];
      },
      progress: () => ({ balloonsPopped }),
      snapshot: () => ({
        balloons: balloons.slice(),
        popped: popped.slice(),
        softUntil: softUntil.slice(),
        stringCuts: stringCuts.slice(),
        balloonsPopped,
      }),
      restore(state) {
        const s = state as {
          balloons: (Balloon | null)[];
          popped: boolean[];
          softUntil: number[];
          stringCuts: Balloon[];
          balloonsPopped: number;
        };
        balloons = s.balloons.slice();
        popped = s.popped.slice();
        softUntil = s.softUntil.slice();
        stringCuts = s.stringCuts.slice();
        balloonsPopped = s.balloonsPopped;
      },
      view: {
        balloonOn: (i) => !!balloons[i] && !ctx.out[i],
        balloonTie(i) {
          const b = balloons[i];
          if (!b || ctx.out[i]) return null;
          if (b.block < 0 || !ctx.blocks[b.block]) return { x: FORT_X + b.x, y: 0 };
          const body = ctx.blocks[b.block]!;
          const pose = poseOf(body);
          const half = body.shapes[0] instanceof Box ? body.shapes[0].halfExtents.y : 0;
          const dx = FORT_X + b.x - pose.x;
          const c = Math.cos(pose.angle);
          const sn = Math.sin(pose.angle);
          return { x: pose.x + dx * c - half * sn, y: pose.y + dx * sn + half * c };
        },
      },
    };
    return plugin;
  },
};
