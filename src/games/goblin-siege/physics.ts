/**
 * The rock, the fort's blocks and the goblins as rigid bodies (cannon-es). No three.js, no DOM.
 *
 * The play is in the plane z = 0: every body moves in x and y and turns about z only. The numbers
 * are a starting point, tuned so a fort stands still on its own and a direct hit makes blocks
 * topple rather than jitter or explode; change one only if the physics tests still pass.
 */
import {
  Body,
  Box,
  ContactMaterial,
  DistanceConstraint,
  GSSolver,
  PointToPointConstraint,
  Material,
  Plane,
  Sphere,
  type Shape,
  Vec3,
  World,
} from 'cannon-es';
import {
  balloonTie,
  BALLOON_R,
  BALLOON_UP,
  BLOCK_DEPTH,
  FORT_X,
  PAD_H,
  PAD_W,
  goblinSize,
  goblinY,
  type BlockKind,
  type Fort,
  type ZoneSpec,
  ropeEnd,
} from './forts';
import { applyZones } from './zones';
import {
  BOULDER_R,
  BOULDER_ROLL_SPEED,
  BOULDER_ANGULAR_DAMPING,
  BOULDER_FRICTION,
  BOULDER_RESTITUTION,
  makeBoulder,
  makeRamp,
} from './boulders';
import { beltStop, BELT_H, driveBelts, startingBeltRiders, type BeltBody } from './belts';
import { PORTAL_GAP, portalHit, type PortalPairSpec } from './portals';
import { addShield, onShield, type ShapeContact } from './shields';
import {
  carriedBodies,
  driveMovers,
  makeKinematic,
  moverSpeed,
  placeMovers,
  startingRiders,
  type MoverBody,
} from './movers';
import { GRAVITY, LAUNCH_POINT, launchVelocity, type Aim } from './rules';
import {
  FIXED_STEP,
  GOBLIN_KNOCK,
  poseOf,
  type BodyPose,
  type ElementCtx,
  type ElementPlugin,
  type PhysicsEvent,
  type Tag,
} from './elements';
import { ELEMENTS } from './plugins';

export { FIXED_STEP, GOBLIN_KNOCK, type BodyPose, type PhysicsEvent };

export const MAX_SUBSTEPS = 8;
export const SETTLE_MIN = 1.2; // s after launch
export const SETTLE_MAX = 6;
export const STILL_SPEED = 0.15; // m/s, linear, and 0.3 rad/s angular
export const STILL_ANGULAR = 0.3;
export const STILL_FOR = 0.5; // s everything must stay still
/**
 * Sturdiness `s` (1 = the Meadow, `WorldTheme.sturdiness`): blocks grip each other harder and a
 * goblin takes a harder knock from a block, another goblin or the ground to pop: `GOBLIN_KNOCK` x
 * (1 + `KNOCK_PER_STURDY` x (s - 1)). The rock keeps the plain `GOBLIN_KNOCK`, so a direct hit
 * always counts. Block mass is left alone: heavier blocks made the audit's forts fall more easily
 * (a falling block crushes a goblin harder), so sturdiness is the grip and the tougher goblins.
 */
export const KNOCK_PER_STURDY = 3;
export const sturdyFriction = (s: number) => Math.min(0.7, 0.5 + 0.1 * (s - 1));
export const sturdyKnock = (s: number) => GOBLIN_KNOCK * (1 + KNOCK_PER_STURDY * (s - 1));
export interface BuildOptions {
  /** Metres to build the fort above its place (the game builds in place). */
  dropHeight?: number;
  /** Grippier blocks and tougher goblins: `WorldTheme.sturdiness`. Default 1. */
  sturdiness?: number;
}
export const ICE_BREAK = 4; // m/s impact along the normal
export const GLASS_BREAK = 1.2; // m/s impact along the normal, from anything
export const FORT_GRACE = 0.3; // s after build with no knock-outs or breaks
export const ROCK_R = 0.4;
export const ROCK_MASS = 65;
export const MEGA_R = 0.8; // the Mega Boulder
export const MEGA_MASS = 260;
export const DENSITY: Record<BlockKind, number> = {
  wood: 45,
  ice: 35,
  glass: 30,
  stone: 120,
  tnt: 40,
  jelly: 25,
}; // kg per m3
export const JELLY_BOUNCE = 1; // a rock's bounce off a jelly block (the solver eats some: it keeps about half; 0.95 fell short once the rock got heavier)
const JELLY_BOING_SPEED = 2; // m/s impact that makes a jelly block wobble
const JELLY_BOING_GAP = 0.15; // s between wobbles of one block
export const TNT_TRIGGER = 3; // m/s impact along the normal, from anything
export const TNT_RADIUS = 3; // m
export const TNT_PUSH = 12; // m/s velocity added at the centre, falling linearly to 0 at TNT_RADIUS
export const TNT_KNOCK_R = 1.8; // goblins within this many m count one hard knock
export const TNT_CHAIN_DELAY = 0.12; // s before a TNT caught in a blast goes off
export const KING_MASS = 20;
export const KING_HITS = 2;
export const KNOCK_GAP = 0.3; // s; a goblin cannot take two knocks closer together than this
export const GOBLIN_MASS = 8;
export const PAD_LAUNCH = 11; // m/s upward speed a bounce pad gives the rock
export const PAD_KEEP_X = 0.9; // share of the rock's horizontal speed it keeps
export const PAD_GAP = 0.25; // s before the same pad can launch again
export const ROPE_R = 0.12; // m, a rope's thickness for the rock's snap
const BRIDGE_SAG_STEPS = 180; // 1.5 s of silent settling for a rope bridge
export const ROPE_STIFFNESS = 1e12;
export const ROPE_RELAXATION = 1;
const ROPE_KNOT_MASS = 2; // kg, the little knot where a rope ties on to a block
const ROPE_BLOCK_DAMPING = 0.3; // a hanging block's swing dies away
export const BALLOON_LINEAR_DAMPING = 0.6; // a floating goblin drifts slowly
export const BALLOON_ANGULAR_DAMPING = 0.9;
/** A popped goblin's first soft landing on a block that is nearly still does not knock it out. */
const SOFT_LANDING_SPEED = 2;
const SOFT_LANDING_TIME = 0.25; // s
/** On the grass a boulder loses speed like the rock, so it comes to rest instead of rolling on. */
const BOULDER_GRASS_DAMPING = 0.4;

/** A goblin whose lowest point is under this height is on the ground, and out. */
const GROUND_OUT = 0.25;
/** How often (in steps) sleeping bodies are checked for lost support, and how far below a body's
 * bottom another body still counts as holding it up (m). */
const SUPPORT_EVERY = 4;
const SUPPORT_GAP = 0.06;
const THUD_SPEED = 2;
const THUD_GAP = 0.08;

/** Opaque: made by `snapshot()`, given back to `restore()`. */
export interface PhysicsSnapshot {
  readonly __snapshot: true;
}

/** Counts of what a shot can achieve (see `progressScore` in `audit.ts`). */
export interface ProgressState {
  goblinsOut: number;
  helmetsOff: number;
  kingHits: number;
  balloonsPopped: number;
  ropesSnapped: number;
  blasts: number;
}

export interface Physics {
  /** Removes everything but the ground and builds the fort (see `BuildOptions`). */
  build(fort: Fort, opts?: BuildOptions): void;
  /** Removes any old rock and adds one at LAUNCH_POINT (the Mega Boulder when `mega`). */
  launch(aim: Aim, mega?: boolean): void;
  /** Everything that moves or counts, to put back later with `restore` (the audit's undo). */
  snapshot(): PhysicsSnapshot;
  restore(s: PhysicsSnapshot): void;
  /** What has happened so far, for `progressScore`. */
  progress(): ProgressState;
  step(delta: number): void;
  settled(): boolean;
  /** Seconds since launch (or build). */
  readonly time: number;
  /** The block's pose, or null once it has broken. */
  block(i: number): BodyPose | null;
  goblin(i: number): BodyPose;
  /** A bounce pad's pose (it never moves). */
  pad(i: number): BodyPose;
  /** A boulder's pose. */
  boulder(i: number): BodyPose;
  /** A ramp's pose (its middle; it never moves). */
  ramp(i: number): BodyPose;
  /** A helmeted goblin that has not yet lost its helmet. */
  helmetOn(i: number): boolean;
  /** Hard knocks the King can still take (0 for any other goblin, and for a King who is out). */
  kingHits(i: number): number;
  /** A balloon goblin whose balloon has not popped (and who is not out). */
  balloonOn(i: number): boolean;
  /** Where a floating goblin's string is tied now (fort-world metres), or null when not floating. */
  balloonTie(i: number): { x: number; y: number } | null;
  /** The ropes (the fort's `ropes`, then its `links`) with their two ends now, for drawing. */
  ropes(): { a: { x: number; y: number }; b: { x: number; y: number }; snapped: boolean }[];
  rock(): BodyPose | null;
  /** Sticky: once out, always out until the next build. */
  goblinsOut(): boolean[];
  /** Events since the last call, for sounds and effects. */
  takeEvents(): PhysicsEvent[];
  /** Takes the rock out of the world (a new turn starts without the old one lying about). */
  removeRock(): void;
  /** The rock touched a block or a goblin since launch. */
  readonly touchedFort: boolean;
}

export function createPhysics(): Physics {
  const world = new World({ gravity: new Vec3(0, -GRAVITY, 0) });
  world.allowSleep = true;
  (world.solver as GSSolver).iterations = 20;
  world.defaultContactMaterial.friction = 0.6;
  world.defaultContactMaterial.restitution = 0.05;

  const groundMat = new Material('ground');
  const blockMat = new Material('block');
  const goblinMat = new Material('goblin');
  const rockMat = new Material('rock');
  const jellyMat = new Material('jelly');
  const padMat = new Material('pad');
  const boulderMat = new Material('boulder');
  const beltMat = new Material('belt');
  const contact = (
    a: Material,
    b: Material,
    friction: number,
    restitution: number,
    stiff?: { contactEquationStiffness: number; contactEquationRelaxation: number },
  ) => world.addContactMaterial(new ContactMaterial(a, b, { friction, restitution, ...stiff }));
  contact(groundMat, blockMat, 0.6, 0.05);
  contact(blockMat, blockMat, 0.5, 0.05);
  const blockBlock = world.contactmaterials[world.contactmaterials.length - 1];
  let sturdiness = 1;
  const setSturdiness = (s: number) => {
    sturdiness = s;
    blockBlock.friction = sturdyFriction(s);
  };
  contact(groundMat, goblinMat, 0.8, 0.05);
  contact(blockMat, goblinMat, 0.8, 0.05);
  contact(goblinMat, goblinMat, 0.8, 0.05);
  contact(rockMat, groundMat, 0.6, 0.2);
  contact(rockMat, blockMat, 0.6, 0.2);
  contact(rockMat, goblinMat, 0.6, 0.2);
  // A stiff, quick contact, so the rock really keeps its bounce (the default one eats half of it).
  contact(rockMat, jellyMat, 0.4, JELLY_BOUNCE, {
    contactEquationStiffness: 1e9,
    contactEquationRelaxation: 2,
  });
  contact(jellyMat, blockMat, 0.4, 0.4);
  contact(jellyMat, jellyMat, 0.4, 0.4);
  contact(jellyMat, goblinMat, 0.4, 0.4);
  contact(jellyMat, groundMat, 0.4, 0.3);
  // Blocks and goblins that fall on a bounce pad just bounce; the rock is launched by hand.
  contact(padMat, blockMat, 0.6, 0.5);
  contact(padMat, goblinMat, 0.8, 0.5);
  contact(padMat, jellyMat, 0.4, 0.5);
  contact(padMat, rockMat, 0, 0.2);
  // Boulders (and the static ramps, which use the ground's material): heavy, grippy, hardly bouncy.
  contact(boulderMat, groundMat, BOULDER_FRICTION, BOULDER_RESTITUTION);
  contact(boulderMat, blockMat, BOULDER_FRICTION, BOULDER_RESTITUTION);
  contact(boulderMat, goblinMat, BOULDER_FRICTION, BOULDER_RESTITUTION);
  contact(boulderMat, boulderMat, BOULDER_FRICTION, BOULDER_RESTITUTION);
  contact(boulderMat, rockMat, BOULDER_FRICTION, 0.2);
  contact(boulderMat, jellyMat, 0.4, 0.4);
  contact(boulderMat, padMat, BOULDER_FRICTION, 0.3);
  // A belt carries by pulling speeds (see `belts.ts`), so it has no friction of its own.
  for (const m of [groundMat, blockMat, goblinMat, rockMat, jellyMat, boulderMat]) {
    contact(beltMat, m, 0, 0.05);
  }

  const ground = new Body({ mass: 0, shape: new Plane(), material: groundMat });
  ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  world.addBody(ground);

  let blocks: (Body | null)[] = [];
  /** Every block body ever built for this fort (a broken block is null in `blocks`). */
  let blockBodies: Body[] = [];
  let blastCount = 0;
  let rockRadius = ROCK_R;
  let helmetsLost = 0;
  let kingHitsTaken = 0;
  let balloonsPopped = 0;
  let ropeSnaps = 0;
  let goblins: Body[] = [];
  let out: boolean[] = [];
  let helmets: boolean[] = [];
  let kingLeft: number[] = [];
  let lastKnock: number[] = [];
  /** Per block: the clock time of its last jelly wobble. */
  let lastBoing: number[] = [];
  /** Per bounce pad: the clock time of its last launch. */
  let lastPad: number[] = [];
  let padBodies: Body[] = [];
  /** The fort's boulders, and whether each has already rolled this shot (the `boulderRoll` event). */
  let boulders: Body[] = [];
  let rampBodies: Body[] = [];
  let rolled: boolean[] = [];
  /** Rocks that landed on a pad this step: launched when the step is done. */
  let padLaunches: { body: Body; vx: number; vy: number }[] = [];
  let sizes: { w: number; h: number }[] = [];
  /** Per goblin: the balloon tie, or null for a goblin without a balloon (or a popped one). */
  let stringCuts: { rope: DistanceConstraint; anchor: Body | null }[] = [];
  let balloons: ({
    rope: DistanceConstraint;
    anchor: Body | null;
    block: number;
    x: number;
  } | null)[] = [];
  /** Balloon goblins whose balloon has popped, and the clock time their soft landing ends. */
  let popped: boolean[] = [];
  let softUntil: number[] = [];
  /** Per goblin: its shield's box (null for a goblin without one), and whether this shot has been blocked. */
  let shields: (Shape | null)[] = [];
  let shieldShot = false;
  /** The fort's moving platforms (kinematic blocks), and what each carries right now. */
  let movers: MoverBody[] = [];
  let zones: ZoneSpec[] = [];
  /** The fort's teleport portals, and the clock time the rock may next enter one. */
  let portals: PortalPairSpec[] = [];
  let portalUntil = -Infinity;
  /** The fort's conveyor belts, and the bodies whose sleep a belt has turned off while they ride. */
  let belts: BeltBody[] = [];
  let beltRiders = new Set<Body>();
  let carried = new Map<Body, { x: number; y: number }>();
  /** The ropes of the fort (then its plank links): constraints, the knot body and both ends. */
  let ropeList: {
    cons: (DistanceConstraint | PointToPointConstraint)[];
    knot: Body | null;
    snapped: boolean;
    blocks: number[];
    /** The ends as of the last step, kept for drawing the stubs of a snapped rope. */
    last: { a: { x: number; y: number }; b: { x: number; y: number } };
    ends(): { a: { x: number; y: number }; b: { x: number; y: number } };
  }[] = [];
  /** Blasts waiting to go off: the TNT block and the clock time it explodes at. */
  let pendingBlasts: { body: Body; at: number }[] = [];
  /** Runs for ever (never reset by a launch), so knock gaps and chain delays stay true. */
  let clock = 0;
  let rockBody: Body | null = null;
  let events: PhysicsEvent[] = [];
  let removals: Body[] = [];
  let time = 0;
  let acc = 0;
  let stillFor = 0;
  let touched = false;
  /** Seconds since the last thud, so a collapse does not clatter on every frame. */
  let thudWait = 0;
  /** No knock-outs or breaks while this is above 0, or while a dropped fort is still falling. */
  let guard = 0;
  let dropping = false;
  let sinceBuild = 0;
  const tags = new Map<Body, Tag>();

  const setup = (body: Body) => {
    body.linearFactor.set(1, 1, 0);
    body.angularFactor.set(0, 0, 1);
    body.allowSleep = true;
    body.sleepSpeedLimit = 0.1;
    body.sleepTimeLimit = 0.5;
    world.addBody(body);
  };

  const remove = (body: Body) => {
    if (!removals.includes(body)) removals.push(body);
  };

  const onCollide =
    (self: Body, tag: Tag) =>
    (e: { body: Body; contact: ShapeContact & { getImpactVelocityAlongNormal(): number } }) => {
      const other = tags.get(e.body);
      const impact = Math.abs(e.contact.getImpactVelocityAlongNormal());
      if (tag.type === 'rock' && other && (other.type === 'block' || other.type === 'goblin')) {
        touched = true;
      }
      if (impact >= THUD_SPEED && thudWait <= 0 && tag.type !== 'goblin') {
        thudWait = THUD_GAP;
        events.push({ type: 'thud', speed: impact, x: self.position.x, y: self.position.y });
      }
      if (tag.type === 'rock' && other?.type === 'pad') {
        const pad = e.body;
        const onTop = self.position.y > pad.position.y + PAD_H / 2 - 0.05;
        if (onTop && clock - (lastPad[other.index] ?? -Infinity) >= PAD_GAP) {
          lastPad[other.index] = clock;
          // Set once the step is done: the contact solver would otherwise eat part of it.
          padLaunches.push({
            body: self,
            vx: self.velocity.x * PAD_KEEP_X,
            vy: Math.max(PAD_LAUNCH, Math.abs(self.velocity.y)),
          });
          events.push({
            type: 'padBoing',
            index: other.index,
            x: self.position.x,
            y: self.position.y,
          });
        }
      }
      if (guard > 0 || dropping) return;
      if (
        tag.type === 'block' &&
        tag.kind === 'jelly' &&
        impact >= JELLY_BOING_SPEED &&
        clock - (lastBoing[tag.index] ?? -Infinity) >= JELLY_BOING_GAP
      ) {
        lastBoing[tag.index] = clock;
        events.push({
          type: 'jellyBoing',
          index: tag.index,
          x: self.position.x,
          y: self.position.y,
        });
      }
      if (tag.type === 'goblin' && onShield(e.contact, self, shields[tag.index])) {
        // The shield: a hit on it is never a knock (the push still moves the goblin). A rock's
        // hard hit says Blocked!, once a shot.
        if (other?.type === 'rock' && impact >= GOBLIN_KNOCK && !shieldShot && !out[tag.index]) {
          shieldShot = true;
          events.push({
            type: 'shieldBlock',
            index: tag.index,
            x: self.position.x,
            y: self.position.y,
          });
        }
        return;
      }
      if (tag.type === 'goblin' && other?.type === 'block' && popped[tag.index]) {
        // A popped balloon goblin landing on a block that is nearly still stays in the game: the
        // landing is soft from the first touch until a moment after (a box lands in several contacts).
        if (e.body.velocity.length() < SOFT_LANDING_SPEED) {
          softUntil[tag.index] = clock + SOFT_LANDING_TIME;
        }
        if (clock < softUntil[tag.index]) return;
      }
      if (
        tag.type === 'goblin' &&
        impact >= (other?.hard ? GOBLIN_KNOCK : sturdyKnock(sturdiness)) &&
        !out[tag.index]
      ) {
        hardKnock(tag.index);
      } else if (tag.type === 'block' && tag.kind === 'tnt' && impact >= TNT_TRIGGER) {
        touched = true;
        lightFuse(self, 0);
      } else if (tag.type === 'block' && tag.kind === 'ice' && impact >= ICE_BREAK) {
        if (blocks[tag.index] === self && !removals.includes(self)) {
          events.push({
            type: 'iceBreak',
            index: tag.index,
            x: self.position.x,
            y: self.position.y,
          });
          remove(self);
        }
      } else if (tag.type === 'block' && tag.kind === 'glass' && impact >= GLASS_BREAK) {
        if (blocks[tag.index] === self && !removals.includes(self)) {
          events.push({
            type: 'glassBreak',
            index: tag.index,
            x: self.position.x,
            y: self.position.y,
          });
          remove(self);
        }
      }
    };

  const lightFuse = (body: Body, delay: number) => {
    if (pendingBlasts.some((p) => p.body === body)) return;
    pendingBlasts.push({ body, at: clock + delay });
  };

  /** One hard knock: plain goblins are out, a helmet comes off, the King loses a hit. */
  const hardKnock = (i: number) => {
    if (out[i] || clock - lastKnock[i] < KNOCK_GAP) return;
    lastKnock[i] = clock;
    const { x, y } = goblins[i].position;
    popBalloon(i);
    if (helmets[i]) {
      helmets[i] = false;
      helmetsLost++;
      events.push({ type: 'helmetOff', index: i, x, y });
    } else if (kingLeft[i] > 0) {
      kingLeft[i]--;
      kingHitsTaken++;
      events.push({ type: 'kingHit', index: i, hitsLeft: kingLeft[i], x, y });
      if (kingLeft[i] === 0) knock(i);
    } else {
      knock(i);
    }
  };

  /** Drops a goblin's string (its removal waits for the end of the step, as it may be called in one). */
  const cutString = (i: number) => {
    const b = balloons[i];
    if (!b) return;
    balloons[i] = null;
    stringCuts.push(b);
  };

  const flushStrings = () => {
    for (const b of stringCuts) {
      world.removeConstraint(b.rope);
      if (b.anchor) world.removeBody(b.anchor);
    }
    stringCuts = [];
  };

  /** Cuts the balloon loose: the string and the lift go and the goblin falls. */
  const popBalloon = (i: number) => {
    const b = balloons[i];
    if (!b) return;
    cutString(i);
    const body = goblins[i];
    body.linearDamping = 0.01;
    body.angularDamping = 0.01;
    body.wakeUp();
    popped[i] = true;
    balloonsPopped++;
    events.push({
      type: 'balloonPop',
      index: i,
      x: body.position.x,
      y: body.position.y + BALLOON_UP,
    });
  };

  const snapRope = (index: number, x?: number, y?: number) => {
    const rope = ropeList[index];
    if (!rope || rope.snapped) return;
    rope.snapped = true;
    ropeSnaps++;
    for (const c of rope.cons) world.removeConstraint(c);
    if (rope.knot) world.removeBody(rope.knot);
    const { a, b } = rope.ends();
    events.push({
      type: 'ropeSnap',
      index,
      x: x ?? (a.x + b.x) / 2,
      y: y ?? (a.y + b.y) / 2,
    });
  };

  /** A block that breaks or blows up lets go of its ropes, quietly. */
  const dropRopesOf = (block: number) => {
    ropeList.forEach((rope) => {
      if (rope.snapped || !rope.blocks.includes(block)) return;
      rope.snapped = true;
      for (const c of rope.cons) world.removeConstraint(c);
      if (rope.knot) world.removeBody(rope.knot);
    });
  };

  const explode = (tnt: Body) => {
    const tag = tags.get(tnt);
    if (tag?.type !== 'block' || blocks[tag.index] !== tnt) return;
    const { x: cx, y: cy } = tnt.position;
    world.removeBody(tnt);
    blocks[tag.index] = null;
    dropRopesOf(tag.index);
    balloons.forEach((b, i) => b && b.block === tag.index && popBalloon(i));
    touched = true;
    blastCount++;
    ropeList.forEach((r, i) => {
      if (r.snapped) return;
      const { a, b } = r.ends();
      if (Math.hypot((a.x + b.x) / 2 - cx, (a.y + b.y) / 2 - cy) < TNT_RADIUS) snapRope(i);
    });
    events.push({ type: 'blast', index: tag.index, x: cx, y: cy });
    for (const body of world.bodies) {
      if (body === ground || body === tnt || removals.includes(body)) continue;
      if (body.type === Body.KINEMATIC) continue; // a blast never moves a mover
      const other = tags.get(body);
      if (!other) continue; // hooks, knots and string anchors
      if (other.type === 'goblin' && out[other.index]) continue;
      const dx = body.position.x - cx;
      const dy = body.position.y - cy;
      const d = Math.hypot(dx, dy);
      if (other?.type === 'goblin' && balloons[other.index]) {
        if (Math.hypot(dx, dy + BALLOON_UP) < TNT_RADIUS) popBalloon(other.index);
      }
      if (d >= TNT_RADIUS) continue;
      const ux = dx;
      const uy = dy + 0.5;
      const len = Math.hypot(ux, uy) || 1;
      const push = TNT_PUSH * (1 - d / TNT_RADIUS);
      body.wakeUp();
      body.velocity.x += (ux / len) * push;
      body.velocity.y += (uy / len) * push;
      if (other?.type === 'block' && other.kind === 'tnt') lightFuse(body, TNT_CHAIN_DELAY);
      if (other?.type === 'goblin' && d <= TNT_KNOCK_R) hardKnock(other.index);
    }
  };

  const knock = (i: number) => {
    if (out[i]) return;
    out[i] = true;
    const body = goblins[i];
    cutString(i);
    events.push({ type: 'goblinOut', index: i, x: body.position.x, y: body.position.y });
    remove(body);
  };

  const clear = () => {
    for (const c of world.constraints.slice()) world.removeConstraint(c);
    stringCuts = [];
    for (const body of world.bodies.slice()) if (body !== ground) world.removeBody(body);
    ropeList = [];
    tags.clear();
    blocks = [];
    blockBodies = [];
    blastCount = 0;
    helmetsLost = 0;
    kingHitsTaken = 0;
    balloonsPopped = 0;
    ropeSnaps = 0;
    goblins = [];
    out = [];
    helmets = [];
    kingLeft = [];
    lastKnock = [];
    lastBoing = [];
    lastPad = [];
    padBodies = [];
    boulders = [];
    rampBodies = [];
    rolled = [];
    padLaunches = [];
    sizes = [];
    balloons = [];
    popped = [];
    softUntil = [];
    shields = [];
    shieldShot = false;
    movers = [];
    zones = [];
    portals = [];
    portalUntil = -Infinity;
    belts = [];
    beltRiders = new Set();
    carried = new Map();
    pendingBlasts = [];
    rockBody = null;
    events = [];
    removals = [];
    touched = false;
    plugins.forEach((p) => p.reset?.());
  };

  const ctx: ElementCtx = {
    world,
    ground,
    materials: {
      ground: groundMat,
      block: blockMat,
      goblin: goblinMat,
      rock: rockMat,
      jelly: jellyMat,
    },
    tags,
    get blocks() {
      return blocks;
    },
    get goblins() {
      return goblins;
    },
    get out() {
      return out;
    },
    get clock() {
      return clock;
    },
    get sinceBuild() {
      return sinceBuild;
    },
    get rock() {
      return rockBody;
    },
    get rockRadius() {
      return rockRadius;
    },
    get live() {
      return guard <= 0 && !dropping;
    },
    get dropping() {
      return dropping;
    },
    contact,
    emit: (event) => events.push(event),
    remove,
    removing: (body) => removals.includes(body),
    tag(body, tag, listen = false) {
      tags.set(body, tag);
      if (listen) body.addEventListener('collide', onCollide(body, tag));
    },
    setup,
    hardKnock: (i) => hardKnock(i),
  };
  /** One instance of every registered element (`plugins/index.ts`), in registry order. */
  const plugins: ElementPlugin[] = ELEMENTS.map((def) => def.create(ctx));
  const view = <K extends keyof NonNullable<ElementPlugin['view']>>(name: K) =>
    plugins.find((p) => p.view?.[name])!.view![name]!;

  const lowest = (body: Body, size: { w: number; h: number }): number => {
    const a = 2 * Math.atan2(body.quaternion.z, body.quaternion.w);
    return (
      body.position.y - (size.h / 2) * Math.abs(Math.cos(a)) - (size.w / 2) * Math.abs(Math.sin(a))
    );
  };

  /** Still: asleep, or hardly moving (a body riding a mover: hardly moving against the mover). */
  const isStill = (body: Body): boolean => {
    if (body.sleepState === Body.SLEEPING) return true;
    const frame = carried.get(body);
    const vx = body.velocity.x - (frame?.x ?? 0);
    const vy = body.velocity.y - (frame?.y ?? 0);
    return Math.hypot(vx, vy) < STILL_SPEED && body.angularVelocity.length() < STILL_ANGULAR;
  };

  /**
   * cannon-es never wakes a sleeping body whose support went away (broken ice, exploded TNT, a
   * goblin taken out, a block knocked out from under it), so it would hang in the air. Every few
   * steps a sleeping body with nothing under its bottom edge is woken, and falls.
   */
  let supportCheck = 0;
  const wakeUnsupported = () => {
    if (++supportCheck < SUPPORT_EVERY) return;
    supportCheck = 0;
    for (const body of world.bodies) {
      if (body.sleepState !== Body.SLEEPING || body.type !== Body.DYNAMIC) continue;
      if (body.aabbNeedsUpdate) body.updateAABB();
      const { lowerBound: lo, upperBound: hi } = body.aabb;
      if (lo.y < SUPPORT_GAP) continue; // on the ground
      const inset = Math.min(0.05, (hi.x - lo.x) / 4);
      const left = lo.x + inset;
      const right = hi.x - inset;
      let held = false;
      for (const other of world.bodies) {
        if (other === body || other === ground) continue;
        if (other.aabbNeedsUpdate) other.updateAABB();
        const o = other.aabb;
        if (
          o.lowerBound.x < right &&
          o.upperBound.x > left &&
          o.upperBound.y >= lo.y - SUPPORT_GAP &&
          o.lowerBound.y <= lo.y + SUPPORT_GAP
        ) {
          held = true;
          break;
        }
      }
      // A body hung on a rope or a string is held by it.
      if (!held && world.constraints.some((c) => c.bodyA === body || c.bodyB === body)) held = true;
      if (!held) body.wakeUp();
    }
  };

  const driveBeltsNow = () => {
    if (belts.length === 0) return;
    driveBelts(
      belts,
      world.contacts,
      (b) => (b.stop >= 0 ? blocks[b.stop] : null),
      beltRiders,
      FIXED_STEP,
    );
  };

  const fixedStep = () => {
    flushStrings();
    // A balloon lifts its goblin by exactly his weight, so he floats where he is tied.
    goblins.forEach((body, i) => {
      if (balloons[i]) body.force.y += body.mass * GRAVITY;
    });
    applyZones(zones, world.bodies);
    driveMovers(movers, sinceBuild, FIXED_STEP);
    world.step(FIXED_STEP);
    placeMovers(movers, sinceBuild + FIXED_STEP);
    for (const l of padLaunches) l.body.velocity.set(l.vx, l.vy, 0);
    padLaunches = [];
    flushStrings();
    for (const rope of ropeList) if (!rope.snapped) rope.last = rope.ends();
    time += FIXED_STEP;
    clock += FIXED_STEP;
    sinceBuild += FIXED_STEP;
    thudWait -= FIXED_STEP;
    if (guard > 0 && !dropping) guard -= FIXED_STEP;

    // The rock that flies into a ring comes out of the other, same velocity and spin.
    if (rockBody && portals.length > 0 && clock >= portalUntil) {
      const hit = portalHit(portals, rockBody.position.x, rockBody.position.y);
      if (hit) {
        rockBody.position.set(hit.exit.x, hit.exit.y, 0);
        rockBody.previousPosition.copy(rockBody.position);
        rockBody.interpolatedPosition.copy(rockBody.position);
        rockBody.aabbNeedsUpdate = true;
        portalUntil = clock + PORTAL_GAP;
        events.push({
          type: 'portal',
          pair: hit.pair,
          from: hit.from,
          x: hit.enter.x,
          y: hit.enter.y,
        });
      }
    }

    for (const body of removals) {
      if (world.bodies.includes(body)) world.removeBody(body);
      const tag = tags.get(body);
      if (tag?.type === 'block') {
        blocks[tag.index] = null;
        dropRopesOf(tag.index);
        // A balloon tied to a block that breaks loses its string.
        balloons.forEach((b, i) => b && b.block === tag.index && popBalloon(i));
      }
    }
    removals = [];

    // The rock (and a boulder) bursts a balloon it touches and cuts a rope it passes through.
    if (guard <= 0 && !dropping && (rockBody || boulders.length > 0)) {
      const flying: { body: Body; r: number }[] = boulders.map((body) => ({ body, r: BOULDER_R }));
      if (rockBody) flying.unshift({ body: rockBody, r: rockRadius });
      for (const { body, r } of flying) {
        balloons.forEach((b, i) => {
          if (!b) return;
          const g = goblins[i].position;
          if (
            Math.hypot(body.position.x - g.x, body.position.y - (g.y + BALLOON_UP)) <=
            r + BALLOON_R
          ) {
            popBalloon(i);
          }
        });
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
      }
    }

    if (pendingBlasts.length > 0 && guard <= 0 && !dropping) {
      const due = pendingBlasts.filter((p) => p.at <= clock);
      pendingBlasts = pendingBlasts.filter((p) => p.at > clock);
      for (const p of due) explode(p.body);
      for (const body of removals) world.removeBody(body);
      removals = [];
    }

    // Goblins on the ground or flung out of the field.
    if (guard <= 0 && !dropping) {
      goblins.forEach((body, i) => {
        if (out[i]) return;
        const { x, y } = body.position;
        if (lowest(body, sizes[i]) < GROUND_OUT || x < -10 || x > 60 || y < -2) knock(i);
      });
      for (const body of removals) world.removeBody(body);
      removals = [];
    }

    if (rockBody) {
      // On the grass the rock loses speed and comes to rest instead of rolling on for ever.
      const onGrass = rockBody.position.y < rockRadius + 0.05;
      rockBody.linearDamping = onGrass ? 0.9 : 0;
      rockBody.angularDamping = onGrass ? 0.9 : 0;
    }
    if (rockBody && (rockBody.position.x > FORT_X + 30 || rockBody.position.y < -2)) {
      world.removeBody(rockBody);
      rockBody = null;
    }

    // A boulder that starts rolling says so once a shot; on the grass it loses speed like the rock.
    boulders.forEach((body, i) => {
      if (!rolled[i] && guard <= 0 && !dropping && body.velocity.length() > BOULDER_ROLL_SPEED) {
        rolled[i] = true;
        events.push({ type: 'boulderRoll', index: i, x: body.position.x, y: body.position.y });
      }
      const onGrass = body.position.y < BOULDER_R + 0.05;
      body.linearDamping = onGrass ? BOULDER_GRASS_DAMPING : 0.01;
      body.angularDamping = onGrass ? BOULDER_GRASS_DAMPING : BOULDER_ANGULAR_DAMPING;
    });

    wakeUnsupported();

    // Belts pull the x speed of what rides them, and hold their stops.
    driveBeltsNow();

    // What a mover carries is judged against the mover, and never sleeps (the mover never rests).
    if (movers.length > 0) {
      carried = carriedBodies(world.contacts, movers, (b) => {
        const t = tags.get(b)?.type;
        return t === 'block' || t === 'goblin';
      });
      for (const [body] of carried) {
        if (body.type !== Body.DYNAMIC) continue;
        body.allowSleep = false;
        if (body.sleepState === Body.SLEEPING) body.wakeUp();
      }
    }

    let still = true;
    for (const body of world.bodies) {
      if (body === ground || body.type === Body.KINEMATIC) continue;
      if (!isStill(body)) {
        still = false;
        break;
      }
    }
    stillFor = still ? stillFor + FIXED_STEP : 0;
    if (dropping && sinceBuild > 0.3 && stillFor >= 0.2) dropping = false;
  };

  interface BodyState {
    body: Body;
    position: [number, number, number];
    quaternion: [number, number, number, number];
    velocity: [number, number, number];
    angularVelocity: [number, number, number];
    sleepState: Body['sleepState'];
    timeLastSleepy: number;
    linearDamping: number;
    angularDamping: number;
    allowSleep: boolean;
    /** A sleeping body keeps the box and world inertia of its last move, not of its exact pose, so
     * both are put back as they were (recomputing them would differ in the last bits). */
    aabb: [number, number, number, number, number, number];
    aabbNeedsUpdate: boolean;
    invInertiaWorld: number[];
  }
  interface Snap extends PhysicsSnapshot {
    shieldShot: boolean;
    bodies: BodyState[];
    constraints: DistanceConstraint[];
    matrix: number[];
    worldTime: number;
    blocks: (Body | null)[];
    out: boolean[];
    helmets: boolean[];
    kingLeft: number[];
    lastKnock: number[];
    lastBoing: number[];
    lastPad: number[];
    rolled: boolean[];
    balloons: typeof balloons;
    popped: boolean[];
    softUntil: number[];
    pendingBlasts: { body: Body; at: number }[];
    stringCuts: typeof stringCuts;
    events: PhysicsEvent[];
    removals: Body[];
    counts: [number, number, number, number, number];
    ropeStates: {
      snapped: boolean;
      last: { a: { x: number; y: number }; b: { x: number; y: number } };
    }[];
    rockBody: Body | null;
    rockRadius: number;
    scalars: [number, number, number, number, number, number, number, boolean, boolean];
    sturdiness: number;
    supportCheck: number;
    portalUntil: number;
    carried: [Body, { x: number; y: number }][];
    beltRiders: Body[];
    plugins: unknown[];
  }

  const takeSnapshot = (): PhysicsSnapshot => {
    const snap: Snap = {
      __snapshot: true,
      shieldShot,
      bodies: world.bodies.map((body) => ({
        body,
        position: [body.position.x, body.position.y, body.position.z],
        quaternion: [body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w],
        velocity: [body.velocity.x, body.velocity.y, body.velocity.z],
        angularVelocity: [body.angularVelocity.x, body.angularVelocity.y, body.angularVelocity.z],
        sleepState: body.sleepState,
        timeLastSleepy: body.timeLastSleepy,
        linearDamping: body.linearDamping,
        angularDamping: body.angularDamping,
        allowSleep: body.allowSleep,
        aabb: [
          body.aabb.lowerBound.x,
          body.aabb.lowerBound.y,
          body.aabb.lowerBound.z,
          body.aabb.upperBound.x,
          body.aabb.upperBound.y,
          body.aabb.upperBound.z,
        ],
        aabbNeedsUpdate: body.aabbNeedsUpdate,
        invInertiaWorld: body.invInertiaWorld.elements.slice(),
      })),
      constraints: world.constraints.slice() as DistanceConstraint[],
      matrix: world.collisionMatrix.matrix.slice(),
      worldTime: world.time,
      blocks: blocks.slice(),
      out: out.slice(),
      helmets: helmets.slice(),
      kingLeft: kingLeft.slice(),
      lastKnock: lastKnock.slice(),
      lastBoing: lastBoing.slice(),
      lastPad: lastPad.slice(),
      rolled: rolled.slice(),
      balloons: balloons.slice(),
      popped: popped.slice(),
      softUntil: softUntil.slice(),
      pendingBlasts: pendingBlasts.map((p) => ({ ...p })),
      stringCuts: stringCuts.slice(),
      events: events.slice(),
      removals: removals.slice(),
      counts: [blastCount, helmetsLost, kingHitsTaken, balloonsPopped, ropeSnaps],
      ropeStates: ropeList.map((r) => ({ snapped: r.snapped, last: r.last })),
      rockBody,
      rockRadius,
      sturdiness,
      supportCheck,
      portalUntil,
      beltRiders: [...beltRiders],
      carried: [...carried].map(([b, v]) => [b, { ...v }]),
      plugins: plugins.map((p) => p.snapshot?.()),
      scalars: [clock, time, acc, stillFor, thudWait, guard, sinceBuild, dropping, touched],
    };
    return snap;
  };

  const restoreSnapshot = (s: PhysicsSnapshot) => {
    const snap = s as Snap;
    for (const c of world.constraints.slice()) world.removeConstraint(c);
    for (const body of world.bodies.slice()) if (body !== ground) world.removeBody(body);
    for (const st of snap.bodies) {
      if (st.body === ground) continue;
      world.addBody(st.body);
    }
    for (const st of snap.bodies) {
      const b = st.body;
      b.position.set(...st.position);
      b.quaternion.set(...st.quaternion);
      b.velocity.set(...st.velocity);
      b.angularVelocity.set(...st.angularVelocity);
      b.force.setZero();
      b.torque.setZero();
      b.sleepState = st.sleepState;
      b.timeLastSleepy = st.timeLastSleepy;
      b.linearDamping = st.linearDamping;
      b.angularDamping = st.angularDamping;
      b.allowSleep = st.allowSleep;
      b.wakeUpAfterNarrowphase = false;
      b.aabb.lowerBound.set(st.aabb[0], st.aabb[1], st.aabb[2]);
      b.aabb.upperBound.set(st.aabb[3], st.aabb[4], st.aabb[5]);
      b.aabbNeedsUpdate = st.aabbNeedsUpdate;
      b.invInertiaWorld.elements.splice(0, 9, ...st.invInertiaWorld);
      b.previousPosition.copy(b.position);
      b.interpolatedPosition.copy(b.position);
    }
    for (const c of snap.constraints) world.addConstraint(c);
    world.time = snap.worldTime;
    world.collisionMatrix.matrix = snap.matrix.slice();
    world.collisionMatrixPrevious.matrix = snap.matrix.slice();
    blocks = snap.blocks.slice();
    out = snap.out.slice();
    helmets = snap.helmets.slice();
    kingLeft = snap.kingLeft.slice();
    lastKnock = snap.lastKnock.slice();
    lastBoing = snap.lastBoing.slice();
    lastPad = snap.lastPad.slice();
    rolled = snap.rolled.slice();
    balloons = snap.balloons.slice();
    popped = snap.popped.slice();
    softUntil = snap.softUntil.slice();
    shieldShot = snap.shieldShot;
    pendingBlasts = snap.pendingBlasts.map((p) => ({ ...p }));
    stringCuts = snap.stringCuts.slice();
    events = snap.events.slice();
    removals = snap.removals.slice();
    [blastCount, helmetsLost, kingHitsTaken, balloonsPopped, ropeSnaps] = snap.counts;
    snap.ropeStates.forEach((st, i) => {
      ropeList[i].snapped = st.snapped;
      ropeList[i].last = st.last;
    });
    rockBody = snap.rockBody;
    rockRadius = snap.rockRadius;
    setSturdiness(snap.sturdiness);
    // wakeUnsupported runs every few steps: its counter must come back too, or a replay checks for
    // lost support on different steps and plays out differently.
    supportCheck = snap.supportCheck;
    portalUntil = snap.portalUntil;
    beltRiders = new Set(snap.beltRiders);
    carried = new Map(snap.carried.map(([b, v]) => [b, { ...v }]));
    plugins.forEach((p, i) => p.restore?.(snap.plugins[i]));
    [clock, time, acc, stillFor, thudWait, guard, sinceBuild] = snap.scalars as unknown as number[];
    dropping = snap.scalars[7];
    touched = snap.scalars[8];
  };

  return {
    snapshot: takeSnapshot,
    restore: restoreSnapshot,
    progress: () => ({
      goblinsOut: out.filter(Boolean).length,
      helmetsOff: helmetsLost,
      kingHits: kingHitsTaken,
      balloonsPopped,
      ropesSnapped: ropeSnaps,
      blasts: blastCount,
    }),
    build(fort, opts = {}) {
      const dropHeight = opts.dropHeight ?? 0;
      setSturdiness(opts.sturdiness ?? 1);
      clear();
      time = 0;
      acc = 0;
      stillFor = 0;
      sinceBuild = 0;
      thudWait = 0;
      guard = FORT_GRACE;
      dropping = dropHeight > 0;
      fort.blocks.forEach((spec, index) => {
        const body = new Body({
          mass: DENSITY[spec.kind] * spec.w * spec.h * BLOCK_DEPTH,
          shape: new Box(new Vec3(spec.w / 2, spec.h / 2, BLOCK_DEPTH / 2)),
          material: spec.kind === 'jelly' ? jellyMat : blockMat,
          position: new Vec3(FORT_X + spec.x, spec.y + dropHeight, 0),
        });
        const tag: Tag = { type: 'block', index, kind: spec.kind };
        tags.set(body, tag);
        body.addEventListener('collide', onCollide(body, tag));
        setup(body);
        blocks.push(body);
        blockBodies.push(body);
      });
      // Bounce pads: static boxes on the ground (never blocks: they never move or break).
      (fort.pads ?? []).forEach((spec, index) => {
        const body = new Body({
          mass: 0,
          shape: new Box(new Vec3(PAD_W / 2, PAD_H / 2, BLOCK_DEPTH / 2)),
          material: padMat,
          position: new Vec3(FORT_X + spec.x, PAD_H / 2, 0),
        });
        tags.set(body, { type: 'pad', index });
        world.addBody(body);
        padBodies.push(body);
      });
      // Ramps: static stone wedges, and the boulders resting on blocks and ramps.
      (fort.ramps ?? []).forEach((spec) => {
        const body = makeRamp(spec, groundMat);
        world.addBody(body);
        rampBodies.push(body);
      });
      (fort.boulders ?? []).forEach((spec, index) => {
        const body = makeBoulder({ x: spec.x, y: spec.y + dropHeight }, boulderMat);
        const tag: Tag = { type: 'boulder', index, hard: true };
        tags.set(body, tag);
        body.addEventListener('collide', onCollide(body, tag));
        setup(body);
        boulders.push(body);
        rolled.push(false);
      });
      // Ropes: a knot body is pinned to the block's end (the distance constraint only joins
      // centres) and a distance constraint ties the knot to a static hook body.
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
      fort.goblins.forEach((spec, index) => {
        const size = goblinSize(spec);
        const king = spec.kind === 'king';
        sizes.push(size);
        helmets.push(spec.kind === 'helmet');
        kingLeft.push(king ? KING_HITS : 0);
        lastKnock.push(-Infinity);
        popped.push(false);
        softUntil.push(-Infinity);
        const balloon = spec.kind === 'balloon';
        const body = new Body({
          mass: king ? KING_MASS : GOBLIN_MASS,
          shape: new Box(new Vec3(size.w / 2, size.h / 2, BLOCK_DEPTH / 2)),
          material: goblinMat,
          position: new Vec3(
            FORT_X + spec.x,
            goblinY(fort, spec) + dropHeight + (balloon ? 0 : 0.01),
            0,
          ),
        });
        const tag: Tag = { type: 'goblin', index };
        tags.set(body, tag);
        body.addEventListener('collide', onCollide(body, tag));
        shields.push(spec.kind === 'shield' ? addShield(body) : null);
        setup(body);
        goblins.push(body);
        out.push(false);
        balloons.push(null);
        if (balloon) {
          // The balloon goblin never sleeps; a string ties him to the block under him (or the ground).
          body.allowSleep = false;
          body.linearDamping = BALLOON_LINEAR_DAMPING;
          body.angularDamping = BALLOON_ANGULAR_DAMPING;
          const tie = balloonTie(fort, spec);
          let anchor: Body | null = null;
          let other: Body;
          if (tie.block >= 0) other = blocks[tie.block]!;
          else {
            anchor = new Body({ mass: 0, position: new Vec3(FORT_X + tie.x, 0, 0) });
            world.addBody(anchor);
            other = anchor;
          }
          const rope = new DistanceConstraint(
            body,
            other,
            body.position.distanceTo(other.position),
          );
          world.addConstraint(rope);
          balloons[index] = { rope, anchor, block: tie.block, x: tie.x };
        }
      });
      // Conveyor belts: static boxes (never blocks), each with the index of its stop block.
      (fort.belts ?? []).forEach((spec, index) => {
        const body = new Body({
          mass: 0,
          shape: new Box(new Vec3(spec.w / 2, BELT_H / 2, BLOCK_DEPTH / 2)),
          material: beltMat,
          position: new Vec3(FORT_X + spec.x, spec.y - BELT_H / 2, 0),
        });
        tags.set(body, { type: 'belt', index });
        world.addBody(body);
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
        (r.kind === 'block' ? blocks[r.index]! : goblins[r.index]).allowSleep = false;
      }
      zones = (fort.zones ?? []).slice();
      portals = (fort.portals ?? []).slice();
      // Moving platforms: their blocks turn kinematic, and what stands on them starts at their speed
      // and never sleeps.
      (fort.movers ?? []).forEach((spec) => {
        const body = blocks[spec.block]!;
        makeKinematic(body);
        movers.push({ spec, body, x0: body.position.x, y0: body.position.y });
      });
      if (movers.length > 0) placeMovers(movers, 0);
      if (!dropping && (fort.links?.length ?? 0) > 0) {
        // A rope bridge sags a little under its load: let it settle before the fort shows.
        for (let i = 0; i < BRIDGE_SAG_STEPS; i++) {
          world.step(FIXED_STEP);
          driveBeltsNow();
        }
        events = [];
      }
      if (movers.length > 0) {
        // What stands on a mover starts at its speed and never sleeps.
        for (const r of startingRiders(fort)) {
          const body = r.kind === 'block' ? blocks[r.index]! : goblins[r.index];
          const m = movers[r.mover];
          body.allowSleep = false;
          body.wakeUp();
          body.velocity.set(
            m.spec.axis === 'x' ? moverSpeed(m.spec, 0) : 0,
            m.spec.axis === 'y' ? moverSpeed(m.spec, 0) : 0,
            0,
          );
        }
      }
      if (!dropping) {
        for (const body of world.bodies) if (body !== ground && body.allowSleep) body.sleep();
      }
    },

    launch(aim, mega = false) {
      if (rockBody) world.removeBody(rockBody);
      const { vx, vy } = launchVelocity(aim);
      rockRadius = mega ? MEGA_R : ROCK_R;
      const body = new Body({
        mass: mega ? MEGA_MASS : ROCK_MASS,
        shape: new Sphere(rockRadius),
        material: rockMat,
        position: new Vec3(LAUNCH_POINT.x, LAUNCH_POINT.y, 0),
        velocity: new Vec3(vx, vy, 0),
        linearDamping: 0,
        angularDamping: 0,
      });
      const tag: Tag = { type: 'rock', index: 0, hard: true };
      tags.set(body, tag);
      body.addEventListener('collide', onCollide(body, tag));
      setup(body);
      body.allowSleep = false;
      rockBody = body;
      touched = false;
      shieldShot = false;
      rolled = rolled.map(() => false);
      portalUntil = -Infinity;
      time = 0;
      stillFor = 0;
      acc = 0;
    },

    step(delta) {
      acc += delta;
      let n = 0;
      while (acc >= FIXED_STEP - 1e-9 && n < MAX_SUBSTEPS) {
        fixedStep();
        acc -= FIXED_STEP;
        n++;
      }
      if (n === MAX_SUBSTEPS) acc = 0;
    },

    settled() {
      if (time >= SETTLE_MAX) return true;
      if (time < SETTLE_MIN) return false;
      return stillFor >= STILL_FOR;
    },

    get time() {
      return time;
    },
    block: (i) => (blocks[i] ? poseOf(blocks[i]!) : null),
    goblin: (i) => poseOf(goblins[i]),
    pad: (i) => poseOf(padBodies[i]),
    boulder: (i) => poseOf(boulders[i]),
    ramp: (i) => poseOf(rampBodies[i]),
    helmetOn: (i) => !!helmets[i] && !out[i],
    kingHits: (i) => (out[i] ? 0 : (kingLeft[i] ?? 0)),
    balloonOn: (i) => !!balloons[i] && !out[i],
    balloonTie(i) {
      const b = balloons[i];
      if (!b || out[i]) return null;
      if (b.block < 0 || !blocks[b.block]) return { x: FORT_X + b.x, y: 0 };
      const body = blocks[b.block]!;
      const pose = poseOf(body);
      const half = body.shapes[0] instanceof Box ? (body.shapes[0] as Box).halfExtents.y : 0;
      const dx = FORT_X + b.x - pose.x;
      const c = Math.cos(pose.angle);
      const sn = Math.sin(pose.angle);
      return { x: pose.x + dx * c - half * sn, y: pose.y + dx * sn + half * c };
    },
    ropes: () =>
      ropeList.map((r) => {
        const { a, b } = r.snapped ? r.last : r.ends();
        return { a, b, snapped: r.snapped };
      }),
    rock: () => (rockBody ? poseOf(rockBody) : null),
    goblinsOut: () => [...out],
    takeEvents() {
      const taken = events;
      events = [];
      return taken;
    },
    removeRock() {
      if (rockBody) world.removeBody(rockBody);
      rockBody = null;
    },
    get touchedFort() {
      return touched;
    },
  };
}
