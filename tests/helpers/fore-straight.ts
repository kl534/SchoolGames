import { HOLES, type Hole, type Shape } from '../../src/games/fore/course';

/** A round hazard for a test hole. */
export const circle = (x: number, z: number, rx: number, rz: number): Shape => ({
  x,
  z,
  rx,
  rz,
  angle: 0,
  wobble: [0, 0, 0, 0, 0, 0],
});

/** A plain straight 340 yd hole with a round green and the pin dead on the line (the old hole 1). */
export const STRAIGHT: Hole = {
  ...HOLES[0],
  length: 340,
  shape: '',
  line: [
    { x: 0, z: 0 },
    { x: 0, z: 340 },
  ],
  fairway: { start: 0, end: 340, half: [[0, 18]] },
  green: circle(0, 340, 16, 16),
  pin: { x: 0, z: 340 },
  tee: { w: 8, d: 10, back: 5, height: 0 },
  fairway2: null,
  hazards: [],
  trees: [],
};
/** The same with a lake across the tee shot's line. */
export const LAKE: Hole = {
  ...STRAIGHT,
  hazards: [{ kind: 'water', at: circle(-14, 200, 10, 30) }],
};
