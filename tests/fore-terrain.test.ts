import { MeshStandardMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { CUT_OUT, cutOut, hazardKeeps } from '../src/games/fore/ground';
import {
  CROWN_SLOPE,
  centreX,
  inFairway,
  inTeeBox,
  pathOf,
  GREEN_DOME,
  GREEN_RISE,
  grown,
  HOLES,
  lineFrame,
  linePoint,
  shapePoint,
  shapeQ,
  surfaceAt,
  type Hole,
  type Shape,
} from '../src/games/fore/course';
import {
  BUNKER_DEPTH,
  FLAT_HALF,
  groundY,
  LAYER_LIFT,
  layerLift,
  MOUND_MAX,
  outsideBy,
  POND_DEPTH,
  SHORE,
  standY,
  surfaceY,
  TEE_SLOPE,
} from '../src/games/fore/terrain';
import { seededRandom } from '../src/shared/random';
import { runs } from './helpers/full';

const near = (e: Shape, x: number, z: number, margin: number) => outsideBy(e, x, z) < margin;

/** Within 2 yd of the tee box (its slope included). */
const nearTee = (h: Hole, x: number, z: number) => {
  const f = lineFrame(h, x, z);
  return (
    f.s > -h.tee.back - 2 && f.s < h.tee.d - h.tee.back + 2 && Math.abs(f.off) < h.tee.w / 2 + 2
  );
};

/** The point `yd` yards outside the shape's edge along the ray from its middle. */
const outBy = (sh: Shape, yd: number): Shape => {
  const e = shapePoint(sh, 0);
  const d = Math.hypot(e.x - sh.x, e.z - sh.z);
  return {
    ...sh,
    x: sh.x + ((e.x - sh.x) * (d + yd)) / d,
    z: sh.z + ((e.z - sh.z) * (d + yd)) / d,
  };
};

describe('groundY', () => {
  it('is flat wherever the ball can lie outside the hazards', () => {
    const rand = seededRandom(41);
    HOLES.forEach((h) => {
      for (let i = 0; i < runs(2000, 200); i++) {
        const { x, z } = linePoint(
          h,
          -60 + rand() * (h.length + 120),
          (rand() * 2 - 1) * FLAT_HALF,
        );
        if (h.hazards.some((hz) => near(hz.at, x, z, SHORE + 0.01))) continue;
        if (nearTee(h, x, z) || near(h.green, x, z, CROWN_SLOPE + 0.01)) continue;
        expect(groundY(h, x, z), `${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(0);
        expect(surfaceAt(h, x, z)).not.toBe('water');
      }
    });
  });

  it('dips in bunkers and ponds and rises in 0..MOUND_MAX elsewhere', () => {
    const rand = seededRandom(42);
    HOLES.forEach((h) => {
      for (let i = 0; i < runs(2000, 200); i++) {
        const z = -150 + rand() * (h.length + 300);
        const x = centreX(h, z) + (rand() * 2 - 1) * 200;
        const y = groundY(h, x, z);
        const sand = h.hazards.find((hz) => hz.kind === 'sand' && shapeQ(hz.at, x, z) < 1);
        const pond = h.hazards.find((hz) => hz.kind === 'water' && near(hz.at, x, z, SHORE));
        const onIsland = h.hazards.some((hz) => hz.island && shapeQ(hz.island, x, z) <= 1);
        if (onIsland) {
          // Dry ground at grade (the green's crown on top), sloping into the water at its edge.
          expect(y).toBeGreaterThanOrEqual(-POND_DEPTH);
          expect(y).toBeLessThanOrEqual(MOUND_MAX);
        } else if (sand) {
          expect(y).toBeLessThanOrEqual(0);
          expect(y).toBeGreaterThanOrEqual(-BUNKER_DEPTH);
        } else if (pond) {
          expect(y).toBeLessThanOrEqual(0);
          expect(y).toBeGreaterThanOrEqual(-POND_DEPTH);
        } else {
          expect(y).toBeGreaterThanOrEqual(0);
          expect(y).toBeLessThanOrEqual(MOUND_MAX);
        }
      }
    });
  });

  it('is deepest in the middle of a bunker and rises to the rim', () => {
    for (const h of HOLES) {
      for (const hz of h.hazards) {
        if (hz.kind !== 'sand') continue;
        expect(groundY(h, hz.at.x, hz.at.z)).toBeCloseTo(-BUNKER_DEPTH, 6);
        const rim = shapePoint(hz.at, 0);
        expect(groundY(h, rim.x, rim.z)).toBeCloseTo(0, 6);
      }
    }
  });

  it('holds the pond below its banks and rises to grade over the shore', () => {
    for (const h of HOLES) {
      for (const hz of h.hazards) {
        if (hz.kind !== 'water') continue;
        // An island pond's middle is dry: its water is the ring round the island.
        const { x, z } = hz.island ? { x: hz.at.x + hz.at.rx * 0.9, z: hz.at.z } : hz.at;
        expect(groundY(h, x, z)).toBeCloseTo(-POND_DEPTH, 6);
        const edge = shapePoint(hz.at, 0);
        expect(groundY(h, edge.x, edge.z)).toBeCloseTo(-POND_DEPTH, 6);
        const bank = outBy(hz.at, SHORE);
        expect(groundY(h, bank.x, bank.z)).toBeCloseTo(0, 6);
      }
    }
  });

  it('is continuous: a yard step changes the height by at most a pond depth (the end of a long lake has a steep bank)', () => {
    const rand = seededRandom(43);
    HOLES.forEach((h) => {
      for (let i = 0; i < runs(2000, 200); i++) {
        const z = -150 + rand() * (h.length + 300);
        const x = centreX(h, z) + (rand() * 2 - 1) * 250;
        const a = rand() * Math.PI * 2;
        const dy = groundY(h, x + Math.cos(a), z + Math.sin(a)) - groundY(h, x, z);
        expect(Math.abs(dy)).toBeLessThanOrEqual(POND_DEPTH + 1e-9);
      }
    });
  });

  it('is deterministic and different on each hole', () => {
    const p = [centreX(HOLES[2], 100) + 90, 100] as const;
    expect(groundY(HOLES[2], p[0], p[1])).toBe(groundY(HOLES[2], p[0], p[1]));
    expect(groundY(HOLES[2], p[0], p[1])).not.toBe(groundY(HOLES[3], p[0], p[1]));
  });
});

describe('the tee box', () => {
  const raised = {
    ...HOLES[0],
    line: [...HOLES[0].line],
    tee: { w: 8, d: 12, back: 8, height: 0.3 },
  };

  it('is flat on top, falls over 1.5 yd and is level 2 yd outside', () => {
    expect(groundY(raised, 0, 0)).toBeCloseTo(0.3, 9);
    expect(groundY(raised, 3.9, 3.9)).toBeCloseTo(0.3, 9);
    expect(groundY(raised, 4 + TEE_SLOPE / 2, 0)).toBeCloseTo(0.15, 6);
    expect(groundY(raised, 6, 0)).toBe(0);
    expect(groundY(raised, 0, -8 - 2)).toBe(0);
    expect(groundY(raised, 0, 4 + 2)).toBe(0);
  });

  it('is level on a hole with no raise', () => {
    expect(groundY({ ...raised, tee: { ...raised.tee, height: 0 } }, 0, 0)).toBe(0);
  });

  it('is 0.3 high on every hole and level 2 yd outside', () => {
    for (const h of HOLES) {
      expect(groundY(h, 0, 0)).toBeCloseTo(0.3, 9);
      expect(groundY(h, 0, -8 - 2)).toBe(0);
      expect(groundY(h, 6, 0)).toBe(0);
    }
  });
});

describe('the green crown', () => {
  it('stands GREEN_RISE + GREEN_DOME at the middle and is level CROWN_SLOPE yd outside', () => {
    for (const h of HOLES) {
      expect(groundY(h, h.green.x, h.green.z)).toBeCloseTo(GREEN_RISE + GREEN_DOME, 9);
      const out = outBy(h.green, CROWN_SLOPE + 0.1);
      if (h.hazards.some((hz) => near(hz.at, out.x, out.z, SHORE + 0.5))) continue;
      expect(groundY(h, out.x, out.z)).toBe(0);
      const edge = shapePoint(h.green, 0);
      expect(groundY(h, edge.x, edge.z)).toBeCloseTo(GREEN_RISE, 9);
    }
  });
});

describe('the drawn surface', () => {
  it('is the ground plus the grass layer drawn there, never below the ground', () => {
    const random = seededRandom(91);
    for (let i = 0; i < runs(3000, 600); i++) {
      const h = HOLES[i % HOLES.length];
      const at = linePoint(h, random() * (h.length + 10) - 5, (random() - 0.5) * 120);
      const lift = layerLift(h, at.x, at.z);
      expect(lift).toBeGreaterThanOrEqual(0);
      expect(lift).toBeLessThanOrEqual(LAYER_LIFT.tee);
      expect(surfaceY(h, at.x, at.z)).toBeCloseTo(groundY(h, at.x, at.z) + lift, 12);
      const surface = surfaceAt(h, at.x, at.z);
      if (surface === 'sand' || surface === 'water') expect(lift).toBe(0);
      if (surface === 'green') expect(lift).toBe(LAYER_LIFT.green);
      if (surface === 'fairway' && inFairway(h, at.x, at.z) && !inTeeBox(h, at.x, at.z)) {
        expect(lift).toBeGreaterThanOrEqual(LAYER_LIFT.fairway);
      }
    }
  });

  it('is on top of the tee box, where the golfer starts every hole', () => {
    for (const h of HOLES) {
      const tee = pathOf(h)[0];
      expect(inTeeBox(h, tee.x, tee.z)).toBe(true);
      expect(surfaceY(h, tee.x, tee.z)).toBeCloseTo(h.tee.height + LAYER_LIFT.tee, 9);
    }
  });

  it('stands a person no lower than the drawn ground under either foot', () => {
    const random = seededRandom(17);
    for (let i = 0; i < runs(800, 200); i++) {
      const h = HOLES[i % HOLES.length];
      const at = linePoint(h, random() * h.length, (random() - 0.5) * 80);
      const y = standY(h, at.x, at.z);
      expect(y).toBeGreaterThanOrEqual(surfaceY(h, at.x, at.z));
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const foot = surfaceY(h, at.x + 0.35 * Math.cos(a), at.z + 0.35 * Math.sin(a));
        expect(y).toBeGreaterThanOrEqual(foot - 1e-12);
      }
    }
  });
});

describe('cutOut keeps', () => {
  const cut: Shape = { x: 0, z: 0, rx: 20, rz: 20, angle: 0, wobble: [0, 0, 0, 0, 0, 0] };
  const keep: Shape = { ...cut, rx: 8, rz: 8 };
  const compile = (m: MeshStandardMaterial) => {
    const shader = {
      uniforms: {} as Record<string, { value: unknown }>,
      vertexShader: 'void main() {\n#include <project_vertex>\n}',
      fragmentShader: 'void main() {\n}',
    };
    m.onBeforeCompile(shader as never, null as never);
    return shader;
  };

  it('a material with a keep inside a cut gets the keep uniforms and its own cache key', () => {
    const plain = cutOut(new MeshStandardMaterial(), [cut]);
    const kept = cutOut(new MeshStandardMaterial(), [cut], [keep]);
    expect(kept.customProgramCacheKey()).not.toBe(plain.customProgramCacheKey());
    expect(kept.customProgramCacheKey()).toMatch(/-cut1-keep1$/);
    const withKeep = compile(kept);
    expect(withKeep.uniforms.uKeepA).toBeDefined();
    expect(withKeep.uniforms.uKeepM).toBeDefined();
    expect(withKeep.uniforms.uKeepB).toBeDefined();
    expect(withKeep.fragmentShader).toContain('uKeepA');
    const without = compile(plain);
    expect(without.uniforms.uKeepA).toBeUndefined();
    expect(without.fragmentShader).not.toContain('uKeepA');
  });

  it('hazardKeeps is each island shrunk by the cut-out, and nothing elsewhere', () => {
    expect(hazardKeeps(HOLES[3])).toEqual([]);
    const island = HOLES[11].hazards.find((hz) => hz.island)!.island!;
    expect(hazardKeeps(HOLES[11])).toEqual([grown(island, -CUT_OUT.water)]);
  });
});
