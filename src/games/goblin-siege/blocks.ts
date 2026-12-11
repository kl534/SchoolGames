/** The fort's meshes: wood, stone and ice blocks, the goblins on top, the rock and ice shards. */
import {
  BoxGeometry,
  CanvasTexture,
  EdgesGeometry,
  IcosahedronGeometry,
  LineBasicMaterial,
  CylinderGeometry,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Group,
  Object3D,
  SphereGeometry,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  type Scene,
} from 'three';
import {
  BLOCK_DEPTH,
  HOOK_TOP,
  HOOK_TRUNK_W,
  hookTreeTop,
  type BlockKind,
  type BlockSpec,
  type Fort,
} from './forts';
import { createGoblin, type Goblin } from './goblins';
import { createGlassLook } from './glass';
import { createPad, type PadMesh } from './pads';
import { createBoulderLook, createRampLook } from './boulder-view';
import { FORT_X, goblinY, isMover } from './forts';
import { STONE_GREY, type WorldTheme } from './worlds';
import { MEGA_R, ROCK_R, TNT_RADIUS, type Physics, type PhysicsEvent } from './physics';

const SHARDS = 8;
const ROPE_VISUAL_R = 0.045; // m, the thickness of a drawn rope
const SNAP_SECONDS = 0.3; // s the frayed ends flick
const JELLY_WOBBLE = 0.4; // s

/** 0 until t = 0, a little over 1 near the end, and exactly 1 from t = 1. */
function easeOutBack(t: number): number {
  if (t <= 0) return 0.001;
  if (t >= 1) return 1;
  const c = 1.70158;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
}
export const SHARD_SECONDS = 0.6;
export const BLAST_SECONDS = 0.35;
const SMOKE_PUFFS = 10;
const SPLINTERS = 8;
/** Seconds a new block takes to pop in, and the gap between rows. */
const POP_IN = 0.35;

function canvas(draw: (g: CanvasRenderingContext2D) => void): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  if (g) draw(g);
  const texture = new CanvasTexture(c);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

/** Wood grain: long darker streaks. */
const woodTexture = () =>
  canvas((g) => {
    g.fillStyle = '#b07a3c';
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = i % 2 ? 'rgba(90,55,20,0.35)' : 'rgba(210,160,90,0.3)';
      g.lineWidth = 1 + (i % 3);
      const y = (i * 37) % 128;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(40, y + ((i * 7) % 9) - 4, 80, y - ((i * 5) % 9) + 4, 128, y + 2);
      g.stroke();
    }
  });

/** Stone: the world's stone colour (grey, or dark obsidian) with dark and light speckles. */
const stoneTexture = (tint: number) =>
  canvas((g) => {
    const mix = (to: number, k: number) => {
      const [red, green, blue] = [16, 8, 0].map((sh) => {
        const a = (tint >> sh) & 255;
        const z = (to >> sh) & 255;
        return Math.round(a + (z - a) * k);
      });
      return `rgb(${red},${green},${blue})`;
    };
    g.fillStyle = mix(tint, 0);
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 220; i++) {
      g.fillStyle = i % 2 ? mix(0x101014, 0.45) : mix(0xffffff, 0.4);
      const x = (i * 53) % 128;
      const y = (i * 91) % 128;
      g.fillRect(x, y, 2 + (i % 3), 2 + ((i >> 1) % 3));
    }
  });

/** A TNT crate: red with a darker frame, a white TNT label on the front and a short fuse. */
function createTntCrate(label: CanvasTexture): Group {
  const crate = new Group();
  const red = new MeshStandardMaterial({ color: 0xd8402f, roughness: 0.7 });
  const dark = new MeshStandardMaterial({ color: 0x8f2a1f, roughness: 0.8 });
  crate.add(new Mesh(new BoxGeometry(1, 1, BLOCK_DEPTH), red));
  const z = BLOCK_DEPTH / 2 + 0.01;
  for (const [x, y, w, h] of [
    [0, 0.46, 1.02, 0.1],
    [0, -0.46, 1.02, 0.1],
    [-0.46, 0, 0.1, 1.02],
    [0.46, 0, 0.1, 1.02],
  ]) {
    const bar = new Mesh(new BoxGeometry(w, h, 0.04), dark);
    bar.position.set(x, y, z);
    crate.add(bar);
  }
  const face = new Mesh(
    new PlaneGeometry(0.78, 0.5),
    new MeshBasicMaterial({ map: label, transparent: true }),
  );
  face.position.set(0, 0, z + 0.03);
  crate.add(face);
  const fuse = new Mesh(new CylinderGeometry(0.03, 0.03, 0.22, 6), dark);
  fuse.position.set(0.1, 0.6, 0);
  fuse.rotation.z = -0.4;
  crate.add(fuse);
  const spark = new Mesh(
    new SphereGeometry(0.06, 8, 6),
    new MeshBasicMaterial({ color: 0xffc83d }),
  );
  spark.position.set(0.15, 0.7, 0);
  crate.add(spark);
  return crate;
}

const tntLabel = () => {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 80;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#ffffff';
    g.font = 'bold 64px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('TNT', 64, 44);
  }
  const texture = new CanvasTexture(c);
  texture.colorSpace = SRGBColorSpace;
  return texture;
};

/** Candy-cane stripes: slanted red bands on white that tile along a plank. */
const candyTexture = () =>
  canvas((g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#ef476f';
    for (let k = -3; k <= 3; k++) {
      g.beginPath();
      g.moveTo(k * 64, 0);
      g.lineTo(k * 64 + 32, 0);
      g.lineTo(k * 64 + 160, 128);
      g.lineTo(k * 64 + 128, 128);
      g.closePath();
      g.fill();
    }
  });

/** The moving platform: a candy-striped plank with a small pink spinning gear at each end. */
export interface MoverLook {
  object: Group;
  gears: Mesh[];
}
function createMoverLook(w: number, h: number, stripes: CanvasTexture): MoverLook {
  const object = new Group();
  const map = stripes.clone();
  map.needsUpdate = true;
  map.repeat.set(Math.max(1, Math.round(w / 0.6)), 1);
  const plank = new Mesh(
    new BoxGeometry(w, h, BLOCK_DEPTH),
    new MeshStandardMaterial({ map, roughness: 0.5 }),
  );
  object.add(plank);
  const pink = new MeshStandardMaterial({ color: 0xff7eb6, roughness: 0.4 });
  const gears: Mesh[] = [];
  for (const side of [-1, 1]) {
    const gear = new Mesh(new CylinderGeometry(h * 0.62, h * 0.62, 0.12, 12), pink);
    gear.rotation.x = Math.PI / 2;
    gear.position.set(side * (w / 2 - h * 0.35), 0, BLOCK_DEPTH / 2 + 0.05);
    for (let i = 0; i < 6; i++) {
      const tooth = new Mesh(new BoxGeometry(h * 0.3, 0.12, h * 0.3), pink);
      const a = (i / 6) * Math.PI * 2;
      tooth.position.set(Math.cos(a) * h * 0.66, 0, Math.sin(a) * h * 0.66);
      tooth.rotation.y = -a;
      gear.add(tooth);
    }
    object.add(gear);
    gears.push(gear);
  }
  return { object, gears };
}

export interface FortView {
  /** Replaces the fort on show; with `popIn` the blocks grow into place from the ground up. */
  build(fort: Fort, popIn: boolean, theme?: WorldTheme): void;
  /** Moves every mesh to its body, and plays pops and shards for the physics events. */
  sync(physics: Physics): PhysicsEvent[];
  /** The goblins, in the fort's order. */
  goblins(): Goblin[];
  /** Standing goblins jeer for `seconds`. */
  jeer(seconds: number, out: readonly boolean[]): void;
  /** The squash wobble of a jelly block (by block index). */
  wobble(index: number): void;
  /** Two frayed rope ends flicking apart at a point (a rope snapped). */
  fray(x: number, y: number): void;
  /** A burst of ice shards at a point. */
  shards(x: number, y: number): void;
  /** Twelve thin glass shards at a point (a glass block smashed). */
  glassShards(x: number, y: number): void;
  /** A cartoon explosion at a point: a fireball, smoke and splinters. */
  blast(x: number, y: number): void;
  update(delta: number, elapsed: number): void;
  dispose(): void;
}

export function createRock(): Mesh {
  const geometry = new IcosahedronGeometry(ROCK_R, 1);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const k = 1 + 0.09 * Math.sin(x * 23.1 + y * 17.3) * Math.cos(z * 19.7 + x * 7.1);
    pos.setXYZ(i, x * k, y * k, z * k);
  }
  geometry.computeVertexNormals();
  return new Mesh(
    geometry,
    new MeshStandardMaterial({ color: 0x7d7f84, roughness: 0.95, flatShading: true }),
  );
}

/** The Mega Boulder: a glowing orange-gold lumpy rock twice the size, with sparkles circling it. */
export interface MegaRock {
  /** Place it like the ordinary rock: position and rotation.z; hidden until needed. */
  mesh: Group;
  /** Animates the glow and sparkles; `flying` is the rock's centre while it flies (it leaves a sparkle trail). */
  update(delta: number, elapsed: number, flying: { x: number; y: number } | null): void;
  /** A big dust puff at a point (the first impact). */
  puff(x: number, y: number): void;
  dispose(): void;
}

const MEGA_SPARKLES = 6;
const TRAIL_DOTS = 10;
const TRAIL_SECONDS = 0.4;
const PUFFS = 12;
const PUFF_SECONDS = 0.9;

export function createMegaRock(scene: Scene): MegaRock {
  const mesh = new Group();
  const geometry = new IcosahedronGeometry(MEGA_R, 2);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const k = 1 + 0.09 * Math.sin(x * 11.6 + y * 8.7) * Math.cos(z * 9.9 + x * 3.6);
    pos.setXYZ(i, x * k, y * k, z * k);
  }
  geometry.computeVertexNormals();
  const material = new MeshStandardMaterial({
    color: 0xffa726,
    emissive: 0xff8f00,
    emissiveIntensity: 0.6,
    roughness: 0.8,
    flatShading: true,
  });
  mesh.add(new Mesh(geometry, material));
  const sparkleGeometry = new SphereGeometry(0.1, 6, 4);
  const sparkleMaterial = new MeshBasicMaterial({ color: 0xfff3b0 });
  const sparkles = Array.from({ length: MEGA_SPARKLES }, () => {
    const s = new Mesh(sparkleGeometry, sparkleMaterial);
    mesh.add(s);
    return s;
  });
  mesh.visible = false;

  const holder = new Group();
  scene.add(holder);
  const trail = Array.from({ length: TRAIL_DOTS }, () => {
    const m = new Mesh(
      sparkleGeometry,
      new MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0 }),
    );
    m.visible = false;
    holder.add(m);
    return { mesh: m, age: TRAIL_SECONDS };
  });
  let nextDot = 0;
  let dropWait = 0;
  const puffs: { mesh: Mesh; vx: number; vy: number; age: number }[] = [];
  const puffGeometry = new SphereGeometry(0.4, 8, 6);

  return {
    mesh,
    update(delta, elapsed, flying) {
      material.emissiveIntensity = 0.65 + 0.35 * Math.sin(elapsed * 6);
      sparkles.forEach((s, i) => {
        const a = elapsed * 3 + (i / MEGA_SPARKLES) * Math.PI * 2;
        s.position.set(Math.cos(a) * 1.25, Math.sin(a) * 1.25, Math.sin(a * 2 + i) * 0.5);
        s.scale.setScalar(0.8 + 0.5 * Math.sin(elapsed * 9 + i));
      });
      dropWait -= delta;
      if (flying && dropWait <= 0) {
        dropWait = TRAIL_SECONDS / TRAIL_DOTS;
        const dot = trail[nextDot];
        nextDot = (nextDot + 1) % TRAIL_DOTS;
        dot.age = 0;
        dot.mesh.visible = true;
        dot.mesh.position.set(
          flying.x + (Math.random() - 0.5) * 0.8,
          flying.y + (Math.random() - 0.5) * 0.8,
          0.2,
        );
      }
      for (const dot of trail) {
        if (!dot.mesh.visible) continue;
        dot.age += delta;
        const f = dot.age / TRAIL_SECONDS;
        (dot.mesh.material as MeshBasicMaterial).opacity = Math.max(0, 1 - f);
        dot.mesh.scale.setScalar(1 + f);
        if (f >= 1) dot.mesh.visible = false;
      }
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.age += delta;
        const f = p.age / PUFF_SECONDS;
        p.mesh.position.x += p.vx * (1 - f) * delta;
        p.mesh.position.y += p.vy * (1 - f) * delta;
        p.mesh.scale.setScalar(1 + f * 2.5);
        (p.mesh.material as MeshBasicMaterial).opacity = 0.7 * (1 - f);
        if (f >= 1) {
          holder.remove(p.mesh);
          (p.mesh.material as MeshBasicMaterial).dispose();
          puffs.splice(i, 1);
        }
      }
    },
    puff(x, y) {
      for (let i = 0; i < PUFFS; i++) {
        const a = (i / PUFFS) * Math.PI * 2;
        const m = new Mesh(
          puffGeometry,
          new MeshBasicMaterial({ color: 0xd9c7a0, transparent: true, opacity: 0.7 }),
        );
        m.position.set(x, y, 0.4);
        holder.add(m);
        puffs.push({ mesh: m, vx: Math.cos(a) * 3.2, vy: Math.sin(a) * 2.4 + 1.2, age: 0 });
      }
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      sparkleGeometry.dispose();
      sparkleMaterial.dispose();
      puffGeometry.dispose();
      scene.remove(holder);
    },
  };
}

export function createFortView(scene: Scene): FortView {
  const materials: Record<BlockKind, MeshStandardMaterial> = {
    wood: new MeshStandardMaterial({ map: woodTexture(), roughness: 0.9 }),
    stone: new MeshStandardMaterial({ map: stoneTexture(STONE_GREY), roughness: 1 }),
    ice: new MeshStandardMaterial({
      color: 0xbfe9ff,
      transparent: true,
      opacity: 0.75,
      roughness: 0.15,
    }),
    // Glass blocks are built by `glassLook`, not from this material.
    glass: new MeshStandardMaterial({ color: 0xbff4ff, transparent: true, opacity: 0.45 }),
    // TNT crates are built as groups, not from this material.
    tnt: new MeshStandardMaterial({ color: 0xd8402f }),
    jelly: new MeshStandardMaterial({
      color: 0x7ed957,
      transparent: true,
      opacity: 0.8,
      roughness: 0.3,
    }),
  };
  // One stone material per colour (the Volcano's is dark obsidian), made when first needed.
  const stoneByTint = new Map<number, MeshStandardMaterial>();
  const stoneMaterial = (tint: number): MeshStandardMaterial => {
    let m = stoneByTint.get(tint);
    if (!m) {
      m = new MeshStandardMaterial({ map: stoneTexture(tint), roughness: 0.8 });
      stoneByTint.set(tint, m);
    }
    return m;
  };
  const jellyTop = new MeshStandardMaterial({
    color: 0xb9f59a,
    transparent: true,
    opacity: 0.85,
    roughness: 0.3,
  });
  const ropeMaterial = new MeshStandardMaterial({ color: 0x8a6a3c, roughness: 1 });
  const ropeGeometry = new CylinderGeometry(ROPE_VISUAL_R, ROPE_VISUAL_R, 1, 6);
  const trunkMaterial = new MeshStandardMaterial({ color: 0x3f2c1e, roughness: 1 });
  const label = tntLabel();
  const edge = new LineBasicMaterial({ color: 0xffffff });
  const glassLook = createGlassLook();
  const shardMaterial = new MeshStandardMaterial({
    color: 0xdff4ff,
    transparent: true,
    opacity: 1,
  });
  const shardGeometry = new BoxGeometry(0.2, 0.2, 0.2);

  const holder = new Group();
  scene.add(holder);

  let blockMeshes: (Object3D | null)[] = [];
  /** The hook trees and the rope meshes (one per rope, hidden once it snaps). */
  let trees: Group[] = [];
  let ropeMeshes: Mesh[] = [];
  let padList: PadMesh[] = [];
  /** The ramps (still) and the boulders (moved from the physics each frame). */
  let rampList: Group[] = [];
  let boulderList: Group[] = [];
  let moverGears: Mesh[] = [];
  const stripes = candyTexture();
  let specs: BlockSpec[] = [];
  let goblinList: Goblin[] = [];
  let fortSpec: Fort | null = null;
  let age = 0;
  let popIn = false;
  const pieces: { mesh: Mesh; vx: number; vy: number; age: number }[] = [];
  /** Blast parts: each steps itself and says when it is done. */
  const effects: { step(delta: number): boolean }[] = [];

  /** The jelly wobble running on each block. */
  const wobbles = new Map<number, { step(delta: number): boolean }>();

  const clear = () => {
    effects.length = 0;
    wobbles.clear();
    for (const child of [...holder.children]) holder.remove(child);
    blockMeshes = [];
    goblinList = [];
    trees = [];
    ropeMeshes = [];
    for (const pad of padList) pad.dispose();
    padList = [];
    rampList = [];
    boulderList = [];
    moverGears = [];
  };

  const view: FortView = {
    build(fort, pop, theme) {
      clear();
      fortSpec = fort;
      specs = fort.blocks;
      age = 0;
      popIn = pop;
      blockMeshes = fort.blocks.map((spec, index) => {
        if (isMover(fort, index)) {
          const look = createMoverLook(spec.w, spec.h, stripes);
          moverGears.push(...look.gears);
          holder.add(look.object);
          return look.object;
        }
        if (spec.kind === 'tnt') {
          const crate = createTntCrate(label);
          holder.add(crate);
          return crate;
        }
        if (spec.kind === 'glass') {
          const pane = glassLook.create(spec.w, spec.h);
          holder.add(pane);
          return pane;
        }
        if (spec.kind === 'jelly') {
          // A group, so the pop-in scales it and the wobble squashes the box inside it.
          const group = new Group();
          const box = new Mesh(new BoxGeometry(spec.w, spec.h, BLOCK_DEPTH), materials.jelly);
          const cap = new Mesh(new BoxGeometry(spec.w * 0.92, 0.08, BLOCK_DEPTH * 1.02), jellyTop);
          cap.position.y = spec.h / 2 - 0.02;
          box.add(cap);
          group.add(box);
          holder.add(group);
          return group;
        }
        const material =
          spec.kind === 'stone' && theme && theme.stoneTint !== STONE_GREY
            ? stoneMaterial(theme.stoneTint)
            : materials[spec.kind];
        const mesh = new Mesh(new BoxGeometry(spec.w, spec.h, BLOCK_DEPTH), material);
        if (spec.kind === 'ice') mesh.add(new LineSegments(new EdgesGeometry(mesh.geometry), edge));
        holder.add(mesh);
        return mesh;
      });
      // Dead-tree gallows: a dark trunk from the ground up to each hook, with a short branch.
      trees = (fort.hooks ?? []).map((h) => {
        const tree = new Group();
        const base = h.base ?? h.x;
        const top = hookTreeTop(h) - (h.base === undefined ? HOOK_TOP : 0);
        const trunk = new Mesh(
          new CylinderGeometry(HOOK_TRUNK_W * 0.35, HOOK_TRUNK_W * 0.55, top, 7),
          trunkMaterial,
        );
        trunk.position.set(base - h.x, top / 2, 0);
        // A short twig by the hook, or a long branch reaching over from a leaning tree.
        const lean = h.base !== undefined;
        const from = lean ? { x: base - h.x, y: top } : { x: 0, y: h.y - 0.3 };
        const to = lean ? { x: 0, y: h.y } : { x: 0.5, y: h.y + 0.2 };
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const branch = new Mesh(
          new CylinderGeometry(0.06, 0.12, Math.hypot(dx, dy), 6),
          trunkMaterial,
        );
        branch.position.set(from.x + dx / 2, from.y + dy / 2, 0);
        branch.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
        const knob = new Mesh(new SphereGeometry(0.1, 8, 6), ropeMaterial);
        knob.position.set(0, h.y, 0.05);
        tree.add(trunk, branch, knob);
        tree.position.set(FORT_X + h.x, 0, -0.3);
        holder.add(tree);
        return tree;
      });
      padList = (fort.pads ?? []).map((spec) => {
        const pad = createPad();
        pad.object.position.set(FORT_X + spec.x, 0, 0);
        holder.add(pad.object);
        return pad;
      });
      rampList = (fort.ramps ?? []).map((spec) => {
        const ramp = createRampLook(spec, FORT_X, stoneMaterial(theme?.stoneTint ?? STONE_GREY));
        holder.add(ramp);
        return ramp;
      });
      boulderList = (fort.boulders ?? []).map(() => {
        const boulder = createBoulderLook();
        holder.add(boulder);
        return boulder;
      });
      ropeMeshes = [...(fort.ropes ?? []), ...(fort.links ?? [])].map(() => {
        const rope = new Mesh(ropeGeometry, ropeMaterial);
        rope.visible = false;
        holder.add(rope);
        return rope;
      });
      goblinList = fort.goblins.map((g) => {
        const goblin = createGoblin(g.kind, theme);
        goblin.object.position.set(0, goblinY(fort, g), 0);
        holder.add(goblin.object);
        return goblin;
      });
    },

    sync(physics) {
      blockMeshes.forEach((mesh, i) => {
        if (!mesh) return;
        const pose = physics.block(i);
        if (!pose) {
          holder.remove(mesh);
          blockMeshes[i] = null;
          return;
        }
        mesh.position.set(pose.x, pose.y, 0);
        mesh.rotation.z = pose.angle;
      });
      boulderList.forEach((mesh, i) => {
        const pose = physics.boulder(i);
        mesh.position.set(pose.x, pose.y, 0);
        mesh.rotation.z = pose.angle;
      });
      physics.ropes().forEach((r, i) => {
        const mesh = ropeMeshes[i];
        if (!mesh) return;
        mesh.visible = !r.snapped && (!popIn || age > POP_IN);
        const dx = r.b.x - r.a.x;
        const dy = r.b.y - r.a.y;
        mesh.position.set((r.a.x + r.b.x) / 2, (r.a.y + r.b.y) / 2, 0.05);
        mesh.scale.set(1, Math.max(0.001, Math.hypot(dx, dy)), 1);
        mesh.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
      });
      const out = physics.goblinsOut();
      goblinList.forEach((g, i) => {
        if (out[i]) return;
        g.setPose(physics.goblin(i));
        if (fortSpec?.goblins[i]?.kind === 'balloon') g.setTie(physics.balloonTie(i));
      });
      const events = physics.takeEvents();
      for (const e of events) {
        if (e.type === 'goblinOut') {
          goblinList[e.index]?.setPose({ x: e.x, y: e.y, angle: 0 });
          goblinList[e.index]?.pop();
        } else if (e.type === 'iceBreak') {
          view.shards(e.x, e.y);
        } else if (e.type === 'glassBreak') {
          view.glassShards(e.x, e.y);
        } else if (e.type === 'blast') {
          view.blast(e.x, e.y);
        } else if (e.type === 'jellyBoing') {
          view.wobble(e.index);
        } else if (e.type === 'padBoing') {
          padList[e.index]?.boing();
        } else if (e.type === 'ropeSnap') {
          view.fray(e.x, e.y);
        } else if (e.type === 'balloonPop') {
          goblinList[e.index]?.balloonPop();
        } else if (e.type === 'helmetOff') {
          goblinList[e.index]?.helmetOff();
        } else if (e.type === 'kingHit') {
          goblinList[e.index]?.kingHit(e.hitsLeft);
        }
      }
      return events;
    },

    goblins: () => goblinList,

    jeer(seconds, out) {
      goblinList.forEach((g, i) => !out[i] && g.jeer(seconds));
    },

    wobble(index) {
      const box = blockMeshes[index]?.children[0];
      if (!box) return;
      let t = 0;
      // Replaces a wobble already running on this block.
      const old = wobbles.get(index);
      if (old) effects.splice(effects.indexOf(old), 1);
      const effect = {
        step(delta: number) {
          t += delta;
          const p = Math.min(1, t / JELLY_WOBBLE);
          const y = p < 0.35 ? 0.85 + 0.25 * (p / 0.35) : 1.1 - 0.1 * ((p - 0.35) / 0.65);
          box.scale.set(1 / y, y, 1);
          if (p >= 1) {
            box.scale.set(1, 1, 1);
            wobbles.delete(index);
            return true;
          }
          return false;
        },
      };
      wobbles.set(index, effect);
      effects.push(effect);
    },

    fray(x, y) {
      for (const side of [-1, 1]) {
        const material = new MeshStandardMaterial({
          color: 0x8a6a3c,
          transparent: true,
          opacity: 1,
        });
        const end = new Mesh(new CylinderGeometry(0.06, 0.03, 0.5, 5), material);
        end.position.set(x + side * 0.1, y, 0.1);
        holder.add(end);
        let t = 0;
        effects.push({
          step(delta) {
            t += delta;
            const f = Math.min(1, t / SNAP_SECONDS);
            // The frayed end whips out and flicks about its tied end.
            end.rotation.z = side * (0.4 + 2.2 * f) + Math.sin(f * 24) * 0.3;
            end.position.x = x + side * (0.1 + 0.25 * f);
            end.position.y = y - 0.5 * f * f;
            material.opacity = 1 - f * f;
            if (f >= 1) {
              holder.remove(end);
              end.geometry.dispose();
              material.dispose();
              return true;
            }
            return false;
          },
        });
      }
    },

    shards(x, y) {
      for (let i = 0; i < SHARDS; i++) {
        const mesh = new Mesh(shardGeometry, shardMaterial.clone());
        mesh.position.set(x, y, 0);
        mesh.scale.setScalar(0.5 + (i % 3) * 0.3);
        holder.add(mesh);
        const a = (i / SHARDS) * Math.PI * 2;
        pieces.push({ mesh, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3 + 2, age: 0 });
      }
    },

    glassShards(x, y) {
      glassLook.smash(holder, effects, x, y);
    },

    blast(x, y) {
      // A fireball that grows and fades.
      const ballMaterial = new MeshBasicMaterial({
        color: 0xffb02e,
        transparent: true,
        opacity: 0.9,
      });
      const fireball = new Mesh(new SphereGeometry(1, 16, 12), ballMaterial);
      fireball.position.set(x, y, 0.5);
      holder.add(fireball);
      let t = 0;
      effects.push({
        step(delta) {
          t += delta;
          const f = Math.min(1, t / BLAST_SECONDS);
          fireball.scale.setScalar(0.2 + f * (TNT_RADIUS * 0.6 - 0.2));
          ballMaterial.opacity = 0.9 * (1 - f * f);
          ballMaterial.color.setHex(f < 0.4 ? 0xffd84a : 0xff8a2a);
          if (f >= 1) {
            holder.remove(fireball);
            fireball.geometry.dispose();
            ballMaterial.dispose();
            return true;
          }
          return false;
        },
      });
      // Grey smoke puffs drifting out and up.
      for (let i = 0; i < SMOKE_PUFFS; i++) {
        const material = new MeshBasicMaterial({
          color: i % 2 ? 0x8a8a8a : 0x5f5f5f,
          transparent: true,
          opacity: 0.8,
        });
        const puff = new Mesh(new SphereGeometry(0.28, 8, 6), material);
        const a = (i / SMOKE_PUFFS) * Math.PI * 2;
        puff.position.set(x, y, 0.3);
        holder.add(puff);
        let pt = 0;
        effects.push({
          step(delta) {
            pt += delta;
            const f = Math.min(1, pt / 0.8);
            puff.position.x += Math.cos(a) * 2.2 * (1 - f) * delta;
            puff.position.y += (Math.sin(a) * 1.6 + 1) * (1 - f) * delta;
            puff.scale.setScalar(1 + f * 2);
            material.opacity = 0.8 * (1 - f);
            if (f >= 1) {
              holder.remove(puff);
              puff.geometry.dispose();
              material.dispose();
              return true;
            }
            return false;
          },
        });
      }
      // Wooden splinters thrown up and out.
      for (let i = 0; i < SPLINTERS; i++) {
        const material = new MeshStandardMaterial({
          color: 0xb07a3c,
          transparent: true,
          opacity: 1,
        });
        const splinter = new Mesh(new BoxGeometry(0.3, 0.06, 0.06), material);
        splinter.position.set(x, y, 0.2);
        holder.add(splinter);
        const a = (i / SPLINTERS) * Math.PI * 2;
        const vx = Math.cos(a) * 4;
        let vy = Math.sin(a) * 4 + 3;
        let st = 0;
        effects.push({
          step(delta) {
            st += delta;
            vy -= 9 * delta;
            splinter.position.x += vx * delta;
            splinter.position.y += vy * delta;
            splinter.rotation.z += 9 * delta;
            material.opacity = Math.max(0, 1 - st / 1);
            if (st >= 1) {
              holder.remove(splinter);
              splinter.geometry.dispose();
              material.dispose();
              return true;
            }
            return false;
          },
        });
      }
    },

    update(delta, elapsed) {
      age += delta;
      for (let i = effects.length - 1; i >= 0; i--)
        if (effects[i].step(delta)) effects.splice(i, 1);
      goblinList.forEach((g) => g.update(delta, elapsed));
      moverGears.forEach((gear, i) => (gear.rotation.y = elapsed * (i % 2 ? -1.6 : 1.6)));
      for (const pad of padList) pad.update(delta);
      if (popIn && fortSpec) {
        // Everything grows into place from the ground up, with a small overshoot.
        const grow = (bottom: number) => easeOutBack((age - bottom * 0.06) / POP_IN);
        blockMeshes.forEach((mesh, i) => mesh?.scale.setScalar(grow(specs[i].y - specs[i].h / 2)));
        trees.forEach((tree) => tree.scale.setScalar(grow(0)));
        padList.forEach((pad) => pad.object.scale.setScalar(grow(0)));
        rampList.forEach((ramp) => ramp.scale.setScalar(grow(0)));
        boulderList.forEach((boulder) => boulder.scale.setScalar(grow(0)));
        const fort = fortSpec;
        goblinList.forEach((g, i) =>
          g.object.scale.setScalar(grow(goblinY(fort, fort.goblins[i]))),
        );
        if (age > POP_IN + 1) popIn = false;
      }
      for (let i = pieces.length - 1; i >= 0; i--) {
        const p = pieces[i];
        p.age += delta;
        p.vy -= 9 * delta;
        p.mesh.position.x += p.vx * delta;
        p.mesh.position.y += p.vy * delta;
        p.mesh.rotation.z += 6 * delta;
        (p.mesh.material as MeshStandardMaterial).opacity = Math.max(0, 1 - p.age / SHARD_SECONDS);
        if (p.age >= SHARD_SECONDS) {
          holder.remove(p.mesh);
          (p.mesh.material as MeshStandardMaterial).dispose();
          pieces.splice(i, 1);
        }
      }
    },

    dispose() {
      clear();
      glassLook.dispose();
      scene.remove(holder);
    },
  };
  return view;
}
