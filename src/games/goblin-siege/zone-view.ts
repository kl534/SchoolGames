/**
 * How the low gravity zones look: a soft cyan translucent bubble with a brighter rim, a slow shimmer
 * and small sparkles drifting up inside, plus a tiny sparkle puff when the rock goes in.
 */
import {
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  Scene,
  SphereGeometry,
  type BufferGeometry,
} from 'three';
import { FORT_X, type ZoneSpec } from './forts';

export const ZONE_COLOR = 0x7fe7ff;
export const ZONE_OPACITY = 0.15;
export const ZONE_SPARKLES = 10; // a zone's drifting sparkles
export const PUFF_SPARKS = 8;
export const PUFF_SECONDS = 0.6;

export interface ZoneView {
  /** Replaces the zones shown (none for a fort without any). */
  build(zones: ZoneSpec[] | undefined): void;
  update(delta: number, elapsed: number): void;
  /** A tiny sparkle puff at a point (world metres). */
  puff(x: number, y: number): void;
  dispose(): void;
}

interface Bubble {
  group: Group;
  sphere: Mesh;
  /** Each sparkle's phase and sideways spot, as shares of the radius. */
  sparkles: { mesh: Mesh; phase: number; dx: number; speed: number }[];
  r: number;
}

export function createZoneView(scene: Scene): ZoneView {
  const root = new Group();
  scene.add(root);
  const sphereGeometry = new SphereGeometry(1, 28, 18);
  const ringGeometry = new RingGeometry(0.965, 1, 48);
  const sparkGeometry = new SphereGeometry(0.06, 6, 4);
  const geometries: BufferGeometry[] = [sphereGeometry, ringGeometry, sparkGeometry];
  const bubbleMaterial = new MeshBasicMaterial({
    color: ZONE_COLOR,
    transparent: true,
    opacity: ZONE_OPACITY,
    depthWrite: false,
  });
  const rimMaterial = new MeshBasicMaterial({
    color: 0xd8f8ff,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  });
  const sparkMaterial = new MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  let bubbles: Bubble[] = [];

  const puffs: { mesh: Mesh; vx: number; vy: number; age: number; material: MeshBasicMaterial }[] =
    [];

  const clearBubbles = () => {
    for (const b of bubbles) root.remove(b.group);
    bubbles = [];
  };

  return {
    build(zones) {
      clearBubbles();
      for (const z of zones ?? []) {
        const group = new Group();
        group.position.set(FORT_X + z.x, z.y, 0);
        const sphere = new Mesh(sphereGeometry, bubbleMaterial);
        sphere.scale.setScalar(z.r);
        sphere.renderOrder = 5;
        group.add(sphere);
        const rim = new Mesh(ringGeometry, rimMaterial);
        rim.scale.setScalar(z.r);
        rim.position.z = 0.02;
        rim.renderOrder = 6;
        group.add(rim);
        const sparkles: Bubble['sparkles'] = [];
        for (let i = 0; i < ZONE_SPARKLES; i++) {
          const mesh = new Mesh(sparkGeometry, sparkMaterial);
          mesh.renderOrder = 6;
          group.add(mesh);
          sparkles.push({
            mesh,
            phase: (i * 0.37) % 1,
            dx: (((i * 53) % 17) / 17) * 1.5 - 0.75,
            speed: 0.12 + (i % 4) * 0.03,
          });
        }
        root.add(group);
        bubbles.push({ group, sphere, sparkles, r: z.r });
      }
    },
    update(delta, elapsed) {
      // A slow shimmer: the bubble breathes a little and its glow rises and falls.
      bubbleMaterial.opacity = ZONE_OPACITY + Math.sin(elapsed * 1.4) * 0.03;
      rimMaterial.opacity = 0.6 + Math.sin(elapsed * 1.4 + 1) * 0.15;
      for (const b of bubbles) {
        b.sphere.scale.setScalar(b.r * (1 + Math.sin(elapsed * 1.1) * 0.012));
        for (const s of b.sparkles) {
          // Rises from the bottom of the bubble to the top, then starts again.
          const t = (s.phase + elapsed * s.speed) % 1;
          const y = (t * 2 - 1) * 0.85;
          const half = Math.sqrt(Math.max(0, 1 - y * y)) * 0.9;
          s.mesh.position.set(s.dx * half * b.r, y * b.r, 0.1);
          s.mesh.scale.setScalar(0.8 + Math.sin(t * Math.PI) * 0.6);
        }
      }
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.age += delta;
        if (p.age >= PUFF_SECONDS) {
          root.remove(p.mesh);
          p.material.dispose();
          puffs.splice(i, 1);
          continue;
        }
        p.mesh.position.x += p.vx * delta;
        p.mesh.position.y += p.vy * delta;
        p.material.opacity = 0.9 * (1 - p.age / PUFF_SECONDS);
      }
    },
    puff(x, y) {
      for (let i = 0; i < PUFF_SPARKS; i++) {
        const a = (i / PUFF_SPARKS) * Math.PI * 2;
        const material = new MeshBasicMaterial({
          color: i % 2 ? 0xffffff : ZONE_COLOR,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
        });
        const mesh = new Mesh(sparkGeometry, material);
        mesh.position.set(x, y, 0.3);
        mesh.scale.setScalar(1.3);
        mesh.renderOrder = 7;
        root.add(mesh);
        puffs.push({ mesh, vx: Math.cos(a) * 1.6, vy: Math.sin(a) * 1.6 + 0.4, age: 0, material });
      }
    },
    dispose() {
      clearBubbles();
      for (const p of puffs) p.material.dispose();
      puffs.length = 0;
      scene.remove(root);
      for (const g of geometries) g.dispose();
      bubbleMaterial.dispose();
      rimMaterial.dispose();
      sparkMaterial.dispose();
    },
  };
}
