/**
 * How the teleport portals look: each ring a glowing torus (green for `a`, purple for `b`) with a
 * slowly turning swirl disc inside and a few sparkles circling it, and a ring flash at both ends
 * when the rock goes through.
 */
import {
  AdditiveBlending,
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  Scene,
  SphereGeometry,
  TorusGeometry,
  CircleGeometry,
  type BufferGeometry,
} from 'three';
import { FORT_X } from './forts';
import { PORTAL_COLOR_A, PORTAL_COLOR_B, PORTAL_R, type PortalPairSpec } from './portals';

export const PORTAL_SPARKLES = 6; // a ring's circling sparkles
export const FLASH_SECONDS = 0.5;

export interface PortalView {
  /** Replaces the portals shown (none for a fort without any). */
  build(portals: PortalPairSpec[] | undefined): void;
  update(delta: number, elapsed: number): void;
  /** A ring flash at a point (world metres), in the colour of the ring (`a` or `b`). */
  flash(x: number, y: number, ring: 'a' | 'b'): void;
  dispose(): void;
}

interface Ring {
  group: Group;
  swirl: Mesh;
  sparkles: Mesh[];
  phase: number;
}

/** A swirl: three curved arms from the middle out, drawn once per colour. */
function swirlTexture(color: number): CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  if (g) {
    const hex = `#${color.toString(16).padStart(6, '0')}`;
    g.translate(size / 2, size / 2);
    g.lineCap = 'round';
    for (let arm = 0; arm < 3; arm++) {
      g.beginPath();
      for (let i = 0; i <= 40; i++) {
        const t = i / 40;
        const a = (arm / 3) * Math.PI * 2 + t * 3.2;
        const r = t * size * 0.46;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.strokeStyle = hex;
      g.lineWidth = 9;
      g.globalAlpha = 0.9;
      g.stroke();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 3;
      g.globalAlpha = 0.7;
      g.stroke();
    }
  }
  return new CanvasTexture(canvas);
}

export function createPortalView(scene: Scene): PortalView {
  const root = new Group();
  scene.add(root);
  const torus = new TorusGeometry(PORTAL_R, 0.07, 10, 40);
  const disc = new CircleGeometry(PORTAL_R, 32);
  const spark = new SphereGeometry(0.06, 6, 4);
  const flashGeometry = new RingGeometry(0.9, 1, 40);
  const geometries: BufferGeometry[] = [torus, disc, spark, flashGeometry];
  const colors = { a: PORTAL_COLOR_A, b: PORTAL_COLOR_B };
  const ringMaterials = {
    a: new MeshBasicMaterial({ color: colors.a }),
    b: new MeshBasicMaterial({ color: colors.b }),
  };
  const glowMaterials = {
    a: new MeshBasicMaterial({
      color: colors.a,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
    b: new MeshBasicMaterial({
      color: colors.b,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  };
  const textures = { a: swirlTexture(colors.a), b: swirlTexture(colors.b) };
  const swirlMaterials = {
    a: new MeshBasicMaterial({
      map: textures.a,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
    b: new MeshBasicMaterial({
      map: textures.b,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  };
  const sparkMaterial = new MeshBasicMaterial({ color: 0xffffff });
  let rings: Ring[] = [];
  const flashes: { mesh: Mesh; material: MeshBasicMaterial; age: number }[] = [];

  const clearRings = () => {
    for (const r of rings) root.remove(r.group);
    rings = [];
  };

  return {
    build(portals) {
      clearRings();
      (portals ?? []).forEach((pair, pi) => {
        for (const side of ['a', 'b'] as const) {
          const at = pair[side];
          const group = new Group();
          group.position.set(FORT_X + at.x, at.y, 0.2);
          const glow = new Mesh(disc, glowMaterials[side]);
          glow.scale.setScalar(1.25);
          glow.renderOrder = 5;
          group.add(glow);
          const swirl = new Mesh(disc, swirlMaterials[side]);
          swirl.renderOrder = 6;
          group.add(swirl);
          const ring = new Mesh(torus, ringMaterials[side]);
          ring.renderOrder = 7;
          group.add(ring);
          const sparkles: Mesh[] = [];
          for (let i = 0; i < PORTAL_SPARKLES; i++) {
            const m = new Mesh(spark, sparkMaterial);
            m.renderOrder = 8;
            group.add(m);
            sparkles.push(m);
          }
          root.add(group);
          rings.push({ group, swirl, sparkles, phase: pi * 0.9 + (side === 'a' ? 0 : 0.5) });
        }
      });
    },
    update(delta, elapsed) {
      for (const r of rings) {
        r.swirl.rotation.z = -elapsed * 1.6 - r.phase * 3;
        r.sparkles.forEach((m, i) => {
          const a = elapsed * 1.2 + r.phase + (i / PORTAL_SPARKLES) * Math.PI * 2;
          const rad = PORTAL_R * (1.05 + 0.12 * Math.sin(elapsed * 2 + i));
          m.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0.05);
          m.scale.setScalar(0.8 + 0.5 * Math.sin(elapsed * 3 + i * 2));
        });
      }
      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i];
        f.age += delta;
        if (f.age >= FLASH_SECONDS) {
          root.remove(f.mesh);
          f.material.dispose();
          flashes.splice(i, 1);
          continue;
        }
        const t = f.age / FLASH_SECONDS;
        f.mesh.scale.setScalar(PORTAL_R * (1 + t * 1.2));
        f.material.opacity = 0.9 * (1 - t);
      }
    },
    flash(x, y, ring) {
      const material = new MeshBasicMaterial({
        color: colors[ring],
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: AdditiveBlending,
      });
      const mesh = new Mesh(flashGeometry, material);
      mesh.position.set(x, y, 0.4);
      mesh.scale.setScalar(PORTAL_R);
      mesh.renderOrder = 9;
      root.add(mesh);
      flashes.push({ mesh, material, age: 0 });
    },
    dispose() {
      clearRings();
      for (const f of flashes) f.material.dispose();
      flashes.length = 0;
      scene.remove(root);
      for (const g of geometries) g.dispose();
      for (const k of ['a', 'b'] as const) {
        ringMaterials[k].dispose();
        glowMaterials[k].dispose();
        swirlMaterials[k].dispose();
        textures[k].dispose();
      }
      sparkMaterial.dispose();
    },
  };
}
