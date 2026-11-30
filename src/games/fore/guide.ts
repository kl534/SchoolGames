import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  type Material,
} from 'three';
import type { Surface } from './course';
import { isPutt, type Plan, type Result } from './shot';

export interface Guide {
  object: Group;
  /**
   * Shows the ring where the ball lands, the dotted line to it from the ball (red when a perfect
   * flight would hit a tree) and, past the ring, the dotted tail and hollow dot where it should
   * stop (`rest` is the predicted result).
   */
  update(
    plan: Plan,
    over: Surface,
    rest: Result,
    treeStop: boolean,
    ground?: (x: number, z: number) => number,
  ): void;
  setVisible(visible: boolean): void;
  /** Hides or shows just the dotted line and the tail (the ring, glow and beam stay). */
  setAimLine(visible: boolean): void;
}

/** The ring colour for what it is over: red water, amber sand, white otherwise. */
export function ringColour(over: Surface): number {
  if (over === 'water') return 0xff4b4b;
  if (over === 'sand') return 0xffb830;
  return 0xffffff;
}

const TAIL_DOTS = 24;
const TAIL_SPACING = 2;
/** A roll shorter than this (yards) gets no tail. */
const MIN_TAIL = 0.5;
const RED = 0xff4b4b;

const DOTS = 40;
/** How far the ring, glow and fill sit over the drawn grass (they draw over it regardless). */
const RING_LIFT = 0.03;

/** A flat disc's geometry laid in the ground plane, with its flat positions kept for draping. */
function groundDisc(geometry: BufferGeometry): { geometry: BufferGeometry; flat: Float32Array } {
  geometry.rotateX(-Math.PI / 2);
  const flat = Float32Array.from(geometry.getAttribute('position').array);
  return { geometry, flat };
}

/** Lays a `groundDisc` of radius scale `r` centred on (x, z) over the ground, vertex by vertex. */
function drape(
  disc: { geometry: BufferGeometry; flat: Float32Array },
  x: number,
  z: number,
  r: number,
  ground: (x: number, z: number) => number,
): void {
  const pos = disc.geometry.getAttribute('position') as BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = x + disc.flat[i * 3] * r;
    const vz = z + disc.flat[i * 3 + 2] * r;
    pos.setXYZ(i, vx, ground(vx, vz) + RING_LIFT, vz);
  }
  pos.needsUpdate = true;
  disc.geometry.computeBoundingSphere();
}

/**
 * `glow` brightens the colours when a tone-mapping post pass follows (the aids are `toneMapped:
 * false` on the plain screen path, but the post pass maps everything).
 */
export function createGuide(glow = 1): Guide {
  const object = new Group();
  const material = (opacity: number): MeshBasicMaterial =>
    new MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
  /** The colour a material takes for a hex, brightened by the glow. */
  const paint = (m: MeshBasicMaterial, hex: number) => m.color.setHex(hex).multiplyScalar(glow);
  const ringMat = material(0.95);
  const fillMat = material(0.22);
  const dotMat = material(0.85);
  const tailMat = material(0.9);

  // The ring, its glow and its fill are draped over the ground (each vertex on the grass), so the
  // ring hugs a rolling green round the cup instead of floating over it.
  const ringDisc = groundDisc(new RingGeometry(0.82, 1, 40));
  const ring = new Mesh(ringDisc.geometry, ringMat);
  ring.renderOrder = 20;
  // A soft glow round the ring: additive, a quarter wider.
  const glowMat = material(0.35);
  glowMat.blending = AdditiveBlending;
  const haloDisc = groundDisc(new RingGeometry(0.7, 1.25, 40, 2));
  const halo = new Mesh(haloDisc.geometry, glowMat);
  halo.renderOrder = 19;
  const fillDisc = groundDisc(new RingGeometry(0, 0.82, 32, 4));
  const fill = new Mesh(fillDisc.geometry, fillMat);
  fill.renderOrder = 19;
  // The dotted line and the tail (and the hollow dot) hide together while the arrow shows.
  const lineGroup = new Group();
  object.add(lineGroup);
  const dotGeometry = new CircleGeometry(0.28, 8);
  const dots: Mesh[] = [];
  for (let i = 0; i < DOTS; i++) {
    const dot = new Mesh(dotGeometry, dotMat);
    dot.rotation.x = -Math.PI / 2;
    dot.renderOrder = 18;
    dots.push(dot);
    lineGroup.add(dot);
  }
  const tailGeometry = new CircleGeometry(0.22, 8);
  const tail: Mesh[] = [];
  for (let i = 0; i < TAIL_DOTS; i++) {
    const dot = new Mesh(tailGeometry, tailMat);
    dot.rotation.x = -Math.PI / 2;
    dot.renderOrder = 18;
    tail.push(dot);
    lineGroup.add(dot);
  }
  // The hollow dot where the ball should stop.
  const restDot = new Mesh(new RingGeometry(0.6, 0.9, 20), tailMat);
  restDot.rotation.x = -Math.PI / 2;
  restDot.renderOrder = 18;
  lineGroup.add(restDot);
  // A tall faint beam over the ring, so a far-off landing spot is easy to find.
  const beamMat = material(0.4);
  const beam = new Mesh(new CylinderGeometry(1, 1, 1, 20, 1, true), beamMat);
  beam.renderOrder = 17;
  object.add(ring, halo, fill, beam);

  return {
    object,
    update(plan, over, rest, treeStop, ground = () => 0) {
      const colour = ringColour(over);
      for (const m of [ringMat, glowMat]) paint(m, colour);
      for (const m of [fillMat, beamMat] as Material[])
        (m as MeshBasicMaterial).color.setHex(colour);
      const r = plan.ringR;
      const base = ground(plan.landing.x, plan.landing.z);
      for (const disc of [ringDisc, haloDisc, fillDisc])
        drape(disc, plan.landing.x, plan.landing.z, r, ground);
      const beamH = 3 + r * 0.6;
      beam.scale.set(r * 0.35, beamH, r * 0.35);
      beam.position.set(plan.landing.x, base + beamH / 2, plan.landing.z);
      paint(dotMat, treeStop ? RED : 0xffffff);
      const dx = plan.landing.x - plan.from.x;
      const dz = plan.landing.z - plan.from.z;
      const len = Math.hypot(dx, dz);
      const usable = Math.max(len - r, 0);
      const shown = Math.min(DOTS, Math.max(Math.floor(usable / 4), 0));
      dots.forEach((dot, i) => {
        dot.visible = i < shown;
        if (!dot.visible) return;
        const s = ((i + 1) / (shown + 1)) * usable + 1.5;
        const dotX = plan.from.x + (dx / len) * s;
        const dotZ = plan.from.z + (dz / len) * s;
        dot.position.set(dotX, ground(dotX, dotZ) + RING_LIFT, dotZ);
        dot.scale.setScalar(0.6 + (s / Math.max(len, 1)) * 1.6);
      });
      // The tail: where the ball runs on to after it lands.
      const stop =
        rest.kind === 'rest' && rest.tree === undefined
          ? rest.at
          : rest.kind === 'water'
            ? rest.splash
            : null;
      const roll = stop ? Math.hypot(stop.x - plan.landing.x, stop.z - plan.landing.z) : 0;
      const showTail = !!stop && !isPutt(plan) && roll >= MIN_TAIL;
      restDot.visible = showTail;
      const bad = rest.kind === 'water' || (rest.kind === 'rest' && rest.surface === 'sand');
      paint(tailMat, bad ? RED : 0xffffff);
      tail.forEach((dot, i) => {
        const s = (i + 1) * TAIL_SPACING;
        dot.visible = showTail && s < roll - 0.9;
        if (!dot.visible || !stop) return;
        const k = s / roll;
        const tx = plan.landing.x + (stop.x - plan.landing.x) * k;
        const tz = plan.landing.z + (stop.z - plan.landing.z) * k;
        dot.position.set(tx, ground(tx, tz) + RING_LIFT, tz);
      });
      if (showTail && stop)
        restDot.position.set(stop.x, ground(stop.x, stop.z) + RING_LIFT, stop.z);
    },
    setVisible(visible) {
      object.visible = visible;
    },
    setAimLine(visible) {
      lineGroup.visible = visible;
    },
  };
}
