/** World 12, Haunted Castle: forts 111 to 120 (the tenth, the Ghost King's Tower, is the last fort). */
import { column } from './fort-column';
import type { BlockKind, Fort, GoblinSpec, ZoneSpec } from './forts';
import { bridge, pane } from './forts-candy';
import { JungleParts } from './forts-jungle';
import { keep, perch, sturdyFrame, tower, frame } from './forts-moon';
import type { PortalPairSpec } from './portals';

const round = (n: number) => Math.round(n * 1000) / 1000;
const stone: BlockKind = 'stone';

/** Parts, and teleport portals (pairs of rings) and low gravity zones. */
export class HauntedParts extends JungleParts {
  zones: ZoneSpec[] = [];
  portals: PortalPairSpec[] = [];

  /** A low gravity zone centred on (x, y) with radius r. */
  zone(x: number, y: number, r: number): void {
    this.zones.push({ x, y, r });
  }

  /** A pair of teleport rings: ring a (out in front of the fort) and ring b (in or behind it). */
  portal(ax: number, ay: number, bx: number, by: number): void {
    this.portals.push({ a: { x: ax, y: ay }, b: { x: bx, y: by } });
  }

  override fort(name: string, goblins: GoblinSpec[]): Fort {
    const fort = super.fort(name, goblins);
    return {
      ...fort,
      ...(this.zones.length ? { zones: this.zones } : {}),
      ...(this.portals.length ? { portals: this.portals } : {}),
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
    ...(fort.zones ? { zones: fort.zones.map(mv) } : {}),
    ...(fort.portals ? { portals: fort.portals.map((p) => ({ a: mv(p.a), b: mv(p.b) })) } : {}),
  };
};

/** Each fort's nudge sideways (m), found with the audit (a different one is just another roll). */
const SHIFT = [0.45, 0.5, 0.2, -0.15, -0.05, -0.2, -0.1, 0.3, 0.3, -0.1];

export const HAUNTED_FORTS: Fort[] = (() => {
  // 111: a warm-up: a pumpkin patch of wood and stone with five goblins.
  const patch = new HauntedParts();
  patch.add(tower(-4.0, 2.0, [1.8, 1.8], 'wood', 'wood'));
  patch.add(frame(-0.4, 2.0, 0, 2.2, stone, 'wood'));
  patch.add(perch(2.9, 3.4, 1.8, stone, 'wood'));
  patch.add(perch(5.3, 2.6, 1.6, stone, 'wood'));

  // 112: the first portal pair: a stone wall in front, ring b behind it over the goblins.
  const shortcut = new HauntedParts();
  shortcut.add(
    column(
      -2.8,
      0.5,
      Array.from({ length: 7 }, (): [BlockKind, number] => [stone, 1]),
    ),
  );
  shortcut.add(perch(-1.4, 2.6, 1.6, stone, 'wood'));
  shortcut.add(keep(1.0, 2.0, [2.0, 2.0], stone, 'wood'));
  shortcut.add(perch(3.5, 3.4, 1.8, stone, 'wood'));
  shortcut.portal(-6.5, 6.5, 1.0, 8.8);

  // 113: a tall bell tower, a goblin on top, perches round it and balloons.
  const belfry = new HauntedParts();
  belfry.add(keep(0.0, 1.8, [2.0, 2.0, 2.0, 2.0, 2.0], stone, 'wood'));
  belfry.add(perch(-5.0, 3.0, 1.4, stone, 'wood'));
  belfry.add(perch(-3.0, 5.0, 1.6, stone, 'wood'));
  belfry.add(perch(3.0, 4.0, 1.6, stone, 'wood'));
  belfry.add(perch(5.0, 2.6, 1.4, stone, 'wood'));

  // 114: a rope bridge between two towers, a portal ring over it.
  const creaky = bridge(
    'Creaky Bridge',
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
      (p as HauntedParts).portal(-6.5, 8.0, 0, 8.6);
    },
    () => new HauntedParts(),
  );

  // 115: glass panes between perches, with shield goblins.
  const gallery = new HauntedParts();
  gallery.add(pane(-5.2, 2.8));
  gallery.add(perch(-3.8, 2.6, 1.8, stone, 'wood'));
  gallery.add(pane(-2.4, 3.2));
  gallery.add(perch(-1.0, 3.8, 1.8, stone, 'wood'));
  gallery.add(pane(0.4, 3.0));
  gallery.add(perch(1.8, 3.0, 1.8, stone, 'wood'));
  gallery.add(pane(3.2, 2.8));
  gallery.add(perch(4.6, 2.4, 1.6, stone, 'wood'));

  // 116: TNT crates by the stoves and a boulder at the head of a ramp.
  const kitchen = new HauntedParts();
  kitchen.headBoulder(kitchen.ramp(-4.4, 3.2, 1.1));
  kitchen.add(column(-1.8, 1, [['tnt', 1]]));
  kitchen.add(keep(0.0, 2.2, [2.0, 2.0], stone, 'wood'));
  kitchen.add(perch(2.8, 3.4, 1.8, stone, 'wood'));
  kitchen.add(column(4.0, 1, [['tnt', 1]]));
  kitchen.add(perch(5.0, 2.4, 1.6, stone, 'wood'));

  // 117: stepped stone, a goblin on each step and one on a sliding platform, a low gravity zone.
  const crypt = new HauntedParts();
  [1.6, 2.6, 3.6, 4.6].forEach((h, n) =>
    crypt.add(perch(-2.0 + n * 1.9, h, 1.7, stone, n % 2 ? 'wood' : stone)),
  );
  crypt.mover(-5.0, 3.0, 1.8, 'x', 0.5, 6);
  crypt.zone(-5.5, 6.5, 2.5);

  // 118: ramparts: two towers and a perch between them, two portal pairs.
  const ramparts = new HauntedParts();
  ramparts.add(keep(-3.6, 2.2, [2.0, 2.0, 2.0], stone, 'wood'));
  ramparts.add(perch(0.2, 3.4, 1.8, stone, 'wood'));
  ramparts.add(keep(3.6, 2.2, [2.0, 2.0], stone, 'wood'));
  ramparts.portal(-7.0, 6.5, 0.2, 7.2);
  ramparts.portal(-5.0, 10.5, 4.8, 7.6);

  // 119: the phantom gate: every element.
  const gate = bridge(
    'Phantom Gate',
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
      const h = p as HauntedParts;
      h.headBoulder(h.ramp(-1.3, 1.9, 0.4));
      h.pad(0.45);
      h.add(column(1.75, 1, [['tnt', 1]]));
      h.mover(0.4, 7.4, 2.0, 'x', 1.2, 6);
      h.portal(-7.0, 8.0, 0, 10.4);
      h.zone(-6.2, 3.5, 2.5);
    },
    () => new HauntedParts(),
  );

  // 120: the Ghost King's Tower: a stepped tower, the King on top, every element.
  const tower120 = new HauntedParts();
  tower120.add(frame(0, 6.0, 0, 1.8, stone, stone));
  tower120.add(column(0, 0.4, [['jelly', 1.8]]));
  tower120.add(sturdyFrame(0, 4.2, 2.0, 1.8, 'ice', stone));
  tower120.add(sturdyFrame(0, 2.2, 4.0, 1.8, 'glass', 'wood'));
  tower120.boulder(-1.6, 4.0);
  tower120.headBoulder(tower120.ramp(-4.6, 3.2, 1.1));
  tower120.pad(4.1);
  tower120.add(column(5.3, 1, [['tnt', 1]]));
  tower120.mover(4.4, 4.4, 1.6, 'x', 0.5, 6);
  tower120.portal(-7.0, 7.5, 0.2, 9.8);
  tower120.portal(-6.2, 4.4, 6.6, 7.8);

  return [
    patch.fort('Pumpkin Patch', [
      { x: -4.0, kind: 'helmet' },
      { x: -0.4, kind: 'helmet' },
      { x: 2.9, kind: 'helmet' },
      { x: 5.3, kind: 'helmet' },
      { x: -2.2, kind: 'balloon', y: 6.0 },
    ]),
    shortcut.fort('Spooky Shortcut', [
      { x: -1.4, kind: 'helmet' },
      { x: 0.4, kind: 'helmet' },
      { x: 1.6, kind: 'helmet' },
      { x: 3.5, kind: 'helmet' },
      { x: -0.4, kind: 'balloon', y: 6.6 },
      { x: 3.5, kind: 'balloon', y: 6.8 },
    ]),
    belfry.fort('Bat Belfry', [
      { x: 0.0, kind: 'helmet' },
      { x: -5.0, kind: 'helmet' },
      { x: -3.0, kind: 'helmet' },
      { x: 3.0, kind: 'helmet' },
      { x: 5.0, kind: 'helmet' },
      { x: -4.0, kind: 'balloon', y: 8.4 },
      { x: 1.6, kind: 'balloon', y: 9.6 },
      { x: 4.0, kind: 'balloon', y: 7.8 },
    ]),
    creaky,
    gallery.fort('Ghost Gallery', [
      { x: -3.8, kind: 'shield' },
      { x: -1.0, kind: 'shield' },
      { x: 1.8, kind: 'helmet' },
      { x: 4.6, kind: 'helmet' },
      { x: -2.4, kind: 'balloon', y: 6.8 },
      { x: 0.4, kind: 'balloon', y: 7.4 },
      { x: 3.2, kind: 'balloon', y: 6.2 },
    ]),
    kitchen.fort('Cauldron Kitchen', [
      { x: -0.5, kind: 'helmet' },
      { x: 0.6, kind: 'helmet' },
      { x: 2.8, kind: 'helmet' },
      { x: 5.0, kind: 'helmet' },
      { x: -1.8, kind: 'balloon', y: 5.4 },
      { x: 1.2, kind: 'balloon', y: 7.2 },
      { x: 4.0, kind: 'balloon', y: 6.6 },
    ]),
    crypt.fort('Crypt Steps', [
      { x: -5.0, kind: 'helmet' },
      { x: -2.0, kind: 'helmet' },
      { x: -0.1, kind: 'helmet' },
      { x: 1.8, kind: 'helmet' },
      { x: 3.7, kind: 'helmet' },
      { x: -1.0, kind: 'balloon', y: 7.8 },
      { x: 1.0, kind: 'balloon', y: 8.2 },
      { x: 4.6, kind: 'balloon', y: 8.4 },
    ]),
    ramparts.fort('Moonlit Ramparts', [
      { x: -4.1, kind: 'helmet' },
      { x: -3.1, kind: 'helmet' },
      { x: 0.2, kind: 'helmet' },
      { x: 3.1, kind: 'helmet' },
      { x: 4.1, kind: 'helmet' },
      { x: -1.6, kind: 'balloon', y: 8.6 },
      { x: 2.0, kind: 'balloon', y: 6.8 },
    ]),
    gate,
    tower120.fort("Ghost King's Tower", [
      { x: 0, kind: 'king' },
      { x: 1.55, kind: 'helmet' },
      { x: -2.55, kind: 'helmet' },
      { x: 2.65, kind: 'helmet' },
      { x: 4.4, kind: 'shield' },
      { x: -3.0, kind: 'balloon', y: 7.4 },
      { x: 3.2, kind: 'balloon', y: 8.4 },
    ]),
  ].map((fort, n) => shifted(fort, SHIFT[n]));
})();
