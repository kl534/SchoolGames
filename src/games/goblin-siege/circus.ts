/**
 * Circus Big Top scenery: the inside of a huge tent behind the forts (wide red and white stripes
 * rising to a peak, one gold tent pole), three spotlights whose cones sweep slowly across the back,
 * two strings of triangle bunting flags in bright colours, eight balloons drifting up and wrapping
 * round, a ring of seats with dots for a crowd far behind, and a striped pedestal with a ball by
 * the catapult. Three.js only.
 */
import {
  BufferGeometry,
  CylinderGeometry,
  ConeGeometry,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  SphereGeometry,
  BoxGeometry,
  DoubleSide,
} from 'three';

export const TENT_AT: [number, number] = [28, -65];
export const TENT_RADIUS = 115;
export const TENT_HEIGHT = 70;
export const STRIPES = 24;
export const SPOTLIGHTS = 3;
export const SPOT_SWING = 0.45;
export const SPOT_PERIOD = 9;
export const BALLOONS = 8;
export const BALLOON_TOP = 30;
export const SEAT_ROWS = 3;
export const SEATS_PER_ROW = 44;
const BALLOON_COLOURS = [
  0xff5252, 0xffd740, 0x40c4ff, 0x69f0ae, 0xff80ab, 0xb388ff, 0xffab40, 0x64ffda,
];
const FLAG_COLOURS = [0xff5252, 0xffd740, 0x40c4ff, 0x69f0ae, 0xff80ab, 0xb388ff];

export interface Circus {
  group: Group;
  update(elapsed: number, delta: number): void;
}

const lambert = (color: number) => new MeshLambertMaterial({ color });

/** The tent: an open cone seen from inside, one triangle per stripe, red and white in turn. */
function tent(): Mesh {
  const cone = new ConeGeometry(TENT_RADIUS, TENT_HEIGHT, STRIPES, 1, true).toNonIndexed();
  const count = cone.getAttribute('position').count;
  const colours: number[] = [];
  for (let v = 0; v < count; v++) {
    const stripe = Math.floor(v / 3);
    const white = stripe % 2 === 1;
    colours.push(white ? 0.97 : 0.8, white ? 0.93 : 0.16, white ? 0.88 : 0.2);
  }
  cone.setAttribute('color', new Float32BufferAttribute(colours, 3));
  const mesh = new Mesh(cone, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }));
  mesh.position.set(TENT_AT[0], TENT_HEIGHT / 2, TENT_AT[1]);
  return mesh;
}

/** A string of triangle flags hung between two points in a sag. */
function bunting(from: [number, number], to: [number, number], z: number, sag: number): Group {
  const g = new Group();
  const points: number[] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = from[0] + (to[0] - from[0]) * t;
    const y = from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * sag;
    points.push(x, y, z);
    if (i > 0 && i < steps) {
      const flag = new Mesh(
        new ConeGeometry(0.55, 1.2, 3),
        new MeshBasicMaterial({ color: FLAG_COLOURS[i % FLAG_COLOURS.length], side: DoubleSide }),
      );
      flag.rotation.x = Math.PI;
      flag.position.set(x, y - 0.6, z);
      g.add(flag);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  g.add(new Line(geometry, new LineBasicMaterial({ color: 0xfff3c4 })));
  return g;
}

/** A balloon: a shiny oval on a long string. */
function balloon(color: number): Group {
  const g = new Group();
  const body = new Mesh(new SphereGeometry(1, 10, 8), new MeshBasicMaterial({ color }));
  body.scale.set(0.9, 1.15, 0.9);
  g.add(body);
  const string = new Mesh(
    new CylinderGeometry(0.03, 0.03, 3, 3),
    new MeshBasicMaterial({ color: 0xffffff }),
  );
  string.position.y = -2.4;
  g.add(string);
  return g;
}

/** A tiered ring of seats far behind the forts, each seat with a little crowd dot. */
function seats(): Group {
  const g = new Group();
  const seat = new BoxGeometry(2.6, 1.0, 1.6);
  const dot = new SphereGeometry(0.55, 6, 4);
  const seatMats = [lambert(0x7b1fa2), lambert(0xad1457), lambert(0x4527a0)];
  const crowd = [0xffcc80, 0xf8bbd0, 0x90caf9, 0xa5d6a7, 0xfff59d, 0xce93d8].map(lambert);
  for (let row = 0; row < SEAT_ROWS; row++) {
    const r = 75 + row * 3.4;
    const y = 2 + row * 2.2;
    for (let i = 0; i < SEATS_PER_ROW; i++) {
      const a = Math.PI + 0.12 + (i / (SEATS_PER_ROW - 1)) * (Math.PI - 0.24);
      const x = TENT_AT[0] + Math.cos(a) * r * 1.0;
      const z = TENT_AT[1] + Math.sin(a) * r * 0.9;
      const s = new Mesh(seat, seatMats[row]);
      s.position.set(x, y, z);
      s.rotation.y = -a + Math.PI / 2;
      g.add(s);
      const person = new Mesh(dot, crowd[(i * 7 + row * 3) % crowd.length]);
      person.position.set(x, y + 1.0, z);
      g.add(person);
    }
  }
  return g;
}

/** A pedestal of red and white rings with a big striped ball on top. */
function pedestal(): Group {
  const g = new Group();
  for (let i = 0; i < 4; i++) {
    const ring = new Mesh(
      new CylinderGeometry(0.85 - i * 0.04, 0.9 - i * 0.04, 0.3, 12),
      lambert(i % 2 ? 0xffffff : 0xd32f2f),
    );
    ring.position.y = 0.15 + i * 0.3;
    g.add(ring);
  }
  const ball = new Mesh(new SphereGeometry(0.6, 12, 8), lambert(0x1e88e5));
  ball.position.y = 1.2 + 0.6;
  g.add(ball);
  const star = new Mesh(new SphereGeometry(0.2, 6, 4), lambert(0xffd740));
  star.position.set(0, 1.8, 0.5);
  g.add(star);
  return g;
}

export function buildCircus(): Circus {
  const group = new Group();
  group.add(tent());

  const pole = new Mesh(new CylinderGeometry(0.9, 1.1, TENT_HEIGHT, 8), lambert(0xffd54f));
  pole.position.set(TENT_AT[0], TENT_HEIGHT / 2, TENT_AT[1]);
  group.add(pole);

  group.add(seats());

  // Spotlights: a pale cone of light from the top of the tent, swinging slowly to and fro.
  const beams = Array.from({ length: SPOTLIGHTS }, (_, i) => {
    const pivot = new Group();
    pivot.position.set(TENT_AT[0] - 30 + i * 30, 38, -80);
    const cone = new Mesh(
      new ConeGeometry(7, 42, 16, 1, true),
      new MeshBasicMaterial({
        color: 0xfff8d0,
        transparent: true,
        opacity: 0.13,
        side: DoubleSide,
        depthWrite: false,
      }),
    );
    cone.rotation.x = Math.PI;
    cone.position.y = -21;
    pivot.add(cone);
    group.add(pivot);
    return { pivot, phase: i / SPOTLIGHTS };
  });

  group.add(bunting([-6, 24], [28, 27], -30, 5));
  group.add(bunting([28, 27], [62, 24], -30, 5));
  group.add(bunting([2, 17], [28, 19], -20, 3.5));
  group.add(bunting([28, 19], [54, 17], -20, 3.5));

  const floaters = Array.from({ length: BALLOONS }, (_, i) => {
    const mesh = balloon(BALLOON_COLOURS[i]);
    group.add(mesh);
    return {
      mesh,
      x: 2 + i * 7.5,
      z: -14 - (i % 3) * 5,
      y0: (i * 4.1) % BALLOON_TOP,
      sway: i * 1.9,
    };
  });

  const stand = pedestal();
  stand.position.set(4.6, 0, 5);
  group.add(stand);

  group.visible = false;
  return {
    group,
    update(elapsed) {
      for (const b of beams) {
        b.pivot.rotation.z = Math.sin((elapsed / SPOT_PERIOD + b.phase) * Math.PI * 2) * SPOT_SWING;
      }
      for (const f of floaters) {
        const y = (f.y0 + elapsed * 0.9) % BALLOON_TOP;
        f.mesh.position.set(f.x + Math.sin(elapsed * 0.5 + f.sway) * 0.8, 3 + y, f.z);
      }
    },
  };
}
