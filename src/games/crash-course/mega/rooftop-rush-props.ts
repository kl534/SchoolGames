/**
 * The props of Rooftop Rush: a kicker and three red double-decker buses with waving passengers, a
 * freight train (an engine and two boxcars) rolling along its own track behind the road, and the
 * finale's two buildings with the street gap between them (an awning on the far wall, a rubbish
 * skip with a lid, a swinging searchlight and pigeons on the far roof). A row of city blocks with
 * lit windows stands behind all three. Bright painted primitives like the other courses;
 * everything is built once and only moved.
 */
import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  SphereGeometry,
  type Material,
} from 'three';
import { clamp01, lerp, ribbon, ribbonMaterial, smooth, type Kit } from '../kit';
import { bump } from './anim';
import {
  AWNING,
  BUS,
  busSurface,
  busX,
  DOWN,
  HOP,
  hopSurface,
  KICK,
  ROOFTOP_RUSH,
  SKIP,
  SKY,
  skylineSurface,
  TRAIN,
  trainAt,
} from './rooftop-rush';
import type { MegaBuilt } from './triple-loop-props';

const BUS_CLEAR = ROOFTOP_RUSH.elements[0].clear;
const BUS_CRASH = ROOFTOP_RUSH.elements[0].crash;
const SKY_CLEAR = ROOFTOP_RUSH.elements[2].clear;
const SKY_CRASH = ROOFTOP_RUSH.elements[2].crash;

const RED = 0xd8312b;
const WHITE = 0xf4f1ea;
const ROOF = 0x7d8590;
const ROOF_2 = 0x6c737d;
const ASPHALT = 0x3a3d45;
const GLASS = 0x2b3a52;
const BLACK = 0x1c1c24;
const BRICKS = [0xb5584a, 0x9aa3b2, 0xd9b26f, 0x8a6f9e, 0x6f9e8a] as const;

/** A painted window grid that repeats once per 1.2 x 1.4 u of wall (none where there is no canvas). */
function windowMaterial(kit: Kit, color: number): MeshStandardMaterial {
  // Its own material (not the kit's shared one for this colour), as it carries the window picture.
  const m = new MeshStandardMaterial({ color, roughness: 0.85 });
  kit.materials.push(m);
  const map = kit.paint(64, 64, (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#ffe9a3';
    g.fillRect(14, 12, 36, 40);
    g.fillStyle = 'rgba(40, 50, 70, 0.55)';
    g.fillRect(14, 32, 36, 20);
  });
  if (map) {
    map.wrapS = map.wrapT = RepeatWrapping;
    m.map = map;
  }
  return m;
}

/** A block of a building `w` wide from `y0` up to `y1`, its window grid scaled to its size. */
function block(
  kit: Kit,
  parent: Group,
  material: Material,
  x: number,
  w: number,
  y0: number,
  y1: number,
  z: number,
  d: number,
): Mesh {
  const h = Math.max(y1 - y0, 0.01);
  const geometry = new BoxGeometry(w, h, d);
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w / 1.2), uv.getY(i) * (h / 1.4));
  return kit.mesh(geometry, material, parent, x, (y0 + y1) / 2, z);
}

/** City blocks behind an element, from x0 to x1 (none taller than the course allows). */
function city(kit: Kit, parent: Group, mats: Material[], x0: number, x1: number, seed: number) {
  let x = x0;
  let i = seed;
  while (x < x1) {
    const w = 3 + ((i * 7) % 5) * 0.6;
    const h = 3.6 + ((i * 5) % 4) * 0.6;
    block(kit, parent, mats[i % mats.length], x + w / 2, w, 0, h, -6.5, 2);
    kit.box(w + 0.2, 0.2, 2.2, kit.lit(ROOF_2, 0.9), parent, x + w / 2, h + 0.1, -6.5);
    x += w + 0.4;
    i++;
  }
}

/** The pavement strip behind the road and the kerb, from x0 to x1. */
function pavement(kit: Kit, parent: Group, x0: number, x1: number, z = -3.2) {
  kit.box(x1 - x0, 0.12, 3, kit.lit(0xb9b4aa, 0.95), parent, (x0 + x1) / 2, 0.06, z);
}

// ---------- Element 1: Bus Jump ----------

interface Passenger {
  root: Group;
  bus: number;
}

function buildBusJump(kit: Kit, mats: Material[]): MegaBuilt {
  const group = new Group();
  const rib = ribbonMaterial(kit);
  kit.mesh(ribbon(busSurface, KICK.from, KICK.lip, 0.4, 0, 1.5, RED, WHITE), rib, group);
  kit.mesh(ribbon(busSurface, DOWN.from, DOWN.to, 0.4, 0, 1.5, WHITE, RED), rib, group);
  city(kit, group, mats, -1, 25, 1);
  pavement(kit, group, -1, 25);

  const red = kit.lit(RED, 0.45);
  const cream = kit.lit(0xf2e6c8, 0.6);
  const glass = kit.lit(GLASS, 0.2);
  const black = kit.lit(BLACK, 0.5);
  const body = new BoxGeometry(BUS.len, BUS.h - 0.45, 1.8);
  const pane = new BoxGeometry(0.62, 0.5, 0.04);
  const wheel = new CylinderGeometry(0.38, 0.38, 0.3, 14);
  const head = new SphereGeometry(0.17, 12, 8);
  kit.geometries.push(body, pane, wheel, head);
  const skins = [0xf1b48a, 0xc98b5e, 0x8d5a3a, 0xf6c9a6];
  const buses: Group[] = [];
  const passengers: Passenger[] = [];
  for (let i = 0; i < 3; i++) {
    const bus = new Group();
    bus.position.set(busX(i) + BUS.len / 2, 0, 0);
    group.add(bus);
    buses.push(bus);
    const shell = new Mesh(body, red);
    shell.position.y = 0.45 + (BUS.h - 0.45) / 2;
    bus.add(shell);
    // A cream band between the decks and a white roof.
    kit.box(BUS.len + 0.02, 0.12, 1.82, cream, bus, 0, 1.42, 0);
    kit.box(BUS.len + 0.02, 0.06, 1.82, kit.lit(WHITE, 0.6), bus, 0, BUS.h - 0.03, 0);
    for (const y of [1.0, 1.95]) {
      for (let k = 0; k < 4; k++) {
        const w = new Mesh(pane, glass);
        w.position.set(-1.15 + k * 0.77, y, 0.91);
        bus.add(w);
      }
    }
    for (const wx of [-1.05, 1.05]) {
      const w = new Mesh(wheel, black);
      w.rotation.x = Math.PI / 2;
      w.position.set(wx, 0.38, 0.8);
      bus.add(w);
    }
    kit.box(0.04, 1.2, 1.4, glass, bus, BUS.len / 2 + 0.01, 1.5, 0);
    for (let k = 0; k < 3; k++) {
      const root = new Group();
      root.position.set(-0.8 + k * 0.77, 1.95, 0.75);
      bus.add(root);
      root.add(new Mesh(head, kit.lit(skins[(i + k) % skins.length], 0.7)));
      passengers.push({ root, bus: i });
    }
  }

  /** The crash's hits on the roofs: when and which bus. */
  const b = BUS_CRASH.beats;
  const hits: [number, number][] = [
    [b.clip, 2],
    [b.b1, 1],
    [b.b2, 2],
  ];
  const over = BUS_CLEAR.beats.over;
  let playing = false;
  const pose = (outcome: 'clear' | 'crash', t: number) => {
    buses.forEach((bus, i) => {
      // A hit bus squashes and rocks, settling down.
      let squash = 0;
      if (outcome === 'crash') {
        for (const [at, which] of hits) {
          if (which !== i || t < at) continue;
          const u = t - at;
          squash += 0.08 * Math.exp(-u * 5) * Math.cos(u * 22);
        }
      }
      bus.scale.y = 1 - squash;
      bus.rotation.z = squash * 0.5;
    });
    for (const p of passengers) {
      // They pop up and cheer as the bike flies over, or bounce about when it lands on them.
      let up = 0;
      if (outcome === 'clear') up = 0.25 * bump(t, over + (p.bus - 1) * 0.25, 0.35);
      else {
        for (const [at, which] of hits) {
          if (which === p.bus && t >= at)
            up += 0.2 * Math.exp(-(t - at) * 4) * Math.abs(Math.sin((t - at) * 18));
        }
      }
      p.root.position.y = 1.95 + up;
    }
  };
  return {
    group,
    update(outcome, t) {
      playing = true;
      pose(outcome, t);
    },
    ambient(time) {
      if (playing) return;
      passengers.forEach((p, i) => {
        p.root.position.y = 1.95 + 0.03 * Math.sin(time * 3 + i * 1.7);
      });
    },
    reset() {
      playing = false;
      pose('clear', 0);
    },
  };
}

// ---------- Element 2: Train Hop ----------

function buildTrainHop(kit: Kit, mats: Material[]): MegaBuilt {
  const group = new Group();
  const rib = ribbonMaterial(kit);
  kit.mesh(ribbon(hopSurface, HOP.from, HOP.lip, 0.4, 0, 1.5, 0xffcf1a, BLACK), rib, group);
  city(kit, group, mats, -1, 25, 4);
  pavement(kit, group, -1, 25, -4.0);
  // The track: ballast and two rails, running far past both ends (the train rolls off them).
  kit.box(70, 0.1, 2.4, kit.lit(0x8a7f74, 1), group, 8, 0.05, TRAIN.z);
  const rail = kit.lit(0x9aa0aa, 0.3);
  for (const dz of [-0.6, 0.6]) kit.box(70, 0.12, 0.1, rail, group, 8, 0.16, TRAIN.z + dz);

  const train = new Group();
  train.position.z = TRAIN.z;
  group.add(train);
  const black = kit.lit(BLACK, 0.5);
  const wheel = new CylinderGeometry(0.35, 0.35, 0.2, 14);
  kit.geometries.push(wheel);
  const wheels = (from: number, to: number) => {
    for (const x of [from + 0.9, from + 1.8, to - 1.8, to - 0.9]) {
      const w = new Mesh(wheel, black);
      w.rotation.x = Math.PI / 2;
      w.position.set(x, 0.42, 1.0);
      train.add(w);
    }
    kit.box(to - from - 0.2, 0.25, 1.9, black, train, (from + to) / 2, 0.6, 0);
  };
  // The engine (its front is the train's origin, it rolls towards -x): green with a red nose.
  const [e0, e1] = TRAIN.parts.engine;
  wheels(e0, e1);
  kit.box(
    e1 - e0 - 1.6,
    1.6,
    1.7,
    kit.lit(0x2f7a4a, 0.5),
    train,
    e0 + 0.8 + (e1 - e0 - 1.6) / 2,
    1.5,
    0,
  );
  kit.box(1.8, 2.2, 1.9, kit.lit(0x2f7a4a, 0.5), train, e1 - 0.9, 1.85, 0);
  kit.box(0.7, 0.5, 1.9, kit.lit(RED, 0.5), train, e0 + 0.35, 0.95, 0);
  kit.box(1.0, 0.5, 0.04, kit.lit(GLASS, 0.2), train, e1 - 0.9, 2.4, 0.96);
  kit.box(2.0, 0.12, 2.0, black, train, e1 - 0.9, 3.0, 0);
  kit.mesh(new CylinderGeometry(0.22, 0.3, 0.8, 10), black, train, e0 + 1.2, 2.6, 0);
  kit.mesh(new SphereGeometry(0.22, 10, 8), kit.lit(0xfff3b0, 0.3), train, e0 + 0.02, 1.6, 0.6);
  // Two boxcars whose roofs are exactly at TRAIN.roof.
  const carColors = [0xa5452f, 0x3d6fa8];
  (['car1', 'car2'] as const).forEach((name, i) => {
    const [c0, c1] = TRAIN.parts[name];
    wheels(c0, c1);
    const bottom = 0.72;
    block(
      kit,
      train,
      kit.lit(carColors[i], 0.7),
      (c0 + c1) / 2,
      c1 - c0,
      bottom,
      TRAIN.roof,
      0,
      2.0,
    );
    kit.box(
      c1 - c0 + 0.1,
      0.06,
      2.1,
      kit.lit(0x5a5f68, 0.6),
      train,
      (c0 + c1) / 2,
      TRAIN.roof - 0.03,
      0,
    );
    kit.box(1.6, 1.2, 0.04, kit.lit(0x6b2f22, 0.7), train, (c0 + c1) / 2, 1.5, 1.01);
    // The coupling to the car in front.
    kit.box(0.8, 0.15, 0.2, black, train, c0 - 0.35, 0.8, 0);
  });
  // Smoke puffs from the chimney, rising and fading on a loop.
  const puffMat = kit.basic(0xe8e8ee, 0.75);
  const puffs: Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const m = kit.mesh(new SphereGeometry(0.35, 10, 8), puffMat, train, e0 + 1.2, 3.2, 0);
    puffs.push(m);
  }
  const smoke = (time: number) => {
    puffs.forEach((m, i) => {
      const u = (time * 0.7 + i / puffs.length) % 1;
      m.position.set(e0 + 1.2 + u * 1.6, 3.1 + u * 2.0, 0);
      m.scale.setScalar(0.5 + u * 1.2);
    });
  };
  let playing = false;
  return {
    group,
    update(outcome, t) {
      playing = true;
      train.position.x = trainAt(outcome, t);
      smoke(t * 1.6);
    },
    ambient(time) {
      if (!playing) smoke(time);
    },
    reset() {
      playing = false;
      train.position.x = trainAt('clear', 0);
    },
  };
}

// ---------- Element 3: Skyline Gap ----------

function buildSkyline(kit: Kit, mats: Material[]): MegaBuilt {
  const group = new Group();
  const rib = ribbonMaterial(kit);
  const [gap0, gap1] = SKY.gap;
  // The near building: the stack of rooftops makes the ramp, its wall drops into the street.
  kit.mesh(ribbon(skylineSurface, SKY.rampFrom, gap0, 0.4, 0, 1.6, ROOF, ROOF_2), rib, group);
  block(
    kit,
    group,
    mats[0],
    (SKY.rampFrom + gap0) / 2 + 1,
    gap0 - SKY.rampFrom - 2,
    SKY.street,
    0.01,
    -0.1,
    3.2,
  );
  block(kit, group, mats[0], gap0 - 1.6, 3.2, SKY.street, skylineSurface(gap0) - 0.05, -0.1, 3.2);
  // The far building with the roof the bike lands on, and its ramp back down to the road.
  kit.mesh(ribbon(skylineSurface, gap1, SKY.downTo, 0.4, 0, 1.6, ROOF_2, ROOF), rib, group);
  block(kit, group, mats[2], gap1 + 1.6, 3.2, SKY.street, SKY.farH - 0.05, -0.1, 3.2);
  kit.box(0.3, 0.5, 3.2, kit.lit(ROOF_2, 0.9), group, gap1 + 0.15, SKY.farH + 0.25, -0.1);
  // The street at the bottom of the gap, with a dark wall behind it and a yellow line.
  const width = gap1 - gap0;
  const mid = (gap0 + gap1) / 2;
  // Earth under the street, so nothing shows through the bottom of the gap.
  kit.box(width + 0.4, 10, 4.4, kit.lit(0x8e5f38, 1), group, mid, SKY.street - 5.3, -0.6);
  kit.box(width, 0.3, 4.4, kit.lit(ASPHALT, 0.95), group, mid, SKY.street - 0.15, -0.6);
  kit.box(width, 0.02, 0.18, kit.lit(0xffcf1a, 0.6), group, mid, SKY.street + 0.01, 0.4);
  kit.box(width, -SKY.street, 0.2, kit.lit(0x2c2f38, 1), group, mid, SKY.street / 2, -2.8);
  city(kit, group, mats, -1, 28, 2);
  pavement(kit, group, -1, SKY.rampFrom + 0.5);
  pavement(kit, group, SKY.downTo - 0.5, 28);

  // The awning on the far wall: red and white stripes sloping out over the street.
  const awning = new Group();
  awning.position.set(AWNING.wallX, AWNING.high, 0.2);
  group.add(awning);
  const slope = Math.atan2(AWNING.high - AWNING.low, AWNING.wallX - AWNING.outX);
  const reach = Math.hypot(AWNING.high - AWNING.low, AWNING.wallX - AWNING.outX);
  const tilt = new Group();
  tilt.rotation.z = slope;
  awning.add(tilt);
  for (let k = 0; k < 6; k++) {
    kit.box(
      reach,
      0.06,
      0.3,
      kit.lit(k % 2 === 0 ? RED : WHITE, 0.7),
      tilt,
      -reach / 2,
      0,
      -0.75 + k * 0.3,
    );
  }
  // A laundry line below it with three socks.
  kit.box(
    reach,
    0.02,
    0.02,
    kit.lit(WHITE, 0.6),
    group,
    AWNING.wallX - reach / 2,
    AWNING.low - 0.5,
    1.0,
  );
  [0x3aa0ff, 0xff8fd0, 0x4cc46a].forEach((c, i) => {
    kit.box(
      0.25,
      0.4,
      0.04,
      kit.lit(c, 0.8),
      group,
      AWNING.wallX - 0.8 - i * 0.9,
      AWNING.low - 0.72,
      1.0,
    );
  });

  // The rubbish skip on the street and its lid (hinged along the back).
  const skip = new Group();
  skip.position.set(SKIP.x, SKIP.floor, 0);
  group.add(skip);
  const skipH = SKIP.rim - SKIP.floor;
  const green = kit.lit(0x2f8a4a, 0.6);
  const half = SKIP.half;
  const d = SKIP.depth;
  kit.box(half * 2, 0.15, d, green, skip, 0, 0.075, 0);
  kit.box(half * 2, skipH, 0.12, green, skip, 0, skipH / 2, d / 2);
  kit.box(half * 2, skipH, 0.12, green, skip, 0, skipH / 2, -d / 2);
  kit.box(0.12, skipH, d, green, skip, -half, skipH / 2, 0);
  kit.box(0.12, skipH, d, green, skip, half, skipH / 2, 0);
  kit.box(half * 2 + 0.1, 0.2, 0.06, kit.lit(0xffcf1a, 0.6), skip, 0, skipH * 0.6, d / 2 + 0.07);
  const hinge = new Group();
  hinge.position.set(0, skipH, -d / 2);
  skip.add(hinge);
  kit.box(half * 2 + 0.1, 0.1, d + 0.1, kit.lit(0x24703c, 0.6), hinge, 0, 0.05, d / 2);
  const LID_OPEN = -1.9;
  const LID_PEEK = -0.75;

  // The searchlight on the far roof, sweeping the sky.
  const beam = new Group();
  beam.position.set(SKY.farTo - 0.6, SKY.farH, -0.9);
  group.add(beam);
  kit.mesh(new CylinderGeometry(0.3, 0.35, 0.4, 12), kit.lit(BLACK, 0.5), beam, 0, 0.2, 0);
  const cone = new ConeGeometry(1.1, 4.6, 20, 1, true);
  cone.translate(0, -2.3, 0);
  cone.rotateZ(Math.PI);
  const light = kit.basic(0xfff3b0, 0.18);
  light.side = DoubleSide;
  light.depthWrite = false;
  kit.mesh(cone, light, beam, 0, 0.4, 0);

  // Pigeons on the far roof's edge, who fly off when the bike lands.
  const pigeonMat = kit.lit(0x8f96a3, 0.8);
  const pigeons: { mesh: Mesh; x: number; z: number }[] = [];
  for (let i = 0; i < 5; i++) {
    const x = gap1 + 0.4 + i * 0.45;
    const z = 0.9 - (i % 2) * 0.3;
    const mesh = kit.mesh(new SphereGeometry(0.14, 10, 8), pigeonMat, group, x, SKY.farH + 0.14, z);
    mesh.scale.set(1.3, 0.9, 0.8);
    pigeons.push({ mesh, x, z });
  }
  const landAt = SKY_CLEAR.beats.land;
  const cb = SKY_CRASH.beats;
  let playing = false;
  const pose = (outcome: 'clear' | 'crash', t: number) => {
    // The awning boings when the bike bounces off it.
    const boing = outcome === 'crash' && t >= cb.awning ? Math.exp(-(t - cb.awning) * 5) : 0;
    awning.scale.y = 1 - 0.6 * boing * Math.cos((t - cb.awning) * 25);
    // The lid: open, slammed shut over the rider, then lifted a little for a peek.
    let lid = LID_OPEN;
    if (outcome === 'crash') {
      if (t >= cb.lift) lid = lerp(0, LID_PEEK, smooth(clamp01((t - cb.lift) / (cb.up - cb.lift))));
      else if (t >= cb.slam) lid = 0;
      else if (t >= cb.slam - 0.15) lid = lerp(LID_OPEN, 0, smooth((t - (cb.slam - 0.15)) / 0.15));
    }
    hinge.rotation.x = lid;
    // The pigeons scatter up and away as the cleared bike lands.
    pigeons.forEach((p, i) => {
      const u = outcome === 'clear' ? clamp01((t - landAt + 0.25 + i * 0.05) / 1.2) : 0;
      p.mesh.position.set(p.x + u * (2 + i), SKY.farH + 0.14 + u * (3.5 + i * 0.4), p.z);
      p.mesh.visible = u < 0.98;
    });
  };
  const sweep = (time: number) => {
    beam.rotation.z = 0.25 + 0.45 * Math.sin(time * 0.9);
  };
  return {
    group,
    update(outcome, t) {
      playing = true;
      pose(outcome, t);
      sweep(t);
    },
    ambient(time) {
      if (!playing) sweep(time);
    },
    reset() {
      playing = false;
      pose('clear', 0);
    },
  };
}

export function buildRooftopRushProps(kit: Kit): [MegaBuilt, MegaBuilt, MegaBuilt] {
  const mats = BRICKS.map((c) => windowMaterial(kit, c));
  return [buildBusJump(kit, mats), buildTrainHop(kit, mats), buildSkyline(kit, mats)];
}
