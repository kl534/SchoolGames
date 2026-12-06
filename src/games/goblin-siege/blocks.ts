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
import { BLOCK_DEPTH, type BlockKind, type BlockSpec, type Fort } from './forts';
import { createGoblin, type Goblin } from './goblins';
import { goblinY } from './forts';
import type { WorldTheme } from './worlds';
import { ROCK_R, TNT_RADIUS, type Physics, type PhysicsEvent } from './physics';

const SHARDS = 8;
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

/** Stone: grey with dark and light speckles. */
const stoneTexture = () =>
  canvas((g) => {
    g.fillStyle = '#8d8f94';
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 220; i++) {
      g.fillStyle = i % 2 ? 'rgba(60,62,68,0.45)' : 'rgba(205,207,212,0.4)';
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
  /** A burst of ice shards at a point. */
  shards(x: number, y: number): void;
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

export function createFortView(scene: Scene): FortView {
  const materials: Record<BlockKind, MeshStandardMaterial> = {
    wood: new MeshStandardMaterial({ map: woodTexture(), roughness: 0.9 }),
    stone: new MeshStandardMaterial({ map: stoneTexture(), roughness: 1 }),
    ice: new MeshStandardMaterial({
      color: 0xbfe9ff,
      transparent: true,
      opacity: 0.75,
      roughness: 0.15,
    }),
    // TNT crates are built as groups, not from this material.
    tnt: new MeshStandardMaterial({ color: 0xd8402f }),
    jelly: new MeshStandardMaterial({
      color: 0x7ed957,
      transparent: true,
      opacity: 0.8,
      roughness: 0.3,
    }),
  };
  const jellyTop = new MeshStandardMaterial({
    color: 0xb9f59a,
    transparent: true,
    opacity: 0.85,
    roughness: 0.3,
  });
  const label = tntLabel();
  const edge = new LineBasicMaterial({ color: 0xffffff });
  const shardMaterial = new MeshStandardMaterial({
    color: 0xdff4ff,
    transparent: true,
    opacity: 1,
  });
  const shardGeometry = new BoxGeometry(0.2, 0.2, 0.2);

  const holder = new Group();
  scene.add(holder);

  let blockMeshes: (Object3D | null)[] = [];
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
  };

  const view: FortView = {
    build(fort, pop, theme) {
      clear();
      fortSpec = fort;
      specs = fort.blocks;
      age = 0;
      popIn = pop;
      blockMeshes = fort.blocks.map((spec) => {
        if (spec.kind === 'tnt') {
          const crate = createTntCrate(label);
          holder.add(crate);
          return crate;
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
        const mesh = new Mesh(new BoxGeometry(spec.w, spec.h, BLOCK_DEPTH), materials[spec.kind]);
        if (spec.kind === 'ice') mesh.add(new LineSegments(new EdgesGeometry(mesh.geometry), edge));
        holder.add(mesh);
        return mesh;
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
        } else if (e.type === 'blast') {
          view.blast(e.x, e.y);
        } else if (e.type === 'jellyBoing') {
          view.wobble(e.index);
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
      if (popIn && fortSpec) {
        // Everything grows into place from the ground up, with a small overshoot.
        const grow = (bottom: number) => easeOutBack((age - bottom * 0.06) / POP_IN);
        blockMeshes.forEach((mesh, i) => mesh?.scale.setScalar(grow(specs[i].y - specs[i].h / 2)));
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
      scene.remove(holder);
    },
  };
  return view;
}
