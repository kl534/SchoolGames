/**
 * Jungle Temple scenery: big leafy trees at the sides and back, vines hanging from the top edge of
 * the far background (never low enough to cover a fort), a waterfall into a pool at the back, a
 * stepped temple with a carved stone face, three parrots that hop and flap and two monkeys
 * swinging on branches. Cheerful and bright.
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
  PlaneGeometry,
  SphereGeometry,
} from 'three';

export const PARROTS = 3;
export const MONKEYS = 2;
/** Vines hang from the top edge of the far background: none ends lower than this (m). */
export const VINE_BOTTOM_MIN = 20;
/** Where the vines hang (z): far behind the forts, so their bottoms stay clear of the tallest fort. */
export const VINE_Z = -26;

export interface Jungle {
  group: Group;
  update(elapsed: number, delta: number): void;
}

const LEAVES = [0x2e8b3a, 0x3fa34d, 0x56b84a];

/** A big leafy tree: a thick trunk and a crown of overlapping green balls. */
function tree(height: number, crown: number, seed: number): Group {
  const g = new Group();
  const bark = new MeshLambertMaterial({ color: 0x6b4a2b });
  const trunk = new Mesh(new CylinderGeometry(0.55, 0.9, height, 8), bark);
  trunk.position.y = height / 2;
  g.add(trunk);
  for (let i = 0; i < 6; i++) {
    const ball = new Mesh(
      new SphereGeometry(crown * (0.5 + 0.12 * ((i + seed) % 3)), 10, 8),
      new MeshLambertMaterial({ color: LEAVES[(i + seed) % 3] }),
    );
    const a = (i / 6) * Math.PI * 2 + seed;
    ball.position.set(
      Math.cos(a) * crown * 0.55,
      height + Math.sin(a * 1.7) * crown * 0.25,
      Math.sin(a) * crown * 0.3,
    );
    g.add(ball);
  }
  return g;
}

/** A vine: a thin green rope with a few leaves, hanging from `top` down to `bottom`. */
function vine(top: number, bottom: number, sway: number): Group {
  const g = new Group();
  const length = top - bottom;
  const rope = new Mesh(
    new CylinderGeometry(0.07, 0.07, length, 5),
    new MeshLambertMaterial({ color: 0x3b7a2a }),
  );
  rope.position.y = -length / 2;
  g.add(rope);
  const leaf = new MeshLambertMaterial({ color: 0x4fb04a });
  for (let i = 1; i <= 4; i++) {
    const l = new Mesh(new SphereGeometry(0.28, 6, 4), leaf);
    l.scale.set(1, 0.5, 0.3);
    l.position.set(i % 2 ? 0.25 : -0.25, -length * (i / 5), 0.02);
    l.rotation.z = i % 2 ? 0.6 : -0.6;
    g.add(l);
  }
  g.position.y = top;
  g.rotation.z = sway;
  return g;
}

/** The stepped temple: four boxes getting smaller, a carved face on the second, a dark doorway. */
function temple(): Group {
  const g = new Group();
  const stone = new MeshLambertMaterial({ color: 0x7e8a6e });
  const dark = new MeshLambertMaterial({ color: 0x4b5443 });
  const moss = new MeshLambertMaterial({ color: 0x5f8f3a });
  const steps = [
    [26, 4, 9],
    [20, 4, 8],
    [14, 4, 7],
    [8, 4, 6],
  ];
  let y = 0;
  steps.forEach(([w, h, d], i) => {
    const box = new Mesh(new BoxGeometry(w, h, d), i % 2 ? dark : stone);
    box.position.y = y + h / 2;
    g.add(box);
    const top = new Mesh(new BoxGeometry(w * 0.9, 0.3, d * 0.9), moss);
    top.position.y = y + h + 0.1;
    g.add(top);
    y += h;
  });
  // The carved face on the second step: two eyes, a nose and a grinning mouth.
  const carve = new MeshLambertMaterial({ color: 0x2b3126 });
  const faceY = 6;
  const z = 4 + 0.05;
  for (const side of [-1, 1]) {
    const eye = new Mesh(new BoxGeometry(2.2, 1.4, 0.3), carve);
    eye.position.set(side * 3.5, faceY + 0.8, z);
    g.add(eye);
    const brow = new Mesh(new BoxGeometry(3, 0.5, 0.3), carve);
    brow.position.set(side * 3.5, faceY + 2.1, z);
    brow.rotation.z = side * -0.25;
    g.add(brow);
  }
  const nose = new Mesh(new BoxGeometry(1.2, 2.2, 0.3), carve);
  nose.position.set(0, faceY + 0.3, z);
  g.add(nose);
  const mouth = new Mesh(new BoxGeometry(8, 0.9, 0.3), carve);
  mouth.position.set(0, faceY - 1.4, z);
  g.add(mouth);
  for (let i = -3; i <= 3; i++) {
    const tooth = new Mesh(new BoxGeometry(0.7, 0.9, 0.35), stone);
    tooth.position.set(i * 1.05, faceY - 1.4, z + 0.02);
    g.add(tooth);
  }
  return g;
}

/** A parrot: a red body, a yellow-and-blue wing and tail, a pale face and a hooked beak. */
function parrot(): { group: Group; wing: Mesh } {
  const g = new Group();
  const red = new MeshLambertMaterial({ color: 0xe53935 });
  const yellow = new MeshLambertMaterial({ color: 0xffd54f });
  const blue = new MeshLambertMaterial({ color: 0x2f7fe0 });
  const body = new Mesh(new SphereGeometry(0.7, 10, 8), red);
  body.scale.set(0.8, 1.1, 0.7);
  g.add(body);
  const head = new Mesh(new SphereGeometry(0.4, 8, 6), red);
  head.position.set(0.15, 0.85, 0);
  g.add(head);
  const face = new Mesh(new SphereGeometry(0.2, 6, 4), new MeshBasicMaterial({ color: 0xffffff }));
  face.position.set(0.4, 0.9, 0.18);
  g.add(face);
  const beak = new Mesh(new ConeGeometry(0.16, 0.4, 5), yellow);
  beak.rotation.z = -Math.PI / 2;
  beak.position.set(0.6, 0.8, 0);
  g.add(beak);
  const tail = new Mesh(new BoxGeometry(0.3, 1.3, 0.1), blue);
  tail.position.set(-0.35, -0.9, 0);
  tail.rotation.z = 0.25;
  g.add(tail);
  const wing = new Mesh(new BoxGeometry(0.9, 0.35, 0.08), yellow);
  wing.position.set(-0.35, 0.1, 0.5);
  g.add(wing);
  return { group: g, wing };
}

/** A monkey hanging from a branch by one arm: a brown body, a pale face and a long tail. */
function monkey(): Group {
  const g = new Group();
  const brown = new MeshLambertMaterial({ color: 0x8a5a2e });
  const tan = new MeshLambertMaterial({ color: 0xe0b98a });
  const body = new Mesh(new SphereGeometry(0.8, 10, 8), brown);
  body.scale.set(0.8, 1.1, 0.7);
  body.position.y = -2;
  g.add(body);
  const head = new Mesh(new SphereGeometry(0.5, 10, 8), brown);
  head.position.y = -0.95;
  g.add(head);
  const face = new Mesh(new SphereGeometry(0.34, 8, 6), tan);
  face.scale.set(1, 0.9, 0.5);
  face.position.set(0, -0.95, 0.38);
  g.add(face);
  const eyes = new MeshBasicMaterial({ color: 0x1b1b22 });
  for (const side of [-1, 1]) {
    const eye = new Mesh(new SphereGeometry(0.06, 5, 4), eyes);
    eye.position.set(side * 0.14, -0.88, 0.62);
    g.add(eye);
    const ear = new Mesh(new SphereGeometry(0.2, 6, 4), tan);
    ear.position.set(side * 0.5, -0.9, 0);
    g.add(ear);
  }
  const arm = new Mesh(new CylinderGeometry(0.1, 0.1, 1.4, 5), brown);
  arm.position.set(0.3, -0.2, 0);
  arm.rotation.z = -0.25;
  g.add(arm);
  const tail = new Mesh(new CylinderGeometry(0.07, 0.07, 2.2, 5), brown);
  tail.position.set(-0.6, -2.7, 0);
  tail.rotation.z = 0.7;
  g.add(tail);
  return g;
}

export function buildJungle(): Jungle {
  const group = new Group();

  // Big trees at the sides and the back (none in front of the forts' play line).
  (
    [
      [-12, -14, 16, 6],
      [-3, -22, 20, 7],
      [58, -15, 17, 6],
      [67, -24, 21, 7],
      [14, -34, 19, 7],
      [40, -32, 18, 6],
    ] as const
  ).forEach(([x, z, h, c], i) => {
    const t = tree(h, c, i);
    t.position.set(x, 0, z);
    group.add(t);
  });

  // The waterfall: a mossy cliff, white stripes that slide down it, and a pool at its foot.
  const cliff = new Mesh(new BoxGeometry(10, 26, 6), new MeshLambertMaterial({ color: 0x5d6b4e }));
  cliff.position.set(48, 13, -52);
  group.add(cliff);
  const water = new MeshBasicMaterial({ color: 0xe9f8ff, transparent: true, opacity: 0.9 });
  const stripes: Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const s = new Mesh(new PlaneGeometry(0.9, 6), water);
    s.position.set(44.5 + i * 1.8, 20, -48.9);
    group.add(s);
    stripes.push(s);
  }
  const pool = new Mesh(new CircleGeometry(7, 20), new MeshLambertMaterial({ color: 0x3aa6d8 }));
  pool.rotation.x = -Math.PI / 2;
  pool.scale.set(1.3, 0.5, 1);
  pool.position.set(48, 0.05, -44);
  group.add(pool);

  // The temple, behind and to the left of the forts.
  const t = temple();
  t.position.set(4, 0, -58);
  group.add(t);

  // Vines hang from the top edge of the far background.
  const vines: Group[] = [];
  for (let i = 0; i < 14; i++) {
    const bottom = VINE_BOTTOM_MIN + ((i * 7) % 5);
    const v = vine(40, bottom, 0);
    v.position.set(-14 + i * 6.2, 40, VINE_Z);
    group.add(v);
    vines.push(v);
  }

  // Three parrots on the trees' low branches that hop and flap.
  const parrots: { group: Group; wing: Mesh; base: number; phase: number }[] = [];
  (
    [
      [60.5, 8.5, -14.2],
      [-10, 9.5, -12.5],
      [16, 11, -32.5],
    ] as const
  )
    .slice(0, PARROTS)
    .forEach(([x, y, z], i) => {
      const p = parrot();
      p.group.position.set(x, y, z);
      p.group.scale.setScalar(1.3);
      group.add(p.group);
      parrots.push({ ...p, base: y, phase: i * 1.7 });
    });

  // Two monkeys swinging on branches that stick out from the trees.
  const monkeys: { pivot: Group; phase: number }[] = [];
  (
    [
      [55.5, 14, -13.5],
      [-6.5, 15, -20.5],
    ] as const
  )
    .slice(0, MONKEYS)
    .forEach(([x, y, z], i) => {
      const branch = new Mesh(
        new CylinderGeometry(0.18, 0.28, 5, 6),
        new MeshLambertMaterial({ color: 0x6b4a2b }),
      );
      branch.rotation.z = Math.PI / 2;
      branch.position.set(x, y, z);
      group.add(branch);
      const pivot = new Group();
      pivot.position.set(x, y, z);
      pivot.add(monkey());
      group.add(pivot);
      monkeys.push({ pivot, phase: i * 2.3 });
    });

  group.visible = false;
  return {
    group,
    update(elapsed) {
      stripes.forEach((s, i) => {
        s.position.y = 20 - ((elapsed * 6 + i * 2.3) % 12);
        s.visible = s.position.y > 8;
      });
      vines.forEach((v, i) => (v.rotation.z = Math.sin(elapsed * 0.7 + i) * 0.03));
      parrots.forEach((p) => {
        const hop = Math.max(0, Math.sin(elapsed * 2.4 + p.phase));
        p.group.position.y = p.base + hop * 0.5;
        p.wing.rotation.z = Math.sin(elapsed * 14 + p.phase) * 0.6 * (hop > 0.05 ? 1 : 0.2);
      });
      monkeys.forEach((m) => (m.pivot.rotation.z = Math.sin(elapsed * 1.2 + m.phase) * 0.35));
    },
  };
}
