import { InstancedMesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FALLBACK_LOOK, type Look } from '../src/games/fore/ground';
import {
  buildImpostorLayer,
  cellRect,
  crossedCards,
  IMPOSTOR_ATLAS,
  IMPOSTOR_CELL,
  IMPOSTOR_GUTTER,
  type ImpostorAtlas,
} from '../src/games/fore/impostor';
import { GFX_SETTINGS } from '../src/games/fore/quality';
import type { Species } from '../src/games/fore/scenery';
import {
  tintOf,
  treeBounds,
  treeScale,
  variantOf,
  type TreePlacement,
} from '../src/games/fore/trees';

const look = (gfx: 'low' | 'medium'): Look => ({
  ...FALLBACK_LOOK,
  settings: GFX_SETTINGS[gfx],
  shadows: gfx !== 'low',
});

const SPECIES: Species[] = ['oak', 'pine', 'birch'];
const trees = (n: number): TreePlacement[] =>
  Array.from({ length: n }, (_, i) => ({
    x: 70 + i * 3.1,
    y: 0.2,
    z: -90 + i * 1.7,
    species: SPECIES[i % 3],
    r: 4.5,
    height: 12,
    yaw: i,
    blob: i % 2 === 0,
  }));

describe('crossedCards', () => {
  it('is 12 vertices and 6 triangles, a unit tall, within 1 of the axis', () => {
    const g = crossedCards();
    const p = g.getAttribute('position');
    expect(p.count).toBe(12);
    expect(g.index?.count).toBe(18);
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < p.count; i++) {
      lo = Math.min(lo, p.getY(i));
      hi = Math.max(hi, p.getY(i));
      expect(Math.abs(p.getX(i))).toBeLessThanOrEqual(1 + 1e-9);
      expect(Math.abs(p.getZ(i))).toBeLessThanOrEqual(1 + 1e-9);
    }
    expect([lo, hi]).toEqual([0, 1]);
  });

  it('has three faces 60 degrees apart, each as wide as 2', () => {
    const p = crossedCards().getAttribute('position');
    const angles: number[] = [];
    for (let k = 0; k < 3; k++) {
      const a = new Vector3(p.getX(k * 4), 0, p.getZ(k * 4));
      const b = new Vector3(p.getX(k * 4 + 1), 0, p.getZ(k * 4 + 1));
      expect(a.distanceTo(b)).toBeCloseTo(2, 6);
      const d = b.sub(a);
      angles.push(Math.atan2(-d.z, d.x));
    }
    expect(angles[1] - angles[0]).toBeCloseTo(Math.PI / 3, 6);
    expect(angles[2] - angles[1]).toBeCloseTo(Math.PI / 3, 6);
  });

  it('leans every normal out from the trunk and up by 0.6, normalised', () => {
    const g = crossedCards();
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    for (let i = 0; i < p.count; i++) {
      expect(Math.hypot(n.getX(i), n.getY(i), n.getZ(i))).toBeCloseTo(1, 6);
      expect(n.getY(i) / Math.hypot(n.getX(i), n.getZ(i))).toBeCloseTo(0.6, 6);
      expect(n.getX(i) * p.getX(i) + n.getZ(i) * p.getZ(i)).toBeGreaterThan(0);
    }
  });
});

describe('buildImpostorLayer', () => {
  it('builds in Node with no atlas: one instanced mesh, plus the blob decals on low', () => {
    const list = trees(40);
    const layer = buildImpostorLayer(list, null, look('low'));
    const meshes = layer.object.children as InstancedMesh[];
    expect(meshes).toHaveLength(2);
    const cards = meshes[0];
    expect(cards.count).toBe(list.length);
    expect(cards.geometry.getAttribute('cell')).toBeDefined();
    expect(cards.geometry.getAttribute('cell').count).toBe(list.length);
    expect(cards.castShadow).toBe(false);
    expect(cards.frustumCulled).toBe(false);
    expect(meshes[1].count).toBe(list.filter((t) => t.blob !== false).length);
    layer.update(1);
    layer.dispose();
    expect(layer.object.parent).toBeNull();
  });

  it('has no blob decals where there are real shadows', () => {
    const layer = buildImpostorLayer(trees(12), null, look('medium'));
    expect(layer.object.children).toHaveLength(1);
    expect((layer.object.children[0] as InstancedMesh).receiveShadow).toBe(true);
    layer.dispose();
  });

  it('puts each tree on its spot, scaled to its crown, and takes its cell from the atlas', () => {
    const rect = (s: Species, v: number) => {
      const row = SPECIES.indexOf(s);
      return [v / 4, row / 4, (v + 1) / 4, (row + 1) / 4] as const;
    };
    const atlas = {
      texture: null,
      cell: rect,
      dispose() {},
    } as unknown as ImpostorAtlas;
    const list = trees(9);
    const layer = buildImpostorLayer(list, atlas, look('medium'));
    const mesh = layer.object.children[0] as InstancedMesh;
    const cell = mesh.geometry.getAttribute('cell');
    const m = new Vector3();
    list.forEach((t, i) => {
      const sp = t.species as Species;
      const { sx, sy } = treeScale(sp, t.r, t.height);
      const e = mesh.instanceMatrix.array.slice(i * 16, i * 16 + 16);
      m.set(e[12], e[13], e[14]);
      expect([m.x, m.y, m.z]).toEqual([t.x, t.y ?? 0, t.z].map((v) => Math.fround(v)));
      expect(e[5]).toBeCloseTo(treeBounds(sp).height * sy, 4);
      expect(Math.hypot(e[0], e[2])).toBeCloseTo(treeBounds(sp).radius * sx, 4);
      expect([0, 1, 2, 3].map((k) => cell.array[i * 4 + k])).toEqual(
        rect(sp, variantOf(t)).map(Math.fround),
      );
      expect(tintOf(t)).toBeGreaterThanOrEqual(0.92);
      expect(tintOf(t)).toBeLessThanOrEqual(1.08);
    });
    layer.dispose();
  });

  it('keeps the atlas arithmetic: 9 cells of 256 px on a 4 by 4 grid of 1024', () => {
    expect(IMPOSTOR_CELL).toBe(256);
    expect(IMPOSTOR_ATLAS / IMPOSTOR_CELL).toBe(4);
  });

  it('keeps a clear gutter between the trees, so no card picks up its neighbour', () => {
    const px = IMPOSTOR_GUTTER / IMPOSTOR_ATLAS;
    const species: Species[] = ['oak', 'pine', 'birch'];
    for (const [row, sp] of species.entries()) {
      for (const v of [0, 1, 2]) {
        const [u0, v0, u1, v1] = cellRect(sp, v);
        const cell = IMPOSTOR_CELL / IMPOSTOR_ATLAS;
        expect(u0).toBeCloseTo(v * cell + px, 9);
        expect(v0).toBeCloseTo(row * cell + px, 9);
        expect(u1).toBeCloseTo((v + 1) * cell - px, 9);
        expect(v1).toBeCloseTo((row + 1) * cell - px, 9);
      }
    }
    expect(IMPOSTOR_GUTTER).toBeGreaterThanOrEqual(16);
  });
});
