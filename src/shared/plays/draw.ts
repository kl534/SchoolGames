import type { Fielder, PlayDiagram, Spot } from '../topics/types';
import {
  arrowHead,
  basePath,
  FENCE_RADIUS,
  FOUL_LEFT,
  FOUL_RIGHT,
  SPOT_XY,
  VIEW_HEIGHT,
  VIEW_WIDTH,
} from './geometry';

const NS = 'http://www.w3.org/2000/svg';
const GREEN = '#5cf2b0';
const YELLOW = '#ffd23f';

/** The nine fielders, at home in the order they are drawn. */
export const FIELDERS: readonly Fielder[] = ['LF', 'CF', 'RF', '3B', 'SS', '2B', '1B', 'P', 'C'];

function el(
  name: string,
  attrs: Record<string, string | number> = {},
  parent?: Element,
): SVGElement {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  parent?.appendChild(node);
  return node;
}

/** The point `gap` before `to` on the way from `from` (the two when they are closer than that). */
function pullBack(from: [number, number], to: [number, number], gap: number): [number, number] {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  if (length <= gap) return to;
  const f = (length - gap) / length;
  return [from[0] + (to[0] - from[0]) * f, from[1] + (to[1] - from[1]) * f];
}

const fmt = (n: number): string => String(Math.round(n * 10) / 10);
const pts = (points: [number, number][]): string =>
  points.map((p) => p.map(fmt).join(',')).join(' ');

let uid = 0;

const SECTOR = `M 200 270 L ${FOUL_LEFT.join(' ')} A ${FENCE_RADIUS} ${FENCE_RADIUS} 0 0 1 ${FOUL_RIGHT.join(' ')} Z`;

/** The batted ball's path from home plate: dashed straight for a ground ball or bunt, a bow for a fly. */
function hitPath(kind: NonNullable<PlayDiagram['hit']>['kind'], to: [number, number]): SVGElement {
  const from = SPOT_XY.home;
  const base = { fill: 'none', stroke: 'rgba(255,255,255,0.8)', 'stroke-width': 2 };
  if (kind === 'fly' || kind === 'pop') {
    const mx = (from[0] + to[0]) / 2;
    const my = (from[1] + to[1]) / 2;
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const length = Math.hypot(dx, dy) || 1;
    // Bow it up (towards smaller y) by 30 % of its length.
    let nx = -dy / length;
    let ny = dx / length;
    if (ny > 0) {
      nx = -nx;
      ny = -ny;
    }
    const bow = length * 0.3;
    return el('path', {
      ...base,
      d: `M ${from.join(' ')} Q ${fmt(mx + nx * bow * 2)} ${fmt(my + ny * bow * 2)} ${to.join(' ')}`,
      class: 'sg-play-hit',
    });
  }
  return el('line', {
    ...base,
    x1: from[0],
    y1: from[1],
    x2: to[0],
    y2: to[1],
    ...(kind === 'ground' || kind === 'bunt' ? { 'stroke-dasharray': '6 5' } : {}),
    class: 'sg-play-hit',
  });
}

function arrow(
  parent: Element,
  from: [number, number],
  to: [number, number],
  dash?: string,
): SVGElement {
  const group = el('g', { class: 'sg-play-arrow sg-play-green' }, parent);
  el(
    'line',
    {
      x1: from[0],
      y1: from[1],
      x2: to[0],
      y2: to[1],
      stroke: GREEN,
      'stroke-width': 3.5,
      'stroke-linecap': 'round',
      ...(dash ? { 'stroke-dasharray': dash } : {}),
    },
    group,
  );
  el('polygon', { points: pts(arrowHead(from, to, 11)), fill: GREEN }, group);
  return group;
}

/** A dotted green path along the base lines, with a head at the end. */
function runArrow(parent: Element, a: Spot, b: Spot): void {
  const path = basePath(a, b);
  const group = el('g', { class: 'sg-play-arrow sg-play-green sg-play-run' }, parent);
  el(
    'polyline',
    {
      points: pts(path),
      fill: 'none',
      stroke: GREEN,
      'stroke-width': 3.5,
      'stroke-dasharray': '2 6',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    },
    group,
  );
  const last = path[path.length - 1];
  const before = path[path.length - 2] ?? last;
  el('polygon', { points: pts(arrowHead(before, last, 11)), fill: GREEN }, group);
}

/**
 * Draws the field for a play: grass, dirt, bases, the nine fielders, the runners, the batted ball,
 * and the outs and count. In `answer` mode the right play (`show`) is drawn over it in green.
 */
export function drawDiamond(
  diagram: PlayDiagram,
  mode: 'question' | 'answer',
  className: string,
): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`);
  svg.setAttribute('class', className);
  svg.setAttribute('role', 'img');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  const id = `sg-play-clip-${++uid}`;

  const defs = el('defs', {}, svg);
  const clip = el('clipPath', { id }, defs);
  el('path', { d: SECTOR }, clip);

  // Grass, foul ground under fair ground, then the infield dirt.
  el(
    'rect',
    { width: VIEW_WIDTH, height: VIEW_HEIGHT, fill: '#25622e', class: 'sg-play-foul' },
    svg,
  );
  el('path', { d: SECTOR, fill: '#2f7d3a', class: 'sg-play-fair' }, svg);
  const dirt = el('g', { 'clip-path': `url(#${id})` }, svg);
  el('circle', { cx: 200, cy: 205, r: 78, fill: '#b5835a', class: 'sg-play-dirt' }, dirt);
  el('circle', { cx: SPOT_XY.P[0], cy: SPOT_XY.P[1], r: 10, fill: '#c4946a' }, svg);
  el(
    'path',
    {
      d: `M 200 270 L ${FOUL_LEFT.join(' ')} A ${FENCE_RADIUS} ${FENCE_RADIUS} 0 0 1 ${FOUL_RIGHT.join(' ')} Z`,
      fill: 'none',
      stroke: '#fff',
      'stroke-width': 2,
      'stroke-linejoin': 'round',
    },
    svg,
  );

  // Bases.
  for (const base of ['first', 'second', 'third'] as const) {
    const [x, y] = SPOT_XY[base];
    el(
      'rect',
      {
        x: x - 4.5,
        y: y - 4.5,
        width: 9,
        height: 9,
        fill: '#fff',
        transform: `rotate(45 ${x} ${y})`,
        class: 'sg-play-base',
      },
      svg,
    );
  }
  const [hx, hy] = SPOT_XY.home;
  el(
    'polygon',
    {
      points: `${hx - 6},${hy - 6} ${hx + 6},${hy - 6} ${hx + 6},${hy} ${hx},${hy + 6} ${hx - 6},${hy}`,
      fill: '#fff',
      class: 'sg-play-base sg-play-home',
    },
    svg,
  );

  // The batted ball's path goes under the players.
  const hit = diagram.hit;
  // A ball hit to a fielder stops at the edge of his dot, so the letter stays readable.
  const landing = hit
    ? FIELDERS.includes(hit.to as Fielder)
      ? pullBack(SPOT_XY.home, SPOT_XY[hit.to], 17)
      : SPOT_XY[hit.to]
    : null;
  if (hit && landing) svg.appendChild(hitPath(hit.kind, landing));

  // Fielders; in answer mode the ones that move are drawn at their target, green.
  const moves = new Map(mode === 'answer' ? (diagram.show?.moves ?? []) : []);
  const lit = new Set<Fielder>(mode === 'question' ? (diagram.lit ?? []) : []);
  const tag = (
    fielder: Fielder,
    at: [number, number],
    extra: string,
    fill: string,
    ink: string,
  ) => {
    const group = el('g', { class: `sg-play-fielder ${extra}`.trim() }, svg);
    el(
      'circle',
      { cx: at[0], cy: at[1], r: 12.5, fill, stroke: '#fff', 'stroke-width': 1.5 },
      group,
    );
    const text = el(
      'text',
      {
        x: at[0],
        y: at[1],
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
        'font-size': 12,
        'font-weight': 700,
        'font-family': 'system-ui, sans-serif',
        fill: ink,
      },
      group,
    );
    text.textContent = fielder;
  };
  for (const fielder of FIELDERS) {
    const target = moves.get(fielder);
    if (target) {
      tag(fielder, SPOT_XY[target], 'is-moved', GREEN, '#0b2a1c');
    } else if (lit.has(fielder)) {
      tag(fielder, SPOT_XY[fielder], 'is-lit', YELLOW, '#1b2340');
    } else {
      tag(fielder, SPOT_XY[fielder], '', '#1e3a8a', '#fff');
    }
  }

  // Runners, 8 px apart when two share a spot.
  const seen = new Map<Spot, number>();
  for (const spot of diagram.runners ?? []) {
    const n = seen.get(spot) ?? 0;
    seen.set(spot, n + 1);
    const total = (diagram.runners ?? []).filter((s) => s === spot).length;
    const [x, y] = SPOT_XY[spot];
    const dx = total > 1 ? (n - (total - 1) / 2) * 8 : 0;
    el(
      'circle',
      {
        cx: x + dx,
        cy: y,
        r: 9,
        fill: '#ef4444',
        stroke: '#fff',
        'stroke-width': 2,
        class: 'sg-play-runner',
      },
      svg,
    );
  }

  if (hit && landing) {
    const [bx, by] = landing;
    el(
      'circle',
      {
        cx: bx,
        cy: by,
        r: 4.5,
        fill: '#fff',
        stroke: '#1b2340',
        'stroke-width': 1,
        class: 'sg-play-ball',
      },
      svg,
    );
  }

  // Scoreboard.
  if (diagram.outs !== undefined) {
    const label = el(
      'text',
      {
        x: 8,
        y: 18,
        'font-size': 13,
        'font-weight': 800,
        'font-family': 'system-ui, sans-serif',
        fill: '#fff',
      },
      svg,
    );
    label.textContent = 'OUTS';
    for (let i = 0; i < 2; i++) {
      el(
        'circle',
        {
          cx: 62 + i * 18,
          cy: 14,
          r: 6,
          fill: i < diagram.outs ? YELLOW : 'none',
          stroke: i < diagram.outs ? YELLOW : '#fff',
          'stroke-width': 1.5,
          class: i < diagram.outs ? 'sg-play-out is-out' : 'sg-play-out',
        },
        svg,
      );
    }
  }
  if (diagram.count) {
    const text = el(
      'text',
      {
        x: VIEW_WIDTH - 8,
        y: 20,
        'text-anchor': 'end',
        'font-size': 16,
        'font-weight': 800,
        'font-family': 'system-ui, sans-serif',
        fill: '#fff',
        'xml:space': 'preserve',
        style: 'white-space: pre',
        class: 'sg-play-count',
      },
      svg,
    );
    text.textContent = `B ${diagram.count[0]}  S ${diagram.count[1]}`;
  }

  // The right play, in green, on top.
  const show = mode === 'answer' ? diagram.show : undefined;
  if (show) {
    // Arrows start and stop at the edge of a player's dot, so the letters stay readable.
    const dots = new Set<Spot>([...FIELDERS, ...(show.moves ?? []).map(([, target]) => target)]);
    const trimmed = (a: Spot, b: Spot): [[number, number], [number, number]] => {
      const from = SPOT_XY[a];
      const to = SPOT_XY[b];
      return [
        dots.has(a) ? pullBack(to, from, 14) : from,
        dots.has(b) ? pullBack(from, to, 14) : pullBack(from, to, 6),
      ];
    };
    for (const [a, b] of show.throws ?? []) arrow(svg, ...trimmed(a, b));
    for (const [fielder, target] of show.moves ?? []) {
      const [from, to] = [SPOT_XY[fielder], SPOT_XY[target]];
      arrow(svg, pullBack(to, from, 14), pullBack(from, to, 14), '7 6');
    }
    for (const [a, b] of show.runs ?? []) runArrow(svg, a, b);
    for (const spot of show.marks ?? []) {
      const [x, y] = SPOT_XY[spot];
      el(
        'circle',
        {
          cx: x,
          cy: y,
          r: 16,
          fill: 'none',
          stroke: GREEN,
          'stroke-width': 3.5,
          class: 'sg-play-ring sg-play-green',
        },
        svg,
      );
    }
  }
  return svg;
}
