/**
 * Dragon's Lair scenery: a dark cave with a rocky roof and stalactites (their tips stay above
 * `STALACTITE_TIP_MIN`, so no goblin is hidden), great heaps of gold coins that glint here and
 * there, scattered gems and a crown on the coins, six wall torches with flickering flames, a
 * treasure chest by the catapult and, far behind, a big friendly green dragon fast asleep on the
 * hoard: his belly rises and falls, a puff of smoke leaves his nose now and then and a little Z
 * floats up. Three.js only; nothing here uses random numbers, so a shot is the same every time.
 */
import {
  AdditiveBlending,
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  SphereGeometry,
} from 'three';

/** The lowest a stalactite tip hangs: above the tallest fort (12 m), so goblins are never hidden. */
export const STALACTITE_TIP_MIN = 15;
/** The roof's underside, in metres. */
export const ROOF_UNDERSIDE = 20;
export const STALACTITES = 24;
export const TORCHES = 6;
/** Where the dragon sleeps (his middle, on the hoard). */
export const DRAGON_AT: [number, number] = [32, -55];
export const BREATH_PERIOD = 4.5;
/** A puff of smoke leaves his nose this often, seconds. */
export const SMOKE_PERIOD = 6;
export const GLINTS = 9;
export const GOLD = 0xffc107;

export interface Dragon {
  group: Group;
  update(elapsed: number, delta: number): void;
}

const lambert = (color: number) => new MeshLambertMaterial({ color });
const gold = () =>
  new MeshStandardMaterial({
    color: GOLD,
    emissive: 0x6b4a00,
    emissiveIntensity: 0.6,
    roughness: 0.35,
    metalness: 0.7,
  });

/** A heap of gold: a squashed mound with a scatter of coin discs on and round it. */
function heap(w: number, h: number, mat: MeshStandardMaterial, seed: number): Group {
  const g = new Group();
  const mound = new Mesh(new SphereGeometry(1, 12, 8), mat);
  mound.scale.set(w, h, w * 0.8);
  g.add(mound);
  const coin = new CylinderGeometry(0.34, 0.34, 0.07, 10);
  for (let i = 0; i < 16; i++) {
    const a = (i * 2.4 + seed) % (Math.PI * 2);
    const r = w * (0.2 + ((i * 37 + seed * 11) % 80) * 0.01);
    const x = Math.cos(a) * Math.min(r, w * 0.95);
    const z = Math.sin(a) * Math.min(r, w * 0.95) * 0.8;
    const k = 1 - (x / w) ** 2 - (z / (w * 0.8)) ** 2;
    const y = h * Math.sqrt(Math.max(k, 0)) + 0.02;
    const c = new Mesh(coin, mat);
    c.position.set(x, y, z);
    c.rotation.set(0.5 + (i % 3) * 0.4, i, (i % 4) * 0.5);
    g.add(c);
  }
  return g;
}

/** A wall torch: a dark stick in a bracket with a flickering flame and a soft glow. */
function torch(): { group: Group; flame: Mesh; glow: Mesh } {
  const group = new Group();
  const stick = new Mesh(new CylinderGeometry(0.16, 0.2, 1.6, 6), lambert(0x4e342e));
  stick.position.y = 0.8;
  group.add(stick);
  const cup = new Mesh(new CylinderGeometry(0.36, 0.2, 0.4, 8), lambert(0x37474f));
  cup.position.y = 1.7;
  group.add(cup);
  const flame = new Mesh(
    new ConeGeometry(0.34, 1.1, 7),
    new MeshBasicMaterial({ color: 0xffa726 }),
  );
  flame.position.y = 2.4;
  group.add(flame);
  const glow = new Mesh(
    new SphereGeometry(1.5, 10, 8),
    new MeshBasicMaterial({
      color: 0xff8f00,
      transparent: true,
      opacity: 0.16,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  );
  glow.position.y = 2.3;
  group.add(glow);
  return { group, flame, glow };
}

/** A treasure chest: a wooden box with a round lid, gold bands and a clasp. */
function chest(): Group {
  const g = new Group();
  const wood = lambert(0x6d4c41);
  const trim = gold();
  const box = new Mesh(new BoxGeometry(1.5, 0.8, 0.9), wood);
  box.position.y = 0.4;
  g.add(box);
  const lid = new Mesh(new CylinderGeometry(0.45, 0.45, 1.5, 12, 1, false, 0, Math.PI), wood);
  lid.rotation.z = Math.PI / 2;
  lid.rotation.y = Math.PI / 2;
  lid.position.y = 0.8;
  g.add(lid);
  for (const x of [-0.5, 0.5]) {
    const band = new Mesh(new BoxGeometry(0.12, 0.84, 0.94), trim);
    band.position.set(x, 0.4, 0);
    g.add(band);
  }
  const clasp = new Mesh(new BoxGeometry(0.2, 0.26, 0.06), trim);
  clasp.position.set(0, 0.8, 0.47);
  g.add(clasp);
  // A few coins and a gem spilling over the front.
  const spill = new Mesh(new SphereGeometry(0.4, 8, 6), trim);
  spill.scale.set(1.2, 0.4, 0.8);
  spill.position.set(0.1, 0.1, 0.62);
  g.add(spill);
  const gem = new Mesh(
    new OctahedronGeometry(0.16),
    new MeshStandardMaterial({ color: 0xe91e63, emissive: 0x880e4f, roughness: 0.2 }),
  );
  gem.position.set(0.4, 0.3, 0.62);
  g.add(gem);
  return g;
}

/** A little gold crown lying on the coins. */
function crownOnCoins(): Group {
  const g = new Group();
  const trim = gold();
  const band = new Mesh(new CylinderGeometry(0.7, 0.62, 0.45, 10, 1, true), trim);
  band.material = band.material.clone();
  band.material.side = DoubleSide;
  g.add(band);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const point = new Mesh(new ConeGeometry(0.13, 0.4, 4), trim);
    point.position.set(Math.cos(a) * 0.66, 0.4, Math.sin(a) * 0.66);
    g.add(point);
  }
  const jewel = new Mesh(
    new OctahedronGeometry(0.12),
    new MeshStandardMaterial({ color: 0x2979ff, emissive: 0x0d47a1, roughness: 0.2 }),
  );
  jewel.position.set(0, 0.1, 0.68);
  g.add(jewel);
  g.rotation.set(0.35, 0.4, 0.15);
  return g;
}

/** The sleeping dragon (in his own group, his middle at the origin, lying along x, head to the left). */
function sleeper(): {
  group: Group;
  belly: Group;
  nose: Group;
  smoke: Mesh[];
  zed: Group;
} {
  const group = new Group();
  const green = lambert(0x43a047);
  const light = lambert(0xaed581);
  const dark = lambert(0x2e7d32);

  const belly = new Group();
  const body = new Mesh(new SphereGeometry(1, 14, 10), green);
  body.scale.set(17, 8, 9);
  body.position.y = 6;
  belly.add(body);
  const under = new Mesh(new SphereGeometry(1, 12, 8), light);
  under.scale.set(14, 5.5, 8.4);
  under.position.set(0, 4.4, 1.6);
  belly.add(under);
  // Spikes down his back.
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const spike = new Mesh(new ConeGeometry(0.9 - t * 0.3, 2.4 - Math.abs(t - 0.4) * 1.4, 4), dark);
    spike.position.set(-12 + t * 22, 13.2 - Math.abs(t - 0.45) * 5.5, -1);
    belly.add(spike);
  }
  // A folded wing.
  const wing = new Mesh(new ConeGeometry(5, 12, 3), dark);
  wing.position.set(0, 11, -4.5);
  wing.rotation.set(0.3, 0, 1.3);
  belly.add(wing);
  group.add(belly);

  // The head, resting on his front paws at the left, with a snout and shut eyes.
  const head = new Group();
  head.position.set(-21, 3.2, 3);
  const skull = new Mesh(new SphereGeometry(1, 12, 10), green);
  skull.scale.set(5.2, 3.6, 4);
  head.add(skull);
  const snout = new Mesh(new SphereGeometry(1, 10, 8), light);
  snout.scale.set(3.4, 2.2, 3);
  snout.position.set(-4.4, -0.6, 0);
  head.add(snout);
  for (const side of [-1, 1]) {
    const lid = new Mesh(
      new BoxGeometry(1.5, 0.18, 0.12),
      new MeshBasicMaterial({ color: 0x1b3a1e }),
    );
    lid.position.set(-1.6, 0.9, side * 3.2);
    lid.rotation.z = -0.15;
    head.add(lid);
    const horn = new Mesh(new ConeGeometry(0.55, 2.4, 6), lambert(0xfff3e0));
    horn.position.set(1.8, 3.1, side * 1.9);
    horn.rotation.z = 0.5;
    head.add(horn);
    const paw = new Mesh(new SphereGeometry(1, 8, 6), green);
    paw.scale.set(3, 1.5, 1.7);
    paw.position.set(-6, -2.7, side * 3.4);
    head.add(paw);
  }
  group.add(head);

  // The nose: smoke puffs leave from here.
  const nose = new Group();
  nose.position.set(-28, 4.6, 4.5);
  group.add(nose);
  const smoke = Array.from({ length: 4 }, () => {
    const puff = new Mesh(
      new SphereGeometry(1, 8, 6),
      new MeshBasicMaterial({ color: 0xd7ccc8, transparent: true, opacity: 0, depthWrite: false }),
    );
    nose.add(puff);
    return puff;
  });

  // The tail curls away to the right.
  for (let i = 0; i < 6; i++) {
    const seg = new Mesh(new SphereGeometry(1, 10, 8), green);
    const s = 5 - i * 0.7;
    seg.scale.set(s * 1.3, s * 0.8, s);
    seg.position.set(15 + i * 4.2, 1.6 + s * 0.5 - i * 0.1, 2 + i * 1.2);
    group.add(seg);
  }

  // A little Z drifting up from his nose.
  const zed = new Group();
  const stroke = new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
  const top = new Mesh(new BoxGeometry(1.6, 0.28, 0.1), stroke);
  top.position.y = 0.8;
  const bottom = new Mesh(new BoxGeometry(1.6, 0.28, 0.1), stroke);
  bottom.position.y = -0.8;
  const slash = new Mesh(new BoxGeometry(2.0, 0.28, 0.1), stroke);
  slash.rotation.z = Math.PI / 4 + 0.1;
  zed.add(top, bottom, slash);
  zed.position.set(-24, 11, 6);
  group.add(zed);

  return { group, belly, nose, smoke, zed };
}

export function buildDragon(): Dragon {
  const group = new Group();
  const rock = new MeshLambertMaterial({ color: 0x2b1d1d, flatShading: true });
  const coins = gold();

  // The ragged roof across the top of the far background, and stalactites hanging from it.
  const roof = new Mesh(new BoxGeometry(260, 12, 14), rock);
  roof.position.set(25, ROOF_UNDERSIDE + 6, -42);
  group.add(roof);
  for (let i = 0; i < STALACTITES; i++) {
    const length = 2 + ((i * 7) % 5) * 0.9;
    const r = 0.7 + ((i * 3) % 4) * 0.28;
    const spike = new Mesh(new ConeGeometry(r, length, 6), rock);
    spike.rotation.x = Math.PI;
    spike.position.set(
      -30 + i * 4.6 + ((i * 5) % 3),
      ROOF_UNDERSIDE - length / 2,
      -40 - ((i * 3) % 4) * 2,
    );
    group.add(spike);
  }

  // The back wall of the cave behind the dragon, and rocky humps either side.
  const wall = new Mesh(new BoxGeometry(260, 30, 3), lambert(0x3e2a26));
  wall.position.set(25, 12, -78);
  group.add(wall);

  // Great heaps of gold, far behind the forts, with the dragon asleep on the biggest.
  const heaps: [number, number, number, number, number][] = [
    // x, z, width, height, seed
    [-4, -26, 6, 2.4, 1],
    [10, -36, 8, 3.6, 2],
    [52, -30, 7, 3.0, 3],
    [66, -22, 5, 2.2, 4],
    [20, -46, 10, 4.5, 5],
    [46, -48, 11, 5.0, 6],
    [DRAGON_AT[0], DRAGON_AT[1] + 1, 30, 4.0, 7],
  ];
  for (const [x, z, w, h, seed] of heaps) {
    const g = heap(w, h, coins, seed);
    g.position.set(x, 0, z);
    group.add(g);
  }

  // Gems scattered on the coins, and a crown.
  const gemColours = [0xe91e63, 0x2979ff, 0x00e676, 0xab47bc, 0xff5252, 0x18ffff];
  for (let i = 0; i < 14; i++) {
    const [hx, hz, w, h] = heaps[i % 6];
    const a = i * 1.9;
    const gx = hx + Math.cos(a) * w * 0.6;
    const gz = hz + Math.sin(a) * w * 0.45 + 1;
    const k = 1 - ((gx - hx) / w) ** 2 - ((gz - hz) / (w * 0.8)) ** 2;
    const c = gemColours[i % gemColours.length];
    const gem = new Mesh(
      new OctahedronGeometry(0.35 + (i % 3) * 0.12),
      new MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.5, roughness: 0.2 }),
    );
    gem.position.set(gx, h * Math.sqrt(Math.max(k, 0.05)) + 0.2, gz);
    gem.rotation.set(i, i * 2, 0);
    group.add(gem);
  }
  const crown = crownOnCoins();
  crown.position.set(10 + 2.5, 3.9, -33.2);
  group.add(crown);

  // Glints: bright little four-point stars that twinkle on the coins, each at its own time.
  const glints = Array.from({ length: GLINTS }, (_, i) => {
    const g = new Group();
    const m = new MeshBasicMaterial({
      color: 0xfffde7,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    g.add(
      new Mesh(new BoxGeometry(1.4, 0.12, 0.05), m),
      new Mesh(new BoxGeometry(0.12, 1.4, 0.05), m),
    );
    const [hx, hz, w, h] = heaps[i % heaps.length];
    g.position.set(hx + (((i * 5) % 7) - 3) * w * 0.12, h + 0.6, hz + 4);
    group.add(g);
    return { g, m, phase: i * 0.37 };
  });

  // Wall torches along the back, with flickering flames.
  const torches = Array.from({ length: TORCHES }, (_, i) => {
    const t = torch();
    t.group.position.set(-6 + i * 15, 0, -66 + (i % 2) * 6);
    t.group.scale.setScalar(2.2);
    group.add(t.group);
    return { ...t, phase: i * 1.7 };
  });

  // The treasure chest by the catapult.
  const box = chest();
  box.position.set(4.6, 0, 5);
  box.rotation.y = -0.3;
  group.add(box);

  // The sleeping dragon.
  const dragon = sleeper();
  dragon.group.scale.setScalar(0.7);
  dragon.group.position.set(DRAGON_AT[0], 2.5, DRAGON_AT[1]);
  group.add(dragon.group);

  group.visible = false;
  return {
    group,
    update(elapsed) {
      for (const t of torches) {
        const f =
          1 + Math.sin(elapsed * 9 + t.phase) * 0.12 + Math.sin(elapsed * 5.3 + t.phase) * 0.1;
        t.flame.scale.set(1 / Math.sqrt(f), f, 1 / Math.sqrt(f));
        (t.glow.material as MeshBasicMaterial).opacity = 0.14 + (f - 1) * 0.12;
      }
      for (const gl of glints) {
        const k = (elapsed * 0.45 + gl.phase) % 1;
        const s = k < 0.18 ? Math.sin((k / 0.18) * Math.PI) : 0;
        gl.m.opacity = s;
        gl.g.scale.setScalar(0.3 + s);
        gl.g.rotation.z = k * 2;
      }
      // Breathing: the belly rises and falls.
      const breath = Math.sin((elapsed / BREATH_PERIOD) * Math.PI * 2);
      dragon.belly.scale.set(1, 1 + breath * 0.035, 1 + breath * 0.025);
      // Smoke: one puff every `SMOKE_PERIOD`, rising and fading; the Z follows it.
      const cycle = (elapsed % SMOKE_PERIOD) / SMOKE_PERIOD;
      dragon.smoke.forEach((puff, i) => {
        const age = (cycle - i * 0.05) / 0.45;
        const on = age > 0 && age < 1;
        const m = puff.material as MeshBasicMaterial;
        m.opacity = on ? 0.55 * (1 - age) : 0;
        puff.position.set(-age * 2.5, age * 6 + i * 0.4, age * 1.5);
        puff.scale.setScalar(0.6 + (on ? age : 0) * 2.4);
      });
      const zAge = (cycle - 0.1) / 0.6;
      const zOn = zAge > 0 && zAge < 1;
      dragon.zed.position.set(-24 - (zOn ? zAge : 0) * 3, 11 + (zOn ? zAge : 0) * 7, 6);
      dragon.zed.scale.setScalar(1.6 + (zOn ? zAge : 0) * 1.2);
      for (const stroke of dragon.zed.children) {
        ((stroke as Mesh).material as MeshBasicMaterial).opacity = zOn ? 0.9 * (1 - zAge) : 0;
      }
    },
  };
}
