/**
 * Robot Factory scenery: big gears turning slowly on the back wall, steam pipes that puff white
 * clouds now and then, rows of blinking red and green lights, a friendly robot arm that waves,
 * hazard stripes along the floor edges and a few crates. Bright enough to read clearly.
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

export const GEARS = 5;
export const PIPES = 3;
export const LIGHT_ROWS = 3;
export const LIGHTS_PER_ROW = 12;
export const CRATES = 7;
/** Seconds between a steam pipe's puffs. */
export const PUFF_EVERY = 4;

export interface Factory {
  group: Group;
  update(elapsed: number): void;
}

const STEEL = 0x78909c;
const DARK_STEEL = 0x37474f;

/** A gear: a thick ring with teeth around it, spokes across and a hub. */
function gear(radius: number, teeth: number, color: number): Group {
  const g = new Group();
  const metal = new MeshLambertMaterial({ color });
  const ring = new Mesh(new TorusGeometry(radius * 0.8, radius * 0.14, 8, 28), metal);
  g.add(ring);
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const tooth = new Mesh(new BoxGeometry(radius * 0.26, radius * 0.3, 0.5), metal);
    tooth.position.set(Math.cos(a) * radius * 0.95, Math.sin(a) * radius * 0.95, 0);
    tooth.rotation.z = a - Math.PI / 2;
    g.add(tooth);
  }
  for (let i = 0; i < 3; i++) {
    const spoke = new Mesh(new BoxGeometry(radius * 1.5, radius * 0.1, 0.3), metal);
    spoke.rotation.z = (i / 3) * Math.PI;
    g.add(spoke);
  }
  const hub = new Mesh(new CylinderGeometry(radius * 0.2, radius * 0.2, 0.7, 12), metal);
  hub.rotation.x = Math.PI / 2;
  g.add(hub);
  return g;
}

/** A steam pipe: a fat steel tube standing up with a flange, and a nozzle at the top. */
function pipe(height: number): Group {
  const g = new Group();
  const metal = new MeshLambertMaterial({ color: STEEL });
  const tube = new Mesh(new CylinderGeometry(0.6, 0.6, height, 12), metal);
  tube.position.y = height / 2;
  g.add(tube);
  for (const y of [0.5, height * 0.55]) {
    const flange = new Mesh(new CylinderGeometry(0.85, 0.85, 0.25, 12), metal);
    flange.position.y = y;
    g.add(flange);
  }
  const nozzle = new Mesh(new CylinderGeometry(0.8, 0.6, 0.5, 12), metal);
  nozzle.position.y = height + 0.2;
  g.add(nozzle);
  return g;
}

/** A friendly robot arm: a base, two arm segments, a hand with two fingers that waves. */
function arm(): { group: Group; upper: Group; hand: Group } {
  const group = new Group();
  const yellow = new MeshLambertMaterial({ color: 0xffc107 });
  const steel = new MeshLambertMaterial({ color: STEEL });
  const base = new Mesh(new CylinderGeometry(1.6, 2, 1.2, 14), steel);
  base.position.y = 0.6;
  group.add(base);
  const upper = new Group();
  upper.position.y = 1.2;
  const bar = new Mesh(new BoxGeometry(0.9, 5, 0.9), yellow);
  bar.position.y = 2.5;
  upper.add(bar);
  const elbow = new Mesh(new SphereGeometry(0.7, 12, 8), steel);
  elbow.position.y = 5;
  upper.add(elbow);
  const hand = new Group();
  hand.position.y = 5;
  const fore = new Mesh(new BoxGeometry(0.7, 3.2, 0.7), yellow);
  fore.position.y = 1.6;
  hand.add(fore);
  for (const x of [-0.35, 0.35]) {
    const finger = new Mesh(new BoxGeometry(0.22, 1.1, 0.5), steel);
    finger.position.set(x, 3.7, 0);
    hand.add(finger);
  }
  upper.add(hand);
  group.add(upper);
  return { group, upper, hand };
}

/** A hazard stripe: a long low strip of yellow and black slanted bands. */
function hazard(length: number): Group {
  const g = new Group();
  const yellow = new MeshLambertMaterial({ color: 0xffd600 });
  const black = new MeshLambertMaterial({ color: 0x212121 });
  const bands = Math.floor(length / 0.9);
  for (let i = 0; i < bands; i++) {
    const m = new Mesh(new BoxGeometry(0.45, 0.06, 0.7), i % 2 ? black : yellow);
    m.position.set(i * 0.5, 0.04, 0);
    g.add(m);
  }
  return g;
}

/** A crate of wood with steel corners. */
function crate(size: number): Group {
  const g = new Group();
  const box = new Mesh(
    new BoxGeometry(size, size, size),
    new MeshLambertMaterial({ color: 0xa1887f }),
  );
  box.position.y = size / 2;
  g.add(box);
  const strap = new MeshLambertMaterial({ color: DARK_STEEL });
  for (const y of [0.08, size - 0.08]) {
    const s = new Mesh(new BoxGeometry(size * 1.02, 0.1, size * 1.02), strap);
    s.position.y = y;
    g.add(s);
  }
  return g;
}

export function buildFactory(): Factory {
  const group = new Group();

  // The back wall: a big steel panel with a darker band along the top.
  const wall = new Mesh(
    new BoxGeometry(150, 30, 0.5),
    new MeshLambertMaterial({ color: 0x455a64 }),
  );
  wall.position.set(26, 15, -48);
  group.add(wall);
  const band = new Mesh(
    new BoxGeometry(150, 3, 0.6),
    new MeshLambertMaterial({ color: DARK_STEEL }),
  );
  band.position.set(26, 26, -47.8);
  group.add(band);

  // Big gears on the wall, turning slowly (neighbours the other way).
  const gears: { group: Group; speed: number }[] = [];
  (
    [
      [-4, 13, 6, 12, 0x90a4ae],
      [9, 20, 4.5, 10, 0xb0bec5],
      [30, 15, 7.5, 14, 0x90a4ae],
      [48, 21, 5, 10, 0xb0bec5],
      [58, 12, 6, 12, 0x90a4ae],
    ] as const
  )
    .slice(0, GEARS)
    .forEach(([x, y, r, teeth, color], i) => {
      const g = gear(r, teeth, color);
      g.position.set(x, y, -46);
      group.add(g);
      gears.push({ group: g, speed: (i % 2 ? -1 : 1) * (0.18 + 0.03 * i) });
    });

  // Steam pipes with a puff of white cloud every now and then.
  const puffs: { mesh: Mesh; x: number; y: number; phase: number; material: MeshBasicMaterial }[] =
    [];
  [
    [-9, -12, 9],
    [16, -14, 11],
    [42, -12, 8],
  ]
    .slice(0, PIPES)
    .forEach(([x, z, h], i) => {
      const p = pipe(h);
      p.position.set(x, 0, z);
      group.add(p);
      for (let k = 0; k < 3; k++) {
        const material = new MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        });
        const mesh = new Mesh(new SphereGeometry(1, 10, 8), material);
        mesh.visible = false;
        group.add(mesh);
        puffs.push({ mesh, x, y: h + 0.8, phase: i * 1.3 + k * 0.35, material });
      }
    });

  // Rows of blinking red and green lights along the wall.
  const redOn = new MeshBasicMaterial({ color: 0xff5252 });
  const redOff = new MeshBasicMaterial({ color: 0x6a2b2b });
  const greenOn = new MeshBasicMaterial({ color: 0x69f0ae });
  const greenOff = new MeshBasicMaterial({ color: 0x1f5a3d });
  const lights: { mesh: Mesh; on: MeshBasicMaterial; off: MeshBasicMaterial; i: number }[] = [];
  for (let row = 0; row < LIGHT_ROWS; row++) {
    for (let k = 0; k < LIGHTS_PER_ROW; k++) {
      const red = (k + row) % 2 === 0;
      const mesh = new Mesh(new SphereGeometry(0.28, 8, 6), red ? redOn : greenOn);
      mesh.position.set(-6 + k * 5.6, 5.5 + row * 2.2, -47.3);
      group.add(mesh);
      lights.push({
        mesh,
        on: red ? redOn : greenOn,
        off: red ? redOff : greenOff,
        i: row * 7 + k,
      });
    }
  }

  // The friendly robot arm, waving.
  const a = arm();
  a.group.position.set(37, 0, -20);
  a.group.scale.setScalar(1.3);
  group.add(a.group);

  // Hazard stripes along the floor edges (front and back), and a few crates.
  for (const [x, z] of [
    [-12, 4.2],
    [20, 4.2],
    [52, 4.2],
    [-12, -3.2],
    [20, -3.2],
    [52, -3.2],
  ] as const) {
    const h = hazard(24);
    h.position.set(x, 0, z);
    group.add(h);
  }
  (
    [
      [-10, -5, 1.4],
      [-8.4, -5, 1],
      [4, -7, 1.6],
      [34, -6, 1.2],
      [44, -5, 1.6],
      [45.7, -5, 1],
      [58, -6, 1.4],
    ] as const
  )
    .slice(0, CRATES)
    .forEach(([x, z, s]) => {
      const c = crate(s);
      c.position.set(x, 0, z);
      group.add(c);
    });

  group.visible = false;
  return {
    group,
    update(elapsed) {
      gears.forEach((g) => (g.group.rotation.z = elapsed * g.speed));
      puffs.forEach((p) => {
        // A puff lives 1.6 s of every PUFF_EVERY: it rises, swells and fades.
        const age = (((elapsed + p.phase) % PUFF_EVERY) - 0) / 1.6;
        const live = age >= 0 && age < 1;
        p.mesh.visible = live;
        if (live) {
          p.mesh.position.set(p.x + age * 0.8, p.y + age * 3.2, -12);
          p.mesh.scale.setScalar(0.6 + age * 1.4);
          p.material.opacity = 0.8 * Math.sin(Math.PI * age);
        }
      });
      lights.forEach((l) => {
        l.mesh.material = Math.floor(elapsed * 1.2 + l.i * 0.37) % 3 === 0 ? l.off : l.on;
      });
      a.upper.rotation.z = Math.sin(elapsed * 0.7) * 0.18;
      a.hand.rotation.z = Math.sin(elapsed * 4) * 0.5;
    },
  };
}
