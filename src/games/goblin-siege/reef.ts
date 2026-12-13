/**
 * Underwater Reef scenery: pink, orange and purple coral along the sand far behind the forts, tall
 * kelp that sways, thin streams of bubbles rising from the sea floor, a school of small yellow fish
 * looping slowly, three slanted pale sunbeams, a sunken treasure chest and an anchor on the sand by
 * the catapult, and a few starfish. Three.js only.
 */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  Points,
  PointsMaterial,
  SphereGeometry,
  TorusGeometry,
} from 'three';

export const CORAL_CLUMPS = 8;
export const KELP_STRANDS = 10;
export const BUBBLE_SPOTS = 5;
export const BUBBLES_PER_SPOT = 7;
export const FISH = 12;
export const SUNBEAMS = 3;
export const STARFISH = 4;

/** How high a bubble rises before it starts again. */
const BUBBLE_TOP = 16;

export interface Reef {
  group: Group;
  update(elapsed: number, delta: number): void;
}

const CORAL_COLORS = [0xff6f91, 0xff9f43, 0xb06ad8];

/** A coral clump: branchy cones of one colour, or a round brain coral. */
function coral(index: number): Group {
  const g = new Group();
  const mat = new MeshLambertMaterial({ color: CORAL_COLORS[index % CORAL_COLORS.length] });
  if (index % 3 === 2) {
    const brain = new Mesh(new SphereGeometry(1.2, 12, 8), mat);
    brain.scale.set(1, 0.7, 1);
    brain.position.y = 0.6;
    g.add(brain);
    const knob = new Mesh(new SphereGeometry(0.6, 10, 6), mat);
    knob.position.set(1.1, 0.35, 0.3);
    g.add(knob);
    return g;
  }
  for (let i = 0; i < 5; i++) {
    const h = 2 + ((i * 7 + index) % 4) * 0.6;
    const branch = new Mesh(new ConeGeometry(0.28, h, 6), mat);
    branch.position.set((i - 2) * 0.55, h / 2, (i % 2) * 0.3);
    branch.rotation.z = (i - 2) * 0.22;
    g.add(branch);
  }
  return g;
}

/** A kelp strand: a few stacked green leaves that sway more toward the top. */
function kelp(height: number): { group: Group; leaves: Mesh[] } {
  const group = new Group();
  const mat = new MeshLambertMaterial({ color: 0x2e9b57 });
  const leaves: Mesh[] = [];
  const n = Math.round(height / 1.4);
  for (let i = 0; i < n; i++) {
    const leaf = new Mesh(new BoxGeometry(0.5 - i * 0.03, 1.5, 0.12), mat);
    leaf.position.y = 0.7 + i * 1.4;
    group.add(leaf);
    leaves.push(leaf);
  }
  return { group, leaves };
}

/** A sunken treasure chest, tipped a little, with gold spilling out. */
function chest(): Group {
  const g = new Group();
  const wood = new MeshLambertMaterial({ color: 0x6d4a2c });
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
  const pile = new Mesh(new SphereGeometry(0.28, 8, 6), gold);
  pile.scale.set(1.3, 0.4, 1);
  pile.position.set(0.95, 0.08, 0.35);
  g.add(pile);
  return g;
}

/** An anchor: a shank, a stock across the top, a ring and a curved fluke at the bottom. */
function anchor(): Group {
  const g = new Group();
  const iron = new MeshLambertMaterial({ color: 0x4a5560 });
  const shank = new Mesh(new BoxGeometry(0.2, 2.2, 0.2), iron);
  shank.position.y = 1.1;
  g.add(shank);
  const stock = new Mesh(new BoxGeometry(1.1, 0.18, 0.18), iron);
  stock.position.y = 1.9;
  g.add(stock);
  const ring = new Mesh(new TorusGeometry(0.22, 0.05, 6, 12), iron);
  ring.position.y = 2.4;
  g.add(ring);
  const fluke = new Mesh(new TorusGeometry(0.7, 0.1, 6, 14, Math.PI), iron);
  fluke.rotation.z = Math.PI;
  fluke.position.y = 0.75;
  g.add(fluke);
  g.rotation.z = 0.35;
  return g;
}

/** A starfish: five flat points round a middle. */
function starfish(color: number): Group {
  const g = new Group();
  const mat = new MeshLambertMaterial({ color });
  for (let i = 0; i < 5; i++) {
    const arm = new Mesh(new ConeGeometry(0.16, 0.7, 4), mat);
    const a = (i / 5) * Math.PI * 2;
    arm.rotation.z = -Math.PI / 2;
    arm.rotation.y = a;
    arm.scale.y = 0.5;
    arm.position.set(Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3);
    g.add(arm);
  }
  g.rotation.x = 0;
  return g;
}

/** A small fish: an oval body, a tail cone and a dark eye. */
function fish(): Group {
  const g = new Group();
  const body = new Mesh(new SphereGeometry(0.28, 8, 6), new MeshBasicMaterial({ color: 0xffd93d }));
  body.scale.set(1.5, 0.9, 0.5);
  g.add(body);
  const tail = new Mesh(new ConeGeometry(0.2, 0.4, 4), new MeshBasicMaterial({ color: 0xffb300 }));
  tail.rotation.z = Math.PI / 2;
  tail.position.x = -0.5;
  g.add(tail);
  const eye = new Mesh(new SphereGeometry(0.05, 6, 4), new MeshBasicMaterial({ color: 0x15151a }));
  eye.position.set(0.28, 0.07, 0.12);
  g.add(eye);
  return g;
}

export function buildReef(): Reef {
  const group = new Group();

  // Coral clumps far behind the forts, along the sand.
  [-16, -4, 10, 22, 34, 46, 58, 70].slice(0, CORAL_CLUMPS).forEach((x, i) => {
    const c = coral(i);
    c.position.set(x, 0, -16 - (i % 3) * 3);
    c.scale.setScalar(1.3 + (i % 2) * 0.4);
    group.add(c);
  });

  // Tall kelp that sways.
  const strands: { leaves: Mesh[]; phase: number }[] = [];
  for (let i = 0; i < KELP_STRANDS; i++) {
    const k = kelp(6 + (i % 4) * 2);
    k.group.position.set(-20 + i * 9.5, 0, -22 - (i % 3) * 4);
    group.add(k.group);
    strands.push({ leaves: k.leaves, phase: i * 1.3 });
  }

  // Bubble streams rising from five spots on the sea floor.
  const spots: [number, number][] = [
    [-8, -12],
    [6, -14],
    [24, -12],
    [42, -14],
    [60, -12],
  ];
  const total = BUBBLE_SPOTS * BUBBLES_PER_SPOT;
  const bubbleData = new Float32Array(total * 3);
  const bubbleGeometry = new BufferGeometry();
  bubbleGeometry.setAttribute('position', new BufferAttribute(bubbleData, 3));
  const bubbles = new Points(
    bubbleGeometry,
    new PointsMaterial({ color: 0xd9f6ff, size: 0.4, transparent: true, opacity: 0.8 }),
  );
  bubbles.frustumCulled = false;
  group.add(bubbles);

  // A school of small yellow fish looping slowly behind the forts.
  const school: { fish: Group; phase: number }[] = [];
  for (let i = 0; i < FISH; i++) {
    const f = fish();
    f.scale.setScalar(1.3);
    group.add(f);
    school.push({ fish: f, phase: i * 0.5 });
  }

  // Three slanted pale sunbeams from the top.
  const beamMat = new MeshBasicMaterial({
    color: 0xe8fff8,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    side: 2,
  });
  for (let i = 0; i < SUNBEAMS; i++) {
    const beam = new Mesh(new PlaneGeometry(2.4 + i * 0.8, 40), beamMat);
    beam.position.set(2 + i * 24, 16, -30 - i * 4);
    beam.rotation.z = -0.35;
    group.add(beam);
  }

  // The sunken chest and the anchor by the catapult, and a few starfish.
  const treasure = chest();
  treasure.position.set(3.2, 0, 2.6);
  treasure.rotation.set(0, 0.35, 0.12);
  group.add(treasure);
  const hook = anchor();
  hook.position.set(0.4, 0, 3.4);
  group.add(hook);
  [0xff7043, 0xff9ec7, 0xffa726, 0xff7043].slice(0, STARFISH).forEach((color, i) => {
    const s = starfish(color);
    s.position.set(-3 + i * 2.8, 0.06, 4.4 - (i % 2) * 1.6);
    s.scale.setScalar(1.2);
    group.add(s);
  });

  group.visible = false;
  return {
    group,
    update(elapsed) {
      for (const s of strands) {
        s.leaves.forEach((leaf, i) => {
          leaf.rotation.z = Math.sin(elapsed * 0.8 + s.phase + i * 0.5) * 0.05 * (i + 1) * 0.6;
        });
      }
      for (let s = 0; s < BUBBLE_SPOTS; s++) {
        for (let b = 0; b < BUBBLES_PER_SPOT; b++) {
          const n = s * BUBBLES_PER_SPOT + b;
          const rise = (elapsed * 1.6 + b * (BUBBLE_TOP / BUBBLES_PER_SPOT) + s * 3) % BUBBLE_TOP;
          bubbleData[n * 3] = spots[s][0] + Math.sin(elapsed + n) * 0.25;
          bubbleData[n * 3 + 1] = 0.3 + rise;
          bubbleData[n * 3 + 2] = spots[s][1];
        }
      }
      bubbleGeometry.attributes.position.needsUpdate = true;
      for (const f of school) {
        const t = elapsed * 0.25 + f.phase * 0.12;
        f.fish.position.set(
          18 + Math.cos(t) * 26 + Math.sin(f.phase) * 1.5,
          9 + Math.sin(t * 2) * 2 + (f.phase % 2),
          -28 + Math.sin(t) * 5,
        );
        f.fish.rotation.y = -Math.sin(t) > 0 ? 0 : Math.PI;
      }
    },
  };
}
