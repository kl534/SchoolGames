import './body.css';
import {
  BODY_SHAPES,
  BODY_VIEWS,
  EXTRA_BONES,
  KID,
  type BodyLayer,
  type BodyViewId,
} from './body-data';

export interface BodyMarks {
  /** The part asked. */
  lit?: string;
  /** The right parts, after a miss. */
  right?: readonly string[];
  /** The wrong part that was picked. */
  wrong?: string;
}

/** Rings only help on a part this small (ring radius in the 400 x 400 space). */
export const RING_MAX = 26;

/** The corner of the card for the small whole kid: the one clear of every part asked in that view. */
export const BODY_INSETS: Record<BodyViewId, 'top-left' | 'bottom-left'> = {
  whole: 'top-left',
  head: 'top-left',
  chest: 'bottom-left',
  belly: 'bottom-left',
  torso: 'bottom-left',
  arm: 'top-left',
  hand: 'top-left',
  leg: 'bottom-left',
  foot: 'top-left',
};

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  className: string,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  if (className) node.setAttribute('class', className);
  return node;
}

function pathEl(d: string, className: string): SVGPathElement {
  const node = svgEl('path', className);
  node.setAttribute('d', d);
  return node;
}

/** The part id for a shown name ('Femur' -> 'femur', 'Small intestine' -> 'small-intestine') in that layer. */
export function bodyPartByName(layer: BodyLayer, name: string): string | undefined {
  const id = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  return BODY_SHAPES[id]?.layer === layer ? id : undefined;
}

/** The view a miss is drawn in: the right part's own, unless the wrong part is elsewhere, then the whole kid. */
export function bodyMissView(right: string, wrong?: string): BodyViewId {
  const own = BODY_SHAPES[right]?.view ?? 'whole';
  const other = wrong ? BODY_SHAPES[wrong]?.view : undefined;
  return !other || other === own ? own : 'whole';
}

const viewBox = (view: BodyViewId): string => BODY_VIEWS[view].join(' ');

/** The body behind everything: limbs, torso, hands and feet with an edge, then shorts, ears and head. */
function appendKid(svg: SVGSVGElement, silhouette = false): void {
  for (const [cls, extra] of [
    ['sg-body-edge', 4],
    ['sg-body-skin', 0],
  ] as const) {
    const group = svgEl('g', cls);
    group.setAttribute('stroke-linecap', 'round');
    group.setAttribute('stroke-linejoin', 'round');
    group.setAttribute('stroke-width', String(extra || 0.01));
    for (const [d, width] of KID.limbs) {
      const limb = pathEl(d, '');
      limb.setAttribute('fill', 'none');
      limb.setAttribute('stroke-width', String(width + extra));
      group.appendChild(limb);
    }
    for (const key of ['torso', 'hands', 'feet'] as const) group.appendChild(pathEl(KID[key], ''));
    svg.appendChild(group);
  }
  if (silhouette) {
    svg.appendChild(pathEl(KID.ears, 'sg-body-skin'));
    svg.appendChild(pathEl(KID.head, 'sg-body-skin'));
    return;
  }
  svg.appendChild(pathEl(KID.shorts, 'sg-body-shorts'));
  const ears = pathEl(KID.ears, 'sg-body-head');
  const head = pathEl(KID.head, 'sg-body-head');
  svg.append(ears, head);
}

function appendFace(svg: SVGSVGElement): void {
  svg.appendChild(pathEl(KID.hair, 'sg-body-hair'));
  for (const cx of [186, 214]) {
    const eye = svgEl('circle', 'sg-body-face');
    eye.setAttribute('cx', String(cx));
    eye.setAttribute('cy', '60');
    eye.setAttribute('r', '3.6');
    svg.appendChild(eye);
  }
  const smile = pathEl('M186 73Q200 86 214 73', 'sg-body-smile');
  svg.appendChild(smile);
  for (const cx of [176, 224]) {
    const cheek = svgEl('circle', 'sg-body-cheek');
    cheek.setAttribute('cx', String(cx));
    cheek.setAttribute('cy', '70');
    cheek.setAttribute('r', '4.5');
    svg.appendChild(cheek);
  }
}

function markOf(marks: BodyMarks, id: string): 'is-lit' | 'is-right' | 'is-wrong' | undefined {
  if (marks.wrong === id) return 'is-wrong';
  if (marks.right?.includes(id)) return 'is-right';
  if (marks.lit === id) return 'is-lit';
  return undefined;
}

/**
 * The kid with every part of `layer`, marked parts last and outlined; `view` is the square of the
 * 400 x 400 drawing to show. On the whole kid (class `is-far`, a thinner outline) the lit part
 * and any small marked part get a pulsing ring.
 */
export function drawBody(
  layer: BodyLayer,
  marks: BodyMarks,
  view: BodyViewId,
  className: string,
): SVGSVGElement {
  const svg = svgEl('svg', `${className} sg-body is-${layer}${view === 'whole' ? ' is-far' : ''}`);
  svg.setAttribute('viewBox', viewBox(view));
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `Drawing of the ${layer}`);
  appendKid(svg);
  if (layer === 'organs') appendFace(svg);
  const ids = Object.keys(BODY_SHAPES).filter((id) => BODY_SHAPES[id].layer === layer);
  if (layer === 'bones') for (const d of EXTRA_BONES) svg.appendChild(pathEl(d, 'sg-body-bone-d'));
  const ordered = [
    ...ids.filter((id) => !markOf(marks, id)),
    ...ids.filter((id) => markOf(marks, id)),
  ];
  for (const id of ordered) {
    const shape = BODY_SHAPES[id];
    const mark = markOf(marks, id);
    const group = svgEl('g', mark ? `sg-body-part ${mark}` : 'sg-body-part');
    group.setAttribute('data-part', id);
    group.appendChild(pathEl(shape.d, 'sg-body-fill'));
    if (shape.line) group.appendChild(pathEl(shape.line, 'sg-body-line'));
    if (shape.hole) group.appendChild(pathEl(shape.hole, 'sg-body-hole'));
    svg.appendChild(group);
  }
  if (view === 'whole') {
    for (const id of ordered) {
      const mark = markOf(marks, id);
      const [cx, cy, r] = BODY_SHAPES[id].ring;
      if (!mark || (mark !== 'is-lit' && r > RING_MAX)) continue;
      const ring = svgEl('circle', `sg-body-ring ${mark}`);
      ring.setAttribute('cx', String(cx));
      ring.setAttribute('cy', String(cy));
      ring.setAttribute('r', String(r));
      ring.setAttribute('data-part', id);
      svg.appendChild(ring);
    }
  }
  return svg;
}

/** The small whole kid for the corner of a close-up: its silhouette, a frame on the view, a dot per marked part. */
export function drawBodyInset(
  marks: BodyMarks,
  view: BodyViewId,
  className: string,
): SVGSVGElement {
  const svg = svgEl('svg', `${className} sg-body-inset`);
  svg.setAttribute('viewBox', viewBox('whole'));
  svg.setAttribute('aria-hidden', 'true');
  appendKid(svg, true);
  const [x, y, w, h] = BODY_VIEWS[view];
  const frame = svgEl('rect', 'sg-body-inset-frame');
  frame.setAttribute('x', String(x));
  frame.setAttribute('y', String(y));
  frame.setAttribute('width', String(w));
  frame.setAttribute('height', String(h));
  frame.setAttribute('rx', '8');
  svg.appendChild(frame);
  const dots: [string | undefined, string][] = [
    [marks.wrong, 'is-wrong'],
    [marks.lit, 'is-lit'],
    ...(marks.right ?? []).map((id): [string, string] => [id, 'is-right']),
  ];
  for (const [id, mark] of dots) {
    const shape = id ? BODY_SHAPES[id] : undefined;
    if (!shape) continue;
    const dot = svgEl('circle', `sg-body-inset-dot ${mark}`);
    dot.setAttribute('cx', String(shape.ring[0]));
    dot.setAttribute('cy', String(shape.ring[1]));
    dot.setAttribute('r', '16');
    dot.setAttribute('data-part', id!);
    svg.appendChild(dot);
  }
  return svg;
}
