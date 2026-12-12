/** World 13, Robot Factory: forts 121 to 130 (the tenth, the Robo-King's Assembly Line, is the last fort). */
import { column } from './fort-column';
import type { BeltSpec } from './belts';
import type { BlockKind, Fort, GoblinKind, GoblinSpec } from './forts';
import { bridge, pane } from './forts-candy';
import { HauntedParts } from './forts-haunted';
import { frame, keep, perch, sturdyFrame, tower } from './forts-moon';

const round = (n: number) => Math.round(n * 1000) / 1000;
const stone: BlockKind = 'stone';

/** What rides a belt, upstream of the stop: a goblin (of a kind) or a block. */
export type Rider = { goblin: GoblinKind | 'plain' } | { block: BlockKind; w: number; h: number };

/** Parts, and conveyor belts with their stops and what rides them. */
export class FactoryParts extends HauntedParts {
  belts: BeltSpec[] = [];
  riders: GoblinSpec[] = [];

  /**
   * A belt of length `w` whose top-centre is (x, y), carrying toward `dir`. At its downstream end
   * stands the stop (wood, 0.4 x 0.8 unless given), and each rider after it, upstream, pressed
   * against the one before.
   */
  belt(
    x: number,
    y: number,
    w: number,
    dir: 'left' | 'right',
    row: Rider[],
    stop: { kind?: BlockKind; w?: number; h?: number } = {},
  ): void {
    this.belts.push({ x, y, w, dir });
    const sign = dir === 'right' ? 1 : -1;
    const stopW = stop.w ?? 0.4;
    const stopH = stop.h ?? 0.8;
    let edge = x + sign * (w / 2); // the downstream edge of what is placed next
    const place = (width: number) => {
      const centre = round(edge - sign * (width / 2));
      edge = round(edge - sign * width);
      return centre;
    };
    this.add(column(place(stopW), stopW, [[stop.kind ?? 'wood', stopH]], y));
    for (const r of row) {
      if ('block' in r) {
        this.add(column(place(r.w), r.w, [[r.block, r.h]], y));
      } else {
        const spec: GoblinSpec = r.goblin === 'plain' ? { x: 0 } : { x: 0, kind: r.goblin };
        // KING_W, KING_H, GOBLIN_W and GOBLIN_H (forts.ts is not loaded yet).
        const size = r.goblin === 'king' ? { w: 1.1, h: 1.4 } : { w: 0.7, h: 0.9 };
        spec.x = place(size.w);
        spec.y = round(y + size.h / 2);
        this.riders.push(spec);
      }
    }
  }

  override fort(name: string, goblins: GoblinSpec[]): Fort {
    const fort = super.fort(name, [...goblins, ...this.riders]);
    return this.belts.length ? { ...fort, belts: this.belts } : fort;
  }
}

const plain: Rider = { goblin: 'plain' };
const helmet: Rider = { goblin: 'helmet' };
const crate = (w = 0.5, h = 0.5, block: BlockKind = 'wood'): Rider => ({ block, w, h });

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
    ...(fort.zones ? { zones: fort.zones.map(mv) } : {}),
    ...(fort.portals ? { portals: fort.portals.map((p) => ({ a: mv(p.a), b: mv(p.b) })) } : {}),
    ...(fort.belts ? { belts: fort.belts.map(mv) } : {}),
  };
};

/** Each fort's nudge sideways (m), found with the audit (a different one is just another roll). */
const SHIFT = [0.2, 0.2, -0.2, 0.3, 0.2, 0.4, -0.9, -0.4, 0.9, -0.3];

/** Each fort's balloon goblins moved up or down (m), found the same way. */
const RAISE = [-1.2, 0, 0.3, -0.3, 0.3, 0.6, 0.6, 0.6, 1.2, -0.6];

export const FACTORY_FORTS: Fort[] = (() => {
  // 121: a warm-up: a scrap shed of stone and wood, five goblins.
  const shed = new FactoryParts();
  shed.add(tower(-4.2, 2.0, [1.8, 1.8], stone, 'wood'));
  shed.add(frame(-0.6, 2.0, 0, 2.2, stone, 'wood'));
  shed.add(perch(3.0, 3.4, 1.8, stone, 'wood'));
  shed.add(perch(5.4, 2.6, 1.6, stone, 'wood'));

  // 122: the first belt: two goblins ride against one stop at the edge of a drop.
  const bay = new FactoryParts();
  bay.add(perch(-5.2, 3.4, 1.4, stone, 'wood'));
  bay.add(perch(-3.0, 4.6, 1.4, stone, 'wood'));
  bay.add(perch(-0.8, 3.2, 1.4, stone, 'wood'));
  bay.add(perch(1.4, 4.4, 1.4, stone, 'wood'));
  bay.belt(4.8, 3.0, 2.6, 'right', [plain, helmet]);

  // 123: a tall gear tower, helmets on perches round it, and balloons.
  const gears = new FactoryParts();
  gears.add(keep(0.0, 1.8, [2.0, 2.0, 2.0, 2.0, 2.0], stone, 'wood'));
  gears.add(perch(-5.0, 3.0, 1.4, stone, 'wood'));
  gears.add(perch(-3.0, 5.0, 1.6, stone, 'wood'));
  gears.add(perch(3.0, 4.0, 1.6, stone, 'wood'));
  gears.add(perch(5.0, 2.6, 1.4, stone, 'wood'));

  // 124: a rope bridge between two towers with a belt of crates running under it.
  const steam = bridge(
    'Steam Bridge',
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
      { x: -4.2, kind: 'shield' },
      { x: -1.65, kind: 'helmet' },
      { x: -0.55, kind: 'helmet' },
      { x: 0.55, kind: 'helmet' },
      { x: 1.65, kind: 'helmet' },
      { x: 4.1, kind: 'shield' },
      { x: -3.4, kind: 'balloon', y: 9.4 },
      { x: 3.4, kind: 'balloon', y: 8.8 },
    ],
    (p) => {
      (p as FactoryParts).belt(0, 1.1, 3.4, 'right', [crate(), crate(), crate(0.5, 0.8)]);
    },
    () => new FactoryParts(),
  );

  // 125: spring pads in front, a belt of goblins high up behind them.
  const springs = new FactoryParts();
  springs.pad(-5.0);
  springs.pad(-3.0);
  springs.add(perch(-1.4, 4.2, 1.4, stone, 'wood'));
  springs.add(perch(0.6, 3.0, 1.4, stone, 'wood'));
  springs.add(column(1.6, 1, [['tnt', 1]]));
  springs.add(perch(2.6, 4.8, 1.2, stone, 'wood'));
  springs.belt(4.8, 3.8, 2.4, 'right', [plain, helmet]);

  // 126: two belts one over the other, running opposite ways.
  const line = new FactoryParts();
  line.belt(0.8, 2.6, 4.4, 'right', [helmet, helmet]);
  line.belt(-1.9, 5.6, 3.0, 'left', [plain, helmet, crate()]);
  line.add(perch(-5.0, 3.6, 1.6, stone, 'wood'));
  line.add(perch(4.1, 4.6, 1.2, stone, 'wood'));
  line.add(perch(5.6, 3.0, 1.2, stone, 'wood'));

  // 127: a stone and glass vault, shields, a portal pair.
  const vault = new FactoryParts();
  vault.add(pane(-5.2, 2.8));
  vault.add(perch(-3.8, 2.6, 1.8, stone, 'wood'));
  vault.add(pane(-2.4, 3.2));
  vault.add(perch(-1.0, 3.8, 1.8, stone, 'wood'));
  vault.add(pane(0.4, 3.0));
  vault.add(perch(1.8, 3.0, 1.8, stone, 'wood'));
  vault.add(pane(3.2, 2.8));
  vault.add(perch(4.6, 2.4, 1.6, stone, 'wood'));
  vault.portal(-6.8, 7.4, 1.0, 9.6);

  // 128: hanging platforms and a boulder.
  const crane = new FactoryParts();
  crane.platform(-2.4, 3.2, 2.4, 'stone', crane.hook(-5.4, 5.7), crane.hook(0.6, 5.7));
  crane.platform(3.2, 5.6, 2.4, 'wood', crane.hook(0.6, 7.8), crane.hook(5.8, 7.8));
  crane.add(perch(-4.4, 2.6, 1.2, stone, 'wood'));
  crane.add(perch(-0.4, 4.4, 1.2, stone, 'wood'));
  crane.add(perch(5.1, 2.8, 1.0, stone, 'wood'));
  crane.add(perch(3.2, 3.4, 1.6, stone, 'wood'));
  crane.boulder(3.2, 3.6);

  // 129: the factory floor: every element, a belt over the bridge.
  const floor = bridge(
    'Factory Floor',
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
      { x: -1.65, kind: 'helmet' },
      { x: 0.55, kind: 'helmet' },
      { x: 2.75, kind: 'helmet' },
      { x: 4.1, kind: 'shield' },
      { x: -5.4, kind: 'balloon', y: 9.0 },
      { x: 3.5, kind: 'balloon', y: 8.4 },
    ],
    (p) => {
      const h = p as FactoryParts;
      h.headBoulder(h.ramp(-1.3, 1.9, 0.4));
      h.pad(0.45);
      h.add(column(1.75, 1, [['tnt', 1]]));
      h.mover(1.0, 7.4, 2.0, 'x', 1.2, 6);
      h.portal(-7.0, 8.0, 5.0, 10.4);
      h.zone(-6.2, 3.5, 2.5);
      h.belt(-3.5, 7.2, 3.0, 'right', [plain, helmet]);
    },
    () => new FactoryParts(),
  );

  // 130: the Robo-King's Assembly Line: a stepped tower, the King rides a belt on top against a stop.
  const robo = new FactoryParts();
  robo.add(frame(0, 6.0, 0, 1.8, stone, stone));
  robo.add(column(0, 0.4, [['jelly', 1.8]]));
  robo.add(sturdyFrame(0, 4.2, 2.0, 1.8, 'ice', stone));
  robo.add(sturdyFrame(0, 2.2, 4.0, 1.8, 'glass', 'wood'));
  robo.belt(0, 6.3, 2.4, 'right', [{ goblin: 'king' }, helmet]);
  robo.boulder(-1.6, 4.0);
  robo.headBoulder(robo.ramp(-4.6, 3.2, 1.1));
  robo.pad(4.1);
  robo.add(column(5.3, 1, [['tnt', 1]]));
  robo.mover(4.4, 4.4, 1.6, 'x', 0.5, 6);
  robo.portal(-7.0, 7.5, 0.2, 9.8);
  robo.portal(-6.2, 4.4, 6.6, 7.8);

  return [
    shed.fort('Scrap Shed', [
      { x: -4.2, kind: 'helmet' },
      { x: -0.6, kind: 'helmet' },
      { x: 3.0, kind: 'helmet' },
      { x: 5.4, kind: 'helmet' },
      { x: -2.2, kind: 'balloon', y: 6.0 },
    ]),
    bay.fort('Belt Bay', [
      { x: -5.2, kind: 'helmet' },
      { x: -3.0, kind: 'helmet' },
      { x: -0.8, kind: 'helmet' },
      { x: 1.4, kind: 'helmet' },
      { x: -4.7, kind: 'balloon', y: 8.0 },
      { x: -0.3, kind: 'balloon', y: 7.6 },
      { x: 1.9, kind: 'balloon', y: 8.8 },
    ]),
    gears.fort('Gear Tower', [
      { x: 0.0, kind: 'helmet' },
      { x: -5.0, kind: 'helmet' },
      { x: -3.0, kind: 'helmet' },
      { x: 3.0, kind: 'helmet' },
      { x: 5.0, kind: 'helmet' },
      { x: -4.0, kind: 'balloon', y: 8.4 },
      { x: 1.6, kind: 'balloon', y: 9.6 },
      { x: 4.0, kind: 'balloon', y: 7.8 },
    ]),
    steam,
    springs.fort('Spring Works', [
      { x: -1.4, kind: 'helmet' },
      { x: 0.6, kind: 'helmet' },
      { x: 2.6, kind: 'helmet' },
      { x: -0.9, kind: 'balloon', y: 7.4 },
      { x: 0.2, kind: 'balloon', y: 8.4 },
      { x: 3.0, kind: 'balloon', y: 8.6 },
    ]),
    line.fort('Assembly Line', [
      { x: -5.0, kind: 'helmet' },
      { x: 4.1, kind: 'helmet' },
      { x: 5.6, kind: 'helmet' },
      { x: -4.5, kind: 'balloon', y: 8.4 },
      { x: 4.5, kind: 'balloon', y: 8.2 },
    ]),
    vault.fort('Bolt Vault', [
      { x: -3.8, kind: 'shield' },
      { x: -1.0, kind: 'shield' },
      { x: 1.8, kind: 'helmet' },
      { x: 4.6, kind: 'helmet' },
      { x: -3.2, kind: 'balloon', y: 6.8 },
      { x: -0.5, kind: 'balloon', y: 7.4 },
      { x: 2.3, kind: 'balloon', y: 6.2 },
      { x: 5.0, kind: 'balloon', y: 7.8 },
    ]),
    crane.fort('Crane Yard', [
      { x: -2.4, kind: 'helmet' },
      { x: 3.2, kind: 'helmet' },
      { x: -4.4, kind: 'helmet' },
      { x: -0.4, kind: 'helmet' },
      { x: 5.1, kind: 'helmet' },
      { x: -4.0, kind: 'balloon', y: 8.0 },
      { x: -0.1, kind: 'balloon', y: 8.6 },
      { x: 4.8, kind: 'balloon', y: 8.0 },
    ]),
    floor,
    robo.fort("Robo-King's Assembly Line", [
      { x: -2.55, kind: 'helmet' },
      { x: 1.55, kind: 'helmet' },
      { x: 4.4, kind: 'shield' },
      { x: -1.6, kind: 'balloon', y: 8.4 },
      { x: 2.6, kind: 'balloon', y: 9.4 },
    ]),
  ]
    .map((fort, n) => shifted(fort, SHIFT[n]))
    .map((fort, n) =>
      RAISE[n] === 0
        ? fort
        : {
            ...fort,
            goblins: fort.goblins.map((g) =>
              g.kind === 'balloon' ? { ...g, y: round(g.y! + RAISE[n]) } : g,
            ),
          },
    );
})();
