/**
 * How the swinging logs look (three.js; the physics is in `pendulums.ts` and `plugins/pendulums.ts`):
 * a round-ended wooden log with two dark iron bands on a thick rope from a small iron hook. The rope
 * is a straight line; once it is cut, a short frayed stub stays on the hook and another on the log.
 */
import {
  CapsuleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Scene,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
} from 'three';
import { pendulumH, pendulumW, type PendulumSpec } from './pendulums';
import type { PendulumPose } from './plugins/pendulums';

const WOOD = 0x8d5a2b;
const IRON = 0x2b2b30;
const ROPE = 0x9a7440;
const ROPE_R = 0.07;
const STUB = 0.3;

export interface PendulumView {
  /** Replaces the logs shown (none for a fort without any). */
  build(specs: PendulumSpec[] | undefined): void;
  /** Puts every log and rope where the physics has them. */
  sync(poses: PendulumPose[]): void;
  dispose(): void;
}

interface Item {
  log: Group;
  rope: Mesh;
  hookStub: Mesh;
  logStub: Mesh;
  hook: Group;
}

export function createPendulumView(scene: Scene): PendulumView {
  const root = new Group();
  scene.add(root);
  const wood = new MeshStandardMaterial({ color: WOOD, roughness: 0.9 });
  const iron = new MeshStandardMaterial({ color: IRON, roughness: 0.5, metalness: 0.6 });
  const rope = new MeshStandardMaterial({ color: ROPE, roughness: 1 });
  const unit = new CylinderGeometry(ROPE_R, ROPE_R, 1, 6);
  const geometries: BufferGeometry[] = [unit];
  let items: Item[] = [];

  const clear = () => {
    for (const it of items) root.remove(it.log, it.rope, it.hookStub, it.hook);
    items = [];
    for (const g of geometries.splice(1)) g.dispose();
  };

  /** Lays a unit cylinder between two points. */
  const lay = (mesh: Mesh, a: { x: number; y: number }, b: { x: number; y: number }) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    mesh.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, 0.05);
    mesh.scale.set(1, Math.max(0.001, Math.hypot(dx, dy)), 1);
    mesh.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
  };

  return {
    build(specs) {
      clear();
      for (const s of specs ?? []) {
        const w = pendulumW(s);
        const h = pendulumH(s);
        const log = new Group();
        const bodyGeometry = new CapsuleGeometry(h / 2, Math.max(0.1, w - h), 6, 12);
        const body = new Mesh(bodyGeometry, wood);
        body.rotation.z = Math.PI / 2;
        body.scale.set(1, 1, 1.5);
        log.add(body);
        const bandGeometry = new TorusGeometry(h / 2 + 0.01, 0.045, 6, 16);
        for (const x of [-w * 0.27, w * 0.27]) {
          const band = new Mesh(bandGeometry, iron);
          band.rotation.y = Math.PI / 2;
          band.scale.set(1, 1, 1);
          band.position.set(x, 0, 0);
          log.add(band);
        }
        const ring = new Mesh(new SphereGeometry(0.07, 8, 6), iron);
        ring.position.set(0, h / 2, 0.05);
        log.add(ring);
        const logStub = new Mesh(unit, rope);
        logStub.position.set(0, h / 2 + STUB / 2, 0.05);
        logStub.scale.set(1.3, STUB, 1.3);
        logStub.visible = false;
        log.add(logStub);
        geometries.push(bodyGeometry, bandGeometry, ring.geometry);
        root.add(log);

        const ropeMesh = new Mesh(unit, rope);
        ropeMesh.scale.set(1.2, 1, 1.2);
        root.add(ropeMesh);
        const hookStub = new Mesh(unit, rope);
        hookStub.visible = false;
        root.add(hookStub);
        const hook = new Group();
        const eye = new Mesh(new TorusGeometry(0.16, 0.05, 6, 12), iron);
        hook.add(eye);
        geometries.push(eye.geometry);
        root.add(hook);
        items.push({ log, rope: ropeMesh, hookStub, logStub, hook });
      }
    },
    sync(poses) {
      poses.forEach((p, i) => {
        const it = items[i];
        if (!it) return;
        it.log.position.set(p.x, p.y, 0);
        it.log.rotation.z = p.angle;
        it.hook.position.set(p.rope.a.x, p.rope.a.y + 0.05, 0.05);
        it.rope.visible = !p.snapped;
        if (!p.snapped) lay(it.rope, p.rope.a, p.rope.b);
        it.logStub.visible = p.snapped;
        it.hookStub.visible = p.snapped && !!p.stubs;
        if (p.snapped && p.stubs) lay(it.hookStub, p.stubs.a, p.stubs.b);
      });
    },
    dispose() {
      clear();
      scene.remove(root);
      unit.dispose();
      wood.dispose();
      iron.dispose();
      rope.dispose();
    },
  };
}
