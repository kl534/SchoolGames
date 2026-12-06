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
  Material,
  Plane,
  Sphere,
  Vec3,
  World,
} from 'cannon-es';
import {
  balloonTie,
  BALLOON_R,
  BALLOON_UP,
  BLOCK_DEPTH,
  FORT_X,
  goblinSize,
  goblinY,
  type BlockKind,
  type Fort,
} from './forts';
import { GRAVITY, LAUNCH_POINT, launchVelocity, type Aim } from './rules';

export const FIXED_STEP = 1 / 120;
export const MAX_SUBSTEPS = 8;
export const SETTLE_MIN = 1.2; // s after launch
export const SETTLE_MAX = 6;
export const STILL_SPEED = 0.15; // m/s, linear, and 0.3 rad/s angular
export const STILL_ANGULAR = 0.3;
export const STILL_FOR = 0.5; // s everything must stay still
export const GOBLIN_KNOCK = 3.5; // m/s impact along the normal
export const ICE_BREAK = 5; // m/s impact along the normal
export const FORT_GRACE = 0.3; // s after build with no knock-outs or breaks
export const ROCK_R = 0.4;
export const ROCK_MASS = 50;
export const DENSITY: Record<BlockKind, number> = {
  wood: 60,
  ice: 45,
  stone: 180,
  tnt: 50,
  jelly: 30,
}; // kg per m3
export const JELLY_BOUNCE = 0.95; // a rock's bounce off a jelly block (the solver eats some: a rock keeps about 57 %)
const JELLY_BOING_SPEED = 2; // m/s impact that makes a jelly block wobble
const JELLY_BOING_GAP = 0.15; // s between wobbles of one block
export const TNT_TRIGGER = 4; // m/s impact along the normal, from anything
export const TNT_RADIUS = 3; // m
export const TNT_PUSH = 12; // m/s velocity added at the centre, falling linearly to 0 at TNT_RADIUS
export const TNT_KNOCK_R = 1.8; // goblins within this many m count one hard knock
export const TNT_CHAIN_DELAY = 0.12; // s before a TNT caught in a blast goes off
export const KING_MASS = 20;
export const KING_HITS = 2;
export const KNOCK_GAP = 0.3; // s; a goblin cannot take two knocks closer together than this
export const GOBLIN_MASS = 8;
export const BALLOON_LINEAR_DAMPING = 0.6; // a floating goblin drifts slowly
export const BALLOON_ANGULAR_DAMPING = 0.9;
/** A popped goblin's first soft landing on a block that is nearly still does not knock it out. */
const SOFT_LANDING_SPEED = 2;
const SOFT_LANDING_TIME = 0.25; // s

/** A goblin whose lowest point is under this height is on the ground, and out. */
const GROUND_OUT = 0.25;
const THUD_SPEED = 2;
const THUD_GAP = 0.08;

export interface BodyPose {
  x: number;
  y: number;
  angle: number;
}

export type PhysicsEvent =
  | { type: 'goblinOut'; index: number; x: number; y: number }
  | { type: 'iceBreak'; index: number; x: number; y: number }
  | { type: 'blast'; index: number; x: number; y: number }
  | { type: 'helmetOff'; index: number; x: number; y: number }
  | { type: 'kingHit'; index: number; hitsLeft: number; x: number; y: number }
  | { type: 'balloonPop'; index: number; x: number; y: number }
  | { type: 'jellyBoing'; index: number; x: number; y: number }
  | { type: 'thud'; speed: number; x: number; y: number };

export interface Physics {
  /** Removes everything but the ground and builds the fort (dropped from `dropHeight` m up). */
  build(fort: Fort, dropHeight?: number): void;
  /** Removes any old rock and adds one at LAUNCH_POINT. */
  launch(aim: Aim): void;
  step(delta: number): void;
  settled(): boolean;
  /** Seconds since launch (or build). */
  readonly time: number;
  /** The block's pose, or null once it has broken. */
  block(i: number): BodyPose | null;
  goblin(i: number): BodyPose;
  /** A helmeted goblin that has not yet lost its helmet. */
  helmetOn(i: number): boolean;
  /** Hard knocks the King can still take (0 for any other goblin, and for a King who is out). */
  kingHits(i: number): number;
  /** A balloon goblin whose balloon has not popped (and who is not out). */
  balloonOn(i: number): boolean;
  /** Where a floating goblin's string is tied now (fort-world metres), or null when not floating. */
  balloonTie(i: number): { x: number; y: number } | null;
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

type Tag =
  | { type: 'block'; index: number; kind: BlockKind }
  | { type: 'goblin'; index: number }
  | { type: 'rock' }
  | { type: 'ground' };

const poseOf = (body: Body): BodyPose => ({
  x: body.position.x,
  y: body.position.y,
  angle: 2 * Math.atan2(body.quaternion.z, body.quaternion.w),
});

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
  const contact = (
    a: Material,
    b: Material,
    friction: number,
    restitution: number,
    stiff?: { contactEquationStiffness: number; contactEquationRelaxation: number },
  ) => world.addContactMaterial(new ContactMaterial(a, b, { friction, restitution, ...stiff }));
  contact(groundMat, blockMat, 0.6, 0.05);
  contact(blockMat, blockMat, 0.6, 0.05);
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

  const ground = new Body({ mass: 0, shape: new Plane(), material: groundMat });
  ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  world.addBody(ground);

  let blocks: (Body | null)[] = [];
  let goblins: Body[] = [];
  let out: boolean[] = [];
  let helmets: boolean[] = [];
  let kingLeft: number[] = [];
  let lastKnock: number[] = [];
  /** Per block: the clock time of its last jelly wobble. */
  let lastBoing: number[] = [];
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
    (e: { body: Body; contact: { getImpactVelocityAlongNormal(): number } }) => {
      const other = tags.get(e.body);
      const impact = Math.abs(e.contact.getImpactVelocityAlongNormal());
      if (tag.type === 'rock' && other && (other.type === 'block' || other.type === 'goblin')) {
        touched = true;
      }
      if (impact >= THUD_SPEED && thudWait <= 0 && tag.type !== 'goblin') {
        thudWait = THUD_GAP;
        events.push({ type: 'thud', speed: impact, x: self.position.x, y: self.position.y });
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
      if (tag.type === 'goblin' && other?.type === 'block' && popped[tag.index]) {
        // A popped balloon goblin landing on a block that is nearly still stays in the game: the
        // landing is soft from the first touch until a moment after (a box lands in several contacts).
        if (e.body.velocity.length() < SOFT_LANDING_SPEED) {
          softUntil[tag.index] = clock + SOFT_LANDING_TIME;
        }
        if (clock < softUntil[tag.index]) return;
      }
      if (tag.type === 'goblin' && impact >= GOBLIN_KNOCK && !out[tag.index]) {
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
      events.push({ type: 'helmetOff', index: i, x, y });
    } else if (kingLeft[i] > 0) {
      kingLeft[i]--;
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
    events.push({
      type: 'balloonPop',
      index: i,
      x: body.position.x,
      y: body.position.y + BALLOON_UP,
    });
  };

  const explode = (tnt: Body) => {
    const tag = tags.get(tnt);
    if (tag?.type !== 'block' || blocks[tag.index] !== tnt) return;
    const { x: cx, y: cy } = tnt.position;
    world.removeBody(tnt);
    blocks[tag.index] = null;
    balloons.forEach((b, i) => b && b.block === tag.index && popBalloon(i));
    touched = true;
    events.push({ type: 'blast', index: tag.index, x: cx, y: cy });
    for (const body of world.bodies) {
      if (body === ground || body === tnt || removals.includes(body)) continue;
      const other = tags.get(body);
      if (other?.type === 'goblin' && out[other.index]) continue;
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
    tags.clear();
    blocks = [];
    goblins = [];
    out = [];
    helmets = [];
    kingLeft = [];
    lastKnock = [];
    lastBoing = [];
    sizes = [];
    balloons = [];
    popped = [];
    softUntil = [];
    pendingBlasts = [];
    rockBody = null;
    events = [];
    removals = [];
    touched = false;
  };

  const lowest = (body: Body, size: { w: number; h: number }): number => {
    const a = 2 * Math.atan2(body.quaternion.z, body.quaternion.w);
    return (
      body.position.y - (size.h / 2) * Math.abs(Math.cos(a)) - (size.w / 2) * Math.abs(Math.sin(a))
    );
  };

  const isStill = (body: Body): boolean =>
    body.sleepState === Body.SLEEPING ||
    (body.velocity.length() < STILL_SPEED && body.angularVelocity.length() < STILL_ANGULAR);

  const fixedStep = () => {
    flushStrings();
    // A balloon lifts its goblin by exactly his weight, so he floats where he is tied.
    goblins.forEach((body, i) => {
      if (balloons[i]) body.force.y += body.mass * GRAVITY;
    });
    world.step(FIXED_STEP);
    flushStrings();
    time += FIXED_STEP;
    clock += FIXED_STEP;
    sinceBuild += FIXED_STEP;
    thudWait -= FIXED_STEP;
    if (guard > 0 && !dropping) guard -= FIXED_STEP;

    for (const body of removals) {
      if (world.bodies.includes(body)) world.removeBody(body);
      const tag = tags.get(body);
      if (tag?.type === 'block') {
        blocks[tag.index] = null;
        // A balloon tied to a block that breaks loses its string.
        balloons.forEach((b, i) => b && b.block === tag.index && popBalloon(i));
      }
    }
    removals = [];

    // The rock bursts a balloon it touches.
    if (rockBody && guard <= 0 && !dropping) {
      balloons.forEach((b, i) => {
        if (!b) return;
        const g = goblins[i].position;
        if (
          Math.hypot(rockBody!.position.x - g.x, rockBody!.position.y - (g.y + BALLOON_UP)) <=
          ROCK_R + BALLOON_R
        ) {
          popBalloon(i);
        }
      });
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
      const onGrass = rockBody.position.y < ROCK_R + 0.05;
      rockBody.linearDamping = onGrass ? 0.9 : 0;
      rockBody.angularDamping = onGrass ? 0.9 : 0;
    }
    if (rockBody && (rockBody.position.x > FORT_X + 30 || rockBody.position.y < -2)) {
      world.removeBody(rockBody);
      rockBody = null;
    }

    let still = true;
    for (const body of world.bodies) {
      if (body === ground) continue;
      if (!isStill(body)) {
        still = false;
        break;
      }
    }
    stillFor = still ? stillFor + FIXED_STEP : 0;
    if (dropping && sinceBuild > 0.3 && stillFor >= 0.2) dropping = false;
  };

  return {
    build(fort, dropHeight = 0) {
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
      if (!dropping) {
        for (const body of world.bodies) if (body !== ground && body.allowSleep) body.sleep();
      }
    },

    launch(aim) {
      if (rockBody) world.removeBody(rockBody);
      const { vx, vy } = launchVelocity(aim);
      const body = new Body({
        mass: ROCK_MASS,
        shape: new Sphere(ROCK_R),
        material: rockMat,
        position: new Vec3(LAUNCH_POINT.x, LAUNCH_POINT.y, 0),
        velocity: new Vec3(vx, vy, 0),
        linearDamping: 0,
        angularDamping: 0,
      });
      const tag: Tag = { type: 'rock' };
      tags.set(body, tag);
      body.addEventListener('collide', onCollide(body, tag));
      setup(body);
      body.allowSleep = false;
      rockBody = body;
      touched = false;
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
