/**
 * The power bar's picture and its tap: a vertical bar on the right that fills and empties again
 * and again until the player taps. Where it is when the finger goes down (not when a frame is
 * drawn) is the power. The maths is in `power.ts`.
 */
import { scheduleClick, unlockAudio } from '../../shared/audio';
import {
  HIGH,
  LOW,
  PERFECT,
  PITCH_HIGH,
  barPower,
  batZone,
  nextPass,
  passTime,
  pitchZone,
} from './power';

/** Taps this soon after the bar opens are ignored (the finger that answered is still coming up). */
export const BAR_GUARD = 0.15;
/** Seconds the bar stays up, frozen, after the tap. */
export const BAR_HOLD = 0.35;
/** A tap's own time stamp is trusted if it is no older than this (ms). */
const STAMP_MAX_AGE_MS = 500;
/** Clicks are booked this far ahead (ms). */
const CLICK_AHEAD_MS = 120;

export type BarKind = 'bat' | 'pitch';

/** The word shown with the frozen bar. */
export function barWord(kind: BarKind, power: number): string {
  if (kind === 'bat') {
    const zone = batZone(power);
    return zone === 'perfect'
      ? 'Perfect!'
      : zone === 'strong'
        ? 'Crushed it!'
        : zone === 'solid'
          ? 'Solid!'
          : 'Weak…';
  }
  const zone = pitchZone(power);
  return zone === 'perfect'
    ? 'Perfect pitch!'
    : zone === 'high'
      ? 'Great pitch!'
      : zone === 'middle'
        ? 'Strike zone!'
        : 'Meatball!';
}

/** The zones from the top, as shares of the bar's height, and their style names. */
export function barZones(kind: BarKind): { name: string; from: number; to: number }[] {
  return kind === 'bat'
    ? [
        { name: 'gold', from: PERFECT, to: 1 },
        { name: 'orange', from: HIGH, to: PERFECT },
        { name: 'green', from: LOW, to: HIGH },
        { name: 'grey', from: 0, to: LOW },
      ]
    : [
        { name: 'gold', from: PERFECT, to: 1 },
        { name: 'green', from: PITCH_HIGH, to: PERFECT },
        { name: 'blue', from: LOW, to: PITCH_HIGH },
        { name: 'brown', from: 0, to: LOW },
      ];
}

export interface PowerBar {
  /** Shows the bar and starts it swinging; `sweep` is seconds for empty to full. */
  open(sweep: number, kind: BarKind): void;
  /** Takes the bar away at once. */
  close(): void;
  /** Moves the picture to the bar's height at `now` (a `performance.now()` time). */
  update(now: number): void;
  /** The tap: the power at `stamp` (an event's time stamp), or -1 if there is nothing to tap. */
  tapAt(stamp: number): number;
  /** Holds the bar where it is (no clicks), until the pause is over. */
  pause(): void;
  resume(): void;
  /** Freezes the bar at `p` and shows its word; it goes away after `BAR_HOLD`. */
  freeze(p: number): void;
  readonly isOpen: boolean;
  /** True from the open until the tap. */
  readonly swinging: boolean;
  dispose(): void;
}

/**
 * `onTap` hears each real tap with its power. `fixed` (dev only) holds the bar at that height, so
 * a tap always lands there.
 */
export function createPowerBar(opts: {
  onTap: (power: number) => void;
  fixed?: number | null;
}): PowerBar {
  const el = (cls: string, parent?: HTMLElement) => {
    const node = document.createElement('div');
    node.className = cls;
    parent?.appendChild(node);
    return node;
  };
  const root = el('bu-bar');
  root.hidden = true;
  const track = el('bu-bar-track', root);
  const zoneBox = el('bu-bar-zones', track);
  const fill = el('bu-bar-fill', track);
  const marker = el('bu-bar-marker', track);
  el('bu-bar-line', marker);
  el('bu-bar-notch', marker);
  const word = el('bu-bar-word', root);
  const pill = el('bu-bar-pill', root);
  document.body.appendChild(root);

  let isOpen = false;
  let kind: BarKind = 'bat';
  let sweep = 0.7;
  let startMs = 0;
  let openedMs = 0;
  let pausedMs = -1;
  let frozen = -1;
  let frozenMs = 0;
  let nextClick = 0;
  let clicks: { at: number; cancel: (() => void) | null }[] = [];

  const powerAt = (ms: number) =>
    opts.fixed ?? (frozen >= 0 ? frozen : barPower((ms - startMs) / 1000, sweep));

  const draw = (p: number) => {
    fill.style.transform = `scaleY(${p})`;
    marker.style.transform = `translateY(${-p * 100}%)`;
    zoneBox.firstElementChild?.classList.toggle('full', p >= PERFECT);
  };

  const cancelClicks = () => {
    const now = performance.now();
    for (const c of clicks) if (c.at > now) c.cancel?.();
    clicks = [];
  };

  /** Books a click for each time the bar is full in the next CLICK_AHEAD_MS. */
  const bookClicks = () => {
    if (opts.fixed != null || frozen >= 0 || pausedMs >= 0) return;
    const now = performance.now();
    clicks = clicks.filter((c) => c.at > now - 200);
    for (;;) {
      const at = startMs + passTime(nextClick, sweep) * 1000;
      if (at > now + CLICK_AHEAD_MS) break;
      if (at >= now - 5) clicks.push({ at, cancel: scheduleClick((at - now) / 1000) });
      nextClick++;
    }
  };

  const close = () => {
    cancelClicks();
    isOpen = false;
    frozen = -1;
    pausedMs = -1;
    root.hidden = true;
    root.classList.remove('frozen');
    word.textContent = '';
  };

  const freeze = (p: number) => {
    cancelClicks();
    frozen = p;
    frozenMs = performance.now();
    word.textContent = barWord(kind, p);
    root.classList.add('frozen');
    draw(p);
  };

  const tapAt = (stamp: number): number => {
    if (!isOpen || frozen >= 0 || pausedMs >= 0) return -1;
    const now = performance.now();
    if (now - openedMs < BAR_GUARD * 1000) return -1;
    const at = stamp <= now && stamp > now - STAMP_MAX_AGE_MS ? stamp : now;
    const p = Math.min(Math.max(powerAt(at), 0), 1);
    unlockAudio();
    freeze(p);
    opts.onTap(p);
    return p;
  };

  const pause = () => {
    if (!isOpen || pausedMs >= 0) return;
    pausedMs = performance.now();
    cancelClicks();
  };

  const resume = () => {
    if (pausedMs < 0) return;
    const now = performance.now();
    const shift = now - pausedMs;
    startMs += shift;
    openedMs += shift;
    frozenMs += shift;
    pausedMs = -1;
    nextClick = nextPass((now - startMs) / 1000, sweep);
  };

  const onDown = (e: PointerEvent) => {
    if (!isOpen || frozen >= 0 || pausedMs >= 0) return;
    const target = e.target as Element | null;
    if (target?.closest?.('button, a')) return;
    tapAt(e.timeStamp);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.repeat || (e.key !== ' ' && e.key !== 'Enter')) return;
    if (!isOpen || frozen >= 0 || pausedMs >= 0) return;
    e.preventDefault();
    tapAt(e.timeStamp);
  };
  window.addEventListener('pointerdown', onDown, { capture: true });
  window.addEventListener('keydown', onKey);

  return {
    open(nextSweep, nextKind) {
      kind = nextKind;
      sweep = nextSweep;
      isOpen = true;
      frozen = -1;
      pausedMs = -1;
      startMs = openedMs = performance.now();
      nextClick = 0;
      clicks = [];
      zoneBox.replaceChildren();
      for (const z of barZones(kind)) {
        const zone = el(`bu-bar-zone ${z.name}`, zoneBox);
        zone.style.flexGrow = String(z.to - z.from);
      }
      word.textContent = '';
      pill.textContent = kind === 'bat' ? 'Tap to swing!' : 'Tap to pitch!';
      root.classList.remove('frozen');
      root.hidden = false;
      draw(powerAt(startMs));
      bookClicks();
    },
    close,
    update(now) {
      if (!isOpen || pausedMs >= 0) return;
      if (frozen >= 0) {
        if (now - frozenMs >= BAR_HOLD * 1000) close();
        return;
      }
      draw(Math.min(Math.max(powerAt(now), 0), 1));
      bookClicks();
    },
    tapAt,
    pause,
    resume,
    freeze,
    get isOpen() {
      return isOpen;
    },
    get swinging() {
      return isOpen && frozen < 0;
    },
    dispose() {
      close();
      window.removeEventListener('pointerdown', onDown, { capture: true });
      window.removeEventListener('keydown', onKey);
      root.remove();
    },
  };
}
