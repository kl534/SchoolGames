/** The fort's meshes: wood, stone and ice blocks, the goblins on top, the rock and ice shards. */
import {
  BoxGeometry,
  CanvasTexture,
  EdgesGeometry,
  IcosahedronGeometry,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  Group,
  RepeatWrapping,
  SRGBColorSpace,
  type Scene,
} from 'three';
import { BLOCK_DEPTH, type BlockKind, type BlockSpec, type Fort } from './forts';
import { createGoblin, type Goblin } from './goblins';
import { goblinY } from './forts';
import { ROCK_R, type Physics, type PhysicsEvent } from './physics';

const SHARDS = 8;

/** 0 until t = 0, a little over 1 near the end, and exactly 1 from t = 1. */
function easeOutBack(t: number): number {
  if (t <= 0) return 0.001;
  if (t >= 1) return 1;
  const c = 1.70158;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
}
export const SHARD_SECONDS = 0.6;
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

export interface FortView {
  /** Replaces the fort on show; with `popIn` the blocks grow into place from the ground up. */
  build(fort: Fort, popIn: boolean): void;
  /** Moves every mesh to its body, and plays pops and shards for the physics events. */
  sync(physics: Physics): PhysicsEvent[];
  /** The goblins, in the fort's order. */
  goblins(): Goblin[];
  /** Standing goblins jeer for `seconds`. */
  jeer(seconds: number, out: readonly boolean[]): void;
  /** A burst of ice shards at a point. */
  shards(x: number, y: number): void;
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
  };
  const edge = new LineBasicMaterial({ color: 0xffffff });
  const shardMaterial = new MeshStandardMaterial({
    color: 0xdff4ff,
    transparent: true,
    opacity: 1,
  });
  const shardGeometry = new BoxGeometry(0.2, 0.2, 0.2);

  const holder = new Group();
  scene.add(holder);

  let blockMeshes: (Mesh | null)[] = [];
  let specs: BlockSpec[] = [];
  let goblinList: Goblin[] = [];
  let fortSpec: Fort | null = null;
  let age = 0;
  let popIn = false;
  const pieces: { mesh: Mesh; vx: number; vy: number; age: number }[] = [];

  const clear = () => {
    for (const child of [...holder.children]) holder.remove(child);
    blockMeshes = [];
    goblinList = [];
  };

  const view: FortView = {
    build(fort, pop) {
      clear();
      fortSpec = fort;
      specs = fort.blocks;
      age = 0;
      popIn = pop;
      blockMeshes = fort.blocks.map((spec) => {
        const mesh = new Mesh(new BoxGeometry(spec.w, spec.h, BLOCK_DEPTH), materials[spec.kind]);
        if (spec.kind === 'ice') mesh.add(new LineSegments(new EdgesGeometry(mesh.geometry), edge));
        holder.add(mesh);
        return mesh;
      });
      goblinList = fort.goblins.map((g) => {
        const goblin = createGoblin();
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
        if (!out[i]) g.setPose(physics.goblin(i));
      });
      const events = physics.takeEvents();
      for (const e of events) {
        if (e.type === 'goblinOut') {
          goblinList[e.index]?.setPose({ x: e.x, y: e.y, angle: 0 });
          goblinList[e.index]?.pop();
        } else if (e.type === 'iceBreak') {
          view.shards(e.x, e.y);
        }
      }
      return events;
    },

    goblins: () => goblinList,

    jeer(seconds, out) {
      goblinList.forEach((g, i) => !out[i] && g.jeer(seconds));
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

    update(delta, elapsed) {
      age += delta;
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
