/**
 * Pirate Cove scenery: a blue sea band behind the beach with gentle wave stripes, six palm trees,
 * a friendly goblin pirate ship far out that bobs, a few seagulls and a treasure chest on the sand.
 */
import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  SphereGeometry,
} from 'three';

export const PALM_COUNT = 6;
export const SEAGULLS = 4;
export const SEA_Z = { near: -20, far: -90 };
export const SHIP_Z = -40;

export interface Pirate {
  group: Group;
  update(elapsed: number, delta: number): void;
}

/** A palm tree: a curved trunk of stacked tilted segments and a crown of green fronds. */
function palmTree(lean: number): Group {
  const palm = new Group();
  const trunk = new MeshLambertMaterial({ color: 0x9a6b3a });
  const frond = new MeshLambertMaterial({ color: 0x3fa34d });
  let x = 0;
  let y = 0;
  for (let i = 0; i < 6; i++) {
    const angle = lean * (i + 1) * 0.06;
    const seg = new Mesh(new CylinderGeometry(0.2 - i * 0.015, 0.24 - i * 0.015, 1, 6), trunk);
    seg.position.set(x + Math.sin(angle) * 0.5, y + Math.cos(angle) * 0.5, 0);
    seg.rotation.z = -angle;
    palm.add(seg);
    x += Math.sin(angle);
    y += Math.cos(angle);
  }
  const crown = new Group();
  crown.position.set(x, y, 0);
  for (let i = 0; i < 7; i++) {
    const leaf = new Mesh(new ConeGeometry(0.28, 2.2, 4), frond);
    const a = (i / 7) * Math.PI * 2;
    leaf.scale.set(1, 1, 0.3);
    leaf.rotation.z = Math.PI / 2 + Math.cos(a) * 0.5 - 0.3;
    leaf.rotation.y = a;
    leaf.position.set(Math.cos(a) * 0.9, -0.15 + Math.sin(a) * 0.05, Math.sin(a) * 0.9);
    leaf.lookAt(crown.position.x + Math.cos(a) * 3, y - 0.8, Math.sin(a) * 3);
    crown.add(leaf);
  }
  for (const [cx, cz] of [
    [0.15, 0.1],
    [-0.15, 0.05],
  ]) {
    const nut = new Mesh(new SphereGeometry(0.16, 8, 6), trunk);
    nut.position.set(cx, -0.3, cz);
    crown.add(nut);
  }
  palm.add(crown);
  return palm;
}

/** The goblin pirate ship: a brown hull, a mast, a white sail with a grinning goblin face. */
function ship(): Group {
  const g = new Group();
  const wood = new MeshLambertMaterial({ color: 0x7a4a24 });
  const dark = new MeshLambertMaterial({ color: 0x4a2c14 });
  const hull = new Mesh(new BoxGeometry(9, 2.2, 2.6), wood);
  hull.position.y = 1.1;
  g.add(hull);
  for (const side of [-1, 1]) {
    const prow = new Mesh(new BoxGeometry(2.4, 2.2, 2.6), wood);
    prow.position.set(side * 5, 1.9, 0);
    prow.rotation.z = side * -0.5;
    g.add(prow);
  }
  const rail = new Mesh(new BoxGeometry(9.4, 0.3, 2.8), dark);
  rail.position.y = 2.3;
  g.add(rail);
  const mast = new Mesh(new CylinderGeometry(0.16, 0.2, 9, 6), dark);
  mast.position.y = 6.2;
  g.add(mast);
  const sail = new Mesh(
    new PlaneGeometry(5.2, 5.4),
    new MeshBasicMaterial({ color: 0xffffff, side: 2 }),
  );
  sail.position.set(0, 6.4, 0.35);
  g.add(sail);
  // A grinning green goblin face on the sail.
  const green = new MeshBasicMaterial({ color: 0x6cc24a });
  const black = new MeshBasicMaterial({ color: 0x15151a });
  const face = new Mesh(new SphereGeometry(1.5, 14, 10), green);
  face.scale.set(1, 0.9, 0.05);
  face.position.set(0, 6.6, 0.45);
  g.add(face);
  for (const side of [-1, 1]) {
    const ear = new Mesh(new ConeGeometry(0.3, 1.2, 6), green);
    ear.rotation.z = -side * (Math.PI / 2 + 0.2);
    ear.position.set(side * 1.7, 6.9, 0.45);
    g.add(ear);
    const eye = new Mesh(new SphereGeometry(0.28, 8, 6), black);
    eye.scale.z = 0.1;
    eye.position.set(side * 0.55, 6.9, 0.55);
    g.add(eye);
  }
  const grin = new Mesh(new BoxGeometry(1.4, 0.22, 0.05), black);
  grin.position.set(0, 6.0, 0.55);
  g.add(grin);
  const flag = new Mesh(
    new BoxGeometry(1.4, 0.8, 0.05),
    new MeshBasicMaterial({ color: 0x15151a }),
  );
  flag.position.set(0.8, 10.2, 0);
  g.add(flag);
  return g;
}

/** A treasure chest: a brown box with a rounded gold-banded lid and a gold lock. */
function chest(): Group {
  const g = new Group();
  const wood = new MeshLambertMaterial({ color: 0x8a5a2e });
  const gold = new MeshLambertMaterial({ color: 0xffd54f });
  const base = new Mesh(new BoxGeometry(1.4, 0.7, 0.9), wood);
  base.position.y = 0.35;
  g.add(base);
  const lid = new Mesh(new CylinderGeometry(0.45, 0.45, 1.4, 10, 1, false, 0, Math.PI), wood);
  lid.rotation.z = Math.PI / 2;
  lid.rotation.y = Math.PI / 2;
  lid.position.y = 0.7;
  g.add(lid);
  for (const x of [-0.5, 0.5]) {
    const band = new Mesh(new BoxGeometry(0.1, 0.78, 0.95), gold);
    band.position.set(x, 0.39, 0);
    g.add(band);
  }
  const lock = new Mesh(new BoxGeometry(0.2, 0.22, 0.05), gold);
  lock.position.set(0, 0.62, 0.47);
  g.add(lock);
  const coins = new Mesh(new SphereGeometry(0.2, 8, 6), gold);
  coins.scale.set(1, 0.4, 1);
  coins.position.set(0.9, 0.08, 0.3);
  g.add(coins);
  return g;
}

export function buildPirate(): Pirate {
  const group = new Group();

  // The sea: a blue band behind the beach, with lighter wave stripes that drift sideways.
  const sea = new Mesh(
    new PlaneGeometry(260, SEA_Z.near - SEA_Z.far),
    new MeshLambertMaterial({ color: 0x2f9fd8 }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(30, 0.04, (SEA_Z.near + SEA_Z.far) / 2);
  group.add(sea);
  const stripes: Mesh[] = [];
  const foam = new MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.55 });
  for (let i = 0; i < 14; i++) {
    const stripe = new Mesh(new PlaneGeometry(6 + (i % 3) * 2, 0.35), foam);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(-30 + i * 9, 0.07, SEA_Z.near - 6 - (i % 7) * 8);
    group.add(stripe);
    stripes.push(stripe);
  }

  // Palm trees on the sand, behind the fort.
  const palms: Group[] = [];
  [-14, -2, 14, 36, 52, 66].slice(0, PALM_COUNT).forEach((x, i) => {
    const palm = palmTree(i % 2 === 0 ? 1 : -1);
    palm.position.set(x, 0, -12 - (i % 3) * 2.5);
    palm.scale.setScalar(1.3 + (i % 2) * 0.25);
    group.add(palm);
    palms.push(palm);
  });

  const boat = ship();
  boat.position.set(8, 0, SHIP_Z);
  group.add(boat);

  // A few seagulls: white Vs gliding slowly.
  const gullMaterial = new MeshBasicMaterial({ color: 0xffffff });
  const gulls: { group: Group; wings: Mesh[]; speed: number }[] = [];
  for (let i = 0; i < SEAGULLS; i++) {
    const gull = new Group();
    const wings = [-1, 1].map((side) => {
      const wing = new Mesh(new BoxGeometry(0.8, 0.09, 0.09), gullMaterial);
      wing.position.x = side * 0.38;
      wing.rotation.z = side * -0.45;
      gull.add(wing);
      return wing;
    });
    gull.position.set(-6 + i * 24, 14 + (i % 3) * 2.5, -22 - (i % 2) * 7);
    gull.scale.setScalar(1.4);
    group.add(gull);
    gulls.push({ group: gull, wings, speed: 1.2 + i * 0.35 });
  }

  const treasure = chest();
  treasure.position.set(3.2, 0, 2.6);
  treasure.rotation.y = 0.35;
  group.add(treasure);

  group.visible = false;
  return {
    group,
    update(elapsed, delta) {
      stripes.forEach((stripe, i) => {
        stripe.position.x = -30 + ((i * 9 + elapsed * 0.8) % 126);
        stripe.scale.x = 0.8 + Math.sin(elapsed * 0.7 + i) * 0.2;
      });
      boat.position.y = Math.sin(elapsed * 0.9) * 0.25;
      boat.rotation.z = Math.sin(elapsed * 0.7) * 0.03;
      gulls.forEach((b, i) => {
        b.group.position.x += b.speed * delta;
        if (b.group.position.x > 90) b.group.position.x = -20;
        const flap = Math.sin(elapsed * 4 + i * 2) * 0.3;
        b.wings[0].rotation.z = -0.45 + flap;
        b.wings[1].rotation.z = 0.45 - flap;
      });
      for (const palm of palms) palm.rotation.z = Math.sin(elapsed * 0.5 + palm.position.x) * 0.012;
    },
  };
}
