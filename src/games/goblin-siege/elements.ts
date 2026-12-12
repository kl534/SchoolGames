/**
 * The element plug-in interface (cannon-es only, no three.js, no DOM). A fort element (shields,
 * balloons, ropes, bounce pads, boulders and ramps, portals, belts, movers, low gravity zones,
 * breaking ice and glass) is a plug-in in `plugins/<id>.ts`, registered in one list in
 * `plugins/index.ts`. `physics.ts` is the core (the world, blocks, goblins, the rock, knocks, TNT,
 * the clock) and calls every plug-in's hooks at fixed places in a step, in registry order.
 *
 * The rules for a plug-in (the audit and its fingerprints depend on them):
 * - It keeps its own state in `create(ctx)`'s closure (one instance per physics world) and gives it
 *   back through `snapshot()` / `restore()`, so `Physics.snapshot()` stays exact.
 * - On a fort that does not use it (`uses` false) every hook must do nothing at all, so the saved
 *   audit of that fort does not depend on the plug-in's file (see `tests/goblin-siege-audit-cache.ts`).
 * - Bodies it adds go into the world in the same order as before it was a plug-in: a hook's place
 *   in `build` decides the order, then the registry order.
 */
import type { Body, Material, World } from 'cannon-es';
import type { BlockKind, Features, Fort, GoblinSpec } from './forts';
import type { Physics } from './physics';

export const FIXED_STEP = 1 / 120;
export const GOBLIN_KNOCK = 2.6; // m/s impact along the normal (in the Meadow; see `sturdy*`)

export interface BodyPose {
  x: number;
  y: number;
  angle: number;
}

export const poseOf = (body: Body): BodyPose => ({
  x: body.position.x,
  y: body.position.y,
  angle: 2 * Math.atan2(body.quaternion.z, body.quaternion.w),
});

export type PhysicsEvent =
  | { type: 'goblinOut'; index: number; x: number; y: number }
  | { type: 'iceBreak'; index: number; x: number; y: number }
  | { type: 'glassBreak'; index: number; x: number; y: number }
  | { type: 'blast'; index: number; x: number; y: number }
  | { type: 'helmetOff'; index: number; x: number; y: number }
  | { type: 'kingHit'; index: number; hitsLeft: number; x: number; y: number }
  | { type: 'balloonPop'; index: number; x: number; y: number }
  | { type: 'jellyBoing'; index: number; x: number; y: number }
  | { type: 'ropeSnap'; index: number; x: number; y: number }
  | { type: 'shieldBlock'; index: number; x: number; y: number }
  | { type: 'padBoing'; index: number; x: number; y: number }
  | { type: 'boulderRoll'; index: number; x: number; y: number }
  | { type: 'portal'; pair: number; from: 'a' | 'b'; x: number; y: number }
  | { type: 'thud'; speed: number; x: number; y: number };

/** What a body in the world is. `hard`: a hit from it counts as the rock's (`GOBLIN_KNOCK`). */
export interface Tag {
  type: string;
  index: number;
  kind?: BlockKind;
  hard?: boolean;
}

/** What a collide event carries (cannon-es reports it to the body's listener). */
export interface CollideEvent {
  body: Body;
  contact: {
    bi: Body;
    si: import('cannon-es').Shape;
    sj: import('cannon-es').Shape;
    getImpactVelocityAlongNormal(): number;
  };
}

/** The part of the physics core a plug-in may use. Arrays are the core's own and change on build. */
export interface ElementCtx {
  readonly world: World;
  readonly ground: Body;
  /** The materials by name: the core's (ground, block, goblin, rock, jelly) and each plug-in's own. */
  readonly materials: Record<string, Material>;
  readonly tags: Map<Body, Tag>;
  /** The block bodies (null once broken) and the goblin bodies of the fort. */
  readonly blocks: (Body | null)[];
  readonly goblins: Body[];
  readonly out: boolean[];
  /** Runs for ever (never reset by a launch). */
  readonly clock: number;
  /** Seconds since the build. */
  readonly sinceBuild: number;
  readonly rock: Body | null;
  readonly rockRadius: number;
  /** False in the grace time after a build and while a dropped fort is still falling. */
  readonly live: boolean;
  readonly dropping: boolean;
  /** Adds a contact material pair to the world. */
  contact(
    a: Material,
    b: Material,
    friction: number,
    restitution: number,
    stiff?: { contactEquationStiffness: number; contactEquationRelaxation: number },
  ): void;
  emit(event: PhysicsEvent): void;
  /** Marks a body to leave the world at the end of this step. */
  remove(body: Body): void;
  removing(body: Body): boolean;
  /** Gives a body its tag, and a collide listener when `listen`. */
  tag(body: Body, tag: Tag, listen?: boolean): void;
  /** Plane-z-0 settings, sleep settings, and into the world. */
  setup(body: Body): void;
  hardKnock(goblin: number): void;
}

/** What a plug-in answers to a collide event: true when it has dealt with it (nothing else runs). */
export type Consumed = boolean | void;

export interface ElementPlugin {
  readonly id: string;
  /** Contact materials with the other plug-ins' (and the core's) materials: every plug-in exists by now. */
  contacts?(): void;
  /** Forgets the old fort (a build, before anything is added). */
  reset?(): void;
  /** Right after the blocks are in the world: adds bodies, in registry order. */
  build?(fort: Fort, dropHeight: number): void;
  /** For each goblin, its body made and tagged but not yet in the world. */
  buildGoblin?(fort: Fort, spec: GoblinSpec, index: number, body: Body): void;
  /** For each goblin, once it is in the world and `ctx.goblins` ends with it. */
  goblinAdded?(fort: Fort, spec: GoblinSpec, index: number, body: Body): void;
  /** After every goblin is in. */
  built?(fort: Fort): void;
  /** How many silent steps the fort needs to settle before it shows (the most any plug-in asks). */
  settleSteps?(fort: Fort): number;
  /** Once per settling step, after `world.step`. */
  settleStep?(): void;
  /** Last of a build: after settling. */
  ready?(fort: Fort): void;
  /** A rock is launched (a new shot starts). */
  launch?(): void;
  beforeStep?(): void;
  /** Right after `world.step`, before the clock moves. */
  afterWorldStep?(): void;
  /** After the clock and the grace time moved. */
  afterClock?(): void;
  /** Bodies that burst balloons and cut ropes as they fly (the rock itself is always one). */
  flyers?(): { body: Body; r: number }[];
  /** One of those bodies is at this place: burst, cut, snap. */
  flying?(body: Body, r: number): void;
  /** After the knock-outs and the rock's rest, before the check for lost support. */
  afterKnocks?(): void;
  /** After the check for lost support. */
  afterSupport?(): void;
  /** Every collide event, before the grace time is looked at. */
  collide?(self: Body, tag: Tag, e: CollideEvent, impact: number): void;
  /** A collide event after the grace time (no knock-outs or breaks before it). */
  collideLive?(self: Body, tag: Tag, e: CollideEvent, impact: number): Consumed;
  /** A hard knock is about to count against goblin `i`. */
  hardKnock?(i: number): void;
  /** Goblin `i` is out. */
  goblinOut?(i: number): void;
  /** A block broke or blew up (`index` is its place in `ctx.blocks`). */
  blockGone?(index: number): void;
  /** A TNT block blew up at (cx, cy); the blast reaches `radius` m. */
  blast?(cx: number, cy: number, radius: number): void;
  /** A blast of this radius is looking at a body in the world with a tag (offset dx, dy from the blast). */
  blastReach?(tag: Tag, dx: number, dy: number, radius: number): void;
  /** What a body is moving along with (a mover's speed), for the settled check. */
  frame?(body: Body): { x: number; y: number } | undefined;
  /** Counts for `Physics.progress()`. */
  progress?(): Partial<ReturnType<Physics['progress']>>;
  snapshot?(): unknown;
  restore?(state: unknown): void;
  /** What `Physics` answers about this element. */
  view?: Partial<Pick<Physics, 'pad' | 'boulder' | 'ramp' | 'balloonOn' | 'balloonTie' | 'ropes'>>;
}

/** An element in the registry. */
export interface ElementDef {
  /** Also the plug-in's file name: `plugins/<id>.ts`. */
  id: string;
  /**
   * Whether a fort has any of this element (pure; decides which forts the plug-in's file counts
   * for). A new mechanic adds its own field to `Fort` and reads it here, so no core file changes.
   */
  uses(features: Features, fort: Fort): boolean;
  create(ctx: ElementCtx): ElementPlugin;
}
