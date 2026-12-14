/**
 * Dino Valley scenery: big ferns and palm-like cycads at both edges, a friendly long-neck dinosaur
 * behind the forts whose neck bobs slowly as it grazes, two pterodactyls flapping in big loops high
 * up, a dinosaur skeleton (ribs and a skull) half in the ground to one side, a nest of three
 * spotted eggs by the catapult and steam puffing from a hot spring. Three.js only.
 */
import {
  CylinderGeometry,
  ConeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  SphereGeometry,
  TorusGeometry,
} from 'three';

export const STEAM_PUFFS = 7;
/** Where the hot spring sits (x, z) and how high a puff rises before it fades. */
export const SPRING_AT: [number, number] = [20, -8];
export const STEAM_RISE = 6;
/** The two pterodactyls: loop centre (x, y, z), loop radius and seconds per loop. */
export const PTERODACTYLS: { x: number; y: number; z: number; r: number; period: number }[] = [
  { x: 14, y: 17, z: -30, r: 16, period: 22 },
  { x: 44, y: 21, z: -38, r: 20, period: 28 },
];
/** The long-neck's neck bobs this much (radians) every `NECK_PERIOD` seconds. */
export const NECK_SWING = 0.28;
export const NECK_PERIOD = 6;

export interface Dino {
  group: Group;
  update(elapsed: number, delta: number): void;
}

const lambert = (color: number) => new MeshLambertMaterial({ color });

/** A fern: a ring of long arched green fronds. */
function fern(): Group {
  const g = new Group();
  const greens = [lambert(0x2e7d32), lambert(0x388e3c), lambert(0x43a047)];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const frond = new Mesh(new ConeGeometry(0.28, 3.4, 4), greens[i % 3]);
    frond.scale.z = 0.25;
    frond.position.set(Math.cos(a) * 0.9, 1.3, Math.sin(a) * 0.9);
    frond.rotation.set(Math.sin(a) * 0.7, -a, -Math.cos(a) * 0.7);
    g.add(frond);
  }
  return g;
}

/** A cycad: a short scaly trunk under a crown of stiff arched leaves. */
function cycad(): Group {
  const g = new Group();
  const trunk = new Mesh(new CylinderGeometry(0.4, 0.6, 3.2, 7), lambert(0x6d4c41));
  trunk.position.y = 1.6;
  g.add(trunk);
  const leaf = lambert(0x558b2f);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const frond = new Mesh(new ConeGeometry(0.22, 3.2, 4), leaf);
    frond.scale.z = 0.3;
    frond.position.set(Math.cos(a) * 1.0, 3.5, Math.sin(a) * 1.0);
    frond.rotation.set(Math.sin(a) * 1.15, -a, -Math.cos(a) * 1.15);
    g.add(frond);
  }
  return g;
}

/** A long-neck dinosaur: a big round body, four legs, a tail, and a neck and head that bob. */
function longNeck(): { group: Group; neck: Group } {
  const g = new Group();
  const skin = lambert(0x8bc34a);
  const belly = lambert(0xdce775);
  const body = new Mesh(new SphereGeometry(4.2, 12, 8), skin);
  body.scale.set(1.5, 0.9, 0.9);
  body.position.y = 6.2;
  g.add(body);
  const under = new Mesh(new SphereGeometry(3.6, 10, 6), belly);
  under.scale.set(1.4, 0.55, 0.8);
  under.position.y = 4.9;
  g.add(under);
  for (const [x, z] of [
    [-3.4, -1.6],
    [-3.4, 1.6],
    [3.4, -1.6],
    [3.4, 1.6],
  ]) {
    const leg = new Mesh(new CylinderGeometry(0.85, 1.0, 4.6, 8), skin);
    leg.position.set(x, 2.3, z);
    g.add(leg);
  }
  const tail = new Mesh(new ConeGeometry(1.5, 9, 8), skin);
  tail.rotation.z = Math.PI / 2 + 0.25;
  tail.position.set(-9.5, 5.4, 0);
  g.add(tail);
  for (let i = 0; i < 4; i++) {
    const spot = new Mesh(new SphereGeometry(0.7, 6, 4), lambert(0x689f38));
    spot.position.set(-2.4 + i * 1.9, 9.1 - (i % 2) * 0.2, 0.4 - (i % 3) * 0.7);
    g.add(spot);
  }
  // The neck pivots at the front of the body; it points up and forward, the head at its tip.
  const neck = new Group();
  neck.position.set(5.2, 7.2, 0);
  const stalk = new Mesh(new CylinderGeometry(0.7, 1.3, 9, 8), skin);
  stalk.position.set(2.2, 4.3, 0);
  stalk.rotation.z = -0.45;
  neck.add(stalk);
  const head = new Mesh(new SphereGeometry(1.1, 10, 8), skin);
  head.scale.set(1.4, 0.9, 0.9);
  head.position.set(4.6, 8.7, 0);
  neck.add(head);
  for (const z of [-0.6, 0.6]) {
    const eye = new Mesh(
      new SphereGeometry(0.22, 6, 4),
      new MeshBasicMaterial({ color: 0x1b1b1b }),
    );
    eye.position.set(5.2, 9.1, z);
    neck.add(eye);
  }
  g.add(neck);
  return { group: g, neck };
}

/** A pterodactyl: a small body, a long beak and crest, and two wings that flap. */
function pterodactyl(): { group: Group; wings: Group[] } {
  const g = new Group();
  const skin = lambert(0xbf7a4a);
  const body = new Mesh(new SphereGeometry(0.7, 8, 6), skin);
  body.scale.set(1.5, 0.7, 0.7);
  g.add(body);
  const beak = new Mesh(new ConeGeometry(0.22, 1.8, 6), lambert(0xd9a066));
  beak.rotation.z = -Math.PI / 2;
  beak.position.x = 1.9;
  g.add(beak);
  const crest = new Mesh(new ConeGeometry(0.2, 1.1, 4), skin);
  crest.rotation.z = Math.PI / 2 + 0.3;
  crest.position.set(-1.0, 0.35, 0);
  g.add(crest);
  const wings: Group[] = [];
  for (const side of [-1, 1]) {
    const wing = new Group();
    const sail = new Mesh(new ConeGeometry(1.0, 4.4, 3), lambert(0xd8925a));
    sail.rotation.set(Math.PI / 2, 0, 0);
    sail.scale.x = 1.8;
    sail.position.z = side * 2.2;
    sail.rotation.x = side * (Math.PI / 2);
    wing.add(sail);
    g.add(wing);
    wings.push(wing);
  }
  return { group: g, wings };
}

/** A dinosaur skeleton half in the ground: a row of curved ribs (rings) and a big skull. */
function skeleton(): Group {
  const g = new Group();
  const bone = lambert(0xf1e7d0);
  for (let i = 0; i < 5; i++) {
    const rib = new Mesh(
      new TorusGeometry(1.5 - Math.abs(i - 2) * 0.22, 0.14, 5, 12, Math.PI),
      bone,
    );
    rib.position.set(i * 0.9, 0, 0);
    rib.rotation.y = Math.PI / 2;
    g.add(rib);
  }
  const spine = new Mesh(new CylinderGeometry(0.14, 0.14, 4.4, 6), bone);
  spine.rotation.z = Math.PI / 2;
  spine.position.set(1.8, 1.45, 0);
  g.add(spine);
  const skull = new Mesh(new SphereGeometry(1.1, 8, 6), bone);
  skull.scale.set(1.7, 0.8, 0.8);
  skull.position.set(-2.6, 0.3, 0);
  g.add(skull);
  const socket = lambert(0x3e2f23);
  for (const z of [-0.45, 0.45]) {
    const eye = new Mesh(new SphereGeometry(0.28, 6, 4), socket);
    eye.position.set(-3.1, 0.65, z);
    g.add(eye);
  }
  for (let i = 0; i < 4; i++) {
    const tooth = new Mesh(new ConeGeometry(0.1, 0.4, 4), bone);
    tooth.rotation.x = Math.PI;
    tooth.position.set(-3.6 + i * 0.35, -0.2, 0.3);
    g.add(tooth);
  }
  return g;
}

/** A nest: a ring of twigs round three cream eggs with brown spots. */
function nest(): Group {
  const g = new Group();
  const twig = lambert(0x6d4c41);
  const ring = new Mesh(new TorusGeometry(0.75, 0.16, 5, 14), twig);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.16;
  g.add(ring);
  const shell = lambert(0xf5efd8);
  const spot = lambert(0x8d6e63);
  [
    [-0.3, 0.1],
    [0.32, 0.12],
    [0, -0.32],
  ].forEach(([x, z]) => {
    const egg = new Mesh(new SphereGeometry(0.3, 8, 6), shell);
    egg.scale.set(0.85, 1.15, 0.85);
    egg.position.set(x, 0.45, z);
    g.add(egg);
    for (const [dx, dy, dz] of [
      [0.14, 0.12, 0.18],
      [-0.16, 0.0, 0.2],
      [0.04, 0.26, 0.1],
    ]) {
      const dot = new Mesh(new SphereGeometry(0.06, 4, 3), spot);
      dot.position.set(x + dx, 0.45 + dy, z + dz);
      g.add(dot);
    }
  });
  return g;
}

export function buildDino(): Dino {
  const group = new Group();

  // Ferns and cycads at both edges.
  [
    [-18, -5, 1.2],
    [-14, -9, 1.0],
    [-21, -11, 1.3],
    [66, -5, 1.2],
    [71, -9, 1.0],
    [62, -11, 1.3],
  ].forEach(([x, z, s], i) => {
    const plant = i % 2 === 0 ? cycad() : fern();
    plant.position.set(x, 0, z);
    plant.scale.setScalar(s);
    group.add(plant);
  });
  [
    [4, -14, 0.9],
    [38, -13, 1.1],
    [52, -15, 1.0],
  ].forEach(([x, z, s]) => {
    const plant = fern();
    plant.position.set(x, 0, z);
    plant.scale.setScalar(s);
    group.add(plant);
  });

  const walker = longNeck();
  walker.group.position.set(12, 0, -26);
  walker.group.scale.setScalar(1.15);
  group.add(walker.group);

  const flyers = PTERODACTYLS.map((f) => {
    const p = pterodactyl();
    group.add(p.group);
    return { ...f, ...p };
  });

  const bones = skeleton();
  bones.position.set(-9, -0.55, -4.5);
  bones.rotation.y = 0.35;
  group.add(bones);

  const eggs = nest();
  eggs.position.set(3.0, 0, 4.4);
  group.add(eggs);

  // A hot spring: a turquoise pool with steam puffs rising and fading out of it.
  const pool = new Mesh(
    new CylinderGeometry(3, 3, 0.1, 16),
    new MeshBasicMaterial({ color: 0x4dd0e1 }),
  );
  pool.position.set(SPRING_AT[0], 0.05, SPRING_AT[1]);
  group.add(pool);
  const puffs = Array.from({ length: STEAM_PUFFS }, (_, i) => {
    const material = new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 });
    const mesh = new Mesh(new SphereGeometry(0.9, 8, 6), material);
    group.add(mesh);
    return { mesh, material, phase: i / STEAM_PUFFS, sway: i * 1.7 };
  });

  group.visible = false;
  return {
    group,
    update(elapsed) {
      walker.neck.rotation.z = -Math.sin((elapsed / NECK_PERIOD) * Math.PI * 2) * NECK_SWING;
      for (const f of flyers) {
        const a = (elapsed / f.period) * Math.PI * 2;
        f.group.position.set(f.x + Math.cos(a) * f.r, f.y + Math.sin(a * 2) * 1.5, f.z);
        f.group.rotation.y = Math.sin(a) > 0 ? Math.PI : 0;
        const flap = Math.sin(elapsed * 4 + f.x) * 0.5;
        f.wings[0].rotation.x = flap;
        f.wings[1].rotation.x = -flap;
      }
      for (const p of puffs) {
        const t = (elapsed * 0.18 + p.phase) % 1;
        p.mesh.position.set(
          SPRING_AT[0] + Math.sin(elapsed * 0.6 + p.sway) * 0.6,
          0.4 + t * STEAM_RISE,
          SPRING_AT[1],
        );
        p.mesh.scale.setScalar(0.6 + t * 1.4);
        p.material.opacity = 0.55 * (1 - t);
      }
    },
  };
}
