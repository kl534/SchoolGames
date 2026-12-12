/** The goblin forts (pure data): blocks of wood, stone and ice, with goblins standing on top. */
import type { BoulderSpec, RampSpec } from './boulders';
import type { PortalPairSpec } from './portals';
import type { BeltSpec } from './belts';

export type BlockKind = 'wood' | 'stone' | 'ice' | 'tnt' | 'jelly' | 'glass';
/** An axis-aligned box: centre in fort-local metres (x = 0 is the fort's middle, y = 0 the ground). */
export interface BlockSpec {
  kind: BlockKind;
  x: number;
  y: number;
  w: number;
  h: number;
}
/**
 * How thick a block of each kind may be: its shorter side (`min(w, h)`) is at most this. Forts are
 * made of thin posts, planks and small cubes, so rubble never piles up into a shield.
 */
export const MAX_THICK: Record<BlockKind, number> = {
  wood: 0.5,
  stone: 0.5,
  ice: 1.0,
  tnt: 1.0,
  jelly: 1.2,
  glass: 0.5,
};
export type GoblinKind = 'plain' | 'helmet' | 'king' | 'balloon' | 'shield';
/** A goblin stands on the highest block top under its x. */
export interface GoblinSpec {
  x: number;
  /** Absent means 'plain'. */
  kind?: GoblinKind;
  /**
   * A balloon goblin's centre height (required for `balloon`; the others stand on a block). A goblin
   * riding a belt gives it too (the belt top plus half his height), so he stays on the belt even
   * under a bridge.
   */
  y?: number;
}
/** A static anchor for a rope: the top of a dead-tree gallows (fort-local x, y). */
export interface HookSpec {
  x: number;
  y: number;
  /** Where the trunk stands when it is not right under the hook (a long branch reaches over). */
  base?: number;
}
/** A rope from a block's top point (left end, right end or centre) up to a hook. */
export interface RopeSpec {
  block: number;
  end: 'left' | 'right' | 'centre';
  hook: number;
}
/** A bounce pad (a red mushroom) on the ground: a static box that launches the rock up. */
export interface PadSpec {
  /** Fort-local centre x. */
  x: number;
}
/**
 * A moving platform: the block is kinematic and slides along `axis` by `range` metres either side
 * of where it is drawn in `blocks` (its start), once every `period` seconds, whatever lands on it.
 */
export interface MoverSpec {
  block: number;
  axis: 'x' | 'y';
  /** Metres either side of the block's start: 0.5 to 2. */
  range: number;
  /** Seconds for one full swing there and back: 4 to 7. */
  period: number;
}
/** A low gravity zone: a round patch (fort-local centre and radius, metres) with half gravity. */
export interface ZoneSpec {
  x: number;
  y: number;
  r: number;
}
export interface Fort {
  name: string;
  blocks: BlockSpec[];
  goblins: GoblinSpec[];
  /** Where ropes tie on (scenery trees; the trunk runs from the ground up to the hook). */
  hooks?: HookSpec[];
  /** Ropes holding blocks up. A roped block need not rest on anything. */
  ropes?: RopeSpec[];
  /** Plank pairs joined end to end (the right end of the first to the left end of the second). */
  links?: [number, number][];
  /** Bounce pads on the ground (not blocks: they never move or break). */
  pads?: PadSpec[];
  /** Moving platforms (kinematic blocks that slide to and fro, carrying what stands on them). */
  movers?: MoverSpec[];
  /** Low gravity zones (Moon Base): the rock, blocks and goblins feel half gravity inside. */
  zones?: ZoneSpec[];
  /** Rolling boulders (Jungle Temple): heavy balls resting on a block top or a ramp's flat top. */
  boulders?: BoulderSpec[];
  /** Stone ramps (Jungle Temple): static wedges the boulders roll down. */
  ramps?: RampSpec[];
  /** Teleport portals (Haunted Castle): the rock that enters one ring comes out of the other. */
  portals?: PortalPairSpec[];
  /** Conveyor belts (Robot Factory): static, carry what rides them toward a stop block. */
  belts?: BeltSpec[];
}
export type { BoulderSpec, RampSpec, PortalPairSpec, BeltSpec };

export const FORT_X = 26; // world x of fort-local x = 0
export const BLOCK_DEPTH = 1; // z thickness of every block
export const GOBLIN_W = 0.7;
export const GOBLIN_H = 0.9;
export const SHIELD_W = 0.14; // m, a shield goblin's round wooden shield on his catapult side (-x)
export const SHIELD_H = 0.85;
export const KING_W = 1.1;
export const KING_H = 1.4;
export const BALLOON_R = 0.45; // m, the red balloon
export const BALLOON_UP = 0.95; // m from the goblin's centre to the balloon's centre
export const HOOK_TRUNK_W = 0.4; // m, a hook tree's trunk
export const HOOK_TREE_LEAN = 0.7; // m a leaning tree's trunk rises over its hook
export const HOOK_TOP = 0.3; // m a hook tree's branch rises over the hook
export const PAD_W = 1.4; // m
export const PAD_H = 0.5; // m, the cap's top above the ground
export const BOULDER_R = 0.5; // m, a boulder's radius (see `boulders.ts`)
export const MAX_FORT_W = 12;
export const MAX_FORT_H = 12;

/** A goblin's box: the King is bigger. */
export function goblinSize(g: GoblinSpec): { w: number; h: number } {
  return g.kind === 'king' ? { w: KING_W, h: KING_H } : { w: GOBLIN_W, h: GOBLIN_H };
}

/** The x range a goblin takes up (fort-local): a shield goblin's shield counts, on its left. */
export function goblinSpan(g: GoblinSpec): [number, number] {
  const { w } = goblinSize(g);
  return [g.x - w / 2 - (g.kind === 'shield' ? SHIELD_W : 0), g.x + w / 2];
}

export { column } from './fort-column';

/** Every fort in order, and the forts of each world (a world's forts are in its own file). */
export { FORTS, WORLD_FORTS } from './world-forts';

/** The top of a hook's tree: a little over the hook, or the top of its leaning trunk. */
export const hookTreeTop = (h: HookSpec): number =>
  h.base === undefined ? h.y + HOOK_TOP : h.y + HOOK_TREE_LEAN;

/** Where a rope ties on a block: its top at the left end, the right end or the centre (fort-local). */
export function ropeEnd(b: BlockSpec, end: RopeSpec['end']): { x: number; y: number } {
  const dx = end === 'left' ? -b.w / 2 : end === 'right' ? b.w / 2 : 0;
  return { x: b.x + dx, y: b.y + b.h / 2 };
}

/** Whether a block is a moving platform. */
export const isMover = (fort: Fort, block: number): boolean =>
  !!fort.movers?.some((m) => m.block === block);

/** Whether a block hangs from a rope or a plank link, so it need not rest on anything. */
export function isHung(fort: Fort, block: number): boolean {
  return (
    !!fort.ropes?.some((r) => r.block === block) || !!fort.links?.some((l) => l.includes(block))
  );
}

/**
 * The tie point of a balloon goblin: the top of the highest block under its x (or the ground),
 * and that block's index (-1 for the ground).
 */
export function balloonTie(fort: Fort, g: GoblinSpec): { x: number; top: number; block: number } {
  let top = 0;
  let block = -1;
  fort.blocks.forEach((b, i) => {
    if (Math.abs(g.x - b.x) < b.w / 2 && b.y + b.h / 2 > top) {
      top = b.y + b.h / 2;
      block = i;
    }
  });
  return { x: g.x, top, block };
}

/** Centre y of a goblin: a balloon goblin's own height, else the highest block top under its x plus half its height. */
export function goblinY(fort: Fort, g: GoblinSpec): number {
  if (g.kind === 'balloon') return g.y ?? 0;
  if (g.y !== undefined) return g.y;
  let top = balloonTie(fort, g).top;
  // A belt's top counts too (nothing is under a goblin on a belt but the belt).
  for (const b of fort.belts ?? []) {
    if (Math.abs(g.x - b.x) < b.w / 2 && b.y > top) top = b.y;
  }
  return top + goblinSize(g).h / 2;
}

/** How far a goblin standing on a rising and falling mover goes above where he starts. */
function riseOf(fort: Fort, g: GoblinSpec): number {
  const m = fort.movers?.find((k) => k.axis === 'y' && k.block === balloonTie(fort, g).block);
  return m ? m.range : 0;
}

/** The fort's extent in fort-local metres, goblins included. */
export function fortBounds(fort: Fort): { minX: number; maxX: number; maxY: number } {
  let minX = Infinity;
  let maxX = -Infinity;
  let maxY = 0;
  fort.blocks.forEach((b, i) => {
    // A mover's whole sweep counts.
    const m = fort.movers?.find((k) => k.block === i);
    const rx = m?.axis === 'x' ? m.range : 0;
    const ry = m?.axis === 'y' ? m.range : 0;
    minX = Math.min(minX, b.x - b.w / 2 - rx);
    maxX = Math.max(maxX, b.x + b.w / 2 + rx);
    maxY = Math.max(maxY, b.y + b.h / 2 + ry);
  });
  for (const g of fort.goblins) {
    const size = goblinSize(g);
    const [left, right] = goblinSpan(g);
    minX = Math.min(minX, left);
    maxX = Math.max(maxX, right);
    maxY = Math.max(
      maxY,
      g.kind === 'balloon'
        ? goblinY(fort, g) + BALLOON_UP + BALLOON_R
        : goblinY(fort, g) + size.h / 2 + riseOf(fort, g),
    );
  }
  for (const p of fort.pads ?? []) {
    minX = Math.min(minX, p.x - PAD_W / 2);
    maxX = Math.max(maxX, p.x + PAD_W / 2);
  }
  for (const r of fort.ramps ?? []) {
    minX = Math.min(minX, r.x - r.w / 2);
    maxX = Math.max(maxX, r.x + r.w / 2);
    maxY = Math.max(maxY, r.y + r.h);
  }
  for (const b of fort.boulders ?? []) {
    minX = Math.min(minX, b.x - BOULDER_R);
    maxX = Math.max(maxX, b.x + BOULDER_R);
    maxY = Math.max(maxY, b.y + BOULDER_R);
  }
  for (const b of fort.belts ?? []) {
    minX = Math.min(minX, b.x - b.w / 2);
    maxX = Math.max(maxX, b.x + b.w / 2);
    maxY = Math.max(maxY, b.y);
  }
  for (const h of fort.hooks ?? []) {
    const base = h.base ?? h.x;
    minX = Math.min(minX, h.x - HOOK_TRUNK_W / 2, base - HOOK_TRUNK_W / 2);
    maxX = Math.max(maxX, h.x + HOOK_TRUNK_W / 2, base + HOOK_TRUNK_W / 2);
    maxY = Math.max(maxY, hookTreeTop(h));
  }
  return { minX, maxX, maxY };
}

/**
 * What a fort holds, counted: goblins by kind, blocks by kind, each element and its size. The
 * fort-contents table in `tests/goblin-siege-fort-specs.ts` lists what each fort must at least have.
 */
export interface Features {
  goblins: number;
  plain: number;
  helmet: number;
  king: number;
  balloon: number;
  shield: number;
  wood: number;
  stone: number;
  ice: number;
  tnt: number;
  jelly: number;
  glass: number;
  hooks: number;
  ropes: number;
  links: number;
  pads: number;
  movers: number;
  zones: number;
  boulders: number;
  ramps: number;
  portals: number;
  belts: number;
  /** Metres: `fortBounds(fort).maxY`. */
  height: number;
  /** Metres: `maxX - minX` of `fortBounds(fort)`. */
  width: number;
}

/** Count what a fort holds (pure). */
export function fortFeatures(fort: Fort): Features {
  const goblins = (kind: GoblinKind) =>
    fort.goblins.filter((g) => (g.kind ?? 'plain') === kind).length;
  const blocks = (kind: BlockKind) => fort.blocks.filter((b) => b.kind === kind).length;
  const bounds = fortBounds(fort);
  return {
    goblins: fort.goblins.length,
    plain: goblins('plain'),
    helmet: goblins('helmet'),
    king: goblins('king'),
    balloon: goblins('balloon'),
    shield: goblins('shield'),
    wood: blocks('wood'),
    stone: blocks('stone'),
    ice: blocks('ice'),
    tnt: blocks('tnt'),
    jelly: blocks('jelly'),
    glass: blocks('glass'),
    hooks: fort.hooks?.length ?? 0,
    ropes: fort.ropes?.length ?? 0,
    links: fort.links?.length ?? 0,
    pads: fort.pads?.length ?? 0,
    movers: fort.movers?.length ?? 0,
    zones: fort.zones?.length ?? 0,
    boulders: fort.boulders?.length ?? 0,
    ramps: fort.ramps?.length ?? 0,
    portals: fort.portals?.length ?? 0,
    belts: fort.belts?.length ?? 0,
    height: bounds.maxY,
    width: bounds.maxX - bounds.minX,
  };
}
