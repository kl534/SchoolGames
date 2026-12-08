import { fillAnswers, lockAnswers, markAnswers } from '../../shared/answers';
import { onPress } from '../../shared/input';
import {
  fairwayOutlines,
  pathOf,
  shapeOutline,
  surfaceAt,
  type Hole,
  type Surface,
} from './course';
import { isPutt, reachFor, TURN_MAX, type Lie, type Plan, type Result, type XZ } from './shot';
import { ringColour } from './guide';
import { toParLabel, toParTone } from './rules';
import type { PlayBand } from './views';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  parent: HTMLElement,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  parent.appendChild(node);
  return node;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
function svg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
  parent: Element,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  parent.appendChild(node);
  return node;
}

export type BannerKind = 'miss' | 'info' | 'good';

/** One hole on the scorecard. */
export interface CardCell {
  /** The hole number shown (1 to 18). */
  n: number;
  par: number;
  /** Strokes so far on the current hole, the final score on a finished one, else null. */
  strokes: number | null;
  current: boolean;
}

export interface Bands {
  /** Free space on the aim view, between the HUD above and the controls. */
  aim: PlayBand;
  /** Free space while a question shows. */
  ask: PlayBand;
  /** Everything below the scorecard (the flight and the landing). */
  play: PlayBand;
}

export interface Chips {
  /** '7-iron · 112 yd', or 'Putter · 6 yd'. */
  club: string;
  /** What the ring is over. */
  surface: string;
  /** 'Pin 100 yd'. */
  pin: string;
}

export const SURFACE_NAMES: Record<Surface, string> = {
  fairway: 'Fairway',
  rough: 'Rough',
  sand: 'Sand',
  green: 'Green',
  water: 'Water!',
  tree: 'Trees',
};

/** Room kept under a miss card for the finger and caption that point at the green answer. */
const TAP_ROOM = 104;
const TAP_ROOM_BIG = 116;

export interface Hud {
  buttons: HTMLButtonElement[];
  hear: HTMLButtonElement;
  /** What the finger and caption that point at the green answer keep off. */
  avoid: readonly HTMLElement[];
  swing: HTMLButtonElement;
  nudgeLeft: HTMLButtonElement;
  nudgeRight: HTMLButtonElement;
  /** ▲ and ▼: the ring farther and shorter. */
  farther: HTMLButtonElement;
  shorter: HTMLButtonElement;
  /**
   * `cells` is the nine in play. `toPar`: strokes against par over the holes finished in the whole
   * round (the Total cell). `out`: the front nine against par, shown as an Out cell before the
   * holes on the back nine of a Full 18 (null elsewhere).
   */
  renderCard(cells: readonly CardCell[], toPar: number, out: number | null): void;
  /**
   * The big scorecard in the middle of the screen, for the end of the round: one nine as the strip
   * (grown), or, after `renderBigCard`, two rows.
   */
  setCardBig(big: boolean, total?: string): void;
  /** The end card of a Full 18: holes 1 to 9 and Out, holes 10 to 18 and In, then the total line. */
  renderBigCard(
    front: readonly CardCell[],
    back: readonly CardCell[],
    outRel: number,
    inRel: number,
  ): void;
  showCard(visible: boolean): void;
  renderChips(chips: Chips, putt: boolean): void;
  /** The corner map: the ball and, when `ring` is given, the ring (white, red over water, amber over sand). */
  renderMap(hole: Hole, ball: XZ, ring: { at: XZ; r: number; over: Surface } | null): void;
  showMap(visible: boolean): void;
  /** A finger dragged on the corner or big map: the world spot under it. */
  onMapPlace(cb: (p: XZ) => void): void;
  /** A tap on the corner map. */
  onMapTap(cb: () => void): void;
  /** Opens (or redraws) the big map: `rest` is where a perfect shot should stop. */
  showBigMap(hole: Hole, ball: XZ, plan: Plan, rest: Result, lie: Lie): void;
  hideBigMap(): void;
  readonly bigMapOpen: boolean;
  showControls(visible: boolean): void;
  setQuestion(text: string): void;
  setOptions(options: string[]): void;
  showQuestion(visible: boolean, keepAnswers?: boolean): void;
  setClock(left: number | null, urgent: boolean): void;
  lock(): void;
  mark(chosen: number, correct: number, right: boolean): void;
  showBanner(title: string, detail: string, kind: BannerKind, where: 'aim' | 'ask'): void;
  hideBanner(): void;
  /** `hold` keeps the pill up (no fade) until `hidePill`. */
  showPill(text: string, hold?: boolean): void;
  hidePill(): void;
  measureBands(): Bands;
  dispose(): void;
}

/** The strip of the world a map shows across the hole: the middle x and half the width, yards. */
export interface MapFrame {
  cx: number;
  half: number;
}

/** The map frame of a hole: the middle of its centre line's x range, 40 yd of room each side. */
export function mapFrame(hole: Hole): MapFrame {
  const known = mapFrames.get(hole);
  if (known) return known;
  const frame = measureFrame(hole);
  mapFrames.set(hole, frame);
  return frame;
}
const mapFrames = new WeakMap<Hole, MapFrame>();
function measureFrame(hole: Hole): MapFrame {
  let min = Infinity;
  let max = -Infinity;
  for (const p of pathOf(hole)) {
    min = Math.min(min, p.x);
    max = Math.max(max, p.x);
  }
  return { cx: (min + max) / 2, half: Math.max(60, (max - min) / 2 + 40) };
}

/** The part of the hole the big map shows, yards down the hole. */
export function bigMapSpan(hole: Hole, ballZ: number): { z0: number; z1: number } {
  return { z0: ballZ - 20, z1: Math.min(hole.length + 30, ballZ + 280) };
}

/** The matrix that draws world (x, z) on the big map: up the page, or (landscape) left to right. */
function bigMapMatrix(landscape: boolean, z0: number, z1: number, frame: MapFrame): string {
  const edge = frame.cx + frame.half;
  return landscape ? `matrix(0 -1 1 0 ${-z0} ${edge})` : `matrix(-1 0 0 -1 ${edge} ${z1})`;
}

/**
 * The world spot under a point (px, py) of the big map's picture, which fills `box` (px) and is
 * fitted inside it with its true proportions.
 */
export function bigMapWorld(
  landscape: boolean,
  span: { z0: number; z1: number },
  box: { w: number; h: number },
  px: number,
  py: number,
  frame: MapFrame,
): XZ {
  const vw = landscape ? span.z1 - span.z0 : frame.half * 2;
  const vh = landscape ? frame.half * 2 : span.z1 - span.z0;
  const edge = frame.cx + frame.half;
  const scale = Math.min(box.w / vw, box.h / vh);
  const ux = (px - (box.w - vw * scale) / 2) / scale;
  const uy = (py - (box.h - vh * scale) / 2) / scale;
  return landscape ? { x: edge - uy, z: ux + span.z0 } : { x: edge - ux, z: span.z1 - uy };
}

/** The corner map's world spot for a point (px, py) of its picture. */
export function cornerMapWorld(
  hole: Hole,
  box: { w: number; h: number },
  px: number,
  py: number,
): XZ {
  const { cx, half } = mapFrame(hole);
  return {
    x: cx + half - (px / Math.max(box.w, 1)) * 2 * half,
    z: hole.length * (1 - py / Math.max(box.h, 1)),
  };
}

/** A finger on the corner map moving more than this (px) drags the ring; a lift within it taps. */
const MAP_DRAG_PX = 6;
const MAP_TAP_PX = 10;
const MAP_TAP_MS = 300;

export function createHud(): Hud {
  const body = document.body;
  const landscape = () => window.matchMedia?.('(min-aspect-ratio: 6/5)').matches ?? false;

  // ---------- The scorecard ----------
  const card = el('div', 'fg-card', body);
  card.setAttribute('role', 'img');
  // The Out cell (the front nine against par) stands before the holes on a Full 18's back nine.
  const outCell = el('div', 'fg-f fg-tot fg-out', card);
  el('div', 'fg-fn', outCell).textContent = 'Out';
  const outScore = el('div', 'fg-s', outCell);
  outCell.hidden = true;
  const cells = Array.from({ length: 9 }, (_, i) => {
    const cell = el('div', 'fg-f', card);
    el('div', 'fg-fn', cell).textContent = String(i + 1);
    const par = el('div', 'fg-par', cell);
    const score = el('div', 'fg-s', cell);
    const n = cell.firstElementChild as HTMLElement;
    return { cell, n, par, score };
  });
  const totalCell = el('div', 'fg-f fg-tot', card);
  el('div', 'fg-fn', totalCell).innerHTML =
    '<span class="fg-tot-long">Total</span><span class="fg-tot-short">Tot</span>';
  const totalScore = el('div', 'fg-s', totalCell);
  const total = el('div', 'fg-total', card);
  // The two-row end card of a Full 18, built when it is first needed.
  let card2: HTMLDivElement | null = null;
  let total2: HTMLDivElement | null = null;
  let cardShown = true;
  let cardBig = false;
  let twoRows = false;
  const applyCard = () => {
    const two = cardBig && twoRows;
    card.classList.toggle('big', cardBig && !two);
    card.hidden = !cardShown || two;
    if (card2) card2.hidden = !cardShown || !two;
  };
  const toneOf = (rel: number, score: HTMLElement) => {
    score.textContent = toParLabel(rel);
    score.dataset.tone = toParTone(rel);
  };
  /** One hole's cell: its number, par and score. */
  const holeCell = (parent: HTMLElement, c: CardCell) => {
    const cell = el('div', 'fg-f', parent);
    el('div', 'fg-fn', cell).textContent = String(c.n);
    el('div', 'fg-par', cell).textContent = `Par ${c.par}`;
    el('div', 'fg-s', cell).textContent = c.strokes === null ? '' : String(c.strokes);
  };
  const sumCell = (parent: HTMLElement, label: string, rel: number, par: number) => {
    const cell = el('div', 'fg-f fg-tot', parent);
    el('div', 'fg-fn', cell).textContent = label;
    el('div', 'fg-par', cell).textContent = String(par);
    toneOf(rel, el('div', 'fg-s', cell));
  };

  // ---------- The hole map ----------
  const map = el('div', 'fg-map', body);
  map.setAttribute('role', 'img');
  map.setAttribute('aria-label', 'Map of the hole');
  const mapSvg = svg('svg', { class: 'fg-map-svg', preserveAspectRatio: 'none' }, map);
  // The corner map's size, kept up to date by an observer so placing the ring (many times a
  // second while a finger drags) never asks the page for a fresh layout.
  let mapBox = { width: 0, height: 0 };
  const mapSized =
    typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(([entry]) => {
          const size = entry.borderBoxSize?.[0];
          mapBox = size
            ? { width: size.inlineSize, height: size.blockSize }
            : { width: entry.contentRect.width, height: entry.contentRect.height };
          // Shown or resized: draw the dots round again at the new scale.
          if (lastMap) hudApi.renderMap(...lastMap);
        });
  mapSized?.observe(map, { box: 'border-box' });
  let lastMap: Parameters<Hud['renderMap']> | null = null;
  let mapHole: Hole | null = null;
  let mapLayer: SVGGElement | null = null;
  let ballDot: SVGEllipseElement | null = null;
  let aimLine: SVGLineElement | null = null;
  let ringShape: SVGEllipseElement | null = null;

  /** Draws the hole's ground and hazards into `g` (world units: x across, z down the hole). */
  const drawGround = (g: Element, h: Hole, x0: number, x1: number, z0: number, z1: number) => {
    svg('rect', { x: x0, y: z0, width: x1 - x0, height: z1 - z0, fill: '#4d8a3a' }, g);
    const polygon = (points: { x: number; z: number }[], fill: string) =>
      svg('polygon', { points: points.map((p) => `${p.x},${p.z}`).join(' '), fill }, g);
    for (const outline of fairwayOutlines(h)) polygon(outline, '#78c45a');
    // Water first, then the dry islands in it, then the green and the sand on top.
    for (const hz of h.hazards) if (hz.kind === 'water') polygon(shapeOutline(hz.at), '#3f8fe0');
    for (const hz of h.hazards) if (hz.island) polygon(shapeOutline(hz.island), '#4d8a3a');
    polygon(shapeOutline(h.green), '#a8e88a');
    for (const hz of h.hazards) if (hz.kind === 'sand') polygon(shapeOutline(hz.at), '#e8cf8f');
  };

  const buildMap = (h: Hole) => {
    mapHole = h;
    mapSvg.replaceChildren();
    const { cx, half } = mapFrame(h);
    mapSvg.setAttribute('viewBox', `${-(cx + half)} 0 ${half * 2} ${h.length}`);
    // Up the page is down the hole (flip z); screen-right is -x, as in the 3D view (flip x).
    const g = svg('g', { transform: `translate(0 ${h.length}) scale(-1 -1)` }, mapSvg);
    mapLayer = g;
    drawGround(g, h, cx - half, cx + half, 0, h.length);
    aimLine = svg(
      'line',
      {
        stroke: '#fff',
        'stroke-width': 2,
        'stroke-dasharray': '6 5',
        'vector-effect': 'non-scaling-stroke',
      },
      g,
    );
    svg('ellipse', { cx: h.pin.x, cy: h.pin.z, rx: 3.5, ry: 3.5, fill: '#ff3d3d' }, g);
    ringShape = svg(
      'ellipse',
      {
        fill: 'rgba(255,255,255,0.25)',
        stroke: '#fff',
        'stroke-width': 1.5,
        'vector-effect': 'non-scaling-stroke',
      },
      g,
    );
    ballDot = svg('ellipse', { rx: 4, ry: 4, fill: '#fff', stroke: '#222', 'stroke-width': 1 }, g);
  };

  // ---------- The aim controls ----------
  const controls = el('div', 'fg-controls', body);
  const chips = el('div', 'fg-chips', controls);
  const leftGroup = el('div', 'fg-chipcol fg-chipleft', chips);
  const pinChip = el('div', 'fg-chip fg-pin', leftGroup);
  const clubGroup = el('div', 'fg-chipcol', chips);
  const clubChip = el('div', 'fg-chip fg-club', clubGroup);
  const lieChip = el('div', 'fg-chip fg-lie', clubGroup);
  const distGroup = el('div', 'fg-dist', chips);
  const farther = el('button', 'fg-nudge fg-farther', distGroup);
  farther.type = 'button';
  farther.textContent = '▲';
  farther.setAttribute('aria-label', 'Farther');
  const shorter = el('button', 'fg-nudge fg-shorter', distGroup);
  shorter.type = 'button';
  shorter.textContent = '▼';
  shorter.setAttribute('aria-label', 'Shorter');
  const row = el('div', 'fg-row', controls);
  const nudgeLeft = el('button', 'fg-nudge fg-left', row);
  nudgeLeft.type = 'button';
  nudgeLeft.textContent = '◀';
  nudgeLeft.setAttribute('aria-label', 'Aim left');
  const swing = el('button', 'fg-swing', row);
  swing.type = 'button';
  swing.textContent = 'Swing!';
  const nudgeRight = el('button', 'fg-nudge fg-right', row);
  nudgeRight.type = 'button';
  nudgeRight.textContent = '▶';
  nudgeRight.setAttribute('aria-label', 'Aim right');

  // ---------- The question ----------
  const q = el('div', 'fg-q', body);
  q.setAttribute('aria-live', 'polite');
  const qText = el('span', 'fg-q-text', q);
  const hear = el('button', 'fg-hear', q);
  hear.type = 'button';
  hear.textContent = '🔊';
  hear.setAttribute('aria-label', 'Hear the question');
  const clock = el('div', 'fg-clock', q);
  clock.setAttribute('role', 'timer');
  clock.setAttribute('aria-label', 'Time left');
  const clockFill = el('i', '', clock);
  const answers = el('div', 'fg-answers', body);
  const buttons = Array.from({ length: 4 }, () => {
    const button = el('button', 'fg-answer', answers);
    button.type = 'button';
    return button;
  });
  q.hidden = true;
  answers.hidden = true;
  controls.hidden = true;
  map.hidden = true;

  // ---------- Messages ----------
  const banner = el('div', 'fg-banner', body);
  banner.setAttribute('role', 'status');
  const bannerTitle = el('div', 'fg-banner-title', banner);
  const bannerDetail = el('div', 'fg-banner-detail', banner);
  banner.hidden = true;
  const pill = el('div', 'fg-pill', body);
  pill.setAttribute('role', 'status');
  pill.hidden = true;

  // ---------- The corner map's finger ----------
  let placeCb: ((p: XZ) => void) | null = null;
  let tapCb: (() => void) | null = null;
  let finger: { id: number; x: number; y: number; at: number; dragging: boolean } | null = null;
  const cornerPoint = (e: PointerEvent): XZ | null => {
    const box = mapSvg.getBoundingClientRect();
    if (!mapHole || !box.width) return null;
    return cornerMapWorld(
      mapHole,
      { w: box.width, h: box.height },
      e.clientX - box.left,
      e.clientY - box.top,
    );
  };
  map.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (finger || !e.isPrimary) return;
    finger = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, dragging: false };
    map.setPointerCapture?.(e.pointerId);
  });
  map.addEventListener('pointermove', (e) => {
    e.stopPropagation();
    if (!finger || finger.id !== e.pointerId) return;
    if (!finger.dragging && Math.hypot(e.clientX - finger.x, e.clientY - finger.y) > MAP_DRAG_PX) {
      finger.dragging = true;
    }
    const p = finger.dragging ? cornerPoint(e) : null;
    if (p) placeCb?.(p);
  });
  const mapUp = (e: PointerEvent) => {
    e.stopPropagation();
    if (!finger || finger.id !== e.pointerId) return;
    const tap =
      !finger.dragging &&
      Math.hypot(e.clientX - finger.x, e.clientY - finger.y) <= MAP_TAP_PX &&
      e.timeStamp - finger.at <= MAP_TAP_MS;
    finger = null;
    if (tap && e.type === 'pointerup') tapCb?.();
  };
  map.addEventListener('pointerup', mapUp);
  map.addEventListener('pointercancel', mapUp);

  // ---------- The big map ----------
  const big = el('div', 'fg-bigmap', body);
  big.hidden = true;
  const bigPanel = el('div', 'fg-bigmap-panel', big);
  const bigSvg = svg(
    'svg',
    { class: 'fg-bigmap-svg', preserveAspectRatio: 'xMidYMid meet' },
    bigPanel,
  );
  const bigDone = el('button', 'fg-bigmap-done', bigPanel);
  bigDone.type = 'button';
  bigDone.textContent = 'Done';
  let bigSpan = { z0: 0, z1: 100 };
  let bigFrame: MapFrame = { cx: 0, half: 60 };
  let bigLandscape = false;
  const closeBig = () => {
    big.hidden = true;
    controls.style.visibility = '';
  };
  const bigPoint = (e: PointerEvent): XZ => {
    const box = bigSvg.getBoundingClientRect();
    return bigMapWorld(
      bigLandscape,
      bigSpan,
      { w: box.width, h: box.height },
      e.clientX - box.left,
      e.clientY - box.top,
      bigFrame,
    );
  };
  let bigFinger: number | null = null;
  big.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (e.target === big) {
      closeBig();
      return;
    }
    if ((e.target as Element).closest('.fg-bigmap-done') || bigFinger !== null) return;
    bigFinger = e.pointerId;
    bigPanel.setPointerCapture?.(e.pointerId);
    placeCb?.(bigPoint(e));
  });
  big.addEventListener('pointermove', (e) => {
    e.stopPropagation();
    if (bigFinger === e.pointerId) placeCb?.(bigPoint(e));
  });
  const bigUp = (e: PointerEvent) => {
    e.stopPropagation();
    if (bigFinger === e.pointerId) bigFinger = null;
  };
  big.addEventListener('pointerup', bigUp);
  big.addEventListener('pointercancel', bigUp);
  const unpressDone = onPress(bigDone, closeBig);

  /** What the still part of the big map was drawn for; the ring, line and tail redraw alone. */
  let bigKey = '';
  let bigHole: Hole | null = null;
  let bigLive: SVGGElement | null = null;
  const renderBig = (h: Hole, ball: XZ, plan: Plan, rest: Result, lie: Lie) => {
    const wide = landscape();
    const span = bigMapSpan(h, ball.z);
    const key = `${ball.x},${ball.z},${lie},${wide},${span.z0},${span.z1}`;
    if (h !== bigHole || key !== bigKey || !bigLive) {
      bigHole = h;
      bigKey = key;
      bigLive = drawBigStill(h, ball, lie, wide, span);
    }
    drawBigLive(bigLive, h, ball, plan, rest);
  };

  /** The ground, trees, pin, reach arc and ball; returns the empty group for the live part. */
  const drawBigStill = (
    h: Hole,
    ball: XZ,
    lie: Lie,
    wide: boolean,
    span: { z0: number; z1: number },
  ): SVGGElement => {
    bigLandscape = wide;
    bigSpan = span;
    const { z0, z1 } = bigSpan;
    bigFrame = mapFrame(h);
    const { cx, half } = bigFrame;
    bigSvg.replaceChildren();
    bigSvg.setAttribute(
      'viewBox',
      bigLandscape ? `0 0 ${z1 - z0} ${half * 2}` : `0 0 ${half * 2} ${z1 - z0}`,
    );
    // Nothing is drawn outside the part of the hole the map shows.
    const clip = svg('clipPath', { id: 'fg-bigmap-clip', clipPathUnits: 'userSpaceOnUse' }, bigSvg);
    const g = svg(
      'g',
      {
        transform: bigMapMatrix(bigLandscape, z0, z1, bigFrame),
        'clip-path': 'url(#fg-bigmap-clip)',
      },
      bigSvg,
    );
    svg('rect', { x: cx - half, y: z0, width: half * 2, height: z1 - z0 }, clip);
    drawGround(g, h, cx - half, cx + half, z0, z1);
    for (const tr of h.trees) svg('circle', { cx: tr.x, cy: tr.z, r: tr.r, fill: '#1f5a2a' }, g);
    svg('circle', { cx: h.pin.x, cy: h.pin.z, r: 1.6, fill: '#ff3d3d' }, g);
    // How far this lie reaches, and the half turn either side of the pin.
    const reach = reachFor(lie);
    const base = Math.atan2(h.pin.x - ball.x, h.pin.z - ball.z);
    const arc: string[] = [];
    for (let i = 0; i <= 36; i++) {
      const a = base + ((i / 36) * 2 - 1) * ((TURN_MAX * Math.PI) / 180);
      arc.push(`${ball.x + reach * Math.sin(a)},${ball.z + reach * Math.cos(a)}`);
    }
    svg(
      'polyline',
      {
        points: arc.join(' '),
        fill: 'none',
        stroke: 'rgba(255,255,255,0.55)',
        'stroke-width': 0.8,
      },
      g,
    );
    const live = svg('g', {}, g);
    svg(
      'circle',
      { cx: ball.x, cy: ball.z, r: 2, fill: '#fff', stroke: '#222', 'stroke-width': 0.6 },
      g,
    );
    return live;
  };

  /** The ring, the dotted line to it and the tail to where the ball should stop. */
  const drawBigLive = (live: SVGGElement, h: Hole, ball: XZ, plan: Plan, rest: Result) => {
    live.replaceChildren();
    const over = surfaceAt(h, plan.landing.x, plan.landing.z);
    const colour = `#${ringColour(over).toString(16).padStart(6, '0')}`;
    svg(
      'line',
      {
        x1: ball.x,
        y1: ball.z,
        x2: plan.landing.x,
        y2: plan.landing.z,
        stroke: '#fff',
        'stroke-width': 0.8,
        'stroke-dasharray': '2 2',
      },
      live,
    );
    svg(
      'circle',
      {
        cx: plan.landing.x,
        cy: plan.landing.z,
        r: plan.ringR,
        fill: 'rgba(255,255,255,0.25)',
        stroke: colour,
        'stroke-width': 1.2,
      },
      live,
    );
    const stop =
      rest.kind === 'rest' && rest.tree === undefined
        ? rest.at
        : rest.kind === 'water'
          ? rest.splash
          : null;
    if (
      stop &&
      !isPutt(plan) &&
      Math.hypot(stop.x - plan.landing.x, stop.z - plan.landing.z) >= 0.5
    ) {
      const bad = rest.kind === 'water' || (rest.kind === 'rest' && rest.surface === 'sand');
      const tint = bad ? '#ff4b4b' : '#fff';
      svg(
        'line',
        {
          x1: plan.landing.x,
          y1: plan.landing.z,
          x2: stop.x,
          y2: stop.z,
          stroke: tint,
          'stroke-width': 1,
          'stroke-dasharray': '1 2',
        },
        live,
      );
      svg(
        'circle',
        { cx: stop.x, cy: stop.z, r: 1.6, fill: 'none', stroke: tint, 'stroke-width': 0.9 },
        live,
      );
    }
  };

  let options: string[] = [];
  const rectOf = (node: HTMLElement) => node.getBoundingClientRect();

  const place = () => {
    const bottom = card.getBoundingClientRect().bottom;
    document.documentElement.style.setProperty('--fg-card-bottom', `${bottom}px`);
  };

  const hudApi: Hud = {
    buttons,
    hear,
    avoid: [card, map, q, banner],
    swing,
    nudgeLeft,
    nudgeRight,
    farther,
    shorter,

    renderCard(next, toPar, out) {
      outCell.hidden = out === null;
      card.classList.toggle('out', out !== null);
      if (out !== null) toneOf(out, outScore);
      next.forEach((c, i) => {
        const f = cells[i];
        f.n.textContent = String(c.n);
        f.par.textContent = `Par ${c.par}`;
        f.score.textContent = c.strokes === null ? '' : String(c.strokes);
        f.cell.classList.toggle('cur', c.current);
      });
      // The whole round: the front nine behind an Out cell counts too.
      const played =
        next.filter((c) => c.strokes !== null && !c.current).length + (out === null ? 0 : 9);
      totalScore.textContent = toParLabel(toPar);
      totalScore.dataset.tone = toParTone(toPar);
      const standing =
        toPar === 0 ? 'level par' : `${Math.abs(toPar)} ${toPar < 0 ? 'under' : 'over'} par`;
      card.setAttribute('aria-label', `Scorecard, ${played} holes played, ${standing}`);
      place();
    },
    setCardBig(big, text = '') {
      cardBig = big;
      if (!big) twoRows = false;
      total.textContent = text;
      if (total2) total2.textContent = text;
      applyCard();
      place();
    },
    renderBigCard(front, back, outRel, inRel) {
      card2?.remove();
      card2 = el('div', 'fg-card fg-big2', body);
      card2.setAttribute('role', 'img');
      const par = (cs: readonly CardCell[]) => cs.reduce((n, c) => n + c.par, 0);
      front.forEach((c) => holeCell(card2!, c));
      sumCell(card2, 'Out', outRel, par(front));
      back.forEach((c) => holeCell(card2!, c));
      sumCell(card2, 'In', inRel, par(back));
      total2 = el('div', 'fg-total', card2);
      total2.textContent = total.textContent;
      const rel = outRel + inRel;
      card2.setAttribute(
        'aria-label',
        `Scorecard, 18 holes played, ${rel === 0 ? 'level par' : `${Math.abs(rel)} ${rel < 0 ? 'under' : 'over'} par`}`,
      );
      twoRows = true;
      applyCard();
    },
    showCard(visible) {
      cardShown = visible;
      applyCard();
    },

    renderChips(next, putt) {
      clubChip.textContent = next.club;
      lieChip.textContent = next.surface;
      pinChip.textContent = next.pin;
      swing.textContent = putt ? 'Putt!' : 'Swing!';
      swing.setAttribute('aria-label', putt ? 'Putt' : 'Swing');
      lieChip.dataset.surface = next.surface;
    },
    renderMap(h, ball, ring) {
      lastMap = [h, ball, ring];
      if (mapHole !== h) buildMap(h);
      if (!mapLayer || !ballDot || !aimLine || !ringShape) return;
      const box = mapSized ? mapBox : map.getBoundingClientRect();
      const sx = (box.width || 84) / (mapFrame(h).half * 2);
      const sy = (box.height || 150) / h.length;
      ballDot.setAttribute('cx', String(ball.x));
      ballDot.setAttribute('cy', String(ball.z));
      ballDot.setAttribute('rx', String(4));
      ballDot.setAttribute('ry', String((4 * sx) / sy));
      if (ring) {
        aimLine.setAttribute('x1', String(ball.x));
        aimLine.setAttribute('y1', String(ball.z));
        aimLine.setAttribute('x2', String(ring.at.x));
        aimLine.setAttribute('y2', String(ring.at.z));
        aimLine.style.display = '';
        // A circle at the ring's true size, though never smaller than a few pixels.
        const rx = Math.max(ring.r, 3 / sx);
        const colour = `#${ringColour(ring.over).toString(16).padStart(6, '0')}`;
        ringShape.setAttribute('cx', String(ring.at.x));
        ringShape.setAttribute('cy', String(ring.at.z));
        ringShape.setAttribute('rx', String(rx));
        ringShape.setAttribute('ry', String((rx * sx) / sy));
        ringShape.setAttribute('stroke', colour);
        ringShape.style.display = '';
      } else {
        aimLine.style.display = 'none';
        ringShape.style.display = 'none';
      }
    },
    showMap(visible) {
      map.hidden = !visible;
    },
    onMapPlace(cb) {
      placeCb = cb;
    },
    onMapTap(cb) {
      tapCb = cb;
    },
    showBigMap(h, ball, plan, rest, lie) {
      big.hidden = false;
      controls.style.visibility = 'hidden';
      renderBig(h, ball, plan, rest, lie);
    },
    hideBigMap: closeBig,
    get bigMapOpen() {
      return !big.hidden;
    },
    showControls(visible) {
      controls.hidden = !visible;
    },

    setQuestion(text) {
      qText.textContent = text;
    },
    setOptions(next) {
      options = next;
      fillAnswers(buttons, next, 'fg-answer');
    },
    showQuestion(visible, keepAnswers = false) {
      q.hidden = !visible;
      answers.hidden = !visible && !keepAnswers;
      buttons.forEach((b, i) => (b.hidden = options[i] === undefined));
      if (!visible) clock.classList.remove('on', 'urgent');
    },
    setClock(left, urgent) {
      clock.classList.toggle('on', left !== null);
      clock.classList.toggle('urgent', urgent);
      // Slid left inside the clipped track (no layout: only the compositor redraws it).
      const gone = left === null ? 0 : 1 - Math.max(0, Math.min(1, left));
      clockFill.style.transform = `translateX(${-gone * 100}%)`;
    },
    lock() {
      lockAnswers(buttons);
    },
    mark(chosen, correct, right) {
      markAnswers(buttons, chosen, correct, right);
    },

    showBanner(title, detail, kind, where) {
      bannerTitle.textContent = title;
      bannerDetail.textContent = detail;
      bannerDetail.hidden = !detail;
      banner.className = `fg-banner ${kind}`;
      banner.hidden = false;
      const viewH = window.innerHeight;
      const viewW = window.innerWidth;
      const wide = landscape();
      let anchor: number;
      let centre = viewW / 2;
      if (where === 'ask' && !answers.hidden) {
        anchor = wide ? viewH - 12 : rectOf(answers).top;
        if (wide) centre = (rectOf(answers).right + viewW) / 2;
      } else {
        const wasHidden = controls.hidden;
        controls.hidden = false;
        const box = rectOf(controls);
        controls.hidden = wasHidden;
        anchor = wide ? viewH - 12 : box.top;
        if (wide) centre = (box.left + 0) / 2;
      }
      const big = Math.min(viewW, viewH) >= 520;
      const room = kind === 'miss' && where === 'ask' ? (big ? TAP_ROOM_BIG : TAP_ROOM) : 0;
      banner.style.bottom = `${Math.max(viewH - anchor + 8 + room, 8)}px`;
      banner.style.left = `${centre}px`;
    },
    hideBanner() {
      banner.hidden = true;
    },
    showPill(text, hold = false) {
      pill.textContent = text;
      pill.hidden = false;
      pill.classList.remove('on', 'hold');
      void pill.offsetWidth;
      pill.classList.add('on');
      if (hold) pill.classList.add('hold');
      pill.style.top = `${card.getBoundingClientRect().bottom + 8 + 12}px`;
    },
    hidePill() {
      pill.hidden = true;
      pill.classList.remove('on', 'hold');
    },

    measureBands() {
      place();
      const keep = { q: q.hidden, a: answers.hidden, c: controls.hidden, m: map.hidden };
      q.hidden = false;
      answers.hidden = false;
      controls.hidden = false;
      const cardBottom = card.getBoundingClientRect().bottom;
      const viewH = window.innerHeight;
      const viewW = window.innerWidth;
      const wide = landscape();
      const measured: Bands = wide
        ? {
            aim: {
              top: cardBottom + 8,
              bottom: viewH - 12,
              left: 0,
              right: rectOf(controls).left - 8,
            },
            ask: {
              top: cardBottom + 8,
              bottom: viewH - 12,
              left: rectOf(q).right + 8,
              right: viewW,
            },
            play: { top: cardBottom + 8, bottom: viewH - 12 },
          }
        : {
            aim: { top: cardBottom + 8, bottom: rectOf(controls).top - 8 },
            ask: { top: rectOf(q).bottom + 8, bottom: rectOf(answers).top - 8 },
            play: { top: cardBottom + 8, bottom: viewH - 12 },
          };
      q.hidden = keep.q;
      answers.hidden = keep.a;
      controls.hidden = keep.c;
      map.hidden = keep.m;
      return measured;
    },
    dispose() {
      unpressDone();
      mapSized?.disconnect();
      for (const node of [
        card,
        ...(card2 ? [card2] : []),
        map,
        big,
        controls,
        q,
        answers,
        banner,
        pill,
      ])
        node.remove();
    },
  };
  return hudApi;
}
