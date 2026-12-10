import { describe, expect, it } from 'vitest';
import {
  columnAt,
  DROP_COUNT,
  DROP_COUNT_LOW,
  DROP_FALL,
  dropPos,
  foamAt,
  GRAVITY,
  penaltyDropY,
  rippleAt,
  SMALL_SPLASH,
  SPLASH_SECONDS,
  splashDrops,
  splashScale,
} from '../src/games/fore/splash-motion';
import { createSplash } from '../src/games/fore/splash';
import { splashView } from '../src/games/fore/views';
import { GFX_SETTINGS, type Gfx } from '../src/games/fore/quality';
import { InstancedMesh, Mesh, type Object3D } from 'three';

describe('splash numbers', () => {
  it('makes the same drops for a seed, in range', () => {
    expect(splashDrops(7, 1)).toEqual(splashDrops(7, 1));
    expect(splashDrops(7, 1)).not.toEqual(splashDrops(8, 1));
    for (const scale of [1, SMALL_SPLASH]) {
      const drops = splashDrops(3, scale);
      expect(drops).toHaveLength(DROP_COUNT);
      for (const d of drops) {
        const out = Math.hypot(d.vx, d.vz);
        expect(out).toBeGreaterThanOrEqual(1.2 * scale - 1e-9);
        expect(out).toBeLessThanOrEqual(2.6 * scale + 1e-9);
        expect(d.vy).toBeGreaterThanOrEqual(3.5 * Math.sqrt(scale) - 1e-9);
        expect(d.vy).toBeLessThanOrEqual(6.3 * Math.sqrt(scale) + 1e-9);
        expect(d.r).toBeGreaterThanOrEqual(0.04 * (0.6 + 0.4 * scale) - 1e-9);
        expect(d.r).toBeLessThanOrEqual(0.1 * (0.6 + 0.4 * scale) + 1e-9);
      }
    }
    for (const d of splashDrops(3, 1)) {
      const apex = (d.vy * d.vy) / (2 * GRAVITY);
      expect(apex).toBeGreaterThanOrEqual(0.5);
      expect(apex).toBeLessThanOrEqual(2);
    }
  });

  it('flies each drop up and back into the water', () => {
    for (const d of splashDrops(5, 1)) {
      const p0 = dropPos(d, 0)!;
      expect([p0.x + 0, p0.y + 0, p0.z + 0]).toEqual([0, 0, 0]);
      expect(dropPos(d, SPLASH_SECONDS)).toBeNull();
      for (let t = 0.01; t < SPLASH_SECONDS; t += 0.05) {
        const p = dropPos(d, t);
        if (p) expect(p.y).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('shoots the column up and lets it fall', () => {
    expect(columnAt(0, 1).height).toBe(0);
    for (const t of [0.12, 0.16, 0.2]) expect(columnAt(t, 1).height).toBeCloseTo(1.5);
    expect(columnAt(0.12, SMALL_SPLASH).height).toBeCloseTo(1.5 * SMALL_SPLASH);
    for (const t of [0.6, 1, 3]) {
      expect(columnAt(t, 1).height).toBe(0);
      expect(columnAt(t, 1).opacity).toBe(0);
    }
  });

  it('spreads three ripples one after another', () => {
    for (const k of [0, 1, 2] as const) {
      const start = k * 0.35;
      expect(rippleAt(k, start - 0.01, 1)).toBeNull();
      expect(rippleAt(k, start + 1.81, 1)).toBeNull();
      let last = -1;
      let lastOpacity = 1;
      for (let t = start; t <= start + 1.8; t += 0.05) {
        const r = rippleAt(k, t, 1)!;
        expect(r.radius).toBeGreaterThan(last);
        expect(r.opacity).toBeLessThanOrEqual(lastOpacity);
        last = r.radius;
        lastOpacity = r.opacity;
      }
      expect(lastOpacity).toBeLessThan(0.05);
      expect(rippleAt(k, SPLASH_SECONDS, 1)).toBeNull();
    }
  });

  it('fades the foam out by the end', () => {
    expect(foamAt(SPLASH_SECONDS, 1).opacity).toBe(0);
    for (let t = 0; t <= SPLASH_SECONDS; t += 0.05) {
      expect(foamAt(t, 1).opacity).toBeLessThanOrEqual(0.75);
    }
  });

  it('is full size for a plunge and small for a roll-in or a duff', () => {
    expect(splashScale({ x: 0, z: 0 }, { x: 0.1, z: 0 }, false)).toBe(1);
    expect(splashScale({ x: 0, z: 0 }, { x: 5, z: 0 }, false)).toBe(SMALL_SPLASH);
    expect(splashScale({ x: 0, z: 0 }, { x: 0, z: 0 }, true)).toBe(SMALL_SPLASH);
  });

  it('drops the ball once and bounces once', () => {
    expect(penaltyDropY(0)).toBe(0.6);
    expect(penaltyDropY(DROP_FALL)).toBe(0);
    expect(penaltyDropY(DROP_FALL + 1)).toBe(0);
    let maxima = 0;
    let prev = penaltyDropY(0);
    let rising = false;
    let afterTouch = 0;
    for (let u = 0.001; u <= DROP_FALL + 0.1; u += 0.001) {
      const y = penaltyDropY(u);
      expect(y).toBeGreaterThanOrEqual(0);
      if (y > prev && !rising && u > 0.3) maxima++;
      rising = y > prev;
      if (u > 0.34) afterTouch = Math.max(afterTouch, y);
      prev = y;
    }
    expect(maxima).toBe(1);
    expect(afterTouch).toBeLessThanOrEqual(0.12 + 1e-9);
    expect(afterTouch).toBeGreaterThan(0.1);
  });
});

describe('splashView', () => {
  it('stands 11 yd behind and 4.5 up, looking at the splash', () => {
    const at = { x: 10, z: 100 };
    const v = splashView(at, 0, 844, 390, { top: 0, bottom: 0 } as never);
    expect(v.pos.x).toBeCloseTo(10);
    expect(v.pos.z).toBeCloseTo(89);
    expect(v.pos.y).toBeCloseTo(4.5);
    expect(v.look).toEqual({ x: 10, y: 0.5, z: 100 });
    const turned = splashView(at, Math.PI / 2, 844, 390, { top: 0, bottom: 0 } as never);
    expect(Math.hypot(turned.pos.x - 10, turned.pos.z - 100)).toBeCloseTo(11);
  });
});

function drawCalls(o: Object3D): number {
  let n = 0;
  o.traverse((c) => {
    if (c.visible && (c instanceof Mesh || c instanceof InstancedMesh)) n++;
  });
  return n;
}

describe('createSplash', () => {
  it('is hidden, then shown, then hidden again, and disposes', () => {
    const s = createSplash('medium');
    s.start({ x: 3, z: 4 }, -0.5, 1);
    expect(s.object.visible).toBe(false);
    s.update(0.3);
    expect(s.object.visible).toBe(true);
    s.update(null);
    expect(s.object.visible).toBe(false);
    s.update(0.3);
    s.update(3);
    expect(s.object.visible).toBe(false);
    expect(() => s.dispose()).not.toThrow();
  });

  it.each(['low', 'medium', 'high'] as Gfx[])('stays within the budget on %s', (gfx) => {
    const s = createSplash(gfx);
    s.start({ x: 0, z: 0 }, -0.5, 1);
    const want = GFX_SETTINGS[gfx];
    let drops = 0;
    s.object.traverse((c) => {
      if (c instanceof InstancedMesh) drops += c.count;
      if (c instanceof Mesh) expect(c.castShadow || c.receiveShadow).toBe(false);
    });
    expect(drops).toBe(want.drops);
    expect(drops).toBe(gfx === 'low' ? DROP_COUNT_LOW : DROP_COUNT);
    let most = 0;
    for (let t = 0; t <= SPLASH_SECONDS; t += 0.05) {
      s.update(t);
      most = Math.max(most, drawCalls(s.object));
    }
    expect(most).toBeLessThanOrEqual(6);
    expect(most).toBeLessThanOrEqual(3 + want.ripples);
    s.update(null);
    expect(s.object.visible).toBe(false);
    s.dispose();
  });
});
