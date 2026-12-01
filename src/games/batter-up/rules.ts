/** Pure game rules, kept free of three.js and the DOM so they are easy to test. */

import { batZone, pitchZone } from './power';

/** A half-inning ends at this many outs. */
export const MAX_OUTS = 3;
/** A game is this many innings, and goes on past it only while it is tied. */
export const INNINGS = 6;
/** The mercy rule: a half-inning ends, and scores no more, once the batting side has this many. */
export const MERCY_RUNS = 5;
/**
 * Most runs the announcer reads out in full. Every count up to here is a recorded clip; a bigger
 * score is called "more than" this, so the line stays one that can be recorded. Six innings of
 * five runs is thirty.
 */
export const MAX_SPOKEN_RUNS = 30;
/** Strikes that put a batter out. */
export const STRIKES_OUT = 3;
/** Innings with a recorded "Top of the 3rd" line; later ones are all called "extra innings". */
export const MAX_SPOKEN_INNING = 12;

export type Hit = 'single' | 'double' | 'triple' | 'homer';

/** Bases a hit is worth, and so how far everybody moves. */
export const BASES_FOR: Record<Hit, number> = { single: 1, double: 2, triple: 3, homer: 4 };

/**
 * How likely each hit is when the rival gets one, as the share of the whole (they add up to 1).
 * Mostly singles: it is a miss that gave them the hit, not a good swing.
 */
export const CPU_HIT_WEIGHTS: Record<Hit, number> = {
  single: 0.65,
  double: 0.25,
  triple: 0.08,
  homer: 0.02,
};

const clamp01 = (n: number) => Math.min(Math.max(n, 0), 1);

/** The hit the rival gets from a wrong answer. `random` is from 0 up to (not including) 1. */
export function cpuHitFor(random: number): Hit {
  const r = clamp01(random);
  let upTo = 0;
  for (const hit of ['single', 'double', 'triple'] as const) {
    upTo += CPU_HIT_WEIGHTS[hit];
    // A hair of slack, so the sums of decimals land exactly on the boundaries.
    if (r < upTo - 1e-9) return hit;
  }
  return 'homer';
}

// ---------- Kinds of hit ----------

export type HitKind =
  | 'single-liner'
  | 'single-grounder'
  | 'single-bloop'
  | 'single-chopper'
  | 'double-gap'
  | 'double-line'
  | 'double-wall'
  | 'triple-corner'
  | 'triple-gap'
  | 'homer-liner'
  | 'homer-moonshot'
  | 'homer-scraper';

/** The hit a kind is (its first word). */
export function hitOfKind(kind: HitKind): Hit {
  return kind.split('-')[0] as Hit;
}

/** Weighted variants for each hit; the weights of a hit add up to 1. */
export const HIT_KINDS: Record<Hit, readonly { kind: HitKind; weight: number }[]> = {
  single: [
    { kind: 'single-liner', weight: 0.3 },
    { kind: 'single-grounder', weight: 0.3 },
    { kind: 'single-bloop', weight: 0.2 },
    { kind: 'single-chopper', weight: 0.2 },
  ],
  double: [
    { kind: 'double-gap', weight: 0.45 },
    { kind: 'double-line', weight: 0.3 },
    { kind: 'double-wall', weight: 0.25 },
  ],
  triple: [
    { kind: 'triple-corner', weight: 0.5 },
    { kind: 'triple-gap', weight: 0.5 },
  ],
  homer: [
    { kind: 'homer-liner', weight: 0.35 },
    { kind: 'homer-moonshot', weight: 0.35 },
    { kind: 'homer-scraper', weight: 0.3 },
  ],
};

/** Picks one of `items` by weight; `random` is from 0 up to (not including) 1. */
export function pickWeighted<T>(items: readonly { value: T; weight: number }[], random: number): T {
  const total = items.reduce((n, item) => n + item.weight, 0);
  const r = clamp01(random) * total;
  let upTo = 0;
  for (const item of items) {
    upTo += item.weight;
    // A hair of slack, so the sums of decimals land exactly on the boundaries.
    if (r < upTo - 1e-9) return item.value;
  }
  return items[items.length - 1].value;
}

/** Picks a kind for a hit (from `only`, if given); `random` from 0 up to (not including) 1. */
export function pickHitKind(hit: Hit, random: number, only?: readonly HitKind[]): HitKind {
  return pickWeighted(
    HIT_KINDS[hit]
      .filter((k) => !only || only.includes(k.kind))
      .map((k) => ({ value: k.kind, weight: k.weight })),
    random,
  );
}

// ---------- Field zones ----------

export type FieldZone = 'LL' | 'LF' | 'LC' | 'CF' | 'RC' | 'RF' | 'RL';

/** The zone of the field a ball goes to, from its angle `theta` (radians, + towards right). */
export function zoneOf(theta: number): FieldZone {
  const d = (theta * 180) / Math.PI;
  if (d <= -36) return 'LL';
  if (d < -22) return 'LF';
  if (d < -7) return 'LC';
  if (d <= 7) return 'CF';
  if (d < 22) return 'RC';
  if (d < 36) return 'RF';
  return 'RL';
}

/** Whether a zone is on the right-field side. */
export function isRightSide(zone: FieldZone): boolean {
  return zone === 'RC' || zone === 'RF' || zone === 'RL';
}

/** The big word shown for a hit. */
export function hitLabel(hit: Hit): string {
  return {
    single: 'SINGLE!',
    double: 'DOUBLE!',
    triple: 'TRIPLE!',
    homer: 'HOME RUN!',
  }[hit];
}

/** A hit in words, as in "Mud Hens single!". */
export function hitWord(hit: Hit): string {
  return { single: 'single', double: 'double', triple: 'triple', homer: 'home run' }[hit];
}

/** What the announcer says when the rival gets a hit. */
export function cpuHitSpeech(hit: Hit): string {
  return `They hit a ${hitWord(hit)}!`;
}

/** "+2 runs!", or an empty string when nobody scored. */
export function runsText(runs: number): string {
  if (runs <= 0) return '';
  return `+${runs} ${runs === 1 ? 'run' : 'runs'}!`;
}

/** "2 runs", or "more than 30 runs" for a score too big to have a recorded line. */
function runsSpoken(runs: number): string {
  if (runs > MAX_SPOKEN_RUNS) return `more than ${MAX_SPOKEN_RUNS} runs`;
  return `${runs} ${runs === 1 ? 'run' : 'runs'}`;
}

/** What the announcer says for the final score. */
export function finalSpeech(runs: number): string {
  return `You scored ${runsSpoken(runs)}!`;
}

/** The announcer's first call. */
export const PLAY_BALL = 'Play ball!';
export const EXTRA_INNINGS = 'Extra innings!';
export const YOU_WIN = 'You win!';
export const THREE_OUTS = 'Three outs!';
export const MERCY_SPEECH = `Mercy rule! That's five runs.`;
export const POP_OUT_SPEECH = 'Pop fly! Caught for the out!';
export const GROUND_OUT_SPEECH = 'Ground ball! Out at first!';

/** Who is on first, second and third. */
export type Bases = readonly [boolean, boolean, boolean];

export const EMPTY_BASES: Bases = [false, false, false];

/** One player moving: `from` 0 is the batter, 1 to 3 the bases; `to` 4 is home, a run. */
export interface Move {
  from: number;
  to: number;
}

export interface Advance {
  bases: Bases;
  runs: number;
  moves: Move[];
}

/**
 * Everybody on base, and the batter, move up `count` bases. Whoever goes past third scores,
 * and on a home run that includes the batter.
 */
export function advance(bases: Bases, count: number): Advance {
  const next: [boolean, boolean, boolean] = [false, false, false];
  const moves: Move[] = [];
  let runs = 0;
  // The lead runner first, so the moves read in the order the runners set off.
  for (const from of [3, 2, 1, 0]) {
    if (from > 0 && !bases[from - 1]) continue;
    const to = from + count;
    moves.push({ from, to: Math.min(to, 4) });
    if (to >= 4) runs++;
    else next[to - 1] = true;
  }
  return { bases: next, runs, moves };
}

/**
 * The base (4 is home) a runner on `from` is sent to on a hit of this kind to this zone, beyond
 * what the hit forces. The batter's own base is never stretched.
 */
function extraTarget(from: number, kind: HitKind, zone: FieldZone): number {
  const hit = hitOfKind(kind);
  if (hit === 'triple' || hit === 'homer') return 4;
  if (hit === 'double') {
    if (kind === 'double-wall') return from === 1 ? 3 : 4;
    return 4;
  }
  // Singles.
  if (kind === 'single-chopper' || kind === 'single-bloop') return from + 1;
  if (isRightSide(zone)) return from === 1 ? 3 : 4;
  return from === 1 ? 2 : 4;
}

/**
 * Where each runner ends up on a hit of this kind to this zone, and the runs. `advance` is the
 * least that is forced; here runners also take the extra bases the play gives them. The batter
 * always goes exactly as far as the hit is worth, and a runner never ends up on or past the base
 * of the runner ahead of it unless that one scored.
 */
export function advanceOnHit(bases: Bases, kind: HitKind, zone: FieldZone): Advance {
  const count = BASES_FOR[hitOfKind(kind)];
  const next: [boolean, boolean, boolean] = [false, false, false];
  const moves: Move[] = [];
  let runs = 0;
  // The base the runner ahead stopped on, once it did not score.
  let ahead = 5;
  for (const from of [3, 2, 1, 0]) {
    if (from > 0 && !bases[from - 1]) continue;
    let to = Math.min(from + count, 4);
    if (from > 0) {
      to = Math.min(Math.max(to, extraTarget(from, kind, zone)), 4);
      // Never past the runner ahead, but never short of what the hit forces.
      to = Math.max(Math.min(to, ahead - 1), Math.min(from + count, 4));
    }
    moves.push({ from, to });
    if (to >= 4) runs++;
    else {
      next[to - 1] = true;
      ahead = to;
    }
  }
  return { bases: next, runs, moves };
}

// ---------- The game ----------

/** We are the visitors: we bat in the top of an inning and pitch in the bottom. */
export type Half = 'top' | 'bottom';
export type Side = 'us' | 'them';

export interface GameState {
  /** The inning, from 1, and which half of it. */
  inning: number;
  half: Half;
  /** The batter at the plate, from 1, for each side's own line-up. */
  batter: number;
  rivalBatter: number;
  strikes: number;
  outs: number;
  /** Runs the batting side has scored in this half-inning. */
  runs: number;
  bases: Bases;
  /** Runs in each half-inning started so far, the current one included. */
  us: number[];
  them: number[];
  over: boolean;
  winner: Side | null;
  /** The game ended on the rival's winning run, in the last half-inning. */
  walkOff: boolean;
}

export function newGame(): GameState {
  return {
    inning: 1,
    half: 'top',
    batter: 1,
    rivalBatter: 1,
    strikes: 0,
    outs: 0,
    runs: 0,
    bases: EMPTY_BASES,
    us: [0],
    them: [],
    over: false,
    winner: null,
    walkOff: false,
  };
}

const sum = (runs: readonly number[]) => runs.reduce((a, b) => a + b, 0);

/** Each side's total runs in the game. */
export function totals(state: GameState): { us: number; them: number } {
  return { us: sum(state.us), them: sum(state.them) };
}

/** Whether we are the ones batting. */
export function isBatting(state: GameState): boolean {
  return state.half === 'top';
}

/** The number of the batter at the plate, of whichever side is batting. */
export function batterNumber(state: GameState): number {
  return isBatting(state) ? state.batter : state.rivalBatter;
}

/** What happened when a plate appearance finished. */
export interface Outcome {
  state: GameState;
  /** The batter was put out. */
  out: boolean;
  /** Runs that counted on this pitch (after the mercy rule and the walk-off). */
  runs: number;
  /** Who moved where, for a hit. A cut-short play still shows everybody running. */
  moves: Move[];
  /** Who was put out besides a batter who struck out: a runner thrown out, in order. */
  retired: number[];
}

/** Ends the batter's turn: the next batter of that side steps up, without strikes. */
function nextBatter(state: GameState): GameState {
  return isBatting(state)
    ? { ...state, strikes: 0, batter: state.batter + 1 }
    : { ...state, strikes: 0, rivalBatter: state.rivalBatter + 1 };
}

/** Whether the half-inning has just ended: at three outs, or the mercy rule's runs. */
export function halfOver(state: GameState): 'outs' | 'mercy' | null {
  if (state.outs >= MAX_OUTS) return 'outs';
  if (state.runs >= MERCY_RUNS) return 'mercy';
  return null;
}

/** The last half-inning that must be played: the bottom of the 6th, or of any extra inning. */
function isLastChance(state: GameState): boolean {
  return state.half === 'bottom' && state.inning >= INNINGS;
}

/** Most runs the batting side can still score in this half before it ends. */
function roomToScore(state: GameState): number {
  const room = MERCY_RUNS - state.runs;
  if (!isLastChance(state)) return room;
  // The rival wins on the run that puts them ahead, and no more count.
  const { us, them } = totals(state);
  return Math.min(room, us - them + 1);
}

/** Adds counted runs to the half-inning in play. */
function score(state: GameState, runs: number): GameState {
  const line = isBatting(state) ? 'us' : 'them';
  const inning = [...state[line]];
  inning[inning.length - 1] += runs;
  return { ...state, runs: state.runs + runs, [line]: inning };
}

/**
 * A hit: everybody moves up, the strikes are forgotten and the next batter comes up. The runs
 * that count stop at the mercy rule, and at the rival's winning run in the last half-inning
 * (which ends the game on the spot). With `play` the runners take the extra bases that kind of
 * hit and zone give; without it they move only as far as the hit forces them.
 */
export function applyHit(
  state: GameState,
  hit: Hit,
  play?: {
    kind: HitKind;
    zone: FieldZone;
    /** What `sendRunners` decided: it replaces the runners' moves and may put one out. */
    send?: { moves: Move[]; thrownOut?: { from: number; base: number } };
  },
): Outcome {
  const send = play?.send;
  const moved = send
    ? advanceFrom(send.moves)
    : play
      ? advanceOnHit(state.bases, play.kind, play.zone)
      : advance(state.bases, BASES_FOR[hit]);
  const retired = send?.thrownOut ? [send.thrownOut.from] : [];
  // A runner thrown out is a tag out: the runs of those ahead of him count, unless it is the
  // third out and the half is over anyway (they crossed first, so they stay).
  const outs = Math.min(state.outs + retired.length, MAX_OUTS);
  const runs = Math.min(moved.runs, roomToScore(state));
  let next = nextBatter({ ...score(state, runs), outs, bases: moved.bases });
  next = walkOffCheck(state, next);
  return { state: next, out: false, runs, moves: moved.moves, retired };
}

/** The bases and runs of moves that are already decided (runners put out are not among them). */
function advanceFrom(moves: readonly Move[]): Advance {
  const next: [boolean, boolean, boolean] = [false, false, false];
  let runs = 0;
  for (const m of moves) {
    if (m.to >= 4) runs++;
    else next[m.to - 1] = true;
  }
  return { bases: next, runs, moves: [...moves] };
}

/** The game ends on the spot when the rival goes ahead in the last half-inning. */
function walkOffCheck(before: GameState, next: GameState): GameState {
  if (!isLastChance(before)) return next;
  const { us, them } = totals(next);
  return them > us ? { ...next, over: true, winner: 'them', walkOff: true } : next;
}

/** A strike (a miss, a called strike or one thrown past the batter). The third one is an out. */
export function applyStrike(state: GameState): Outcome {
  const strikes = state.strikes + 1;
  if (strikes < STRIKES_OUT) {
    return { state: { ...state, strikes }, out: false, runs: 0, moves: [], retired: [] };
  }
  return applyFieldOut(state);
}

/** The batter is out in the field (a pop fly or a ground out): the runners hold. */
export function applyFieldOut(state: GameState): Outcome {
  const next = nextBatter({ ...state, outs: state.outs + 1 });
  return { state: next, out: true, runs: 0, moves: [], retired: [0] };
}

// ---------- What a tap on the power bar does ----------

/** What the bat does with a right answer tapped at a height: a hit (of some kinds) or an out. */
export type SwingResult =
  { kind: 'hit'; hit: Hit; kinds?: HitKind[] } | { kind: 'out'; out: OutKind };

/** What a right answer does when we pitch: a strike, a hit for the rival or an out. */
export type PitchResult =
  { kind: 'strike' } | { kind: 'hit'; hit: Hit } | { kind: 'out'; out: OutKind };

/** Chance a ground ball with a runner on first and fewer than two out is a double play, batting. */
export const BAT_DP_CHANCE = 0.45;
/** The same for the 'high' pitch, when we pitch. */
export const PITCH_DP_CHANCE = 0.25;
/** A perfect pitch with a runner on first and fewer than two out is a double play this often. */
export const PERFECT_DP_CHANCE = 0.7;

/** Chance the rival's hit off a low pitch is a hit and not a hard-hit out. */
export const LOW_PITCH_HIT_CHANCE = 0.5;

/**
 * Whether the rival's hit off our pitch waits for a tap on the green answer: only after a wrong
 * answer or a time-out. After a right answer (a poor pitch) the hit is just called.
 */
export const rivalHitWaitsForTap = (answeredRight: boolean): boolean => !answeredRight;

const WEAK_SINGLES: HitKind[] = ['single-grounder', 'single-bloop', 'single-chopper'];

/** A ground ball, or a double play when one is possible and the dice say so. */
function groundBall(state: GameState, chance: number, random: () => number): OutKind {
  return state.bases[0] && state.outs < 2 && random() < chance ? 'double-play' : 'ground';
}

/**
 * What our swing does. A perfect tap is always a home run and nothing else is one; a strong tap
 * is mostly extra bases, a solid one mostly a single, and a weak one mostly an out.
 */
export function swingResult(power: number, state: GameState, random: () => number): SwingResult {
  const zone = batZone(power);
  const r = random();
  switch (zone) {
    case 'perfect':
      return { kind: 'hit', hit: 'homer' };
    case 'strong':
      if (r < 0.1) return { kind: 'hit', hit: 'single' };
      if (r < 0.65) return { kind: 'hit', hit: 'double' };
      if (r < 0.85) return { kind: 'hit', hit: 'triple' };
      return {
        kind: 'out',
        out: pickWeighted(
          [
            { value: 'fly' as OutKind, weight: 0.4 },
            { value: 'liner' as OutKind, weight: 0.3 },
            { value: 'diving' as OutKind, weight: 0.3 },
          ],
          random(),
        ),
      };
    case 'solid':
      if (r < 0.6) return { kind: 'hit', hit: 'single' };
      if (r < 0.75) return { kind: 'hit', hit: 'double' };
      return outOfWeights(
        [
          ['fly', 0.3],
          ['liner', 0.2],
          ['diving', 0.15],
          ['ground', 0.35],
        ],
        state,
        BAT_DP_CHANCE,
        random,
      );
    case 'weak':
      if (r < 0.25) return { kind: 'hit', hit: 'single', kinds: WEAK_SINGLES };
      return outOfWeights(
        [
          ['ground', 0.55],
          ['pop', 0.35],
          ['foul-pop', 0.1],
        ],
        state,
        BAT_DP_CHANCE,
        random,
      );
  }
}

/** An out picked by weight; a ground ball may be a double play. */
function outOfWeights(
  weights: readonly [OutKind, number][],
  state: GameState,
  dpChance: number,
  random: () => number,
): { kind: 'out'; out: OutKind } {
  const out = pickWeighted(
    weights.map(([value, weight]) => ({ value, weight })),
    random(),
  );
  return { kind: 'out', out: out === 'ground' ? groundBall(state, dpChance, random) : out };
}

/**
 * What our pitch does. A perfect one is always an out, a high one an easy out, a middle one a
 * strike, and a low one is a hit for the rival or a hard-hit out about half and half (never a
 * home run).
 */
export function pitchResult(power: number, state: GameState, random: () => number): PitchResult {
  switch (pitchZone(power)) {
    case 'perfect': {
      if (state.bases[0] && state.outs < 2) {
        return { kind: 'out', out: random() < PERFECT_DP_CHANCE ? 'double-play' : 'pop' };
      }
      return { kind: 'out', out: random() < 0.5 ? 'ground' : 'pop' };
    }
    case 'high':
      return outOfWeights(
        [
          ['ground', 0.55],
          ['fly', 0.3],
          ['pop', 0.15],
        ],
        state,
        PITCH_DP_CHANCE,
        random,
      );
    case 'middle':
      return { kind: 'strike' };
    case 'low':
      if (random() < LOW_PITCH_HIT_CHANCE) {
        return { kind: 'hit', hit: random() < 0.8 ? 'single' : 'double' };
      }
      return outOfWeights(
        [
          ['liner', 0.35],
          ['ground', 0.45],
          ['diving', 0.2],
        ],
        state,
        PITCH_DP_CHANCE,
        random,
      );
  }
}

// ---------- Outs when we pitch ----------

export type OutKind =
  | 'pop'
  | 'foul-pop'
  | 'fly'
  | 'liner'
  | 'diving'
  | 'ground'
  | 'double-play'
  | 'force-second'
  | 'force-third'
  | 'force-home'
  | 'tag-home'
  | 'double-off';
export type Position = 'P' | 'C' | '1B' | '2B' | 'SS' | '3B' | 'LF' | 'CF' | 'RF';

/** A throw's end: who takes the ball at a base, and whom that puts out. */
export interface GroundStep {
  /** Takes the ball at `base` (he may be the fielder himself: unassisted). */
  by: Position;
  /** 1 to 3, and 4 is home. */
  base: 1 | 2 | 3 | 4;
  touch: 'force' | 'tag';
  /** Whom it puts out: 0 the batter, 1 to 3 the runner from that base. */
  retires: 0 | 1 | 2 | 3;
}

/** The play of a ground ball (or the throw after a line drive that doubles a runner off). */
export interface GroundPlay {
  fielder: Position;
  /** In order. */
  steps: GroundStep[];
  /** The runner on 3rd (or 2nd, ball to the left side) is checked first: +0.25 s, the runners hold. */
  lookBack: boolean;
}

export interface OutCall {
  kind: OutKind;
  /** Who fields the ball first. */
  fielder: Position;
  zone: FieldZone;
  /** Ground outs: '6-3', '3U', '3-1', '6-4-3', '6-4'... (for the scorebook-style subtitle). */
  chain?: string;
  /** Ground balls and a doubled-off runner: the throws. Without it the chain (or a default) is used. */
  play?: GroundPlay;
  /** A fly ball: how far from home it is caught, which decides if a runner tags up from third. */
  depth?: number;
}

/** A runner from third tags up on a catch this far from home or farther, and is safe. */
export const TAG_SURE = 28;
/** Shallower than `TAG_SURE` but not shallower than this he may try; nearer, he holds. */
export const TAG_TRY = 26;
/** From second he goes to third on a fly to centre or right-centre only when it is this deep. */
export const TAG_THIRD_DEEP = 32;
/** A depth within this of a limit counts as on it (a catch clamped to 26 is not 25.9999). */
const EPS = 1e-6;
/** One try in this many is thrown out. */
export const THROWN_OUT = 1 / 8;

const DIGIT_OF: Record<Position, string> = {
  P: '1',
  C: '2',
  '1B': '3',
  '2B': '4',
  '3B': '5',
  SS: '6',
  LF: '7',
  CF: '8',
  RF: '9',
};
const POSITION_OF_DIGIT: Record<string, Position> = {
  '1': 'P',
  '2': 'C',
  '3': '1B',
  '4': '2B',
  '5': '3B',
  '6': 'SS',
};

/** The scorebook label of a play: '6-4-3', '3U', '5U-3', '3-6-3'. */
export function chainLabel(play: GroundPlay): string {
  const parts: string[] = [DIGIT_OF[play.fielder]];
  let holder = play.fielder;
  for (const step of play.steps) {
    if (step.by === holder) parts[parts.length - 1] += 'U';
    else parts.push(DIGIT_OF[step.by]);
    holder = step.by;
  }
  return parts.join('-');
}

/** Where each step of a chain of the old kind takes the ball. */
function stepsOfChain(kind: OutKind, chain: string): GroundPlay {
  const unassisted = chain.endsWith('U');
  const players = chain
    .replace('U', '')
    .split('-')
    .map((c) => POSITION_OF_DIGIT[c]);
  const fielder = players[0];
  const base = (i: number): 1 | 2 | 3 | 4 => {
    if (kind === 'double-play') return i === 1 ? 2 : 1;
    if (kind === 'force-second') return 2;
    return 1;
  };
  const retires = (i: number): 0 | 1 => {
    if (kind === 'double-play') return i === 1 ? 1 : 0;
    return kind === 'force-second' ? 1 : 0;
  };
  const steps: GroundStep[] = unassisted
    ? [{ by: fielder, base: 1, touch: 'force', retires: 0 }]
    : players.slice(1).map((by, i) => ({
        by,
        base: base(i + 1),
        touch: 'force' as const,
        retires: retires(i + 1),
      }));
  return { fielder, steps, lookBack: false };
}

/** The play of a ground out: the call's own, or the one its chain (or its kind's usual one) says. */
export function playOf(call: OutCall): GroundPlay {
  if (call.play) return call.play;
  if (call.kind === 'double-off') return { fielder: call.fielder, steps: [], lookBack: false };
  const chain =
    call.chain ??
    (call.kind === 'double-play' ? '6-4-3' : call.kind === 'force-second' ? '6-4' : '6-3');
  return stepsOfChain(call.kind, chain);
}

/** Where a ball goes, from the infielder or pitcher who plays it. */
const INFIELD_ZONE: Partial<Record<Position, FieldZone>> = {
  '3B': 'LF',
  SS: 'LC',
  P: 'CF',
  '2B': 'RC',
  '1B': 'RF',
};
const OUTFIELD_ZONE: Partial<Record<Position, FieldZone>> = { LF: 'LF', CF: 'CF', RF: 'RF' };

export const LINER_FIELDERS: readonly { value: Position; weight: number }[] = [
  { value: '3B', weight: 0.25 },
  { value: 'SS', weight: 0.25 },
  { value: '2B', weight: 0.25 },
  { value: '1B', weight: 0.15 },
  { value: 'P', weight: 0.1 },
];
/** Who fields a ground ball. */
export const GROUND_FIELDERS: readonly { value: Position; weight: number }[] = [
  { value: 'SS', weight: 0.3 },
  { value: '2B', weight: 0.25 },
  { value: '3B', weight: 0.2 },
  { value: '1B', weight: 0.15 },
  { value: 'P', weight: 0.1 },
];

const step = (
  by: Position,
  base: 1 | 2 | 3 | 4,
  retires: 0 | 1 | 2 | 3,
  touch: 'force' | 'tag' = 'force',
): GroundStep => ({ by, base, touch, retires });

/** The man who takes the throw at second when this one fields. */
const secondMan = (fielder: Position): Position =>
  fielder === 'SS' ? '2B' : fielder === '2B' ? 'SS' : fielder === '3B' ? '2B' : 'SS';

/**
 * The textbook play of a ground ball to `fielder` for the bases and outs: who takes the ball
 * where, and whom it puts out. `wantDouble` asks for a double play and is only heard with fewer
 * than two out and a runner on first. `random` is called a few times, from 0 up to (not including) 1.
 */
export function groundPlay(
  fielder: Position,
  state: GameState,
  wantDouble: boolean,
  random: () => number,
): GroundPlay {
  const [b1, b2, b3] = state.bases;
  const outs = state.outs;
  const half = () => random() < 0.5;
  const toFirst = (lookBack = false): GroundPlay => ({
    fielder,
    // The first baseman takes it to the bag himself (3U) or flips it to the pitcher (3-1).
    steps: [step(fielder === '1B' && half() ? 'P' : '1B', 1, 0)],
    lookBack,
  });
  const play = (steps: GroundStep[]): GroundPlay => ({ fielder, steps, lookBack: false });
  const atSecond = step(secondMan(fielder), 2, 1);
  const atFirst = step('1B', 1, 0);

  if (!b1) {
    if (outs < 2 && b3) {
      // The runner on third breaks one time in five and is tagged at the plate.
      if (random() < 0.2) return play([step('C', 4, 3, 'tag')]);
      return toFirst(true);
    }
    // A runner on second alone is checked by the third baseman, the shortstop and the pitcher.
    return toFirst(outs < 2 && b2 && ['SS', '3B', 'P'].includes(fielder));
  }

  if (outs >= 2) {
    if (b2) {
      if (fielder === '3B') return play([half() ? step('3B', 3, 2) : step('2B', 2, 1)]);
      if (fielder === 'SS' || fielder === '2B') return play([atSecond]);
      return toFirst();
    }
    if ((fielder === 'SS' || fielder === '2B') && half()) return play([atSecond]);
    return toFirst();
  }

  // A runner on first, fewer than two out: a double play, or a force.
  const double = wantDouble;
  if (b2 && b3 && ['P', '1B', '3B'].includes(fielder)) {
    return play(double ? [step('C', 4, 3), atFirst] : [step('C', 4, 3)]);
  }
  if (b2 && fielder === '3B') {
    const first = half() ? step('3B', 3, 2) : step('2B', 2, 1);
    return play(double ? [first, atFirst] : [first]);
  }
  if (fielder === '1B') return play(double ? [step('SS', 2, 1), atFirst] : [atFirst]);
  return play(double ? [atSecond, atFirst] : [atSecond]);
}

/** The kind of out a play is: by whom it puts out and where. */
export function kindOfPlay(play: GroundPlay): OutKind {
  if (play.steps.length > 1) return 'double-play';
  const only = play.steps[0];
  if (only.retires === 0) return 'ground';
  if (only.touch === 'tag') return 'tag-home';
  return only.base === 2 ? 'force-second' : only.base === 3 ? 'force-third' : 'force-home';
}

/** A line drive caught with a runner on: the throw (or step) that doubles one off. */
export function doubleOffPlay(fielder: Position, state: GameState): GroundPlay {
  const natural: Partial<Record<Position, 1 | 2 | 3>> = {
    '3B': 3,
    SS: 2,
    '2B': 2,
    '1B': 1,
    P: 1,
  };
  let base = natural[fielder] ?? 1;
  if (!state.bases[base - 1]) base = state.bases[2] ? 3 : state.bases[1] ? 2 : 1;
  const by: Position =
    base === 3 ? '3B' : base === 1 ? '1B' : fielder === 'SS' || fielder === '2B' ? fielder : 'SS';
  return { fielder, steps: [step(by, base, base as 1 | 2 | 3)], lookBack: false };
}

/** A line drive is doubled off this often, with a runner on and fewer than two out. */
export const DOUBLE_OFF_CHANCE = 0.2;

/**
 * The play of an out of the given kind: who fields it, where it goes and, for a ground ball, the
 * throws. Every kind of ground out is made from the bases and outs (`groundPlay`); a double play
 * with nobody on first (or two out) is an ordinary ground out. `chain` (dev) asks for that play
 * of the scorebook when the situation allows it. `random` is called a few times, each from 0 up
 * to (not including) 1.
 */
export function makeOut(
  kind: OutKind,
  state: GameState,
  random: () => number,
  chain?: string,
): OutCall {
  const equally = <T>(list: readonly T[]) =>
    list[Math.min(Math.floor(random() * list.length), list.length - 1)];
  switch (kind) {
    case 'pop': {
      const fielder = equally<Position>(['1B', '2B', 'SS', '3B']);
      return { kind, fielder, zone: INFIELD_ZONE[fielder]! };
    }
    case 'foul-pop':
      return { kind, fielder: 'C', zone: random() < 0.5 ? 'LL' : 'RL' };
    case 'liner':
    case 'double-off': {
      const fielder = pickWeighted(LINER_FIELDERS, random());
      const zone = INFIELD_ZONE[fielder]!;
      const anyOn = state.bases.some(Boolean);
      if (anyOn && state.outs < 2 && (kind === 'double-off' || random() < DOUBLE_OFF_CHANCE)) {
        const play = doubleOffPlay(fielder, state);
        return { kind: 'double-off', fielder, zone, play, chain: chainLabel(play) };
      }
      return { kind: 'liner', fielder, zone };
    }
    case 'fly':
    case 'diving': {
      // A fly ball or a diving catch is made by an outfielder.
      const fielder = equally<Position>(['LF', 'CF', 'RF']);
      return { kind, fielder, zone: OUTFIELD_ZONE[fielder]! };
    }
    default: {
      const double = kind === 'double-play' && state.bases[0] && state.outs < 2;
      let play: GroundPlay | undefined;
      if (chain) play = playForChain(chain, state, double);
      if (!play) {
        const fielder = pickWeighted(GROUND_FIELDERS, random());
        play = groundPlay(fielder, state, double, random);
      }
      return {
        kind: kindOfPlay(play),
        fielder: play.fielder,
        zone: INFIELD_ZONE[play.fielder]!,
        chain: chainLabel(play),
        play,
      };
    }
  }
}

/** Dev: a ground play with this scorebook label, if the bases and outs ever allow one. */
function playForChain(
  chain: string,
  state: GameState,
  wantDouble: boolean,
): GroundPlay | undefined {
  const fielder = POSITION_OF_DIGIT[chain[0]];
  if (!fielder) return undefined;
  for (const double of [wantDouble, !wantDouble]) {
    for (let i = 0; i < 64; i++) {
      // A fixed little sequence of rolls, so the same label is found every time.
      let n = i * 7 + 3;
      const play = groundPlay(
        fielder,
        state,
        double,
        () => ((n = (n * 37 + 11) % 101) % 100) / 100,
      );
      if (chainLabel(play) === chain) return play;
    }
  }
  return undefined;
}

export interface OutOutcome extends Outcome {
  /** A run scored on a fly ball out. */
  sacFly: boolean;
}

/** Everybody on the listed bases moves up one, lead first, only into a base that is free. */
function moveUp(bases: Bases, skip: readonly number[] = []): Advance {
  const next: [boolean, boolean, boolean] = [false, false, false];
  const moves: Move[] = [];
  let runs = 0;
  for (const from of [3, 2, 1]) {
    if (!bases[from - 1]) continue;
    const to = from + 1;
    if (skip.includes(from) || (to < 4 && next[to - 1])) {
      // Held up by the runner ahead, or put out.
      if (!skip.includes(from)) next[from - 1] = true;
      continue;
    }
    moves.push({ from, to });
    if (to >= 4) runs++;
    else next[to - 1] = true;
  }
  return { bases: next, runs, moves };
}

const GROUND_KINDS: readonly OutKind[] = [
  'ground',
  'double-play',
  'force-second',
  'force-third',
  'force-home',
  'tag-home',
];

/** A runner on `from` is forced to run when every base behind him is taken (the batter runs). */
const isForced = (bases: Bases, from: number) =>
  from === 1 || (from === 2 && bases[0]) || (from === 3 && bases[0] && bases[1]);

/**
 * Applies an out call: outs, runners moving up or tagging, runs and the walk-off. In the table
 * of the design "outs" are those before the play. `random` decides a runner's try on a shallow
 * fly (it is only asked then).
 */
export function applyOut(
  state: GameState,
  call: OutCall,
  random: () => number = () => 0.5,
): OutOutcome {
  const outs0 = state.outs;
  const [on1, on2, on3] = state.bases;
  let retired: number[] = [0];
  let moves: Move[] = [];
  let bases: Bases = state.bases;
  let runs = 0;
  let sacFly = false;
  let batterSafe = false;

  const taken = (m: Advance) => {
    moves = m.moves;
    bases = m.bases;
    runs = m.runs;
  };

  if (call.kind === 'fly') {
    if (outs0 < 2) {
      const next: [boolean, boolean, boolean] = [on1, on2, on3];
      if (on3) {
        // From third he tags up on a deep catch, tries on a middling one and holds on a short one.
        const depth = call.depth ?? Infinity;
        const goes = depth >= TAG_SURE - EPS || (depth >= TAG_TRY - EPS && random() < 0.5);
        if (goes) {
          next[2] = false;
          if (depth < TAG_SURE - EPS && random() < THROWN_OUT) {
            // Thrown out at the plate: the catch and the tag are two outs.
            retired = [0, 3];
          } else {
            moves.push({ from: 3, to: 4 });
            runs++;
            sacFly = true;
          }
        }
      }
      const depth2 = call.depth ?? Infinity;
      const longThrow =
        call.zone === 'CF' || call.zone === 'RC'
          ? depth2 >= TAG_THIRD_DEEP - EPS
          : isRightSide(call.zone) && depth2 >= TAG_SURE - EPS;
      if (on2 && !next[2] && longThrow) {
        moves.push({ from: 2, to: 3 });
        next[1] = false;
        next[2] = true;
      }
      bases = next;
    }
  } else if (GROUND_KINDS.includes(call.kind)) {
    const play = playOf(call);
    retired = play.steps.map((s) => s.retires);
    batterSafe = !retired.includes(0);
    // The old chains hold the runners when the infield is in; a planned play says so itself.
    const holds = play.lookBack || (!call.play && on3 && !on1);
    if (batterSafe) {
      if (call.kind === 'tag-home') {
        // The runner from third broke for the plate; the others go with him.
        const moved = moveUp(state.bases, retired);
        moves = moved.moves;
        runs = moved.runs;
        moves.push({ from: 0, to: 1 });
        bases = [true, moved.bases[1], moved.bases[2]];
      } else {
        // Whoever is forced moves up (unless he is the one out), and the batter takes first.
        const next: [boolean, boolean, boolean] = [true, false, false];
        for (const from of [3, 2, 1]) {
          if (!state.bases[from - 1] || retired.includes(from)) continue;
          if (isForced(state.bases, from)) {
            moves.push({ from, to: from + 1 });
            if (from === 3) runs++;
            else next[from] = true;
          } else {
            next[from - 1] = true;
          }
        }
        moves.push({ from: 0, to: 1 });
        bases = next;
      }
    } else if (!holds) {
      taken(moveUp(state.bases, retired));
    }
  } else if (call.kind === 'double-off') {
    // Caught on the line, and the runner is doubled off his base. The others hold.
    retired = [0, ...playOf(call).steps.map((s) => s.retires)];
    const next: [boolean, boolean, boolean] = [on1, on2, on3];
    for (const who of retired) if (who > 0) next[who - 1] = false;
    bases = next;
  }

  const outs = Math.min(outs0 + retired.length, MAX_OUTS);
  if (outs >= MAX_OUTS) {
    // No run counts on a play that makes the third out.
    runs = 0;
    sacFly = false;
    moves = batterSafe ? moves.filter((m) => m.to < 4) : [];
    bases = state.bases;
  }
  const counted = Math.min(runs, roomToScore(state));
  sacFly = sacFly && counted > 0;
  let next = nextBatter({ ...score(state, counted), outs, bases });
  next = walkOffCheck(state, next);
  return {
    state: next,
    out: !batterSafe,
    runs: counted,
    moves,
    retired,
    sacFly,
  };
}

// ---------- Lines and labels ----------

export const HIT_KIND_SPEECH: Record<HitKind, string> = {
  'single-liner': 'Line drive! Base hit!',
  'single-grounder': 'Ground ball, through the hole!',
  'single-bloop': 'Bloop single! It drops in!',
  'single-chopper': 'Chopper! Beats the throw!',
  'double-gap': 'Into the gap! Double!',
  'double-line': 'Down the line! Double!',
  'double-wall': 'Off the wall! Double!',
  'triple-corner': 'Into the corner! Triple!',
  'triple-gap': 'All the way to the wall! Triple!',
  'homer-liner': 'A line drive! Home run!',
  'homer-moonshot': 'Way up, and gone! Home run!',
  'homer-scraper': 'Over the glove! Home run!',
};

/** What the announcer says for one of our hits. */
export function hitKindSpeech(kind: HitKind): string {
  return HIT_KIND_SPEECH[kind];
}

/** A kind of hit in words, as in "Mud Hens bloop single!". */
export function hitKindWord(kind: HitKind): string {
  return {
    'single-liner': 'line-drive single',
    'single-grounder': 'ground-ball single',
    'single-bloop': 'bloop single',
    'single-chopper': 'chopper single',
    'double-gap': 'gap double',
    'double-line': 'double down the line',
    'double-wall': 'double off the wall',
    'triple-corner': 'corner triple',
    'triple-gap': 'triple to the wall',
    'homer-liner': 'line-drive home run',
    'homer-moonshot': 'moonshot home run',
    'homer-scraper': 'wall-scraping home run',
  }[kind];
}

const ZONE_WORDS: Record<FieldZone, string> = {
  LL: 'left field',
  LF: 'left',
  LC: 'left-center',
  CF: 'center',
  RC: 'right-center',
  RF: 'right',
  RL: 'right field',
};

const POSITION_WORDS: Record<Position, string> = {
  P: 'the pitcher',
  C: 'the catcher',
  '1B': 'first',
  '2B': 'second',
  SS: 'short',
  '3B': 'third',
  LF: 'left',
  CF: 'center',
  RF: 'right',
};

/** The small line under a hit's name: where the ball went. On screen only, so it is free-form. */
export function hitSubtitle(kind: HitKind, zone: FieldZone, fielder?: Position): string {
  const where = ZONE_WORDS[zone];
  const rightSide = isRightSide(zone);
  switch (kind) {
    case 'single-liner':
      return `Line drive to ${where}`;
    case 'single-grounder':
      if (zone === 'CF') return 'Up the middle';
      return rightSide ? 'Through the right side' : 'Through the left side';
    case 'single-bloop':
      return `Bloop to ${where}`;
    case 'single-chopper':
      return `Chopper to ${fielder ? POSITION_WORDS[fielder] : 'the infield'}`;
    case 'double-gap':
      return `Into the ${where} gap`;
    case 'double-line':
      return `Down the ${rightSide ? 'right' : 'left'}-field line`;
    case 'double-wall':
      return `Off the wall in ${where}`;
    case 'triple-corner':
      return `Into the ${rightSide ? 'right' : 'left'}-field corner`;
    case 'triple-gap':
      return 'To the deepest part of the park';
    case 'homer-liner':
      return `A line drive over the ${where} wall`;
    case 'homer-moonshot':
      return 'A towering moonshot';
    case 'homer-scraper':
      return 'Just over the wall';
  }
}

export const FOUL_POP_SPEECH = 'Foul pop! The catcher has it!';
export const FLY_OUT_SPEECH = 'Fly ball! Caught for the out!';
export const SAC_FLY_SPEECH = 'Sacrifice fly! The run scores.';
export const LINER_OUT_SPEECH = 'Line drive! Snagged for the out!';
export const DIVING_SPEECH = 'Diving catch! What a grab!';
export const DOUBLE_PLAY_SPEECH = 'Double play!';
export const FORCE_OUT_SPEECH = 'Force out at second!';
export const FORCE_THIRD_SPEECH = 'Force out at third!';
export const FORCE_HOME_SPEECH = 'Force out at home!';
export const TAG_HOME_SPEECH = 'Out at the plate!';
export const DOUBLE_OFF_SPEECH = 'Line drive! Doubled off!';
export const THROWN_OUT_SPEECH: Record<2 | 3 | 4, string> = {
  2: 'Thrown out at second!',
  3: 'Thrown out at third!',
  4: 'Thrown out at the plate!',
};

/** What the announcer says for an out we pitched. */
export function outSpeech(call: OutCall, sacFly: boolean, thrown = false): string {
  if (thrown) return THROWN_OUT_SPEECH[4];
  switch (call.kind) {
    case 'pop':
      return POP_OUT_SPEECH;
    case 'foul-pop':
      return FOUL_POP_SPEECH;
    case 'fly':
      return sacFly ? SAC_FLY_SPEECH : FLY_OUT_SPEECH;
    case 'liner':
      return LINER_OUT_SPEECH;
    case 'diving':
      return DIVING_SPEECH;
    case 'ground':
      return GROUND_OUT_SPEECH;
    case 'double-play':
      return DOUBLE_PLAY_SPEECH;
    case 'force-second':
      return FORCE_OUT_SPEECH;
    case 'force-third':
      return FORCE_THIRD_SPEECH;
    case 'force-home':
      return FORCE_HOME_SPEECH;
    case 'tag-home':
      return TAG_HOME_SPEECH;
    case 'double-off':
      return DOUBLE_OFF_SPEECH;
  }
}

/**
 * The "Thrown out at second!" line of a hit. It must never cut off the hit's own call (or the
 * fact read after a miss), so it waits for the call to end, and the play does not finish while it
 * is being said. `waitsForTap` is a miss, where the green answer is being read: then it is only
 * shown as words at the base and never spoken.
 */
export interface ThrownLine {
  callEnded: boolean;
  /** Seen at the out, still to be said once the call has ended. */
  pending: string | null;
  speaking: boolean;
}

export const newThrownLine = (): ThrownLine => ({
  callEnded: false,
  pending: null,
  speaking: false,
});

export type ThrownEvent =
  | { type: 'out'; base: number; waitsForTap: boolean }
  | { type: 'callEnded' }
  | { type: 'lineEnded' };

/** The next state, what to say now (if anything) and what to show as words at the base. */
export function thrownLineStep(
  state: ThrownLine,
  event: ThrownEvent,
): { state: ThrownLine; say: string | null; show: string | null } {
  if (event.type === 'lineEnded')
    return { state: { ...state, speaking: false }, say: null, show: null };
  if (event.type === 'callEnded') {
    if (state.pending) {
      return {
        state: { callEnded: true, pending: null, speaking: true },
        say: state.pending,
        show: null,
      };
    }
    return { state: { ...state, callEnded: true }, say: null, show: null };
  }
  const line = THROWN_OUT_SPEECH[event.base as 2 | 3 | 4];
  if (!line) return { state, say: null, show: null };
  if (event.waitsForTap) return { state, say: null, show: line };
  if (state.callEnded) return { state: { ...state, speaking: true }, say: line, show: null };
  return { state: { ...state, pending: line }, say: null, show: null };
}

/** Whether the play may finish: nothing is waiting to be said or being said. */
export const thrownLineDone = (state: ThrownLine): boolean => !state.pending && !state.speaking;

/** The word that pops over the plate for an out. */
export function outPopText(call: OutCall, sacFly = false, thrown = false): string {
  if (thrown) return 'Out at the plate!';
  switch (call.kind) {
    case 'diving':
      return 'Diving catch!';
    case 'double-play':
      return 'Double play!';
    case 'double-off':
      return 'Doubled off!';
    case 'pop':
    case 'foul-pop':
    case 'liner':
      return 'Caught!';
    case 'fly':
      return sacFly ? 'Out! Run scores' : 'Caught!';
    default:
      return 'Out!';
  }
}

/**
 * The next half-inning, once `halfOver` says this one is done: the other side bats, with the
 * bases, outs and strikes cleared. After the top of the 6th or any later inning the bottom is
 * skipped if the rival leads, and after the bottom the game ends unless it is still tied (then
 * a whole new inning is played). A game that ends has `over` and a `winner`.
 */
export function nextHalf(state: GameState): GameState {
  const clear = { strikes: 0, outs: 0, runs: 0, bases: EMPTY_BASES };
  const { us, them } = totals(state);
  if (state.half === 'top') {
    if (state.inning >= INNINGS && them > us) {
      return { ...state, ...clear, over: true, winner: 'them' };
    }
    return { ...state, ...clear, half: 'bottom', them: [...state.them, 0] };
  }
  if (state.inning >= INNINGS && us !== them) {
    return { ...state, ...clear, over: true, winner: us > them ? 'us' : 'them' };
  }
  return { ...state, ...clear, half: 'top', inning: state.inning + 1, us: [...state.us, 0] };
}

/** "Top of the 3rd" and so on: 1st, 2nd, 3rd, 4th, 11th, 12th, 13th, 21st... */
export function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10];
  return `${n}${suffix ?? 'th'}`;
}

/** The banner at the start of a half-inning. */
export function inningBanner(inning: number, half: Half): { title: string; detail: string } {
  return {
    title: `${half === 'top' ? 'Top' : 'Bottom'} of the ${ordinal(inning)}`,
    detail: half === 'top' ? "You're up to bat!" : 'Time to pitch!',
  };
}

/** What the announcer says at the start of a half-inning. */
export function inningSpeech(inning: number, half: Half): string {
  const where =
    inning > MAX_SPOKEN_INNING
      ? 'Extra innings.'
      : `${half === 'top' ? 'Top' : 'Bottom'} of the ${ordinal(inning)}.`;
  return `${where} ${half === 'top' ? "You're up to bat!" : 'Time to pitch!'}`;
}

/** What the announcer says when a half-inning ends. */
export function halfEndSpeech(reason: 'outs' | 'mercy'): string {
  return reason === 'outs' ? THREE_OUTS : MERCY_SPEECH;
}

/** The banner when a half-inning ends. */
export function halfEndTitle(reason: 'outs' | 'mercy'): string {
  return reason === 'outs' ? 'Three outs!' : 'Mercy rule!';
}

/** Who leads, as the announcer says it. `lead` is our runs minus theirs. */
export function leadSpeech(lead: number): string {
  if (lead === 0) return 'All tied up!';
  const by =
    Math.abs(lead) > MAX_SPOKEN_RUNS ? `more than ${MAX_SPOKEN_RUNS}` : String(Math.abs(lead));
  return `${lead > 0 ? 'You' : 'They'} lead by ${by}!`;
}

/** The umpire's call, as shown and as said. */
export function strikeCall(
  strikes: number,
  called: boolean,
): { title: string; spoken: string; out: boolean } {
  const words = ['', 'one', 'two', 'three'];
  const n = Math.min(Math.max(strikes, 1), STRIKES_OUT);
  if (n >= STRIKES_OUT) {
    return called
      ? {
          title: 'Strike 3, looking! Out!',
          spoken: 'Strike three, looking! You are out!',
          out: true,
        }
      : { title: 'Strike 3! Out!', spoken: 'Strike three! You are out!', out: true };
  }
  return called
    ? { title: `Called strike ${n}!`, spoken: `Called strike ${words[n]}!`, out: false }
    : { title: `Strike ${n}!`, spoken: `Strike ${words[n]}!`, out: false };
}

/** The call on a strike we pitched past the rival's batter. */
export function pitchStrikeCall(strikes: number): { title: string; spoken: string; out: boolean } {
  const words = ['', 'one', 'two', 'three'];
  const n = Math.min(Math.max(strikes, 1), STRIKES_OUT);
  if (n >= STRIKES_OUT) {
    return { title: 'Strike 3! Strikeout!', spoken: 'Strike three! Strikeout!', out: true };
  }
  return { title: `Strike ${n}!`, spoken: `Strike ${words[n]}!`, out: false };
}

/** The line score as shown on the big board: one cell per inning, and the totals. */
export interface LineScore {
  /** The innings the columns are for (the last six when the game has gone past the 6th). */
  innings: number[];
  /** Runs in each of those innings: "" when not played yet, "X" when the bottom was not needed. */
  us: string[];
  them: string[];
  usTotal: number;
  themTotal: number;
}

/**
 * The line score for a game. `shown` is the runs to show for the half-inning in play (the board
 * lags the real score while runners are still on their way home); it defaults to the real runs.
 */
export function lineScore(state: GameState, shown: number = state.runs): LineScore {
  const first = Math.max(1, state.inning - INNINGS + 1);
  const innings = Array.from({ length: INNINGS }, (_, i) => first + i);
  // The half-inning in play shows `shown` runs, whatever it has really scored.
  const played = (side: Side) => {
    const runs = side === 'us' ? state.us : state.them;
    const batting = isBatting(state) === (side === 'us');
    if (state.over || !batting || !runs.length) return runs;
    return [...runs.slice(0, -1), shown];
  };
  const cells = (side: Side) => {
    const runs = played(side);
    return innings.map((inning) => {
      if (runs[inning - 1] !== undefined) return String(runs[inning - 1]);
      // The bottom of the last inning is crossed out when it was not needed.
      const skipped = side === 'them' && state.over && inning === state.inning;
      return skipped && state.us[inning - 1] !== undefined ? 'X' : '';
    });
  };
  return {
    innings,
    us: cells('us'),
    them: cells('them'),
    usTotal: sum(played('us')),
    themTotal: sum(played('them')),
  };
}

/** Outs and strikes as filled and empty dots, like "●●○". */
export function dots(filled: number, total: number): string {
  const n = Math.min(Math.max(filled, 0), total);
  return '●'.repeat(n) + '○'.repeat(total - n);
}

/** Eases `current` towards `goal`; frame-rate independent for a given `rate` (1/seconds). */
export function easeToward(current: number, goal: number, rate: number, delta: number): number {
  return current + (goal - current) * (1 - Math.exp(-rate * delta));
}
