/**
 * The layout checks every fort must pass (pure: no test framework, no physics). Each check takes a
 * fort and returns what is wrong with it, an empty list when it is fine. The tests
 * (`tests/goblin-siege.test.ts`) assert every list is empty for every fort, and the tuner
 * (`scripts/tune.ts`) drops any candidate with a problem, so both use the same rules.
 */
import {
  balloonTie,
  BALLOON_R,
  BALLOON_UP,
  fortBounds,
  GOBLIN_H,
  GOBLIN_W,
  goblinSize,
  goblinSpan,
  goblinY,
  HOOK_TRUNK_W,
  isHung,
  isMover,
  MAX_FORT_H,
  MAX_FORT_W,
  MAX_THICK,
  PAD_H,
  PAD_W,
  type BlockSpec,
  type Fort,
} from './forts';
import { BOULDER_R, CHOCK, RAMP_FLAT, RAMP_MAX_SLOPE, rampSlope, rampTopAt } from './boulders';
import { beltProblems, beltStop, blocksOnBelt, BELT_H, goblinsOnBelt } from './belts';
import { PORTAL_R, PORTAL_X_MIN } from './portals';
import {
  logCorners,
  PENDULUM_AMP_MAX,
  PENDULUM_CLEAR,
  PENDULUM_LEN_MAX,
  PENDULUM_LEN_MIN,
  PENDULUM_PERIOD_MAX,
  PENDULUM_PERIOD_MIN,
  PENDULUM_PIVOT_MAX_Y,
  PENDULUM_X_MIN,
  type PendulumSpec,
} from './pendulums';
import { ROCK_R } from './physics';
import { startingRiders } from './movers';
import { ZONE_R_MAX, ZONE_R_MIN, ZONE_X_MIN } from './zones';

const EPS = 1e-6;
const overlap = (a: [number, number], b: [number, number]) =>
  Math.min(a[1], b[1]) - Math.max(a[0], b[0]);
const xs = (b: BlockSpec): [number, number] => [b.x - b.w / 2, b.x + b.w / 2];
const ys = (b: BlockSpec): [number, number] => [b.y - b.h / 2, b.y + b.h / 2];
const near = (cx: number, cy: number, x0: number, x1: number, y0: number, y1: number) =>
  Math.hypot(cx - Math.min(Math.max(cx, x0), x1), cy - Math.min(Math.max(cy, y0), y1));

/** Collects problems: `bad(cond, text)` records `text` when `cond` is true. */
function collector() {
  const out: string[] = [];
  return {
    out,
    bad: (cond: boolean, text: string) => {
      if (cond) out.push(text);
    },
  };
}

/** No block thicker than its kind allows; TNT exactly 1 x 1. */
export function thicknessProblems(fort: Fort): string[] {
  const { out, bad } = collector();
  for (const b of fort.blocks) {
    bad(
      Math.min(b.w, b.h) > MAX_THICK[b.kind] + 1e-9,
      `${fort.name}: block too thick ${JSON.stringify(b)}`,
    );
    if (b.kind === 'tnt') bad(b.w !== 1 || b.h !== 1, `${fort.name}: TNT is not 1 x 1`);
  }
  return out;
}

/** Every block rests on the ground or on a block it overlaps by 0.2 m (a hung block or a mover need not). */
export function restingProblems(fort: Fort): string[] {
  const { out, bad } = collector();
  fort.blocks.forEach((b, n) => {
    if (isHung(fort, n) || isMover(fort, n)) return;
    const bottom = b.y - b.h / 2;
    const onGround = Math.abs(bottom) < EPS;
    const onBlock = fort.blocks.some(
      (o) => o !== b && Math.abs(ys(o)[1] - bottom) < EPS && overlap(xs(o), xs(b)) >= 0.2 - EPS,
    );
    // A belt holds up what stands on it (and the stop at its end, fully over it).
    const onBelt = (fort.belts ?? []).some(
      (o) =>
        Math.abs(o.y - bottom) < EPS &&
        overlap([o.x - o.w / 2, o.x + o.w / 2], xs(b)) >= Math.min(0.2, b.w) - EPS,
    );
    // A chock sits on a ramp's flat top.
    const onRamp = (fort.ramps ?? []).some(
      (r) =>
        Math.abs(rampTopAt(r, b.x - b.w / 2) - bottom) < EPS &&
        Math.abs(rampTopAt(r, b.x + b.w / 2) - bottom) < EPS,
    );
    bad(
      !(onGround || onBlock || onBelt || onRamp),
      `${fort.name}: block at ${b.x},${b.y} rests on nothing`,
    );
  });
  return out;
}

/** Ropes and links point at real blocks and hooks, hung blocks are held, hook trees are clear. */
export function ropeProblems(fort: Fort): string[] {
  const { out, bad } = collector();
  for (const r of fort.ropes ?? []) {
    bad(!fort.blocks[r.block], `${fort.name}: rope block ${r.block} missing`);
    bad(!fort.hooks?.[r.hook], `${fort.name}: rope hook ${r.hook} missing`);
  }
  for (const [a, b] of fort.links ?? []) {
    if (!fort.blocks[a] || !fort.blocks[b]) {
      out.push(`${fort.name}: link planks ${a},${b} missing`);
      continue;
    }
    // The right end of the first meets the left end of the next, a little apart.
    const gap = fort.blocks[b].x - fort.blocks[b].w / 2 - (fort.blocks[a].x + fort.blocks[a].w / 2);
    bad(!(gap > 0 && gap < 0.5), `${fort.name}: link ${a},${b} gap ${gap}`);
    bad(
      Math.abs(fort.blocks[a].y - fort.blocks[b].y) >= 5e-7,
      `${fort.name}: link ${a},${b} not level`,
    );
  }
  // A hung block really is held: it has a rope, or a chain of links that reaches one.
  fort.blocks.forEach((_, n) => {
    if (!isHung(fort, n)) return;
    const held = new Set((fort.ropes ?? []).map((r) => r.block));
    let grew = true;
    while (grew) {
      grew = false;
      for (const [a, b] of fort.links ?? []) {
        if (held.has(a) !== held.has(b)) {
          held.add(a);
          held.add(b);
          grew = true;
        }
      }
    }
    bad(!held.has(n), `${fort.name}: block ${n} hangs on nothing`);
  });
  for (const h of fort.hooks ?? []) {
    const base = h.base ?? h.x;
    const trunk: [number, number] = [base - HOOK_TRUNK_W / 2, base + HOOK_TRUNK_W / 2];
    for (const b of fort.blocks) {
      bad(
        overlap(trunk, xs(b)) > EPS && b.y - b.h / 2 < h.y - EPS,
        `${fort.name}: hook tree at ${base} in block ${JSON.stringify(b)}`,
      );
    }
    for (const g of fort.goblins) {
      const size = goblinSize(g);
      bad(
        overlap(trunk, goblinSpan(g)) > EPS && goblinY(fort, g) - size.h / 2 < h.y - EPS,
        `${fort.name}: hook tree at ${base} in goblin at ${g.x}`,
      );
    }
  }
  return out;
}

/** No two blocks overlap. */
export function overlapProblems(fort: Fort): string[] {
  const { out, bad } = collector();
  fort.blocks.forEach((a, n) => {
    fort.blocks.slice(n + 1).forEach((b) => {
      bad(
        overlap(xs(a), xs(b)) > EPS && overlap(ys(a), ys(b)) > EPS,
        `${fort.name}: ${JSON.stringify(a)} and ${JSON.stringify(b)} overlap`,
      );
    });
  });
  return out;
}

/** Every goblin stands fully on a block top at least 1.5 m up, and the goblins keep their distance. */
export function goblinProblems(fort: Fort): string[] {
  const { out, bad } = collector();
  for (const g of fort.goblins.filter((k) => k.kind !== 'balloon')) {
    const size = goblinSize(g);
    const y = goblinY(fort, g) - size.h / 2;
    bad(y < 1.5 - EPS, `${fort.name}: goblin at ${g.x} lower than 1.5 m`);
    // A shield goblin's shield is part of its width: it stands fully over its block.
    const [left, right] = goblinSpan(g);
    const support = fort.blocks.filter(
      (b) =>
        Math.abs(b.y + b.h / 2 - y) < EPS &&
        b.x - b.w / 2 <= left + EPS &&
        b.x + b.w / 2 >= right - EPS,
    );
    // A goblin riding a belt stands on the belt, fully over it.
    const onBelt = (fort.belts ?? []).some(
      (o) => Math.abs(o.y - y) < EPS && o.x - o.w / 2 <= left + EPS && o.x + o.w / 2 >= right - EPS,
    );
    bad(!(support.length > 0 || onBelt), `${fort.name}: goblin at ${g.x} stands on nothing`);
    // A TNT crate never holds a goblin up.
    bad(
      support.length > 0 && support.every((b) => b.kind === 'tnt'),
      `${fort.name}: goblin at ${g.x} on TNT`,
    );
    // Nothing sits inside the goblin.
    for (const b of fort.blocks) {
      bad(
        overlap(goblinSpan(g), xs(b)) > EPS && overlap([y, y + size.h], ys(b)) > EPS,
        `${fort.name}: block inside goblin at ${g.x}`,
      );
    }
  }
  // Goblins riding one belt press against each other on purpose (the fort starts still).
  const together = (a: number, b: number) =>
    (fort.belts ?? []).some((o) => {
      const riding = goblinsOnBelt(fort, o);
      return riding.includes(a) && riding.includes(b);
    });
  fort.goblins.forEach((a, n) => {
    fort.goblins.slice(n + 1).forEach((b, m) => {
      if (together(n, n + 1 + m)) return;
      const gap = Math.max(0.9, (goblinSize(a).w + goblinSize(b).w) / 2 + 0.2);
      // Balloon goblins hang at their own heights: only a pair at about one height needs the gap.
      if (a.kind === 'balloon' || b.kind === 'balloon') {
        const close = Math.abs(goblinY(fort, a) - goblinY(fort, b)) < 1.5;
        if (!close) return;
      }
      bad(Math.abs(a.x - b.x) < gap - EPS, `${fort.name}: goblins at ${a.x} and ${b.x} too close`);
      // The shields count too: the two goblins' spans are at least 0.2 m apart.
      const [a0, a1] = goblinSpan(a);
      const [b0, b1] = goblinSpan(b);
      if (a.kind !== 'balloon' && b.kind !== 'balloon') {
        bad(
          Math.max(a0 - b1, b0 - a1) < 0.2 - EPS,
          `${fort.name}: goblins at ${a.x} and ${b.x} spans too close`,
        );
      }
    });
  });
  return out;
}

/** Every balloon goblin floats 1.5 m over its tie point, under 12 m and clear of everything. */
export function balloonProblems(fort: Fort): string[] {
  const { out, bad } = collector();
  for (const g of fort.goblins.filter((k) => k.kind === 'balloon')) {
    if (g.y === undefined) {
      out.push(`${fort.name}: a balloon goblin at ${g.x} needs its height`);
      continue;
    }
    const tie = balloonTie(fort, g);
    bad(
      g.y - GOBLIN_H / 2 < tie.top + 1.5 - EPS,
      `${fort.name}: balloon at ${g.x} under 1.5 m over its tie`,
    );
    bad(g.y + BALLOON_UP + BALLOON_R > 12 + EPS, `${fort.name}: balloon at ${g.x} over 12 m`);
    const box: [number, number] = [g.x - GOBLIN_W / 2, g.x + GOBLIN_W / 2];
    const rows: [number, number] = [g.y - GOBLIN_H / 2, g.y + GOBLIN_H / 2];
    for (const b of fort.blocks) {
      bad(
        overlap(box, xs(b)) > EPS && overlap(rows, ys(b)) > EPS,
        `${fort.name}: goblin at ${g.x} in a block`,
      );
      // The balloon circle against the block's box.
      const cx = Math.min(Math.max(g.x, b.x - b.w / 2), b.x + b.w / 2);
      const cy = Math.min(Math.max(g.y + BALLOON_UP, b.y - b.h / 2), b.y + b.h / 2);
      bad(
        !(Math.hypot(g.x - cx, g.y + BALLOON_UP - cy) > BALLOON_R),
        `${fort.name}: balloon at ${g.x} in a block`,
      );
    }
    for (const o of fort.goblins) {
      if (o === g) continue;
      const size = goblinSize(o);
      const oy = goblinY(fort, o);
      const [o0, o1] = goblinSpan(o);
      const cx = Math.min(Math.max(g.x, o0), o1);
      const cy = Math.min(Math.max(g.y + BALLOON_UP, oy - size.h / 2), oy + size.h / 2);
      bad(
        !(Math.hypot(g.x - cx, g.y + BALLOON_UP - cy) > BALLOON_R),
        `${fort.name}: balloon at ${g.x} in a goblin`,
      );
      bad(
        overlap(box, [o0, o1]) > EPS && overlap(rows, [oy - size.h / 2, oy + size.h / 2]) > EPS,
        `${fort.name}: goblin at ${g.x} in a goblin`,
      );
    }
  }
  return out;
}

/** Bounce pads on the ground, clear of blocks, hooks and each other, with nothing on them. */
export function padProblems(fort: Fort): string[] {
  const { out, bad } = collector();
  const pads = fort.pads ?? [];
  pads.forEach((p, n) => {
    const span: [number, number] = [p.x - PAD_W / 2, p.x + PAD_W / 2];
    const b = fortBounds(fort);
    bad(
      b.minX > span[0] + EPS || b.maxX < span[1] - EPS,
      `${fort.name}: the fort width misses the pad at ${p.x}`,
    );
    for (const block of fort.blocks) {
      bad(
        overlap(span, xs(block)) > EPS && overlap([0, PAD_H], ys(block)) > EPS,
        `${fort.name}: pad at ${p.x} in block ${JSON.stringify(block)}`,
      );
      // Nothing rests on a pad: no block sits right on its top.
      bad(
        overlap(span, xs(block)) > EPS && Math.abs(ys(block)[0] - PAD_H) < EPS,
        `${fort.name}: block on the pad at ${p.x}`,
      );
    }
    for (const h of fort.hooks ?? []) {
      const base = h.base ?? h.x;
      bad(
        overlap(span, [base - HOOK_TRUNK_W / 2, base + HOOK_TRUNK_W / 2]) > EPS,
        `${fort.name}: pad at ${p.x} in a hook tree`,
      );
    }
    for (const g of fort.goblins) {
      if (g.kind === 'balloon') continue;
      bad(
        overlap(span, goblinSpan(g)) > EPS && goblinY(fort, g) - goblinSize(g).h / 2 < PAD_H,
        `${fort.name}: goblin on the pad at ${p.x}`,
      );
    }
    pads
      .slice(n + 1)
      .forEach((o) =>
        bad(Math.abs(o.x - p.x) < PAD_W - EPS, `${fort.name}: pads at ${p.x} and ${o.x} overlap`),
      );
  });
  return out;
}

/** Ramps clear of blocks, hooks and pads; boulders resting still on a flat top, chocked at a ramp head. */
export function rampBoulderProblems(fort: Fort): string[] {
  const { out, bad } = collector();
  for (const r of fort.ramps ?? []) {
    bad(rampSlope(r) > RAMP_MAX_SLOPE, `${fort.name}: ramp slope`);
    bad(r.y !== 0, `${fort.name}: ramps stand on the ground`);
    bad(!(r.w > RAMP_FLAT), `${fort.name}: ramp width`);
    const span: [number, number] = [r.x - r.w / 2, r.x + r.w / 2];
    const rows: [number, number] = [r.y, r.y + r.h];
    for (const b of fort.blocks) {
      // A chock may stand on a ramp's flat top (its bottom is the ramp top there).
      const onTop = Math.abs(ys(b)[0] - (r.y + r.h)) < EPS;
      bad(
        overlap(span, xs(b)) > EPS && overlap(rows, ys(b)) > EPS && !onTop,
        `${fort.name}: ramp in block ${JSON.stringify(b)}`,
      );
    }
    for (const p of fort.pads ?? []) {
      bad(overlap(span, [p.x - PAD_W / 2, p.x + PAD_W / 2]) > EPS, `${fort.name}: ramp in a pad`);
    }
    for (const h of fort.hooks ?? []) {
      const base = h.base ?? h.x;
      bad(
        overlap(span, [base - HOOK_TRUNK_W / 2, base + HOOK_TRUNK_W / 2]) > EPS,
        `${fort.name}: ramp in a hook tree`,
      );
    }
    for (const g of fort.goblins) {
      if (g.kind === 'balloon') continue;
      bad(
        overlap(span, goblinSpan(g)) > EPS && goblinY(fort, g) - 0.45 < r.y + r.h,
        `${fort.name}: ramp in goblin at ${g.x}`,
      );
    }
  }
  for (const [n, o] of (fort.boulders ?? []).entries()) {
    const left = o.x - BOULDER_R;
    const right = o.x + BOULDER_R;
    const bottom = o.y - BOULDER_R;
    // It rests fully over a flat block top or a ramp's flat top.
    const onBlock = fort.blocks.some(
      (b) => Math.abs(ys(b)[1] - bottom) < EPS && xs(b)[0] <= left + EPS && xs(b)[1] >= right - EPS,
    );
    const ramp = (fort.ramps ?? []).find(
      (r) => Math.abs(r.y + r.h - bottom) < EPS && Math.abs(rampTopAt(r, o.x) - bottom) < EPS,
    );
    let onRamp = false;
    if (ramp) {
      const flat: [number, number] =
        ramp.dir === 'right'
          ? [ramp.x - ramp.w / 2, ramp.x - ramp.w / 2 + RAMP_FLAT]
          : [ramp.x + ramp.w / 2 - RAMP_FLAT, ramp.x + ramp.w / 2];
      onRamp = left >= flat[0] - EPS && right <= flat[1] + EPS;
      if (onRamp) {
        // At the head of a ramp it is held on its downhill side by a chock (a wood 0.2 x 0.2 block).
        const downhill = ramp.dir === 'right' ? right : left;
        const chock = fort.blocks.find(
          (b) =>
            b.kind === 'wood' &&
            b.w === CHOCK &&
            b.h === CHOCK &&
            Math.abs(b.y - b.h / 2 - bottom + BOULDER_R) < 1 &&
            Math.abs(ramp.dir === 'right' ? xs(b)[0] - downhill : xs(b)[1] - downhill) < EPS,
        );
        bad(!chock, `${fort.name}: boulder ${n} needs a chock`);
      }
    }
    bad(!(onBlock || onRamp), `${fort.name}: boulder ${n} rests on no flat top`);
    // Nothing overlaps it.
    for (const b of fort.blocks) {
      const cx = Math.min(Math.max(o.x, xs(b)[0]), xs(b)[1]);
      const cy = Math.min(Math.max(o.y, ys(b)[0]), ys(b)[1]);
      bad(
        !(Math.hypot(o.x - cx, o.y - cy) > BOULDER_R - 1e-3),
        `${fort.name}: boulder ${n} in a block`,
      );
    }
    for (const g of fort.goblins) {
      if (g.kind === 'balloon') continue;
      const [g0, g1] = goblinSpan(g);
      const gy = goblinY(fort, g);
      const cx = Math.min(Math.max(o.x, g0), g1);
      const cy = Math.min(Math.max(o.y, gy - 0.45), gy + 0.45);
      bad(!(Math.hypot(o.x - cx, o.y - cy) > BOULDER_R), `${fort.name}: boulder ${n} in a goblin`);
    }
  }
  return out;
}

/** At most 12 m wide and tall, two kinds of block at least. */
export function sizeProblems(fort: Fort): string[] {
  const { out, bad } = collector();
  const b = fortBounds(fort);
  bad(b.maxX - b.minX > MAX_FORT_W, `${fort.name}: wider than ${MAX_FORT_W} m`);
  bad(b.maxY > MAX_FORT_H, `${fort.name}: taller than ${MAX_FORT_H} m`);
  bad(
    new Set(fort.blocks.map((k) => k.kind)).size < 2,
    `${fort.name}: fewer than two kinds of block`,
  );
  return out;
}

/** Moving platforms: valid numbers, a wood or stone plank, never hung; sweeps clear; riders seated. */
export function moverProblems(f: Fort): string[] {
  const { out, bad } = collector();
  const ms = f.movers ?? [];
  const seen = new Set<number>();
  for (const m of ms) {
    if (!f.blocks[m.block]) {
      out.push(`${f.name}: mover block ${m.block} missing`);
      continue;
    }
    bad(seen.has(m.block), `${f.name}: one mover a block`);
    seen.add(m.block);
    bad(m.axis !== 'x' && m.axis !== 'y', `${f.name}: mover axis`);
    bad(m.range < 0.5 || m.range > 2, `${f.name}: mover range`);
    bad(m.period < 4 || m.period > 7, `${f.name}: mover period`);
    bad(!['wood', 'stone'].includes(f.blocks[m.block].kind), `${f.name}: a mover never breaks`);
    bad(isHung(f, m.block), `${f.name}: a mover is not hung`);
  }
  if (ms.length === 0) return out;
  if (out.length > 0) return out;

  const riders = startingRiders(f);
  const rider = (kind: 'block' | 'goblin', index: number) =>
    riders.find((r) => r.kind === kind && r.index === index);
  type Box = { x0: number; x1: number; y0: number; y1: number };
  /** The region something occupies over a whole swing of mover `mi`. */
  const sweep = (box: Box, mi: number): Box => {
    const m = ms[mi];
    return m.axis === 'x'
      ? { ...box, x0: box.x0 - m.range, x1: box.x1 + m.range }
      : { ...box, y0: box.y0 - m.range, y1: box.y1 + m.range };
  };
  const hit = (a: Box, b: Box) =>
    Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > EPS &&
    Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > EPS;
  const blockBox = (b: BlockSpec): Box => ({
    x0: b.x - b.w / 2,
    x1: b.x + b.w / 2,
    y0: b.y - b.h / 2,
    y1: b.y + b.h / 2,
  });
  const goblinBox = (g: (typeof f.goblins)[number]): Box => {
    const [x0, x1] = goblinSpan(g);
    const y = goblinY(f, g);
    const h = goblinSize(g).h;
    // A balloon goblin takes the balloon over him too.
    return {
      x0,
      x1,
      y0: y - h / 2,
      y1: y + h / 2 + (g.kind === 'balloon' ? BALLOON_UP + BALLOON_R : 0),
    };
  };
  // What moves: each mover, then what rides it, as boxes swept over its swing.
  const moving: { label: string; mi: number; box: Box }[] = [];
  ms.forEach((m, mi) =>
    moving.push({ label: `mover ${m.block}`, mi, box: sweep(blockBox(f.blocks[m.block]), mi) }),
  );
  for (const r of riders) {
    const box = r.kind === 'block' ? blockBox(f.blocks[r.index]) : goblinBox(f.goblins[r.index]);
    moving.push({
      label: `${r.kind} ${r.index} on mover ${r.mover}`,
      mi: r.mover,
      box: sweep(box, r.mover),
    });
  }
  for (const a of moving) {
    f.blocks.forEach((b, n) => {
      if (isMover(f, n) || rider('block', n)) return;
      bad(hit(a.box, blockBox(b)), `${f.name}: ${a.label} sweeps into block ${n}`);
    });
    f.goblins.forEach((g, n) => {
      if (rider('goblin', n)) return;
      bad(hit(a.box, goblinBox(g)), `${f.name}: ${a.label} sweeps into goblin ${n}`);
    });
    for (const h of f.hooks ?? []) {
      const base = h.base ?? h.x;
      const tree = { x0: base - HOOK_TRUNK_W / 2, x1: base + HOOK_TRUNK_W / 2, y0: 0, y1: h.y };
      bad(hit(a.box, tree), `${f.name}: ${a.label} sweeps into a hook tree`);
    }
    for (const p of f.pads ?? []) {
      const pad = { x0: p.x - PAD_W / 2, x1: p.x + PAD_W / 2, y0: 0, y1: PAD_H };
      bad(hit(a.box, pad), `${f.name}: ${a.label} sweeps into a pad`);
    }
    // And never down into the ground.
    bad(a.box.y0 < 1.3, `${f.name}: ${a.label} sweeps down to the ground`);
  }
  // Two movers (and their riders) never sweep into each other.
  moving.forEach((a, n) =>
    moving.slice(n + 1).forEach((b) => {
      if (a.mi === b.mi) return;
      bad(hit(a.box, b.box), `${f.name}: ${a.label} and ${b.label} sweep into each other`);
    }),
  );
  // Everything stays inside the fort's bounds, sweeps included.
  const bounds = fortBounds(f);
  for (const a of moving) {
    bad(a.box.x0 < bounds.minX - EPS, `${f.name}: ${a.label} outside the bounds (left)`);
    bad(a.box.x1 > bounds.maxX + EPS, `${f.name}: ${a.label} outside the bounds (right)`);
    bad(a.box.y1 > bounds.maxY + EPS, `${f.name}: ${a.label} outside the bounds (top)`);
  }
  bad(bounds.maxX - bounds.minX > MAX_FORT_W, `${f.name}: wider than ${MAX_FORT_W} m`);
  bad(bounds.maxY > MAX_FORT_H, `${f.name}: taller than ${MAX_FORT_H} m`);
  // Every goblin on a mover sits at least 0.2 m from the plank ends, with the plank under him.
  for (const r of riders) {
    if (r.kind !== 'goblin') continue;
    const g = f.goblins[r.index];
    const plank = f.blocks[ms[r.mover].block];
    const [left, right] = goblinSpan(g);
    bad(
      left - (plank.x - plank.w / 2) < 0.2 - EPS,
      `${f.name}: goblin ${r.index} too near the plank end`,
    );
    bad(
      plank.x + plank.w / 2 - right < 0.2 - EPS,
      `${f.name}: goblin ${r.index} too near the plank end`,
    );
    bad(
      Math.abs(goblinY(f, g) - goblinSize(g).h / 2 - (plank.y + plank.h / 2)) >= 5e-7,
      `${f.name}: goblin ${r.index} is not on the plank`,
    );
  }
  return out;
}

/** Low gravity zones: radius, place and height in range. */
export function zoneProblems(f: Fort): string[] {
  const { out, bad } = collector();
  for (const z of f.zones ?? []) {
    bad(z.r < ZONE_R_MIN || z.r > ZONE_R_MAX, `${f.name}: zone radius`);
    bad(z.x < ZONE_X_MIN || z.x + z.r > 8, `${f.name}: zone x`);
    bad(z.y - z.r < 0 || z.y + z.r > MAX_FORT_H + 2, `${f.name}: zone y`);
  }
  return out;
}

/** Portal rings: a in front of b, b in or behind the fort, and nothing within a rock's reach of a ring. */
export function portalProblems(f: Fort): string[] {
  const { out, bad } = collector();
  const clear = PORTAL_R + ROCK_R;
  f.portals?.forEach((p, n) => {
    const label = `${f.name} pair ${n}`;
    bad(p.a.x < PORTAL_X_MIN, `${label}: ring a too far forward`);
    bad(!(p.a.x < p.b.x), `${label}: ring a is not in front of ring b`);
    bad(p.b.x < fortBounds(f).minX, `${label}: ring b is not in or behind the fort`);
    for (const [name, c] of [
      ['a', p.a],
      ['b', p.b],
    ] as const) {
      bad(c.y < PORTAL_R + 0.2, `${label} ring ${name}: not above the ground`);
      for (const b of f.blocks) {
        bad(
          !(near(c.x, c.y, b.x - b.w / 2, b.x + b.w / 2, b.y - b.h / 2, b.y + b.h / 2) > clear),
          `${label} ring ${name}: block at ${b.x}, ${b.y}`,
        );
      }
      for (const g of f.goblins) {
        const size = goblinSize(g);
        const y = goblinY(f, g);
        const [left, right] = goblinSpan(g);
        bad(
          !(near(c.x, c.y, left, right, y - size.h / 2, y + size.h / 2) > clear),
          `${label} ring ${name}: goblin at ${g.x}`,
        );
      }
      for (const h of f.hooks ?? []) {
        bad(!(Math.hypot(c.x - h.x, c.y - h.y) > clear), `${label} ring ${name}: hook`);
      }
      for (const pad of f.pads ?? []) {
        bad(
          !(near(c.x, c.y, pad.x - PAD_W / 2, pad.x + PAD_W / 2, 0, PAD_H) > clear),
          `${label} ring ${name}: pad`,
        );
      }
      for (const r of f.ramps ?? []) {
        bad(
          !(near(c.x, c.y, r.x - r.w / 2, r.x + r.w / 2, r.y, r.y + r.h) > clear),
          `${label} ring ${name}: ramp`,
        );
      }
      for (const b of f.boulders ?? []) {
        bad(!(Math.hypot(c.x - b.x, c.y - b.y) > clear), `${label} ring ${name}: boulder`);
      }
      for (const z of f.zones ?? []) {
        bad(!(Math.hypot(c.x - z.x, c.y - z.y) > clear), `${label} ring ${name}: zone centre`);
      }
    }
  });
  return out;
}

/** Conveyor belts: valid, a stop at the downstream end, and clear of everything else. */
export function beltLayoutProblems(f: Fort): string[] {
  const { out, bad } = collector();
  for (const [n, belt] of (f.belts ?? []).entries()) {
    const label = `${f.name} belt ${n}`;
    const own = beltProblems(f, belt);
    out.push(...own.map((p) => `${label}: ${p}`));
    bad(belt.dir !== 'left' && belt.dir !== 'right', `${label}: direction`);
    bad(belt.w < 2, `${label}: width`);
    bad(!(belt.y > BELT_H + 0.5), `${label}: not above the ground`);
    if (own.length === 0) {
      // The stop is a block at least 0.4 tall at the downstream end, over the belt.
      const stop = f.blocks[beltStop(f, belt)];
      bad(stop.h < 0.4, `${label}: stop too low`);
      const sign = belt.dir === 'right' ? 1 : -1;
      bad(
        Math.abs(sign * (stop.x + (sign * stop.w) / 2) - sign * (belt.x + (sign * belt.w) / 2)) >=
          0.005,
        `${label}: stop not at the downstream end`,
      );
      // Everything on the belt starts touching: the fort is still at the start.
      bad(
        blocksOnBelt(f, belt).length + goblinsOnBelt(f, belt).length <= 1,
        `${label}: nothing rides it`,
      );
    }
    const x0 = belt.x - belt.w / 2;
    const x1 = belt.x + belt.w / 2;
    const y0 = belt.y - BELT_H;
    const y1 = belt.y;
    // Blocks may touch the belt (they stand on it) but never overlap it. A mover's sweep counts.
    f.blocks.forEach((b, i) => {
      const m = f.movers?.find((k) => k.block === i);
      const rx = m?.axis === 'x' ? m.range : 0;
      const ry = m?.axis === 'y' ? m.range : 0;
      // A mover's sweep keeps 0.3 m from the belt's ends: the stop must never be bumped.
      const gap = m ? 0.3 : 0;
      const overlapX =
        Math.min(b.x + b.w / 2 + rx + gap, x1) - Math.max(b.x - b.w / 2 - rx - gap, x0);
      const overlapY = Math.min(b.y + b.h / 2 + ry, y1) - Math.max(b.y - b.h / 2 - ry, y0);
      bad(overlapX > 1e-6 && overlapY > 1e-6, `${label}: block ${i} at ${b.x}, ${b.y} overlaps it`);
    });
    for (const h of f.hooks ?? []) {
      bad(!(near(h.x, h.y, x0, x1, y0, y1) > HOOK_TRUNK_W), `${label}: hook`);
    }
    for (const p of f.pads ?? []) {
      bad(!(near(p.x, 0.2, x0, x1, y0, y1) > PAD_W / 2), `${label}: pad`);
    }
    for (const r of f.ramps ?? []) {
      const lo = Math.max(r.x - r.w / 2, x0);
      const hi = Math.min(r.x + r.w / 2, x1);
      bad(hi - lo > 0 && Math.min(r.y + r.h, y1) > Math.max(r.y, y0), `${label}: ramp`);
    }
    for (const bd of f.boulders ?? []) {
      bad(!(near(bd.x, bd.y, x0, x1, y0, y1) > BOULDER_R), `${label}: boulder`);
    }
    for (const pair of f.portals ?? []) {
      for (const c of [pair.a, pair.b]) {
        bad(!(near(c.x, c.y, x0, x1, y0, y1) > PORTAL_R + ROCK_R), `${label}: portal ring`);
      }
    }
    // No goblin stands anywhere under a belt (he would be put on it), unless he rides it.
    const riders = new Set(goblinsOnBelt(f, belt));
    f.goblins.forEach((g, i) => {
      if (g.kind === 'balloon' || riders.has(i)) return;
      if (Math.abs(g.x - belt.x) >= belt.w / 2) return;
      bad(
        goblinY(f, g) - goblinSize(g).h / 2 < y1 - 1e-6,
        `${label}: goblin ${i} at ${g.x} stands under the belt`,
      );
    });
  }
  return out;
}

type Pt = { x: number; y: number };
type Box4 = { x0: number; x1: number; y0: number; y1: number };

/** Whether a convex polygon (the log) and an axis-aligned box overlap (separating axis test). */
function polyHitsBox(poly: Pt[], box: Box4): boolean {
  const boxPts = [
    { x: box.x0, y: box.y0 },
    { x: box.x1, y: box.y0 },
    { x: box.x1, y: box.y1 },
    { x: box.x0, y: box.y1 },
  ];
  const axes: Pt[] = [
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    ...[0, 1].map((k) => {
      const a = poly[k];
      const b = poly[k + 1];
      return { x: -(b.y - a.y), y: b.x - a.x };
    }),
  ];
  return axes.every((ax) => {
    const range = (pts: Pt[]) => {
      const d = pts.map((p) => p.x * ax.x + p.y * ax.y);
      return [Math.min(...d), Math.max(...d)] as const;
    };
    const [a0, a1] = range(poly);
    const [b0, b1] = range(boxPts);
    return a1 > b0 && b1 > a0;
  });
}

/** Everything a swinging log must keep clear of, as boxes grown by `PENDULUM_CLEAR`. */
function pendulumObstacles(f: Fort): { what: string; box: Box4 }[] {
  const g = PENDULUM_CLEAR;
  const grow = (what: string, x0: number, x1: number, y0: number, y1: number) => ({
    what,
    box: { x0: x0 - g, x1: x1 + g, y0: y0 - g, y1: y1 + g },
  });
  const out: { what: string; box: Box4 }[] = [];
  f.blocks.forEach((b, i) => {
    const m = f.movers?.find((k) => k.block === i);
    const rx = m?.axis === 'x' ? m.range : 0;
    const ry = m?.axis === 'y' ? m.range : 0;
    out.push(
      grow(
        `block ${i}`,
        b.x - b.w / 2 - rx,
        b.x + b.w / 2 + rx,
        b.y - b.h / 2 - ry,
        b.y + b.h / 2 + ry,
      ),
    );
  });
  f.goblins.forEach((gb, i) => {
    const size = goblinSize(gb);
    const y = goblinY(f, gb);
    const [left, right] = goblinSpan(gb);
    const top = gb.kind === 'balloon' ? y + BALLOON_UP + BALLOON_R : y + size.h / 2;
    out.push(grow(`goblin ${i}`, left, right, y - size.h / 2, top));
  });
  (f.pads ?? []).forEach((p, i) =>
    out.push(grow(`pad ${i}`, p.x - PAD_W / 2, p.x + PAD_W / 2, 0, PAD_H)),
  );
  (f.ramps ?? []).forEach((r, i) =>
    out.push(grow(`ramp ${i}`, r.x - r.w / 2, r.x + r.w / 2, r.y, r.y + r.h)),
  );
  (f.boulders ?? []).forEach((b, i) =>
    out.push(
      grow(`boulder ${i}`, b.x - BOULDER_R, b.x + BOULDER_R, b.y - BOULDER_R, b.y + BOULDER_R),
    ),
  );
  (f.belts ?? []).forEach((b, i) =>
    out.push(grow(`belt ${i}`, b.x - b.w / 2, b.x + b.w / 2, b.y - BELT_H, b.y)),
  );
  (f.portals ?? []).forEach((p, i) =>
    [p.a, p.b].forEach((c) =>
      out.push(grow(`portal ${i}`, c.x - PORTAL_R, c.x + PORTAL_R, c.y - PORTAL_R, c.y + PORTAL_R)),
    ),
  );
  return out;
}

/**
 * Swinging logs: valid numbers, the pivot in reach, and over the whole swing (32 angles) the log
 * clears every block, goblin, pad, ramp, boulder, belt, portal ring, the ground and the other logs
 * by `PENDULUM_CLEAR`, and stays inside the 12 m box.
 */
export function pendulumProblems(f: Fort): string[] {
  const { out, bad } = collector();
  const list: PendulumSpec[] = f.pendulums ?? [];
  const obstacles = list.length > 0 ? pendulumObstacles(f) : [];
  const angles = (s: PendulumSpec) => Array.from({ length: 33 }, (_, k) => (-1 + k / 16) * s.amp);
  list.forEach((s, n) => {
    const label = `${f.name} pendulum ${n}`;
    bad(s.length < PENDULUM_LEN_MIN || s.length > PENDULUM_LEN_MAX, `${label}: rope length`);
    bad(!(s.amp > 0) || s.amp > PENDULUM_AMP_MAX, `${label}: amplitude`);
    bad(s.period < PENDULUM_PERIOD_MIN || s.period > PENDULUM_PERIOD_MAX, `${label}: period`);
    bad(s.pivot.x < PENDULUM_X_MIN, `${label}: pivot too far forward`);
    bad(s.pivot.y > PENDULUM_PIVOT_MAX_Y, `${label}: pivot too high`);
    bad((s.phase ?? 0) < 0 || (s.phase ?? 0) >= 1, `${label}: phase`);
    const reported = new Set<string>();
    for (const a of angles(s)) {
      const poly = logCorners(s, a);
      bad(
        poly.some((p) => p.y < PENDULUM_CLEAR) && !reported.has('ground'),
        `${label}: touches the ground`,
      );
      if (poly.some((p) => p.y < PENDULUM_CLEAR)) reported.add('ground');
      for (const o of obstacles) {
        if (reported.has(o.what) || !polyHitsBox(poly, o.box)) continue;
        reported.add(o.what);
        out.push(`${label}: hits ${o.what}`);
      }
      bad(
        poly.some((p) => p.y > MAX_FORT_H + 2) && !reported.has('top'),
        `${label}: above the box`,
      );
    }
  });
  // Two logs never meet (any two angles).
  list.forEach((s, i) =>
    list.slice(i + 1).forEach((u, k) => {
      const hit = angles(s).some((a) =>
        angles(u).some((b) => {
          const pa = logCorners(s, a);
          const pb = logCorners(u, b);
          const box = {
            x0: Math.min(...pb.map((p) => p.x)) - PENDULUM_CLEAR,
            x1: Math.max(...pb.map((p) => p.x)) + PENDULUM_CLEAR,
            y0: Math.min(...pb.map((p) => p.y)) - PENDULUM_CLEAR,
            y1: Math.max(...pb.map((p) => p.y)) + PENDULUM_CLEAR,
          };
          return polyHitsBox(pa, box);
        }),
      );
      bad(hit, `${f.name}: pendulums ${i} and ${i + 1 + k} can meet`);
    }),
  );
  return out;
}

/** Every layout check, by name. */
export const LAYOUT_CHECKS: Record<string, (fort: Fort) => string[]> = {
  thickness: thicknessProblems,
  resting: restingProblems,
  ropes: ropeProblems,
  overlap: overlapProblems,
  goblins: goblinProblems,
  balloons: balloonProblems,
  pads: padProblems,
  ramps: rampBoulderProblems,
  size: sizeProblems,
  movers: moverProblems,
  zones: zoneProblems,
  portals: portalProblems,
  belts: beltLayoutProblems,
  pendulums: pendulumProblems,
};

/** Everything wrong with a fort's layout (empty when it passes every check). */
export const layoutProblems = (fort: Fort): string[] =>
  Object.values(LAYOUT_CHECKS).flatMap((check) => check(fort));
