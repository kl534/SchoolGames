/**
 * Dev-only hooks for checking every state by eye. They compile away in production builds.
 *
 * - `?fort=<0-5>`: the round starts on that fort (later forts follow `nextFort`).
 * - `?fling=1`: the first turn skips its question and opens straight on the fling (nothing recorded).
 * - `?aim=<deg>,<power>`: in the fling phase, hold the catapult wound to that aim with its arc shown.
 * - `?shot=<deg>,<power>`: every fling fires by itself with that aim 0.5 s after it opens.
 * - `?cleared=1`: the first fort starts with every goblin out, so the first right answer's shot ends
 *   in the clear sequence.
 * - `?castle=1`: start on the Goblin Castle with one goblin left (for the win and the results).
 * - `?jeer=1`: after the intro, the first turn plays the jeer and reveal as if timed out.
 */
import { FORTS } from './forts';
import type { Aim } from './rules';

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

export function devJeer(): boolean {
  return import.meta.env.DEV && params().get('jeer') === '1';
}

export function devCastle(): boolean {
  return import.meta.env.DEV && params().get('castle') === '1';
}
