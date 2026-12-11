/**
 * Moon Base scenery: a black starry sky (a few stars twinkle), a big blue-and-green Earth low behind
 * the forts, grey crater rings on the ground, three white domes with windows, two antennas with
 * blinking red lights and a small parked goblin rocket. A fixed spread (no random numbers), so a
 * shot of the scene is the same every time.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Points,
  PointsMaterial,
  RingGeometry,
  SphereGeometry,
} from 'three';

export const STARS = 300;
export const TWINKLERS = 36; // the stars that twinkle (the last of the STARS)
export const CRATERS = 12;
export const DOMES = 3;
export const ANTENNAS = 2;
/** The Earth: far behind the forts, low in the sky. */
export const EARTH = { x: 40, y: 15, z: -80, r: 8 };

export interface Moon {
  group: Group;
  update(elapsed: number): void;
}

/** A flat grey crater: a darker disc with a lighter rim, lying on the ground. */
function crater(r: number): Group {
  const g = new Group();
  const floor = new Mesh(new CircleGeometry(r, 28), new MeshBasicMaterial({ color: 0x8a8a95 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.02;
  g.add(floor);
  const rim = new Mesh(
    new RingGeometry(r, r * 1.18, 28),
    new MeshBasicMaterial({ color: 0xd4d4dc }),
  );
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.03;
  g.add(rim);
  return g;
}

/** A white half-sphere dome with a row of lit windows. */
function dome(r: number): Group {
  const g = new Group();
  const shell = new Mesh(
    new SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    new MeshLambertMaterial({ color: 0xf2f4f8 }),
  );
  g.add(shell);
  const base = new Mesh(
    new CylinderGeometry(r * 1.05, r * 1.08, 0.25, 20),
    new MeshLambertMaterial({ color: 0xb4b9c4 }),
  );
  base.position.y = 0.12;
  g.add(base);
  const glass = new MeshBasicMaterial({ color: 0xffe9a0 });
  for (let i = 0; i < 4; i++) {
    const a = -0.9 + i * 0.6;
    const win = new Mesh(new CircleGeometry(r * 0.12, 8), glass);
    win.position.set(Math.sin(a) * r * 0.97, r * 0.35, Math.cos(a) * r * 0.97);
    win.rotation.y = a;
    g.add(win);
  }
  return g;
}

/** A tall pole with a little dish and a red light on top. */
function antenna(): { group: Group; light: Mesh } {
  const g = new Group();
  const metal = new MeshLambertMaterial({ color: 0xc9ced8 });
  const pole = new Mesh(new CylinderGeometry(0.08, 0.14, 5, 6), metal);
  pole.position.y = 2.5;
  g.add(pole);
  const dish = new Mesh(
    new SphereGeometry(0.7, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    new MeshLambertMaterial({ color: 0xe6e9ef }),
  );
  dish.position.y = 3.6;
  dish.rotation.x = Math.PI * 0.7;
  g.add(dish);
  const light = new Mesh(new SphereGeometry(0.2, 8, 6), new MeshBasicMaterial({ color: 0xff3030 }));
  light.position.y = 5.1;
  g.add(light);
  return { group: g, light };
}

/** A small parked goblin rocket: a green body, a red nose, fins and a round window. */
function rocket(): Group {
  const g = new Group();
  const body = new Mesh(
    new CylinderGeometry(0.7, 0.8, 3, 12),
    new MeshLambertMaterial({ color: 0x7cc56a }),
  );
  body.position.y = 2.4;
  g.add(body);
  const nose = new Mesh(
    new ConeGeometry(0.7, 1.4, 12),
    new MeshLambertMaterial({ color: 0xe53935 }),
  );
  nose.position.y = 4.6;
  g.add(nose);
  const win = new Mesh(new CircleGeometry(0.3, 12), new MeshBasicMaterial({ color: 0x9fe8ff }));
  win.position.set(0, 2.9, 0.76);
  g.add(win);
  const fin = new MeshLambertMaterial({ color: 0xe53935 });
  for (const s of [-1, 1]) {
    const f = new Mesh(new ConeGeometry(0.4, 1.4, 4), fin);
    f.position.set(s * 0.95, 1.2, 0);
    f.rotation.z = -s * 0.5;
    g.add(f);
  }
  for (const s of [-0.5, 0.5]) {
    const leg = new Mesh(
      new CylinderGeometry(0.05, 0.05, 1, 5),
      new MeshLambertMaterial({ color: 0x888d98 }),
    );
    leg.position.set(s, 0.5, 0.5);
    g.add(leg);
  }
  return g;
}

/** The Earth: a blue ball with green continents and white cloud streaks. */
function earth(): Group {
  const g = new Group();
  const ball = new Mesh(
    new SphereGeometry(EARTH.r, 28, 18),
    new MeshBasicMaterial({ color: 0x2f7fe0 }),
  );
  g.add(ball);
  const green = new MeshBasicMaterial({ color: 0x4caf50 });
  const white = new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });
  // Continents and clouds are flat blobs hugging the ball's front.
  const blobs: [number, number, number, number, number, boolean][] = [
    [-0.35, 0.3, 0.3, 0.18, 0.12, true],
    [-0.1, -0.15, 0.4, 0.22, 0.3, true],
    [0.4, 0.2, 0.28, 0.14, 0.2, true],
    [0.25, -0.45, 0.2, 0.1, 0.1, true],
    [-0.5, -0.1, 0.5, 0.06, 0.26, false],
    [0.1, 0.55, 0.45, 0.06, 0.3, false],
    [0.45, -0.1, 0.35, 0.05, 0.22, false],
  ];
  for (const [bx, by, , sx, sy, land] of blobs) {
    const z = Math.sqrt(Math.max(0, 1 - bx * bx - by * by));
    const blob = new Mesh(new SphereGeometry(1, 10, 6), land ? green : white);
    blob.position.set(bx * EARTH.r, by * EARTH.r, z * EARTH.r * 0.99);
    blob.scale.set(sx * EARTH.r, sy * EARTH.r, 0.12);
    g.add(blob);
  }
  g.position.set(EARTH.x, EARTH.y, EARTH.z);
  return g;
}

export function buildMoon(): Moon {
  const group = new Group();

  // Stars: small white points spread over the black sky behind everything.
  const makeStars = (from: number, count: number, size: number, opacity: number) => {
    const data = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const n = from + i;
      data[i * 3] = -50 + ((n * 37) % 100) * 1.9;
      data[i * 3 + 1] = 2 + ((n * 53) % 100) * 0.6;
      data[i * 3 + 2] = -95 + ((n * 71) % 10);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(data, 3));
    const material = new PointsMaterial({
      color: 0xffffff,
      size,
      sizeAttenuation: true,
      transparent: true,
      opacity,
    });
    const points = new Points(geometry, material);
    points.frustumCulled = false;
    group.add(points);
    return material;
  };
  makeStars(0, STARS - TWINKLERS, 0.5, 1);
  const twinkle = makeStars(STARS - TWINKLERS, TWINKLERS, 0.8, 1);

  group.add(earth());

  // Grey crater rings on the ground: behind the fort and a few out to the sides, none on its dirt strip.
  const craterSpots: [number, number][] = [
    [-12, -7],
    [-2, -12],
    [8, -8],
    [14, -15],
    [22, -10],
    [30, -16],
    [38, -9],
    [47, -14],
    [56, -8],
    [64, -13],
    [-6, 7],
    [58, 6],
  ];
  craterSpots.slice(0, CRATERS).forEach(([x, z], i) => {
    const c = crater(1.2 + (i % 4) * 0.8);
    c.position.set(x, 0, z);
    group.add(c);
  });

  // Three white domes with windows, far enough back not to touch the play line.
  [
    [-8, -17, 2.6],
    [18, -24, 3.4],
    [48, -20, 3],
  ]
    .slice(0, DOMES)
    .forEach(([x, z, r]) => {
      const d = dome(r);
      d.position.set(x, 0, z);
      group.add(d);
    });

  // Two antennas with blinking red lights.
  const lights: Mesh[] = [];
  [
    [4, -13],
    [38, -17],
  ]
    .slice(0, ANTENNAS)
    .forEach(([x, z]) => {
      const a = antenna();
      a.group.position.set(x, 0, z);
      group.add(a.group);
      lights.push(a.light);
    });

  // A small parked goblin rocket.
  const r = rocket();
  r.position.set(55, 0, -10);
  group.add(r);

  group.visible = false;
  return {
    group,
    update(elapsed) {
      twinkle.opacity = 0.55 + Math.sin(elapsed * 2.1) * 0.35;
      lights.forEach((light, i) => {
        light.visible = Math.sin(elapsed * 3 + i * 2) > -0.2;
      });
    },
  };
}
