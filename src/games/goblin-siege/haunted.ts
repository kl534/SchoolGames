/**
 * Haunted Castle scenery: a big friendly full moon, a dark castle silhouette with lit yellow
 * windows behind the forts, crooked fences, eight jack-o'-lanterns with smiling faces glowing on
 * the ground, six bats flapping in loops, three friendly white ghosts drifting and bobbing and a
 * little mist along the ground. Silly-spooky, never scary: every face smiles.
 */
import {
  BoxGeometry,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  SphereGeometry,
} from 'three';

export const BATS = 6;
export const GHOSTS = 3;
export const PUMPKINS = 8;

export interface Haunted {
  group: Group;
  update(elapsed: number): void;
}

const CASTLE_STONE = 0x1d1738;
const WINDOW = 0xffd54f;

/** The castle: a long dark wall, towers with cone roofs and a few lit windows. */
function castle(): Group {
  const g = new Group();
  const stone = new MeshLambertMaterial({ color: CASTLE_STONE });
  const light = new MeshBasicMaterial({ color: WINDOW });
  const wall = new Mesh(new BoxGeometry(34, 9, 3), stone);
  wall.position.y = 4.5;
  g.add(wall);
  // Battlements along the top of the wall.
  for (let i = 0; i < 12; i++) {
    const m = new Mesh(new BoxGeometry(1.4, 1.2, 3), stone);
    m.position.set(-15.5 + i * 2.8, 9.6, 0);
    g.add(m);
  }
  const towers: [number, number, number][] = [
    [-17, 14, 3],
    [-6, 19, 3.2],
    [7, 16, 2.8],
    [17, 21, 3.4],
  ];
  for (const [x, h, r] of towers) {
    const t = new Mesh(new CylinderGeometry(r, r * 1.05, h, 10), stone);
    t.position.set(x, h / 2, 0.5);
    g.add(t);
    const roof = new Mesh(new ConeGeometry(r * 1.3, r * 2.2, 10), stone);
    roof.position.set(x, h + r * 1.1, 0.5);
    g.add(roof);
    for (let k = 0; k < 2; k++) {
      const w = new Mesh(new BoxGeometry(0.9, 1.5, 0.1), light);
      w.position.set(x + (k ? 0.4 : -0.4) * 0.3, h * (0.55 + 0.2 * k), 0.5 + r + 0.05);
      g.add(w);
    }
  }
  // A big arched gate and lit windows in the wall.
  const gate = new Mesh(new BoxGeometry(3.4, 4.4, 0.1), new MeshBasicMaterial({ color: 0x0c0a1c }));
  gate.position.set(0, 2.2, 1.55);
  g.add(gate);
  for (const x of [-11, -8, 4, 11, 14]) {
    const w = new Mesh(new BoxGeometry(1, 1.6, 0.1), light);
    w.position.set(x, 6, 1.55);
    g.add(w);
  }
  return g;
}

/** A jack-o'-lantern: an orange ball, a smile and two eyes of glowing yellow, a green stalk. */
function pumpkin(): Group {
  const g = new Group();
  const skin = new Mesh(
    new SphereGeometry(0.7, 14, 10),
    new MeshLambertMaterial({ color: 0xff8f1f, emissive: 0x7a3a00 }),
  );
  skin.scale.set(1.15, 0.9, 1);
  skin.position.y = 0.62;
  g.add(skin);
  const stalk = new Mesh(
    new CylinderGeometry(0.07, 0.1, 0.25, 6),
    new MeshLambertMaterial({ color: 0x3f7a2e }),
  );
  stalk.position.y = 1.2;
  g.add(stalk);
  const glow = new MeshBasicMaterial({ color: 0xffe36b });
  for (const x of [-0.25, 0.25]) {
    const eye = new Mesh(new ConeGeometry(0.11, 0.2, 3), glow);
    eye.position.set(x, 0.78, 0.9 * 0.74);
    g.add(eye);
  }
  // A smile: a row of small glowing squares along a curve.
  for (let i = 0; i < 7; i++) {
    const t = (i - 3) / 3;
    const m = new Mesh(new BoxGeometry(0.1, 0.1, 0.05), glow);
    m.position.set(t * 0.4, 0.4 - (1 - t * t) * 0.08, 0.7 * 0.97);
    g.add(m);
  }
  return g;
}

/** A crooked fence: grey-black pickets leaning different ways with two rails. */
function fence(count: number, seed: number): Group {
  const g = new Group();
  const wood = new MeshLambertMaterial({ color: 0x2c2640 });
  for (let i = 0; i < count; i++) {
    const p = new Mesh(new BoxGeometry(0.28, 1.6 + ((i * 7 + seed) % 4) * 0.12, 0.12), wood);
    p.position.set(i * 0.6, 0.8, 0);
    p.rotation.z = (((i * 5 + seed) % 7) - 3) * 0.05;
    g.add(p);
  }
  for (const y of [0.55, 1.2]) {
    const rail = new Mesh(new BoxGeometry(count * 0.6, 0.1, 0.1), wood);
    rail.position.set((count * 0.6) / 2 - 0.3, y, -0.08);
    rail.rotation.z = (seed % 2 ? 1 : -1) * 0.02;
    g.add(rail);
  }
  return g;
}

/** A friendly bat: a round purple body, two ears, a smile and two wings that flap. */
function bat(): { group: Group; left: Mesh; right: Mesh } {
  const group = new Group();
  const fur = new MeshLambertMaterial({ color: 0x4a2d7a });
  const body = new Mesh(new SphereGeometry(0.28, 10, 8), fur);
  body.scale.set(1, 1.1, 0.8);
  group.add(body);
  for (const x of [-0.12, 0.12]) {
    const ear = new Mesh(new ConeGeometry(0.07, 0.2, 4), fur);
    ear.position.set(x, 0.3, 0);
    group.add(ear);
  }
  const eye = new MeshBasicMaterial({ color: 0xffffff });
  for (const x of [-0.09, 0.09]) {
    const e = new Mesh(new SphereGeometry(0.05, 6, 4), eye);
    e.position.set(x, 0.07, 0.2);
    group.add(e);
  }
  const smile = new Mesh(
    new BoxGeometry(0.16, 0.03, 0.03),
    new MeshBasicMaterial({ color: 0xffffff }),
  );
  smile.position.set(0, -0.07, 0.22);
  group.add(smile);
  const wingGeometry = new ConeGeometry(0.28, 0.85, 3);
  const left = new Mesh(wingGeometry, fur);
  left.rotation.z = Math.PI / 2;
  left.position.set(-0.62, 0, 0);
  const right = new Mesh(wingGeometry, fur);
  right.rotation.z = -Math.PI / 2;
  right.position.set(0.62, 0, 0);
  group.add(left, right);
  return { group, left, right };
}

/** A friendly ghost: a round white head and a wavy sheet, two eyes and a smile. */
function ghost(): Group {
  const g = new Group();
  const sheet = new MeshLambertMaterial({
    color: 0xf4f4ff,
    emissive: 0x6a6a90,
    transparent: true,
    opacity: 0.88,
  });
  const head = new Mesh(new SphereGeometry(0.9, 14, 10), sheet);
  head.position.y = 0.4;
  g.add(head);
  const body = new Mesh(new CylinderGeometry(0.9, 0.9, 1.4, 14, 1, true), sheet);
  body.position.y = -0.3;
  g.add(body);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const tail = new Mesh(new SphereGeometry(0.3, 8, 6), sheet);
    tail.position.set(Math.cos(a) * 0.62, -1, Math.sin(a) * 0.62);
    g.add(tail);
  }
  const dark = new MeshBasicMaterial({ color: 0x22204a });
  for (const x of [-0.3, 0.3]) {
    const eye = new Mesh(new SphereGeometry(0.12, 8, 6), dark);
    eye.scale.set(0.8, 1.2, 0.5);
    eye.position.set(x, 0.55, 0.82);
    g.add(eye);
  }
  for (let i = 0; i < 5; i++) {
    const t = (i - 2) / 2;
    const m = new Mesh(new SphereGeometry(0.06, 6, 4), dark);
    m.position.set(t * 0.3, 0.18 - (1 - t * t) * 0.12, 0.87);
    g.add(m);
  }
  return g;
}

export function buildHaunted(): Haunted {
  const group = new Group();

  // The big friendly full moon, with a soft halo, and a smile on it.
  const moon = new Mesh(new CircleGeometry(7, 32), new MeshBasicMaterial({ color: 0xfff3c4 }));
  moon.position.set(46, 30, -85);
  group.add(moon);
  const halo = new Mesh(
    new CircleGeometry(10.5, 32),
    new MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.18, depthWrite: false }),
  );
  halo.position.set(46, 30, -85.1);
  group.add(halo);
  const crater = new MeshBasicMaterial({ color: 0xe8d9a0 });
  for (const [x, y, r] of [
    [-2.4, 1.8, 1.1],
    [2.2, -1.2, 1.5],
    [-1, -3, 0.8],
  ] as const) {
    const c = new Mesh(new CircleGeometry(r, 16), crater);
    c.position.set(46 + x, 30 + y, -84.9);
    group.add(c);
  }

  const c = castle();
  c.position.set(18, 0, -62);
  group.add(c);

  // Crooked fences behind the forts, and jack-o'-lanterns on the ground.
  [
    [-14, -9, 0],
    [3, -10, 1],
    [44, -9, 2],
    [56, -10, 3],
  ].forEach(([x, z, seed]) => {
    const f = fence(14, seed);
    f.position.set(x, 0, z);
    group.add(f);
  });
  const pumpkinSpots: [number, number, number][] = [
    [-11, -3, 0.9],
    [-3, -5, 1.1],
    [6, -4, 0.8],
    [15, -6, 1.2],
    [38, -5, 1],
    [46, -3.5, 1.2],
    [55, -5, 0.9],
    [63, -4, 1.1],
  ];
  pumpkinSpots.slice(0, PUMPKINS).forEach(([x, z, s]) => {
    const p = pumpkin();
    p.position.set(x, 0, z);
    p.scale.setScalar(s);
    group.add(p);
  });

  // Mist along the ground: a few flat pale ovals.
  const mistMaterial = new MeshBasicMaterial({
    color: 0xc8c0ee,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const mist: Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const m = new Mesh(new SphereGeometry(1, 12, 6), mistMaterial);
    m.scale.set(7 + (i % 3) * 2, 0.45, 1);
    m.position.set(-8 + i * 13, 0.35, -7 - (i % 2) * 5);
    group.add(m);
    mist.push(m);
  }

  // Six bats that loop about the sky.
  const bats: { group: Group; left: Mesh; right: Mesh; cx: number; cy: number; phase: number }[] =
    [];
  for (let i = 0; i < BATS; i++) {
    const b = bat();
    b.group.scale.setScalar(1.4);
    group.add(b.group);
    bats.push({ ...b, cx: -4 + i * 13, cy: 15 + (i % 3) * 3.2, phase: i * 1.3 });
  }

  // Three friendly ghosts drifting and bobbing.
  const ghosts: { group: Group; x: number; y: number; z: number; phase: number }[] = [];
  (
    [
      [-6, 6, -14],
      [30, 12, -22],
      [58, 7, -16],
    ] as const
  )
    .slice(0, GHOSTS)
    .forEach(([x, y, z], i) => {
      const g = ghost();
      g.position.set(x, y, z);
      g.scale.setScalar(1.3);
      group.add(g);
      ghosts.push({ group: g, x, y, z, phase: i * 2.1 });
    });

  group.visible = false;
  return {
    group,
    update(elapsed) {
      bats.forEach((b) => {
        const a = elapsed * 0.5 + b.phase;
        b.group.position.set(
          b.cx + Math.cos(a) * 6,
          b.cy + Math.sin(a * 2) * 1.6,
          -18 - (b.cx % 5),
        );
        b.group.rotation.z = Math.cos(a * 2) * 0.25;
        const flap = Math.sin(elapsed * 12 + b.phase) * 0.6;
        b.left.rotation.y = flap;
        b.right.rotation.y = -flap;
      });
      ghosts.forEach((g) => {
        g.group.position.x = g.x + Math.sin(elapsed * 0.3 + g.phase) * 3;
        g.group.position.y = g.y + Math.sin(elapsed * 1.1 + g.phase) * 0.7;
      });
      mist.forEach((m, i) => {
        m.position.x += Math.sin(elapsed * 0.2 + i) * 0.003;
      });
    },
  };
}
