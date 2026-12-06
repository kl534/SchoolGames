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
  GSSolver,
  Material,
  Plane,
  Sphere,
  Vec3,
  World,
} from 'cannon-es';
import {
  BLOCK_DEPTH,
  FORT_X,
  GOBLIN_H,
  GOBLIN_W,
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
export const DENSITY: Record<BlockKind, number> = { wood: 60, ice: 45, stone: 180 }; // kg per m3
export const GOBLIN_MASS = 8;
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
  const contact = (a: Material, b: Material, friction: number, restitution: number) =>
    world.addContactMaterial(new ContactMaterial(a, b, { friction, restitution }));
  contact(groundMat, blockMat, 0.6, 0.05);
  contact(blockMat, blockMat, 0.6, 0.05);
  contact(groundMat, goblinMat, 0.8, 0.05);
  contact(blockMat, goblinMat, 0.8, 0.05);
  contact(goblinMat, goblinMat, 0.8, 0.05);
  contact(rockMat, groundMat, 0.6, 0.2);
  contact(rockMat, blockMat, 0.6, 0.2);
  contact(rockMat, goblinMat, 0.6, 0.2);

  const ground = new Body({ mass: 0, shape: new Plane(), material: groundMat });
  ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  world.addBody(ground);

  let blocks: (Body | null)[] = [];
  let goblins: Body[] = [];
  let out: boolean[] = [];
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
      if (tag.type === 'goblin' && impact >= GOBLIN_KNOCK && !out[tag.index]) {
        knock(tag.index);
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

  const knock = (i: number) => {
    if (out[i]) return;
    out[i] = true;
    const body = goblins[i];
    events.push({ type: 'goblinOut', index: i, x: body.position.x, y: body.position.y });
    remove(body);
  };

  const clear = () => {
    for (const body of world.bodies.slice()) if (body !== ground) world.removeBody(body);
    tags.clear();
    blocks = [];
    goblins = [];
    out = [];
    rockBody = null;
    events = [];
    removals = [];
    touched = false;
  };

  const lowest = (body: Body): number => {
    const a = 2 * Math.atan2(body.quaternion.z, body.quaternion.w);
    return (
      body.position.y -
      (GOBLIN_H / 2) * Math.abs(Math.cos(a)) -
      (GOBLIN_W / 2) * Math.abs(Math.sin(a))
    );
  };

  const isStill = (body: Body): boolean =>
    body.sleepState === Body.SLEEPING ||
    (body.velocity.length() < STILL_SPEED && body.angularVelocity.length() < STILL_ANGULAR);

  const fixedStep = () => {
    world.step(FIXED_STEP);
    time += FIXED_STEP;
    sinceBuild += FIXED_STEP;
    thudWait -= FIXED_STEP;
    if (guard > 0 && !dropping) guard -= FIXED_STEP;

    for (const body of removals) {
      if (world.bodies.includes(body)) world.removeBody(body);
      const tag = tags.get(body);
      if (tag?.type === 'block') blocks[tag.index] = null;
    }
    removals = [];

    // Goblins on the ground or flung out of the field.
    if (guard <= 0 && !dropping) {
      goblins.forEach((body, i) => {
        if (out[i]) return;
        const { x, y } = body.position;
        if (lowest(body) < GROUND_OUT || x < -10 || x > 60 || y < -2) knock(i);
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
          material: blockMat,
          position: new Vec3(FORT_X + spec.x, spec.y + dropHeight, 0),
        });
        const tag: Tag = { type: 'block', index, kind: spec.kind };
        tags.set(body, tag);
        body.addEventListener('collide', onCollide(body, tag));
        setup(body);
        blocks.push(body);
      });
      fort.goblins.forEach((spec, index) => {
        const body = new Body({
          mass: GOBLIN_MASS,
          shape: new Box(new Vec3(GOBLIN_W / 2, GOBLIN_H / 2, BLOCK_DEPTH / 2)),
          material: goblinMat,
          position: new Vec3(FORT_X + spec.x, goblinY(fort, spec) + dropHeight + 0.01, 0),
        });
        const tag: Tag = { type: 'goblin', index };
        tags.set(body, tag);
        body.addEventListener('collide', onCollide(body, tag));
        setup(body);
        goblins.push(body);
        out.push(false);
      });
      if (!dropping) for (const body of world.bodies) if (body !== ground) body.sleep();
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
