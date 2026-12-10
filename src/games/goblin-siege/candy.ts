/**
 * Candy Land scenery: round shiny gumdrop hills, lollipop trees (a swirl disc on a white stick),
 * candy canes stuck in the ground, a chocolate river far behind and sprinkles drifting slowly.
 */
import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhongMaterial,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three';

export const GUMDROPS = 9;
export const LOLLIPOPS = 7;
export const CANES = 6;
export const SPRINKLES = 40;
export const RIVER_Z = { near: -52, far: -78 };

export interface Candy {
  group: Group;
  update(elapsed: number, delta: number): void;
}

const SWEET_COLORS = [0xff6fb5, 0xffd54f, 0x66e08a, 0x4fc3ff, 0xc774ff, 0xff8a50];

/** A lollipop tree: a white stick under a round swirl disc facing the camera. */
function lollipop(color: number, size: number): Group {
  const g = new Group();
  const stick = new Mesh(
    new CylinderGeometry(0.1, 0.12, 3 * size, 6),
    new MeshLambertMaterial({ color: 0xffffff }),
  );
  stick.position.y = 1.5 * size;
  g.add(stick);
  const sweet = new MeshPhongMaterial({ color, shininess: 80 });
  const white = new MeshPhongMaterial({ color: 0xffffff, shininess: 80 });
  const disc = new Mesh(new CylinderGeometry(1.1 * size, 1.1 * size, 0.3, 20), sweet);
  disc.rotation.x = Math.PI / 2;
  disc.position.y = 3.6 * size;
  g.add(disc);
  for (let i = 0; i < 3; i++) {
    const ring = new Mesh(new TorusGeometry((0.3 + i * 0.28) * size, 0.07 * size, 5, 22), white);
    ring.position.set(0, 3.6 * size, 0.17);
    g.add(ring);
  }
  return g;
}

/** A candy cane: a red-and-white striped post with a hooked top. */
function cane(): Group {
  const g = new Group();
  const red = new MeshPhongMaterial({ color: 0xe53950, shininess: 60 });
  const white = new MeshPhongMaterial({ color: 0xffffff, shininess: 60 });
  for (let i = 0; i < 6; i++) {
    const seg = new Mesh(new CylinderGeometry(0.16, 0.16, 0.5, 8), i % 2 === 0 ? red : white);
    seg.position.y = 0.25 + i * 0.5;
    g.add(seg);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 3) * Math.PI;
    const seg = new Mesh(new CylinderGeometry(0.16, 0.16, 0.45, 8), i % 2 === 0 ? white : red);
    seg.position.set(0.5 - Math.cos(a) * 0.5, 3.0 + Math.sin(a) * 0.5, 0);
    seg.rotation.z = a - Math.PI / 2 + Math.PI;
    g.add(seg);
  }
  return g;
}

export function buildCandy(): Candy {
  const group = new Group();

  // Gumdrop hills: round, shiny half-domes in sweet colours, with a few sugar sparkles.
  const sparkle = new MeshBasicMaterial({ color: 0xffffff });
  [-22, -8, 6, 20, 34, 48, 62, 76, 90].slice(0, GUMDROPS).forEach((x, i) => {
    const color = SWEET_COLORS[i % SWEET_COLORS.length];
    const drop = new Group();
    const dome = new Mesh(
      new SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      new MeshPhongMaterial({ color, shininess: 90 }),
    );
    const r = 3.4 + (i % 3) * 1.2;
    dome.scale.set(r, r * 0.8, r * 0.9);
    drop.add(dome);
    for (let k = 0; k < 4; k++) {
      const dot = new Mesh(new SphereGeometry(0.07, 5, 4), sparkle);
      const a = 0.5 + k * 0.5;
      dot.position.set(-Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.55, r * 0.5);
      drop.add(dot);
    }
    drop.position.set(x, 0, -24 - (i % 3) * 5);
    group.add(drop);
  });

  // Lollipop trees on the mint grass, behind the fort.
  const lollipops: Group[] = [];
  [-16, -4, 10, 18, 38, 50, 64].slice(0, LOLLIPOPS).forEach((x, i) => {
    const tree = lollipop(SWEET_COLORS[(i + 2) % SWEET_COLORS.length], 1.1 + (i % 2) * 0.3);
    tree.position.set(x, 0, -11 - (i % 3) * 2.6);
    group.add(tree);
    lollipops.push(tree);
  });

  // Candy canes stuck in the ground.
  [-12, 2, 14, 31, 43, 58].slice(0, CANES).forEach((x, i) => {
    const c = cane();
    c.position.set(x, 0, -9 - (i % 2) * 3.5);
    c.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.08;
    c.scale.setScalar(1.1 + (i % 3) * 0.2);
    group.add(c);
  });

  // A chocolate river strip far behind, with lighter caramel ripples.
  const river = new Mesh(
    new PlaneGeometry(260, RIVER_Z.near - RIVER_Z.far),
    new MeshLambertMaterial({ color: 0x6b3a22 }),
  );
  river.rotation.x = -Math.PI / 2;
  river.position.set(30, 0.04, (RIVER_Z.near + RIVER_Z.far) / 2);
  group.add(river);
  const ripples: Mesh[] = [];
  const caramel = new MeshBasicMaterial({ color: 0xc98a4b, transparent: true, opacity: 0.6 });
  for (let i = 0; i < 12; i++) {
    const ripple = new Mesh(new PlaneGeometry(5 + (i % 3) * 2, 0.3), caramel);
    ripple.rotation.x = -Math.PI / 2;
    ripple.position.set(-30 + i * 10, 0.07, RIVER_Z.near - 4 - (i % 5) * 5);
    group.add(ripple);
    ripples.push(ripple);
  }

  // Sprinkles: tiny coloured bars drifting down slowly and round again.
  const sprinkles: { mesh: Mesh; x: number; speed: number; sway: number }[] = [];
  const bar = new BoxGeometry(0.22, 0.06, 0.06);
  for (let i = 0; i < SPRINKLES; i++) {
    const mesh = new Mesh(
      bar,
      new MeshBasicMaterial({ color: SWEET_COLORS[i % SWEET_COLORS.length] }),
    );
    const x = -10 + ((i * 37) % 90);
    mesh.position.set(x, (i * 13) % 16, -6 - (i % 7) * 3);
    mesh.rotation.z = i;
    group.add(mesh);
    sprinkles.push({ mesh, x, speed: 0.35 + (i % 5) * 0.1, sway: i * 0.7 });
  }

  group.visible = false;
  return {
    group,
    update(elapsed, delta) {
      ripples.forEach((ripple, i) => {
        ripple.position.x = -30 + ((i * 10 + elapsed * 0.5) % 126);
        ripple.scale.x = 0.8 + Math.sin(elapsed * 0.6 + i) * 0.2;
      });
      for (const s of sprinkles) {
        s.mesh.position.y -= s.speed * delta;
        if (s.mesh.position.y < 0.3) s.mesh.position.y = 16;
        s.mesh.position.x = s.x + Math.sin(elapsed * 0.4 + s.sway) * 0.8;
        s.mesh.rotation.z += delta * 0.8;
      }
      lollipops.forEach((t, i) => {
        t.rotation.z = Math.sin(elapsed * 0.6 + i) * 0.02;
      });
    },
  };
}
