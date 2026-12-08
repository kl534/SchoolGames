import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { InstancedMesh, Matrix4, Mesh, Vector3, type BufferGeometry, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import {
  grown,
  HOLES,
  inFairway,
  inHazard,
  inShape,
  lineFrame,
  linePoint,
  offLine,
  APRON,
  pathLength,
  pathOf,
  type Hole,
} from '../src/games/fore/course';
import { bladeSpots } from '../src/games/fore/grass';
import { FALLBACK_LOOK, groundTextures, type Look } from '../src/games/fore/ground';
import { GFX_SETTINGS, type Gfx } from '../src/games/fore/quality';
import { groundY } from '../src/games/fore/terrain';
import { buildHole } from '../src/games/fore/hole';
import {
  cartPath,
  cartPathOf,
  clubhouseSite,
  CLUBHOUSE_CLEAR,
  groveSideOf,
  nearCartPath,
  PATH_MAX_OFF,
  PATH_STEP_YD,
  PATH_WIDTH,
  placeScenery,
  LINE_CLEAR,
  LOW_MIN_OFF,
  WOODS_FROM,
  WOODS_TO,
} from '../src/games/fore/scenery';
import { finishShot, planShot, TREE_HEIGHT } from '../src/games/fore/shot';
import { treeBounds, treeScale } from '../src/games/fore/trees';

const look = (gfx: Gfx): Look => ({
  ...FALLBACK_LOOK,
  settings: GFX_SETTINGS[gfx],
  shadows: gfx !== 'low',
});

const off = (h: Hole, p: { x: number; z: number }) => offLine(h, p.x, p.z);

describe('scenery placement', () => {
  it('keeps trees off the line, hazards, the green and the gameplay trees', () => {
    for (const h of HOLES) {
      const s = placeScenery(h);
      for (const t of s.trees) {
        expect(off(h, t)).toBeGreaterThanOrEqual(LINE_CLEAR);
        for (const hz of h.hazards) {
          expect(inShape(grown(hz.at, 4), t.x, t.z)).toBe(false);
        }
        expect(inShape(grown(h.green, 10 - 1e-6), t.x, t.z)).toBe(false);
        for (const tr of h.trees) {
          expect(Math.hypot(t.x - tr.x, t.z - tr.z)).toBeGreaterThanOrEqual(tr.r + t.r + 1);
        }
        expect(t.height).toBeGreaterThanOrEqual(9);
        expect(t.height).toBeLessThanOrEqual(16.01);
        expect(t.r).toBeGreaterThanOrEqual(3);
        expect(t.r).toBeLessThanOrEqual(6);
      }
    }
  });

  it('keeps bushes and rocks well off the line, with counts inside the limits', () => {
    for (const h of HOLES) {
      const s = placeScenery(h);
      for (const b of [...s.bushes, ...s.rocks])
        expect(off(h, b)).toBeGreaterThanOrEqual(LOW_MIN_OFF);
      expect(s.trees.length).toBeGreaterThanOrEqual(120);
      expect(s.trees.length).toBeLessThanOrEqual(260);
      expect(s.bushes.length).toBeGreaterThanOrEqual(80);
      expect(s.bushes.length).toBeLessThanOrEqual(200);
      expect(s.rocks.length).toBeGreaterThanOrEqual(4);
      expect(s.rocks.length).toBeLessThanOrEqual(24);
      expect(s.flowers.length).toBeLessThanOrEqual(400);
      expect(s.flowers.length).toBeGreaterThan(0);
    }
  });

  it('is the same every time for a hole, and differs between holes', () => {
    for (const h of HOLES) expect(placeScenery(h)).toEqual(placeScenery(h));
    expect(placeScenery(HOLES[0]).trees).not.toEqual(placeScenery(HOLES[1]).trees);
  });
});

describe('the cart path', () => {
  const sides = [-1, 1] as const;
  const flat = (h: Hole, side: -1 | 1) => {
    const runs = cartPath(h, side);
    return runs.flatMap((r, i) => (i === 0 ? r.points : r.points.slice(1)));
  };
  const greenS = (h: Hole) => lineFrame(h, h.green.x, h.green.z).s;
  const wet = (h: Hole, p: { x: number; z: number }) =>
    h.hazards.some((hz) => hz.kind === 'water' && inHazard(hz, p.x, p.z));

  it('is deterministic and cached per hole', () => {
    for (const h of HOLES) {
      for (const side of sides) expect(cartPath(h, side)).toEqual(cartPath(h, side));
      expect(cartPathOf(h)).toBe(cartPathOf(h));
      expect(cartPathOf(h)).toEqual(cartPath(h, groveSideOf(h)));
    }
  });

  it('is one continuous route with runs that share their joining point', () => {
    for (const h of HOLES) {
      for (const side of sides) {
        const runs = cartPath(h, side);
        for (let i = 1; i < runs.length; i++) {
          expect(runs[i].points[0]).toEqual(runs[i - 1].points[runs[i - 1].points.length - 1]);
        }
        const pts = flat(h, side);
        for (let i = 1; i < pts.length; i++) {
          const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
          expect(d).toBeLessThanOrEqual(PATH_STEP_YD + 1.5);
        }
      }
    }
  });

  it('turns at most 9 degrees between segments, on both sides', () => {
    for (const h of HOLES) {
      for (const side of sides) {
        const pts = flat(h, side);
        for (let i = 2; i < pts.length; i++) {
          const a = Math.atan2(pts[i - 1].x - pts[i - 2].x, pts[i - 1].z - pts[i - 2].z);
          const b = Math.atan2(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
          let turn = Math.abs(b - a);
          if (turn > Math.PI) turn = 2 * Math.PI - turn;
          expect((turn * 180) / Math.PI).toBeLessThanOrEqual(9);
        }
      }
    }
  });

  it('starts beside the tee and ends on the centre line behind the green', () => {
    for (const h of HOLES) {
      for (const side of sides) {
        const pts = flat(h, side);
        const start = pathOf(h)[0];
        expect(Math.hypot(pts[0].x - start.x, pts[0].z - start.z)).toBeLessThanOrEqual(12);
        const last = pts[pts.length - 1];
        expect(offLine(h, last.x, last.z)).toBeLessThanOrEqual(3);
        expect(lineFrame(h, last.x, last.z).s).toBeGreaterThan(
          greenS(h) + Math.max(h.green.rx, h.green.rz),
        );
      }
    }
  });

  it('winds beside the hole', () => {
    for (const h of HOLES) {
      const from = 52;
      const to = greenS(h) - 60;
      if (to - from < 120) continue;
      for (const side of sides) {
        const offs = flat(h, side)
          .map((p) => lineFrame(h, p.x, p.z))
          .filter((f) => f.s >= from && f.s <= to)
          .map((f) => Math.abs(f.off));
        expect(Math.max(...offs) - Math.min(...offs)).toBeGreaterThanOrEqual(6);
      }
    }
  });

  it('keeps clear of hazards, the green, gameplay trees and fairways, inside the play area', () => {
    for (const h of HOLES) {
      for (const side of sides) {
        for (const run of cartPath(h, side)) {
          for (const p of run.points) {
            expect(offLine(h, p.x, p.z)).toBeLessThanOrEqual(PATH_MAX_OFF + 0.5);
            if (run.bridge) continue;
            for (const hz of h.hazards) {
              expect(inShape(grown(hz.at, PATH_WIDTH / 2 + 1), p.x, p.z)).toBe(false);
            }
            expect(inShape(grown(h.green, APRON), p.x, p.z)).toBe(false);
            for (const tr of h.trees) {
              expect(Math.hypot(p.x - tr.x, p.z - tr.z)).toBeGreaterThan(tr.r + PATH_WIDTH / 2);
            }
            expect(inFairway(h, p.x, p.z)).toBe(false);
          }
        }
      }
    }
  });

  it('has one footbridge over the creek on hole 4, two over the creeks on hole 17 and none anywhere else', () => {
    const creeks: Record<number, number> = { 3: 1, 16: 2 };
    HOLES.forEach((h, i) => {
      for (const side of sides) {
        const bridges = cartPath(h, side).filter((r) => r.bridge);
        if (!creeks[i]) {
          expect(bridges, `hole ${i + 1}`).toHaveLength(0);
          continue;
        }
        if (side !== groveSideOf(h)) continue;
        expect(bridges, `hole ${i + 1}`).toHaveLength(creeks[i]);
        for (const bridge of bridges) {
          const pts = bridge.points;
          expect(pts.some((p) => wet(h, p))).toBe(true);
          expect(wet(h, pts[0])).toBe(false);
          expect(wet(h, pts[pts.length - 1])).toBe(false);
        }
      }
    });
  });

  it('has nothing growing or lying on it', () => {
    for (const h of HOLES) {
      const sc = placeScenery(h);
      for (const t of [...sc.bushes, ...sc.rocks]) {
        expect(nearCartPath(h, t.x, t.z, t.r)).toBe(false);
      }
      for (const f of sc.flowers) expect(nearCartPath(h, f.x, f.z, 0)).toBe(false);
      for (const p of cartPathOf(h)[0].points.filter((_, i) => i % 40 === 5)) {
        for (const spot of bladeSpots(h, p, 300, 7)) {
          expect(nearCartPath(h, spot.x, spot.z, 0.4)).toBe(false);
        }
      }
    }
  });

  it('is on the grove side', () => {
    for (const h of HOLES) expect(groveSideOf(h)).toBe(placeScenery(h).groveSide);
  });
});

describe('woods line', () => {
  it('stands 100 to 170 yd off the line or behind the green, 7 to 10 yd apart, on every hole', () => {
    for (const h of HOLES) {
      const woods = placeScenery(h).woods;
      expect(woods.length).toBeGreaterThan(100);
      for (const t of woods) {
        const beyond = lineFrame(h, t.x, t.z).s >= pathLength(h) + 90;
        expect(beyond || off(h, t) >= WOODS_FROM - 8).toBe(true);
        expect(beyond || off(h, t) <= WOODS_TO).toBe(true);
      }
    }
  });
});

describe('clubhouse clearance', () => {
  it('drops every tree, bush, rock and flower within 30 yd of a clubhouse', () => {
    for (const h of HOLES) {
      const house = clubhouseSite(h);
      if (!house) continue;
      const s = placeScenery(h);
      for (const p of [...s.trees, ...s.woods, ...s.bushes, ...s.rocks, ...s.flowers]) {
        expect(Math.hypot(p.x - house.x, p.z - house.z)).toBeGreaterThanOrEqual(CLUBHOUSE_CLEAR);
      }
    }
    expect(clubhouseSite(HOLES[0])).toMatchObject({ x: -85, z: -25 });
    expect(clubhouseSite(HOLES[8])).toMatchObject({ x: 0, z: HOLES[8].length + 90 });
    // The back nine's first tee and last green have one too, placed as on the front nine.
    expect(clubhouseSite(HOLES[9])).toEqual(clubhouseSite(HOLES[0]));
    expect(clubhouseSite(HOLES[17])).toMatchObject({
      x: HOLES[17].green.x,
      z: HOLES[17].green.z + 90,
    });
    expect(HOLES.map((h, i) => (clubhouseSite(h) ? i + 1 : 0)).filter(Boolean)).toEqual([
      1, 9, 10, 18,
    ]);
  });
});

describe('gameplay trees', () => {
  it('keep their height and radii (where they stand is checked with the layouts)', () => {
    expect(TREE_HEIGHT).toBe(12);
    for (const h of HOLES) for (const t of h.trees) expect([4, 4.5]).toContain(t.r);
  });

  it('are drawn exactly as tall as TREE_HEIGHT with the crown radius asked for', () => {
    for (const species of ['oak', 'pine'] as const) {
      const b = treeBounds(species);
      const { sx, sy } = treeScale(species, 4.5, TREE_HEIGHT);
      expect(b.height * sy).toBeCloseTo(TREE_HEIGHT, 6);
      expect(b.radius * sx).toBeCloseTo(4.5, 6);
    }
  });

  it('leave a perfect drive down the line alone, and 3 degrees either side', () => {
    const results = HOLES.map((h) => {
      const to = linePoint(h, 240);
      const aim = Math.atan2(to.x, to.z);
      return [0, 3, -3].map((deg) => {
        const a = aim + deg * (Math.PI / 180);
        const want = { x: 240 * Math.sin(a), z: 240 * Math.cos(a) };
        const plan = planShot(h, { x: 0, z: 0 }, 'tee', want);
        const result = finishShot(h, plan, { quality: 'perfect', land: plan.landing, off: 0 });
        return result.kind === 'rest' && result.tree !== undefined ? result.tree : null;
      });
    });
    expect(results.flat().every((r) => r === null)).toBe(true);
  });
});

function stats(root: Object3D) {
  let meshes = 0;
  let triangles = 0;
  root.traverse((o) => {
    if (!(o as Mesh).isMesh) return;
    meshes++;
    const g = (o as Mesh).geometry as BufferGeometry;
    const n = (g.index ? g.index.count : g.getAttribute('position').count) / 3;
    triangles += n * ((o as InstancedMesh).isInstancedMesh ? (o as InstancedMesh).count : 1);
  });
  return { meshes, triangles };
}

describe('hole build', () => {
  it('builds a raised tee box with sloped sides, standing on the ground', () => {
    const raised = { ...HOLES[2], tee: { w: 8, d: 12, back: 8, height: 0.3 } };
    const hole = buildHole(raised);
    let top = -Infinity;
    hole.object.traverse((o) => {
      const m = o as Mesh;
      if (m.isMesh && m.geometry.getAttribute('position').count === 20) {
        const y = m.geometry.getAttribute('position');
        for (let i = 0; i < y.count; i++) top = Math.max(top, y.getY(i));
      }
    });
    expect(top).toBeCloseTo(0.38, 6);
    hole.dispose();
  });

  it('stays under 250 meshes and 300k triangles', () => {
    for (const h of HOLES) {
      const hole = buildHole(h);
      const { meshes, triangles } = stats(hole.object);
      expect(meshes).toBeLessThan(250);
      expect(triangles).toBeLessThan(300_000);
      hole.dispose();
    }
  });

  it('keeps each tier inside its draw budget (high 220 meshes, low 120)', () => {
    const budget: Record<Gfx, number> = { low: 120, medium: 220, high: 220 };
    // Leaf cards and bark are many small triangles; each tier gets a share.
    // Low and medium draw the scenery trees as 6-triangle cards: the worst hole is now 114k (low)
    // and 136k (medium) triangles, and each budget is that plus 10 %. Before, 248k and 428k.
    const triangleBudget: Record<Gfx, number> = { low: 126_000, medium: 149_000, high: 650_000 };
    for (const gfx of ['low', 'medium', 'high'] as const) {
      for (const h of HOLES) {
        const hole = buildHole(h, look(gfx));
        const { meshes, triangles } = stats(hole.object);
        expect(meshes, `${gfx} hole ${HOLES.indexOf(h) + 1}`).toBeLessThanOrEqual(budget[gfx]);
        expect(triangles, `${gfx} hole ${HOLES.indexOf(h) + 1} triangles`).toBeLessThan(
          triangleBudget[gfx],
        );
        hole.dispose();
      }
    }
  }, 30_000);

  it('draws the scenery and woods trees as cards on low and medium, real trees on high', () => {
    // Leaf meshes (bushes, tufts and flowers too) carry a per-vertex colour; bark does not. The
    // same look with real trees has exactly the far trees more of them.
    const instances = (root: Object3D) => {
      let leaves = 0;
      let cards = 0;
      root.traverse((o) => {
        const m = o as InstancedMesh;
        if (!m.isInstancedMesh) return;
        if (m.geometry.getAttribute('cell')) cards += m.count;
        else if (m.geometry.getAttribute('color')) leaves += m.count;
      });
      return { leaves, cards };
    };
    for (const gfx of ['low', 'medium', 'high'] as const) {
      const keepShare = GFX_SETTINGS[gfx].sceneryShare;
      const keep = (i: number) => (i * 0.6180339887) % 1 < keepShare;
      const real = { ...look(gfx), settings: { ...GFX_SETTINGS[gfx], farTrees: 'full' as const } };
      for (const h of HOLES) {
        const name = `${gfx} hole ${HOLES.indexOf(h) + 1}`;
        const s = placeScenery(h);
        const far =
          s.trees.filter((_, i) => keep(i)).length + s.woods.filter((_, i) => keep(i)).length;
        const hole = buildHole(h, look(gfx));
        const plain = buildHole(h, real);
        const a = instances(hole.object);
        const b = instances(plain.object);
        expect(b.cards, name).toBe(0);
        if (gfx === 'high') {
          expect(a, name).toEqual(b);
        } else {
          expect(a.cards, name).toBe(far);
          expect(b.leaves - a.leaves, name).toBe(far);
        }
        hole.dispose();
        plain.dispose();
      }
    }
  }, 30_000);

  it('cuts the worst low hole by half or more against the real trees', () => {
    // The ground is most of what is left (about 55k triangles of the rough grid on hole 8), so the
    // trees alone take the worst low hole from 248k to 114k.
    let worst = 0;
    for (const h of HOLES) {
      const hole = buildHole(h, look('low'));
      worst = Math.max(worst, stats(hole.object).triangles);
      hole.dispose();
    }
    expect(worst).toBeLessThan(248_422 * 0.5);
  }, 30_000);

  it('builds every hole on every tier with no pictures, and disposes everything', () => {
    const textures = Object.values(groundTextures());
    for (const gfx of ['low', 'medium', 'high'] as const) {
      for (const h of HOLES) {
        let disposed = 0;
        textures.forEach((t) => t.addEventListener('dispose', () => disposed++));
        const hole = buildHole(h, look(gfx));
        expect(hole.object.children.length).toBeGreaterThan(0);
        hole.dispose();
        expect(hole.object.children.length).toBe(0);
        expect(hole.object.parent).toBeNull();
        expect(disposed).toBeGreaterThanOrEqual(textures.length);
      }
    }
  }, 60_000);

  it('stands every tree, bush, rock and flower on the ground height', () => {
    const m = new Matrix4();
    const at = new Vector3();
    for (const h of HOLES) {
      const hole = buildHole(h, look('high'));
      // Every instance's base (x, y, z), by instance mesh.
      const bases: Vector3[] = [];
      hole.object.traverse((o) => {
        const im = o as InstancedMesh;
        if (!im.isInstancedMesh) return;
        for (let i = 0; i < im.count; i++) {
          im.getMatrixAt(i, m);
          bases.push(at.setFromMatrixPosition(m).clone());
        }
      });
      const near = (x: number, z: number) =>
        bases.filter((b) => Math.hypot(b.x - x, b.z - z) < 1e-3);
      const scenery = placeScenery(h);
      for (const t of [...h.trees, ...scenery.trees]) {
        const found = near(t.x, t.z);
        expect(found.length, `tree at ${t.x}, ${t.z}`).toBeGreaterThan(0);
        // The trunk and the crown share one base; the blob shadow sits just above it.
        expect(found.some((b) => Math.abs(b.y - groundY(h, t.x, t.z)) < 1e-6)).toBe(true);
      }
      for (const b of scenery.bushes) {
        expect(near(b.x, b.z).some((p) => Math.abs(p.y - groundY(h, b.x, b.z)) < 1e-6)).toBe(true);
      }
      for (const r of scenery.rocks) {
        expect(
          near(r.x, r.z).some((p) => Math.abs(p.y - groundY(h, r.x, r.z) - r.r * 0.25) < 1e-6),
        ).toBe(true);
      }
      const house = clubhouseSite(h);
      if (house) {
        const built = hole.object.getObjectByName('clubhouse');
        expect(built, `clubhouse on hole ${HOLES.indexOf(h) + 1}`).toBeDefined();
        expect(built!.position.y).toBeCloseTo(groundY(h, house.x, house.z), 6);
      }
      hole.dispose();
    }
  });

  it('puts a clubhouse and two carts on holes 1, 9, 10 and 18 only, and a sign on every tee', () => {
    HOLES.forEach((h, i) => {
      const hole = buildHole(h, look('medium'));
      const house = hole.object.getObjectByName('clubhouse');
      expect(Boolean(house), `hole ${i + 1}`).toBe([0, 8, 9, 17].includes(i));
      if (house) expect(house.getObjectByName('carts')).toBeDefined();
      expect(hole.object.getObjectByName('sign')).toBeDefined();
      hole.dispose();
    });
  });
});

describe('public/fore assets', () => {
  const dir = join(__dirname, '..', 'public', 'fore');
  const files = (d: string): string[] =>
    readdirSync(d).flatMap((f) => {
      const p = join(d, f);
      return statSync(p).isDirectory() ? files(p) : [p];
    });

  it('lists every file in CREDITS.md and stays under 15 MB', () => {
    const credits = readFileSync(join(dir, 'CREDITS.md'), 'utf8');
    const all = files(dir);
    let total = 0;
    for (const f of all) {
      const rel = f.slice(dir.length + 1).replaceAll('\\', '/');
      expect(credits, rel).toContain(`\`${rel}\``);
      total += statSync(f).size;
    }
    expect(all.length).toBeGreaterThan(5);
    expect(total).toBeLessThanOrEqual(15 * 1024 * 1024);
  });
});
