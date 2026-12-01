/**
 * Runs a planned play on the real people: the fielders act, the runners run the bases and the ball
 * goes where the script puts it. Both halves of the game use it.
 */
import { Vector3 } from 'three';
import type { Actor, Batter } from './characters';
import type { FielderAction, FielderPose, PlayEvent, PlayScript, RunnerScript } from './choreo';
import { POSITIONS as POSITIONS_ALL } from './defense';
import { arcPosition, groundBallPosition, type Vec } from './flight';
import { routeVia } from './mover';
import { clamp01, easeInOut } from './person';
import type { Position } from './rules';

export type BallKind = 'batted' | 'held' | 'throw' | 'roll';

export interface PlayHost {
  actor(position: Position): Actor;
  /** The figure for the runner who started on a base (0 is the batter at the plate). */
  runner(from: number): Batter | null;
  /** Puts the ball somewhere: a batted ball and a throw are drawn so they can be followed. */
  ball(p: Vec, kind: BallKind, delta: number): void;
  hideBall(): void;
  /** A runner has scored and finished celebrating; take the figure away. */
  scored(from: number): void;
  /** A runner (or the batter) is out and leaves the field. */
  retired(from: number): void;
  /** The catcher takes his mask off and throws it. */
  maskOff?(): void;
}

export interface PlayRunner {
  start(script: PlayScript, onEvent: (e: PlayEvent) => void, onEnd: () => void): void;
  /** Game time in seconds, so pausing freezes it. */
  update(delta: number): void;
  /** Everyone to where they finish, the ball away, events not yet fired firing now in order. */
  settle(): void;
  readonly active: boolean;
  readonly time: number;
  ballPosition(out: Vec): Vec;
}

const scratch = new Vector3();
const scratchR = new Vector3();
const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.z - b.z);

// ---------- Glove to hand, and what a fielder's pose turns into ----------

/** The ball moves from the glove to the throwing hand over this long, ending just before the throw. */
export const TRANSFER = 0.14;
export const TRANSFER_GAP = 0.04;

/** 0 while the ball is in the glove, 1 once it is in the throwing hand; `end` is when the throw begins. */
export function transferBlend(time: number, end: number): number {
  return easeInOut(clamp01((time - (end - TRANSFER_GAP - TRANSFER)) / TRANSFER));
}

/** What a fielder is doing as a pose is called for. */
export interface PoseContext {
  position: Position;
  /** How fast he is running (units/s). */
  speed: number;
  /** The ball is behind him (more than 110 degrees off the way he faces). */
  behind: boolean;
  /** How high the ball is now. */
  ballHeight: number;
  /** A throw is coming in from far away (the catcher blocks it). */
  longThrow: boolean;
}

/**
 * The script says 'scoop', 'settle' or 'receive'; the people turn that into the pose that fits the
 * ball: a scoop on the run (charge) or off a bounce (short hop), a catch over the shoulder, a
 * basket catch at the shoulders, a sliding catch low and on the run, the catcher blocking a long throw.
 */
export function refinePose(pose: FielderPose, ctx: PoseContext): FielderPose {
  if (pose === 'scoop') {
    if (ctx.speed > 3.5) return 'charge';
    return ctx.ballHeight > 0.25 ? 'short-hop' : 'scoop';
  }
  if (pose === 'settle') {
    if (ctx.behind && ctx.speed > 2.5) return 'over-shoulder';
    if (ctx.ballHeight < 1.6) return ctx.speed > 4 ? 'slide-catch' : 'basket';
    if (ctx.ballHeight < 3) return 'basket';
    return 'settle';
  }
  if (pose === 'receive' && ctx.position === 'C' && ctx.longThrow) return 'block';
  return pose;
}

/** A safe slide is over (he is up) this long after he stopped. */
const SLIDE_STAND = 0.75;
/** How fast the fielders jog back to their spots after a play. */
const JOG = 5;
const GROUND_KIND = /ground|chopper|double-play|force|tag-home/;

export function createPlayRunner(host: PlayHost): PlayRunner {
  let script: PlayScript | null = null;
  let onEvent: (e: PlayEvent) => void = () => {};
  let onEnd: () => void = () => {};
  let time = 0;
  let nextEvent = 0;
  let nextAction: Record<string, number> = {};
  let nextRunner = 0;
  /** After the play the ball goes back to the pitcher while everyone jogs to his spot. */
  let tail: {
    from: Position;
    start: number;
    release: number;
    land: number;
    end: number;
    thrown: boolean;
  } | null = null;
  let tailDone = false;
  let timers: { at: number; fn: () => void }[] = [];
  /** Runners waiting on a bag (or halfway) until it is time to go. */
  let waiting: { until: number; go: () => void }[] = [];
  const ballAt: Vec = { x: 0, y: 0, z: 0 };
  let started: { script: RunnerScript; batter: Batter; sliding: boolean }[] = [];
  let actions: Record<string, FielderAction[]> = {};

  const later = (at: number, fn: () => void) => timers.push({ at, fn });

  const startRunner = (r: RunnerScript) => {
    const figure = host.runner(r.from);
    if (!figure) return;
    const entry = { script: r, batter: figure, sliding: false };
    started.push(entry);
    const finished = () => {
      if (r.finish === 'score') {
        later(time + (r.slides ? 0.45 : 0), () => figure.cheer());
        later(time + (r.slides ? 0.45 : 0) + 0.7, () => host.scored(r.from));
      } else if (r.finish === 'out') {
        // He peels off the line, slowing, and stands dejected.
        const last = r.route[r.route.length - 1];
        const prev = r.route[r.route.length - 2] ?? { ...figure.person.root.position, y: 0 };
        const d = last ? dist(prev, last) : 0;
        if (last && d > 1e-3) {
          const to = {
            x: last.x + ((last.x - prev.x) / d) * 1.2,
            y: 0,
            z: last.z + ((last.z - prev.z) / d) * 1.2,
          };
          figure.mover.runTo([to], 3, () => figure.slump());
        } else figure.slump();
        later(Math.max(time + 0.5, r.retireAt ?? 0), () => host.retired(r.from));
      } else if (r.finish === 'slide') {
        later(time + SLIDE_STAND, () => figure.runnerStance());
      } else {
        figure.runnerStance();
        figure.mover.face({ x: 0, y: 0, z: -8 });
      }
    };
    const go = () => {
      figure.runnerStance();
      // A slide slows into the bag; so does a runner who is out (he knows it).
      const slow = r.slides ? { slowEnd: 2.5 } : r.finish === 'out' ? { slowEnd: 2 } : undefined;
      figure.mover.runTo(r.route, r.speed, finished, slow);
    };
    figure.runnerStance();
    if (r.holdAt) {
      const hold = r.holdAt;
      figure.mover.runTo([hold.p], r.speed, () => {
        figure.lead();
        waiting.push({ until: hold.until, go });
      });
    } else {
      go();
    }
  };

  const placeBall = (delta: number) => {
    if (!script) return;
    if (tailBall(delta)) return;
    const leg = script.legs.find((l) => time >= l.start && time <= l.end) ?? script.legs.at(-1);
    if (!leg) return;
    switch (leg.kind) {
      case 'batted': {
        const t = Math.min(time - leg.start, leg.ball.end);
        leg.ball.position(t, ballAt);
        if (leg.ball.overWall && t > leg.ball.airTime) {
          host.hideBall();
          return;
        }
        host.ball(ballAt, 'batted', delta);
        return;
      }
      case 'held': {
        const person = host.actor(leg.by).mover.person;
        const hand = person.handWorld(leg.hand, scratch);
        ballAt.x = hand.x;
        ballAt.y = hand.y + 0.05;
        ballAt.z = hand.z;
        // Taken out of the glove into the throwing hand just before he throws.
        const next = script.legs[script.legs.indexOf(leg) + 1];
        if (leg.hand === 'L' && next?.kind === 'throw' && next.by === leg.by) {
          const k = transferBlend(time, leg.end);
          if (k > 0) {
            const other = person.handWorld('R', scratchR);
            ballAt.x += (other.x - ballAt.x) * k;
            ballAt.y += (other.y + 0.05 - ballAt.y) * k;
            ballAt.z += (other.z - ballAt.z) * k;
          }
        }
        host.ball(ballAt, 'held', delta);
        return;
      }
      case 'throw': {
        const s = (time - leg.start) / Math.max(leg.end - leg.start, 1e-6);
        arcPosition(leg.from, leg.to, s, leg.lift, ballAt);
        host.ball(ballAt, 'throw', delta);
        return;
      }
      case 'roll': {
        const s = (time - leg.start) / Math.max(leg.end - leg.start, 1e-6);
        groundBallPosition(leg.from, leg.to, s, ballAt);
        host.ball(ballAt, 'roll', delta);
        return;
      }
    }
  };

  /** The curve a fielder runs to the ball: his first run only, outfielders round a ground ball. */
  const viaFor = (current: PlayScript, p: Position, a: FielderAction, index: number) => {
    if (a.do !== 'run' || p !== current.fielder || p === 'C') return undefined;
    if (current.fielders[p].findIndex((x) => x.do === 'run') !== index) return undefined;
    const first = current.legs[0];
    const ground = first?.kind === 'batted' && GROUND_KIND.test(first.ball.kind);
    const pos = host.actor(p).mover.person.root.position;
    const outfield = p === 'LF' || p === 'CF' || p === 'RF';
    return routeVia(outfield ? 'outfield' : 'infield', { x: pos.x, y: 0, z: pos.z }, a.to, ground);
  };

  const poseContext = (
    current: PlayScript,
    p: Position,
    a: Extract<FielderAction, { do: 'pose' }>,
  ): PoseContext => {
    const mover = host.actor(p).mover;
    const pos = mover.person.root.position;
    const toBall = Math.atan2(ballAt.x - pos.x, ballAt.z - pos.z);
    const off = Math.abs(
      ((toBall - mover.person.root.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI,
    );
    const longThrow = current.legs.some(
      (l) =>
        l.kind === 'throw' &&
        l.to_ === p &&
        Math.abs(l.end - a.at) < 0.6 &&
        dist(l.from, l.to) > 25,
    );
    return {
      position: p,
      speed: mover.speed,
      behind: off > (110 * Math.PI) / 180,
      ballHeight: ballAt.y,
      longThrow,
    };
  };

  /** Every fielder (and a runner standing still) keeps his eye on the ball, or where it is going. */
  const watchBall = () => {
    if (!script) return;
    const holder = script.legs.find((l) => time >= l.start && time <= l.end);
    const target = (p: Position): Vec | null => {
      if (tail && time >= tail.start) {
        return p === tail.from && !tail.thrown
          ? host.actor('P').mover.person.root.position
          : ballAt;
      }
      if (holder?.kind === 'held' && holder.by === p) {
        const next = script?.legs[script.legs.indexOf(holder) + 1];
        return next?.kind === 'throw' ? { ...next.to, y: 1.4 } : null;
      }
      return ballAt;
    };
    for (const p of POSITIONS_ALL) {
      const actor = host.actor(p);
      actor.mover.look = target(p);
      // The first baseman's glove reaches for the height of the ball coming.
      actor.actions.aim = ballAt.y;
    }
    for (const s of started) {
      s.batter.mover.look = s.batter.mover.moving ? null : ballAt;
    }
  };

  /** The play is over: the holder throws the ball back to the pitcher and everyone jogs to his spot. */
  const startTail = (current: PlayScript) => {
    tailDone = true;
    const last = current.legs[current.legs.length - 1];
    if (!last || last.kind !== 'held' || last.by === 'P') return;
    const holder = host.actor(last.by);
    const pitcher = host.actor('P');
    const from = holder.mover.person.root.position;
    const to = pitcher.mover.person.root.position;
    const d = Math.hypot(to.x - from.x, to.z - from.z);
    const pose: FielderPose = d < 8 ? 'flip' : d < 14 ? 'lob' : 'throw';
    const outfield = last.by === 'LF' || last.by === 'CF' || last.by === 'RF';
    const delay = pose === 'throw' ? (outfield ? 0.38 : last.by === 'C' ? 0.3 : 0.22) : 0.12;
    const flight = Math.min(Math.max(d / 22, 0.35), 0.8);
    const start = time;
    holder.act(pose, { toward: { x: to.x, y: 0, z: to.z } });
    tail = {
      from: last.by,
      start,
      release: start + 0.1 + delay,
      land: start + 0.1 + delay + flight,
      end: start + 0.1 + delay + flight + 0.15,
      thrown: false,
    };
    for (const p of POSITIONS_ALL) {
      if (p !== last.by && p !== 'P') host.actor(p).goHome(JOG);
    }
  };

  /** The ball on its way back, and the holder jogging home once it has gone. */
  const tailBall = (delta: number): boolean => {
    if (!tail || !script || time < tail.start) return false;
    const holder = host.actor(tail.from);
    const pitcher = host.actor('P');
    if (time < tail.release) {
      const hand = holder.mover.person.handWorld('R', scratch);
      ballAt.x = hand.x;
      ballAt.y = hand.y + 0.05;
      ballAt.z = hand.z;
      host.ball(ballAt, 'held', delta);
      return true;
    }
    if (!tail.thrown) {
      tail.thrown = true;
      holder.goHome(JOG);
    }
    const catchAt = pitcher.mover.person.handWorld('L', scratchR);
    if (time < tail.land) {
      const s = (time - tail.release) / Math.max(tail.land - tail.release, 1e-6);
      const hand = holder.mover.person.handWorld('R', scratch);
      arcPosition(
        { x: hand.x, y: hand.y, z: hand.z },
        { x: catchAt.x, y: catchAt.y, z: catchAt.z },
        s,
        0.8,
        ballAt,
      );
      host.ball(ballAt, 'throw', delta);
      return true;
    }
    ballAt.x = catchAt.x;
    ballAt.y = catchAt.y + 0.05;
    ballAt.z = catchAt.z;
    host.ball(ballAt, 'held', delta);
    return true;
  };

  const runner: PlayRunner = {
    get active() {
      return script !== null;
    },
    get time() {
      return time;
    },
    ballPosition(out) {
      out.x = ballAt.x;
      out.y = ballAt.y;
      out.z = ballAt.z;
      return out;
    },
    start(next, handleEvent, handleEnd) {
      script = next;
      tail = null;
      tailDone = false;
      onEvent = handleEvent;
      onEnd = handleEnd;
      time = 0;
      nextEvent = 0;
      nextRunner = 0;
      timers = [];
      waiting = [];
      started = [];
      nextAction = {};
      actions = {};
      for (const p of POSITIONS_ALL) {
        actions[p] = [...next.fielders[p]].sort((a, b) => a.at - b.at);
        nextAction[p] = 0;
      }
      runner.update(0);
    },
    update(delta) {
      if (!script) return;
      time += delta;
      const current = script;
      // Fielders act on cue.
      for (const p of POSITIONS_ALL) {
        const list = actions[p];
        while (nextAction[p] < list.length && list[nextAction[p]].at <= time) {
          const index = nextAction[p]++;
          const a = list[index];
          const actor = host.actor(p);
          if (a.do === 'run') {
            actor.run(a.to, a.speed, a.face, undefined, a.via ?? viaFor(current, p, a, index));
          } else if (a.do === 'pose') {
            const pose = refinePose(a.pose, poseContext(current, p, a));
            actor.act(pose, { toward: a.toward, side: a.side });
            if (a.pose === 'mask-off') host.maskOff?.();
          } else actor.faceTo(a.point);
        }
      }
      // Runners leave on cue.
      const order = [...current.runners].sort((a, b) => a.leaveAt - b.leaveAt);
      while (nextRunner < order.length && order[nextRunner].leaveAt <= time) {
        startRunner(order[nextRunner++]);
      }
      for (const w of [...waiting]) {
        if (time >= w.until) {
          waiting = waiting.filter((x) => x !== w);
          w.go();
        }
      }
      // Sliders go down a couple of units before the bag.
      for (const s of started) {
        if (s.sliding || !s.script.slides) continue;
        const end = s.script.route[s.script.route.length - 1];
        const pos = s.batter.person.root.position;
        if (dist({ x: pos.x, y: 0, z: pos.z }, end) <= 2.4 && s.batter.mover.moving) {
          s.sliding = true;
          s.batter.slide();
        }
      }
      // Timers and events.
      for (const t of timers.filter((x) => x.at <= time)) t.fn();
      timers = timers.filter((x) => x.at > time);
      while (nextEvent < current.events.length && current.events[nextEvent].at <= time) {
        onEvent(current.events[nextEvent++]);
      }
      if (time >= current.duration && !tailDone) startTail(current);
      placeBall(delta);
      watchBall();
      if (time >= current.duration && script === current && (!tail || time >= tail.end)) {
        onEnd();
        // The caller settles the play when it ends; make sure nobody is left behind.
        if (script === current) runner.settle();
      }
    },
    settle() {
      if (!script) return;
      const current = script;
      script = null;
      // Events that have not happened yet happen now, in order.
      while (nextEvent < current.events.length) onEvent(current.events[nextEvent++]);
      // Runners to where they finish, the scorers gone.
      for (const r of current.runners) {
        const figure = host.runner(r.from);
        if (!figure) continue;
        figure.mover.halt();
        const end = r.route[r.route.length - 1];
        if (end) figure.mover.place(end.x, end.z);
        if (r.finish === 'score') host.scored(r.from);
        else if (r.finish === 'out') host.retired(r.from);
        else figure.runnerStance();
      }
      // Fielders to the end of their last run, ready (unless they are already jogging back).
      const jogging = tail !== null && time >= tail.start;
      for (const p of POSITIONS_ALL) {
        const actor = host.actor(p);
        actor.mover.look = null;
        if (jogging) continue;
        const runs = current.fielders[p].filter((a) => a.do === 'run');
        const last = runs.at(-1);
        actor.mover.halt();
        if (last && last.do === 'run') {
          actor.mover.place(last.to.x, last.to.z);
        }
        actor.actions.stop();
      }
      for (const r of current.runners) {
        const figure = host.runner(r.from);
        if (figure) figure.mover.look = null;
      }
      tail = null;
      host.hideBall();
      timers = [];
      waiting = [];
      started = [];
    },
  };
  return runner;
}
