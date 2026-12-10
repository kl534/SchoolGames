import type { Spot } from '../topics/types';

/** The drawing is a 400 x 300 svg; home plate is at the bottom centre and second base is up. */
export const VIEW_WIDTH = 400;
export const VIEW_HEIGHT = 300;

export const SPOT_XY: Record<Spot, [number, number]> = {
  home: [200, 270],
  first: [265, 205],
  second: [200, 140],
  third: [135, 205],
  P: [200, 212],
  C: [200, 288],
  '1B': [272, 188],
  '2B': [238, 150],
  SS: [162, 150],
  '3B': [128, 188],
  LF: [95, 90],
  CF: [200, 55],
  RF: [305, 90],
  backstop: [200, 297],
  'behind-3rd': [112, 224],
  'behind-1st': [288, 224],
  'deep-LC': [135, 40],
  'deep-RC': [265, 40],
  'deep-CF': [200, 24],
  'LC-gap': [148, 74],
  'RC-gap': [252, 74],
  'shallow-LF': [130, 118],
  'shallow-RF': [270, 118],
  'hole-right': [252, 172],
  'bunt-3B': [180, 246],
  'bunt-1B': [220, 246],
  'foul-3B': [150, 262],
  'relay-left': [160, 100],
  'relay-right': [240, 100],
  'cutoff-home': [236, 218],
  '3rd-home': [168, 238],
  'over-fence': [330, 22],
  'dugout-1B': [330, 262],
  'behind-2nd': [200, 112],
  'hole-left': [145, 170],
  'cutoff-left': [168, 222],
  'left-line': [56, 126],
};

/** The foul lines leave home at 45 degrees each side and end here; the fence is an arc between. */
export const FOUL_LEFT: [number, number] = [20, 90];
export const FOUL_RIGHT: [number, number] = [380, 90];
export const FENCE_RADIUS = 254.6;

/** The bases in the order a runner goes round. */
const LOOP = ['home', 'first', 'second', 'third'] as const;

const isBase = (spot: Spot): spot is (typeof LOOP)[number] =>
  (LOOP as readonly string[]).includes(spot);

/**
 * The corner points of a run from `from` to `to`. Between two bases the runner goes the way round
 * the diamond (first to third passes second); any other pair is a straight line.
 */
export function basePath(from: Spot, to: Spot): [number, number][] {
  if (!isBase(from) || !isBase(to) || from === to) {
    return from === to ? [SPOT_XY[from]] : [SPOT_XY[from], SPOT_XY[to]];
  }
  const points: [number, number][] = [];
  let i = LOOP.indexOf(from);
  for (;;) {
    points.push(SPOT_XY[LOOP[i]]);
    if (LOOP[i] === to) break;
    i = (i + 1) % LOOP.length;
  }
  return points;
}

/** The three points of an arrow head whose tip is at `to`, pointing along `from` to `to`. */
export function arrowHead(
  from: [number, number],
  to: [number, number],
  size = 9,
): [number, number][] {
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const spread = Math.PI / 7;
  const back = (turn: number): [number, number] => [
    to[0] - size * Math.cos(angle + turn),
    to[1] - size * Math.sin(angle + turn),
  ];
  return [to, back(spread), back(-spread)];
}
