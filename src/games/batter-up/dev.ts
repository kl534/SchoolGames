/**
 * Dev-only hook for checking every kind of play by eye: with `?play=<HitKind|OutKind>` in the
 * address, every ball in play is forced to that kind. It compiles away in production builds.
 */
import { HIT_KINDS, type Bases, type Half, type HitKind, type OutKind } from './rules';

const HIT_NAMES = Object.values(HIT_KINDS).flatMap((kinds) => kinds.map((k) => k.kind));
const OUT_NAMES: OutKind[] = [
  'pop',
  'foul-pop',
  'fly',
  'liner',
  'diving',
  'ground',
  'double-play',
  'force-second',
  'force-third',
  'force-home',
  'tag-home',
  'double-off',
];

/** The kind of play the address asks for, if this is a dev build and it names one. */
export function forcedPlay(): { hit?: HitKind; out?: OutKind } {
  if (!import.meta.env.DEV) return {};
  const asked = new URLSearchParams(location.search).get('play');
  if (!asked) return {};
  if ((HIT_NAMES as string[]).includes(asked)) return { hit: asked as HitKind };
  if ((OUT_NAMES as string[]).includes(asked)) return { out: asked as OutKind };
  return {};
}

/**
 * Dev only: `?start=bottom&bases=101&outs=1` begins the game in that half with runners on the
 * bases (first, second, third as three digits) and that many outs, to check a play in context.
 */
export function devStart(): {
  half?: Half;
  bases?: Bases;
  outs?: number;
  inning?: number;
  us?: number;
  them?: number;
} {
  if (!import.meta.env.DEV) return {};
  const q = new URLSearchParams(location.search);
  const out: ReturnType<typeof devStart> = {};
  // `?inning=1..6` starts in that inning; `?us=<n>&them=<n>` sets each side's total runs so far,
  // for reaching a walk-off or the mercy rule without playing the game up to it.
  const inning = Number(q.get('inning'));
  if (Number.isInteger(inning) && inning >= 1 && inning <= 6) out.inning = inning;
  for (const side of ['us', 'them'] as const) {
    const raw = q.get(side);
    const n = Number(raw);
    if (raw !== null && raw !== '' && Number.isInteger(n) && n >= 0 && n <= 30) out[side] = n;
  }
  const half = q.get('start');
  if (half === 'top' || half === 'bottom') out.half = half;
  const bases = q.get('bases');
  if (bases && /^[01]{3}$/.test(bases)) {
    out.bases = [bases[0] === '1', bases[1] === '1', bases[2] === '1'];
  }
  const outs = Number(q.get('outs'));
  if (outs === 1 || outs === 2) out.outs = outs;
  return out;
}

const query = (name: string): string | null =>
  import.meta.env.DEV ? new URLSearchParams(location.search).get(name) : null;

const numberOf = (name: string): number | null => {
  const raw = query(name);
  if (raw === null || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
};

/**
 * Dev only: `?chain=6-4-3` asks for that ground play (scorebook label) when the bases and outs
 * allow it, whenever a ground ball is the result.
 */
export function devChain(): string | null {
  const raw = query('chain');
  return raw && /^[1-9]U?(-[1-9]U?)*$/.test(raw) ? raw : null;
}

/** Dev only: `?power=0.97` holds the power bar at that height (0 to 1); a tap hits there. */
export function devPower(): number | null {
  const n = numberOf('power');
  return n === null ? null : Math.min(Math.max(n, 0), 1);
}

/** Dev only: `?bar=bat|pitch` opens the power bar 1 s after the first question, with no answer. */
export function devBar(): 'bat' | 'pitch' | null {
  const raw = query('bar');
  return raw === 'bat' || raw === 'pitch' ? raw : null;
}

/** Dev only: `?swing=1` (with `bar`) taps by itself 0.5 s after the bar opens. */
export function devSwing(): boolean {
  return query('swing') === '1';
}

/** Dev only: `?sweep=0.5` forces the bar's seconds for one empty-to-full swing. */
export function devSweep(): number | null {
  const n = numberOf('sweep');
  return n !== null && n > 0 ? n : null;
}

/** Dev only: `?playAt=1.5` freezes every play at that many seconds, until the page is reloaded. */
export function devPlayAt(): number | null {
  const n = numberOf('playAt');
  return n !== null && n >= 0 ? n : null;
}

/** A small seeded generator (mulberry32), so `?seed=` makes the dice of a play repeatable. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let seeded: (() => number) | null | undefined;

/** The dice of plays: seeded by `?seed=<n>` in dev, else `Math.random`. */
export function devRandom(): number {
  if (seeded === undefined) {
    const n = numberOf('seed');
    seeded = n === null ? null : seededRandom(n);
  }
  return seeded ? seeded() : Math.random();
}
