/** Glass blocks: a pale cyan pane with a bright edge and a glint, and the shards of a smash. */
import {
  BoxGeometry,
  BufferGeometry,
  EdgesGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  CircleGeometry,
} from 'three';
import { BLOCK_DEPTH } from './forts';

export const GLASS_COLOR = 0xbff4ff;
export const GLASS_OPACITY = 0.45;
export const GLASS_SHARDS = 12;
export const GLASS_SHARD_SECONDS = 0.5;

/** The glint: a slanted stripe across a block's front face, kept inside the face. */
export function glintGeometry(w: number, h: number): BufferGeometry {
  const lean = Math.min(w, h) * 0.4;
  const x0 = -w / 2 + w * 0.15;
  const width = w * 0.14;
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute(
      [x0, -h / 2, 0, x0 + width, -h / 2, 0, x0 + width + lean, h / 2, 0, x0 + lean, h / 2, 0],
      3,
    ),
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return geometry;
}

export interface GlassLook {
  /** A glass block of this size: the pane, a white edge and the glint. */
  create(w: number, h: number): Mesh;
  /** Twelve thin shards that spin out and fade in `GLASS_SHARD_SECONDS`; `holder` gets them. */
  smash(holder: Group, effects: { step(delta: number): boolean }[], x: number, y: number): void;
  dispose(): void;
}

export function createGlassLook(): GlassLook {
  const pane = new MeshStandardMaterial({
    color: GLASS_COLOR,
    transparent: true,
    opacity: GLASS_OPACITY,
    roughness: 0.05,
    depthWrite: false,
  });
  const edge = new LineBasicMaterial({ color: 0xffffff });
  const glint = new MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  });
  const shardGeometry = new CircleGeometry(0.16, 3);
  return {
    create(w, h) {
      const mesh = new Mesh(new BoxGeometry(w, h, BLOCK_DEPTH), pane);
      mesh.add(new LineSegments(new EdgesGeometry(mesh.geometry), edge));
      const stripe = new Mesh(glintGeometry(w, h), glint);
      stripe.position.z = BLOCK_DEPTH / 2 + 0.01;
      mesh.add(stripe);
      return mesh;
    },
    smash(holder, effects, x, y) {
      for (let i = 0; i < GLASS_SHARDS; i++) {
        const material = new MeshBasicMaterial({
          color: i % 2 ? 0xffffff : GLASS_COLOR,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
        });
        const shard = new Mesh(shardGeometry, material);
        shard.position.set(x, y, 0.55);
        shard.scale.set(0.5 + (i % 4) * 0.25, 1.4 - (i % 3) * 0.3, 1);
        shard.rotation.z = i * 1.7;
        holder.add(shard);
        const a = (i / GLASS_SHARDS) * Math.PI * 2;
        let vy = Math.sin(a) * 3.2 + 2;
        const vx = Math.cos(a) * 3.2;
        const spin = (i % 2 ? 1 : -1) * (7 + (i % 5));
        let t = 0;
        effects.push({
          step(delta) {
            t += delta;
            vy -= 9 * delta;
            shard.position.x += vx * delta;
            shard.position.y += vy * delta;
            shard.rotation.z += spin * delta;
            material.opacity = 0.9 * Math.max(0, 1 - t / GLASS_SHARD_SECONDS);
            if (t >= GLASS_SHARD_SECONDS) {
              holder.remove(shard);
              material.dispose();
              return true;
            }
            return false;
          },
        });
      }
    },
    dispose() {
      pane.dispose();
      edge.dispose();
      glint.dispose();
      shardGeometry.dispose();
    },
  };
}
