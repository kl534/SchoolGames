/** The wooden catapult: a frame on four wheels, a throwing arm with a bucket, and a rope coil. */
import {
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  TorusGeometry,
  Vector3,
} from 'three';
import { LAUNCH_POINT } from './rules';

const PIVOT = { x: -0.4, y: 1.0 };
const ARM_LENGTH = Math.hypot(LAUNCH_POINT.x - PIVOT.x, LAUNCH_POINT.y - PIVOT.y);
/** Arm direction (radians from +x) at rest, with the bucket at the launch point. */
export const REST_ANGLE = Math.atan2(LAUNCH_POINT.y - PIVOT.y, LAUNCH_POINT.x - PIVOT.x);
/** How far the arm swings back, in radians, at full power. */
const WIND_SWEEP = (130 * Math.PI) / 180;
/** The whole forward swing, with a small overshoot bounce. */
export const FIRE_SECONDS = 0.35;
const SNAP = 0.15;
const OVERSHOOT = (14 * Math.PI) / 180;

export interface Catapult {
  object: Group;
  /** 0 at rest .. 1 fully wound back. */
  setWind(t: number): void;
  /** Swings the arm forward with a small overshoot bounce. */
  fire(): void;
  setGlow(on: boolean): void;
  update(delta: number): void;
  /** Where the bucket's middle is, in the world. */
  bucket(): Vector3;
}

export function createCatapult(): Catapult {
  const object = new Group();
  const wood = new MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.9 });
  const dark = new MeshStandardMaterial({ color: 0x5e3b1c, roughness: 0.9 });
  const frameMaterials = [wood, dark];
  const add = (mesh: Mesh, parent: Group = object) => {
    parent.add(mesh);
    return mesh;
  };

  for (const z of [-0.5, 0.5]) {
    // Side beams, wheels and an upright to hold the arm.
    const beam = add(new Mesh(new BoxGeometry(2.8, 0.2, 0.2), wood));
    beam.position.set(-0.2, 0.6, z);
    for (const x of [-1.1, 0.7]) {
      const wheel = add(new Mesh(new CylinderGeometry(0.45, 0.45, 0.16, 16), dark));
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(x, 0.45, z * 1.15);
      const hub = add(new Mesh(new CylinderGeometry(0.12, 0.12, 0.2, 8), wood));
      hub.rotation.x = Math.PI / 2;
      hub.position.set(x, 0.45, z * 1.15);
    }
    const upright = add(new Mesh(new BoxGeometry(0.2, 0.9, 0.2), wood));
    upright.position.set(PIVOT.x, 1.05, z);
    const brace = add(new Mesh(new BoxGeometry(0.2, 0.9, 0.2), wood));
    brace.position.set(PIVOT.x + 0.35, 0.95, z);
    brace.rotation.z = 0.5;
  }
  // The crossbar the arm stops against, and a rope coil on the back.
  const cross = add(new Mesh(new BoxGeometry(0.2, 0.2, 1.2), dark));
  cross.position.set(0.55, 1.35, 0);
  const rope = add(
    new Mesh(new TorusGeometry(0.28, 0.07, 8, 16), new MeshStandardMaterial({ color: 0xd2b27a })),
  );
  rope.position.set(-1.2, 0.95, 0.55);

  // The arm swings about z at the pivot; its length runs along local +x.
  const arm = new Group();
  arm.position.set(PIVOT.x, PIVOT.y, 0);
  object.add(arm);
  const stick = add(new Mesh(new BoxGeometry(ARM_LENGTH + 0.5, 0.16, 0.22), wood), arm);
  stick.position.x = (ARM_LENGTH + 0.5) / 2 - 0.5;
  const axle = add(new Mesh(new CylinderGeometry(0.14, 0.14, 1.1, 10), dark), arm);
  axle.rotation.x = Math.PI / 2;
  // The bucket stays level whatever the arm does, so a rock in it never tips out.
  const bucketHolder = new Group();
  bucketHolder.position.x = ARM_LENGTH;
  arm.add(bucketHolder);
  const cupMaterial = dark.clone();
  cupMaterial.side = DoubleSide;
  const cup = add(
    new Mesh(new CylinderGeometry(0.5, 0.34, 0.4, 14, 1, true), cupMaterial),
    bucketHolder,
  );
  cup.position.y = -0.2;
  const floor = add(new Mesh(new CylinderGeometry(0.32, 0.32, 0.06, 14), dark), bucketHolder);
  floor.position.y = -0.38;

  let wind = 0;
  /** Seconds into the forward swing, or -1 when not swinging. */
  let swing = -1;
  let from = 0;
  let glow = false;
  let glowTime = 0;
  const point = new Vector3();

  const angleFor = (w: number) => REST_ANGLE + WIND_SWEEP * w;
  const apply = (angle: number) => {
    arm.rotation.z = angle;
    bucketHolder.rotation.z = -angle;
  };
  apply(angleFor(0));

  return {
    object,
    setWind(t) {
      wind = Math.min(1, Math.max(0, t));
      swing = -1;
      apply(angleFor(wind));
    },
    fire() {
      from = arm.rotation.z;
      swing = 0;
    },
    setGlow(on) {
      glow = on;
      if (!on) frameMaterials.forEach((m) => m.emissive.setHex(0x000000));
    },
    update(delta) {
      if (swing >= 0) {
        swing += delta;
        let angle: number;
        if (swing < SNAP) {
          const s = swing / SNAP;
          angle = from + (REST_ANGLE - OVERSHOOT - from) * (s * s);
        } else {
          // Settle back to rest from the overshoot with a small bounce.
          const s = Math.min(1, (swing - SNAP) / (FIRE_SECONDS - SNAP));
          angle = REST_ANGLE - OVERSHOOT * Math.cos(s * Math.PI * 1.5) * (1 - s);
        }
        apply(angle);
        if (swing >= FIRE_SECONDS) {
          swing = -1;
          apply(angleFor(wind));
        }
      }
      if (glow) {
        glowTime += delta;
        const pulse = 0.35 + 0.25 * Math.sin(glowTime * 6);
        frameMaterials.forEach((m) => m.emissive.setRGB(pulse, pulse * 0.8, 0.05));
      }
    },
    bucket() {
      // The bucket's middle: the end of the arm, lifted a little into the cup.
      const a = arm.rotation.z;
      return point.set(
        object.position.x + PIVOT.x + ARM_LENGTH * Math.cos(a),
        object.position.y + PIVOT.y + ARM_LENGTH * Math.sin(a),
        object.position.z,
      );
    },
  };
}
