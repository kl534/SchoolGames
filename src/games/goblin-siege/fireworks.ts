/** The grand finish's firework show over the fort: bursts of coloured sparks (three.js). */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Points,
  PointsMaterial,
  type Scene,
} from 'three';
import { FORT_X } from './forts';

export const FIREWORK_SECONDS = 3; // the whole show
export const FIREWORK_LIFE = 1.3; // s a burst's sparks last
const SPARKS = 44;
const COLORS = [0xff4d4d, 0xffd93d, 0x4dd2ff, 0xff7be5, 0x7dff6a, 0xffa23d];

export interface Burst {
  /** Seconds after the show starts. */
  at: number;
  /** Fort-local x and a height in metres. */
  x: number;
  y: number;
  color: number;
}

/** The nine bursts of the show, spread over the fort and over its first 1.7 s (no random numbers). */
export function fireworkBursts(): Burst[] {
  return Array.from({ length: 9 }, (_, i) => ({
    at: i * 0.2,
    x: [-3.5, 3.5, 0, -5.5, 5.5, -1.5, 1.8, -4.2, 4.4][i],
    y: [8.5, 9.5, 12.5, 11, 11.5, 6.5, 7, 6, 5.5][i],
    color: COLORS[i % COLORS.length],
  }));
}

export interface Fireworks {
  /** Starts the show over the fort. */
  start(): void;
  /** Moves the sparks on by `delta` seconds. */
  update(delta: number): void;
  /** Whether the show is still going. */
  readonly active: boolean;
  dispose(): void;
}

export function createFireworks(scene: Scene, onBurst: () => void): Fireworks {
  const bursts = fireworkBursts();
  // A fixed spread of directions: SPARKS evenly round, in two rings of different speeds.
  const dirs = Array.from({ length: SPARKS }, (_, k) => {
    const a = (k / SPARKS) * Math.PI * 2;
    const speed = k % 2 ? 4.6 : 3.1;
    return { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed };
  });
  const parts = bursts.map((b) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(SPARKS * 3), 3));
    const material = new PointsMaterial({
      color: b.color,
      size: 0.8,
      sizeAttenuation: true,
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });
    const points = new Points(geometry, material);
    points.frustumCulled = false;
    points.visible = false;
    scene.add(points);
    return { geometry, material, points, fired: false };
  });
  let time = 0;
  let running = false;

  const hide = () => parts.forEach((p) => (p.points.visible = false));
  return {
    start() {
      time = 0;
      running = true;
      parts.forEach((p) => (p.fired = false));
      hide();
    },
    update(delta) {
      if (!running) return;
      time += delta;
      parts.forEach((p, i) => {
        const b = bursts[i];
        const age = time - b.at;
        if (age < 0 || age > FIREWORK_LIFE) {
          p.points.visible = false;
          return;
        }
        if (!p.fired) {
          p.fired = true;
          onBurst();
        }
        const pos = p.geometry.attributes.position as BufferAttribute;
        dirs.forEach((d, k) => {
          pos.setXYZ(k, FORT_X + b.x + d.vx * age, b.y + d.vy * age - 2.2 * age * age, 1.5);
        });
        pos.needsUpdate = true;
        p.material.opacity = Math.max(0, 1 - age / FIREWORK_LIFE);
        p.points.visible = true;
      });
      if (time > FIREWORK_SECONDS) {
        running = false;
        hide();
      }
    },
    get active() {
      return running;
    },
    dispose() {
      running = false;
      parts.forEach((p) => {
        scene.remove(p.points);
        p.geometry.dispose();
        p.material.dispose();
      });
    },
  };
}
