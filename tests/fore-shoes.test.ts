import { describe, expect, it } from 'vitest';
import { Box3, MeshBasicMaterial, Vector3, type Mesh } from 'three';
import { buildShoe, SHOE_ROOM, shoeShape } from '../src/games/fore/skin';

/** A bare foot about the size of the Quaternius one: metres, y up, z towards the toes. */
const FOOT = new Box3(new Vector3(0.076, -0.01, -0.142), new Vector3(0.187, 0.104, 0.128));

describe('shoes', () => {
  it('makes a boxy unit shape that fills more of its box than a sphere', () => {
    const g = shoeShape(0.6, true);
    g.computeBoundingBox();
    const b = g.boundingBox!;
    expect(b.min.y).toBeCloseTo(0, 5);
    expect(b.max.y).toBeCloseTo(1, 5);
    expect(b.max.x).toBeCloseTo(1, 5);
    // A point on the diagonal is pushed out past the sphere's 0.707.
    const pos = g.getAttribute('position');
    let far = 0;
    for (let i = 0; i < pos.count; i++) far = Math.max(far, Math.hypot(pos.getX(i), pos.getZ(i)));
    expect(far).toBeGreaterThan(1.1);
  });

  it('wraps the bare foot with room to spare and puts the sole under it', () => {
    const shapes = { upper: shoeShape(0.6, true), sole: shoeShape(0.45, false) };
    const m = new MeshBasicMaterial();
    const shoe = buildShoe(FOOT, m, m, shapes);
    shoe.updateMatrixWorld(true);
    const [upper, sole] = shoe.children as Mesh[];
    const up = new Box3().setFromObject(upper);
    const under = new Box3().setFromObject(sole);
    expect(up.min.x).toBeCloseTo(FOOT.min.x - SHOE_ROOM, 3);
    expect(up.max.x).toBeCloseTo(FOOT.max.x + SHOE_ROOM, 3);
    expect(up.min.z).toBeCloseTo(FOOT.min.z - SHOE_ROOM, 3);
    expect(up.max.z).toBeCloseTo(FOOT.max.z + SHOE_ROOM, 3);
    // The upper rises most of the way up the foot, the sole is wider and reaches below it.
    expect(up.max.y).toBeGreaterThan(FOOT.min.y + 0.8 * (FOOT.max.y - FOOT.min.y));
    expect(under.min.y).toBeLessThan(FOOT.min.y);
    expect(under.max.x).toBeGreaterThan(up.max.x);
    expect(under.max.y).toBeGreaterThan(up.min.y);
  });
});
