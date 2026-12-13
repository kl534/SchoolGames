/**
 * Dev-only hooks for checking every state by eye. They compile away in production builds.
 *
 * - `?fort=<0-149>`: the round starts on that fort (later forts follow `nextFort`; no world picker).
 * - `?reached=<0-149>`: the world picker opens as if the player had reached that fort.
 * - `?fling=1`: the first turn skips its question and opens straight on the fling (nothing recorded).
 * - `?aim=<deg>,<power>`: in the fling phase, hold the catapult wound to that aim with its arc shown.
 * - `?shot=<deg>,<power>`: every fling fires by itself with that aim 0.5 s after it opens.
 * - `?cleared=1`: the first fort starts with every goblin out, so the first right answer's shot ends
 *   in the clear sequence.
 * - `?king=1`: start on the current world's world fort with only the Goblin King left (for the
 *   world-cleared call and the results). Replaces `?castle=1`.
 * - `?finale=1`: start on the last fort (the last fort) with only the Goblin King left, for the grand finish
 *   (the world-cleared call, the firework show and the "all forts" results).
 * - `?world=<1-11>`: show that world's scenery on whatever fort (for checking the themes).
 * - `?blast=1`: the first fling's rock is aimed by itself at the first TNT crate of the fort.
 * - `?balloon=1`: the first fling's rock is aimed by itself at the fort's first balloon.
 * - `?jelly=1`: the first fling's rock is aimed by itself at the fort's first jelly block.
 * - `?glass=1`: the first fling's rock is aimed by itself at the fort's first glass block.
 * - `?pad=1`: the first fling's rock is aimed by itself at the fort's first bounce pad.
 * - `?shield=1`: the first fling's rock is aimed by itself at the fort's first shield goblin.
 * - `?mover=1`: the first fling's rock is aimed by itself at the goblin on the fort's first mover.
 * - `?zone=1`: the first fling's rock is aimed by itself straight through the fort's first low gravity zone.
 * - `?portal=1`: the first fling's rock is aimed by itself into the first portal's ring a.
 * - `?belt=1`: the first fling's rock is aimed by itself at the stop block of the fort's first belt.
 * - `?boulder=1`: the first fling's rock is aimed by itself at the fort's first rolling boulder.
 * - `?pendulum=1`: the first fling's rock is aimed by itself at the middle of the fort's first pendulum's rope.
 * - `?mega=1`: every rock is the Mega Boulder.
 * - `?rope=1`: the first fling's rock is aimed by itself at the middle of the fort's first rope.
 * - `?jeer=1`: after the intro, the first turn plays the jeer and reveal as if timed out.
 */
import {
  BALLOON_UP,
  BOULDER_R,
  FORT_X,
  FORTS,
  goblinY,
  PAD_H,
  ropeEnd,
  SHIELD_W,
  GOBLIN_W,
  type Fort,
} from './forts';
import { createPhysics, FIXED_STEP, SETTLE_MAX } from './physics';
import { takePendulumApi } from './plugins/pendulums';
import { beltStop } from './belts';
import { startingRiders } from './movers';
import { inZone } from './zones';
import { GRAVITY, LAUNCH_POINT, MAX_SPEED, MIN_SPEED, type Aim } from './rules';
import { FORTS_PER_WORLD, WORLDS, worldOf } from './worlds';

const params = () => new URLSearchParams(location.search);

function aimOf(text: string | null): Aim | null {
  if (!text) return null;
  const [angle, power] = text.split(',').map(Number);
  if (!Number.isFinite(angle) || !Number.isFinite(power)) return null;
  return { angle, power: Math.min(1, Math.max(0, power)) };
}

/** The fort the round starts on, if the address names one. */
export function devFort(): number | null {
  if (!import.meta.env.DEV) return null;
  const n = Number(params().get('fort'));
  return params().has('fort') && Number.isInteger(n) && n >= 0 && n < FORTS.length ? n : null;
}

/** The furthest fort the world picker counts as reached, if the address names one. */
export function devReached(): number | null {
  if (!import.meta.env.DEV) return null;
  const n = Number(params().get('reached'));
  return params().has('reached') && Number.isInteger(n) && n >= 0 && n < FORTS.length ? n : null;
}

export function devFling(): boolean {
  return import.meta.env.DEV && params().get('fling') === '1';
}

export function devAim(): Aim | null {
  return import.meta.env.DEV ? aimOf(params().get('aim')) : null;
}

export function devShot(): Aim | null {
  return import.meta.env.DEV ? aimOf(params().get('shot')) : null;
}

export function devCleared(): boolean {
  return import.meta.env.DEV && params().get('cleared') === '1';
}

/** `?sturdy=<number>`: build every fort with this sturdiness instead of its world's. */
export function devSturdy(): number | null {
  if (!import.meta.env.DEV) return null;
  const n = Number(params().get('sturdy'));
  return params().has('sturdy') && Number.isFinite(n) && n > 0 ? n : null;
}

export function devMega(): boolean {
  return import.meta.env.DEV && params().get('mega') === '1';
}

export function devJeer(): boolean {
  return import.meta.env.DEV && params().get('jeer') === '1';
}

export function devKing(): boolean {
  return import.meta.env.DEV && params().get('king') === '1';
}

export function devFinale(): boolean {
  return import.meta.env.DEV && params().get('finale') === '1';
}

/** The fort a `?king=1` run starts on: the current world's world fort, else the first with a King. */
export function kingFort(from: number): number {
  const world = worldFortOf(worldOf(from));
  const hasKing = (i: number) => FORTS[i]?.goblins.some((g) => g.kind === 'king');
  return hasKing(world)
    ? world
    : Math.max(
        0,
        FORTS.findIndex((_, i) => hasKing(i)),
      );
}

const worldFortOf = (world: number) => world * FORTS_PER_WORLD + FORTS_PER_WORLD - 1;

/** The world (0-6) whose scenery to show whatever the fort, if the address names one. */
export function devWorld(): number | null {
  if (!import.meta.env.DEV) return null;
  const n = Number(params().get('world'));
  return params().has('world') && Number.isInteger(n) && n >= 1 && n <= WORLDS.length
    ? n - 1
    : null;
}

export function devBlast(): boolean {
  return import.meta.env.DEV && params().get('blast') === '1';
}

/** The aim whose flight passes through (x, y) at this launch angle, or null if out of reach. */
function aimThrough(x: number, y: number, angle: number): Aim | null {
  const a = (angle * Math.PI) / 180;
  const dx = x - LAUNCH_POINT.x;
  const drop = LAUNCH_POINT.y + Math.tan(a) * dx - y;
  if (drop <= 0) return null;
  const speed = Math.sqrt((GRAVITY * dx * dx) / (2 * Math.cos(a) ** 2 * drop));
  const power = (speed - MIN_SPEED) / (MAX_SPEED - MIN_SPEED);
  return power >= 0 && power <= 1 ? { angle, power } : null;
}

/**
 * An aim that sets off the fort's first TNT crate: the flight is solved to end on the crate's near
 * face at a few launch angles, and each is tried in the physics until one blasts that crate.
 */
export function blastAim(fort: Fort, sturdiness = 1): Aim | null {
  const index = fort.blocks.findIndex((b) => b.kind === 'tnt');
  if (index < 0) return null;
  const crate = fort.blocks[index];
  for (const angle of [30, 20, 40, 25, 35, 45, 50, 55, 60, 65]) {
    const aim = aimThrough(FORT_X + crate.x - crate.w / 2 - 0.4, crate.y + 0.1, angle);
    if (!aim) continue;
    const physics = createPhysics();
    physics.build(fort, { sturdiness });
    physics.launch(aim);
    for (let i = 0; i < SETTLE_MAX / FIXED_STEP; i++) {
      physics.step(FIXED_STEP);
      for (const e of physics.takeEvents()) if (e.type === 'blast' && e.index === index) return aim;
      if (physics.block(index) === null) break;
    }
  }
  return null;
}

export function devBalloon(): boolean {
  return import.meta.env.DEV && params().get('balloon') === '1';
}

/**
 * An aim that pops the fort's first balloon: the flight is solved to pass through the balloon's
 * centre at a few launch angles, and each is tried in the physics until it pops that balloon.
 */
export function balloonAim(fort: Fort, sturdiness = 1): Aim | null {
  const index = fort.goblins.findIndex((g) => g.kind === 'balloon');
  if (index < 0) return null;
  const goblin = fort.goblins[index];
  const x = FORT_X + goblin.x;
  const y = goblinY(fort, goblin) + BALLOON_UP;
  for (const angle of [30, 20, 40, 25, 35, 45, 50, 55, 60, 65, 15, 70]) {
    const aim = aimThrough(x, y, angle);
    if (!aim) continue;
    const physics = createPhysics();
    physics.build(fort, { sturdiness });
    physics.launch(aim);
    for (let i = 0; i < SETTLE_MAX / FIXED_STEP; i++) {
      physics.step(FIXED_STEP);
      for (const e of physics.takeEvents()) {
        if (e.type === 'balloonPop' && e.index === index) return aim;
      }
    }
  }
  return null;
}

export function devJelly(): boolean {
  return import.meta.env.DEV && params().get('jelly') === '1';
}

/**
 * An aim that hits the fort's first jelly block: the flight is solved to end on the block's near
 * face at a few launch angles, and each is tried in the physics until it wobbles that block.
 */
export function jellyAim(fort: Fort, sturdiness = 1): Aim | null {
  const index = fort.blocks.findIndex((b) => b.kind === 'jelly');
  if (index < 0) return null;
  const jelly = fort.blocks[index];
  for (const angle of [30, 20, 40, 25, 35, 45, 50, 55, 60, 65, 15, 70]) {
    const aim = aimThrough(FORT_X + jelly.x - jelly.w / 2 - 0.4, jelly.y, angle);
    if (!aim) continue;
    const physics = createPhysics();
    physics.build(fort, { sturdiness });
    physics.launch(aim);
    for (let i = 0; i < SETTLE_MAX / FIXED_STEP; i++) {
      physics.step(FIXED_STEP);
      for (const e of physics.takeEvents()) {
        if (e.type === 'jellyBoing' && e.index === index) return aim;
      }
    }
  }
  return null;
}

export function devGlass(): boolean {
  return import.meta.env.DEV && params().get('glass') === '1';
}

/**
 * An aim that smashes the fort's first glass block: the flight is solved to end on the block's near
 * face at a few launch angles, and each is tried in the physics until that block breaks.
 */
export function glassAim(fort: Fort, sturdiness = 1): Aim | null {
  const index = fort.blocks.findIndex((b) => b.kind === 'glass');
  if (index < 0) return null;
  const glass = fort.blocks[index];
  for (const angle of [30, 20, 40, 25, 35, 45, 50, 55, 60, 65, 15, 70]) {
    const aim = aimThrough(FORT_X + glass.x - glass.w / 2 - 0.4, glass.y, angle);
    if (!aim) continue;
    const physics = createPhysics();
    physics.build(fort, { sturdiness });
    physics.launch(aim);
    for (let i = 0; i < SETTLE_MAX / FIXED_STEP; i++) {
      physics.step(FIXED_STEP);
      for (const e of physics.takeEvents()) {
        if (e.type === 'glassBreak' && e.index === index) return aim;
      }
    }
  }
  return null;
}

export function devPad(): boolean {
  return import.meta.env.DEV && params().get('pad') === '1';
}

/**
 * An aim that lands the rock on the fort's first bounce pad: the flight is solved to come down on
 * the pad's top at a few launch angles, and each is tried in the physics until the pad boings.
 */
export function padAim(fort: Fort, sturdiness = 1): Aim | null {
  const pad = fort.pads?.[0];
  if (!pad) return null;
  for (const angle of [60, 65, 55, 50, 70, 45, 40, 35, 30, 25, 20, 15]) {
    const aim = aimThrough(FORT_X + pad.x, PAD_H + 0.4, angle);
    if (!aim) continue;
    const physics = createPhysics();
    physics.build(fort, { sturdiness });
    physics.launch(aim);
    for (let i = 0; i < SETTLE_MAX / FIXED_STEP; i++) {
      physics.step(FIXED_STEP);
      for (const e of physics.takeEvents()) if (e.type === 'padBoing' && e.index === 0) return aim;
    }
  }
  return null;
}

export function devZone(): boolean {
  return import.meta.env.DEV && params().get('zone') === '1';
}

/**
 * An aim that flies the rock straight through the fort's first zone: the flight is solved to pass
 * the zone's centre at a few launch angles (as it would without a zone), and each is tried in the
 * physics until the rock really gets inside.
 */
export function zoneAim(fort: Fort, sturdiness = 1): Aim | null {
  const zone = fort.zones?.[0];
  if (!zone) return null;
  for (const angle of [40, 45, 35, 50, 30, 55, 25, 60, 20, 65, 70]) {
    const aim = aimThrough(FORT_X + zone.x, zone.y, angle);
    if (!aim) continue;
    const physics = createPhysics();
    physics.build(fort, { sturdiness });
    physics.launch(aim);
    for (let i = 0; i < SETTLE_MAX / FIXED_STEP; i++) {
      physics.step(FIXED_STEP);
      const rock = physics.rock();
      if (rock && inZone(zone, rock.x, rock.y)) return aim;
    }
  }
  return null;
}

export function devPortal(): boolean {
  return import.meta.env.DEV && params().get('portal') === '1';
}

/**
 * An aim that flies the rock into the first portal's ring a: the flight is solved to pass the
 * ring's centre at a few launch angles, and each is tried in the physics until the rock goes through.
 */
export function portalAim(fort: Fort, sturdiness = 1): Aim | null {
  const pair = fort.portals?.[0];
  if (!pair) return null;
  for (const angle of [40, 45, 35, 50, 30, 55, 25, 60, 20, 65, 70]) {
    const aim = aimThrough(FORT_X + pair.a.x, pair.a.y, angle);
    if (!aim) continue;
    const physics = createPhysics();
    physics.build(fort, { sturdiness });
    physics.launch(aim);
    for (let i = 0; i < SETTLE_MAX / FIXED_STEP; i++) {
      physics.step(FIXED_STEP);
      for (const e of physics.takeEvents()) if (e.type === 'portal' && e.pair === 0) return aim;
    }
  }
  return null;
}

export function devBelt(): boolean {
  return import.meta.env.DEV && params().get('belt') === '1';
}

/**
 * An aim that flies the rock into the stop block of the fort's first belt: the flight is solved to
 * pass the stop's centre at a few launch angles, and each is tried in the physics until the stop
 * is knocked off its place (the belt then carries what rides it away).
 */
export function beltAim(fort: Fort, sturdiness = 1): Aim | null {
  const belt = fort.belts?.[0];
  if (!belt) return null;
  const stop = beltStop(fort, belt);
  if (stop < 0) return null;
  const block = fort.blocks[stop];
  for (const angle of [30, 35, 40, 25, 45, 20, 50, 55, 60, 65, 15, 70]) {
    const aim = aimThrough(FORT_X + block.x, block.y, angle);
    if (!aim) continue;
    const physics = createPhysics();
    physics.build(fort, { sturdiness });
    physics.launch(aim);
    for (let i = 0; i < SETTLE_MAX / FIXED_STEP; i++) {
      physics.step(FIXED_STEP);
      const pose = physics.block(stop);
      if (!pose || Math.abs(pose.x - (FORT_X + block.x)) > 0.5) return aim;
    }
  }
  return null;
}

export function devRope(): boolean {
  return import.meta.env.DEV && params().get('rope') === '1';
}

/**
 * An aim that snaps the fort's first rope: the flight is solved to pass through the rope's middle
 * at a few launch angles, and each is tried in the physics until it snaps that rope.
 */
export function ropeAim(fort: Fort, sturdiness = 1): Aim | null {
  const rope = fort.ropes?.[0];
  if (!rope) return null;
  const end = ropeEnd(fort.blocks[rope.block], rope.end);
  const hook = fort.hooks![rope.hook];
  const x = FORT_X + (end.x + hook.x) / 2;
  const y = (end.y + hook.y) / 2;
  for (const angle of [30, 20, 40, 25, 35, 45, 50, 55, 60, 65, 15, 70]) {
    const aim = aimThrough(x, y, angle);
    if (!aim) continue;
    const physics = createPhysics();
    physics.build(fort, { sturdiness });
    physics.launch(aim);
    for (let i = 0; i < SETTLE_MAX / FIXED_STEP; i++) {
      physics.step(FIXED_STEP);
      for (const e of physics.takeEvents()) if (e.type === 'ropeSnap' && e.index === 0) return aim;
    }
  }
  return null;
}

export function devPendulum(): boolean {
  return import.meta.env.DEV && params().get('pendulum') === '1';
}

/**
 * An aim that cuts the fort's first pendulum's rope: the flight is solved to pass just under the
 * hook (where the rope hardly sways) at a few launch angles, and each is tried in the physics until
 * the rope really snaps. Nothing happens on a fort with no pendulum.
 */
export function pendulumAim(fort: Fort, sturdiness = 1): Aim | null {
  const spec = fort.pendulums?.[0];
  if (!spec) return null;
  const x = FORT_X + spec.pivot.x;
  for (const dy of [0.5, 0.8, 0.3]) {
    for (const angle of [30, 20, 40, 25, 35, 45, 50, 55, 60, 65, 15, 70]) {
      const aim = aimThrough(x, spec.pivot.y - dy, angle);
      if (!aim) continue;
      const physics = createPhysics();
      const api = takePendulumApi();
      physics.build(fort, { sturdiness });
      physics.launch(aim);
      for (let i = 0; i < SETTLE_MAX / FIXED_STEP; i++) {
        physics.step(FIXED_STEP);
        if (api.snapped(0)) return aim;
      }
    }
  }
  return null;
}

export function devShield(): boolean {
  return import.meta.env.DEV && params().get('shield') === '1';
}

/**
 * An aim that hits the fort's first shield goblin on its shield: the flight is solved to end on the
 * shield's face at a few launch angles, and each is tried in the physics until it is blocked.
 */
export function shieldAim(fort: Fort, sturdiness = 1): Aim | null {
  const index = fort.goblins.findIndex((g) => g.kind === 'shield');
  if (index < 0) return null;
  const goblin = fort.goblins[index];
  const x = FORT_X + goblin.x - GOBLIN_W / 2 - SHIELD_W - 0.1;
  const y = goblinY(fort, goblin);
  for (const angle of [30, 20, 40, 25, 35, 45, 50, 55, 60, 65, 15, 70]) {
    const aim = aimThrough(x, y, angle);
    if (!aim) continue;
    const physics = createPhysics();
    physics.build(fort, { sturdiness });
    physics.launch(aim);
    for (let i = 0; i < SETTLE_MAX / FIXED_STEP; i++) {
      physics.step(FIXED_STEP);
      for (const e of physics.takeEvents()) {
        if (e.type === 'shieldBlock' && e.index === index) return aim;
      }
    }
  }
  return null;
}

export function devMover(): boolean {
  return import.meta.env.DEV && params().get('mover') === '1';
}

/**
 * An aim that hits the goblin riding the fort's first mover (the first goblin standing on it or on
 * what stands on it): the flight is solved to reach the goblin where it starts, at a few launch
 * angles, and each is tried in the physics until that goblin is hit or knocked.
 */
export function moverAim(fort: Fort, sturdiness = 1): Aim | null {
  const spec = fort.movers?.[0];
  if (!spec) return null;
  const rider = startingRiders(fort).find((r) => r.kind === 'goblin' && r.mover === 0);
  if (!rider) return null;
  const goblin = fort.goblins[rider.index];
  const x = FORT_X + goblin.x - GOBLIN_W / 2 - 0.5;
  const y = goblinY(fort, goblin);
  for (const angle of [30, 20, 40, 25, 35, 45, 50, 55, 60, 65, 15, 70]) {
    const aim = aimThrough(x, y, angle);
    if (!aim) continue;
    const physics = createPhysics();
    physics.build(fort, { sturdiness });
    physics.launch(aim);
    for (let i = 0; i < SETTLE_MAX / FIXED_STEP; i++) {
      physics.step(FIXED_STEP);
      if (physics.goblinsOut()[rider.index]) return aim;
    }
  }
  return null;
}

export function devBoulder(): boolean {
  return import.meta.env.DEV && params().get('boulder') === '1';
}

/**
 * An aim that knocks the fort's first boulder loose: the flight is solved to end on the boulder's
 * near side at a few launch angles, and each is tried in the physics until that boulder rolls.
 */
export function boulderAim(fort: Fort, sturdiness = 1): Aim | null {
  const spec = fort.boulders?.[0];
  if (!spec) return null;
  for (const angle of [30, 20, 40, 25, 35, 45, 50, 55, 60, 65, 15, 70]) {
    const aim = aimThrough(FORT_X + spec.x - BOULDER_R - 0.3, spec.y, angle);
    if (!aim) continue;
    const physics = createPhysics();
    physics.build(fort, { sturdiness });
    physics.launch(aim);
    for (let i = 0; i < SETTLE_MAX / FIXED_STEP; i++) {
      physics.step(FIXED_STEP);
      for (const e of physics.takeEvents()) {
        if (e.type === 'boulderRoll' && e.index === 0) return aim;
      }
    }
  }
  return null;
}
