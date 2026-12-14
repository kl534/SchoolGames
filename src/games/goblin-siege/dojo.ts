/**
 * Ninja Dojo scenery: a tall red pagoda with curved roofs far behind, a red torii gate to one side,
 * five cherry blossom trees with pink petals drifting slowly down across the scene, six paper
 * lanterns on a string that glow warm and sway, bamboo clumps at both edges and a small stone
 * lantern by the catapult. Three.js only.
 */
import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three';

export const PETALS = 60;
export const LANTERNS = 6;
export const CHERRY_TREES: [number, number, number][] = [
  [-8, -14, 1],
  [12, -22, 1.2],
  [36, -17, 1],
  [54, -14, 1.1],
  [68, -24, 1.3],
];
/** The petals fall inside this box (x from, x to) and wrap round to the top. */
export const PETAL_X: [number, number] = [-20, 80];
export const PETAL_TOP = 13;

export interface Dojo {
  group: Group;
  update(elapsed: number, delta: number): void;
}

const lambert = (color: number) => new MeshLambertMaterial({ color });
const RED = 0xc62828;
const DARK = 0x2b2024;

/** A pagoda: five stacked red storeys, each under a wide dark roof that curves up at the corners. */
function pagoda(): Group {
  const g = new Group();
  const red = lambert(RED);
  const roof = lambert(0x33272b);
  const gold = lambert(0xd9a441);
  let y = 0;
  for (let i = 0; i < 5; i++) {
    const w = 11 - i * 1.6;
    const body = new Mesh(new BoxGeometry(w * 0.7, 3, w * 0.7), red);
    body.position.y = y + 1.5;
    g.add(body);
    const eave = new Mesh(new CylinderGeometry(w * 0.3, w * 0.72, 1.3, 4), roof);
    eave.rotation.y = Math.PI / 4;
    eave.position.y = y + 3.5;
    g.add(eave);
    // Upturned corners.
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const tip = new Mesh(new SphereGeometry(0.28, 6, 4), roof);
      tip.position.set(sx * w * 0.5, y + 3.45, sz * w * 0.5);
      g.add(tip);
    }
    y += 4.2;
  }
  const spire = new Mesh(new CylinderGeometry(0.05, 0.18, 4, 6), gold);
  spire.position.y = y + 1.4;
  g.add(spire);
  return g;
}

/** A torii gate: two red posts, a straight tie bar and a wider black top beam. */
function torii(): Group {
  const g = new Group();
  const red = lambert(RED);
  for (const x of [-2.2, 2.2]) {
    const post = new Mesh(new CylinderGeometry(0.25, 0.3, 6, 8), red);
    post.position.set(x, 3, 0);
    g.add(post);
  }
  const tie = new Mesh(new BoxGeometry(5.2, 0.3, 0.3), red);
  tie.position.y = 4.8;
  g.add(tie);
  const beam = new Mesh(new BoxGeometry(7.6, 0.5, 0.5), lambert(DARK));
  beam.position.y = 6.1;
  g.add(beam);
  for (const x of [-3.8, 3.8]) {
    const tip = new Mesh(new BoxGeometry(0.6, 0.5, 0.5), lambert(DARK));
    tip.position.set(x, 6.35, 0);
    tip.rotation.z = -Math.sign(x) * 0.35;
    g.add(tip);
  }
  return g;
}

/** A cherry tree: a brown trunk and a puffy pink crown of five balls. */
function cherryTree(): Group {
  const g = new Group();
  const trunk = new Mesh(new CylinderGeometry(0.3, 0.45, 4, 6), lambert(0x5a3a2a));
  trunk.position.y = 2;
  g.add(trunk);
  const blossom = [lambert(0xffb7c9), lambert(0xffa3bb), lambert(0xffcad8)];
  [
    [0, 5.2, 0, 2.2],
    [-1.5, 4.6, 0.3, 1.5],
    [1.6, 4.7, -0.2, 1.6],
    [-0.4, 6.4, 0.2, 1.3],
    [0.9, 5.7, 1, 1.2],
  ].forEach(([x, y, z, r], i) => {
    const puff = new Mesh(new SphereGeometry(r, 8, 6), blossom[i % 3]);
    puff.position.set(x, y, z);
    puff.scale.y = 0.8;
    g.add(puff);
  });
  return g;
}

/** A clump of bamboo: a few tall green stalks with darker joints. */
function bamboo(): Group {
  const g = new Group();
  const stalk = lambert(0x6aa84f);
  const joint = lambert(0x4a7a37);
  for (let i = 0; i < 6; i++) {
    const h = 7 + (i % 3) * 1.6;
    const x = (i - 2.5) * 0.45;
    const z = Math.sin(i * 2.1) * 0.5;
    const s = new Mesh(new CylinderGeometry(0.1, 0.12, h, 6), stalk);
    s.position.set(x, h / 2, z);
    s.rotation.z = Math.sin(i * 1.7) * 0.05;
    g.add(s);
    for (let k = 1; k < 4; k++) {
      const j = new Mesh(new CylinderGeometry(0.13, 0.13, 0.08, 6), joint);
      j.position.set(x, (h * k) / 4, z);
      g.add(j);
    }
    const leaves = new Mesh(new SphereGeometry(0.6, 6, 4), lambert(0x7bb662));
    leaves.scale.set(1.2, 0.5, 0.8);
    leaves.position.set(x, h, z);
    g.add(leaves);
  }
  return g;
}

/** A small stone lantern: a base, a post, a lit box with a roof. */
function stoneLantern(): Group {
  const g = new Group();
  const stone = lambert(0x9e9a94);
  const base = new Mesh(new CylinderGeometry(0.35, 0.45, 0.25, 6), stone);
  base.position.y = 0.12;
  g.add(base);
  const post = new Mesh(new CylinderGeometry(0.12, 0.15, 0.6, 6), stone);
  post.position.y = 0.55;
  g.add(post);
  const lit = new Mesh(
    new BoxGeometry(0.45, 0.4, 0.45),
    new MeshBasicMaterial({ color: 0xffd98a }),
  );
  lit.position.y = 1.05;
  g.add(lit);
  const cap = new Mesh(new CylinderGeometry(0.05, 0.42, 0.3, 4), stone);
  cap.rotation.y = Math.PI / 4;
  cap.position.y = 1.4;
  g.add(cap);
  return g;
}

/** A paper lantern: a glowing ball with a dark cap and base and a red band. */
function paperLantern(color: number): Group {
  const g = new Group();
  const glow = new Mesh(new SphereGeometry(0.42, 8, 6), new MeshBasicMaterial({ color }));
  glow.scale.y = 1.2;
  g.add(glow);
  for (const y of [-0.5, 0.5]) {
    const cap = new Mesh(new CylinderGeometry(0.16, 0.16, 0.1, 8), lambert(DARK));
    cap.position.y = y;
    g.add(cap);
  }
  const band = new Mesh(new TorusGeometry(0.42, 0.025, 4, 12), lambert(RED));
  band.rotation.x = Math.PI / 2;
  g.add(band);
  return g;
}

export function buildDojo(): Dojo {
  const group = new Group();

  const tower = pagoda();
  tower.position.set(22, 0, -95);
  tower.scale.setScalar(1.5);
  group.add(tower);

  const gate = torii();
  gate.position.set(-13, 0, -12);
  gate.scale.setScalar(1.3);
  group.add(gate);

  for (const [x, z, s] of CHERRY_TREES) {
    const tree = cherryTree();
    tree.position.set(x, 0, z);
    tree.scale.setScalar(s);
    group.add(tree);
  }

  // Petals: small pink flakes drifting down and sideways, wrapping at the bottom.
  const petalMaterial = new MeshBasicMaterial({ color: 0xffc0d0, side: 2 });
  const petalGeometry = new PlaneGeometry(0.18, 0.12);
  const petals = Array.from({ length: PETALS }, (_, i) => {
    const mesh = new Mesh(petalGeometry, petalMaterial);
    const p = {
      mesh,
      x: PETAL_X[0] + ((i * 37) % 100),
      z: -26 + ((i * 53) % 24),
      y0: (i * 7.3) % PETAL_TOP,
      speed: 0.35 + (i % 5) * 0.06,
      phase: i * 1.3,
    };
    group.add(mesh);
    return p;
  });

  // Six paper lanterns on a sagging string between two posts.
  const from = { x: 6, y: 6.2 };
  const to = { x: 46, y: 6.2 };
  const stringZ = -9;
  for (const x of [from.x, to.x]) {
    const pole = new Mesh(new CylinderGeometry(0.12, 0.15, from.y, 6), lambert(0x5a3a2a));
    pole.position.set(x, from.y / 2, stringZ);
    group.add(pole);
  }
  const lanterns = Array.from({ length: LANTERNS }, (_, i) => {
    const t = (i + 1) / (LANTERNS + 1);
    const hang = new Group();
    const x = from.x + (to.x - from.x) * t;
    const sag = 1.4 * Math.sin(Math.PI * t);
    hang.position.set(x, from.y - sag, stringZ);
    const lantern = paperLantern(i % 2 === 0 ? 0xffb74d : 0xff8a65);
    lantern.position.y = -0.8;
    hang.add(lantern);
    const cord = new Mesh(new CylinderGeometry(0.02, 0.02, 0.5, 4), lambert(DARK));
    cord.position.y = -0.25;
    hang.add(cord);
    group.add(hang);
    return { hang, phase: i * 0.9 };
  });
  // The string itself: short straight pieces along the sag.
  for (let i = 0; i < 12; i++) {
    const t0 = i / 12;
    const t1 = (i + 1) / 12;
    const a = { x: from.x + (to.x - from.x) * t0, y: from.y - 1.4 * Math.sin(Math.PI * t0) };
    const b = { x: from.x + (to.x - from.x) * t1, y: from.y - 1.4 * Math.sin(Math.PI * t1) };
    const piece = new Mesh(new CylinderGeometry(0.03, 0.03, 1, 4), lambert(DARK));
    piece.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, stringZ);
    piece.scale.y = Math.hypot(b.x - a.x, b.y - a.y);
    piece.rotation.z = Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2;
    group.add(piece);
  }

  // Bamboo at both edges.
  for (const [x, z] of [
    [-18, -6],
    [-15, -9],
    [66, -6],
    [70, -9],
  ]) {
    const clump = bamboo();
    clump.position.set(x, 0, z);
    group.add(clump);
  }

  const lantern = stoneLantern();
  lantern.position.set(3.4, 0, 4.2);
  group.add(lantern);

  group.visible = false;
  return {
    group,
    update(elapsed) {
      for (const p of petals) {
        const fall = (p.y0 + elapsed * p.speed) % PETAL_TOP;
        p.mesh.position.set(
          p.x + Math.sin(elapsed * 0.5 + p.phase) * 1.2 + ((elapsed * 0.4) % 20),
          PETAL_TOP - fall,
          p.z,
        );
        p.mesh.rotation.set(elapsed + p.phase, elapsed * 0.7, elapsed * 0.5);
      }
      for (const l of lanterns) l.hang.rotation.z = Math.sin(elapsed * 1.1 + l.phase) * 0.12;
    },
  };
}
