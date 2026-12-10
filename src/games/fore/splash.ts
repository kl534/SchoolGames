/**
 * The splash of a ball that goes in the water: a short white spray column, a crown of droplets
 * that fly up and fall back, a patch of foam and three ripples. `splash-motion.ts` has the numbers.
 */
import {
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RingGeometry,
} from 'three';
import type { XZ } from './course';
import { gfxSettings, type Gfx } from './quality';
import {
  columnAt,
  dropPos,
  foamAt,
  rippleAt,
  SPLASH_SECONDS,
  splashDrops,
  splashSeed,
  type Drop,
} from './splash-motion';

export interface Splash {
  /** Added to the scene once at start (like `ball.world`) so its shaders compile in `warmUp`. */
  readonly object: Group;
  start(at: XZ, waterY: number, scale: number): void;
  /** `t` seconds since `start`; null hides everything. */
  update(t: number | null): void;
  dispose(): void;
}

/** A 64 px alpha picture: an opaque middle with a few speckles and a soft edge. */
function foamPicture(): CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const c = canvas.getContext('2d');
  if (!c) return null;
  const grad = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, '#fff');
  grad.addColorStop(0.55, '#e8e8e8');
  grad.addColorStop(1, '#000');
  c.fillStyle = grad;
  c.fillRect(0, 0, 64, 64);
  // A few dark speckles so it reads as foam and not a disc.
  c.fillStyle = 'rgba(0,0,0,0.35)';
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4;
    const d = 6 + ((i * 7) % 20);
    c.beginPath();
    c.arc(32 + Math.cos(a) * d, 32 + Math.sin(a) * d, 1.5 + (i % 3), 0, Math.PI * 2);
    c.fill();
  }
  return new CanvasTexture(canvas);
}

export function createSplash(gfx: Gfx = 'medium'): Splash {
  const { drops: dropCount, ripples: rippleCount } = gfxSettings(gfx);
  const lit = gfx !== 'low';
  const object = new Group();
  object.visible = false;
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(d: T): T => (disposables.push(d), d);

  const dropGeometry = track(new IcosahedronGeometry(1, lit ? 1 : 0));
  const dropMaterial = track(
    lit
      ? new MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0 })
      : new MeshBasicMaterial({ color: 0xffffff }),
  );
  const dropMesh = new InstancedMesh(dropGeometry, dropMaterial, dropCount);
  dropMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  dropMesh.castShadow = false;
  dropMesh.frustumCulled = false;
  object.add(dropMesh);

  const columnGeometry: BufferGeometry = track(new CylinderGeometry(1, 1.4, 1, 16, 1, true));
  columnGeometry.translate(0, 0.5, 0);
  const columnMaterial = track(
    new MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  const column = new Mesh(columnGeometry, columnMaterial);
  object.add(column);

  const foamGeometry = track(new CircleGeometry(1, 32));
  foamGeometry.rotateX(-Math.PI / 2);
  const picture = foamPicture();
  if (picture) track(picture);
  const foamMaterial = track(
    new MeshBasicMaterial({
      color: 0xffffff,
      alphaMap: picture,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
  );
  const foam = new Mesh(foamGeometry, foamMaterial);
  foam.renderOrder = 4;
  object.add(foam);

  const ringGeometry = track(new RingGeometry(0.92, 1, 48));
  ringGeometry.rotateX(-Math.PI / 2);
  const rings = Array.from({ length: rippleCount }, () => {
    const material = track(
      new MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -4.5,
        polygonOffsetUnits: -4.5,
      }),
    );
    const mesh = new Mesh(ringGeometry, material);
    mesh.renderOrder = 5;
    object.add(mesh);
    return mesh;
  });

  let drops: Drop[] = [];
  let scale = 1;
  const matrix = new Matrix4();
  const zero = new Matrix4().makeScale(0, 0, 0);
  /** Whether the droplet matrices still need writing (some were in the air last frame). */
  let inAir = true;

  return {
    object,
    start(at, waterY, s) {
      scale = s;
      drops = splashDrops(splashSeed(at), s, dropCount);
      inAir = true;
      object.position.set(at.x, waterY + 0.01, at.z);
    },
    update(t) {
      if (t === null || t > SPLASH_SECONDS || t < 0) {
        object.visible = false;
        return;
      }
      object.visible = true;
      if (inAir) {
        let any = false;
        for (let i = 0; i < drops.length; i++) {
          const d = drops[i];
          const p = dropPos(d, t);
          if (p) {
            matrix.makeScale(d.r, d.r, d.r).setPosition(p.x, p.y, p.z);
            dropMesh.setMatrixAt(i, matrix);
            any = true;
          } else dropMesh.setMatrixAt(i, zero);
        }
        dropMesh.instanceMatrix.needsUpdate = true;
        if (!any && t > 0) inAir = false;
      }
      dropMesh.visible = inAir;
      const col = columnAt(t, scale);
      column.visible = col.height > 0.001 && col.opacity > 0.001;
      column.scale.set(col.radius, Math.max(col.height, 1e-4), col.radius);
      columnMaterial.opacity = col.opacity;
      const f = foamAt(t, scale);
      foam.visible = f.opacity > 0.001;
      foam.scale.set(f.radius, 1, f.radius);
      foamMaterial.opacity = f.opacity;
      rings.forEach((ring, k) => {
        const r = rippleAt(k as 0 | 1 | 2, t, scale);
        ring.visible = r !== null;
        if (!r) return;
        ring.scale.set(r.radius, 1, r.radius);
        (ring.material as MeshBasicMaterial).opacity = r.opacity;
      });
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
      dropMesh.dispose();
    },
  };
}
