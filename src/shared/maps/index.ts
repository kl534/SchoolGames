import './maps.css';
import {
  BODY_INSETS,
  BODY_SHAPES,
  BODY_VIEWS,
  bodyMissView,
  bodyPartByName,
  drawBody,
  drawBodyInset,
} from '../body';
import { hideListenButton, showListenButton } from '../listen';
import { hidePlayCard, showPlayCard } from '../plays';
import type { Fact, FactMap } from '../topics';
import {
  countryIdByName,
  drawUsMap,
  drawWorldInset,
  drawWorldMap,
  ringRadius,
  stateIdByName,
  WHOLE_WORLD_VIEW,
  type MapMarks,
} from './draw';
import { CONTINENT_VIEWS, WORLD_INSETS, WORLD_SHAPES } from './world-data';

export {
  countryIdByName,
  drawUsMap,
  drawWorldInset,
  drawWorldMap,
  RINGED,
  stateIdByName,
  type MapMarks,
} from './draw';

let overlay: HTMLDivElement | null = null;

function ensureOverlay(): HTMLDivElement {
  if (!overlay || !overlay.isConnected) {
    overlay = document.createElement('div');
    overlay.className = 'sg-factmap';
    overlay.setAttribute('aria-hidden', 'true');
    document.body.appendChild(overlay);
  }
  return overlay;
}

/** The svg for a fact with `map`: the US map, or the continent of its country. */
function drawFactMap(fact: Fact, marks: MapMarks, className: string): SVGSVGElement | null {
  const map = fact.map;
  if (!map) return null;
  switch (map.kind) {
    case 'world':
      return drawWorldMap(marks, map.continent, className);
    case 'body':
      return drawBody(
        map.layer,
        marks.right ? { right: [marks.right] } : { lit: marks.lit },
        BODY_SHAPES[map.part].view,
        className,
      );
    default:
      return drawUsMap(marks, className);
  }
}

/** What a fact's map asks for: the state, the country or the body part. */
function mapTarget(map: FactMap): string {
  switch (map.kind) {
    case 'world':
      return map.country;
    case 'body':
      return map.part;
    default:
      return map.state;
  }
}

/** The id of the wrong answer picked, from its shown name. */
function wrongTarget(map: FactMap, name: string): string | undefined {
  switch (map.kind) {
    case 'world':
      return countryIdByName(name);
    case 'body':
      return bodyPartByName(map.layer, name);
    default:
      return stateIdByName(name);
  }
}

/** A country question opens on the whole world for this long, then zooms in. */
export const ZOOM_HOLD_MS = 700;
export const ZOOM_MS = 1000;
let zoomFrame = 0;

function stopZoom(): void {
  if (zoomFrame) cancelAnimationFrame(zoomFrame);
  zoomFrame = 0;
}

type View = readonly [number, number, number, number];
/**
 * The view `t` (0..1, eased) of the way from `a` to `b` (same aspect): the width shrinks at a steady
 * rate and the centre moves in step with it, so the zoom feels even.
 */
function zoomView(a: View, b: View, t: number): View {
  const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
  const w = a[2] * (b[2] / a[2]) ** e;
  const f = a[2] === b[2] ? e : (a[2] - w) / (a[2] - b[2]);
  const h = (w * a[3]) / a[2];
  const cx = a[0] + a[2] / 2 + (b[0] + b[2] / 2 - a[0] - a[2] / 2) * f;
  const cy = a[1] + a[3] / 2 + (b[1] + b[3] / 2 - a[1] - a[3] / 2) * f;
  return [cx - w / 2, cy - h / 2, w, h];
}

const canZoom = (): boolean =>
  typeof requestAnimationFrame === 'function' &&
  !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Runs a zoom: with `zoomAt` holds it at that point (0..1), else starts at 0 and steps it to 1,
 * after `ZOOM_HOLD_MS`, over `ZOOM_MS`.
 */
function runZoom(setZoom: (t: number) => void, zoomAt: number | undefined): void {
  if (zoomAt !== undefined) {
    setZoom(Math.max(0, zoomAt));
    return;
  }
  setZoom(0);
  let start: number | undefined;
  const step = (now: number): void => {
    // Timed from the first frame, on the frame clock itself.
    start ??= now;
    const t = Math.min(1, Math.max(0, (now - start - ZOOM_HOLD_MS) / ZOOM_MS));
    setZoom(t);
    zoomFrame = t < 1 ? requestAnimationFrame(step) : 0;
  };
  zoomFrame = requestAnimationFrame(step);
}

/** The kid drawing is drawn thin-outlined from afar; closer than this many units it gets the full outline. */
const BODY_FAR_WIDTH = 250;

/** A body question or miss: the card holds the kid, one part lit (or right green, wrong red). */
function showBody(
  box: HTMLDivElement,
  map: Extract<FactMap, { kind: 'body' }>,
  marks: { wrong?: string } | undefined,
  options: FactMapOptions,
): void {
  const own = BODY_SHAPES[map.part].view;
  if (marks) {
    const wrong = marks.wrong ? bodyPartByName(map.layer, marks.wrong) : undefined;
    const shown = { right: [map.part], wrong };
    const view = bodyMissView(map.part, wrong);
    const svg = drawBody(map.layer, shown, view, 'sg-factmap-svg');
    box.replaceChildren(svg);
    if (view !== 'whole') {
      const inset = drawBodyInset(shown, view, 'sg-factmap-inset');
      inset.classList.add(`is-${BODY_INSETS[view]}`, 'is-shown');
      box.appendChild(inset);
    }
    return;
  }
  const shown = { lit: map.part };
  const zoomAt = options.zoomAt ?? (canZoom() ? 0 : 1);
  const inset = drawBodyInset(shown, own, 'sg-factmap-inset');
  inset.classList.add(`is-${BODY_INSETS[own]}`);
  if (zoomAt >= 1 || own === 'whole') {
    box.replaceChildren(drawBody(map.layer, shown, own, 'sg-factmap-svg'), inset);
    inset.classList.add('is-shown');
    return;
  }
  const svg = drawBody(map.layer, shown, 'whole', 'sg-factmap-svg');
  box.replaceChildren(svg, inset);
  const ring = svg.querySelector<SVGCircleElement>('.sg-body-ring');
  const from = BODY_VIEWS.whole;
  const to = BODY_VIEWS[own];
  runZoom((t) => {
    const view = zoomView(from, to, t);
    svg.setAttribute('viewBox', view.map((n) => Math.round(n * 10) / 10).join(' '));
    svg.classList.toggle('is-far', view[2] >= BODY_FAR_WIDTH);
    if (t >= 1) {
      inset.classList.add('is-shown');
      ring?.classList.add('is-gone');
    }
  }, options.zoomAt);
}

export interface FactMapOptions {
  /** Dev (map lab): hold a country question's zoom at this point, 0 (whole world) to 1. */
  zoomAt?: number;
}

/**
 * Shows the big map for a fact with `map`; returns false (and hides it) for any other fact. With
 * `marks` it is a miss: the right state green and `marks.wrong` (a state name, if any) red. A
 * country also gets a small world map in a corner; a country question (no `marks`) first shows
 * the whole world for `ZOOM_HOLD_MS`, then zooms to the continent over `ZOOM_MS`.
 *
 * A fact with `play` (baseball) and no `marks` shows the play card instead (`src/shared/plays/`)
 * and returns its result; every other call hides the play card first. A play miss has no map: the
 * miss card is made by `tapFlow`.
 *
 * It is also where a sight-word question gets its hear-again button (`src/shared/listen/`): a
 * question (no `marks`) shows it for a fact with `listen` and hides it for any other; a miss
 * (`marks`) hides it. This holds for a fact without `map` too.
 */
export function showFactMap(
  fact: Fact,
  marks?: { wrong?: string },
  options: FactMapOptions = {},
): boolean {
  if (marks) hideListenButton();
  else showListenButton(fact);
  stopZoom();
  if (fact.play && !marks) {
    overlay?.classList.remove('is-shown');
    return showPlayCard(fact);
  }
  hidePlayCard();
  if (!fact.map) {
    overlay?.classList.remove('is-shown');
    return false;
  }
  const map = fact.map;
  const box = ensureOverlay();
  box.classList.toggle('is-body', map.kind === 'body');
  if (map.kind === 'body') {
    showBody(box, map, marks, options);
  } else {
    const target = mapTarget(map);
    const wrong = marks?.wrong ? wrongTarget(map, marks.wrong) : undefined;
    const shown: MapMarks = marks ? { right: target, wrong } : { lit: target };
    if (map.kind === 'world') {
      const zoomAt = options.zoomAt ?? (!marks && canZoom() ? 0 : 1);
      const svg = drawWorldMap(shown, map.continent, 'sg-factmap-svg', zoomAt < 1);
      const inset = drawWorldInset(shown, map.continent, 'sg-factmap-inset');
      inset.classList.add(`is-${WORLD_INSETS[map.country]}`);
      box.replaceChildren(svg, inset);
      if (zoomAt < 1) {
        // A ring on the country while the world is in view, even a big one, to find it from afar.
        let ring = svg.querySelector<SVGCircleElement>('.sg-map-ring');
        const keepRing = !!ring;
        if (!ring) {
          ring = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
          ring.setAttribute('class', 'sg-map-ring is-lit');
          ring.setAttribute('cx', String(WORLD_SHAPES[target].cx));
          ring.setAttribute('cy', String(WORLD_SHAPES[target].cy));
          svg.appendChild(ring);
        }
        const from = WHOLE_WORLD_VIEW;
        const to = CONTINENT_VIEWS[map.continent];
        runZoom((t) => {
          const view = zoomView(from, to, t);
          svg.setAttribute('viewBox', view.map((n) => Math.round(n * 10) / 10).join(' '));
          ring.setAttribute('r', String(ringRadius(view[2])));
          if (t >= 1) {
            inset.classList.add('is-shown');
            if (!keepRing) ring.classList.add('is-gone');
          }
        }, options.zoomAt);
      } else {
        inset.classList.add('is-shown');
      }
    } else {
      box.replaceChildren(drawUsMap(shown, 'sg-factmap-svg'));
    }
  }
  // Reflow so a map shown right after a hide still fades in.
  void box.offsetWidth;
  box.classList.add('is-shown');
  return true;
}

/** Fades it out (0.25 s), with the play card and the hear-again button; safe to call any time. */
export function hideFactMap(): void {
  stopZoom();
  hidePlayCard();
  hideListenButton();
  overlay?.classList.remove('is-shown');
}

/** A mini map plus the name, for preview chips and the results list. Null for a fact without `map`. */
export function factMapThumb(fact: Fact): HTMLElement | null {
  if (!fact.map) return null;
  const thumb = document.createElement('span');
  thumb.className = 'sg-mapthumb';
  const name = document.createElement('span');
  name.className = 'sg-mapthumb-name';
  name.textContent = fact.answer;
  thumb.append(drawFactMap(fact, { lit: mapTarget(fact.map) }, 'sg-mapthumb-svg')!, name);
  if (fact.map.kind === 'body' && fact.map.everyday) {
    const note = document.createElement('span');
    note.className = 'sg-mapthumb-note';
    note.textContent = fact.map.everyday;
    thumb.appendChild(note);
  }
  return thumb;
}
