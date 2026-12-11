/** World 11, Jungle Temple: forts 101 to 110 (the tenth, the Jungle King's Temple, is the last fort). */
import { CHOCK, type BoulderSpec, type RampSpec } from './boulders';
import { column } from './fort-column';
import type { BlockKind, BlockSpec, Fort, GoblinSpec } from './forts';
import { bridge, CandyParts, pane } from './forts-candy';
import { frame, keep, perch, sturdyFrame, tower } from './forts-moon';

const round = (n: number) => Math.round(n * 1000) / 1000;
const stone: BlockKind = 'stone';

/** The flat top of a ramp's high end: a boulder rests on it (see `boulders.ts`). */
const RAMP_FLAT_W = 1.2;

/** Parts, and rolling boulders and the stone ramps they roll down. */
export class JungleParts extends CandyParts {
  boulders: BoulderSpec[] = [];
  ramps: RampSpec[] = [];

  /** A ramp on the ground sloping down to the right (toward the fort), `x` its middle. */
  ramp(x: number, w: number, h: number, dir: 'left' | 'right' = 'right'): RampSpec {
    const r: RampSpec = { x, y: 0, w, h, dir };
    this.ramps.push(r);
    return r;
  }

  /** A boulder on a block's flat top (its centre `x`, the block top `top`). */
  boulder(x: number, top: number): void {
    this.boulders.push({ x, y: round(top + 0.5) });
  }

  /**
   * A boulder at the head of a ramp that slopes down to the right: on its flat top, held by a small
   * wood chock on its downhill side.
   */
  headBoulder(r: RampSpec): void {
    const left = r.x - r.w / 2;
    this.boulder(round(left + 0.5), r.h);
    this.add([
      {
        kind: 'wood',
        x: round(left + RAMP_FLAT_W - CHOCK / 2),
        y: round(r.h + CHOCK / 2),
        w: CHOCK,
        h: CHOCK,
      },
    ]);
  }

  override fort(name: string, goblins: GoblinSpec[]): Fort {
    const fort = super.fort(name, goblins);
    return {
      ...fort,
      ...(this.boulders.length ? { boulders: this.boulders } : {}),
      ...(this.ramps.length ? { ramps: this.ramps } : {}),
    };
  }
}

/** The whole fort moved sideways by `dx` (a small nudge that was found with the audit). */
export const shifted = (fort: Fort, dx: number): Fort => {
  if (dx === 0) return fort;
  const mv = <T extends { x: number }>(o: T): T => ({ ...o, x: round(o.x + dx) });
  return {
    ...fort,
    blocks: fort.blocks.map(mv),
    goblins: fort.goblins.map(mv),
    ...(fort.hooks ? { hooks: fort.hooks.map(mv) } : {}),
    ...(fort.pads ? { pads: fort.pads.map(mv) } : {}),
    ...(fort.boulders ? { boulders: fort.boulders.map(mv) } : {}),
    ...(fort.ramps ? { ramps: fort.ramps.map(mv) } : {}),
  };
};

/** A stepped tower: sturdy frames of the given widths one on top of the next, each `h` tall. */
const zig = (
  x: number,
  widths: number[],
  h: number,
  post: BlockKind = stone,
  plank: BlockKind = stone,
): BlockSpec[] => widths.flatMap((w, n) => sturdyFrame(x, w, round(n * (h + 0.2)), h, post, plank));

/** Where goblins stand on a stepped tower: a ledge each side of every tier but the top, and the top. */
const zigSpots = (x: number, widths: number[]): number[] => [
  ...widths.slice(0, -1).flatMap((w, n) => {
    const off = (w / 2 + widths[n + 1] / 2) / 2;
    return [round(x - off), round(x + off)];
  }),
  x,
];

/** Each fort's nudge sideways (m), found with the audit (a different one is just another roll). */
const SHIFT = [0, 0.1, -0.4, 0.3, -0.1, 0.2, -0.2, -0.2, 0.5, -0.3];

export const JUNGLE_FORTS: Fort[] = (() => {
  // 101: a warm-up: a vine hut of wood and stone with five goblins.
  const hut = new JungleParts();
  hut.add(tower(-4.2, 2.0, [1.8, 1.8], 'wood', 'wood'));
  hut.add(frame(-0.6, 2.0, 0, 2.2, stone, 'wood'));
  hut.add(perch(3.0, 3.4, 1.8, stone, 'wood'));
  hut.add(perch(5.4, 2.6, 1.6, stone, 'wood'));

  // 102: the first boulder, at the head of a ramp, rolls down into a goblin tower.
  const rolling = new JungleParts();
  rolling.headBoulder(rolling.ramp(-3.7, 4.0, 1.5));
  rolling.add(zig(1.9, [4.4, 2.6], 1.8));
  rolling.add(perch(5.5, 3.2, 1.4, stone, 'wood'));

  // 103: tall thin posts with balloons between them.
  const parrot = new JungleParts();
  parrot.add(keep(-4.6, 1.4, [2.2, 2.2], stone, 'wood'));
  parrot.add(perch(-2.2, 6.4, 1.4, stone, 'wood'));
  parrot.add(keep(0.2, 1.4, [2.2, 2.2, 1.6], stone, 'wood'));
  parrot.add(perch(2.6, 7.0, 1.4, stone, 'wood'));
  parrot.add(perch(5.0, 5.4, 1.4, stone, 'wood'));

  // 105: a tall tower, 11 m, with shield goblins on perches round it.
  const monkey = new JungleParts();
  monkey.add(perch(-4.4, 3.4, 1.8, stone, 'wood'));
  monkey.add(keep(-1.6, 1.8, [2.0, 2.0, 2.0, 2.0, 2.0], stone, 'wood'));
  monkey.add(perch(1.8, 4.8, 1.8, stone, 'wood'));
  monkey.add(perch(4.0, 2.6, 1.6, stone, 'wood'));
  monkey.add(perch(5.8, 4.0, 1.4, stone, 'wood'));

  // 106: stepped stone, a goblin on each step, and a ramp in front.
  const idol = new JungleParts();
  idol.ramp(-4.95, 2.3, 0.7, 'left');
  [1.6, 2.6, 3.6, 4.6, 5.6].forEach((h, n) =>
    idol.add(perch(-2.6 + n * 1.9, h, 1.7, stone, n % 2 ? 'wood' : stone)),
  );

  // 107: two boulders and two ramps: each rolls into its own goblins.
  const run = new JungleParts();
  run.headBoulder(run.ramp(-4.5, 3.0, 0.9));
  run.add(tower(-2.0, 1.2, [2.0, 2.0], stone, 'wood'));
  run.headBoulder(run.ramp(0.7, 3.0, 1.1));
  run.add(perch(3.4, 3.2, 1.6, stone, 'wood'));
  run.add(perch(5.2, 2.4, 1.6, stone, 'wood'));

  // 108: glass and jelly, a goblin on a sliding platform.
  const shrine = new JungleParts();
  shrine.add(pane(-5.0, 2.8));
  shrine.add(perch(-3.6, 2.6, 1.8, stone, 'wood'));
  shrine.add(column(-1.6, 1.2, [['jelly', 1.2]]));
  shrine.mover(0.6, 4.4, 1.8, 'x', 1.0, 6);
  shrine.add(pane(2.0, 2.8));
  shrine.add(perch(3.4, 3.4, 1.8, stone, 'wood'));
  shrine.add(perch(5.4, 2.6, 1.6, stone, 'wood'));

  // 104: a rope bridge between two towers, a boulder on a ledge above it.
  const waterfall = bridge(
    'Waterfall Bridge',
    (x) => [
      ...sturdyFrame(x, 2.4, 0, 1.7, stone, stone),
      ...sturdyFrame(x, 2.4, 1.9, 1.7, stone, stone),
      ...sturdyFrame(x, 2.4, 3.8, 1.7, stone, 'wood'),
    ],
    (x) => [
      ...sturdyFrame(x, 2.4, 0, 1.7, stone, stone),
      ...sturdyFrame(x, 2.4, 1.9, 1.7, stone, stone),
      ...sturdyFrame(x, 2.4, 3.8, 1.7, stone, 'wood'),
    ],
    [
      { x: -2.75, kind: 'helmet' },
      { x: -1.65, kind: 'helmet' },
      { x: -0.55, kind: 'helmet' },
      { x: 0.45, kind: 'helmet' },
      { x: 1.65, kind: 'helmet' },
      { x: 2.75, kind: 'helmet' },
      { x: 4.1, kind: 'shield' },
      { x: -3.4, kind: 'balloon', y: 9.4 },
      { x: 3.4, kind: 'balloon', y: 8.8 },
    ],
    (p) => {
      const j = p as JungleParts;
      // The ledge: a stone post and a slab over the left tower's outer end.
      j.add(column(-4.4, 0.4, [[stone, 1.4]], 5.7));
      j.add(column(-4.4, 1.2, [[stone, 0.3]], 7.1));
      j.boulder(-4.4, 7.4);
    },
    () => new JungleParts(),
  );

  // 109: the lost city gate: every element. A little ramp and a pad under the bridge, a TNT crate
  // beside them, a boulder at the ramp's head, jelly posts in a tower.
  const gate = bridge(
    'Lost City Gate',
    (x) => [
      ...sturdyFrame(x, 2.4, 0, 1.7, stone, stone),
      ...sturdyFrame(x, 2.4, 1.9, 1.7, 'glass', stone),
      ...sturdyFrame(x, 2.4, 3.8, 1.7, stone, 'wood'),
    ],
    (x) => [
      ...sturdyFrame(x, 2.4, 0, 1.7, stone, stone),
      ...sturdyFrame(x, 2.4, 1.9, 1.7, 'ice', stone),
      ...sturdyFrame(x, 2.4, 3.8, 1.7, 'jelly', 'wood'),
    ],
    [
      { x: -4.0, kind: 'shield' },
      { x: -2.75, kind: 'helmet' },
      { x: -1.65, kind: 'helmet' },
      { x: 0.55, kind: 'helmet' },
      { x: 2.75, kind: 'helmet' },
      { x: 4.1, kind: 'shield' },
      { x: -3.5, kind: 'balloon', y: 9.8 },
      { x: 3.5, kind: 'balloon', y: 8.4 },
    ],
    (p) => {
      const j = p as JungleParts;
      j.headBoulder(j.ramp(-1.3, 1.9, 0.4));
      j.pad(0.45);
      j.add(column(1.75, 1, [['tnt', 1]]));
      j.mover(0.4, 7.4, 2.0, 'x', 1.2, 6);
    },
    () => new JungleParts(),
  );

  // 110: the Jungle King's Temple: a stepped temple, the King on top.
  const temple = new JungleParts();
  temple.add(frame(0, 6.0, 0, 1.8, stone, stone));
  temple.add(column(0, 0.4, [['jelly', 1.8]]));
  temple.add(sturdyFrame(0, 4.2, 2.0, 1.8, 'ice', stone));
  temple.add(sturdyFrame(0, 2.2, 4.0, 1.8, 'glass', 'wood'));
  temple.boulder(-1.6, 4.0);
  temple.headBoulder(temple.ramp(-4.6, 3.2, 1.1));
  temple.pad(4.1);
  temple.add(column(5.3, 1, [['tnt', 1]]));
  temple.mover(4.4, 4.4, 1.6, 'x', 0.5, 6);

  return [
    hut.fort('Vine Hut', [
      { x: -4.2, kind: 'helmet' },
      { x: -0.6, kind: 'helmet' },
      { x: 3.0, kind: 'helmet' },
      { x: 5.4, kind: 'helmet' },
      { x: -2.4, kind: 'balloon', y: 6.0 },
    ]),
    rolling.fort('Rolling Stone', [
      ...zigSpots(1.9, [4.4, 2.6]).map((x): GoblinSpec => ({ x, kind: 'helmet' })),
      { x: 5.5, kind: 'helmet' },
      { x: 0.0, kind: 'balloon', y: 7.8 },
      { x: 3.6, kind: 'balloon', y: 8.6 },
    ]),
    parrot.fort('Parrot Perch', [
      { x: -4.6, kind: 'helmet' },
      { x: -2.2, kind: 'helmet' },
      { x: 0.2, kind: 'helmet' },
      { x: 2.6, kind: 'helmet' },
      { x: 5.0, kind: 'helmet' },
      { x: -3.4, kind: 'balloon', y: 8.8 },
      { x: 1.4, kind: 'balloon', y: 9.6 },
      { x: 3.8, kind: 'balloon', y: 8.6 },
    ]),
    waterfall,
    monkey.fort('Monkey Tower', [
      { x: -4.4, kind: 'helmet' },
      { x: -1.6, kind: 'helmet' },
      { x: 1.8, kind: 'shield' },
      { x: 4.0, kind: 'helmet' },
      { x: 5.8, kind: 'shield' },
      { x: -3.0, kind: 'balloon', y: 7.2 },
      { x: 3.0, kind: 'balloon', y: 8.6 },
    ]),
    idol.fort('Idol Steps', [
      { x: -2.6, kind: 'helmet' },
      { x: -0.7, kind: 'helmet' },
      { x: 1.2, kind: 'helmet' },
      { x: 3.1, kind: 'helmet' },
      { x: 5.0, kind: 'helmet' },
      { x: -1.6, kind: 'balloon', y: 7.8 },
      { x: 0.2, kind: 'balloon', y: 9.4 },
      { x: 4.0, kind: 'balloon', y: 9.8 },
    ]),
    run.fort('Boulder Run', [
      { x: -2.0, kind: 'helmet' },
      { x: 3.4, kind: 'helmet' },
      { x: 5.2, kind: 'helmet' },
      { x: 1.4, kind: 'balloon', y: 6.0 },
      { x: 4.4, kind: 'balloon', y: 6.4 },
      { x: -4.0, kind: 'balloon', y: 5.4 },
    ]),
    shrine.fort('Serpent Shrine', [
      { x: -3.6, kind: 'helmet' },
      { x: 0.6, kind: 'helmet' },
      { x: 3.4, kind: 'helmet' },
      { x: 5.4, kind: 'helmet' },
      { x: -1.6, kind: 'balloon', y: 5.4 },
      { x: 2.0, kind: 'balloon', y: 7.0 },
      { x: 4.4, kind: 'balloon', y: 7.2 },
    ]),
    gate,
    temple.fort("Jungle King's Temple", [
      { x: 0, kind: 'king' },
      { x: 1.55, kind: 'helmet' },
      { x: -2.55, kind: 'helmet' },
      { x: 2.65, kind: 'helmet' },
      { x: 4.4, kind: 'shield' },
      { x: 0.2, kind: 'balloon', y: 9.0 },
      { x: -3.0, kind: 'balloon', y: 7.4 },
    ]),
  ].map((fort, n) => shifted(fort, SHIFT[n]));
})();

export type { BlockSpec };
