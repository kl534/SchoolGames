/** Goblin Siege's pure rules: aiming, the rock's path, calls and fort order. No three.js, no DOM. */
import { FORTS } from './forts';
import { WORLDS } from './worlds';

export const LAUNCH_POINT = { x: 0.6, y: 2.4 }; // where the rock leaves the bucket
export const GRAVITY = 9.82;
export const MIN_SPEED = 6; // m/s at power 0
export const MAX_SPEED = 20; // m/s at power 1
export const MIN_ANGLE = 15; // degrees
export const MAX_ANGLE = 75;
export const MIN_POWER = 0.15; // below this a release cancels
export const PULL_FULL_FRACTION = 0.3; // full power = this x min(viewW, viewH) px ...
export const PULL_FULL_MIN = 120; // ... but never less than this many px
export const PREVIEW_DOTS = 12;
export const PREVIEW_FRACTION = 1 / 3; // the arc shows this share of the flight time

/** Angle in degrees, power 0..1. */
export interface Aim {
  angle: number;
  power: number;
}

/** How far (px) a drag must go for full power. */
export function pullFull(viewW: number, viewH: number): number {
  return Math.max(PULL_FULL_MIN, PULL_FULL_FRACTION * Math.min(viewW, viewH));
}

/** Screen drag since pointer-down (dy positive = down) to an aim, or null when power < MIN_POWER. */
export function aimFromDrag(dx: number, dy: number, viewW: number, viewH: number): Aim | null {
  const power = Math.min(1, Math.hypot(dx, dy) / pullFull(viewW, viewH));
  if (power < MIN_POWER) return null;
  const raw = (Math.atan2(dy, -dx) * 180) / Math.PI;
  return { angle: Math.min(MAX_ANGLE, Math.max(MIN_ANGLE, raw)), power };
}

export function launchVelocity(aim: Aim): { vx: number; vy: number } {
  const speed = MIN_SPEED + aim.power * (MAX_SPEED - MIN_SPEED);
  const a = (aim.angle * Math.PI) / 180;
  return { vx: speed * Math.cos(a), vy: speed * Math.sin(a) };
}

/** Rock centre t seconds after launch (no air drag). */
export function pathPoint(aim: Aim, t: number): { x: number; y: number } {
  const { vx, vy } = launchVelocity(aim);
  return { x: LAUNCH_POINT.x + vx * t, y: LAUNCH_POINT.y + vy * t - 0.5 * GRAVITY * t * t };
}

/** Seconds until the path comes back down to y = 0. */
export function flightTime(aim: Aim): number {
  const { vy } = launchVelocity(aim);
  return (vy + Math.sqrt(vy * vy + 2 * GRAVITY * LAUNCH_POINT.y)) / GRAVITY;
}

/** PREVIEW_DOTS points evenly spaced over [0, PREVIEW_FRACTION x flightTime]. */
export function previewPath(aim: Aim): { x: number; y: number }[] {
  const end = PREVIEW_FRACTION * flightTime(aim);
  return Array.from({ length: PREVIEW_DOTS }, (_, i) =>
    pathPoint(aim, (end * i) / (PREVIEW_DOTS - 1)),
  );
}

export interface ShotOutcome {
  knocked: number;
  touchedFort: boolean;
  fortCleared: boolean;
  /** The cleared fort is a world fort (the Goblin King's). */
  worldFort: boolean;
  worldName: string;
}

/** After this many rocks in a row that did nothing, the next rock is the Mega Boulder. */
export const MEGA_AFTER = 3;
export const MEGA_LINE = 'Mega Boulder!';

/** The dud count after a shot: back to 0 on progress or on a new fort, else one more. */
export function nextDuds(duds: number, shotProgress: boolean, newFort: boolean): number {
  return shotProgress || newFort ? 0 : duds + 1;
}

export const isMegaReady = (duds: number): boolean => duds >= MEGA_AFTER;

export const CLEARED_NEW_SPEECH = 'Fort cleared! Here comes a new fort.';

/** What the banner says and the voice calls after a shot settles. */
export function callFor(o: ShotOutcome): { banner: string; speech: string } {
  if (o.fortCleared && o.worldFort) {
    return { banner: `${o.worldName} cleared!`, speech: kingSpeech(o.worldName) };
  }
  if (o.fortCleared) return { banner: 'Fort cleared!', speech: CLEARED_NEW_SPEECH };
  if (o.knocked >= 4) return { banner: 'Goblin avalanche!', speech: 'Goblin avalanche!' };
  if (o.knocked === 3) return { banner: 'Three goblins!', speech: 'Three goblins!' };
  if (o.knocked === 2) return { banner: 'Two goblins!', speech: 'Two goblins!' };
  if (o.knocked === 1) return { banner: 'Bonk!', speech: 'Bonk!' };
  if (o.touchedFort) return { banner: 'So close!', speech: 'So close!' };
  return { banner: 'Missed!', speech: 'Missed!' };
}

const kingSpeech = (worldName: string) => `You beat the Goblin King! ${worldName} cleared!`;

/** `World 1: Meadow!`, spoken when a run reaches a world's first fort (and shown without the `!`). */
export function worldStartSpeech(world: number): string {
  return `World ${world + 1}: ${WORLDS[world].name}!`;
}

/** Every speech `callFor` and `worldStartSpeech` can return. */
export const CALL_LINES: string[] = [
  CLEARED_NEW_SPEECH,
  ...WORLDS.map((w) => kingSpeech(w.name)),
  'Goblin avalanche!',
  'Three goblins!',
  'Two goblins!',
  'Bonk!',
  'So close!',
  'Missed!',
  MEGA_LINE,
  ...WORLDS.map((_, i) => worldStartSpeech(i)),
];

/** The results subtitle (shown, not spoken): the world cleared, and how many rocks it took. */
export function outcomeLine(world: string, rocks: number): string {
  return `You cleared the ${world} with ${rocks} ${rocks === 1 ? 'rock' : 'rocks'}!`;
}

/** The grand finish's results subtitle (shown, not spoken): all the forts, and how many rocks. */
export function finalOutcomeLine(rocks: number, forts = FORTS.length): string {
  return `You beat all ${forts} goblin forts with ${rocks} ${rocks === 1 ? 'rock' : 'rocks'}!`;
}

/** Whether this fort is the last one: clearing it is the grand finish (fireworks, then the results). */
export function isFinalFort(index: number, count = FORTS.length): boolean {
  return index === count - 1;
}

/** The fort after `current` (they go in order); the last one that exists loops to the first. */
export function nextFort(current: number, count = FORTS.length): number {
  return (current + 1) % count;
}

/** Banners that are only shown, never spoken. */
export const HELMET_OFF_BANNER = 'Clang! Helmet off!';
export const POP_BANNER = 'Pop!';
export const SNAP_BANNER = 'Snap!';
export const BOING_BANNER = 'Boing!';
export const SMASH_BANNER = 'Smash!';
export const BLOCKED_BANNER = 'Blocked!';
export const LOOK_OUT_BANNER = 'Look out!';
export const WHOOSH_BANNER = 'Whoosh!';
export const KING_WOBBLE_BANNER = 'The King is wobbling!';
/** Shown after the clear banner when the last built fort loops round to fort 1. */
export function loopBanner(worldName: string): string {
  return `Back to the ${worldName}!`;
}
/** The banner above a world's first fort (the spoken line without its `!`). */
export function worldBanner(world: number): string {
  return worldStartSpeech(world).replace(/!$/, '');
}
