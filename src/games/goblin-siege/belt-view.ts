/**
 * How the conveyor belts look: a dark rubber belt with yellow chevrons that scroll the way it
 * carries, steel rollers at both ends, a steel frame of legs down to the floor (drawing only) and
 * an arrow on the side.
 */
import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Scene,
  type BufferGeometry,
  type Material,
} from 'three';
import { BELT_H, BELT_SPEED, type BeltSpec } from './belts';
import { BLOCK_DEPTH, FORT_X } from './forts';

/** Metres between two chevrons along the belt. */
export const CHEVRON_GAP = 0.9;

export interface BeltView {
  /** Replaces the belts shown (none for a fort without any). */
  build(belts: BeltSpec[] | undefined): void;
  update(delta: number, elapsed: number): void;
  dispose(): void;
}

/** Where chevron `i` of a belt sits along it (-w/2 to w/2) after the belt has run `t` seconds. */
export function chevronOffset(i: number, w: number, dir: 'left' | 'right', t: number): number {
  const sign = dir === 'right' ? 1 : -1;
  const span = Math.max(CHEVRON_GAP, Math.floor(w / CHEVRON_GAP) * CHEVRON_GAP);
  const raw = (((i * CHEVRON_GAP + sign * BELT_SPEED * t) % span) + span) % span;
  return raw - span / 2;
}

export function createBeltView(scene: Scene): BeltView {
  const root = new Group();
  scene.add(root);
  const rubber = new MeshLambertMaterial({ color: 0x263238 });
  const steel = new MeshLambertMaterial({ color: 0x90a4ae });
  const frameMaterial = new MeshLambertMaterial({ color: 0x546e7a });
  const yellow = new MeshBasicMaterial({ color: 0xffd600 });
  const arrow = new MeshBasicMaterial({ color: 0xffd600 });
  const geometries: BufferGeometry[] = [];
  const materials: Material[] = [rubber, steel, frameMaterial, yellow, arrow];
  const own = <T extends BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const roller = own(new CylinderGeometry(BELT_H * 0.7, BELT_H * 0.7, BLOCK_DEPTH * 1.1, 12));
  const chevronBar = own(new BoxGeometry(0.16, 0.05, 0.03));
  const arrowShaft = own(new BoxGeometry(0.5, 0.07, 0.04));
  const arrowHead = own(new ConeGeometry(0.14, 0.26, 3));
  let belts: { spec: BeltSpec; chevrons: Group[] }[] = [];
  let age = 0;

  const clear = () => {
    root.clear();
    belts = [];
  };

  return {
    build(specs) {
      clear();
      for (const spec of specs ?? []) {
        const g = new Group();
        g.position.set(FORT_X + spec.x, spec.y, 0);
        const sign = spec.dir === 'right' ? 1 : -1;
        const body = new Mesh(own(new BoxGeometry(spec.w, BELT_H, BLOCK_DEPTH)), rubber);
        body.position.y = -BELT_H / 2;
        g.add(body);
        for (const end of [-1, 1]) {
          const r = new Mesh(roller, steel);
          r.rotation.x = Math.PI / 2;
          r.position.set(end * (spec.w / 2), -BELT_H / 2, 0);
          g.add(r);
        }
        // Chevrons ('>' of two slanted bars) along the belt's front face; they scroll the way it runs.
        const count = Math.max(1, Math.floor(spec.w / CHEVRON_GAP));
        const chevrons: Group[] = [];
        for (let i = 0; i < count; i++) {
          const c = new Group();
          for (const tilt of [-1, 1]) {
            const bar = new Mesh(chevronBar, yellow);
            bar.rotation.z = tilt * 0.7;
            bar.position.set(0, -tilt * 0.05, 0);
            c.add(bar);
          }
          c.scale.x = sign;
          c.position.set(0, -BELT_H / 2, BLOCK_DEPTH / 2 + 0.02);
          g.add(c);
          chevrons.push(c);
        }
        // An arrow on the frame's cross bar, pointing the way the belt runs.
        const shaft = new Mesh(arrowShaft, arrow);
        shaft.position.set(0, -BELT_H - 0.07, 0.1);
        g.add(shaft);
        const head = new Mesh(arrowHead, arrow);
        head.rotation.z = -sign * (Math.PI / 2);
        head.position.set(sign * 0.3, -BELT_H - 0.07, 0.1);
        g.add(head);
        // The frame: legs from the belt's underside down to the floor, joined by a cross bar.
        const height = Math.max(0.1, spec.y - BELT_H);
        for (const end of [-1, 1]) {
          const leg = new Mesh(own(new BoxGeometry(0.22, height, 0.22)), frameMaterial);
          leg.position.set(end * (spec.w / 2 - 0.25), -BELT_H - height / 2, 0);
          g.add(leg);
        }
        const bar = new Mesh(own(new BoxGeometry(spec.w - 0.5, 0.14, 0.14)), frameMaterial);
        bar.position.set(0, -BELT_H - 0.07, 0);
        g.add(bar);
        root.add(g);
        belts.push({ spec, chevrons });
      }
      this.update(0, 0);
    },
    update(delta) {
      age += delta;
      for (const b of belts) {
        b.chevrons.forEach((c, i) => {
          c.position.x = chevronOffset(i, b.spec.w, b.spec.dir, age);
        });
      }
    },
    dispose() {
      clear();
      scene.remove(root);
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
