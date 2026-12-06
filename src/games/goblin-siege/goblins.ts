/**
 * A cartoon goblin: green, pointy-eared, grinning, in a little tunic. A helmeted goblin wears a
 * big steel helmet that clangs off on the first hard knock; the Goblin King is the same figure,
 * scaled up, with a purple cape, a gold crown and a bushy beard.
 */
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
  TorusGeometry,
} from 'three';
import { GOBLIN_H, KING_H, type GoblinKind } from './forts';
import type { BodyPose } from './physics';

export interface Goblin {
  object: Group;
  setPose(p: BodyPose): void;
  /** Hops twice and waves both arms for this long. */
  jeer(seconds: number): void;
  update(delta: number, elapsed: number): void;
  /** Hides the goblin and bursts into green smoke and stars (and, for the King, gold coins). */
  pop(): void;
  /** The steel helmet flies off spinning and fades; the goblin goes on bare-headed. */
  helmetOff(): void;
  /** The King flashes white and wobbles; after the first hit (`hitsLeft` 1) his crown is crooked. */
  kingHit(hitsLeft: number): void;
}

export const POP_SECONDS = 0.6;
const PUFFS = 8;
const STARS = 5;
const COINS = 8;
const KING_POP = 1.5; // a bigger pop for the King
export const HELMET_SECONDS = 0.8;
export const KING_WOBBLE_SECONDS = 0.5;
const HOPS = 2;
const HOP_HEIGHT = 0.25;

const GREEN = 0x6cc24a;
const skin = new MeshStandardMaterial({ color: GREEN, roughness: 0.8 });
const tunic = new MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.9 });
const hair = new MeshStandardMaterial({ color: 0x3e5a24, roughness: 1 });
const cape = new MeshStandardMaterial({ color: 0x7b3fb5, roughness: 0.8 });
const gold = new MeshStandardMaterial({ color: 0xffcc33, roughness: 0.3, metalness: 0.7 });
const gem = new MeshStandardMaterial({ color: 0xd62839, roughness: 0.2 });
const beard = new MeshStandardMaterial({ color: 0xd8d1c0, roughness: 1 });
const white = new MeshBasicMaterial({ color: 0xffffff });
const black = new MeshBasicMaterial({ color: 0x15151a });
const mouthDark = new MeshBasicMaterial({ color: 0x3a1020 });
const sphere = new SphereGeometry(1, 16, 12);
const puffGeometry = new SphereGeometry(0.18, 8, 6);
const starGeometry = new OctahedronGeometry(0.12);
const coinGeometry = new CylinderGeometry(0.11, 0.11, 0.03, 12);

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

export function createGoblin(kind: GoblinKind = 'plain'): Goblin {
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
  // Bare head: a little tuft of hair.
  const tuft = new Mesh(new ConeGeometry(0.05, 0.14, 6), hair);
  tuft.position.set(0, 0.25, 0);
  head.add(tuft);

  // A steel helmet: a big dome, a brim and a line of rivets. It has its own materials, so it can fade.
  let helmet: Group | null = null;
  let helmetMaterials: MeshStandardMaterial[] = [];
  if (kind === 'helmet') {
    helmet = new Group();
    const steel = new MeshStandardMaterial({
      color: 0xb8c0c8,
      roughness: 0.35,
      metalness: 0.6,
      transparent: true,
    });
    const rivetMaterial = new MeshStandardMaterial({
      color: 0x7f8791,
      roughness: 0.4,
      metalness: 0.6,
      transparent: true,
    });
    helmetMaterials = [steel, rivetMaterial];
    const dome = new Mesh(new SphereGeometry(0.33, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), steel);
    dome.position.set(0, 0.09, 0);
    dome.scale.set(1, 0.85, 0.95);
    helmet.add(dome);
    const brim = new Mesh(new TorusGeometry(0.325, 0.035, 6, 20), steel);
    brim.rotation.x = Math.PI / 2;
    brim.position.set(0, 0.1, 0);
    helmet.add(brim);
    for (let i = 0; i < 7; i++) {
      const rivet = ball(rivetMaterial, [0.03, 0.03, 0.03], [0, 0, 0]);
      rivet.position.set((i - 3) * 0.085, 0.19, 0.3 - Math.abs(i - 3) * 0.018);
      helmet.add(rivet);
    }
    head.add(helmet);
  }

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

  // The King: the same figure, scaled up, with a cape, a beard and a crown.
  const crown = new Group();
  const flashers: MeshStandardMaterial[] = [];
  if (kind === 'king') {
    const back = new Mesh(new BoxGeometry(0.62, 0.8, 0.04), cape);
    back.position.set(0, -0.08, -0.24);
    visual.add(back);
    const shoulders = new Mesh(new CylinderGeometry(0.2, 0.3, 0.16, 12), cape);
    shoulders.position.set(0, -0.08, -0.05);
    visual.add(shoulders);
    for (const [x, y, r] of [
      [-0.12, -0.13, 0.1],
      [0, -0.17, 0.12],
      [0.12, -0.13, 0.1],
      [-0.06, -0.22, 0.08],
      [0.07, -0.22, 0.08],
    ]) {
      head.add(ball(beard, [r, r * 1.1, r * 0.8], [x, y, 0.18]));
    }
    crown.position.set(0, 0.2, 0);
    const band = new Mesh(new CylinderGeometry(0.2, 0.22, 0.1, 12), gold);
    crown.add(band);
    for (const x of [-0.14, 0, 0.14]) {
      const point = new Mesh(new ConeGeometry(0.06, 0.16, 5), gold);
      point.position.set(x, 0.12, 0);
      crown.add(point);
      crown.add(ball(gem, [0.035, 0.035, 0.035], [x, 0.21, 0]));
    }
    crown.add(ball(gem, [0.04, 0.04, 0.04], [0, 0, 0.215]));
    head.add(crown);
    visual.scale.setScalar(KING_H / GOBLIN_H);
    // The King has his own materials, so a hit can flash him white without every goblin flashing.
    visual.traverse((o) => {
      const m = o instanceof Mesh ? o.material : null;
      if (o instanceof Mesh && m instanceof MeshStandardMaterial) {
        o.material = m.clone();
        flashers.push(o.material as MeshStandardMaterial);
      }
    });
  }

  // State.
  let kingHitAge = -1;
  let helmetFlight: { age: number; vx: number; vy: number } | null = null;
  let jeerLeft = 0;
  let jeerTotal = 1;
  let blinkAt = 3 + Math.random() * 2;
  let blinkUntil = 0;
  let popAge = -1;
  const bits: { mesh: Mesh; vx: number; vy: number; spin: number; star: boolean }[] = [];
  const bigger = kind === 'king' ? KING_POP : 1;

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
      const kingPop = kind === 'king' ? 2 : 1;
      for (let i = 0; i < PUFFS * kingPop; i++) {
        const mesh = new Mesh(
          puffGeometry,
          new MeshBasicMaterial({ color: i % 2 ? 0x8fe06a : 0x5fb23c, transparent: true }),
        );
        object.add(mesh);
        const a = (i / (PUFFS * kingPop)) * Math.PI * 2;
        bits.push({
          mesh,
          vx: Math.cos(a) * 1.4 * bigger,
          vy: (Math.sin(a) * 1.4 + 0.6) * bigger,
          spin: 0,
          star: false,
        });
      }
      for (let i = 0; i < STARS * kingPop; i++) {
        const mesh = new Mesh(
          starGeometry,
          new MeshBasicMaterial({ color: 0xffd43b, transparent: true }),
        );
        object.add(mesh);
        const a = Math.PI * 0.15 + (i / (STARS * kingPop - 1)) * Math.PI * 0.7;
        bits.push({
          mesh,
          vx: Math.cos(a) * 2.2 * bigger,
          vy: Math.sin(a) * 3.2 * bigger,
          spin: 8,
          star: true,
        });
      }
      if (kind === 'king') {
        for (let i = 0; i < COINS; i++) {
          const mesh = new Mesh(
            coinGeometry,
            new MeshBasicMaterial({ color: 0xffcc33, transparent: true }),
          );
          mesh.rotation.x = Math.PI / 2;
          object.add(mesh);
          const a = Math.PI * 0.1 + (i / (COINS - 1)) * Math.PI * 0.8;
          bits.push({
            mesh,
            vx: Math.cos(a) * 2.8,
            vy: Math.sin(a) * 4.2,
            spin: 10,
            star: true,
          });
        }
      }
    },
    helmetOff() {
      if (!helmet || helmetFlight) return;
      helmetFlight = { age: 0, vx: 2.2, vy: 4.5 };
    },
    kingHit(hitsLeft) {
      if (kind !== 'king') return;
      kingHitAge = 0;
      if (hitsLeft <= 1) {
        // The crown slips to one side.
        crown.rotation.z = -0.55;
        crown.position.set(0.07, 0.19, 0);
      }
    },
    update(delta, elapsed) {
      if (helmet && helmetFlight) {
        const f = helmetFlight;
        f.age += delta;
        f.vy -= 14 * delta;
        helmet.position.x += f.vx * delta;
        helmet.position.y += f.vy * delta;
        helmet.rotation.z -= 11 * delta;
        const fade = Math.max(0, 1 - f.age / HELMET_SECONDS);
        for (const m of helmetMaterials) m.opacity = fade;
        if (f.age >= HELMET_SECONDS) {
          helmet.parent?.remove(helmet);
          helmet = null;
        }
      }
      if (kingHitAge >= 0) {
        kingHitAge += delta;
        const f = Math.min(1, kingHitAge / KING_WOBBLE_SECONDS);
        for (const m of flashers) {
          m.emissive.setHex(0xffffff);
          m.emissiveIntensity = (1 - f) * 0.9;
        }
        visual.rotation.z = Math.sin(kingHitAge * 38) * 0.14 * (1 - f);
        if (f >= 1) {
          kingHitAge = -1;
          visual.rotation.z = 0;
          for (const m of flashers) m.emissiveIntensity = 0;
        }
      }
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
