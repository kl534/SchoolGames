import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { overView } from '../src/games/fore/views';
import { fairwayRibbon } from '../src/games/fore/ground';
import { seededRandom } from '../src/shared/random';
import { runs } from './helpers/full';
import { circle, LAKE, STRAIGHT } from './helpers/fore-straight';
import { validateManifest } from '../src/shared/manifest';
import {
  BULGE_MAX,
  CAP_SKEW_MIN,
  centreX,
  DRIFT_MAX,
  fairwayCaps,
  fairwayEdges,
  fairwayOutlines,
  APRON,
  grown,
  HOLES,
  holeYards,
  inFairway,
  inHazard,
  inShape,
  KEEP_GAP,
  MIN_WIDTH,
  noise1,
  inTeeBox,
  lineFrame,
  linePoint,
  offLine,
  pathLength,
  pathOf,
  PATH_STEP,
  ROUGH_HALF,
  shapeOutline,
  shapePoint,
  shapeQ,
  surfaceAt,
  type Hole,
  type Shape,
} from '../src/games/fore/course';
import {
  captureRun,
  clampTarget,
  clubFor,
  cupOnRoll,
  CUP_R,
  SWEEP_QUICK,
  SWEEP_SLOW,
  arrowSweep,
  isDeadStraight,
  nextPass,
  passTime,
  AIM_SWING,
  aimSwingFor,
  arrowAngle,
  duffApex,
  finishShot,
  MIN_PUTT,
  MIN_SHOT,
  pathAt,
  PIN_CLEAR,
  planShot,
  predictRest,
  mishit,
  MISS_SHARE,
  MISS_SPREAD,
  PUTT_AIM_SWING,
  reachFor,
  strikeShot,
  ringRadius,
  rollFrom,
  suggestTarget,
  TREE_HEIGHT,
  treeHit,
  type Outcome,
  type Plan,
  type Result,
  type XZ,
} from '../src/games/fore/shot';
import {
  afterShot,
  allCallLines,
  BACK_NINE_SPEECH,
  callKindFor,
  holeCall,
  holeIntro,
  holeOver,
  holeScore,
  nameFor,
  pillFor,
  relFromStored,
  reactionFor,
  relText,
  roundOutcome,
  shotCall,
  startHole,
  STROKE_CAP,
  storedFor,
  tapWord,
  toParLabel,
  toParTone,
  totalVsPar,
  vsPar,
  type HoleState,
} from '../src/games/fore/rules';
import { COURSES, holesOf, parOf, type Course } from '../src/games/fore/courses';
import { groundY, insideBy, POND_DEPTH, SHORE } from '../src/games/fore/terrain';
import { devCard } from '../src/games/fore/dev';
import { bigMapSpan, bigMapWorld, cornerMapWorld, mapFrame } from '../src/games/fore/hud';
import { VOICE_LINES } from '../src/games/fore/voice';

const dir = resolve(import.meta.dirname, '../src/games/fore');
const RAD = Math.PI / 180;

describe('manifest', () => {
  it('is valid, matches its folder and is scored in points', () => {
    const manifest = JSON.parse(readFileSync(resolve(dir, 'game.json'), 'utf8'));
    expect(validateManifest(manifest)).toEqual([]);
    expect(manifest.id).toBe('fore');
    expect(manifest.scoring).toBe('score');
  });
});

describe('the centre line', () => {
  it('starts at the tee, ends at the green centre and steps PATH_STEP yd', () => {
    for (const h of HOLES) {
      const p = pathOf(h);
      expect(p[0].x).toBeCloseTo(0, 9);
      expect(p[0].z).toBeCloseTo(0, 9);
      expect(p[0].s).toBe(0);
      expect(p[p.length - 1].x).toBeCloseTo(h.green.x, 9);
      expect(p[p.length - 1].z).toBeCloseTo(h.green.z, 9);
      for (let i = 1; i < p.length - 1; i++) {
        expect(Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z)).toBeCloseTo(PATH_STEP, 2);
      }
      // The last step may be shorter.
      const last = p.length - 1;
      expect(Math.hypot(p[last].x - p[last - 1].x, p[last].z - p[last - 1].z)).toBeLessThanOrEqual(
        PATH_STEP + 0.01,
      );
    }
  });

  it('turns smoothly: no step over 4 degrees', () => {
    for (const h of HOLES) {
      const p = pathOf(h);
      for (let i = 1; i < p.length; i++) {
        expect(Math.abs(p[i].heading - p[i - 1].heading)).toBeLessThan(4 * RAD);
      }
    }
  });

  it('is cached per line, so a spread hole shares it', () => {
    expect(pathOf({ ...HOLES[2], trees: [] })).toBe(pathOf(HOLES[2]));
  });

  it('lineFrame and linePoint are each other inverse', () => {
    const rand = seededRandom(7);
    for (const h of HOLES) {
      const end = pathLength(h);
      for (let i = 0; i < runs(200, 30); i++) {
        const s = rand() * end;
        // On the inside of the short dogleg on 13 the bend is tighter than 40 yd off the line.
        const off = (rand() * 2 - 1) * (h === HOLES[12] ? 38 : 60);
        const p = linePoint(h, s, off);
        const f = lineFrame(h, p.x, p.z);
        expect(Math.abs(f.s - s), `s ${s} off ${off}`).toBeLessThan(0.05);
        expect(Math.abs(f.off - off), `s ${s} off ${off}`).toBeLessThan(0.05);
      }
    }
  });

  it('extends straight before the tee and past the pin', () => {
    const h = STRAIGHT;
    expect(lineFrame(h, 0, -10).s).toBeCloseTo(-10, 6);
    expect(lineFrame(h, 3, h.length + 10).s).toBeCloseTo(pathLength(h) + 10, 6);
    expect(lineFrame(h, 3, h.length + 10).off).toBeCloseTo(3, 6);
    expect(linePoint(h, -10).z).toBeCloseTo(-10, 6);
  });

  it('puts +x on the positive side of the line', () => {
    expect(lineFrame(STRAIGHT, 9, 100).off).toBeCloseTo(9, 6);
    expect(lineFrame(STRAIGHT, -9, 100).off).toBeCloseTo(-9, 6);
  });
});

describe('shapes', () => {
  const wobbles = [
    [0, 0, 0, 0, 0, 0],
    [0.16, Math.PI / 2, 0, 0, 0, 0],
    [0.06, 0.7, 0.1, 1.9, 0.07, 0.4],
    [0.1, 0, -0.18, 0, 0, 0],
  ] as const;

  it('q is 0 at the centre and 1 on the outline, whatever the angle and wobble', () => {
    const rand = seededRandom(3);
    for (let i = 0; i < runs(300, 40); i++) {
      const sh: Shape = {
        x: rand() * 100 - 50,
        z: rand() * 300,
        rx: 3 + rand() * 20,
        rz: 3 + rand() * 20,
        angle: rand() * Math.PI * 2,
        wobble: wobbles[i % wobbles.length],
      };
      expect(shapeQ(sh, sh.x, sh.z)).toBe(0);
      for (const p of shapeOutline(sh, 24)) expect(shapeQ(sh, p.x, p.z)).toBeCloseTo(1, 6);
      for (const p of shapeOutline(sh, 24)) {
        expect(inShape(grown(sh, 1.5), p.x, p.z)).toBe(true);
      }
    }
  });

  it('a turned shape follows its angle', () => {
    const sh: Shape = { x: 0, z: 0, rx: 10, rz: 4, angle: Math.PI / 2, wobble: [0, 0, 0, 0, 0, 0] };
    expect(inShape(sh, 0, 9)).toBe(true);
    expect(inShape(sh, 9, 0)).toBe(false);
  });
});

describe('fairwayOutlines and overView', () => {
  it('outlines the fairway: its edges stay inside the rough wall', () => {
    for (const h of HOLES) {
      const outlines = fairwayOutlines(h);
      expect(outlines).toHaveLength(h.fairway2 ? 2 : 1);
      for (const p of outlines[0]) {
        const f = lineFrame(h, p.x, p.z);
        expect(Math.abs(f.off)).toBeLessThanOrEqual(30);
        expect(f.s).toBeGreaterThanOrEqual(-1e-6);
        expect(f.s).toBeLessThanOrEqual(pathLength(h) + 1e-6);
      }
    }
    expect(fairwayOutlines({ ...STRAIGHT, fairway: null })).toEqual([]);
  });

  it('looks straight down from above the middle of the hole', () => {
    for (const h of HOLES) {
      const v = overView(h, 390, 844);
      const { cx, half } = mapFrame(h);
      expect(v.pos.x).toBeCloseTo(cx, 9);
      expect(v.look).toEqual({ x: cx, y: 0, z: h.length / 2 });
      const reach = v.pos.y * Math.tan((v.fov * RAD) / 2);
      expect(2 * reach).toBeGreaterThanOrEqual(h.length + 60 - 1e-6);
      expect(2 * reach * (390 / 844)).toBeGreaterThanOrEqual(2 * half - 1e-6);
    }
  });
});

describe('surfaceAt', () => {
  const bent = HOLES[2];
  const first = STRAIGHT;

  it('the tee box is fairway and anything behind it is rough', () => {
    expect(surfaceAt(first, 0, 0)).toBe('fairway');
    expect(surfaceAt(first, 0, -1)).toBe('fairway');
    expect(surfaceAt(first, 0, -6)).toBe('rough');
    expect(surfaceAt(first, 3.9, 4)).toBe('fairway');
    for (const h of HOLES) {
      expect(surfaceAt(h, 0, 0)).toBe('fairway');
      expect(surfaceAt(h, 0, -7.9)).toBe('fairway');
      expect(surfaceAt(h, 0, -9)).toBe('rough');
      expect(surfaceAt(h, 4.1, 0)).toBe('rough');
    }
  });

  it('follows the bent centre line', () => {
    for (const h of HOLES) {
      const fw = h.fairway!;
      for (const s of [fw.start + 30, (fw.start + fw.end) / 2, 230, fw.end - 30]) {
        const e = fairwayEdges(h, s);
        if (!e) continue;
        for (const [off, want] of [
          [(e[0] + e[1]) / 2, 'fairway'],
          [e[1] - 0.1, 'fairway'],
          [e[0] + 0.1, 'fairway'],
          [e[1] + 0.5, 'rough'],
          [e[0] - 0.5, 'rough'],
        ] as const) {
          const p = linePoint(h, s, off);
          const got = surfaceAt(h, p.x, p.z);
          if (got === 'sand' || got === 'water' || got === 'green') continue;
          expect(got, `hole ${HOLES.indexOf(h) + 1} s ${s} off ${off}`).toBe(want);
        }
      }
    }
    // Straight down the middle of a dogleg at 330 yd is off the line.
    expect(centreX(bent, 330)).toBeGreaterThan(30);
    expect(surfaceAt(bent, 0, 330)).toBe('rough');
  });

  it('the fairway has no edges outside its part', () => {
    const h = STRAIGHT;
    expect(fairwayEdges(h, -1)).toBeNull();
    expect(fairwayEdges(h, h.length + 1)).toBeNull();
    expect(fairwayEdges({ ...h, fairway: null }, 100)).toBeNull();
    expect(fairwayEdges(h, 0)![1]).toBeCloseTo(fairwayEdges(h, 0)![0], 6);
  });

  it('is green around the pin', () => {
    for (const h of HOLES) {
      expect(surfaceAt(h, h.green.x, h.green.z)).toBe('green');
      expect(inShape(h.green, h.pin.x, h.pin.z)).toBe(true);
      expect(surfaceAt(h, h.pin.x, h.pin.z)).toBe('green');
    }
    expect(surfaceAt(STRAIGHT, 0, STRAIGHT.length + 3)).toBe('green');
    expect(surfaceAt(STRAIGHT, 16 - 0.1, STRAIGHT.length)).toBe('green');
    expect(surfaceAt(STRAIGHT, 16 + 4, STRAIGHT.length + 4)).toBe('rough');
  });

  it('is sand and water at the hazard centres, and water beats the green', () => {
    for (const h of HOLES) {
      for (const hz of h.hazards) {
        // An island's centre is dry: its water is the ring round it.
        if (hz.island) expect(surfaceAt(h, hz.at.x + hz.at.rx * 0.9, hz.at.z)).toBe('water');
        else expect(surfaceAt(h, hz.at.x, hz.at.z)).toBe(hz.kind);
      }
    }
    const wet: Hole = { ...STRAIGHT, hazards: [{ kind: 'water', at: circle(0, 325, 20, 20) }] };
    expect(surfaceAt(wet, 0, 330)).toBe('water');
  });
});

describe('reachFor', () => {
  it('is 240 off the tee and fairway, 192 in the rough, 50 in sand and 40 on the green', () => {
    expect(reachFor('tee')).toBe(240);
    expect(reachFor('fairway')).toBe(240);
    expect(reachFor('rough')).toBe(192);
    expect(reachFor('sand')).toBe(50);
    expect(reachFor('green')).toBe(40);
  });
});

describe('clubFor', () => {
  it('uses the putter on the green and the sand wedge in a bunker', () => {
    expect(clubFor('green', 12).id).toBe('putter');
    expect(clubFor('sand', 45).id).toBe('sand');
  });

  it('picks the shortest club that reaches, and its carry becomes the distance', () => {
    expect(clubFor('fairway', 30).id).toBe('sand');
    expect(clubFor('fairway', 31).id).toBe('sand');
    expect(clubFor('fairway', 50).id).toBe('sand');
    expect(clubFor('fairway', 96).id).toBe('iron7');
    expect(clubFor('fairway', 95).id).toBe('wedge');
    expect(clubFor('fairway', 131).id).toBe('iron5');
    expect(clubFor('fairway', 191).id).toBe('driver');
    expect(clubFor('tee', 240).id).toBe('driver');
    for (const lie of ['tee', 'fairway', 'rough', 'sand', 'green'] as const) {
      for (const d of [0.5, 12, 30, 51, 96, 150, 191, 240]) {
        expect(clubFor(lie, d).carry).toBe(d);
      }
    }
  });

  it('a ball in the rough flies 80 % of the club', () => {
    expect(clubFor('rough', 150).id).toBe('iron3'); // 190 x 0.8 = 152 reaches
    expect(clubFor('rough', 153).id).toBe('driver');
    expect(clubFor('rough', 40).id).toBe('sand');
    expect(clubFor('rough', 76).id).toBe('wedge'); // 95 x 0.8 = 76
    expect(clubFor('rough', 77).id).toBe('iron7');
  });
});

describe('clampTarget', () => {
  const h = STRAIGHT;
  const from = { x: 0, z: 100 };
  const bearing = (p: XZ) => Math.atan2(p.x - from.x, p.z - from.z);
  const dist = (p: XZ) => Math.hypot(p.x - from.x, p.z - from.z);

  it('never goes under the minimum or over the reach', () => {
    for (const lie of ['tee', 'fairway', 'rough', 'sand'] as const) {
      expect(dist(clampTarget(h, from, lie, { x: 0, z: 101 }))).toBeCloseTo(MIN_SHOT, 9);
      expect(dist(clampTarget(h, from, lie, { x: 0, z: 900 }))).toBeCloseTo(reachFor(lie), 9);
    }
    const putt = { x: 0, z: h.length - 10 };
    expect(
      Math.hypot(...pair(clampTarget(h, putt, 'green', { x: 0, z: putt.z + 0.1 }), putt)),
    ).toBeCloseTo(MIN_PUTT, 9);
    expect(
      Math.hypot(...pair(clampTarget(h, putt, 'green', { x: 80, z: putt.z }), putt)),
    ).toBeCloseTo(40, 9);
  });

  it('turns a spot 120 degrees off the pin line back to 90', () => {
    const want = { x: 100 * Math.sin(120 * RAD), z: 100 + 100 * Math.cos(120 * RAD) };
    const got = clampTarget(h, from, 'fairway', want);
    expect(Math.abs(bearing(got))).toBeCloseTo(90 * RAD, 9);
    expect(dist(got)).toBeCloseTo(100, 9);
    const left = clampTarget(h, from, 'fairway', { x: -want.x, z: want.z });
    expect(bearing(left)).toBeCloseTo(-90 * RAD, 9);
  });

  it('leaves a spot already inside the limits alone', () => {
    const want = { x: -20, z: 160 };
    const got = clampTarget(h, from, 'fairway', want);
    expect(got.x).toBeCloseTo(want.x, 9);
    expect(got.z).toBeCloseTo(want.z, 9);
  });

  it('a spot on the ball goes straight at the pin at the minimum', () => {
    const got = clampTarget(h, { x: 5, z: 100 }, 'fairway', { x: 5, z: 100 });
    const toPin = Math.atan2(h.pin.x - 5, h.pin.z - 100);
    expect(Math.atan2(got.x - 5, got.z - 100)).toBeCloseTo(toPin, 9);
    expect(Math.hypot(got.x - 5, got.z - 100)).toBeCloseTo(MIN_SHOT, 9);
  });
});

function pair(a: XZ, b: XZ): [number, number] {
  return [a.x - b.x, a.z - b.z];
}

describe('ringRadius', () => {
  it('is 5 % of the distance, at least 3 yd; a putt 10 %, at least 1 yd', () => {
    expect(ringRadius(40, false)).toBe(3);
    expect(ringRadius(240, false)).toBe(12);
    expect(ringRadius(5, true)).toBe(1);
    expect(ringRadius(20, true)).toBe(2);
  });
});

describe('planShot', () => {
  const h = STRAIGHT;
  const from = { x: 0, z: 0 };

  it('lands on the clamped spot, with its distance as the carry and the ring size', () => {
    const p = planShot(h, from, 'tee', { x: -30, z: 120 });
    expect(p.landing.x).toBeCloseTo(-30, 9);
    expect(p.landing.z).toBeCloseTo(120, 9);
    expect(p.carry).toBeCloseTo(Math.hypot(30, 120), 9);
    expect(p.club.carry).toBe(p.carry);
    expect(p.club.id).toBe('iron7'); // 124 yd
    expect(p.ringR).toBe(ringRadius(p.carry, false));
    expect(p.dir).toBeCloseTo(Math.atan2(-30, 120), 9);
    const far = planShot(h, from, 'tee', { x: 0, z: 999 });
    expect(far.carry).toBe(240);
    expect(far.club.id).toBe('driver');
  });

  it('a putt is the putter with the small ring', () => {
    const at = { x: 3, z: h.length - 9 };
    const p = planShot(h, at, 'green', h.pin);
    expect(p.club.id).toBe('putter');
    expect(p.carry).toBeCloseTo(Math.hypot(3, 9), 9);
    expect(p.ringR).toBe(ringRadius(p.carry, true));
    expect(p.landing.x).toBeCloseTo(h.pin.x, 9);
  });

  it('has the documented shape', () => {
    const p: Plan = planShot(h, from, 'tee', h.pin);
    expect(Object.keys(p).sort()).toEqual(
      ['carry', 'club', 'dir', 'from', 'landing', 'pin', 'ringR'].sort(),
    );
  });
});

describe('the swing arrow', () => {
  it('sweeps like a triangle wave between -max and +max', () => {
    const max = 8;
    expect(arrowAngle(0, max, 1)).toBeCloseTo(-max, 9);
    expect(arrowAngle(0.5, max, 1)).toBeCloseTo(0, 9);
    expect(arrowAngle(1, max, 1)).toBeCloseTo(max, 9);
    expect(arrowAngle(1.5, max, 1)).toBeCloseTo(0, 9);
    expect(arrowAngle(2, max, 1)).toBeCloseTo(-max, 9);
    for (let i = 0; i < runs(500, 100); i++) {
      expect(Math.abs(arrowAngle(Math.random() * 60, max, 1))).toBeLessThanOrEqual(max + 1e-9);
    }
  });

  it('moves at a constant speed, away from the ends', () => {
    const max = 4;
    const step = 0.05;
    const speeds: number[] = [];
    for (let t = 0.06; t < 0.9; t += step) {
      speeds.push(Math.abs(arrowAngle(t + step, max, 1) - arrowAngle(t, max, 1)));
    }
    for (const v of speeds) expect(v).toBeCloseTo(speeds[0], 9);
    expect(speeds[0]).toBeCloseTo(2 * max * step, 9);
  });

  it('sweeps 0.7 s after a quick answer, 0.3 s after a slow one, linear between', () => {
    expect(SWEEP_QUICK).toBe(0.7);
    expect(SWEEP_SLOW).toBe(0.3);
    expect(arrowSweep(0, 10)).toBeCloseTo(0.7, 9);
    expect(arrowSweep(10, 10)).toBeCloseTo(0.3, 9);
    expect(arrowSweep(5, 10)).toBeCloseTo(0.5, 9);
    expect(arrowSweep(2.5, 10)).toBeCloseTo(0.6, 9);
    expect(arrowSweep(30, 10)).toBeCloseTo(0.3, 9);
    expect(arrowSweep(-1, 10)).toBeCloseTo(0.7, 9);
    expect(arrowSweep(3, 0)).toBeCloseTo(0.7, 9);
  });

  it('passes dead straight once a sweep, half a sweep in', () => {
    for (const sweep of [0.7, 0.5, 0.3]) {
      expect(arrowAngle(0, 8, sweep)).toBeCloseTo(-8, 9);
      expect(arrowAngle(sweep, 8, sweep)).toBeCloseTo(8, 9);
      for (let k = 0; k < 5; k++) {
        expect(arrowAngle(sweep / 2 + k * sweep, 8, sweep)).toBeCloseTo(0, 9);
      }
    }
  });

  it('times every pass over dead straight, and finds the next one from any moment', () => {
    for (const sweep of [0.7, 0.3]) {
      for (let k = 0; k < 6; k++) {
        expect(arrowAngle(passTime(k, sweep), 8, sweep)).toBeCloseTo(0, 9);
      }
      expect(nextPass(0, sweep)).toBe(0);
      expect(nextPass(passTime(2, sweep), sweep)).toBe(2);
      expect(nextPass(passTime(2, sweep) + 0.001, sweep)).toBe(3);
      for (let i = 0; i < runs(300, 60); i++) {
        const t = Math.random() * 20;
        const k = nextPass(t, sweep);
        expect(passTime(k, sweep)).toBeGreaterThanOrEqual(t - 1e-9);
        if (k > 0) expect(passTime(k - 1, sweep)).toBeLessThan(t);
      }
    }
  });

  it('is dead straight within an eighth of the widest angle', () => {
    expect(isDeadStraight(0, 8)).toBe(true);
    expect(isDeadStraight(-1, 8)).toBe(true);
    expect(isDeadStraight(1.01, 8)).toBe(false);
    expect(isDeadStraight(0.5, 4)).toBe(true);
    expect(isDeadStraight(0.6, 4)).toBe(false);
  });

  it('is narrower on the green', () => {
    const putt = planShot(STRAIGHT, { x: 0, z: STRAIGHT.length - 6 }, 'green', STRAIGHT.pin);
    expect(aimSwingFor(putt)).toBe(PUTT_AIM_SWING);
    const drive = planShot(STRAIGHT, { x: 0, z: 0 }, 'tee', { x: 0, z: 200 });
    expect(aimSwingFor(drive)).toBe(AIM_SWING);
  });
});

describe('strikeShot', () => {
  const h = STRAIGHT;
  const plan = planShot(h, { x: 0, z: 0 }, 'tee', { x: 0, z: 150 });

  it('off 0 lands on the ring centre and is a perfect strike', () => {
    const o = strikeShot(plan, 0);
    expect(o.quality).toBe('perfect');
    expect(o.off).toBe(0);
    expect(o.land.x).toBeCloseTo(plan.landing.x, 9);
    expect(o.land.z).toBeCloseTo(plan.landing.z, 9);
  });

  it('always goes the full planned carry, whatever the angle', () => {
    for (let i = 0; i < runs(500, 100); i++) {
      const hole = HOLES[i % HOLES.length];
      const from = { x: centreX(hole, 0) + (Math.random() - 0.5) * 20, z: Math.random() * 100 };
      const want = {
        x: from.x + (Math.random() - 0.5) * 200,
        z: from.z + 10 + Math.random() * 230,
      };
      const p = planShot(hole, from, i % 5 === 0 ? 'rough' : 'fairway', want);
      const o = strikeShot(p, (Math.random() - 0.5) * 40);
      expect(Math.hypot(o.land.x - p.from.x, o.land.z - p.from.z)).toBeCloseTo(p.carry, 6);
    }
  });

  it('off +8 turns right on screen (-x when the shot goes down +z)', () => {
    const o = strikeShot(plan, 8);
    expect(o.land.x).toBeCloseTo(-plan.carry * Math.sin(8 * (Math.PI / 180)), 9);
    expect(strikeShot(plan, -8).land.x).toBeGreaterThan(0);
  });

  it('clamps to the arrow limit: 8 degrees, a putt 4', () => {
    expect(strikeShot(plan, 20).off).toBe(AIM_SWING);
    expect(strikeShot(plan, -20).off).toBe(-AIM_SWING);
    expect(strikeShot(plan, 20).land.x).toBeCloseTo(strikeShot(plan, 8).land.x, 9);
    const putt = planShot(h, { x: 0, z: h.length - 10 }, 'green', h.pin);
    expect(strikeShot(putt, 20).off).toBe(PUTT_AIM_SWING);
  });
});

describe('mishit', () => {
  const h = STRAIGHT;
  const plan = planShot(h, { x: 0, z: 0 }, 'tee', { x: 0, z: 150 });
  const turnOf = (p: Plan, o: Outcome) => {
    const turn = Math.atan2(o.land.x - p.from.x, o.land.z - p.from.z) - p.dir;
    return Math.atan2(Math.sin(turn), Math.cos(turn)) / (Math.PI / 180);
  };

  it('goes 20 % of the carry at 24 degrees, a duff off the green', () => {
    const o = mishit(plan, 1);
    expect(o.quality).toBe('duff');
    expect(Math.hypot(o.land.x, o.land.z)).toBeCloseTo(MISS_SHARE * plan.carry, 9);
    expect(turnOf(plan, o)).toBeCloseTo(-MISS_SPREAD * AIM_SWING, 9);
    expect(o.off).toBe(MISS_SPREAD * AIM_SWING);
  });

  it('side -1 goes left (+x) and side +1 right (-x) when the shot goes down +z', () => {
    expect(mishit(plan, -1).land.x).toBeGreaterThan(0);
    expect(mishit(plan, 1).land.x).toBeLessThan(0);
    expect(mishit(plan, -1).off).toBe(-24);
  });

  it('on the green it is a miss at 12 degrees', () => {
    const p = planShot(h, { x: 0, z: h.length - 15 }, 'green', { x: 0, z: h.length - 3 });
    const o = mishit(p, -1);
    expect(o.quality).toBe('miss');
    expect(Math.hypot(o.land.x - p.from.x, o.land.z - p.from.z)).toBeCloseTo(
      MISS_SHARE * p.carry,
      9,
    );
    expect(Math.abs(turnOf(p, o))).toBeCloseTo(MISS_SPREAD * PUTT_AIM_SWING, 9);
  });

  it('over the nine holes it is never within PIN_CLEAR of the pin and never holed', () => {
    for (let i = 0; i < runs(2000, 200); i++) {
      const hole = HOLES[i % HOLES.length];
      const near = i % 3 === 0;
      const from = near
        ? { x: hole.pin.x + (Math.random() - 0.5) * 8, z: hole.pin.z - 2 - Math.random() * 14 }
        : { x: centreX(hole, 0) + (Math.random() - 0.5) * 20, z: Math.random() * hole.length };
      const lie = near ? (i % 2 ? 'green' : 'fairway') : 'fairway';
      const want = near ? hole.pin : { x: from.x + (Math.random() - 0.5) * 200, z: from.z + 250 };
      const p = planShot(hole, from, lie, want);
      const o = mishit(p, Math.random() < 0.5 ? -1 : 1);
      const startAway = Math.hypot(p.from.x - hole.pin.x, p.from.z - hole.pin.z);
      const away = Math.hypot(o.land.x - hole.pin.x, o.land.z - hole.pin.z);
      if (startAway >= PIN_CLEAR) expect(away).toBeGreaterThanOrEqual(PIN_CLEAR - 1e-6);
      expect(finishShot(hole, p, o).kind).not.toBe('holed');
    }
  });

  it('a mis-hit headed at the pin is pulled back to exactly PIN_CLEAR away', () => {
    const at = { x: 0, z: h.length - 8 };
    const p = planShot(h, at, 'fairway', h.pin);
    // Aim so that 20 % of the carry at 24 degrees would pass the pin: a short shot along the pin line.
    const o = mishit({ ...p, dir: Math.atan2(h.pin.x - at.x, h.pin.z - at.z) }, 1);
    expect(Math.hypot(o.land.x - h.pin.x, o.land.z - h.pin.z)).toBeGreaterThanOrEqual(
      PIN_CLEAR - 1e-6,
    );
  });

  it('hazards apply: a mis-hit that lands in a pond is water with a dry drop', () => {
    // 20 % of 100 yd at 24 degrees left lands 20 yd out, 8.1 yd to the left of the line.
    const from = { x: 0, z: 50 };
    const flat = STRAIGHT;
    const spot = {
      x: from.x + 20 * Math.sin(24 * (Math.PI / 180)),
      z: from.z + 20 * Math.cos(24 * (Math.PI / 180)),
    };
    const pond: Hole = { ...flat, hazards: [{ kind: 'water', at: circle(spot.x, spot.z, 3, 3) }] };
    const p = planShot(pond, from, 'fairway', { x: 0, z: 150 });
    const o = mishit(p, -1);
    expect(o.land.x).toBeCloseTo(spot.x, 6);
    const r = finishShot(pond, p, o);
    expect(r.kind).toBe('water');
    if (r.kind === 'water') expect(surfaceAt(pond, r.drop.x, r.drop.z)).not.toBe('water');
  });
});

describe('tapWord', () => {
  it('names the tap by how far off it was', () => {
    expect(tapWord(0, 8)).toEqual({ word: 'Dead straight!', tone: 'good' });
    expect(tapWord(1, 8)).toEqual({ word: 'Dead straight!', tone: 'good' });
    expect(tapWord(3, 8)).toEqual({ word: 'Nice line!', tone: 'good' });
    expect(tapWord(6, 8)).toEqual({ word: 'Pushed right', tone: 'info' });
    expect(tapWord(-6, 8)).toEqual({ word: 'Pulled left', tone: 'info' });
  });

  it('scales with the putter arrow (max 4)', () => {
    expect(tapWord(0.5, 4).word).toBe('Dead straight!');
    expect(tapWord(2, 4).word).toBe('Nice line!');
    expect(tapWord(3, 4).word).toBe('Pushed right');
  });

  it('is not spoken', () => {
    const words = ['Dead straight!', 'Nice line!', 'Pushed right', 'Pulled left'];
    for (const w of words) expect(allCallLines()).not.toContain(w);
  });
});

describe('a duff rests where it lands', () => {
  const flat = STRAIGHT;
  it('does not roll on', () => {
    const plan = planShot(flat, { x: 0, z: 100 }, 'fairway', { x: 0, z: 200 });
    const land = { x: 0, z: 107 };
    expect(finishShot(flat, plan, { quality: 'duff', land, off: 0 })).toMatchObject({
      kind: 'rest',
      land,
      at: land,
      surface: 'fairway',
    });
    expect(finishShot(flat, plan, { quality: 'perfect', land, off: 0 }).kind === 'rest').toBe(true);
  });

  it('still finds sand and water', () => {
    const sandy: Hole = {
      ...flat,
      hazards: [{ kind: 'sand', at: circle(0, 107, 3, 3) }],
    };
    const plan = planShot(sandy, { x: 0, z: 100 }, 'fairway', { x: 0, z: 200 });
    expect(
      finishShot(sandy, plan, { quality: 'duff', land: { x: 0, z: 107 }, off: 0 }),
    ).toMatchObject({
      kind: 'rest',
      surface: 'sand',
    });
    const wet: Hole = { ...flat, hazards: [{ kind: 'water', at: circle(0, 107, 3, 3) }] };
    expect(finishShot(wet, plan, { quality: 'duff', land: { x: 0, z: 107 }, off: 0 }).kind).toBe(
      'water',
    );
  });
});

describe('rollFrom and finishShot', () => {
  const flat = STRAIGHT;
  const drive = (h: Hole, want: XZ, from: XZ = { x: 0, z: 0 }, lie: 'tee' | 'fairway' = 'tee') => {
    const plan = planShot(h, from, lie, want);
    return { plan, outcome: { quality: 'perfect' as const, land: plan.landing, off: 0 } };
  };

  it('a driver landing on the fairway runs 24 yd on', () => {
    const { plan, outcome } = drive(flat, { x: 0, z: 240 });
    const rest = rollFrom(flat, plan, outcome.land);
    expect(rest.z).toBeCloseTo(264, 9);
    expect(finishShot(flat, plan, outcome)).toMatchObject({
      kind: 'rest',
      land: { z: 240 },
      at: { z: 264 },
      surface: 'fairway',
    });
  });

  it('landing in the rough runs 0.3 as far, and landing in sand stays', () => {
    const h: Hole = { ...flat, hazards: [{ kind: 'sand', at: circle(40, 200, 6, 6) }] };
    const rough = drive(h, { x: 40, z: 100 }, { x: 40, z: 0 });
    expect(rollFrom(h, rough.plan, rough.outcome.land).z).toBeCloseTo(100 + 100 * 0.05 * 0.3, 9);
    const inSand = drive(h, { x: 40, z: 200 }, { x: 40, z: 100 }, 'fairway');
    const r = finishShot(h, inSand.plan, inSand.outcome);
    expect(r).toMatchObject({ kind: 'rest', surface: 'sand', at: { x: 40, z: 200 } });
  });

  it('a roll into a bunker stops on its edge, in the sand', () => {
    const h: Hole = { ...flat, hazards: [{ kind: 'sand', at: circle(0, 255, 5, 5) }] };
    const { plan, outcome } = drive(h, { x: 0, z: 240 });
    const r = finishShot(h, plan, outcome);
    expect(r.kind).toBe('rest');
    if (r.kind !== 'rest') return;
    expect(r.surface).toBe('sand');
    expect(r.at.z).toBeGreaterThanOrEqual(249.5);
    expect(r.at.z).toBeLessThanOrEqual(250.5);
  });

  it('a roll into a pond is water, the splash at the entry', () => {
    const h: Hole = { ...flat, hazards: [{ kind: 'water', at: circle(0, 255, 5, 5) }] };
    const { plan, outcome } = drive(h, { x: 0, z: 240 });
    const r = finishShot(h, plan, outcome);
    expect(r.kind).toBe('water');
    if (r.kind !== 'water') return;
    expect(r.land.z).toBe(240);
    expect(r.splash.z).toBeGreaterThanOrEqual(249.5);
    expect(r.splash.z).toBeLessThanOrEqual(250.5);
    expect(surfaceAt(h, r.drop.x, r.drop.z)).not.toBe('water');
  });

  it('landing in a pond is a splash right there', () => {
    const h: Hole = { ...flat, hazards: [{ kind: 'water', at: circle(0, 200, 9, 9) }] };
    const { plan, outcome } = drive(h, { x: 0, z: 200 });
    expect(finishShot(h, plan, outcome)).toMatchObject({ kind: 'water', splash: { z: 200 } });
  });

  it('a putt rests where it lands', () => {
    const at = { x: 3, z: flat.length - 12 };
    const plan = planShot(flat, at, 'green', { x: 0, z: flat.length - 3 });
    const land = { x: 0.5, z: flat.length - 4 };
    expect(rollFrom(flat, plan, land)).toEqual(land);
    expect(finishShot(flat, plan, { quality: 'perfect', land, off: 0 })).toMatchObject({
      kind: 'rest',
      land,
      at: land,
      surface: 'green',
    });
  });

  it('holes a putt whose line crosses the cup slowly enough, never one that stops beside it', () => {
    const from = { x: 0, z: flat.length - 12 };
    const plan = planShot(flat, from, 'green', flat.pin);
    const put = (x: number, z: number) =>
      finishShot(flat, plan, { quality: 'perfect', land: { x, z }, off: 0 }).kind;
    expect(put(0, flat.length)).toBe('holed');
    expect(put(CUP_R - 0.01, flat.length)).toBe('holed');
    expect(put(CUP_R + 0.05, flat.length)).toBe('rest');
    // Stopping a foot short, or half a yard to the side, is not in.
    expect(put(0, flat.length - 0.35)).toBe('rest');
    expect(put(0.5, flat.length)).toBe('rest');
    // Dead centre it still drops a couple of yards too firm; much firmer hops over the back.
    expect(put(0, flat.length + 2)).toBe('holed');
    expect(put(0, flat.length + 4)).toBe('rest');
  });

  it('a putt a degree off from 12 yd follows its line past the cup', () => {
    const from = { x: 0, z: flat.length - 12 };
    const plan = planShot(flat, from, 'green', { x: 0, z: flat.length + 0.5 });
    const r = finishShot(flat, plan, strikeShot(plan, 1));
    expect(r.kind).toBe('rest');
    if (r.kind !== 'rest') return;
    expect(r.lip).toBeUndefined();
    expect(r.at).toEqual(strikeShot(plan, 1).land);
  });

  it('a shot that rolls up beside the cup stays beside it', () => {
    const from = { x: 0, z: flat.length - 60 };
    for (const off of [0.3, -0.3, 0.8]) {
      const plan = planShot(flat, from, 'fairway', { x: off, z: flat.length - 1.5 });
      const r = finishShot(flat, plan, { quality: 'perfect', land: plan.landing, off: 0 });
      expect(r.kind).not.toBe('holed');
    }
  });

  describe('the cup', () => {
    const pin = { x: 0, z: 10 };
    it('drops a ball dead centre up to about 2.7 yd too firm, and only a dying one at the edge', () => {
      expect(captureRun(0)).toBeGreaterThan(2.5);
      expect(captureRun(0)).toBeLessThan(2.9);
      expect(captureRun(CUP_R * 0.9)).toBeLessThan(captureRun(0) / 4);
      expect(captureRun(CUP_R)).toBe(0);
    });

    it('misses when the centre never passes over the cup, or the ball stops short', () => {
      expect(cupOnRoll({ x: CUP_R + 0.001, z: 0 }, { x: CUP_R + 0.001, z: 11 }, pin)).toBeNull();
      expect(cupOnRoll({ x: 0, z: 0 }, { x: 0, z: 9.9 }, pin)).toBeNull();
      expect(cupOnRoll({ x: 0, z: 12 }, { x: 0, z: 20 }, pin)).toBeNull();
    });

    it('lips a firm ball out away from the side it caught, slower than it came', () => {
      for (const side of [1, -1]) {
        const a = { x: side * 0.045, z: 0 };
        const r = cupOnRoll(a, { x: a.x, z: 14 }, pin);
        expect(r?.kind).toBe('lip');
        if (r?.kind !== 'lip') return;
        expect(Math.sign(r.rest.x - a.x)).toBe(side);
        expect(Math.hypot(r.rest.x - r.at.x, r.rest.z - r.at.z)).toBeLessThan(4);
      }
      // Dead centre it hops straight over.
      const over = cupOnRoll({ x: 0, z: 0 }, { x: 0, z: 15 }, pin);
      expect(over?.kind).toBe('lip');
      if (over?.kind === 'lip') expect(over.rest.x).toBeCloseTo(0, 9);
    });

    it('calls a lip-out', () => {
      const r: Result = {
        kind: 'rest',
        land: pin,
        at: { x: 1, z: 11 },
        surface: 'green',
        lip: pin,
      };
      expect(shotCall(callKindFor(r, 'perfect', true))).toBe('Lipped out!');
      expect(VOICE_LINES).toContain('Lipped out!');
    });
  });

  it('a ball at rest knows its surface', () => {
    const plan = planShot(flat, { x: 0, z: 100 }, 'fairway', { x: 0, z: 200 });
    const at = (x: number, z: number) =>
      finishShot(flat, plan, { quality: 'perfect', land: { x, z }, off: 0 });
    expect(at(40, 200)).toMatchObject({ surface: 'rough' });
    expect(at(0, flat.length - 6)).toMatchObject({ surface: 'green' });
  });

  it('water drops dry, back towards where the shot was played from', () => {
    const w = LAKE;
    const p = planShot(w, { x: 0, z: 0 }, 'tee', { x: -14, z: 200 });
    const r = finishShot(w, p, { quality: 'perfect', land: { x: -14, z: 200 }, off: 0 });
    expect(r.kind).toBe('water');
    if (r.kind !== 'water') return;
    expect(r.splash).toEqual({ x: -14, z: 200 });
    expect(surfaceAt(w, r.drop.x, r.drop.z)).not.toBe('water');
    expect(r.drop.z).toBeLessThan(200);
    expect(r.drop.x / r.drop.z).toBeCloseTo(-14 / 200, 6);
  });

  it('falls back to the start when no dry ground is found', () => {
    const lake: Hole = {
      ...flat,
      hazards: [{ kind: 'water', at: circle(0, 50, 500, 500) }],
    };
    const p = planShot(lake, { x: 0, z: 40 }, 'fairway', { x: 0, z: 60 });
    const r = finishShot(lake, p, { quality: 'perfect', land: { x: 0, z: 60 }, off: 0 });
    expect(r).toEqual({
      kind: 'water',
      land: { x: 0, z: 60 },
      splash: { x: 0, z: 60 },
      drop: { x: 0, z: 40 },
    });
  });

  it('keeps the ball inside the rough wall', () => {
    const plan = planShot(flat, { x: 0, z: 100 }, 'fairway', { x: 0, z: 200 });
    const r = finishShot(flat, plan, { quality: 'perfect', land: { x: 500, z: 200 }, off: 0 });
    expect(r).toMatchObject({ kind: 'rest', land: { x: ROUGH_HALF } });
    expect((r as { land: { z: number } }).land.z).toBeCloseTo(200, 6);
  });

  it('pathAt flies to the ring and bends late to where it touches down', () => {
    const plan = planShot(flat, { x: 0, z: 0 }, 'tee', { x: 0, z: 150 });
    const close = strikeShot(plan, 5);
    expect(pathAt(plan, close, 0)).toMatchObject({ x: 0, z: 0, h: 0 });
    const end = pathAt(plan, close, 1);
    expect(end.x).toBeCloseTo(close.land.x, 9);
    expect(end.z).toBeCloseTo(close.land.z, 9);
    expect(pathAt(plan, close, 0.5).h).toBeCloseTo(plan.club.apex * plan.carry, 9);
  });

  it('pathAt skips a duff low over the first 45 % and then stays on the ground', () => {
    const plan = planShot(flat, { x: 0, z: 0 }, 'tee', { x: 0, z: 150 });
    const duff = mishit(plan, 1);
    const apex = duffApex(Math.hypot(duff.land.x, duff.land.z));
    expect(apex).toBe(0.5);
    expect(pathAt(plan, duff, 0.225).h).toBeCloseTo(apex, 9);
    expect(pathAt(plan, duff, 0.6).h).toBe(0);
    const end = pathAt(plan, duff, 1);
    expect(end.z).toBeCloseTo(duff.land.z, 9);
    for (let t = 0; t <= 1; t += 0.05)
      expect(pathAt(plan, duff, t).h).toBeLessThanOrEqual(apex + 1e-9);
  });

  it('predictRest is a perfect shot to the ring', () => {
    const plan = planShot(flat, { x: 0, z: 0 }, 'tee', { x: 0, z: 240 });
    expect(predictRest(flat, plan)).toEqual(
      finishShot(flat, plan, { quality: 'perfect', land: plan.landing, off: 0 }),
    );
  });
});

describe('suggestTarget', () => {
  it('is the pin on the green', () => {
    const h = STRAIGHT;
    const at = { x: 3, z: h.length - 12 };
    const t = suggestTarget(h, at, 'green');
    expect(t.x).toBeCloseTo(h.pin.x, 9);
    expect(t.z).toBeCloseTo(h.pin.z, 9);
  });

  it('stays inside the limits and never lands or rests in sand or water on any tee shot', () => {
    HOLES.forEach((h) => {
      const from = { x: 0, z: 0 };
      const t = suggestTarget(h, from, 'tee');
      const kept = clampTarget(h, from, 'tee', t);
      expect(kept.x).toBeCloseTo(t.x, 9);
      expect(kept.z).toBeCloseTo(t.z, 9);
      const plan = planShot(h, from, 'tee', t);
      expect(plan.carry).toBeLessThanOrEqual(240 + 1e-9);
      expect(plan.carry).toBeGreaterThanOrEqual(MIN_SHOT - 1e-9);
      expect(surfaceAt(h, plan.landing.x, plan.landing.z)).not.toBe('sand');
      expect(surfaceAt(h, plan.landing.x, plan.landing.z)).not.toBe('water');
      const r = predictRest(h, plan);
      expect(r.kind).not.toBe('water');
      if (r.kind === 'rest') {
        expect(r.surface).not.toBe('sand');
        expect(r.tree).toBeUndefined();
      }
    });
  });
});

describe('afterShot, holeScore and holeOver', () => {
  const h = STRAIGHT;
  const rest = (x: number, z: number, surface: 'fairway' | 'rough' = 'fairway') =>
    ({ kind: 'rest', land: { x, z }, at: { x, z }, surface }) as const;

  it('a shot adds a stroke and moves the ball', () => {
    const s = afterShot(startHole(h), h, rest(2, 200, 'rough'));
    expect(s).toMatchObject({ strokes: 1, penalties: 0, lie: 'rough', at: { x: 2, z: 200 } });
    expect(holeOver(s)).toBe(false);
  });

  it('water adds a penalty and a drop, with the lie of the drop', () => {
    const w = LAKE;
    const s = afterShot(startHole(w), w, {
      kind: 'water',
      land: { x: -14, z: 200 },
      splash: { x: -14, z: 200 },
      drop: { x: -5, z: 120 },
    });
    expect(s).toMatchObject({ strokes: 1, penalties: 1, at: { x: -5, z: 120 }, lie: 'fairway' });
    expect(holeScore(s)).toBe(2);
  });

  it('holed ends the hole', () => {
    const s = afterShot({ ...startHole(h), strokes: 2 }, h, { kind: 'holed', land: h.pin });
    expect(s.holed).toBe(true);
    expect(holeOver(s)).toBe(true);
    expect(holeScore(s)).toBe(3);
  });

  it('the cap picks up at seven, strokes and penalties together', () => {
    let s: HoleState = startHole(h);
    for (let i = 0; i < 6; i++) s = afterShot(s, h, rest(0, 100));
    expect(holeOver(s)).toBe(false);
    expect(afterShot(s, h, rest(0, 100))).toMatchObject({ strokes: 7 });
    expect(holeOver(afterShot(s, h, rest(0, 100)))).toBe(true);
    const wet = afterShot(s, h, {
      kind: 'water',
      land: { x: 0, z: 1 },
      splash: { x: 0, z: 1 },
      drop: { x: 0, z: 0 },
    });
    expect(wet.strokes + wet.penalties).toBe(8);
    expect(holeOver(wet)).toBe(true);
    expect(holeScore(wet)).toBe(STROKE_CAP);
    expect(holeOver({ ...startHole(h), strokes: 3, penalties: 3 })).toBe(false);
    expect(holeOver({ ...startHole(h), strokes: 3, penalties: 4 })).toBe(true);
  });

  it('adds up against par', () => {
    expect(vsPar(5, 4)).toBe(1);
    expect(vsPar(2, 4)).toBe(-2);
    const pars = HOLES.map((x) => x.par);
    expect(totalVsPar(pars, pars)).toBe(0);
    expect(
      totalVsPar(
        pars.map((p) => p + 1),
        pars,
      ),
    ).toBe(HOLES.length);
    expect(totalVsPar([3, 7, 4], [4, 4, 4])).toBe(2);
  });
});

describe('names and stored scores', () => {
  it('names a holed score from albatross to over par', () => {
    expect(nameFor(1, 4, true)).toBe('Hole in one');
    expect(nameFor(1, 3, true)).toBe('Hole in one');
    expect(nameFor(2, 5, true)).toBe('Albatross');
    expect(nameFor(2, 4, true)).toBe('Eagle');
    expect(nameFor(3, 4, true)).toBe('Birdie');
    expect(nameFor(4, 4, true)).toBe('Par');
    expect(nameFor(5, 4, true)).toBe('Bogey');
    expect(nameFor(6, 4, true)).toBe('Double bogey');
    expect(nameFor(7, 4, true)).toBe('Triple bogey');
    expect(nameFor(7, 3, true)).toBe('+4');
    expect(nameFor(STROKE_CAP, 4, false)).toBe('Pick up');
  });

  it('writes strokes against par as text', () => {
    expect(relText(0)).toBe('E');
    expect(relText(5)).toBe('+5');
    expect(relText(-2)).toBe('-2');
    expect(roundOutcome(41, 5)).toBe('You shot 41, 5 over par.');
    expect(roundOutcome(34, -2)).toBe('You shot 34, 2 under par.');
    expect(roundOutcome(36, 0)).toBe('You shot 36, level with par.');
  });

  it('stores a round as a bigger-is-better number that always round-trips', () => {
    for (let rel = -20; rel <= 36; rel++) {
      expect(relFromStored(storedFor(rel))).toBe(rel);
      expect(storedFor(rel)).toBeGreaterThan(0);
    }
    expect(storedFor(-2)).toBeGreaterThan(storedFor(5));
  });
});

// ---------- Playing whole holes ----------

interface Played {
  state: HoleState;
  wet: boolean;
  trees: number;
  sand: boolean;
}

/** Plays a hole, `answer` deciding each shot's answer, time and (optionally) ring spot. */
function playHole(
  h: Hole,
  answer: (shot: number) => { right: boolean; used: number; want?: XZ },
): Played {
  let state = startHole(h);
  let wet = false;
  let sand = false;
  let trees = 0;
  for (let shot = 0; !holeOver(state); shot++) {
    if (shot > 20) throw new Error('hole never ended');
    const a = answer(shot);
    const want = a.want ?? suggestTarget(h, state.at, state.lie);
    const plan = planShot(h, state.at, state.lie, want);
    const outcome = a.right ? strikeShot(plan, 0) : mishit(plan, Math.random() < 0.5 ? -1 : 1);
    const result = finishShot(h, plan, outcome);
    if (result.kind === 'water') wet = true;
    if (result.kind === 'rest' && result.tree !== undefined) trees++;
    if (result.kind === 'rest' && result.surface === 'sand') sand = true;
    state = afterShot(state, h, result);
  }
  return { state, wet, trees, sand };
}

describe('perfect play', () => {
  HOLES.forEach((h, i) => {
    it(`hole ${i + 1} (par ${h.par}) with the suggested ring and quick answers takes par or better and stays clear of water, sand and trees`, () => {
      const { state, wet, trees, sand } = playHole(h, () => ({ right: true, used: 0.2 }));
      expect(wet).toBe(false);
      expect(sand).toBe(false);
      expect(trees).toBe(0);
      expect(state.holed).toBe(true);
      expect(state.strokes).toBeLessThanOrEqual(h.par);
      expect(state.penalties).toBe(0);
    });
  });
});

describe('random play', () => {
  it('every hole of all eighteen ends inside the cap and each course adds up', () => {
    const rounds = runs(1000, 100);
    for (let r = 0; r < rounds; r++) {
      const quality = Math.random();
      const scores: number[] = [];
      const bySlice = (course: Course) =>
        holesOf(course).reduce((n, i) => n + holeScore(played[i]), 0) - parOf(course);
      const played: HoleState[] = [];
      HOLES.forEach((h) => {
        const { state } = playHole(h, () => ({
          right: Math.random() < quality,
          used: Math.random() * 10,
          want:
            Math.random() < 0.5
              ? undefined
              : { x: (Math.random() - 0.5) * 300, z: Math.random() * 500 - 20 },
        }));
        expect(state.strokes + state.penalties).toBeLessThanOrEqual(STROKE_CAP + 1);
        expect(holeScore(state)).toBeLessThanOrEqual(STROKE_CAP);
        expect(holeScore(state)).toBeGreaterThanOrEqual(1);
        scores.push(holeScore(state));
        played.push(state);
      });
      const total = scores.reduce((s, n) => s + n, 0);
      const rel = totalVsPar(
        scores,
        HOLES.map((x) => x.par),
      );
      expect(total - 72).toBe(rel);
      for (const course of COURSES) {
        const own = holesOf(course).map((i) => scores[i]);
        const pars = holesOf(course).map((i) => HOLES[i].par);
        expect(bySlice(course)).toBe(totalVsPar(own, pars));
      }
      expect(storedFor(rel)).toBeGreaterThan(0);
      expect(rel).toBeLessThanOrEqual(72);
    }
  }, 180_000);
});

// ---------- Voice ----------

describe("the back nine's announcer", () => {
  it('says hole ten to eighteen and the back nine', () => {
    expect(holeIntro(9)).toBe('Hole ten, par four.');
    expect(holeIntro(11)).toBe('Hole twelve, par three.');
    expect(holeIntro(17)).toBe('Hole eighteen, par four.');
    expect(allCallLines()).toContain(BACK_NINE_SPEECH);
    for (let i = 0; i < 18; i++) expect(allCallLines()).toContain(holeIntro(i));
    expect(new Set(allCallLines()).size).toBe(allCallLines().length);
  });
});

describe('voice lines', () => {
  it('lists every call the game can make', () => {
    const lines = allCallLines();
    const wanted = [
      'Fairway!',
      'In the rough.',
      'Bunker.',
      'On the green!',
      'Splash!',
      'In the hole!',
      'Nice putt.',
      'Missed it.',
      'Duffed it.',
      'Hole in one!',
      'Albatross!',
      'Eagle!',
      'Birdie!',
      'Par.',
      'Bogey.',
      'Double bogey.',
      'Triple bogey.',
      'Over par.',
      'Pick up.',
      'Last hole.',
      'Round over.',
      'New best!',
    ];
    for (const line of wanted) expect(lines).toContain(line);
    HOLES.forEach((_, i) => expect(lines).toContain(holeIntro(i)));
    expect(holeIntro(0)).toBe('Hole one, par four.');
    expect(holeIntro(8)).toBe('Hole nine, par four.');
    expect(holeIntro(1)).toBe('Hole two, par three.');
    expect(holeIntro(3)).toBe('Hole four, par five.');
    expect(new Set(lines).size).toBe(lines.length);
  });

  it('every call a shot or hole can get is in VOICE_LINES', () => {
    const results = [
      { kind: 'holed', land: { x: 0, z: 0 } },
      { kind: 'water', land: { x: 0, z: 0 }, splash: { x: 0, z: 0 }, drop: { x: 0, z: 0 } },
      ...(['fairway', 'rough', 'sand', 'green'] as const).map((surface) => ({
        kind: 'rest' as const,
        land: { x: 0, z: 0 },
        at: { x: 0, z: 0 },
        surface,
      })),
    ] as const;
    for (const result of results) {
      for (const quality of ['perfect', 'miss', 'duff'] as const) {
        for (const putt of [false, true]) {
          const line = shotCall(callKindFor(result, quality, putt));
          expect(VOICE_LINES).toContain(line);
        }
      }
    }
    for (const par of [3, 4, 5]) {
      for (let score = 1; score <= STROKE_CAP; score++) {
        for (const holed of [true, false]) {
          expect(VOICE_LINES).toContain(holeCall(nameFor(score, par, holed)));
        }
      }
    }
    expect(
      pillFor({
        kind: 'water',
        land: { x: 0, z: 0 },
        splash: { x: 0, z: 0 },
        drop: { x: 0, z: 0 },
      }),
    ).toBe('Water +1');
    expect(VOICE_LINES).toContain('Duffed it.');
    expect(VOICE_LINES).not.toContain('Off target.');
  });
});

describe('calls after a shot', () => {
  const rest = (surface: 'fairway' | 'green' | 'rough' | 'sand') =>
    ({ kind: 'rest', land: { x: 0, z: 0 }, at: { x: 0, z: 0 }, surface }) as const;
  it('name the shot by where it landed, or "Duffed it." for a duff that is not in the water', () => {
    expect(shotCall(callKindFor(rest('fairway'), 'perfect', false))).toBe('Fairway!');
    expect(shotCall(callKindFor(rest('fairway'), 'perfect', false))).toBe('Fairway!');
    for (const surface of ['fairway', 'rough', 'sand'] as const) {
      expect(shotCall(callKindFor(rest(surface), 'duff', false))).toBe('Duffed it.');
    }
    const wet: Result = {
      kind: 'water',
      land: { x: 0, z: 0 },
      splash: { x: 0, z: 0 },
      drop: { x: 0, z: 0 },
    };
    expect(shotCall(callKindFor(wet, 'duff', false))).toBe('Splash!');
    expect(shotCall(callKindFor(rest('fairway'), 'perfect', true))).toBe('Nice putt.');
    expect(shotCall(callKindFor(rest('green'), 'miss', true))).toBe('Missed it.');
    expect(shotCall(callKindFor({ kind: 'holed', land: { x: 0, z: 0 } }, 'duff', false))).toBe(
      'In the hole!',
    );
    expect(reactionFor(rest('rough'), null, { quality: 'duff' })).toBe('groan');
  });

  it('the Total cell: label and tone', () => {
    expect(toParLabel(0)).toBe('E');
    expect(toParLabel(-4)).toBe('-4');
    expect(toParLabel(3)).toBe('+3');
    expect(toParTone(-1)).toBe('under');
    expect(toParTone(0)).toBe('even');
    expect(toParTone(2)).toBe('over');
  });
});

// ---------- Trees and the caddie ----------

describe('trees', () => {
  it('stand only on holes 3, 6, 7, 8, 9, 13, 14 and 15, 22 to 50 yd off the line, in the rough and clear of hazards', () => {
    HOLES.forEach((h, i) => {
      if ([2, 5, 6, 7, 8, 12, 13, 14].includes(i)) expect(h.trees.length).toBeGreaterThanOrEqual(2);
      else expect(h.trees).toEqual([]);
      for (const t of h.trees) {
        const off = offLine(h, t.x, t.z);
        expect(off, `hole ${i + 1} tree at ${t.x}, ${t.z}`).toBeGreaterThanOrEqual(22);
        expect(off).toBeLessThanOrEqual(50);
        expect(surfaceAt(h, t.x, t.z)).toBe('rough');
        expect(h.hazards.every((hz) => !inShape(hz.at, t.x, t.z))).toBe(true);
      }
    });
  });

  const h: Hole = {
    ...STRAIGHT,
    trees: [{ x: 30, z: 100, r: 4 }],
  };
  const shot = (from: XZ, want: XZ, end?: XZ) => {
    const plan = planShot(h, from, 'fairway', want);
    return {
      plan,
      outcome: { quality: 'perfect' as const, land: end ?? plan.landing, off: 0 },
    };
  };

  it('a low ball through a tree drops in the rough at the first point inside it', () => {
    // A driver off the tee is still low 10 yd out.
    const near: Hole = { ...STRAIGHT, trees: [{ x: 30, z: 10, r: 4 }] };
    const plan = planShot(near, { x: 30, z: 0 }, 'tee', { x: 30, z: 240 });
    const outcome = { quality: 'perfect' as const, land: plan.landing, off: 0 };
    expect(pathAt(plan, outcome, 10 / 240).h).toBeLessThan(TREE_HEIGHT);
    const hit = treeHit(near, plan, outcome);
    expect(hit).not.toBeNull();
    expect(Math.hypot(hit!.at.x - 30, hit!.at.z - 10)).toBeLessThanOrEqual(4);
    expect(hit!.at.z).toBeLessThan(10);
    const r = finishShot(near, plan, outcome);
    expect(r).toMatchObject({ kind: 'rest', surface: 'rough', at: hit!.at });
    expect(r.kind === 'rest' && r.tree).toBeCloseTo(hit!.t, 9);
  });

  it('a ball above the tops flies over', () => {
    const plan = planShot(h, { x: 30, z: 0 }, 'tee', { x: 30, z: 240 });
    const outcome = { quality: 'perfect' as const, land: plan.landing, off: 0 };
    expect(pathAt(plan, outcome, 100 / 240).h).toBeGreaterThan(TREE_HEIGHT);
    expect(treeHit(h, plan, outcome)).toBeNull();
    expect(finishShot(h, plan, outcome)).toMatchObject({ kind: 'rest' });
  });

  it('a ball that misses the tree sideways is not stopped', () => {
    const { plan, outcome } = shot({ x: 0, z: 60 }, { x: 0, z: 150 });
    expect(treeHit(h, plan, outcome)).toBeNull();
  });

  it('a putt never hits a tree, and a ball standing in a tree can play on', () => {
    const near: Hole = { ...STRAIGHT, trees: [{ x: 0, z: h.length - 5, r: 4 }] };
    const putt = planShot(near, { x: 0, z: near.length - 12 }, 'green', near.pin);
    expect(treeHit(near, putt, { quality: 'perfect', land: near.pin, off: 0 })).toBeNull();
    const inTree = planShot(h, { x: 30, z: 100 }, 'rough', { x: 30, z: 180 });
    const o = { quality: 'perfect' as const, land: { x: 30, z: 180 }, off: 0 };
    expect(treeHit(h, inTree, o)).toBeNull();
  });

  it('a miss into a tree stops there too, with no roll', () => {
    const plan = planShot(h, { x: 30, z: 60 }, 'fairway', { x: 30, z: 120 });
    const outcome = mishit(plan, 1);
    const hit = treeHit(
      { ...h, trees: [{ x: outcome.land.x, z: outcome.land.z, r: 2 }] },
      plan,
      outcome,
    );
    expect(hit).not.toBeNull();
    const tree = { ...h, trees: [{ x: outcome.land.x, z: outcome.land.z, r: 2 }] };
    const r = finishShot(tree, plan, outcome);
    expect(r).toMatchObject({ kind: 'rest', surface: 'rough' });
    expect(r.kind === 'rest' && r.tree).toBeDefined();
    expect(r.kind === 'rest' && r.at).toEqual(r.land);
  });
});

describe('reactionFor', () => {
  const rest = (surface: 'fairway' | 'rough' | 'sand' | 'green'): Result => ({
    kind: 'rest',
    land: { x: 0, z: 100 },
    at: { x: 0, z: 100 },
    surface,
  });
  const water: Result = {
    kind: 'water',
    land: { x: 0, z: 1 },
    splash: { x: 0, z: 1 },
    drop: { x: 0, z: 0 },
  };
  const holed: Result = { kind: 'holed', land: { x: 0, z: 1 } };

  it('cheers a hole out and a full shot onto the green', () => {
    expect(reactionFor(holed, null)).toBe('cheer');
    expect(reactionFor(rest('green'), null)).toBe('cheer');
    expect(reactionFor(rest('green'), null, { putt: true })).toBe('idle');
  });

  it('groans at water and misses, even when a name is given', () => {
    expect(reactionFor(water, null)).toBe('groan');
    expect(reactionFor(rest('rough'), null, { quality: 'miss' })).toBe('groan');
    expect(reactionFor(holed, 'Birdie', { quality: 'miss' })).toBe('groan');
  });

  it('follows the hole name when the hole ends', () => {
    for (const n of ['Hole in one', 'Albatross', 'Eagle', 'Birdie']) {
      expect(reactionFor(holed, n)).toBe('cheer');
    }
    expect(reactionFor(holed, 'Par')).toBe('cheer');
    for (const n of ['Bogey', 'Double bogey', 'Triple bogey', '+4', 'Pick up']) {
      expect(reactionFor(rest('rough'), n)).toBe('groan');
    }
    expect(reactionFor(rest('fairway'), 'Par')).toBe('idle');
  });

  it('is idle for an ordinary shot', () => {
    expect(reactionFor(rest('fairway'), null)).toBe('idle');
    expect(reactionFor(rest('rough'), null)).toBe('idle');
    expect(reactionFor(rest('sand'), null)).toBe('idle');
  });
});

describe('the big map', () => {
  const FRAME = { cx: 0, half: 60 };
  const span = { z0: 80, z1: 330 };
  const box = { w: 300, h: 600 };

  it('finds the world spot under a point, upright and rotated, with true proportions', () => {
    // Upright: 120 yd across by 250 down fit a 300 x 600 box at 2.4 px a yard (240 x 600... width wins).
    const scale = Math.min(300 / 120, 600 / 250);
    const left = (300 - 120 * scale) / 2;
    const p = bigMapWorld(false, span, box, left + 60 * scale, 0, FRAME);
    expect(p.x).toBeCloseTo(0, 6);
    expect(p.z).toBeCloseTo(330, 6);
    // The right edge is -x, as screen-right is in the 3D view.
    const q = bigMapWorld(false, span, box, left + 120 * scale, 250 * scale, FRAME);
    expect(q.x).toBeCloseTo(-60, 6);
    expect(q.z).toBeCloseTo(80, 6);
    // Rotated: the hole runs left to right, tee on the left; the bottom edge is -x.
    const wide = { w: 600, h: 300 };
    const s = Math.min(600 / 250, 300 / 120);
    const top = (300 - 120 * s) / 2;
    const a = bigMapWorld(true, span, wide, 0, top, FRAME);
    expect(a.z).toBeCloseTo(80, 6);
    expect(a.x).toBeCloseTo(60, 6);
    const b = bigMapWorld(true, span, wide, 250 * s, top + 120 * s, FRAME);
    expect(b.z).toBeCloseTo(330, 6);
    expect(b.x).toBeCloseTo(-60, 6);
  });

  it('a point right of centre is world -x, and world to map to world is the identity', () => {
    expect(cornerMapWorld(STRAIGHT, { w: 84, h: 150 }, 63, 75).x).toBeLessThan(0);
    const scale = Math.min(300 / 120, 600 / 250);
    const left = (300 - 120 * scale) / 2;
    expect(bigMapWorld(false, span, box, left + 90 * scale, 100, FRAME).x).toBeLessThan(0);
    // world -> map (the drawing's matrices) -> world
    const world = { x: -22, z: 150 };
    const px = (60 - world.x) * scale + left;
    const py = (span.z1 - world.z) * scale;
    const back = bigMapWorld(false, span, box, px, py, FRAME);
    expect(back.x).toBeCloseTo(world.x, 6);
    expect(back.z).toBeCloseTo(world.z, 6);
    const cx = ((60 - world.x) / 120) * 84;
    const cy = (1 - world.z / STRAIGHT.length) * 150;
    const c = cornerMapWorld(STRAIGHT, { w: 84, h: 150 }, cx, cy);
    expect(c.x).toBeCloseTo(world.x, 6);
    expect(c.z).toBeCloseTo(world.z, 6);
  });

  it('shows 20 yd behind the ball to 280 yd ahead, or 30 yd past the pin', () => {
    expect(bigMapSpan(STRAIGHT, 0)).toEqual({ z0: -20, z1: 280 });
    expect(bigMapSpan(STRAIGHT, 200)).toEqual({ z0: 180, z1: 370 });
  });

  it('the frame is 120 yd across on a straight hole and follows a bent one', () => {
    expect(mapFrame(STRAIGHT)).toEqual({ cx: 0, half: 60 });
    for (const h of HOLES) {
      const { cx, half } = mapFrame(h);
      expect(half).toBeGreaterThanOrEqual(60);
      for (const p of pathOf(h)) expect(Math.abs(p.x - cx) + 40).toBeLessThanOrEqual(half + 1e-9);
    }
    // A shifted frame: the identity still holds.
    const frame = { cx: 30, half: 70 };
    const scale = Math.min(300 / 140, 600 / 250);
    const left = (300 - 140 * scale) / 2;
    const world = { x: 22, z: 150 };
    const px = (frame.cx + frame.half - world.x) * scale + left;
    const top = (600 - 250 * scale) / 2;
    const py = (span.z1 - world.z) * scale + top;
    const back = bigMapWorld(false, span, box, px, py, frame);
    expect(back.x).toBeCloseTo(world.x, 6);
    expect(back.z).toBeCloseTo(world.z, 6);
  });

  it('the corner map is 120 yd across and the hole long', () => {
    const p = cornerMapWorld(STRAIGHT, { w: 84, h: 150 }, 42, 75);
    expect(p.x).toBeCloseTo(0, 9);
    expect(p.z).toBeCloseTo(170, 9);
  });
});

describe('devCard', () => {
  it('fills the earlier holes so the total is as asked', () => {
    const pars = HOLES.slice(0, 5).map((h) => h.par);
    for (const total of [-4, 0, 3, 8, -9]) {
      expect(totalVsPar(devCard(pars, total), pars)).toBe(total);
    }
    expect(devCard([], 3)).toEqual([]);
  });
});

// ---------- The eighteen layouts ----------

const heading = (a: XZ, b: XZ) => Math.atan2(b.x - a.x, b.z - a.z) / RAD;
/** The turn at each interior control point, degrees, + towards +x (left on screen). */
const corners = (h: Hole) =>
  h.line.slice(1, -1).map((p, i) => heading(p, h.line[i + 2]) - heading(h.line[i], p));

const areaOf = (sh: Shape) => {
  let n = 0;
  for (let x = sh.x - sh.rx * 1.5; x <= sh.x + sh.rx * 1.5; x += 0.5) {
    for (let z = sh.z - sh.rz * 1.5; z <= sh.z + sh.rz * 1.5; z += 0.5) if (inShape(sh, x, z)) n++;
  }
  return n * 0.25;
};

describe('the eighteen layouts', () => {
  const holes = HOLES.map((h, i) => [i + 1, h] as const);

  it('keep the pars and the lengths', () => {
    expect(HOLES.map((h) => h.par)).toEqual([4, 3, 4, 5, 4, 3, 4, 5, 4, 4, 5, 3, 4, 4, 3, 4, 5, 4]);
    expect(HOLES.slice(0, 9).reduce((n, h) => n + h.par, 0)).toBe(36);
    expect(HOLES.slice(9).reduce((n, h) => n + h.par, 0)).toBe(36);
    expect(HOLES.reduce((n, h) => n + h.par, 0)).toBe(72);
    for (const [n, h] of holes) {
      const range =
        n <= 9
          ? { 3: [140, 190], 4: [330, 420], 5: [470, 520] }[h.par]
          : { 3: [135, 190], 4: [300, 420], 5: [490, 525] }[h.par];
      expect(holeYards(h), `hole ${n}`).toBeGreaterThanOrEqual(range[0]);
      expect(holeYards(h), `hole ${n}`).toBeLessThanOrEqual(range[1]);
    }
  });

  it('say their shape', () => {
    expect(HOLES.map((h) => h.shape)).toEqual([
      'Straight',
      'Over the bunker',
      'Dogleg left',
      'Over the creek',
      'Lake on the right',
      'Over the water',
      'Dogleg right',
      'Double dogleg',
      'Bunkers both sides',
      'Lake on the left',
      'Lakeside',
      'Island green',
      'Short dogleg right',
      'Dogleg left by the pond',
      'Long par three',
      'Water in front',
      'Twin creeks',
      'Home by the lake',
    ]);
  });

  it('bend the right way, and only where they should', () => {
    for (const [n, h] of holes) {
      for (const p of pathOf(h))
        expect(Math.abs(p.heading / RAD), `hole ${n}`).toBeLessThanOrEqual(45);
      const c = corners(h);
      if (n === 3) {
        expect(c).toHaveLength(1);
        expect(c[0]).toBeGreaterThanOrEqual(25);
        expect(c[0]).toBeLessThanOrEqual(40);
      } else if (n === 7) {
        expect(c).toHaveLength(1);
        expect(c[0]).toBeLessThanOrEqual(-25);
        expect(c[0]).toBeGreaterThanOrEqual(-40);
      } else if (n === 8) {
        expect(c).toHaveLength(2);
        expect(c[0]).toBeGreaterThanOrEqual(15);
        expect(c[0]).toBeLessThanOrEqual(35);
        expect(c[1]).toBeLessThanOrEqual(-15);
        expect(c[1]).toBeGreaterThanOrEqual(-35);
      } else if (n === 13) {
        expect(c).toHaveLength(1);
        expect(c[0]).toBeLessThanOrEqual(-25);
        expect(c[0]).toBeGreaterThanOrEqual(-50);
      } else if (n === 14 || n === 18) {
        expect(c).toHaveLength(1);
        expect(c[0], `hole ${n}`).toBeGreaterThanOrEqual(25);
        expect(c[0], `hole ${n}`).toBeLessThanOrEqual(40);
      } else for (const t of c) expect(Math.abs(t), `hole ${n}`).toBeLessThanOrEqual(12);
    }
    // The dogleg on hole 3 bends to +x (left on screen), hole 7 to -x.
    expect(pathOf(HOLES[2])[pathOf(HOLES[2]).length - 1].x).toBeGreaterThan(40);
    expect(pathOf(HOLES[6])[pathOf(HOLES[6]).length - 1].x).toBeLessThan(-40);
  });

  it('have greens of 450 to 800 sq yd with the pin well inside, and tame wobbles', () => {
    for (const [n, h] of holes) {
      for (const sh of [h.green, ...h.hazards.map((hz) => hz.at)]) {
        const w = sh.wobble;
        expect(Math.abs(w[0]) + Math.abs(w[2]) + Math.abs(w[4])).toBeLessThanOrEqual(0.35);
      }
      const area = areaOf(h.green);
      expect(area, `hole ${n}`).toBeGreaterThanOrEqual(450);
      expect(area, `hole ${n}`).toBeLessThanOrEqual(800);
      expect(inShape(grown(h.green, -4), h.pin.x, h.pin.z), `hole ${n} pin`).toBe(true);
    }
  });

  it('keep bunkers off the putting surface, water off the apron and hazards off the tee', () => {
    for (const [n, h] of holes) {
      for (const hz of h.hazards) {
        const outline = shapeOutline(hz.at, 48);
        const apron = grown(h.green, hz.kind === 'sand' ? APRON : 6);
        for (const p of outline) {
          expect(inShape(apron, p.x, p.z), `hole ${n} ${hz.kind} near the green`).toBe(false);
          expect(offLine(h, p.x, p.z), `hole ${n} ${hz.kind} off the line`).toBeLessThanOrEqual(58);
          expect(Math.hypot(p.x, p.z), `hole ${n} ${hz.kind} near the tee`).toBeGreaterThanOrEqual(
            12,
          );
          expect(inTeeBox(h, p.x, p.z)).toBe(false);
        }
        expect(inTeeBox(h, hz.at.x, hz.at.z)).toBe(false);
      }
    }
  });

  it('have fairways 14 to 22 yd half wide that start 40 to 80 yd out, and strips at the greens', () => {
    for (const [n, h] of holes) {
      const fws = [h.fairway!, ...(h.fairway2 ? [h.fairway2] : [])];
      if (h.par === 3) {
        // An approach strip that runs on to the green's middle (the green layers hide the end).
        const middle = lineFrame(h, h.green.x, h.green.z).s;
        expect(Math.abs(fws[0].end - middle), `hole ${n}`).toBeLessThanOrEqual(1);
        continue;
      }
      expect(fws[0].start).toBeGreaterThanOrEqual(40);
      expect(fws[0].start).toBeLessThanOrEqual(80);
      for (const fw of fws) {
        for (const [, half] of fw.half) {
          expect(half, `hole ${n}`).toBeGreaterThanOrEqual(14);
          expect(half).toBeLessThanOrEqual(22);
        }
      }
    }
    expect(HOLES[3].fairway2).not.toBeNull();
    expect(HOLES.filter((h) => h.fairway2).length).toBe(2);
    expect(HOLES[16].fairway2).not.toBeNull();
  });

  it('keep the lake clear of the fairway and the pond clear of the tee and the green', () => {
    const lake = HOLES[4].hazards[0].at;
    const fw = HOLES[4].fairway!;
    for (const p of shapeOutline(lake, 96)) {
      const f = lineFrame(HOLES[4], p.x, p.z);
      if (f.s < fw.start || f.s > fw.end) continue;
      expect(f.off).toBeLessThan(0);
      expect(-f.off + fairwayEdges(HOLES[4], f.s)![0]).toBeGreaterThanOrEqual(6);
    }
    const pond = HOLES[5].hazards[0].at;
    const green = HOLES[5].green;
    for (const p of shapeOutline(pond, 96)) {
      expect(Math.hypot(p.x, p.z)).toBeGreaterThanOrEqual(25);
      expect(p.z).toBeLessThanOrEqual(green.z - green.rz - 10);
    }
  });

  it('have the bunkers and water they should', () => {
    for (const [n, h] of holes) {
      const sand = h.hazards.filter((hz) => hz.kind === 'sand').length;
      const wet = h.hazards.filter((hz) => hz.kind === 'water').length;
      expect(sand, `hole ${n}`).toBeGreaterThanOrEqual(
        n === 1 ? 3 : n === 6 || n === 12 || n === 15 ? 1 : 2,
      );
      expect(wet > 0, `hole ${n}`).toBe([4, 5, 6, 8, 10, 11, 12, 13, 14, 16, 17, 18].includes(n));
      if (n === 17) expect(wet, 'twin creeks').toBe(2);
    }
  });

  it('put a clump of trees inside each dogleg that stops a low drive at the corner', () => {
    for (const n of [3, 7, 8, 13, 14]) {
      const h = HOLES[n - 1];
      expect(h.trees.length).toBe(4);
      // Aimed at the corner's far side: the pin on 3 and 7, the second control point on 8.
      const to = h.line[2];
      const aim = Math.atan2(to.x, to.z);
      for (const d of [0, 2, -2, 4, -4]) {
        const a = aim + d * RAD;
        const want = { x: Math.sin(a) * 240, z: Math.cos(a) * 240 };
        const plan = planShot(h, { x: 0, z: 0 }, 'tee', want);
        const r = finishShot(h, plan, { quality: 'perfect', land: plan.landing, off: 0 });
        expect(r.kind === 'rest' && r.tree, `hole ${n} at ${d} degrees`).toBeDefined();
        expect(r.kind === 'rest' && r.tree !== undefined).toBe(true);
      }
    }
  });

  it('let a perfect drive down the line, or 3 degrees either side, fly clear of every tree', () => {
    for (const [n, h] of holes) {
      const to = linePoint(h, 240);
      const aim = Math.atan2(to.x, to.z);
      for (const d of [0, 3, -3]) {
        const a = aim + d * RAD;
        const plan = planShot(h, { x: 0, z: 0 }, 'tee', {
          x: Math.sin(a) * 240,
          z: Math.cos(a) * 240,
        });
        expect(
          treeHit(h, plan, { quality: 'perfect', land: plan.landing, off: 0 }),
          `hole ${n} ${d}`,
        ).toBeNull();
      }
    }
  });
});

describe('the island green', () => {
  const h = HOLES[11];
  const water = h.hazards.find((hz) => hz.kind === 'water')!;
  const island = water.island!;

  it('is the only island, on the par 3 twelfth', () => {
    expect(HOLES.filter((x) => x.hazards.some((hz) => hz.island))).toEqual([h]);
    expect(h.par).toBe(3);
    expect(island.angle).toBe(0);
  });

  it('holds the green, its apron and a bunker, with the water at least 6 yd from the green', () => {
    expect(inShape(grown(island, 0), h.pin.x, h.pin.z)).toBe(true);
    for (const p of shapeOutline(grown(h.green, APRON + SHORE + 2), 64)) {
      expect(inShape(island, p.x, p.z)).toBe(true);
    }
    for (const p of shapeOutline(island, 64)) {
      expect(inShape(grown(h.green, 6), p.x, p.z)).toBe(false);
    }
    for (const hz of h.hazards.filter((x) => x.kind === 'sand')) {
      for (const p of shapeOutline(hz.at, 48))
        expect(inShape(grown(island, -2), p.x, p.z)).toBe(true);
    }
  });

  it('is green at the pin, water in the ring round the island and rough on the island', () => {
    expect(surfaceAt(h, h.pin.x, h.pin.z)).toBe('green');
    for (const a of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
      const inner = shapePoint(island, a);
      const outer = shapePoint(water.at, a);
      const mid = { x: (inner.x + outer.x) / 2, z: (inner.z + outer.z) / 2 };
      expect(surfaceAt(h, mid.x, mid.z), `angle ${a}`).toBe('water');
      expect(inHazard(water, mid.x, mid.z)).toBe(true);
    }
    // On the island between the apron and the water (off the line, so not fairway).
    expect(surfaceAt(h, 21, 146)).toBe('rough');
    expect(inHazard(water, 21, 146)).toBe(false);
    expect(inHazard(water, island.x, island.z)).toBe(false);
    // Past the pond is dry land again.
    expect(inHazard(water, water.at.x + water.at.rx * 1.5, water.at.z)).toBe(false);
  });

  it('is at grade on the island, below its banks in the water and continuous over the edge', () => {
    expect(groundY(h, 21, 146)).toBeCloseTo(0, 9);
    const a = Math.PI;
    const inner = shapePoint(island, a);
    const outer = shapePoint(water.at, a);
    expect(groundY(h, (inner.x + outer.x) / 2, (inner.z + outer.z) / 2)).toBeCloseTo(
      -POND_DEPTH,
      9,
    );
    // Walk from the island's middle out across its edge into the water, 0.1 yd at a time.
    for (const angle of [0, 1, 2.5, 4, 5.5]) {
      const dx = Math.cos(angle);
      const dz = Math.sin(angle);
      let last = groundY(h, island.x, island.z);
      for (let d = 0.1; d < island.rx + 8; d += 0.1) {
        const y = groundY(h, island.x + dx * d, island.z + dz * d);
        expect(Math.abs(y - last), `angle ${angle} at ${d}`).toBeLessThan(0.05);
        last = y;
      }
    }
  });

  it('insideBy is 0 outside and on the edge and grows inwards', () => {
    const edge = shapePoint(island, 1);
    expect(insideBy(island, edge.x, edge.z)).toBeCloseTo(0, 6);
    expect(insideBy(island, island.x + 100, island.z)).toBe(0);
    let last = 0;
    for (let k = 0; k < 20; k++) {
      const x = edge.x + (island.x - edge.x) * (k / 20);
      const z = edge.z + (island.z - edge.z) * (k / 20);
      const v = insideBy(island, x, z);
      expect(v).toBeGreaterThanOrEqual(last);
      last = v;
    }
  });
});

describe('natural fairways', () => {
  const parts = (h: Hole) => [h.fairway, h.fairway2].filter((f): f is NonNullable<typeof f> => !!f);
  const all = HOLES.flatMap((h, i) => parts(h).map((fw) => ({ h, fw, n: i + 1 })));
  /** The fairway's base half width at s: the knots, smoothstepped. */
  const base = (fw: (typeof all)[number]['fw'], s: number) => {
    const k = fw.half;
    if (s <= k[0][0]) return k[0][1];
    for (let i = 1; i < k.length; i++) {
      if (s <= k[i][0]) {
        const t = (s - k[i - 1][0]) / (k[i][0] - k[i - 1][0]);
        return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * t * t * (3 - 2 * t);
      }
    }
    return k[k.length - 1][1];
  };
  /** Yards from each end that count as the caps. */
  const capOf = (h: Hole, fw: (typeof all)[number]['fw']) => {
    const c = fairwayCaps(h, fw);
    return { a: Math.max(...c.start), b: Math.max(...c.end) };
  };
  const inCaps = (h: Hole, fw: (typeof all)[number]['fw'], s: number) => {
    const c = capOf(h, fw);
    return s < fw.start + c.a + 1 || s > fw.end - c.b - 1;
  };
  const insideAny = (h: Hole, p: { x: number; z: number }) => inFairway(h, p.x, p.z);

  it('is seeded noise in -1 to 1', () => {
    expect(noise1(3.3, 7)).toBe(noise1(3.3, 7));
    expect(noise1(3.3, 7)).not.toBe(noise1(3.3, 8));
    for (let t = -50; t < 50; t += 0.37) expect(Math.abs(noise1(t, 12))).toBeLessThanOrEqual(1);
  });

  it('is the same on two calls and for a spread hole', () => {
    for (const { h, fw } of all) {
      const copy = { ...h };
      for (let s = fw.start; s <= fw.end; s += 7.3) {
        expect(fairwayEdges(h, s, fw)).toEqual(fairwayEdges(h, s, fw));
        expect(fairwayEdges(copy, s, fw)).toEqual(fairwayEdges(h, s, fw));
      }
    }
  });

  it('changes smoothly: 0.8 yd a yard outside the caps, 3 inside', () => {
    for (const { h, fw, n } of all) {
      for (let s = fw.start; s + 1 <= fw.end; s += 1) {
        const a = fairwayEdges(h, s, fw)!;
        const b = fairwayEdges(h, s + 1, fw)!;
        // The last two yards of a tongue are the steep tip of its quarter ellipse.
        if (s < fw.start + 2 || s + 1 > fw.end - 2) continue;
        const limit = inCaps(h, fw, s) || inCaps(h, fw, s + 1) ? 3 : 0.8;
        for (const k of [0, 1])
          expect(Math.abs(a[k] - b[k]), `hole ${n} s ${s}`).toBeLessThanOrEqual(limit);
      }
    }
  });

  it('is not a rectangle: the edges wander and do not move as one', () => {
    for (const { h, fw, n } of all) {
      if (fw.end - fw.start <= 120) continue;
      const c = capOf(h, fw);
      const dev: number[][] = [[], []];
      const sum: number[] = [];
      for (let s = fw.start + c.a + 1; s < fw.end - c.b - 1; s += 1) {
        const e = fairwayEdges(h, s, fw)!;
        dev[0].push(e[1] - base(fw, s));
        dev[1].push(e[0] + base(fw, s));
        sum.push(Math.abs(e[0] + e[1]));
      }
      const sd = (v: number[]) => {
        const m = v.reduce((x, y) => x + y, 0) / v.length;
        return Math.sqrt(v.reduce((x, y) => x + (y - m) ** 2, 0) / v.length);
      };
      expect(sd(dev[0]), `hole ${n} left`).toBeGreaterThanOrEqual(1);
      expect(sd(dev[1]), `hole ${n} right`).toBeGreaterThanOrEqual(1);
      expect(sum.reduce((x, y) => x + y, 0) / sum.length, `hole ${n}`).toBeGreaterThanOrEqual(0.5);
    }
  });

  it('stays in bounds: drift and bulge max, a wide enough fairway, inside the rough wall', () => {
    for (const { h, fw, n } of all) {
      for (let s = fw.start; s <= fw.end; s += 1) {
        const [r, l] = fairwayEdges(h, s, fw)!;
        expect(Math.abs((l + r) / 2), `hole ${n} s ${s}`).toBeLessThanOrEqual(
          DRIFT_MAX + BULGE_MAX,
        );
        const b = base(fw, s);
        expect(l).toBeLessThanOrEqual(b + BULGE_MAX + DRIFT_MAX + 1e-9);
        expect(r).toBeGreaterThanOrEqual(-(b + BULGE_MAX + DRIFT_MAX) - 1e-9);
        expect(Math.abs(l)).toBeLessThanOrEqual(30);
        expect(Math.abs(r)).toBeLessThanOrEqual(30);
        if (inCaps(h, fw, s)) continue;
        // Away from a keep-out (within 15 yd of a hazard or tree) the width holds.
        const near = [...h.hazards.map((x) => x.at), ...h.trees].some((k) => {
          const f = lineFrame(h, k.x, k.z);
          return Math.abs(f.s - s) < 40 && Math.abs(f.off) < 40;
        });
        if (!near) expect(l - r, `hole ${n} s ${s}`).toBeGreaterThanOrEqual(MIN_WIDTH - 1e-9);
      }
    }
  });

  it('curves in round bunkers, water and tree crowns', () => {
    for (const { h, fw, n } of all) {
      const out = (sh: Shape, grow: number) => shapeOutline(sh, 96, grow);
      const circle = (t: { x: number; z: number; r: number }, grow: number) =>
        Array.from({ length: 96 }, (_, i) => ({
          x: t.x + (t.r + grow) * Math.cos((i / 96) * Math.PI * 2),
          z: t.z + (t.r + grow) * Math.sin((i / 96) * Math.PI * 2),
        }));
      const things = [
        ...h.hazards.map((hz) => ({ at: hz.at, pts: out(hz.at, KEEP_GAP[hz.kind] - 0.1) })),
        ...h.trees.map((t) => ({ at: t, pts: circle(t, KEEP_GAP.tree - 0.1) })),
      ];
      for (const t of things) {
        const c = lineFrame(h, t.at.x, t.at.z);
        const e = fairwayEdges(h, c.s, fw);
        if (e && c.off >= e[0] && c.off <= e[1]) continue;
        // A hazard in the last tongue (greenside) sat inside the fairway before the tongue shrank.
        if (c.s > fw.end - capOf(h, fw).b - 1 && c.s <= fw.end && Math.abs(c.off) < 30) continue;
        for (const p of t.pts) {
          const f = lineFrame(h, p.x, p.z);
          const e2 = fairwayEdges(h, f.s, fw);
          if (!e2) continue;
          expect(f.off >= e2[0] && f.off <= e2[1], `hole ${n} at ${t.at.x},${t.at.z}`).toBe(false);
        }
      }
    }
    expect(insideAny(HOLES[8], { x: -8, z: 222 })).toBe(true);
  });

  it('has ragged ends: the two sides end at different lengths', () => {
    for (const { h, fw, n } of all) {
      const c = fairwayCaps(h, fw);
      expect(Math.abs(c.start[0] - c.start[1]), `hole ${n} start`).toBeGreaterThanOrEqual(
        CAP_SKEW_MIN - 1e-9,
      );
      expect(Math.abs(c.end[0] - c.end[1]), `hole ${n} end`).toBeGreaterThanOrEqual(
        CAP_SKEW_MIN - 1e-9,
      );
    }
  });

  it('runs on into the green apron', () => {
    for (const [i, h] of HOLES.entries()) {
      const fw = h.fairway2 ?? h.fairway!;
      const apron = grown(h.green, APRON);
      let hit = false;
      for (let s = fw.start; s <= fw.end && !hit; s += 1) {
        const e = fairwayEdges(h, s, fw)!;
        for (const off of [e[0], (e[0] + e[1]) / 2, e[1]]) {
          const p = linePoint(h, s, off);
          if (inShape(apron, p.x, p.z)) hit = true;
        }
      }
      expect(hit, `hole ${i + 1}`).toBe(true);
    }
  });

  it('stripes the ribbon along the route: mow is the vertex arc length', () => {
    for (const h of [HOLES[2], HOLES[6]]) {
      const fw = h.fairway!;
      const g = fairwayRibbon(h, fw);
      const mow = g.getAttribute('mow');
      const pos = g.getAttribute('position');
      expect(mow).toBeDefined();
      expect(mow.count).toBe(pos.count);
      let checked = 0;
      for (let i = 0; i < pos.count; i++) {
        const s = lineFrame(h, pos.getX(i), pos.getZ(i)).s;
        if (s < fw.start + 30 || s > fw.end - 30) continue;
        expect(Math.abs(mow.getX(i) - s)).toBeLessThan(0.01);
        checked++;
      }
      expect(checked).toBeGreaterThan(100);
    }
  });
});
