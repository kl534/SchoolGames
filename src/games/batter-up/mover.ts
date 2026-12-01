import { MathUtils } from 'three';
import { RAMP, runTime, speedToCover } from './gait';
import type { Vec } from './flight';
import {
  clamp01,
  createAnimator,
  PERSON_SCALE,
  runPose,
  type Animator,
  type Person,
  type Pose,
} from './person';

/** Ground covered per full stride (a cycle of the legs), in world units. */
const STRIDE = 2.6;

// ---------- Looking, first steps, banking and gathering (pure) ----------

const DEG = Math.PI / 180;
/** The head turns at most this far either way from the chest, and up or down. */
export const HEAD_YAW_MAX = 70 * DEG;
export const HEAD_PITCH_MAX = 40 * DEG;
/** How fast the head catches up with what it follows (per second), and its quickest turn (rad/s). */
export const HEAD_EASE = 10;
export const HEAD_RATE = 5;
/** However a pose moves the head, it shows no faster than this (rad/s), and within the same limits. */
export const HEAD_JUMP = 4.5;
/** Seconds a first step lasts, and how far he leans into it. */
export const FIRST_STEP = 0.35;
export const LEAN_IN = 0.2;
/** The most he banks into a turn. */
export const BANK_MAX = 8 * DEG;
/** Over the last stretch of a fielder's run his steps get short and choppy. */
export const GATHER = 1.5;
/** Height of the eyes above his feet. */
const EYE_HEIGHT = 1.14 * PERSON_SCALE;

export interface Head {
  yaw: number;
  pitch: number;
}

const wrap = (a: number) => MathUtils.euclideanModulo(a + Math.PI, Math.PI * 2) - Math.PI;
const clampTo = (v: number, limit: number) => Math.min(Math.max(v, -limit), limit);

/** Where the head must turn to look at `target`, from a person standing at `at` facing `bodyYaw`. */
export function headGoal(
  at: { x: number; y: number; z: number },
  bodyYaw: number,
  target: { x: number; y: number; z: number },
  out: Head = { yaw: 0, pitch: 0 },
): Head {
  const dx = target.x - at.x;
  const dz = target.z - at.z;
  const flat = Math.hypot(dx, dz);
  out.yaw = clampTo(wrap(yawTo(dx, dz) - bodyYaw), HEAD_YAW_MAX);
  out.pitch =
    flat < 1e-6 ? 0 : clampTo(Math.atan2(target.y - (at.y + EYE_HEIGHT), flat), HEAD_PITCH_MAX);
  return out;
}

/** One frame of the head following its goal: eased, but never faster than `HEAD_RATE`. */
export function stepHead(head: Head, goal: Head, delta: number): Head {
  const k = 1 - Math.exp(-HEAD_EASE * delta);
  const cap = HEAD_RATE * delta;
  head.yaw = clampTo(head.yaw + clampTo((goal.yaw - head.yaw) * k, cap), HEAD_YAW_MAX);
  head.pitch = clampTo(head.pitch + clampTo((goal.pitch - head.pitch) * k, cap), HEAD_PITCH_MAX);
  return head;
}

export type FirstStep = 'drop' | 'cross' | 'charge';

/** How a start looks: a drop step for a ball behind him, a crossover to the side, a charge ahead. */
export function firstStepFor(turn: number): FirstStep {
  const a = Math.abs(wrap(turn));
  return a > 110 * DEG ? 'drop' : a > 50 * DEG ? 'cross' : 'charge';
}

/** How quickly the body swings round to his heading in each kind of first step. */
export const TURN_RATE: Record<FirstStep, number> = { drop: 5, cross: 8, charge: 14 };

/** The extra forward lean `t` seconds after setting off from standing: leans in, then eases off. */
export function leanIn(t: number): number {
  return LEAN_IN * (1 - clamp01(t / FIRST_STEP));
}

/** How far he banks (a roll, toward his left when turning left) for a body turning `yawRate` rad/s. */
export function bankFor(yawRate: number): number {
  return clampTo(yawRate * 0.05, BANK_MAX);
}

/** 0 until the last `GATHER` units of a run, then 1 over the last 1.2. */
export function gatherK(remaining: number): number {
  return clamp01((GATHER - remaining) / (GATHER - 1.2));
}

/**
 * A curved way to `to`: one point `offset` units off the straight line (to his left when `side` is
 * 1, else right), about 60% of the way. The end is the spot itself.
 */
export function arcVia(from: Vec, to: Vec, offset: number, side: -1 | 1 = 1): Vec[] {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6 || offset === 0) return [];
  return [
    {
      x: from.x + dx * 0.6 + (dz / d) * offset * side,
      y: 0,
      z: from.z + dz * 0.6 - (dx / d) * offset * side,
    },
  ];
}

/** The curve a fielder runs to meet the ball: outfielders round a ground ball, infielders circle. */
export function routeVia(
  kind: 'outfield' | 'infield',
  from: Vec,
  to: Vec,
  groundBall: boolean,
  /** The most the bend may be (units); a smaller one is a gentler curve. */
  most = 2,
  /** Outfielders bend away from where the throw will go (usually home, at the origin). */
  target: Vec = { x: 0, y: 0, z: 0 },
): Vec[] {
  const d = Math.hypot(to.x - from.x, to.z - from.z);
  if (d < 4) return [];
  if (kind === 'infield') return arcVia(from, to, Math.min(most / 2, d * 0.12), 1);
  if (!groundBall) return [];
  // Outfielder: round the ball on the side away from the target, so he comes through it moving
  // toward the throw. `arcVia` puts a positive side to his left of the way he runs.
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const leftOfRun = (dz * (target.x - to.x) - dx * (target.z - to.z)) / d;
  return arcVia(from, to, Math.min(most, d * 0.15), leftOfRun > 0 ? -1 : 1);
}

export interface RunOptions {
  face?: Vec;
  slowEnd?: number;
  /** Bends the way there through these points; he still arrives when a straight run would. */
  via?: Vec[];
  /** The last `GATHER` units are short, choppy steps (a fielder getting to the ball). */
  gather?: boolean;
}

export interface Mover {
  person: Person;
  anim: Animator;
  /** Poses the person when standing still. Swap it to change what they do while waiting. */
  idle: (pose: Pose, elapsed: number) => void;
  readonly moving: boolean;
  /**
   * Runs along `points` in turn at `speed` (units/s); `onArrive` runs at the last one. With
   * `face` the person keeps facing that spot while moving (a backpedal or a shuffle), and the leg
   * cycle runs backward when the motion is away from where they face.
   */
  runTo(points: Vec[], speed: number, onArrive?: () => void, opts?: RunOptions): void;
  /** A spot he watches while he stands or runs (the ball); null for none. Set by the play. */
  look: { x: number; y: number; z: number } | null;
  /** True while a pose of his own has the head, so the follow stays out of it. */
  headBusy?: () => boolean;
  /** How far the head is turned now (radians relative to the chest). */
  readonly head: Head;
  /** How fast he is going now (units/s). */
  readonly speed: number;
  /** Poses the person in place of the run cycle or the idle pose, when it returns true. */
  override?: (pose: Pose, elapsed: number) => boolean;
  /** Stops where they are. */
  halt(): void;
  /** Turns to face a spot when standing still. */
  face(point: Vec): void;
  setYaw(yaw: number): void;
  place(x: number, z: number): void;
  update(delta: number, elapsed: number): void;
}

/** Yaw (about y) that makes something facing +z look along (dx, dz). */
export function yawTo(dx: number, dz: number): number {
  return Math.atan2(dx, dz);
}

function turnToward(current: number, goal: number, rate: number, delta: number): number {
  const diff = MathUtils.euclideanModulo(goal - current + Math.PI, Math.PI * 2) - Math.PI;
  return current + diff * (1 - Math.exp(-rate * delta));
}

/**
 * How far a dive carries the root, in the direction `dir` (a unit vector on the ground), `t`
 * seconds in: up to 1.6 units over 0.35 s. Returns the offset from where the dive began.
 */
export function lunge(from: Vec, dir: { x: number; z: number }, distance: number, t: number): Vec {
  const k = Math.min(Math.max(t / 0.35, 0), 1);
  const eased = 1 - (1 - k) ** 2;
  const d = Math.min(distance, 1.6) * eased;
  return { x: from.x + dir.x * d, y: from.y, z: from.z + dir.z * d };
}

/** Gives a person somewhere to be: running between spots, facing the way they go. */
export function createMover(
  person: Person,
  opts: { ground?: (x: number, z: number) => number } = {},
): Mover {
  const anim = createAnimator(person);
  let path: Vec[] = [];
  let speed = 0;
  let onArrive: (() => void) | undefined;
  let moving = false;
  let phase = 0;
  let yaw = person.root.rotation.y;
  let faceYaw = yaw;
  let amount = 0;
  let facing: Vec | null = null;
  let slowEnd = 0;
  /** How fast he is going now: he speeds up evenly to his top speed (see `gait.ts`). */
  let current = 0;
  /** Seconds he has had nowhere to go; a run that starts after a moment starts from standing. */
  let idleFor = 0;
  let gather = false;
  const head: Head = { yaw: 0, pitch: 0 };
  const goal: Head = { yaw: 0, pitch: 0 };
  /** Seconds since he set off from standing, and which first step it is. */
  let sinceStart = 1;
  let first: FirstStep = 'charge';
  let bank = 0;
  const shownHead: Head = { yaw: person.head.rotation.y, pitch: -person.head.rotation.x };
  let lookAt: { x: number; y: number; z: number } | null = null;

  const mover: Mover = {
    person,
    anim,
    idle: () => {},
    get moving() {
      return moving;
    },
    get look() {
      return lookAt;
    },
    set look(value) {
      lookAt = value;
    },
    get head() {
      return head;
    },
    get speed() {
      return current;
    },
    runTo(points, runSpeed, arrive, options) {
      const last = points[points.length - 1];
      const pos = person.root.position;
      const standing = current < 0.01;
      path = [...points];
      speed = runSpeed;
      if (options?.via?.length && last) {
        // Bent through `via`, but there when the straight run would be: faster over the longer way.
        const length = (list: Vec[]) => {
          let total = 0;
          let at: { x: number; z: number } = pos;
          for (const p of list) {
            total += Math.hypot(p.x - at.x, p.z - at.z);
            at = p;
          }
          return total;
        };
        const straight = length(points);
        const bent = length([...options.via, ...points]);
        if (straight > 1e-6) {
          path = [...options.via, ...points];
          speed = standing
            ? speedToCover(bent, runTime(straight, runSpeed))
            : (runSpeed * bent) / straight;
        }
      }
      gather = options?.gather ?? false;
      if (standing && path.length && !options?.face) {
        const dx = path[0].x - pos.x;
        const dz = path[0].z - pos.z;
        if (Math.hypot(dx, dz) > 0.5) {
          first = firstStepFor(yawTo(dx, dz) - person.root.rotation.y);
          sinceStart = 0;
        }
      }
      onArrive = arrive;
      facing = options?.face ?? null;
      slowEnd = options?.slowEnd ?? 0;
    },
    halt() {
      path = [];
      onArrive = undefined;
      facing = null;
      slowEnd = 0;
    },
    face(point) {
      faceYaw = yawTo(point.x - person.root.position.x, point.z - person.root.position.z);
    },
    setYaw(value) {
      yaw = faceYaw = value;
      person.root.rotation.y = value;
    },
    place(x, z) {
      person.root.position.set(x, person.root.position.y, z);
    },
    update(delta, elapsed) {
      const pos = person.root.position;
      let heading: number | null = null;
      let backward = false;
      let arrived: (() => void) | undefined;
      let gatherNow = 0;
      const wasMoving = moving;
      if (path.length) {
        // A slide slows down over its last few units, to a little under half speed.
        let now = speed;
        if (slowEnd > 0) {
          let remaining = Math.hypot(path[0].x - pos.x, path[0].z - pos.z);
          for (let i = 1; i < path.length; i++) {
            remaining += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
          }
          if (remaining < slowEnd) now = speed * (0.45 + 0.55 * (remaining / slowEnd));
        }
        // From standing he speeds up for RAMP seconds; a run that carries on keeps its speed.
        idleFor = 0;
        const accel = speed / RAMP;
        const before = Math.min(current, now);
        const rise = Math.min(now - before, accel * delta);
        current = before + rise;
        const speedingUp = rise / accel;
        let left =
          before * speedingUp + 0.5 * accel * speedingUp ** 2 + current * (delta - speedingUp);
        while (path.length && left > 0) {
          const next = path[0];
          const dx = next.x - pos.x;
          const dz = next.z - pos.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 1e-4) heading = yawTo(dx, dz);
          if (dist <= left) {
            pos.x = next.x;
            pos.z = next.z;
            left -= dist;
            path.shift();
          } else {
            pos.x += (dx / dist) * left;
            pos.z += (dz / dist) * left;
            left = 0;
          }
        }
        moving = true;
        if (facing) {
          // Look at the spot, not where they are going; the legs run backward if they back away.
          const toFace = yawTo(facing.x - pos.x, facing.z - pos.z);
          if (heading !== null) {
            backward = Math.cos(heading - toFace) < -0.2;
            heading = toFace;
          }
        }
        if (gather && path.length) {
          let remaining = Math.hypot(path[0].x - pos.x, path[0].z - pos.z);
          for (let i = 1; i < path.length; i++) {
            remaining += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
          }
          gatherNow = gatherK(remaining);
        }
        phase +=
          (((backward ? -current : current) * delta * (1 + 0.8 * gatherNow)) / STRIDE) *
          Math.PI *
          2;
        amount = Math.min(1, current / 9);
        if (!path.length) {
          moving = false;
          facing = null;
          arrived = onArrive;
          onArrive = undefined;
        }
      } else {
        moving = false;
        idleFor += delta;
        if (idleFor > 0.12) current = 0;
      }
      if (moving !== wasMoving) anim.transition(0.18);
      if (heading !== null) faceYaw = heading;
      if (opts.ground) pos.y = opts.ground(pos.x, pos.z);
      sinceStart += delta;
      const turnRate =
        heading === null ? 6 : sinceStart < FIRST_STEP + 0.15 ? TURN_RATE[first] : 14;
      const before = yaw;
      yaw = turnToward(yaw, heading ?? faceYaw, turnRate, delta);
      person.root.rotation.y = yaw;
      // Banks into a turn (a lowpass of how fast he is turning), never more than 8 degrees.
      const turning = delta > 0 ? wrap(yaw - before) / delta : 0;
      bank += (bankFor(moving ? turning : 0) - bank) * (1 - Math.exp(-8 * delta));
      // His head follows what he is told to watch, unless a pose of his own has it.
      const busy = mover.headBusy?.() ?? false;
      if (lookAt && !busy) {
        headGoal(pos, yaw, lookAt, goal);
      } else {
        goal.yaw = goal.pitch = 0;
      }
      stepHead(head, goal, delta);
      anim.step(delta, (pose) => {
        if (mover.override?.(pose, elapsed)) return;
        if (moving) {
          runPose(pose, phase, amount);
          pose.roll = bank;
          if (sinceStart < FIRST_STEP) {
            pose.lean += leanIn(sinceStart);
            if (first === 'cross')
              pose.legL.out = pose.legR.out = 0.3 * (1 - sinceStart / FIRST_STEP);
          }
          if (gatherNow > 0) {
            for (const leg of [pose.legL, pose.legR]) {
              leg.raise *= 1 - 0.35 * gatherNow;
              leg.bend += 0.25 * gatherNow;
            }
            pose.lean += 0.12 * gatherNow;
            pose.lift -= 0.05 * gatherNow;
          }
        } else mover.idle(pose, elapsed);
        if (!busy) {
          if (lookAt) {
            pose.headYaw = head.yaw;
            pose.headPitch = head.pitch;
          } else {
            pose.headYaw += head.yaw;
            pose.headPitch += head.pitch;
          }
        }
      });
      // Whatever the poses asked for, the head shown never jumps and stays within its limits.
      const turned = person.head.rotation;
      shownHead.yaw = clampTo(
        shownHead.yaw + clampTo(turned.y - shownHead.yaw, HEAD_JUMP * delta),
        HEAD_YAW_MAX,
      );
      shownHead.pitch = clampTo(
        shownHead.pitch + clampTo(-turned.x - shownHead.pitch, HEAD_JUMP * delta),
        HEAD_PITCH_MAX,
      );
      turned.y = shownHead.yaw;
      turned.x = -shownHead.pitch;
      // Arriving may turn him (face a spot, set a pose), so it comes after this frame's heading.
      arrived?.();
    },
  };
  return mover;
}
