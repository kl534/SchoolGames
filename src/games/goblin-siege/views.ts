/** Camera fitting for Goblin Siege (pure): where the camera must stand to show a box of the world. */
import { FORT_X, fortBounds, type Fort } from './forts';
import { pendulumBox } from './pendulums';

export const CAMERA_FOV = 40; // vertical degrees

export interface Box {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}
/** Fractions of the screen kept clear. */
export interface Pad {
  top: number;
  bottom: number;
  side: number;
}
/** The camera stands at (x, y, distance) looking along -z. */
export interface View {
  x: number;
  y: number;
  distance: number;
}

const HALF_TAN = Math.tan((CAMERA_FOV / 2) * (Math.PI / 180));

export const QUESTION_PAD: Pad = { top: 0.24, bottom: 0.3, side: 0.04 };
export const ACTION_PAD: Pad = { top: 0.2, bottom: 0.06, side: 0.04 };
/** Landscape phones show one row of answers, so less room is kept under the action. */
export const QUESTION_PAD_LOW: Pad = { top: 0.24, bottom: 0.2, side: 0.04 };

/** The pad for the question and reveal views at this screen height. */
export function questionPad(viewH: number): Pad {
  return viewH < 500 ? QUESTION_PAD_LOW : QUESTION_PAD;
}

/** The camera that shows `box` inside the screen minus the pads. */
export function fitView(box: Box, aspect: number, pad: Pad): View {
  const height = (box.maxY - box.minY) / (1 - pad.top - pad.bottom);
  const width = (box.maxX - box.minX) / (1 - 2 * pad.side);
  const distance = Math.max(height / 2 / HALF_TAN, width / 2 / (HALF_TAN * aspect));
  const visible = 2 * distance * HALF_TAN;
  return {
    x: (box.minX + box.maxX) / 2,
    y: box.minY - pad.bottom * visible + visible / 2,
    distance,
  };
}

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

export function lerpView(a: View, b: View, t: number): View {
  const s = smooth(t);
  return {
    x: a.x + (b.x - a.x) * s,
    y: a.y + (b.y - a.y) * s,
    distance: a.distance + (b.distance - a.distance) * s,
  };
}

/** The fort's box in the world: its bounds shifted by FORT_X plus 1.5 m on each side and above. */
export function fortBox(fort: Fort): Box {
  const b = { ...fortBounds(fort) };
  // A pendulum's hook and its whole swing are part of the fort (`fortBounds` is core and leaves them out).
  for (const p of fort.pendulums ?? []) {
    const pb = pendulumBox(p);
    b.minX = Math.min(b.minX, pb.minX);
    b.maxX = Math.max(b.maxX, pb.maxX);
    b.maxY = Math.max(b.maxY, pb.maxY);
  }
  return { minX: b.minX + FORT_X - 1.5, maxX: b.maxX + FORT_X + 1.5, minY: 0, maxY: b.maxY + 1.5 };
}

/** What the home view shows: the catapult, and on a wide screen the fort too. */
export function homeBox(box: Box, aspect: number): Box {
  if (aspect >= 1.3) {
    return { minX: -3, maxX: box.maxX + 1.5, minY: 0, maxY: Math.max(7, box.maxY + 1.5) };
  }
  return { minX: -3, maxX: 12, minY: 0, maxY: 7 };
}
