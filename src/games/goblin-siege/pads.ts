/** The bounce pad's mesh: a springy red mushroom (a fat white stem and a red dome with white spots). */
import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry } from 'three';
import { PAD_H, PAD_W } from './forts';

export const PAD_RED = 0xe53935;
export const PAD_SQUASH_SECONDS = 0.35; // s a boing takes

const STEM_H = 0.3;
const CAP_H = PAD_H - STEM_H + 0.08; // the dome sits a little into the stem

/** The cap's height scale t seconds after a boing: squashed 0.6, up to 1.15, back to 1. */
export function squashScale(t: number): number {
  const p = Math.min(1, Math.max(0, t / PAD_SQUASH_SECONDS));
  if (p >= 1) return 1;
  if (p < 0.3) return 1 - 0.4 * (p / 0.3);
  if (p < 0.65) return 0.6 + 0.55 * ((p - 0.3) / 0.35);
  return 1.15 - 0.15 * ((p - 0.65) / 0.35);
}

export interface PadMesh {
  /** At the pad's ground point; scale it to grow the pad in. */
  object: Group;
  /** Squash the cap now (a rock landed on it). */
  boing(): void;
  update(delta: number): void;
  dispose(): void;
}

export function createPad(): PadMesh {
  const object = new Group();
  const white = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  const red = new MeshStandardMaterial({ color: PAD_RED, roughness: 0.55 });
  const geometries = [
    new CylinderGeometry(0.3, 0.38, STEM_H + 0.05, 14),
    new SphereGeometry(PAD_W / 2, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    new SphereGeometry(0.11, 10, 6),
  ];
  const [stemGeometry, domeGeometry, spotGeometry] = geometries;
  const stem = new Mesh(stemGeometry, white);
  stem.position.y = (STEM_H + 0.05) / 2;
  object.add(stem);
  // The cap squashes about its own base.
  const cap = new Group();
  cap.position.y = PAD_H - CAP_H;
  const dome = new Mesh(domeGeometry, red);
  dome.scale.y = CAP_H / (PAD_W / 2);
  cap.add(dome);
  for (const [x, z, y] of [
    [-0.32, 0.4, 0.15],
    [0.06, 0.55, 0.1],
    [0.38, 0.32, 0.15],
    [-0.05, 0.12, 0.28],
    [0.0, -0.4, 0.15],
  ]) {
    const spot = new Mesh(spotGeometry, white);
    spot.position.set(x, y * (CAP_H / 0.28), z);
    spot.scale.set(1, 0.45, 1);
    cap.add(spot);
  }
  object.add(cap);
  let t = PAD_SQUASH_SECONDS;
  return {
    object,
    boing() {
      t = 0;
    },
    update(delta) {
      if (t >= PAD_SQUASH_SECONDS) return;
      t += delta;
      cap.scale.y = squashScale(t);
    },
    dispose() {
      for (const g of geometries) g.dispose();
      white.dispose();
      red.dispose();
    },
  };
}
