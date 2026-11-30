/**
 * Mega course 4: Rooftop Rush. A jump over three double-decker buses, a hop onto the roof of a
 * freight train and a huge leap across a street gap between two buildings. Pure animation data
 * like stunts.ts: element-local coordinates (x = 0 at the element's entry line, the road at y = 0).
 *
 * Every element starts as the standard arrival pose and a cleared one ends riding on the road at
 * its `length`, so the three chain. A crash comes to rest (the rider is always fine).
 */
import {
  arc,
  BIKE_Y,
  createFrame,
  hipOf,
  ride,
  rearRide,
  setFree,
  settleAt,
  TAU,
  track,
  trail,
  type Def,
  type Frame,
  type Pos,
  type Surface,
} from '../stunts';
import { bump, flipEase, route } from './anim';
import type { MegaSpec } from './mega';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);

/** The pose and place of a bike riding a surface at x (into a fresh object). */
function riding(surf: Surface, x: number): { x: number; y: number; pitch: number } {
  const f = createFrame();
  ride(f, surf, x);
  return { x: f.bike.x, y: f.bike.y, pitch: f.bike.pitch };
}

/** The ramp that throws the bike: `h` high over `len`, steeper towards the lip. */
const kicker = (x: number, h: number, len: number) => {
  const v = clamp01(x / len);
  return h * (0.5 * v + 0.5 * v * v);
};

// ---------- Element 1: Bus Jump ----------

/** Three double-decker buses in a row: where the first starts, how long each is, the gap, the roof. */
export const BUS = { x0: 8.0, len: 3.2, gap: 0.4, h: 2.5 };
/** x of the front of bus `i`'s left end. */
export const busX = (i: number): number => BUS.x0 + i * (BUS.len + BUS.gap);
/** The end of the last bus. */
export const BUS_END = busX(2) + BUS.len;
/** The kicker that throws the bike, and the down-ramp it lands on. */
export const KICK = { from: 1, lip: 5, h: 1.4 };
export const DOWN = { from: 19.2, to: 23.2, h: 1.5 };

/** The road the bike rides: the kicker, then (after the buses) the down-ramp. */
export const busSurface: Surface = (x) => {
  if (x <= KICK.from) return 0;
  if (x <= KICK.lip) return kicker(x - KICK.from, KICK.h, KICK.lip - KICK.from);
  if (x < DOWN.from) return 0;
  if (x <= DOWN.to) return (DOWN.h * (DOWN.to - x)) / (DOWN.to - DOWN.from);
  return 0;
};

const BUS_X0 = 4.2; // the bike's middle when its front wheel reaches the lip
const busLaunch = riding(busSurface, BUS_X0);

const clear1: Def = (() => {
  const duration = 2.6;
  const tLip = 0.42;
  const tLand = 2.08;
  const xLand = 21.0;
  const land = riding(busSurface, xLand);
  const midX = track([
    [0, 0, 'l'],
    [tLip, BUS_X0, 'l'],
  ]);
  const flightPitch = track([
    [tLip, busLaunch.pitch],
    [0.9, 0.3],
    [1.4, 0.02],
    [tLand, land.pitch],
  ]);
  const xm = track([
    [tLand, xLand],
    [duration, 24, 'l'],
  ]);
  const at = (t: number, f: Frame) => {
    if (t < tLip) {
      ride(f, busSurface, midX(t), settleAt(t));
    } else if (t < tLand) {
      const u = (t - tLip) / (tLand - tLip);
      f.bike.x = lerp(busLaunch.x, land.x, u);
      f.bike.y = arc(busLaunch.y, land.y, 4.7, u);
      f.bike.pitch = flightPitch(t);
      f.bike.grounded = false;
      if (t > 0.95 && t < 1.85) f.rider.pose = 'wave';
    } else {
      ride(f, busSurface, xm(t));
      f.bike.squash = 1 - 0.15 * bump(t, tLand + 0.05, 0.1);
    }
  };
  return {
    duration,
    word: 'BUSTED!',
    beats: { launch: tLip, over: 1.25, land: tLand },
    at,
    events: (bike) => [
      [0.3, 'sfx:whoosh', 2, 0.5],
      [1.0, 'sfx:honk', 10, 3],
      [1.3, 'word', 13.2, 5.9],
      ...trail(tLip + 0.1, tLand - 0.1, 0.2, 'spark', bike),
      [tLand, 'dust', xLand, 0.9],
      [tLand, 'sfx:chime', xLand, 1],
      [duration * 0.95, 'cheer', 23.2, 2],
    ],
  };
})();

const crash1: Def = (() => {
  const duration = 4.9;
  /** The bike has rolled to a stop off the end of the buses (the last second is still). */
  const tRest = 3.9;
  const tLip = 0.42;
  const tClip = 1.55;
  const tB1 = 2.1;
  const tB2 = 2.6;
  const tOff = 3.0;
  const tDrop = 3.5;
  const roofY = BUS.h + BIKE_Y + 0.12;
  const rest = riding(busSurface, 21.7);
  const land = riding(busSurface, 20.9);
  const midX = track([
    [0, 0, 'l'],
    [tLip, BUS_X0, 'l'],
  ]);
  const path = route([
    [tLip, busLaunch.x, busLaunch.y],
    [tClip, 16.3, roofY, 3.9],
    [tB1, 12.9, roofY, 4.5],
    [tB2, 15.8, roofY, 4.1],
    [tOff, 18.1, roofY, 3.6],
    [tDrop, land.x, land.y, 3.9],
    [tRest, rest.x, rest.y, undefined, 'o'],
  ]);
  const pitch = track([
    [tLip, busLaunch.pitch],
    [1.2, 0.2],
    [tClip, 0.45],
    [1.85, -0.5],
    [tB1, -0.95],
    [2.35, 0.1],
    [tB2, 0.6],
    [2.8, 0.1],
    [tOff, -0.15],
    [3.25, -0.6],
    [tDrop, land.pitch],
    [tRest, rest.pitch, 'o'],
  ]);
  const clip = hipOf(16.3, roofY, 0.45);
  const hips0 = { x: clip.x, y: clip.y };
  const tSit = 3.0;
  const sit = { x: 23.8, y: 0.25 };
  const rider = route([
    [tClip, hips0.x, hips0.y],
    [tSit, sit.x, sit.y, 6.3],
  ]);
  const riderRot = track([
    [tClip, 0],
    [tSit, -TAU, 'io'],
  ]);
  const hits = [tClip, tB1, tB2, tOff, tDrop];
  const at = (t: number, f: Frame) => {
    if (t < tLip) {
      ride(f, busSurface, midX(t), settleAt(t));
    } else {
      const p = path(t);
      f.bike.x = p.x;
      f.bike.y = p.y;
      f.bike.pitch = pitch(t);
      f.bike.grounded = false;
      f.bike.squash = Math.max(
        1 - hits.reduce((sum, h) => sum + 0.25 * bump(t, h + 0.04, 0.1), 0),
        0.5,
      );
    }
    if (t >= tClip) {
      const r = rider(t);
      const landed = t >= tSit;
      setFree(f, r.x, r.y, riderRot(t), landed ? 'sit' : 'flail', landed ? 'dizzy' : 'scared');
    } else if (t > tClip - 0.3) {
      f.rider.face = 'scared';
    }
  };
  return {
    duration,
    word: 'HONK!',
    beats: { launch: tLip, clip: tClip, b1: tB1, b2: tB2, drop: tDrop, sit: tSit },
    at,
    events: () => [
      [0.3, 'sfx:whoosh', 2, 0.5],
      [tClip, 'groan', 16.3, roofY],
      [tClip, 'sfx:crash', 16.3, roofY],
      [tClip, 'debris', 16.3, roofY - 0.4],
      [tClip + 0.05, 'word', 15.0, 5.8],
      [tClip + 0.1, 'sfx:honk', 14.5, 3],
      [tB1, 'dust', 12.9, roofY - 0.4],
      [tB1, 'stars', 12.9, roofY + 0.9],
      [tB1 + 0.05, 'sfx:honk', 12.9, 3],
      [tB2, 'dust', 15.8, roofY - 0.4],
      [tB2 + 0.05, 'sfx:honk', 15.8, 3],
      [tOff, 'sfx:bump', 18.1, roofY],
      [tDrop, 'dust', land.x, land.y - 0.3],
      [tDrop, 'sfx:bump', land.x, land.y],
      [tSit, 'sfx:splat', sit.x, 0.4],
      [tSit, 'poof', sit.x, 0.6],
      [tSit + 0.2, 'stars', sit.x, 1.9],
    ],
  };
})();

// ---------- Element 2: Train Hop ----------

/**
 * The freight train on its own track behind the road: an engine and two boxcars, rolling left.
 * `s0` is where the engine's front is when the element starts; `engine`, `car1` and `car2` give
 * each vehicle's span relative to the engine's front.
 */
export const TRAIN = {
  z: -1.4,
  roof: 2.5,
  s0: -2.5,
  speed: 2.5,
  parts: {
    engine: [0, 5.0],
    car1: [5.7, 14.1],
    car2: [14.8, 23.2],
  } as Record<'engine' | 'car1' | 'car2', readonly [number, number]>,
  /** The bike rides this deep, on the roof. */
  rideZ: -1.3,
};

/**
 * In the crash the train speeds up once it has the bike (it is carried off to the left) and then
 * brakes to a halt, so the stunt comes to rest. This is how far it has rolled, integrated from
 * its speed once.
 */
const CRASH_STEP = 0.01;
const crashRolledTable = (() => {
  const speed = track([
    [0, TRAIN.speed, 'l'],
    [1.1, TRAIN.speed, 'l'],
    [2.0, 6.0, 'io'],
    [2.6, 6.0, 'l'],
    [3.6, 0, 'io'],
  ]);
  const table = [0];
  for (let i = 1; i <= 460; i++) {
    const t = i * CRASH_STEP;
    table.push(table[i - 1] + 0.5 * (speed(t - CRASH_STEP) + speed(t)) * CRASH_STEP);
  }
  return table;
})();
const crashRolled = (t: number): number => {
  const k =
    clamp01(t / (CRASH_STEP * (crashRolledTable.length - 1))) * (crashRolledTable.length - 1);
  const i = Math.min(Math.floor(k), crashRolledTable.length - 2);
  return lerp(crashRolledTable[i], crashRolledTable[i + 1], k - i);
};

/** How far the train has rolled left at time t of the clear or the crash. */
export const trainRolled = (outcome: 'clear' | 'crash', t: number): number =>
  outcome === 'clear' ? TRAIN.speed * t : crashRolled(t);
/** x of the engine's front at time t. */
export const trainAt = (outcome: 'clear' | 'crash', t: number): number =>
  TRAIN.s0 - trainRolled(outcome, t);
/** The roof of the last boxcar at time t: from x to x. */
export const roofSpan = (outcome: 'clear' | 'crash', t: number): readonly [number, number] => {
  const s = trainAt(outcome, t);
  return [s + TRAIN.parts.car2[0], s + TRAIN.parts.car2[1]];
};

/** The ramp onto the train: a kicker 1.5 high. */
export const HOP = { from: 1, lip: 5, h: 1.5 };
export const hopSurface: Surface = (x) =>
  x <= HOP.from ? 0 : x <= HOP.lip ? kicker(x - HOP.from, HOP.h, HOP.lip - HOP.from) : 0;
const roofFlat: Surface = () => TRAIN.roof;

const HOP_X0 = 4.2;
const hopLaunch = riding(hopSurface, HOP_X0);
const T_HOP_LIP = 0.42;
const T_ROOF = 1.17;
/** The rear wheel's x on the roof (clear) and how fast the bike rolls along it (world, u/s). */
const ROOF_RX = 11.2;
const ROOF_SPEED = 8.0;

const clear2: Def = (() => {
  const duration = 2.8;
  const tLip = T_HOP_LIP;
  const tLand = T_ROOF;
  const tLeave = tLand + (roofSpan('clear', tLand)[1] - ROOF_RX) / (ROOF_SPEED + TRAIN.speed);
  const tLand2 = tLeave + 0.5;
  const xLand2 = 21.0;
  const roofLand = (() => {
    const f = createFrame();
    rearRide(f, roofFlat, ROOF_RX, 0);
    return { x: f.bike.x, y: f.bike.y, pitch: f.bike.pitch };
  })();
  const rx = (t: number) => ROOF_RX + ROOF_SPEED * (t - tLand);
  const w = track([
    [tLand, 0],
    [tLand + 0.2, 0.42],
    [tLeave, 0.34, 'l'],
  ]);
  const off = (() => {
    const f = createFrame();
    rearRide(f, roofFlat, rx(tLeave), w(tLeave));
    return { x: f.bike.x, y: f.bike.y, pitch: f.bike.pitch };
  })();
  const land2 = riding(hopSurface, xLand2);
  const midX = track([
    [0, 0, 'l'],
    [tLip, HOP_X0, 'l'],
  ]);
  const flight1Pitch = track([
    [tLip, hopLaunch.pitch],
    [0.8, 0.3],
    [tLand, 0],
  ]);
  const flight2Pitch = track([
    [tLeave, off.pitch],
    [tLeave + 0.25, 0.12],
    [tLand2, 0],
  ]);
  const z = track([
    [tLip, 0],
    [tLand - 0.35, 0],
    [tLand, TRAIN.rideZ],
    [tLeave, TRAIN.rideZ],
    [tLeave + 0.3, 0],
  ]);
  const xm = track([
    [tLand2, xLand2],
    [duration, 24, 'l'],
  ]);
  const at = (t: number, f: Frame) => {
    if (t < tLip) {
      ride(f, hopSurface, midX(t), settleAt(t));
    } else if (t < tLand) {
      const u = (t - tLip) / (tLand - tLip);
      f.bike.x = lerp(hopLaunch.x, roofLand.x, u);
      f.bike.y = arc(hopLaunch.y, roofLand.y, 4.4, u);
      f.bike.pitch = flight1Pitch(t);
      f.bike.grounded = false;
    } else if (t < tLeave) {
      rearRide(f, roofFlat, rx(t), w(t));
      f.bike.squash = 1 - 0.15 * bump(t, tLand + 0.05, 0.1);
      f.bike.grounded = false;
      f.rider.pose = 'wheelie';
    } else if (t < tLand2) {
      const u = (t - tLeave) / (tLand2 - tLeave);
      f.bike.x = lerp(off.x, land2.x, u);
      f.bike.y = arc(off.y, land2.y, 4.2, u);
      f.bike.pitch = flight2Pitch(t);
      f.bike.grounded = false;
      f.rider.pose = 'armsUp';
    } else {
      ride(f, hopSurface, xm(t));
      f.bike.squash = 1 - 0.15 * bump(t, tLand2 + 0.05, 0.1);
      if (t < tLand2 + 0.3) f.rider.pose = 'armsUp';
    }
    f.bike.z = z(t);
  };
  return {
    duration,
    word: 'CHOO CHOO!',
    beats: { launch: tLip, land: tLand, leave: tLeave, land2: tLand2 },
    at,
    events: (bike) => [
      [0.3, 'sfx:whoosh', 2, 0.5],
      [0.8, 'sfx:honk', 10, 3],
      [tLand, 'dust', roofLand.x, TRAIN.roof],
      [tLand, 'sfx:bump', roofLand.x, TRAIN.roof],
      ...trail(tLand + 0.1, tLeave, 0.1, 'spark', bike, -0.4),
      [tLand + 0.2, 'word', 13.6, 5.8],
      [tLand2, 'dust', xLand2, 0.1],
      [tLand2, 'sfx:chime', xLand2, 1],
      [duration * 0.95, 'cheer', 23.2, 2],
    ],
  };
})();

const crash2: Def = (() => {
  // The train brakes to a halt at 3.6 s; the last second is still.
  const duration = 4.7;
  const tLip = T_HOP_LIP;
  const tHit = 1.1;
  const tApex = 1.7;
  const tLand = 2.4;
  const tSit = 2.5;
  const hit = { x: 10.55, y: BIKE_Y + TRAIN.roof, apexX: 11.4, landX: 10.4 };
  // Where on the last boxcar the bike and the rider come down (measured from its left end).
  const bikeOn = 4.2;
  const riderOn = 6.3;
  const carLeft = (t: number) => roofSpan('crash', t)[0];
  const midX = track([
    [0, 0, 'l'],
    [tLip, HOP_X0, 'l'],
  ]);
  const landY = TRAIN.roof + BIKE_Y + 0.05;
  const path = route([
    [tLip, hopLaunch.x, hopLaunch.y],
    [tHit, hit.x, hit.y, 4.0],
    [tApex, hit.apexX, 6.1, 6.1],
    [tLand, carLeft(tLand) + bikeOn, landY, 6.1],
  ]);
  const pitch = track([
    [tLip, hopLaunch.pitch],
    [0.8, 0.3],
    [tHit, 0.15],
    [tLand, 2 * TAU + 0.1, 'io'],
  ]);
  const zOn = track([
    [tHit, 0],
    [tLand, TRAIN.rideZ, 'io'],
  ]);
  const squash = track([
    [tHit, 1],
    [tHit + 0.1, 0.55, 'o'],
    [tLand - 0.15, 0.55],
    [tLand + 0.05, 0.45, 'io'],
  ]);
  const seat = hipOf(hit.x, hit.y, 0.15);
  const hips0 = { x: seat.x, y: seat.y };
  const sitY = TRAIN.roof + 0.25;
  const rider = route([
    [tHit, hips0.x, hips0.y],
    [1.8, 12.4, 7.0, 7.0],
    [tSit, carLeft(tSit) + riderOn, sitY, 7.0],
  ]);
  const riderRot = track([
    [tHit, 0],
    [tSit, -TAU, 'io'],
  ]);
  const at = (t: number, f: Frame) => {
    if (t < tLip) {
      ride(f, hopSurface, midX(t), settleAt(t));
    } else {
      const p = path(t);
      const aboard = t >= tLand;
      f.bike.x = aboard ? carLeft(t) + bikeOn : p.x;
      f.bike.y = p.y;
      f.bike.pitch = aboard ? 2 * TAU + 0.1 : pitch(t);
      f.bike.z = aboard ? TRAIN.rideZ : zOn(t);
      f.bike.squash = squash(t);
      f.bike.grounded = aboard;
    }
    if (t >= tHit) {
      const landed = t >= tSit;
      const r = rider(t);
      const x = landed ? carLeft(t) + riderOn : r.x;
      setFree(f, x, r.y, riderRot(t), landed ? 'wave' : 'flail', landed ? 'scared' : 'scared');
    } else if (t > tHit - 0.3) {
      f.rider.face = 'scared';
    }
  };
  return {
    duration,
    word: 'ALL ABOARD!',
    beats: { launch: tLip, hit: tHit, apex: tApex, land: tLand, sit: tSit },
    at,
    events: () => [
      [0.3, 'sfx:whoosh', 2, 0.5],
      [0.8, 'sfx:honk', 10, 3],
      [tHit, 'groan', hit.x, hit.y],
      [tHit, 'sfx:crash', hit.x, hit.y],
      [tHit, 'debris', hit.x - 0.8, hit.y - 0.3],
      [tHit + 0.05, 'spark', hit.x - 0.8, hit.y],
      [tHit + 0.1, 'word', 11.2, 6.2],
      [tApex, 'sfx:slideWhistle', hit.apexX, 6.1],
      [tLand, 'dust', carLeft(tLand) + bikeOn, TRAIN.roof],
      [tLand, 'sfx:bump', carLeft(tLand) + bikeOn, TRAIN.roof],
      [tSit, 'sfx:splat', carLeft(tSit) + riderOn, TRAIN.roof],
      [tSit + 0.1, 'sweat', carLeft(tSit) + riderOn, TRAIN.roof + 1.9],
      [3.0, 'sfx:honk', carLeft(3.0) + 3, TRAIN.roof + 1],
      // The engine's smoke, kept on screen near the element as the train carries the bike off.
      [3.2, 'smoke', Math.max(trainAt('crash', 3.2) + 2.5, -2.5), 4.2],
    ],
  };
})();

// ---------- Element 3: Skyline Gap (the finale) ----------

/**
 * The stack of rooftops that makes the ramp, the street gap between the two buildings, and the
 * far roof the bike lands on before the road takes it back.
 */
export const SKY = {
  rampFrom: 1.5,
  lip: 9,
  rampH: 3.0,
  gap: [9, 21] as readonly [number, number],
  farH: 0.9,
  farTo: 23.6,
  downTo: 25.5,
  /** The bottom of the street in the gap. */
  street: -3.4,
};

export const skylineSurface: Surface = (x) => {
  if (x <= SKY.rampFrom) return 0;
  if (x <= SKY.lip) {
    const v = (x - SKY.rampFrom) / (SKY.lip - SKY.rampFrom);
    return SKY.rampH * (0.55 * v + 0.45 * v * v);
  }
  if (x < SKY.gap[1]) return -9;
  if (x <= SKY.farTo) return SKY.farH;
  if (x <= SKY.downTo) return (SKY.farH * (SKY.downTo - x)) / (SKY.downTo - SKY.farTo);
  return 0;
};

const SKY_X0 = 8.2; // the bike's middle when its front wheel reaches the lip
const skyLaunch = riding(skylineSurface, SKY_X0);
const T_SKY_LIP = 0.95;

const clear3: Def = (() => {
  const duration = 3.2;
  const tLip = T_SKY_LIP;
  const tLand = 2.4;
  const xLand = 22.2;
  const land = riding(skylineSurface, xLand);
  const midX = track([
    [0, 0, 'l'],
    [tLip, SKY_X0, 'l'],
  ]);
  const xm = track([
    [tLand, xLand],
    [duration, 27, 'l'],
  ]);
  const at = (t: number, f: Frame) => {
    if (t < tLip) {
      ride(f, skylineSurface, midX(t), settleAt(t));
    } else if (t < tLand) {
      const u = (t - tLip) / (tLand - tLip);
      f.bike.x = lerp(skyLaunch.x, land.x, u);
      f.bike.y = arc(skyLaunch.y, land.y, 6.2, u);
      f.bike.pitch = lerp(skyLaunch.pitch, TAU + land.pitch, flipEase(u));
      f.bike.grounded = false;
      f.rider.pose = 'armsUp';
    } else {
      ride(f, skylineSurface, xm(t));
      f.bike.pitch += TAU;
      f.bike.squash = 1 - 0.15 * bump(t, tLand + 0.05, 0.1);
      if (t < tLand + 0.3) f.rider.pose = 'armsUp';
    }
  };
  return {
    duration,
    word: 'SKYLINE!',
    beats: { launch: tLip, peak: 1.7, land: tLand },
    at,
    events: (bike) => [
      [0.3, 'sfx:whoosh', 2, 0.5],
      [tLip, 'sfx:whoosh', SKY_X0, 3.5],
      [1.45, 'word', 14.8, 6.9],
      [1.7, 'confetti', 15.0, 6.2],
      ...trail(tLip + 0.15, tLand - 0.2, 0.15, 'spark', bike),
      [tLand, 'dust', xLand, 1.3],
      [tLand, 'sfx:chime', xLand, 2],
      [tLand + 0.05, 'confetti', xLand, 2.4],
      [tLand + 0.12, 'spark', xLand - 2.2, 5.3],
      [tLand + 0.2, 'confetti', xLand + 1.5, 4.6],
      [tLand + 0.28, 'spark', xLand + 0.5, 6.0],
      [tLand + 0.36, 'confetti', xLand - 1.0, 5.4],
      [duration * 0.96, 'cheer', 26.4, 2],
    ],
  };
})();

/** The laundry-line awning on the far wall, the rubbish skip on the street and its lid. */
export const AWNING = { wallX: 21, high: 0.5, outX: 17.8, low: -0.1 };
export const awningY = (x: number): number =>
  lerp(AWNING.low, AWNING.high, clamp01((x - AWNING.outX) / (AWNING.wallX - AWNING.outX)));
export const SKIP = { x: 14.6, half: 1.8, rim: -1.3, floor: -3.4, depth: 1.8 };

const crash3: Def = (() => {
  const duration = 5.0;
  const tLip = T_SKY_LIP;
  const tAw = 1.85;
  const tSk = 2.75;
  const tSlam = 3.0;
  const tLift = 3.5;
  const tUp = 3.95;
  const awX = 19.0;
  const awY = awningY(awX) + BIKE_Y + 0.25;
  const inY = SKIP.floor + BIKE_Y + 0.35;
  const midX = track([
    [0, 0, 'l'],
    [tLip, SKY_X0, 'l'],
  ]);
  const path = route([
    [tLip, skyLaunch.x, skyLaunch.y],
    [tAw, awX, awY, 5.0],
    [tSk, SKIP.x + 0.2, inY, 3.3],
    [3.2, SKIP.x + 0.1, inY - 0.15, undefined, 'o'],
  ]);
  const pitch = track([
    [tLip, skyLaunch.pitch],
    [1.4, 0.55],
    [tAw, -0.15],
    [2.3, TAU * -0.5, 'io'],
    [tSk, -TAU + 0.9, 'io'],
  ]);
  const z = track([
    [tAw, 0],
    [tSk, -0.6, 'io'],
  ]);
  const squash = (t: number) =>
    Math.max(1 - 0.35 * bump(t, tAw + 0.05, 0.12) - 0.25 * bump(t, tSk + 0.05, 0.12), 0.5);
  const seat = hipOf(awX, awY, -0.15);
  const hips0 = { x: seat.x, y: seat.y };
  const sitIn = { x: SKIP.x + 1.0, y: SKIP.floor + 0.45 };
  const sitUp = { x: SKIP.x + 1.0, y: SKIP.floor + 1.35 };
  const rider = route([
    [tAw, hips0.x, hips0.y],
    [2.3, 17.4, 4.4, 4.4],
    [tSk, sitIn.x, sitIn.y, 4.4],
  ]);
  const riseY = track([
    [tLift, sitIn.y],
    [tUp, sitUp.y, 'o'],
  ]);
  const riderRot = track([
    [tAw, 0],
    [tSk, -TAU, 'io'],
  ]);
  const at = (t: number, f: Frame) => {
    if (t < tLip) {
      ride(f, skylineSurface, midX(t), settleAt(t));
    } else {
      const p = path(t);
      f.bike.x = p.x;
      f.bike.y = p.y;
      f.bike.pitch = pitch(t);
      f.bike.z = z(t);
      f.bike.squash = squash(t);
      f.bike.grounded = t >= tSk + 0.1;
    }
    if (t >= tAw) {
      const r = rider(t);
      const landed = t >= tSk;
      const y = landed ? riseY(t) : r.y;
      const up = t >= tLift;
      setFree(
        f,
        landed ? sitIn.x : r.x,
        y,
        riderRot(t),
        landed ? 'sit' : 'flail',
        up ? 'dizzy' : 'scared',
      );
    } else if (t > tAw - 0.3) {
      f.rider.face = 'scared';
    }
  };
  return {
    duration,
    word: 'SKIP!',
    beats: { launch: tLip, awning: tAw, skip: tSk, slam: tSlam, lift: tLift, up: tUp },
    at,
    events: () => [
      [0.3, 'sfx:whoosh', 2, 0.5],
      [tLip, 'sfx:whoosh', SKY_X0, 3.5],
      [tAw, 'groan', awX, awY],
      [tAw, 'sfx:boing', awX, awY],
      [tAw + 0.05, 'word', 17.8, 3.4],
      [tSk, 'sfx:crash', SKIP.x, SKIP.rim],
      [tSk, 'debris', SKIP.x, SKIP.rim],
      [tSk, 'dust', SKIP.x, SKIP.rim - 0.3],
      [tSlam, 'sfx:bump', SKIP.x, SKIP.rim],
      [tSlam, 'poof', SKIP.x, SKIP.rim + 0.2, 0x8a8a92],
      [tLift, 'sfx:slideWhistle', SKIP.x, SKIP.rim],
      [tUp, 'stars', sitUp.x, sitUp.y + 1.6],
    ],
  };
})();

// ---------- The course ----------

export const ROOFTOP_RUSH: MegaSpec = {
  id: 'rooftop-rush',
  title: 'Rooftop Rush',
  emoji: '🏙️',
  elements: [
    {
      name: 'Bus Jump',
      length: 24,
      floorY: 0,
      height: 4.6,
      cuts: [],
      clear: clear1,
      crash: crash1,
    },
    {
      name: 'Train Hop',
      length: 24,
      floorY: 0,
      height: 5.0,
      cuts: [],
      clear: clear2,
      crash: crash2,
    },
    {
      name: 'Skyline Gap',
      length: 27,
      floorY: SKY.street,
      height: 6.4,
      cuts: [SKY.gap],
      clear: clear3,
      crash: crash3,
    },
  ],
};

/** For the props: where the bike is at time t of the finale (a scratch result, valid until the next call). */
export function skylineBike(outcome: 'clear' | 'crash', t: number, out: Pos = { x: 0, y: 0 }): Pos {
  const f = createFrame();
  const def = outcome === 'clear' ? clear3 : crash3;
  def.at(Math.min(Math.max(t, 0), def.duration), f);
  out.x = f.bike.x;
  out.y = f.bike.y;
  return out;
}
