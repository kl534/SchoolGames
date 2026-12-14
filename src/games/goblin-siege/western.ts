/**
 * Wild West Town scenery: two flat-topped red mesas far behind, a row of old-west building fronts
 * at z -45 (a saloon with swinging doors and a sign, a general store, a sheriff's office with a
 * star, a water tower on stilts), three tumbleweeds rolling slowly across the ground behind the
 * forts and wrapping round, a wagon wheel and a hitching post by the catapult, and two vultures
 * circling high. Three.js only.
 */
import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  SphereGeometry,
  TorusGeometry,
} from 'three';

export const MESAS = 2;
export const TUMBLEWEEDS = 3;
export const VULTURES = 2;
/** The tumbleweeds roll between these two x and start again. */
export const TUMBLE_FROM = -30;
export const TUMBLE_TO = 90;

export interface Western {
  group: Group;
  update(elapsed: number, delta: number): void;
}

const lambert = (color: number) => new MeshLambertMaterial({ color });

/** A flat-topped red mesa: a wide stepped block of rock with darker bands. */
function mesa(width: number, height: number): Group {
  const g = new Group();
  const rock = lambert(0xb5502f);
  const band = lambert(0x8f3d24);
  const base = new Mesh(new CylinderGeometry(width * 0.42, width * 0.5, height * 0.6, 7), rock);
  base.position.y = height * 0.3;
  g.add(base);
  const top = new Mesh(new CylinderGeometry(width * 0.36, width * 0.42, height * 0.4, 7), rock);
  top.position.y = height * 0.8;
  g.add(top);
  const stripe = new Mesh(
    new CylinderGeometry(width * 0.425, width * 0.43, height * 0.08, 7),
    band,
  );
  stripe.position.y = height * 0.58;
  g.add(stripe);
  return g;
}

/** A plain building front: a box wall with a taller flat false front on top and a dark door. */
function front(w: number, h: number, wall: number, trim: number): Group {
  const g = new Group();
  const body = new Mesh(new BoxGeometry(w, h, 2), lambert(wall));
  body.position.y = h / 2;
  g.add(body);
  const top = new Mesh(new BoxGeometry(w + 0.4, 1.2, 0.5), lambert(trim));
  top.position.set(0, h + 0.6, 0.9);
  g.add(top);
  const door = new Mesh(new BoxGeometry(1.2, 2.2, 0.1), lambert(0x3e2a1c));
  door.position.set(0, 1.1, 1.02);
  g.add(door);
  for (const x of [-w * 0.3, w * 0.3]) {
    const win = new Mesh(new BoxGeometry(1.1, 1.1, 0.1), lambert(0xffe08a));
    win.position.set(x, h * 0.6, 1.02);
    g.add(win);
  }
  return g;
}

/** The saloon: a front with two swinging doors and a hanging sign. */
function saloon(): { group: Group; doors: Group[] } {
  const group = front(6.5, 4.4, 0x9c6b3c, 0x6d4526);
  const doors: Group[] = [];
  for (const side of [-1, 1]) {
    const hinge = new Group();
    hinge.position.set(side * 0.7, 0, 1.15);
    const leaf = new Mesh(new BoxGeometry(0.6, 1.2, 0.08), lambert(0x5a3a22));
    leaf.position.set(-side * 0.3, 1.1, 0);
    hinge.add(leaf);
    group.add(hinge);
    doors.push(hinge);
  }
  const sign = new Mesh(new BoxGeometry(3.2, 0.9, 0.12), lambert(0xfff1c2));
  sign.position.set(0, 5.3, 1.25);
  group.add(sign);
  const word = new Mesh(new BoxGeometry(2.4, 0.25, 0.14), lambert(0x6b2b14));
  word.position.set(0, 5.3, 1.3);
  group.add(word);
  return { group, doors };
}

/** The sheriff's office: a front with a gold star on its false front. */
function sheriff(): Group {
  const g = front(5.5, 3.8, 0xc9a77a, 0x7a5a38);
  const star = new Mesh(new CylinderGeometry(0.55, 0.55, 0.1, 5), lambert(0xffd54f));
  star.rotation.x = Math.PI / 2;
  star.position.set(0, 4.4, 1.2);
  g.add(star);
  return g;
}

/** A water tower: a barrel on four tall stilts with a cone roof. */
function waterTower(): Group {
  const g = new Group();
  const wood = lambert(0x7b5230);
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    const leg = new Mesh(new BoxGeometry(0.25, 6, 0.25), wood);
    leg.position.set(x, 3, z);
    g.add(leg);
  }
  const tank = new Mesh(new CylinderGeometry(1.8, 1.8, 2.8, 12), lambert(0x9c6b3c));
  tank.position.y = 7.4;
  g.add(tank);
  const roof = new Mesh(new CylinderGeometry(0.1, 2, 1, 12), lambert(0x5a3a22));
  roof.position.y = 9.3;
  g.add(roof);
  return g;
}

/** A tumbleweed: a ball of crossed thin brown rings. */
function tumbleweed(): Group {
  const g = new Group();
  const twig = new MeshBasicMaterial({ color: 0x8d6a3a });
  for (let i = 0; i < 3; i++) {
    const ring = new Mesh(new TorusGeometry(0.7, 0.05, 4, 12), twig);
    ring.rotation.set(i * 1.05, i * 0.7, i * 0.4);
    g.add(ring);
  }
  return g;
}

/** A wagon wheel: a rim, a hub and eight spokes. */
function wheel(): Group {
  const g = new Group();
  const wood = lambert(0x7b5230);
  g.add(new Mesh(new TorusGeometry(0.8, 0.08, 6, 16), wood));
  g.add(new Mesh(new SphereGeometry(0.14, 8, 6), wood));
  for (let i = 0; i < 4; i++) {
    const spoke = new Mesh(new BoxGeometry(1.6, 0.07, 0.07), wood);
    spoke.rotation.z = (i / 4) * Math.PI;
    g.add(spoke);
  }
  return g;
}

/** A hitching post: two uprights and a rail across. */
function hitchingPost(): Group {
  const g = new Group();
  const wood = lambert(0x6d4526);
  for (const x of [-0.9, 0.9]) {
    const post = new Mesh(new BoxGeometry(0.2, 1.3, 0.2), wood);
    post.position.set(x, 0.65, 0);
    g.add(post);
  }
  const rail = new Mesh(new BoxGeometry(2.2, 0.16, 0.16), wood);
  rail.position.y = 1.1;
  g.add(rail);
  return g;
}

/** A vulture: a dark body with two wings. */
function vulture(): { group: Group; wings: Mesh[] } {
  const group = new Group();
  const dark = new MeshBasicMaterial({ color: 0x2b2024 });
  const body = new Mesh(new SphereGeometry(0.3, 6, 4), dark);
  body.scale.set(1.4, 0.7, 0.8);
  group.add(body);
  const wings = [-1, 1].map((side) => {
    const wing = new Mesh(new BoxGeometry(1.5, 0.08, 0.5), dark);
    wing.position.x = side * 0.8;
    group.add(wing);
    return wing;
  });
  return { group, wings };
}

export function buildWestern(): Western {
  const group = new Group();

  // Two red mesas far behind.
  [
    [-4, -95, 34, 20],
    [48, -100, 40, 24],
  ]
    .slice(0, MESAS)
    .forEach(([x, z, w, h]) => {
      const m = mesa(w, h);
      m.position.set(x, 0, z);
      group.add(m);
    });

  // The town: a row of fronts at z -45.
  const town = new Group();
  town.position.z = -45;
  const hall = saloon();
  hall.group.position.x = 6;
  const store = front(5.5, 3.6, 0x6f9a8d, 0x4a6e63);
  store.position.x = 15;
  const office = sheriff();
  office.position.x = -3;
  const tower = waterTower();
  tower.position.x = 25;
  town.add(hall.group, store, office, tower);
  const farStore = front(5, 3.4, 0xc98a5b, 0x8a5a38);
  farStore.position.x = 40;
  town.add(farStore);
  group.add(town);

  // Tumbleweeds rolling across behind the forts.
  const weeds: { weed: Group; speed: number; start: number }[] = [];
  for (let i = 0; i < TUMBLEWEEDS; i++) {
    const weed = tumbleweed();
    weed.position.z = -12 - i * 4;
    group.add(weed);
    weeds.push({ weed, speed: 1.4 + i * 0.5, start: i * 40 });
  }

  // A wagon wheel and a hitching post by the catapult.
  const cartWheel = wheel();
  cartWheel.position.set(-2.4, 0.8, 3.6);
  cartWheel.rotation.set(0, 0.4, 0.1);
  group.add(cartWheel);
  const post = hitchingPost();
  post.position.set(3.6, 0, 4.4);
  post.rotation.y = 0.25;
  group.add(post);

  // Two vultures circling high.
  const birds: { group: Group; wings: Mesh[]; phase: number }[] = [];
  for (let i = 0; i < VULTURES; i++) {
    const v = vulture();
    v.group.scale.setScalar(1.4);
    group.add(v.group);
    birds.push({ ...v, phase: i * 3 });
  }

  group.visible = false;
  return {
    group,
    update(elapsed) {
      for (const d of hall.doors)
        d.rotation.y = Math.sin(elapsed * 1.3) * 0.5 * Math.sign(d.position.x);
      for (const w of weeds) {
        const span = TUMBLE_TO - TUMBLE_FROM;
        const x = TUMBLE_FROM + ((elapsed * w.speed + w.start) % span);
        w.weed.position.x = x;
        w.weed.position.y = 0.7 + Math.abs(Math.sin(elapsed * 1.5 + w.start)) * 0.5;
        w.weed.rotation.z = -x * 1.4;
      }
      birds.forEach((b, i) => {
        const t = elapsed * 0.3 + b.phase;
        b.group.position.set(
          14 + i * 30 + Math.cos(t) * 12,
          20 + Math.sin(t * 2) * 1.2,
          -30 + Math.sin(t) * 6,
        );
        b.group.rotation.y = Math.sin(t) > 0 ? 0 : Math.PI;
        const flap = Math.sin(elapsed * 2 + b.phase) * 0.08;
        b.wings[0].rotation.z = flap;
        b.wings[1].rotation.z = -flap;
      });
    },
  };
}
