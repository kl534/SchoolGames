/** A cartoon goblin: green, pointy-eared, grinning, a little tunic and a dented tin helmet. */
import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  SphereGeometry,
} from 'three';
import { GOBLIN_H } from './forts';
import type { BodyPose } from './physics';

export interface Goblin {
  object: Group;
  setPose(p: BodyPose): void;
  /** Hops twice and waves both arms for this long. */
  jeer(seconds: number): void;
  update(delta: number, elapsed: number): void;
  /** Hides the goblin and bursts into green smoke and stars. */
  pop(): void;
}

export const POP_SECONDS = 0.6;
const PUFFS = 8;
const STARS = 5;
const HOPS = 2;
const HOP_HEIGHT = 0.25;

const GREEN = 0x6cc24a;
const skin = new MeshStandardMaterial({ color: GREEN, roughness: 0.8 });
const tunic = new MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.9 });
const tin = new MeshStandardMaterial({ color: 0xa9b1bb, roughness: 0.4, metalness: 0.5 });
const white = new MeshBasicMaterial({ color: 0xffffff });
const black = new MeshBasicMaterial({ color: 0x15151a });
const mouthDark = new MeshBasicMaterial({ color: 0x3a1020 });
const sphere = new SphereGeometry(1, 16, 12);
const puffGeometry = new SphereGeometry(0.18, 8, 6);
const starGeometry = new OctahedronGeometry(0.12);

/** A unit sphere mesh, scaled and placed. */
function ball(
  material: MeshStandardMaterial | MeshBasicMaterial,
  r: [number, number, number],
  p: [number, number, number],
): Mesh {
  const m = new Mesh(sphere, material);
  m.scale.set(...r);
  m.position.set(...p);
  return m;
}

export function createGoblin(): Goblin {
  const object = new Group();
  // The body parts live in `visual`, so a hop or a bob does not move the physics pose.
  const visual = new Group();
  object.add(visual);
  const half = GOBLIN_H / 2;

  visual.add(ball(skin, [0.26, 0.25, 0.22], [0, -half + 0.26, 0]));
  const belt = new Mesh(new CylinderGeometry(0.265, 0.3, 0.2, 14), tunic);
  belt.position.set(0, -half + 0.2, 0);
  visual.add(belt);
  const head = new Group();
  head.position.set(0, 0.1, 0);
  visual.add(head);
  head.add(ball(skin, [0.26, 0.23, 0.22], [0, 0, 0]));
  for (const side of [-1, 1]) {
    // Long pointy ears.
    const ear = new Mesh(new ConeGeometry(0.07, 0.34, 8), skin);
    ear.rotation.z = -side * (Math.PI / 2 + 0.25);
    ear.position.set(side * 0.38, 0.04, 0);
    head.add(ear);
  }
  // Helmet: a tin half-sphere with a dent.
  const helmet = new Mesh(new SphereGeometry(0.27, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), tin);
  helmet.position.set(0, 0.07, 0);
  helmet.scale.set(1, 0.9, 0.9);
  head.add(helmet);
  const dent = ball(tin, [0.08, 0.05, 0.05], [0.1, 0.27, 0.12]);
  dent.material = new MeshStandardMaterial({ color: 0x7f8791, roughness: 0.5, metalness: 0.4 });
  head.add(dent);

  // Two big white eyes with black pupils.
  const eyes: Mesh[] = [];
  for (const side of [-1, 1]) {
    const eye = ball(white, [0.1, 0.11, 0.05], [side * 0.11, 0.02, 0.2]);
    head.add(eye);
    eyes.push(eye);
    head.add(ball(black, [0.045, 0.055, 0.03], [side * 0.11, 0.0, 0.245]));
  }
  // A wide toothy grin.
  const mouth = new Group();
  mouth.position.set(0, -0.1, 0.2);
  const hole = new Mesh(new BoxGeometry(0.26, 0.07, 0.03), mouthDark);
  mouth.add(hole);
  for (const x of [-0.08, 0, 0.08]) {
    const tooth = new Mesh(new BoxGeometry(0.05, 0.04, 0.03), white);
    tooth.position.set(x, 0.03, 0.005);
    mouth.add(tooth);
  }
  head.add(mouth);

  // Stubby arms, pivoting at the shoulder so they can wave.
  const arms: Group[] = [];
  for (const side of [-1, 1]) {
    const arm = new Group();
    arm.position.set(side * 0.27, -0.12, 0);
    arm.add(ball(skin, [0.07, 0.17, 0.07], [side * 0.04, -0.1, 0]));
    visual.add(arm);
    arms.push(arm);
  }

  // State.
  let jeerLeft = 0;
  let jeerTotal = 1;
  let blinkAt = 3 + Math.random() * 2;
  let blinkUntil = 0;
  let popAge = -1;
  const bits: { mesh: Mesh; vx: number; vy: number; spin: number; star: boolean }[] = [];

  return {
    object,
    setPose(p) {
      object.position.set(p.x, p.y, 0);
      object.rotation.z = p.angle;
    },
    jeer(seconds) {
      jeerLeft = seconds;
      jeerTotal = seconds;
    },
    pop() {
      if (popAge >= 0) return;
      popAge = 0;
      visual.visible = false;
      object.rotation.z = 0;
      for (let i = 0; i < PUFFS; i++) {
        const mesh = new Mesh(
          puffGeometry,
          new MeshBasicMaterial({ color: i % 2 ? 0x8fe06a : 0x5fb23c, transparent: true }),
        );
        object.add(mesh);
        const a = (i / PUFFS) * Math.PI * 2;
        bits.push({
          mesh,
          vx: Math.cos(a) * 1.4,
          vy: Math.sin(a) * 1.4 + 0.6,
          spin: 0,
          star: false,
        });
      }
      for (let i = 0; i < STARS; i++) {
        const mesh = new Mesh(
          starGeometry,
          new MeshBasicMaterial({ color: 0xffd43b, transparent: true }),
        );
        object.add(mesh);
        const a = Math.PI * 0.15 + (i / (STARS - 1)) * Math.PI * 0.7;
        bits.push({ mesh, vx: Math.cos(a) * 2.2, vy: Math.sin(a) * 3.2, spin: 8, star: true });
      }
    },
    update(delta, elapsed) {
      if (popAge >= 0) {
        popAge += delta;
        const f = Math.min(1, popAge / POP_SECONDS);
        for (const b of bits) {
          b.mesh.position.x += b.vx * delta;
          b.mesh.position.y += b.vy * delta;
          if (b.star) b.vy -= 6 * delta;
          b.mesh.rotation.z += b.spin * delta;
          b.mesh.scale.setScalar(b.star ? 1 - f * 0.4 : 1 + f * 2.2);
          (b.mesh.material as MeshBasicMaterial).opacity = 1 - f * f;
        }
        if (f >= 1) {
          for (const b of bits) {
            object.remove(b.mesh);
            (b.mesh.material as MeshBasicMaterial).dispose();
          }
          bits.length = 0;
          popAge = -2;
          object.visible = false;
        }
        return;
      }
      if (popAge === -2) return;
      // Idle: a small bob and a blink every 3 to 5 seconds.
      let bob = Math.sin(elapsed * 3 + object.position.x) * 0.015;
      if (elapsed >= blinkAt) {
        blinkUntil = elapsed + 0.12;
        blinkAt = elapsed + 3 + Math.random() * 2;
      }
      const blinking = elapsed < blinkUntil;
      eyes.forEach((e) => e.scale.set(0.1, blinking ? 0.015 : 0.11, 0.05));

      let wave = 0;
      let wide = 1;
      if (jeerLeft > 0) {
        jeerLeft = Math.max(0, jeerLeft - delta);
        const f = 1 - jeerLeft / jeerTotal;
        bob = Math.abs(Math.sin(f * Math.PI * HOPS)) * HOP_HEIGHT;
        wave = Math.sin(f * Math.PI * 2 * HOPS * 2);
        wide = 2.2;
      }
      visual.position.y = bob;
      mouth.scale.set(1, wide, 1);
      arms[0].rotation.z = jeerLeft > 0 ? -2.3 - wave * 0.4 : -0.15;
      arms[1].rotation.z = jeerLeft > 0 ? 2.3 + wave * 0.4 : 0.15;
    },
  };
}
