import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  createBall,
  createBatter,
  createCatcher,
  createFielder,
  createPitcher,
  createUmpire,
  FIELDER_SPOTS,
  SWING_CONTACT,
  type FielderId,
} from '../src/games/batter-up/characters';
import { createEffects } from '../src/games/batter-up/effects';
import {
  BOARD_DOT_RADIUS,
  BOARD_DOT_SPACING,
  BOARD_DOT_STROKE,
  BOARD_RIGHT_EDGE,
  boardDotCentres,
  buildField,
} from '../src/games/batter-up/field';
import {
  BALL_RADIUS,
  BASE_SIDE,
  arcPosition,
  BASE_SPOTS,
  basePathPoint,
  BOARD,
  BURST_RADIUS,
  CONTACT,
  dashPosition,
  FOUL_ANGLE,
  fieldAngle,
  fieldPoint,
  FIREWORKS_CENTRE,
  FIRST_BASE,
  GLOVE,
  groundBallPosition,
  groundHeight,
  MOUND,
  MOUND_HEIGHT,
  LAP,
  POSITION_SPOTS,
  WALL_CENTRE,
  WALL_HEIGHT,
  WALL_POLE,
  wallRadius,
  type Vec,
} from '../src/games/batter-up/flight';
import {
  assignDefense,
  fieldingSpots,
  leadSpot,
  throwSpot,
  pickFielder,
  POSITIONS,
} from '../src/games/batter-up/defense';
import {
  checkScript,
  fielderTrack,
  PLAY_MAX,
  planPlay,
  roundRoute,
  roundRouteInfo,
  type PlayInput,
  SAFE_MARGIN,
  throwArrival,
  type PlayScript,
} from '../src/games/batter-up/choreo';
import { BATTED_SLOWER, isFair, planBatted, type BattedBall } from '../src/games/batter-up/batted';
import {
  ballRadiusPx,
  ballScale,
  boardIsClear,
  callInPanel,
  centreShift,
  fireworksAim,
  fireworksFit,
  fireworksPoints,
  fitMoundView,
  fitView,
  followGoal,
  popPosition,
  swoopPosition,
  SWOOP_SECONDS,
  wideView,
  frameAction,
  FRAME_MAX_FOV,
  hitBand,
  homeView,
  hudLayout,
  hudRects,
  keepBoardClear,
  MAX_BALL_WORLD_RADIUS,
  MIN_BALL_PX,
  moundView,
  playBand,
  project,
  QUESTION_GAP,
  QUESTION_SLACK,
  questionTopBelowBug,
  rectsOverlap,
} from '../src/games/batter-up/layout';
import { seededRandom } from '../src/games/batter-up/dev';
import {
  runnerTime,
  sendRunners,
  SEND_SAFE,
  SEND_TRY,
  throwTime,
} from '../src/games/batter-up/advance';
import { RAMP, runDistance, runTime } from '../src/games/batter-up/gait';
import {
  arcVia,
  BANK_MAX,
  bankFor,
  FIRST_STEP,
  firstStepFor,
  gatherK,
  headGoal,
  HEAD_JUMP,
  HEAD_PITCH_MAX,
  HEAD_RATE,
  HEAD_YAW_MAX,
  createMover,
  LEAN_IN,
  leanIn,
  routeVia,
  stepHead,
  type Head,
} from '../src/games/batter-up/mover';
import {
  buildPose,
  CROW_HOP,
  crowHop,
  FIELDER_POSES,
  posesHead,
} from '../src/games/batter-up/actions';
import {
  createPlayRunner,
  bentTrack,
  refinePose,
  safeVia,
  transferBlend,
  wideTurn,
  TRANSFER,
  type PlayHost,
} from '../src/games/batter-up/play';
import {
  BAR_CURVE,
  BAR_QUICK,
  BAR_SLOW,
  barPower,
  barSweep,
  batZone,
  HIGH,
  LOW,
  nextPass,
  passTime,
  PERFECT,
  PITCH_HIGH,
  pitchZone,
} from '../src/games/batter-up/power';
import { barWord, barZones } from '../src/games/batter-up/powerbar';
import { createPerson, mixPose, neutralPose } from '../src/games/batter-up/person';
import {
  advance,
  advanceOnHit,
  applyFieldOut,
  applyOut,
  applyHit,
  applyStrike,
  BASES_FOR,
  batterNumber,
  cpuHitFor,
  cpuHitSpeech,
  CPU_HIT_WEIGHTS,
  dots,
  GROUND_FIELDERS,
  newThrownLine,
  thrownLineDone,
  thrownLineStep,
  THROWN_OUT_SPEECH,
  chainLabel,
  doubleOffPlay,
  groundPlay,
  kindOfPlay,
  TAG_SURE,
  TAG_TRY,
  THROWN_OUT,
  type GroundPlay,
  hitOfKind,
  hitSubtitle,
  isRightSide,
  LINER_FIELDERS,
  outPopText,
  pickHitKind,
  makeOut,
  pitchResult,
  rivalHitWaitsForTap,
  swingResult,
  zoneOf,
  easeToward,
  EMPTY_BASES,
  EXTRA_INNINGS,
  finalSpeech,
  GROUND_OUT_SPEECH,
  halfEndSpeech,
  halfEndTitle,
  halfOver,
  HIT_KINDS,
  hitLabel,
  hitKindSpeech,
  hitKindWord,
  hitWord,
  inningBanner,
  inningSpeech,
  leadSpeech,
  lineScore,
  MAX_OUTS,
  MAX_SPOKEN_RUNS,
  MERCY_RUNS,
  outSpeech,
  newGame,
  nextHalf,
  ordinal,
  pitchStrikeCall,
  PLAY_BALL,
  POP_OUT_SPEECH,
  runsText,
  STRIKES_OUT,
  strikeCall,
  totals,
  YOU_WIN,
  type Bases,
  type GameState,
  type Hit,
  type HitKind,
  type FieldZone,
  type OutCall,
  type OutKind,
  type Position,
} from '../src/games/batter-up/rules';
import {
  coloursOf,
  darken,
  loseSpeech,
  matchupSpeech,
  OUR_COLOURS,
  ourAbbr,
  outcomeText,
  pickRival,
  rivalHitTitle,
  scoreLine,
  TEAMS,
  teamName,
  walkOffSpeech,
} from '../src/games/batter-up/teams';
import { VOICE_LINES } from '../src/games/batter-up/voice';
import { normalizeSpeech } from '../src/shared/voice';
import { FULL, runs } from './helpers/full';

const at = (x: number, y: number, z: number): Vec => ({ x, y, z });
const ALL_HIT_KINDS: HitKind[] = Object.values(HIT_KINDS).flatMap((list) =>
  list.map((k) => k.kind),
);
const ALL_OUT_KINDS: OutKind[] = [
  'pop',
  'foul-pop',
  'fly',
  'liner',
  'diving',
  'ground',
  'double-play',
  'force-second',
];
/** The path of the first kind of a hit (or the `index`th), to the left (-1) or right (1). */
const battedHit = (hit: Hit, side: -1 | 1, roll: number, index = 0): BattedBall =>
  planBatted(HIT_KINDS[hit][index].kind, { side: side < 0 ? 0.25 : 0.75, a: roll, b: roll });
const MOUND_Z = -8.2;

describe('hits', () => {
  it('is worth one to four bases, with names and speech', () => {
    expect(BASES_FOR).toEqual({ single: 1, double: 2, triple: 3, homer: 4 });
    expect(hitLabel('homer')).toBe('HOME RUN!');
    expect(hitLabel('double')).toBe('DOUBLE!');
    expect(hitLabel('single')).toBe('SINGLE!');
    expect(hitLabel('triple')).toBe('TRIPLE!');
    expect(hitKindSpeech('homer-moonshot')).toBe('Way up, and gone! Home run!');
    expect(hitKindSpeech('double-gap')).toBe('Into the gap! Double!');
  });

  it('says how many runs scored', () => {
    expect(runsText(0)).toBe('');
    expect(runsText(1)).toBe('+1 run!');
    expect(runsText(4)).toBe('+4 runs!');
  });
});

describe('running the bases', () => {
  const loaded: Bases = [true, true, true];

  it('scores four on a home run with the bases loaded, and clears them', () => {
    const result = advance(loaded, 4);
    expect(result.runs).toBe(4);
    expect(result.bases).toEqual(EMPTY_BASES);
    expect(result.moves).toHaveLength(4);
    expect(result.moves.every((m) => m.to === 4)).toBe(true);
  });

  it('scores the batter alone on a home run with nobody on', () => {
    const result = advance(EMPTY_BASES, 4);
    expect(result.runs).toBe(1);
    expect(result.moves).toEqual([{ from: 0, to: 4 }]);
  });

  it('puts the batter on first for a single with nobody on', () => {
    const result = advance(EMPTY_BASES, 1);
    expect(result.runs).toBe(0);
    expect(result.bases).toEqual([true, false, false]);
  });

  it('scores one on a double with runners on first and second, leaving second and third', () => {
    const result = advance([true, true, false], 2);
    expect(result.runs).toBe(1);
    expect(result.bases).toEqual([false, true, true]);
    expect(result.moves).toEqual([
      { from: 2, to: 4 },
      { from: 1, to: 3 },
      { from: 0, to: 2 },
    ]);
  });

  it('moves every runner up as many bases as the hit is worth', () => {
    expect(advance([true, false, true], 1)).toMatchObject({
      runs: 1,
      bases: [true, true, false],
    });
    expect(advance([true, false, false], 3)).toMatchObject({
      runs: 1,
      bases: [false, false, true],
    });
    expect(advance([false, true, false], 3)).toMatchObject({
      runs: 1,
      bases: [false, false, true],
    });
    expect(advance(loaded, 1)).toMatchObject({ runs: 1, bases: [true, true, true] });
    expect(advance(loaded, 2)).toMatchObject({ runs: 2, bases: [false, true, true] });
    expect(advance(loaded, 3)).toMatchObject({ runs: 3, bases: [false, false, true] });
  });

  it('lists the lead runner first and the batter last', () => {
    const froms = advance(loaded, 1).moves.map((m) => m.from);
    expect(froms).toEqual([3, 2, 1, 0]);
  });
});

/** A game part-way through: `us` and `them` are the runs in each half-inning started so far. */
const midGame = (
  inning: number,
  half: 'top' | 'bottom',
  us: number[],
  them: number[],
  more: Partial<GameState> = {},
): GameState => ({
  ...newGame(),
  inning,
  half,
  runs: (half === 'top' ? us : them).at(-1) ?? 0,
  us,
  them,
  ...more,
});

describe('the count and the half-inning', () => {
  const strikeOut = (state: GameState) => {
    let s = state;
    for (let i = 0; i < STRIKES_OUT; i++) s = applyStrike(s).state;
    return s;
  };

  it('starts in the top of the 1st with the first batter, no outs, no strikes and nobody on', () => {
    expect(newGame()).toEqual({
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
    });
  });

  it('adds a strike and keeps the same batter until the third', () => {
    const one = applyStrike(newGame());
    expect(one.state).toMatchObject({ strikes: 1, outs: 0, batter: 1 });
    expect(one.out).toBe(false);
    const two = applyStrike(one.state);
    expect(two.state).toMatchObject({ strikes: 2, outs: 0, batter: 1 });
    expect(two.out).toBe(false);
  });

  it('makes the third strike an out and brings up the next batter with no strikes', () => {
    let s = newGame();
    s = applyStrike(s).state;
    s = applyStrike(s).state;
    const third = applyStrike(s);
    expect(third.out).toBe(true);
    expect(third.state).toMatchObject({ strikes: 0, outs: 1, batter: 2, over: false });
  });

  it('keeps a line-up for each side', () => {
    const top = applyHit(newGame(), 'single').state;
    expect(top).toMatchObject({ batter: 2, rivalBatter: 1 });
    const bottom = strikeOut(midGame(1, 'bottom', [0], [0]));
    expect(bottom).toMatchObject({ batter: 1, rivalBatter: 2 });
    expect(batterNumber(top)).toBe(2);
    expect(batterNumber(bottom)).toBe(2);
  });

  it('ends the half-inning at three outs, even with batters left', () => {
    let s = newGame();
    s = strikeOut(s);
    s = strikeOut(s);
    expect(halfOver(s)).toBeNull();
    s = strikeOut(s);
    expect(s).toMatchObject({ outs: MAX_OUTS, batter: 4 });
    expect(halfOver(s)).toBe('outs');
    // That ends the half-inning, not the game.
    expect(s.over).toBe(false);
  });

  it('puts the batter on base for a hit and clears the strikes for the next batter', () => {
    let s = newGame();
    s = applyStrike(s).state;
    s = applyStrike(s).state;
    const hit = applyHit(s, 'single');
    expect(hit.out).toBe(false);
    expect(hit.state).toMatchObject({
      strikes: 0,
      batter: 2,
      outs: 0,
      bases: [true, false, false],
    });
  });

  it('adds runs to the score as they cross the plate', () => {
    const s: GameState = { ...newGame(), bases: [true, true, true] };
    const result = applyHit(s, 'homer');
    expect(result.runs).toBe(4);
    expect(result.state.runs).toBe(4);
    expect(result.state.us).toEqual([4]);
    expect(totals(result.state)).toEqual({ us: 4, them: 0 });
  });

  it('scores for the rival in the bottom half', () => {
    const s = midGame(2, 'bottom', [1, 2], [0, 0], { bases: [false, true, false] });
    const result = applyHit(s, 'double');
    expect(result.runs).toBe(1);
    expect(result.state).toMatchObject({ runs: 1, rivalBatter: 2, batter: 1 });
    expect(result.state.them).toEqual([0, 1]);
    expect(result.state.us).toEqual([1, 2]);
  });

  it('puts a batter out in the field and holds the runners', () => {
    const s: GameState = { ...newGame(), strikes: 2, bases: [true, false, true] };
    const result = applyFieldOut(s);
    expect(result).toMatchObject({ out: true, runs: 0, moves: [] });
    expect(result.state).toMatchObject({ outs: 1, strikes: 0, batter: 2 });
    expect(result.state.bases).toEqual([true, false, true]);
  });

  it('does not end early while there are outs to give and batters to come', () => {
    let s = newGame();
    s = strikeOut(s);
    s = applyHit(s, 'double').state;
    s = strikeOut(s);
    expect(s).toMatchObject({ outs: 2, batter: 4, over: false });
    expect(halfOver(s)).toBeNull();
    expect(s.bases).toEqual([false, true, false]);
  });

  it('never changes the state it is given', () => {
    const before = newGame();
    const copy = structuredClone(before);
    applyStrike(before);
    applyHit(before, 'homer');
    applyFieldOut(before);
    nextHalf(before);
    expect(before).toEqual(copy);
  });
});

describe('the mercy rule', () => {
  it('ends the half-inning at five runs', () => {
    expect(halfOver({ ...newGame(), runs: 4 })).toBeNull();
    expect(halfOver({ ...newGame(), runs: MERCY_RUNS })).toBe('mercy');
    expect(MERCY_RUNS).toBe(5);
  });

  it('stops counting at five: a grand slam with three already in scores two', () => {
    const s = midGame(2, 'top', [0, 3], [0], { bases: [true, true, true] });
    const result = applyHit(s, 'homer');
    expect(result.runs).toBe(2);
    expect(result.state.runs).toBe(5);
    expect(result.state.us).toEqual([0, 5]);
    // Everybody still runs home.
    expect(result.moves.filter((m) => m.to === 4)).toHaveLength(4);
    expect(halfOver(result.state)).toBe('mercy');
  });

  it('is the same for the rival', () => {
    const s = midGame(3, 'bottom', [0, 0, 0], [0, 0, 4], { runs: 4, bases: [true, false, false] });
    const result = applyHit(s, 'homer');
    expect(result.runs).toBe(1);
    expect(result.state.them).toEqual([0, 0, 5]);
    expect(halfOver(result.state)).toBe('mercy');
  });

  it('counts nothing more once the cap is reached', () => {
    const s = midGame(1, 'top', [5], [], { runs: 5, bases: [true, true, true] });
    expect(applyHit(s, 'single').runs).toBe(0);
  });

  it('never lets a half-inning pass five runs, however it is played', () => {
    let s = newGame();
    for (let i = 0; i < 40 && halfOver(s) === null; i++) s = applyHit(s, 'single').state;
    expect(s.runs).toBe(5);
    expect(s.us).toEqual([5]);
  });
});

describe('the innings', () => {
  const finishHalf = (s: GameState) => ({ ...s, outs: MAX_OUTS });

  it('goes from the top to the bottom, then to the top of the next inning', () => {
    const top = applyHit(newGame(), 'single').state;
    const bottom = nextHalf(finishHalf(top));
    expect(bottom).toMatchObject({
      inning: 1,
      half: 'bottom',
      outs: 0,
      strikes: 0,
      runs: 0,
      over: false,
    });
    expect(bottom.bases).toEqual(EMPTY_BASES);
    expect(bottom.them).toEqual([0]);
    const next = nextHalf(finishHalf(bottom));
    expect(next).toMatchObject({ inning: 2, half: 'top', outs: 0, runs: 0, over: false });
    expect(next.us).toEqual([0, 0]);
    expect(next.them).toEqual([0]);
  });

  it('clears the bases and the count at every change of sides', () => {
    const s = midGame(2, 'top', [0, 1], [0], { outs: 3, strikes: 2, bases: [true, true, false] });
    expect(nextHalf(s)).toMatchObject({ bases: EMPTY_BASES, strikes: 0, outs: 0, runs: 0 });
  });

  it('plays the bottom of the 6th when the rival is behind or tied', () => {
    const behind = nextHalf(midGame(6, 'top', [0, 0, 0, 0, 0, 2], [0, 0, 0, 0, 0], { outs: 3 }));
    expect(behind).toMatchObject({ half: 'bottom', over: false });
    const tied = nextHalf(midGame(6, 'top', [0, 0, 0, 0, 0, 2], [2, 0, 0, 0, 0], { outs: 3 }));
    expect(tied).toMatchObject({ half: 'bottom', over: false });
  });

  it('skips the bottom of the 6th when the rival already leads', () => {
    const s = midGame(6, 'top', [0, 0, 0, 0, 0, 1], [3, 0, 0, 0, 0], { outs: 3 });
    const result = nextHalf(s);
    expect(result).toMatchObject({ over: true, winner: 'them', walkOff: false, half: 'top' });
    // The line score crosses out the bottom half.
    expect(lineScore(result).them).toEqual(['3', '0', '0', '0', '0', 'X']);
  });

  it('does not skip an earlier bottom half, whatever the score', () => {
    const s = midGame(3, 'top', [0, 0, 0], [5, 5], { outs: 3 });
    expect(nextHalf(s)).toMatchObject({ half: 'bottom', over: false });
  });

  it('ends the game after the bottom of the 6th with the leader winning', () => {
    const won = nextHalf(midGame(6, 'bottom', [1, 0, 0, 0, 0, 2], [1, 0, 0, 0, 0, 1], { outs: 3 }));
    expect(won).toMatchObject({ over: true, winner: 'us', walkOff: false });
  });

  it('goes to extra innings when it is tied after the 6th', () => {
    const tied = midGame(6, 'bottom', [1, 0, 0, 0, 0, 1], [0, 0, 2, 0, 0, 0], { outs: 3 });
    const seventh = nextHalf(tied);
    expect(seventh).toMatchObject({ inning: 7, half: 'top', over: false, winner: null });
    expect(seventh.us).toEqual([1, 0, 0, 0, 0, 1, 0]);
  });

  it('never ends the game on a tie, however long it goes', () => {
    let s = newGame();
    for (let i = 0; i < 40; i++) {
      s = nextHalf({ ...s, outs: MAX_OUTS });
      expect(s.over).toBe(false);
    }
    expect(s.inning).toBe(21);
  });

  it('ends an extra inning when one side leads at the end of it', () => {
    const top = midGame(7, 'top', [0, 0, 0, 0, 0, 0, 2], [0, 0, 0, 0, 0, 0], { outs: 3 });
    const bottom = nextHalf(top);
    expect(bottom).toMatchObject({ half: 'bottom', over: false });
    const end = nextHalf({ ...bottom, outs: MAX_OUTS });
    expect(end).toMatchObject({ over: true, winner: 'us' });
    // And a rival ahead after the top of an extra inning means no bottom is played.
    const behind = midGame(8, 'top', [0, 0, 0, 0, 0, 0, 1, 0], [0, 0, 0, 0, 0, 0, 1], { outs: 3 });
    expect(nextHalf(behind)).toMatchObject({ over: false, half: 'bottom' });
    const ahead = midGame(8, 'top', [0, 0, 0, 0, 0, 0, 1, 0], [0, 0, 0, 0, 0, 0, 2], { outs: 3 });
    expect(nextHalf(ahead)).toMatchObject({ over: true, winner: 'them' });
  });
});

describe('a walk-off', () => {
  it('ends the game on the rival run that takes the lead in the bottom of the 6th', () => {
    const s = midGame(6, 'bottom', [0, 0, 0, 0, 0, 2], [0, 0, 0, 0, 0, 0], {
      bases: [true, true, false],
    });
    const result = applyHit(s, 'homer');
    expect(result.state).toMatchObject({ over: true, winner: 'them', walkOff: true });
    expect(result.runs).toBe(3);
    expect(totals(result.state)).toEqual({ us: 2, them: 3 });
  });

  it('counts only the runs up to the winning run', () => {
    const s = midGame(6, 'bottom', [0, 0, 0, 0, 0, 2], [0, 0, 0, 0, 0, 0], {
      bases: [true, true, true],
    });
    const result = applyHit(s, 'homer');
    expect(result.runs).toBe(3);
    expect(totals(result.state)).toEqual({ us: 2, them: 3 });
    expect(result.state.walkOff).toBe(true);
    expect(lineScore(result.state).themTotal).toBe(3);
  });

  it('ties are not enough: the game goes on while the rival has only drawn level', () => {
    const s = midGame(6, 'bottom', [0, 0, 0, 0, 0, 2], [0, 0, 0, 0, 0, 0], {
      bases: [false, true, false],
    });
    const result = applyHit(s, 'double');
    expect(result.runs).toBe(1);
    expect(result.state.over).toBe(false);
    const tieing = applyHit(midGame(6, 'bottom', [0, 0, 0, 0, 0, 1], [0, 0, 0, 0, 0, 0]), 'homer');
    expect(tieing.state).toMatchObject({ over: false, walkOff: false });
    expect(totals(tieing.state)).toEqual({ us: 1, them: 1 });
  });

  it('also ends an extra inning', () => {
    const s = midGame(8, 'bottom', [0, 0, 0, 0, 0, 0, 1, 0], [0, 0, 0, 0, 0, 0, 1, 0], {
      bases: [false, false, true],
    });
    const result = applyHit(s, 'single');
    expect(result.state).toMatchObject({ over: true, winner: 'them', walkOff: true });
    expect(result.runs).toBe(1);
  });

  it('is not a walk-off before the last inning', () => {
    const s = midGame(5, 'bottom', [0, 0, 0, 0, 2], [0, 0, 0, 0, 0], { bases: [true, true, true] });
    const result = applyHit(s, 'homer');
    expect(result.state.over).toBe(false);
    expect(result.runs).toBe(4);
  });

  it('applies the mercy cap when it is lower than the winning run', () => {
    const s = midGame(6, 'bottom', [8, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 3], {
      bases: [true, true, true],
    });
    const result = applyHit(s, 'homer');
    expect(result.runs).toBe(2);
    expect(result.state.over).toBe(false);
    expect(halfOver(result.state)).toBe('mercy');
  });
});

describe('the line score', () => {
  it('shows a cell for each half-inning played, and blanks for the rest', () => {
    const s = midGame(2, 'bottom', [1, 3], [0, 2]);
    const line = lineScore(s);
    expect(line.innings).toEqual([1, 2, 3, 4, 5, 6]);
    expect(line.us).toEqual(['1', '3', '', '', '', '']);
    expect(line.them).toEqual(['0', '2', '', '', '', '']);
    expect(line).toMatchObject({ usTotal: 4, themTotal: 2 });
  });

  it('shows the runs on the board as they arrive, not as they were scored', () => {
    const s = midGame(2, 'top', [1, 4], [0]);
    expect(lineScore(s, 2).us).toEqual(['1', '2', '', '', '', '']);
    expect(lineScore(s, 2).usTotal).toBe(3);
    expect(lineScore(s, 2).themTotal).toBe(0);
    const bottom = midGame(2, 'bottom', [1, 4], [0, 3]);
    expect(lineScore(bottom, 1).them).toEqual(['0', '1', '', '', '', '']);
    expect(lineScore(bottom, 1).us).toEqual(['1', '4', '', '', '', '']);
  });

  it('crosses out a bottom half that was not needed, and only then', () => {
    const over = nextHalf(midGame(6, 'top', [0, 0, 0, 0, 0, 1], [3, 0, 0, 0, 0], { outs: 3 }));
    expect(lineScore(over).them[5]).toBe('X');
    const early = midGame(3, 'top', [0, 0, 0], [0, 0]);
    expect(lineScore(early).them[2]).toBe('');
  });

  it('shows the last six innings once the game is in extra innings', () => {
    const us = [0, 0, 0, 0, 0, 0, 1, 0];
    const them = [0, 0, 0, 0, 0, 0, 1];
    const line = lineScore(midGame(8, 'top', us, them, { runs: 0 }));
    expect(line.innings).toEqual([3, 4, 5, 6, 7, 8]);
    expect(line.us).toEqual(['0', '0', '0', '0', '1', '0']);
    expect(line.them).toEqual(['0', '0', '0', '0', '1', '']);
    // The totals still count the whole game.
    expect(line).toMatchObject({ usTotal: 1, themTotal: 1 });
  });
});

describe('pitching', () => {
  it('gives the rival a single 65%, a double 25%, a triple 8% and a home run 2%', () => {
    expect(CPU_HIT_WEIGHTS).toEqual({ single: 0.65, double: 0.25, triple: 0.08, homer: 0.02 });
    expect(Object.values(CPU_HIT_WEIGHTS).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
    expect(cpuHitFor(0)).toBe('single');
    expect(cpuHitFor(0.6499)).toBe('single');
    expect(cpuHitFor(0.65)).toBe('double');
    expect(cpuHitFor(0.8999)).toBe('double');
    expect(cpuHitFor(0.9)).toBe('triple');
    expect(cpuHitFor(0.9799)).toBe('triple');
    expect(cpuHitFor(0.98)).toBe('homer');
    expect(cpuHitFor(0.9999)).toBe('homer');
    // Out-of-range input is kept in range.
    expect(cpuHitFor(-1)).toBe('single');
    expect(cpuHitFor(7)).toBe('homer');
  });

  it('makes the hits in about the right proportions over a sweep of the range', () => {
    const counts: Record<Hit, number> = { single: 0, double: 0, triple: 0, homer: 0 };
    for (let i = 0; i < 1000; i++) counts[cpuHitFor((i + 0.5) / 1000)]++;
    expect(counts).toEqual({ single: 650, double: 250, triple: 80, homer: 20 });
  });

  it('calls the strikes on the rival and rings up the third', () => {
    expect(pitchStrikeCall(1)).toEqual({ title: 'Strike 1!', spoken: 'Strike one!', out: false });
    expect(pitchStrikeCall(2).spoken).toBe('Strike two!');
    expect(pitchStrikeCall(3)).toEqual({
      title: 'Strike 3! Strikeout!',
      spoken: 'Strike three! Strikeout!',
      out: true,
    });
  });
});

describe('the announcer', () => {
  it('counts the innings', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101].map(ordinal)).toEqual([
      '1st',
      '2nd',
      '3rd',
      '4th',
      '11th',
      '12th',
      '13th',
      '21st',
      '22nd',
      '23rd',
      '101st',
    ]);
  });

  it('starts each half-inning', () => {
    expect(inningSpeech(3, 'top')).toBe("Top of the 3rd. You're up to bat!");
    expect(inningSpeech(3, 'bottom')).toBe('Bottom of the 3rd. Time to pitch!');
    expect(inningSpeech(12, 'bottom')).toBe('Bottom of the 12th. Time to pitch!');
    expect(inningSpeech(13, 'top')).toBe("Extra innings. You're up to bat!");
    expect(inningSpeech(30, 'bottom')).toBe('Extra innings. Time to pitch!');
    expect(inningBanner(4, 'top')).toEqual({
      title: 'Top of the 4th',
      detail: "You're up to bat!",
    });
    expect(inningBanner(7, 'bottom').title).toBe('Bottom of the 7th');
  });

  it('ends a half-inning with the outs or the mercy rule, and says who leads', () => {
    expect(halfEndSpeech('outs')).toBe('Three outs!');
    expect(halfEndSpeech('mercy')).toBe("Mercy rule! That's five runs.");
    expect(halfEndTitle('mercy')).toBe('Mercy rule!');
    expect(leadSpeech(3)).toBe('You lead by 3!');
    expect(leadSpeech(-1)).toBe('They lead by 1!');
    expect(leadSpeech(0)).toBe('All tied up!');
    expect(leadSpeech(31)).toBe('You lead by more than 30!');
    expect(leadSpeech(-99)).toBe('They lead by more than 30!');
  });

  it('describes a rival hit', () => {
    expect(cpuHitSpeech('single')).toBe('They hit a single!');
    expect(cpuHitSpeech('homer')).toBe('They hit a home run!');
    expect(hitWord('triple')).toBe('triple');
    expect(rivalHitTitle(TEAMS[0], hitWord('homer'))).toBe('Mud Hens home run!');
  });

  it('calls the final score, up to the most there is a clip for', () => {
    expect(finalSpeech(1)).toBe('You scored 1 run!');
    expect(finalSpeech(30)).toBe('You scored 30 runs!');
    expect(finalSpeech(31)).toBe('You scored more than 30 runs!');
    expect(MAX_SPOKEN_RUNS).toBe(30);
  });

  it('has a recorded clip for every line it can say', () => {
    const lines = new Set(VOICE_LINES.map(normalizeSpeech));
    const said: string[] = [PLAY_BALL, EXTRA_INNINGS, YOU_WIN, POP_OUT_SPEECH, GROUND_OUT_SPEECH];
    for (const hit of Object.keys(BASES_FOR) as Hit[]) said.push(cpuHitSpeech(hit));
    for (const kind of ALL_HIT_KINDS) said.push(hitKindSpeech(kind));
    for (const kind of ALL_OUT_KINDS) {
      for (const sac of [false, true]) {
        said.push(outSpeech({ kind, fielder: 'SS', zone: 'LC' }, sac));
      }
    }
    for (let n = 0; n <= 4; n++) {
      for (const called of [true, false]) said.push(strikeCall(n, called).spoken);
      said.push(pitchStrikeCall(n).spoken);
    }
    for (let inning = 1; inning <= 40; inning++) {
      said.push(inningSpeech(inning, 'top'), inningSpeech(inning, 'bottom'));
    }
    for (const reason of ['outs', 'mercy'] as const) said.push(halfEndSpeech(reason));
    for (let lead = -200; lead <= 200; lead++) said.push(leadSpeech(lead));
    for (let runs = 0; runs <= 200; runs++) said.push(finalSpeech(runs));
    for (const team of TEAMS) said.push(matchupSpeech(team), loseSpeech(team), walkOffSpeech(team));
    const missing = said.filter((line) => !lines.has(normalizeSpeech(line)));
    expect([...new Set(missing)]).toEqual([]);
  });
});

describe('the rival', () => {
  it('has about eighteen real minor league teams, with distinct names and short names', () => {
    expect(TEAMS.length).toBeGreaterThanOrEqual(16);
    expect(new Set(TEAMS.map((t) => t.id)).size).toBe(TEAMS.length);
    expect(new Set(TEAMS.map((t) => t.abbr)).size).toBe(TEAMS.length);
    expect(new Set(TEAMS.map(teamName)).size).toBe(TEAMS.length);
    expect(TEAMS.map((t) => t.nickname)).toContain('Mud Hens');
  });

  it('has every field filled in properly', () => {
    for (const team of TEAMS) {
      expect(team.id).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(team.abbr).toMatch(/^[A-Z]{3}$/);
      expect(['AAA', 'AA', 'A']).toContain(team.level);
      expect(team.city.length).toBeGreaterThan(1);
      expect(team.nickname.length).toBeGreaterThan(1);
      expect(Number.isInteger(team.jersey)).toBe(true);
      expect(team.jersey).toBeGreaterThanOrEqual(0);
      expect(team.jersey).toBeLessThanOrEqual(0xffffff);
    }
    // All three levels are there.
    expect(new Set(TEAMS.map((t) => t.level))).toEqual(new Set(['AAA', 'AA', 'A']));
  });

  it('is picked at random, covering the whole list', () => {
    expect(pickRival(0)).toBe(TEAMS[0]);
    expect(pickRival(0.9999)).toBe(TEAMS[TEAMS.length - 1]);
    expect(pickRival(1)).toBe(TEAMS[TEAMS.length - 1]);
    expect(pickRival(-1)).toBe(TEAMS[0]);
    const seen = new Set(TEAMS.map((_, i) => pickRival((i + 0.5) / TEAMS.length)));
    expect(seen.size).toBe(TEAMS.length);
  });

  it('names our team from the player, falling back to YOU', () => {
    const rival = TEAMS[0];
    expect(ourAbbr('Kevin', rival)).toBe('KEV');
    expect(ourAbbr('ava', rival)).toBe('AVA');
    expect(ourAbbr("D'Arcy", rival)).toBe('DAR');
    expect(ourAbbr(undefined, rival)).toBe('YOU');
    expect(ourAbbr('', rival)).toBe('YOU');
    expect(ourAbbr('7', rival)).toBe('YOU');
    expect(ourAbbr('Al', rival)).toBe('AL');
    // Never the same as the rival's.
    expect(ourAbbr('Tolly', rival)).toBe('YOU');
  });

  it('puts the rival in a team colour and a darker cap', () => {
    expect(darken(0xffffff, 0.5)).toBe(0x808080);
    expect(darken(0xe5702a, 1)).toBe(0xe5702a);
    expect(darken(0x123456, 0)).toBe(0);
    const colours = coloursOf(TEAMS[0]);
    expect(colours.shirt).toBe(TEAMS[0].jersey);
    expect(colours.cap).not.toBe(colours.shirt);
    expect(OUR_COLOURS.shirt).not.toBe(OUR_COLOURS.cap);
  });

  it('speaks lines that name only the nickname or the city and nickname', () => {
    const [mudHens] = TEAMS;
    expect(matchupSpeech(mudHens)).toBe('Today you play the Toledo Mud Hens!');
    expect(loseSpeech(mudHens)).toBe('The Mud Hens win!');
    expect(walkOffSpeech(mudHens)).toBe('Walk-off! The Mud Hens win!');
    expect(scoreLine(mudHens, 4, 2)).toBe('You 4 – Mud Hens 2');
    expect(outcomeText(mudHens, 9, 6)).toBe('You beat the Toledo Mud Hens 9–6!');
    expect(outcomeText(mudHens, 3, 4)).toBe('The Toledo Mud Hens beat you 4–3.');
  });
});

describe('the umpire', () => {
  it('calls strikes one and two, swinging or looking', () => {
    expect(strikeCall(1, false)).toEqual({ title: 'Strike 1!', spoken: 'Strike one!', out: false });
    expect(strikeCall(2, true)).toEqual({
      title: 'Called strike 2!',
      spoken: 'Called strike two!',
      out: false,
    });
  });

  it('rings up the batter on the third', () => {
    expect(strikeCall(3, false)).toMatchObject({ out: true, spoken: 'Strike three! You are out!' });
    expect(strikeCall(3, true).title).toContain('looking');
  });

  it('shows outs and strikes as dots', () => {
    expect(dots(0, 3)).toBe('○○○');
    expect(dots(2, 3)).toBe('●●○');
    expect(dots(5, 3)).toBe('●●●');
  });

  it('eases towards a goal the same at any frame rate', () => {
    let a = 0;
    for (let i = 0; i < 60; i++) a = easeToward(a, 10, 4, 1 / 60);
    let b = 0;
    for (let i = 0; i < 30; i++) b = easeToward(b, 10, 4, 1 / 30);
    expect(a).toBeCloseTo(b, 6);
  });
});

describe('pitches and hits in flight', () => {
  it('zips from where it is to where it is going', () => {
    const out = at(0, 0, 0);
    expect(dashPosition(at(0, 2, -4), CONTACT, 0, out)).toEqual(at(0, 2, -4));
    expect(dashPosition(at(0, 2, -4), CONTACT, 1, out)).toEqual(CONTACT);
    expect(dashPosition(at(0, 2, -4), CONTACT, 2, out)).toEqual(CONTACT);
  });

  it('measures the wall from the poles to centre field', () => {
    expect(wallRadius(FOUL_ANGLE)).toBeCloseTo(WALL_POLE, 6);
    expect(wallRadius(-FOUL_ANGLE)).toBeCloseTo(WALL_POLE, 6);
    expect(wallRadius(0)).toBeCloseTo(WALL_CENTRE, 6);
    expect(wallRadius(0.3)).toBeLessThan(WALL_CENTRE);
    expect(wallRadius(0.3)).toBeGreaterThan(WALL_POLE);
  });

  it('converts between field angles and points', () => {
    const p = fieldPoint(0.4, 20);
    expect(Math.hypot(p.x, p.z)).toBeCloseTo(20, 6);
    expect(fieldAngle(p)).toBeCloseTo(0.4, 6);
    expect(fieldPoint(0, 10).z).toBeCloseTo(-10, 6);
    expect(fieldPoint(0.5, 10).x).toBeGreaterThan(0);
  });

  it('lays out the bases a base-side apart, with the mound between home and second', () => {
    expect(BASE_SPOTS).toHaveLength(4);
    for (let i = 0; i < 4; i++) {
      const a = BASE_SPOTS[i];
      const b = BASE_SPOTS[(i + 1) % 4];
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeCloseTo(BASE_SIDE, 6);
    }
    expect(BASE_SPOTS[1].x).toBeGreaterThan(0);
    expect(BASE_SPOTS[3].x).toBeLessThan(0);
  });

  it('follows the base paths round and back to home', () => {
    const out = at(0, 0, 0);
    for (let i = 0; i <= 4; i++) {
      const p = basePathPoint(i * BASE_SIDE, out);
      const spot = BASE_SPOTS[i % 4];
      expect(p.x).toBeCloseTo(spot.x, 6);
      expect(p.z).toBeCloseTo(spot.z, 6);
    }
    expect(LAP).toBe(4 * BASE_SIDE);
    const half = basePathPoint(BASE_SIDE / 2, out);
    expect(half.x).toBeCloseTo(BASE_SPOTS[1].x / 2, 6);
    expect(basePathPoint(999, out).z).toBeCloseTo(0, 6);
  });
});

describe('the camera', () => {
  const SCREENS: [number, number][] = [
    [360, 640],
    [390, 844],
    [412, 915],
    [844, 390],
    [768, 1024],
    [1024, 768],
    [1280, 800],
    [1366, 768],
  ];

  /** Screen row of a world point as the batting view shows it. */
  const rowOf = (w: number, h: number, p: Vec) => {
    const fit = fitView(w, h);
    const camera = new PerspectiveCamera(fit.fov, w / h, 0.3, 600);
    camera.setViewOffset(w, h, 0, fit.shift, w, h);
    const home = homeView(w / h);
    camera.position.set(home.cam.x, home.cam.y, home.cam.z);
    camera.lookAt(home.look.x, home.look.y, home.look.z);
    camera.updateMatrixWorld();
    const v = new Vector3(p.x, p.y, p.z).project(camera);
    return { row: ((1 - v.y) / 2) * h, col: ((v.x + 1) / 2) * w };
  };

  it.each(SCREENS)(
    'keeps the pitcher and the plate clear of the question and answers at %ix%i',
    (w, h) => {
      const band = playBand(w, h);
      const pitcher = rowOf(w, h, at(0, 3, -8.2));
      const plate = rowOf(w, h, at(0, 0, 0));
      expect(pitcher.row).toBeGreaterThanOrEqual(band.top - 2);
      expect(plate.row).toBeLessThanOrEqual(band.bottom + 2);
      expect(pitcher.col).toBeGreaterThan(0);
      expect(pitcher.col).toBeLessThan(w);
    },
  );

  it.each(SCREENS)('picks a sensible field of view at %ix%i', (w, h) => {
    const fit = fitView(w, h);
    expect(fit.fov).toBeGreaterThanOrEqual(30);
    expect(fit.fov).toBeLessThanOrEqual(88);
    expect(Number.isFinite(fit.shift)).toBe(true);
  });

  const BOARD_SCREENS: [number, number][] = [
    [360, 640],
    [360, 740],
    [390, 844],
    [412, 915],
    [768, 1024],
    [1024, 768],
    [1366, 1024],
    [844, 390],
    [667, 375],
    [640, 360],
    [568, 320],
  ];

  it.each(BOARD_SCREENS)(
    'keeps the whole scoreboard face off the top of the batting view at %ix%i',
    (w, h) => {
      const bottom = rowOf(w, h, at(BOARD.x, BOARD.y - BOARD.height / 2, BOARD.z)).row;
      const top = rowOf(w, h, at(BOARD.x, BOARD.y + BOARD.height / 2, BOARD.z)).row;
      // The bottom edge is above row 0, so no part of the face peeks out behind the buttons.
      expect(bottom).toBeLessThan(-4);
      expect(top).toBeLessThan(bottom);
    },
  );

  const SHORT: [number, number][] = [
    [568, 320],
    [640, 360],
    [667, 375],
    [844, 390],
  ];

  it('stacks the HUD on any screen held upright, phone or tablet', () => {
    expect(hudLayout(390, 844)).toBe('stacked');
    expect(hudLayout(360, 640)).toBe('stacked');
    expect(hudLayout(600, 900)).toBe('stacked');
    // A phone on its side is as narrow, but it is wide: it must not get the upright layout.
    for (const [w, h] of [
      [568, 320],
      [640, 360],
      [667, 375],
    ]) {
      expect(hudLayout(w, h)).toBe('compact');
    }
    expect(hudLayout(844, 390)).toBe('standard');
    // A tablet held upright is wider than a phone but still tall: the question goes under the
    // scorebug rather than at the top centre where it would sit on it.
    expect(hudLayout(768, 1024)).toBe('stacked');
    expect(hudLayout(1024, 1366)).toBe('stacked');
    expect(hudLayout(1024, 768)).toBe('standard');
    expect(hudLayout(1366, 1024)).toBe('standard');
  });

  it.each([
    [768, 1024],
    [1024, 1366],
  ])(
    'leaves a portrait tablet plenty of field between the question and answers at %ix%i',
    (w, h) => {
      const band = playBand(w, h);
      expect(band.bottom - band.top).toBeGreaterThanOrEqual(300);
      const fit = fitView(w, h);
      expect(fit.fov).toBeLessThanOrEqual(88);
      expect(rowOf(w, h, at(0, 3, -8.2)).row).toBeGreaterThanOrEqual(band.top - 2);
      expect(rowOf(w, h, at(0, 0, 0)).row).toBeLessThanOrEqual(band.bottom + 2);
    },
  );

  it('moves a question that lands on the scorebug to just below it, and only then', () => {
    const bug = { left: 12, top: 70, right: 309, bottom: 143 };
    const clash = { left: 150, top: 12, right: 700, bottom: 110 };
    const clear = { left: 330, top: 12, right: 700, bottom: 110 };
    expect(rectsOverlap(clash, bug)).toBe(true);
    expect(rectsOverlap(clear, bug)).toBe(false);
    // Edges that only touch do not count.
    expect(rectsOverlap({ left: 309, top: 70, right: 500, bottom: 143 }, bug)).toBe(false);
    expect(questionTopBelowBug(clear, bug)).toBeNull();
    // Just touching the scorebug's edge (as on an 844x390 phone) is left where it is.
    const edge = { left: bug.right - QUESTION_SLACK + 1, top: 12, right: 540, bottom: 107 };
    expect(rectsOverlap(edge, bug)).toBe(true);
    expect(questionTopBelowBug(edge, bug)).toBeNull();
    expect(questionTopBelowBug(clash, bug)).toBe(143 + QUESTION_GAP);
    expect(QUESTION_GAP).toBe(8);
  });

  it.each(SHORT)('leaves a short landscape phone at least 150px of field at %ix%i', (w, h) => {
    const band = playBand(w, h);
    expect(band.bottom - band.top).toBeGreaterThanOrEqual(150);
    const fit = fitView(w, h);
    expect(fit.fov).toBeLessThanOrEqual(88);
    // The pitcher's cap down to the umpire's waist fits inside the band.
    const pitcher = rowOf(w, h, at(0, 3, -8.2));
    const umpire = rowOf(w, h, at(1.3, 0.9, 3.4));
    expect(pitcher.row).toBeGreaterThanOrEqual(band.top - 2);
    expect(umpire.row).toBeLessThanOrEqual(band.bottom + 2);
    expect(umpire.row - pitcher.row).toBeLessThanOrEqual(band.bottom - band.top);
  });

  it('takes a measured band over the worked-out one', () => {
    const measured = { top: 120, bottom: 300 };
    const fit = fitView(568, 320, measured);
    // The field of view and shift are worked out for the band given.
    expect(fit).not.toEqual(fitView(568, 320));
    expect(Number.isFinite(fit.shift)).toBe(true);
  });

  it('has room for the pitcher and the batter side by side on the narrowest phone', () => {
    const batter = rowOf(360, 640, at(-1.5, 1, 0));
    const ump = rowOf(360, 640, at(1.3, 1, 3.4));
    expect(batter.col).toBeGreaterThan(0);
    expect(ump.col).toBeLessThan(360);
  });

  it('holds the batting view until the ball has left the plate, then follows it', () => {
    const home = homeView(0.5);
    const cam = at(0, 0, 0);
    const look = at(0, 0, 0);
    followGoal(at(0, 1, 0), cam, look, home);
    expect(cam).toMatchObject({ x: home.cam.x, z: home.cam.z });
    expect(look.z).toBeCloseTo(home.look.z, 6);
    followGoal(at(-10, 8, -30), cam, look, home);
    expect(look.x).toBeLessThan(-5);
    expect(look.z).toBeCloseTo(-30, 6);
    expect(cam.y).toBeGreaterThan(home.cam.y);
  });

  it('stays near home so it never ends up inside the stands', () => {
    for (const aspect of [0.46, 1, 2.2]) {
      const cam = at(0, 0, 0);
      followGoal(at(40, 20, -60), cam, at(0, 0, 0), homeView(aspect));
      expect(Math.abs(cam.x)).toBeLessThan(6);
      expect(cam.z).toBeGreaterThan(0);
    }
  });

  it('comes down a little on a wide screen so people fill more of the picture', () => {
    expect(homeView(2.2).cam.y).toBeLessThan(homeView(0.46).cam.y);
    expect(homeView(0.3)).toEqual(homeView(0.5));
    expect(homeView(5)).toEqual(homeView(2.5));
  });
});

describe('the view from the mound', () => {
  const SCREENS: [number, number][] = [
    [360, 640],
    [390, 844],
    [768, 1024],
    [1024, 768],
    [1366, 768],
    [844, 390],
    [568, 320],
  ];

  /** Screen position of a world point as the pitching view shows it. */
  const seen = (w: number, h: number, p: Vec) => {
    const band = playBand(w, h);
    const fit = fitMoundView(w, h, band);
    const camera = new PerspectiveCamera(fit.fov, w / h, 0.3, 600);
    camera.setViewOffset(w, h, 0, fit.shift, w, h);
    const view = moundView(w / h);
    camera.position.set(view.cam.x, view.cam.y, view.cam.z);
    camera.lookAt(view.look.x, view.look.y, view.look.z);
    camera.updateMatrixWorld();
    const v = new Vector3(p.x, p.y, p.z).project(camera);
    return { row: ((1 - v.y) / 2) * h, col: ((v.x + 1) / 2) * w };
  };

  it('sits behind the pitcher, high enough to see over him, looking in at the plate', () => {
    for (const aspect of [0.46, 1, 1.6, 2.4]) {
      const { cam, look } = moundView(aspect);
      expect(cam.z).toBeLessThan(MOUND_Z);
      expect(cam.y).toBeGreaterThan(3);
      expect(look.z).toBeGreaterThan(0);
      expect(Math.abs(cam.x)).toBeLessThan(2);
    }
  });

  it('comes down a little on a wide screen, and holds still beyond the usual shapes', () => {
    expect(moundView(2.2).cam.y).toBeLessThan(moundView(0.46).cam.y);
    expect(moundView(0.3)).toEqual(moundView(0.5));
    expect(moundView(5)).toEqual(moundView(2.5));
  });

  it.each(SCREENS)('picks a sensible field of view at %ix%i', (w, h) => {
    const fit = fitMoundView(w, h);
    expect(fit.fov).toBeGreaterThanOrEqual(24);
    expect(fit.fov).toBeLessThanOrEqual(88);
    expect(Number.isFinite(fit.shift)).toBe(true);
  });

  it.each(SCREENS)(
    'keeps the pitcher, the plate and the umpire between the question and the answers at %ix%i',
    (w, h) => {
      const band = playBand(w, h);
      const umpire = seen(w, h, at(1.3, 2.6, 3.4));
      const feet = seen(w, h, at(0, 0.45, MOUND_Z));
      const plate = seen(w, h, at(0, 0, 0));
      expect(umpire.row).toBeGreaterThanOrEqual(band.top - 2);
      expect(feet.row).toBeLessThanOrEqual(band.bottom + 2);
      expect(plate.row).toBeGreaterThan(umpire.row);
      expect(plate.row).toBeLessThan(feet.row);
      for (const spot of [umpire, feet, plate]) {
        expect(spot.col).toBeGreaterThan(0);
        expect(spot.col).toBeLessThan(w);
      }
    },
  );

  it.each(SCREENS)('has the batter, catcher and umpire all on screen at %ix%i', (w, h) => {
    for (const p of [at(0, 1.5, 0), at(0, 1.2, 1.2), at(1.3, 1.5, 3.4)]) {
      const spot = seen(w, h, p);
      expect(spot.col).toBeGreaterThan(0);
      expect(spot.col).toBeLessThan(w);
    }
  });
});

describe('plays in the field', () => {
  it('arcs a ball over the straight line, and lands it where it was going', () => {
    const out = at(0, 0, 0);
    const from = at(0, 1, 0);
    const to = at(-2, 1.5, -5);
    expect(arcPosition(from, to, 0, 6, out)).toEqual(from);
    expect(arcPosition(from, to, 1, 6, out)).toEqual(to);
    arcPosition(from, to, 0.5, 6, out);
    expect(out.x).toBeCloseTo(-1, 6);
    expect(out.z).toBeCloseTo(-2.5, 6);
    expect(out.y).toBeCloseTo(1.25 + 6, 6);
    // No lift is a straight line.
    expect(arcPosition(from, to, 0.5, 0, out).y).toBeCloseTo(1.25, 6);
  });

  it('rolls a ground ball in hops that die away to the ground', () => {
    const out = at(0, 0, 0);
    const from = at(0, 1, 0);
    const to = at(-2, BALL_RADIUS, -4);
    expect(groundBallPosition(from, to, 0, out).y).toBeCloseTo(BALL_RADIUS, 6);
    expect(groundBallPosition(from, to, 1, out).y).toBeCloseTo(BALL_RADIUS, 6);
    expect(groundBallPosition(from, to, 1, out).z).toBeCloseTo(-4, 6);
    let top = 0;
    for (let i = 0; i <= 20; i++) {
      const y = groundBallPosition(from, to, i / 20, out).y;
      expect(y).toBeGreaterThanOrEqual(BALL_RADIUS - 1e-9);
      top = Math.max(top, y);
    }
    expect(top).toBeGreaterThan(BALL_RADIUS + 0.2);
  });

  it('throws to first base, which is on the first base side', () => {
    expect(FIRST_BASE).toEqual(BASE_SPOTS[1]);
    expect(FIRST_BASE.x).toBeGreaterThan(0);
  });

  it('dresses the fielders, the pitcher and the catcher in a team colour', () => {
    const colours = { shirt: 0x336699, cap: 0x112233 };
    const fielder = createFielder('SS', 0);
    const pitcher = createPitcher();
    const catcher = createCatcher();
    expect(() => {
      fielder.setColours(colours);
      pitcher.setColours(colours);
      catcher.setColours(colours);
    }).not.toThrow();
  });
});

describe('the view of a hit', () => {
  const SCREENS: [number, number][] = [
    [390, 844],
    [844, 390],
    [568, 320],
    [768, 1024],
    [1366, 1024],
  ];

  it('keeps everything below the scorebug and leaves the foot of the screen to the field', () => {
    expect(hitBand(390, 844, 150)).toEqual({ top: 158, bottom: 832 });
    const guess = hitBand(390, 844);
    expect(guess.top).toBeGreaterThan(100);
    expect(guess.bottom).toBeGreaterThan(guess.top);
    expect(centreShift(800, { top: 100, bottom: 700 })).toBe(0);
    expect(centreShift(800, { top: 200, bottom: 700 })).toBe(-50);
  });

  it.each(SCREENS)(
    'closes a home run on the whole scoreboard and the fireworks at %ix%i',
    (w, h) => {
      const fit = fitView(w, h);
      const band = hitBand(w, h);
      const shot = fireworksFit(w, h, fit.fov, band);
      expect(shot.fov).toBeGreaterThanOrEqual(fit.fov);
      // A little wider than the batting view, never a lurch to a fisheye.
      expect(shot.fov).toBeLessThanOrEqual(fit.fov + 12);
      const cam = at(0, 0, 0);
      const look = at(0, 0, 0);
      followGoal(fireworksAim(), cam, look, homeView(w / h));
      // The scoreboard's four corners and the furthest the sparks reach either way.
      const spots = [
        ...[-1, 1].flatMap((sx) =>
          [-1, 1].map((sy) =>
            at(BOARD.x + (sx * BOARD.width) / 2, BOARD.y + (sy * BOARD.height) / 2, BOARD.z),
          ),
        ),
        ...[-1, 1].flatMap((sx) =>
          [-1, 1].map((sy) =>
            at(
              FIREWORKS_CENTRE.x + sx * BURST_RADIUS,
              FIREWORKS_CENTRE.y + sy * BURST_RADIUS,
              FIREWORKS_CENTRE.z,
            ),
          ),
        ),
      ];
      expect(fireworksPoints()).toEqual(spots.slice(0, 4).concat(spots.slice(4)));
      for (const p of spots) {
        const screen = project(p, cam, look, shot.fov, w, h);
        const row = screen.y - shot.shift;
        expect(row).toBeGreaterThanOrEqual(band.top);
        expect(row).toBeLessThanOrEqual(band.bottom);
        expect(screen.x).toBeGreaterThanOrEqual(0);
        expect(screen.x).toBeLessThanOrEqual(w);
      }
    },
  );

  const HITS = ['single', 'double', 'triple'] as const;
  it.each(SCREENS)(
    'ends a single, double or triple with the scoreboard clear of the scorebug at %ix%i',
    (w, h) => {
      const fit = fitView(w, h);
      const band = hitBand(w, h);
      const home = homeView(w / h);
      const lift = (band.top + band.bottom) / 2 - h / 2;
      /** Screen row of the ball, with the aim as given. */
      const ballRow = (ball: Vec, cam: Vec, look: Vec) =>
        project(ball, cam, look, fit.fov, w, h).y + lift;
      for (const hit of HITS) {
        for (const side of [-1, 1] as const) {
          for (const roll of [0, 0.5, 1]) {
            for (const index of HIT_KINDS[hit].keys()) {
              const plan = battedHit(hit, side, roll, index);
              const ball = at(0, 0, 0);
              const cam = at(0, 0, 0);
              const look = at(0, 0, 0);
              const free = at(0, 0, 0);
              for (let t = 0; t <= plan.end + 0.5; t += 0.1) {
                plan.position(t, ball);
                followGoal(ball, cam, look, home);
                Object.assign(free, look);
                keepBoardClear(ball, cam, look, fit.fov, w, h, band);
                // Tilting for the scoreboard never loses a ball that was in view.
                const before = ballRow(ball, cam, free);
                if (before >= band.top && before <= band.bottom) {
                  expect(ballRow(ball, cam, look)).toBeGreaterThanOrEqual(band.top);
                  expect(ballRow(ball, cam, look)).toBeLessThanOrEqual(band.bottom);
                }
                if (t < plan.end) continue;
                // Once the ball has come to rest the scoreboard is clear of the HUD: wholly in the
                // band below the scorebug, or at least not under the scorebug or the buttons.
                expect(boardIsClear(cam, look, fit.fov, w, h, band)).toBe(true);
                // And the ball is in the band.
                expect(ballRow(ball, cam, look)).toBeGreaterThan(band.top);
                expect(ballRow(ball, cam, look)).toBeLessThan(band.bottom);
              }
            }
          }
        }
      }
    },
  );

  it('knows where the HUD sits on the picture', () => {
    const [menu, buttons, bug] = hudRects(844, 390);
    expect(menu.left).toBeLessThan(12);
    expect(buttons.right).toBeGreaterThan(844 - 12);
    expect(bug.bottom).toBeGreaterThan(110);
    const measured = hudRects(844, 390, { left: 12, top: 70, right: 300, bottom: 160 })[2];
    expect(measured.bottom).toBe(164);
  });

  it('leaves the aim alone once the scoreboard is clear', () => {
    const fit = fitView(844, 390);
    const band = hitBand(844, 390);
    const cam = at(0.4, 3.5, 11);
    const look = at(0, 0.5, -30);
    const ball = at(0, 0.2, -30);
    keepBoardClear(ball, cam, look, fit.fov, 844, 390, band);
    const settled = { ...look };
    keepBoardClear(ball, cam, look, fit.fov, 844, 390, band);
    expect(look).toEqual(settled);
  });
});

describe('seeing the ball', () => {
  it("works out the ball's radius on screen from its distance and the field of view", () => {
    // At 90 degrees, tan(45) is 1: radius * (height / 2) / distance.
    expect(ballRadiusPx(10, 90, 800)).toBeCloseTo((BALL_RADIUS * 400) / 10, 6);
    expect(ballRadiusPx(20, 90, 800)).toBeCloseTo(ballRadiusPx(10, 90, 800) / 2, 6);
    expect(ballRadiusPx(10, 45, 800)).toBeGreaterThan(ballRadiusPx(10, 90, 800));
    expect(ballRadiusPx(10, 90, 1600)).toBeCloseTo(ballRadiusPx(10, 90, 800) * 2, 6);
    expect(Number.isFinite(ballRadiusPx(0, 60, 800))).toBe(true);
  });

  it('leaves a ball that is already big enough alone, and never balloons one near the camera', () => {
    expect(ballScale(2, 50, 844)).toBe(1);
    expect(ballScale(0.01, 50, 844)).toBe(1);
  });

  it('scales a far ball up until it is the least size, and no further than the world-size cap', () => {
    const most = MAX_BALL_WORLD_RADIUS / BALL_RADIUS;
    let last = 1;
    for (const distance of [5, 10, 20, 30, 40, 60, 80, 120, 400]) {
      const scale = ballScale(distance, 50, 844);
      expect(scale).toBeGreaterThanOrEqual(last);
      // However the ball is scaled, its radius in the world stays within the cap.
      expect(BALL_RADIUS * scale).toBeLessThanOrEqual(MAX_BALL_WORLD_RADIUS + 1e-9);
      const px = ballRadiusPx(distance, 50, 844) * scale;
      expect(px >= MIN_BALL_PX - 1e-9 || scale === most).toBe(true);
      last = scale;
    }
    expect(BALL_RADIUS * ballScale(400, 50, 844)).toBeCloseTo(MAX_BALL_WORLD_RADIUS, 9);
    // The cap is about a ball's size in the world, so it holds on any screen and fov.
    for (const [fov, h] of [
      [30, 320],
      [88, 390],
      [50, 2000],
    ]) {
      expect(BALL_RADIUS * ballScale(900, fov, h)).toBeLessThanOrEqual(
        MAX_BALL_WORLD_RADIUS + 1e-9,
      );
    }
  });

  it('never enlarges a ball that is near the camera', () => {
    for (const [fov, h] of [
      [35, 320],
      [50, 844],
      [88, 390],
    ]) {
      // Within a few units the ball is already well over the least size on screen.
      for (const distance of [0.01, 1, 3]) {
        expect(ballRadiusPx(distance, fov, h)).toBeGreaterThan(MIN_BALL_PX);
        expect(ballScale(distance, fov, h)).toBe(1);
      }
    }
  });

  it.each([
    [568, 320],
    [390, 844],
    [844, 390],
  ])('keeps the farthest point of a deep home run at least 7px across at %ix%i', (w, h) => {
    const fit = fitView(w, h);
    // The batting view's fov, and the (wider) one the closing shot of the fireworks eases to.
    const fovs = [fit.fov, fireworksFit(w, h, fit.fov, hitBand(w, h)).fov];
    for (const fov of fovs) {
      for (const roll of [0, 0.5, 1]) {
        for (const side of [-1, 1] as const) {
          for (const kindIndex of HIT_KINDS.homer.keys()) {
            const plan = battedHit('homer', side, roll, kindIndex);
            const cam = at(0, 0, 0);
            const look = at(0, 0, 0);
            const far = at(0, 0, 0);
            let farthest = 0;
            for (let t = 0; t <= plan.airTime; t += 0.05) {
              const ball = plan.position(t, at(0, 0, 0));
              followGoal(ball, cam, look, homeView(w / h));
              const d = Math.hypot(ball.x - cam.x, ball.y - cam.y, ball.z - cam.z);
              // Every point of the flight is at least 7px across, and within the world cap.
              const scale = ballScale(d, fov, h);
              expect(ballRadiusPx(d, fov, h) * scale).toBeGreaterThanOrEqual(MIN_BALL_PX - 1e-9);
              expect(BALL_RADIUS * scale).toBeLessThanOrEqual(MAX_BALL_WORLD_RADIUS + 1e-9);
              if (d > farthest) {
                farthest = d;
                Object.assign(far, ball);
              }
            }
            expect(farthest).toBeGreaterThan(40);
            const scale = ballScale(farthest, fov, h);
            expect(ballRadiusPx(farthest, fov, h) * scale).toBeGreaterThanOrEqual(
              MIN_BALL_PX - 1e-9,
            );
          }
        }
      }
    }
  });

  it.each([
    [390, 844],
    [844, 390],
    [768, 1024],
  ])('keeps a ball at the top of a home run clearly visible at %ix%i', (w, h) => {
    const fit = fitView(w, h);
    const plan = battedHit('homer', 1, 0.5, 1);
    const cam = at(0, 0, 0);
    const look = at(0, 0, 0);
    const top = at(0, 0, 0);
    plan.position(plan.airTime / 2, top);
    followGoal(top, cam, look, homeView(w / h));
    const distance = Math.hypot(top.x - cam.x, top.y - cam.y, top.z - cam.z);
    const px = ballRadiusPx(distance, fit.fov, h) * ballScale(distance, fit.fov, h);
    expect(px).toBeGreaterThanOrEqual(MIN_BALL_PX - 1e-9);
  });

  it('turns the glow on and off without needing a canvas', () => {
    const ball = createBall();
    expect(() => {
      ball.setGlow(true);
      ball.setGlow(false);
    }).not.toThrow();
  });
});

describe("the umpire's call on screen", () => {
  it('goes in the question panel on tall, narrow and short screens, and beside the plate on wide ones', () => {
    for (const [w, h] of [
      [360, 740],
      [390, 844],
      [768, 1024],
      [568, 320],
      [640, 360],
      [667, 375],
    ]) {
      expect(callInPanel(w, h)).toBe(true);
    }
    for (const [w, h] of [
      [844, 390],
      [1024, 768],
      [1366, 1024],
    ]) {
      expect(callInPanel(w, h)).toBe(false);
    }
  });
});

describe('the people', () => {
  it('builds a person that can be posed without error, and blends two poses', () => {
    const person = createPerson({ shirt: 0xff0000, pants: 0x0000ff, hat: 'cap' });
    const a = neutralPose();
    const b = neutralPose();
    b.armR.raise = 2;
    b.lean = 1;
    const mid = mixPose(a, b, 0.5, neutralPose());
    expect(mid.armR.raise).toBe(1);
    expect(mid.lean).toBe(0.5);
    person.apply(mid);
    expect(person.root.children.length).toBeGreaterThan(0);
    const hand = person.handWorld('R', new Vector3());
    expect(Number.isFinite(hand.y)).toBe(true);
  });

  it('puts the batter at the plate with the bat meeting the ball where it arrives', () => {
    const batter = createBatter();
    const pos = batter.person.root.position;
    // Beside the plate on the third-base side, not on top of it.
    expect(pos.x).toBeLessThan(-0.5);
    expect(pos.x).toBeGreaterThan(-2.6);
    expect(Math.abs(pos.z)).toBeLessThan(1.5);
    expect(SWING_CONTACT).toBeCloseTo(0.3, 6);
  });

  it('swings through to the follow-through, and can drop the bat', () => {
    const scene = new Scene();
    const batter = createBatter();
    scene.add(batter.person.root);
    batter.swing();
    for (let i = 0; i < 60; i++) batter.mover.update(1 / 60, i / 60);
    const prop = batter.dropBat();
    expect(prop).not.toBeNull();
    expect(batter.dropBat()).toBeNull();
    let alive = true;
    for (let i = 0; i < 400 && alive; i++) alive = prop!.update(1 / 60);
    expect(alive).toBe(false);
    expect(prop!.object.position.y).toBeLessThan(0.2);
  });

  it('dresses the batter in our team colours, like the fielders', () => {
    const batter = createBatter();
    expect(batter.person.materials.shirt.color.getHex()).toBe(OUR_COLOURS.shirt);
    expect(batter.person.materials.hat.color.getHex()).toBe(OUR_COLOURS.cap);
  });

  it('holds the catcher behind the plate with the mitt under the ball', () => {
    const catcher = createCatcher();
    catcher.update(0.016, 0);
    const mitt = catcher.mittPosition(new Vector3());
    expect(mitt.x).toBeCloseTo(GLOVE.x, 1);
    expect(mitt.z).toBeCloseTo(GLOVE.z, 1);
    expect(mitt.y).toBeGreaterThan(0.4);
    expect(mitt.y).toBeLessThan(1.6);
    catcher.pop();
    catcher.update(0.05, 0.1);
  });

  it('lets the pitcher release the ball once, a moment into the throw', () => {
    const pitcher = createPitcher();
    pitcher.windUp();
    for (let i = 0; i < 60; i++) pitcher.update(1 / 60, i / 60);
    expect(pitcher.windTime).toBeGreaterThan(0.9);
    let released = 0;
    pitcher.release(() => released++);
    pitcher.update(0.05, 1);
    expect(released).toBe(0);
    pitcher.update(0.1, 1.05);
    expect(released).toBe(1);
    for (let i = 0; i < 60; i++) pitcher.update(1 / 60, 1.2 + i / 60);
    expect(released).toBe(1);
    expect(pitcher.handPosition(new Vector3()).y).toBeGreaterThan(0.3);
    pitcher.reset();
    expect(pitcher.windTime).toBe(0);
  });

  it('lets the umpire call a strike and go back to standing', () => {
    const umpire = createUmpire();
    umpire.callStrike(true);
    for (let i = 0; i < 90; i++) umpire.update(1 / 60, i / 60);
    umpire.reset();
    umpire.update(0.1, 2);
    expect(umpire.root.position.z).toBeGreaterThan(2);
  });

  it('puts all seven fielders in their places, facing home', () => {
    const ids = Object.keys(FIELDER_SPOTS) as FielderId[];
    expect(ids.sort()).toEqual(['1B', '2B', '3B', 'CF', 'LF', 'RF', 'SS']);
    for (const [i, id] of ids.entries()) {
      const fielder = createFielder(id, i);
      const pos = fielder.mover.person.root.position;
      expect(pos.x).toBeCloseTo(FIELDER_SPOTS[id].x, 6);
      expect(pos.z).toBeCloseTo(FIELDER_SPOTS[id].z, 6);
      expect(fielder.atHome()).toBe(true);
    }
    // First base is on the right, third on the left; the outfielders are further out.
    expect(FIELDER_SPOTS['1B'].x).toBeGreaterThan(0);
    expect(FIELDER_SPOTS['3B'].x).toBeLessThan(0);
    expect(FIELDER_SPOTS.LF.x).toBeLessThan(0);
    expect(FIELDER_SPOTS.RF.x).toBeGreaterThan(0);
    expect(FIELDER_SPOTS.CF.z).toBeLessThan(FIELDER_SPOTS.SS.z - 5);
  });

  it('sends a fielder after the ball and back again', () => {
    const fielder = createFielder('LF', 0);
    let arrived = 0;
    fielder.chase(at(-3, 0, -40), 9, 'scoop', () => arrived++);
    for (let i = 0; i < 60; i++) fielder.mover.update(1 / 60, i / 60);
    expect(arrived).toBe(0);
    expect(fielder.mover.moving).toBe(true);
    for (let i = 0; i < 240; i++) fielder.mover.update(1 / 60, 1 + i / 60);
    expect(arrived).toBe(1);
    expect(fielder.mover.person.root.position.x).toBeCloseTo(-3, 6);
    fielder.goHome(7);
    for (let i = 0; i < 600; i++) fielder.mover.update(1 / 60, 5 + i / 60);
    expect(fielder.atHome()).toBe(true);
  });

  it('runs a person along a path at a steady speed and stops at the end', () => {
    const person = createPerson({ shirt: 1, pants: 2 });
    const mover = createMover(person);
    let arrived = false;
    mover.runTo([at(0, 0, -10), at(10, 0, -10)], 10, () => (arrived = true));
    for (let i = 0; i < 15; i++) mover.update(0.1, i * 0.1);
    // 1.5 seconds at 10 units/s, after speeding up for the first RAMP seconds, is 13.25 of the 20.
    expect(arrived).toBe(false);
    expect(person.root.position.x).toBeCloseTo(1.5 * 10 - (10 * RAMP) / 2 - 10, 6);
    for (let i = 0; i < 10; i++) mover.update(0.1, 1.5 + i * 0.1);
    expect(arrived).toBe(true);
    expect(person.root.position.x).toBeCloseTo(10, 6);
    expect(person.root.position.z).toBeCloseTo(-10, 6);
    expect(mover.moving).toBe(false);
  });

  it('can be told to stop short', () => {
    const mover = createMover(createPerson({ shirt: 1, pants: 2 }));
    let arrived = false;
    mover.runTo([at(0, 0, -50)], 10, () => (arrived = true));
    mover.update(0.5, 0);
    mover.halt();
    mover.update(0.5, 0.5);
    expect(arrived).toBe(false);
    expect(mover.person.root.position.z).toBeCloseTo(-runDistance(0.5, 50, 10), 6);
  });

  it('speeds up from standing as the script says, and not again while it keeps running', () => {
    const mover = createMover(createPerson({ shirt: 1, pants: 2 }));
    mover.runTo([at(0, 0, -100)], 6.6);
    for (let i = 0; i < 120; i++) mover.update(1 / 60, i / 60);
    expect(-mover.person.root.position.z).toBeCloseTo(runDistance(2, 100, 6.6), 6);
    // A new leg at once carries on at the speed he has.
    mover.runTo([at(0, 0, -200)], 6.6);
    const z = mover.person.root.position.z;
    for (let i = 0; i < 60; i++) mover.update(1 / 60, 2 + i / 60);
    expect(z - mover.person.root.position.z).toBeCloseTo(6.6, 6);
  });

  it('keeps the ball and its shadow together, drawing it bigger when asked', () => {
    const ball = createBall();
    ball.place(at(1, 2, 3), 2);
    const [mesh, shadow] = ball.object.children;
    expect(mesh.position.x).toBe(1);
    expect(mesh.scale.x).toBe(2);
    expect(shadow.position.y).toBeLessThan(0.1);
    ball.setVisible(false);
    expect(ball.object.visible).toBe(false);
  });
});

// ---------- Kinds of play ----------

const ZONES: FieldZone[] = ['LL', 'LF', 'LC', 'CF', 'RC', 'RF', 'RL'];
const ALL_BASES: Bases[] = Array.from({ length: 8 }, (_, i) => [
  Boolean(i & 1),
  Boolean(i & 2),
  Boolean(i & 4),
]);
const bottomOf = (more: Partial<GameState> = {}) => midGame(1, 'bottom', [0], [0], more);

describe('kinds of hit', () => {
  it('weights the kinds of each hit so they add up to one', () => {
    for (const hit of Object.keys(HIT_KINDS) as Hit[]) {
      const total = HIT_KINDS[hit].reduce((n, k) => n + k.weight, 0);
      expect(total).toBeCloseTo(1, 9);
      for (const k of HIT_KINDS[hit]) expect(hitOfKind(k.kind)).toBe(hit);
    }
  });

  it('picks every kind of every hit across the range of the random number', () => {
    for (const hit of Object.keys(HIT_KINDS) as Hit[]) {
      const seen = new Set<HitKind>();
      for (let r = 0; r < 1; r += 0.005) seen.add(pickHitKind(hit, r));
      expect([...seen].sort()).toEqual(HIT_KINDS[hit].map((k) => k.kind).sort());
      expect(pickHitKind(hit, 0)).toBe(HIT_KINDS[hit][0].kind);
      expect(pickHitKind(hit, 0.9999999)).toBe(HIT_KINDS[hit].at(-1)!.kind);
    }
  });

  it('names a speech line, a banner word and a subtitle for every kind', () => {
    for (const kind of ALL_HIT_KINDS) {
      expect(hitKindSpeech(kind).length).toBeGreaterThan(5);
      expect(hitKindWord(kind).length).toBeGreaterThan(3);
      for (const zone of ZONES) expect(hitSubtitle(kind, zone, '3B').length).toBeGreaterThan(5);
    }
    expect(hitKindWord('single-bloop')).toBe('bloop single');
    expect(rivalHitTitle(TEAMS[0], hitKindWord('single-bloop'))).toBe('Mud Hens bloop single!');
    expect(hitSubtitle('homer-moonshot', 'CF')).toBe('A towering moonshot');
  });

  it('splits the field into zones by angle', () => {
    const z = (d: number) => zoneOf((d * Math.PI) / 180);
    expect([-45, -36.5, -30, -22.5, -15, -7.5, 0, 7.5, 15, 22.5, 30, 36.5, 45].map(z)).toEqual([
      'LL',
      'LL',
      'LF',
      'LF',
      'LC',
      'LC',
      'CF',
      'RC',
      'RC',
      'RF',
      'RF',
      'RL',
      'RL',
    ]);
    expect(ZONES.filter(isRightSide)).toEqual(['RC', 'RF', 'RL']);
  });
});

describe('realistic advancing on a hit', () => {
  const play = (kind: HitKind, zone: FieldZone, bases: Bases) => advanceOnHit(bases, kind, zone);
  const to = (result: ReturnType<typeof advanceOnHit>, from: number) =>
    result.moves.find((m) => m.from === from)?.to;

  it('gives the grounder and the liner an extra base from second, and from first on the right', () => {
    for (const kind of ['single-grounder', 'single-liner'] as const) {
      const left = play(kind, 'LF', [true, true, false]);
      expect(to(left, 1)).toBe(2);
      expect(to(left, 2)).toBe(4);
      expect(left.runs).toBe(1);
      const right = play(kind, 'RF', [true, false, false]);
      expect(to(right, 1)).toBe(3);
      expect(right.bases).toEqual([true, false, true]);
    }
  });

  it('moves runners only as far as forced on a chopper and a bloop', () => {
    for (const kind of ['single-chopper', 'single-bloop'] as const) {
      for (const zone of ZONES) {
        expect(play(kind, zone, [true, true, false]).moves).toEqual(
          advance([true, true, false], 1).moves,
        );
        expect(play(kind, zone, [true, false, true]).moves).toEqual(
          advance([true, false, true], 1).moves,
        );
      }
    }
  });

  it('sends a runner on first home on a double, but to third on a carom off the wall', () => {
    for (const kind of ['double-gap', 'double-line'] as const) {
      expect(to(play(kind, 'LC', [true, false, false]), 1)).toBe(4);
    }
    const wall = play('double-wall', 'CF', [true, false, false]);
    expect(to(wall, 1)).toBe(3);
    expect(to(play('double-wall', 'CF', [false, true, false]), 2)).toBe(4);
  });

  it('scores everybody on a triple and a home run', () => {
    for (const kind of ['triple-corner', 'triple-gap', 'homer-liner'] as const) {
      const r = play(kind, 'CF', [true, true, true]);
      expect(r.runs).toBe(kind.startsWith('homer') ? 4 : 3);
      expect(r.moves.filter((m) => m.from > 0).every((m) => m.to === 4)).toBe(true);
    }
    expect(play('triple-gap', 'CF', EMPTY_BASES).bases).toEqual([false, false, true]);
  });

  it('lists the lead runner first and the batter last', () => {
    const r = play('double-gap', 'RC', [true, true, true]);
    expect(r.moves.map((m) => m.from)).toEqual([3, 2, 1, 0]);
  });

  it('always takes the batter exactly as far as the hit, never past the runner ahead, and never short of the force', () => {
    for (const bases of ALL_BASES) {
      for (const kind of ALL_HIT_KINDS) {
        for (const zone of ZONES) {
          const result = advanceOnHit(bases, kind, zone);
          const count = BASES_FOR[hitOfKind(kind)];
          const forced = advance(bases, count);
          const batter = result.moves.find((m) => m.from === 0)!;
          expect(batter.to).toBe(Math.min(count, 4));
          expect(result.runs).toBeGreaterThanOrEqual(forced.runs);
          const finals: number[] = [];
          for (const m of result.moves) {
            const least = forced.moves.find((f) => f.from === m.from)!.to;
            expect(m.to).toBeGreaterThanOrEqual(least);
            expect(m.to).toBeGreaterThan(m.from);
            if (m.to < 4) finals.push(m.to);
          }
          // Nobody shares a base, and the bases say who is where.
          expect(new Set(finals).size).toBe(finals.length);
          expect(result.bases.filter(Boolean)).toHaveLength(finals.length);
          for (const f of finals) expect(result.bases[f - 1]).toBe(true);
          expect(result.runs).toBe(result.moves.filter((m) => m.to >= 4).length);
        }
      }
    }
  });

  it('uses the extra bases in applyHit when told the play, and the forced ones when not', () => {
    const s = midGame(1, 'top', [0], [], { bases: [false, true, false] });
    expect(applyHit(s, 'single').runs).toBe(0);
    expect(applyHit(s, 'single', { kind: 'single-liner', zone: 'LF' }).runs).toBe(1);
    expect(applyHit(s, 'single', { kind: 'single-bloop', zone: 'LF' }).runs).toBe(0);
  });

  it('stops the mercy rule and the walk-off counting runs that are run', () => {
    const s = midGame(1, 'top', [3], [], { bases: [true, true, false], runs: 3 });
    const r = applyHit(s, 'single', { kind: 'single-grounder', zone: 'RF' });
    expect(r.moves.filter((m) => m.to >= 4)).toHaveLength(1);
    expect(r.runs).toBe(1);
    const mercy = applyHit(
      midGame(1, 'top', [4], [], { bases: [true, true, true], runs: 4 }),
      'double',
      { kind: 'double-gap', zone: 'LC' },
    );
    expect(mercy.runs).toBe(1);
    expect(halfOver(mercy.state)).toBe('mercy');
    const walk = applyHit(
      midGame(6, 'bottom', [0, 0, 0, 0, 0, 2], [0, 0, 0, 0, 0, 0], { bases: [true, true, false] }),
      'single',
      { kind: 'single-liner', zone: 'RF' },
    );
    expect(walk.runs).toBe(1);
    expect(walk.state.over).toBe(false);
    const win = applyHit(
      midGame(6, 'bottom', [0, 0, 0, 0, 0, 1], [0, 0, 0, 0, 0, 0], { bases: [true, true, false] }),
      'double',
      { kind: 'double-gap', zone: 'RF' },
    );
    expect(win.state).toMatchObject({ over: true, winner: 'them', walkOff: true });
    expect(win.runs).toBe(2);
  });
});

describe('outs when we pitch', () => {
  const call = (kind: OutKind, zone: FieldZone = 'CF', fielder: Position = 'CF'): OutCall => ({
    kind,
    fielder,
    zone,
  });
  const bases = (...on: number[]): Bases => [on.includes(1), on.includes(2), on.includes(3)];

  it('weights every pick so they add up to one', () => {
    for (const list of [LINER_FIELDERS, GROUND_FIELDERS]) {
      expect(list.reduce((n, item) => n + item.weight, 0)).toBeCloseTo(1, 9);
    }
  });

  it('makes every kind of out when asked, across the random numbers', () => {
    const seen = new Set<OutKind>();
    const ask = (kind: OutKind, state: GameState, r: number, second = 0.5) => {
      const values = [r, second, 0.5, 0.5];
      let i = 0;
      return makeOut(kind, state, () => values[i++ % values.length]).kind;
    };
    for (let r = 0; r < 1; r += 0.01) {
      for (const kind of ['pop', 'foul-pop', 'fly', 'liner', 'diving'] as const) {
        seen.add(ask(kind, bottomOf(), r));
      }
      seen.add(ask('ground', bottomOf(), r));
      seen.add(ask('double-play', bottomOf({ bases: bases(1) }), r));
      seen.add(ask('ground', bottomOf({ bases: bases(1), outs: 2 }), 0.3, r));
    }
    expect([...seen].sort()).toEqual([...ALL_OUT_KINDS].sort());
  });

  it('gives each kind of out a fielder who makes sense', () => {
    for (let r = 0; r < 1; r += 0.013) {
      const rnd = () => (r += 0.37) % 1;
      for (const kind of ['pop', 'foul-pop', 'fly', 'liner', 'diving'] as const) {
        const air = makeOut(kind, bottomOf(), rnd);
        expect(air.kind).toBe(kind);
        if (kind === 'pop') expect(['1B', '2B', 'SS', '3B']).toContain(air.fielder);
        if (kind === 'foul-pop') expect(air.fielder).toBe('C');
        if (kind === 'fly' || kind === 'diving') expect(['LF', 'CF', 'RF']).toContain(air.fielder);
        if (kind === 'liner') expect(['3B', 'SS', '2B', '1B', 'P']).toContain(air.fielder);
      }
      const ground = makeOut('ground', bottomOf(), rnd);
      expect(ground.kind).toBe('ground');
      expect(ground.chain).toBeTruthy();
      const first = ground.chain![0];
      expect({ '1': 'P', '3': '1B', '4': '2B', '5': '3B', '6': 'SS' }[first]).toBe(ground.fielder);
    }
  });

  it('turns a double play only with a runner on first and fewer than two outs', () => {
    const kinds = (kind: OutKind, state: GameState) => {
      const seen = new Set<OutKind>();
      for (let r = 0; r < 1; r += 0.05) seen.add(makeOut(kind, state, () => r).kind);
      return seen;
    };
    expect(kinds('double-play', bottomOf({ bases: bases(1) })).has('double-play')).toBe(true);
    expect(kinds('double-play', bottomOf({ bases: bases(1, 2) })).has('double-play')).toBe(true);
    // A plain ground ball never turns into one by itself.
    expect(kinds('ground', bottomOf({ bases: bases(1) })).has('double-play')).toBe(false);
    expect(kinds('double-play', bottomOf({ bases: bases(2) })).has('double-play')).toBe(false);
    expect(kinds('double-play', bottomOf()).has('double-play')).toBe(false);
    const two = bottomOf({ bases: bases(1), outs: 2 });
    expect(kinds('double-play', two).has('double-play')).toBe(false);
    expect(kinds('ground', two).has('force-second')).toBe(true);
  });

  it('holds the runners on a pop, a foul pop, a line out and a diving catch', () => {
    for (const kind of ['pop', 'foul-pop', 'liner', 'diving'] as const) {
      const r = applyOut(bottomOf({ bases: bases(1, 2, 3) }), call(kind));
      expect(r.state.outs).toBe(1);
      expect(r.state.bases).toEqual(bases(1, 2, 3));
      expect(r).toMatchObject({ runs: 0, retired: [0], sacFly: false, out: true, moves: [] });
    }
  });

  it('scores the runner from third on a fly ball with fewer than two outs', () => {
    for (const outs of [0, 1]) {
      const r = applyOut(bottomOf({ bases: bases(3), outs }), call('fly'));
      expect(r).toMatchObject({ runs: 1, sacFly: true });
      expect(r.state.bases).toEqual(EMPTY_BASES);
      expect(r.state.outs).toBe(outs + 1);
      expect(r.moves).toEqual([{ from: 3, to: 4 }]);
    }
    const third = applyOut(bottomOf({ bases: bases(3), outs: 2 }), call('fly'));
    expect(third).toMatchObject({ runs: 0, sacFly: false });
    expect(third.state.outs).toBe(3);
  });

  it('tags the runner from second to third on a deep fly, if third is free', () => {
    const deep = applyOut(bottomOf({ bases: bases(2) }), call('fly', 'RF'));
    expect(deep.state.bases).toEqual(bases(3));
    expect(deep.moves).toEqual([{ from: 2, to: 3 }]);
    const shallow = applyOut(bottomOf({ bases: bases(2) }), call('fly', 'LF'));
    expect(shallow.state.bases).toEqual(bases(2));
    const both = applyOut(bottomOf({ bases: bases(2, 3) }), call('fly', 'CF'));
    expect(both.state.bases).toEqual(bases(3));
    expect(both.runs).toBe(1);
    expect(applyOut(bottomOf({ bases: bases(1) }), call('fly', 'CF')).state.bases).toEqual(
      bases(1),
    );
  });

  it('moves runners up one base on a ground out, into free bases, lead first', () => {
    const r = applyOut(bottomOf({ bases: bases(1, 2, 3) }), call('ground', 'LC', 'SS'));
    expect(r.runs).toBe(1);
    expect(r.state.bases).toEqual(bases(2, 3));
    // First moved to second only because second emptied when its runner moved to third.
    expect(r.moves).toEqual([
      { from: 3, to: 4 },
      { from: 2, to: 3 },
      { from: 1, to: 2 },
    ]);
    expect(applyOut(bottomOf({ bases: bases(2) }), call('ground')).state.bases).toEqual(bases(3));
    expect(applyOut(bottomOf({ bases: bases(1) }), call('ground')).state.bases).toEqual(bases(2));
  });

  it('keeps the infield in: nobody moves from third on a grounder with first empty', () => {
    for (const set of [bases(3), bases(2, 3)]) {
      const r = applyOut(bottomOf({ bases: set }), call('ground'));
      expect(r.runs).toBe(set[1] ? 0 : 0);
      if (!set[0] && set[2]) {
        // Third is on, first is empty: infield in (a runner on second moves up only behind it).
        expect(r.state.bases[2]).toBe(true);
      }
    }
    const inIn = applyOut(bottomOf({ bases: bases(3) }), call('ground'));
    expect(inIn).toMatchObject({ runs: 0, moves: [] });
    expect(inIn.state.bases).toEqual(bases(3));
    // With first on as well, the runner from third scores.
    expect(applyOut(bottomOf({ bases: bases(1, 3) }), call('ground')).runs).toBe(1);
  });

  it('does not move anybody, or score, on a ground out that is the third out', () => {
    const r = applyOut(bottomOf({ bases: bases(1, 3), outs: 2 }), call('ground'));
    expect(r).toMatchObject({ runs: 0, moves: [] });
    expect(r.state.outs).toBe(3);
  });

  it('puts out the runner from first and the batter on a double play, in that order', () => {
    const r = applyOut(bottomOf({ bases: bases(1, 3) }), call('double-play', 'LC', 'SS'));
    expect(r.state.outs).toBe(2);
    expect(r.retired).toEqual([1, 0]);
    expect(r.runs).toBe(1);
    expect(r.state.bases).toEqual(EMPTY_BASES);
    const moved = applyOut(bottomOf({ bases: bases(1, 2) }), call('double-play'));
    expect(moved.state.bases).toEqual(bases(3));
  });

  it('scores no run on a double play that is the third out', () => {
    const r = applyOut(bottomOf({ bases: bases(1, 3), outs: 1 }), call('double-play'));
    expect(r.state.outs).toBe(3);
    expect(r).toMatchObject({ runs: 0, moves: [], retired: [1, 0] });
    expect(halfOver(r.state)).toBe('outs');
  });

  it('forces the runner at second and lets the batter take first', () => {
    const r = applyOut(bottomOf({ bases: bases(1), outs: 2 }), call('force-second', 'LC', 'SS'));
    expect(r.retired).toEqual([1]);
    expect(r.out).toBe(false);
    expect(r.state.outs).toBe(3);
    expect(r.runs).toBe(0);
    const early = applyOut(bottomOf({ bases: bases(1, 2, 3), outs: 0 }), call('force-second'));
    expect(early.state.outs).toBe(1);
    expect(early.runs).toBe(1);
    expect(early.state.bases).toEqual(bases(1, 3));
  });

  it('steps up the next batter and clears the strikes, whatever the out', () => {
    for (const kind of ALL_OUT_KINDS) {
      const r = applyOut(bottomOf({ strikes: 2 }), call(kind));
      expect(r.state.strikes).toBe(0);
      expect(r.state.rivalBatter).toBe(2);
    }
  });

  it('ends the game on a sacrifice fly that wins it in the bottom of the 6th', () => {
    const s = midGame(6, 'bottom', [0, 0, 0, 0, 0, 1], [0, 0, 0, 0, 0, 0], {
      bases: bases(3),
      outs: 1,
    });
    const r = applyOut(s, call('fly'));
    expect(r.state.over).toBe(false);
    const tied = totals(r.state);
    expect(tied).toEqual({ us: 1, them: 1 });
    const ahead = applyOut({ ...s, us: [0, 0, 0, 0, 0, 0] }, call('fly'));
    expect(ahead.state).toMatchObject({ over: true, winner: 'them', walkOff: true });
    expect(ahead.sacFly).toBe(true);
  });

  it('counts a sacrifice fly towards the mercy rule', () => {
    const s = midGame(1, 'bottom', [0], [4], { bases: bases(3), runs: 4 });
    const r = applyOut(s, call('fly'));
    expect(r.runs).toBe(1);
    expect(halfOver(r.state)).toBe('mercy');
  });

  it('says a line and a word for every out', () => {
    for (const kind of ALL_OUT_KINDS) {
      expect(outSpeech(call(kind), false).length).toBeGreaterThan(5);
      expect(outPopText(call(kind)).length).toBeGreaterThan(2);
    }
    expect(outSpeech(call('fly'), true)).toBe('Sacrifice fly! The run scores.');
    expect(outSpeech(call('fly'), false)).toBe('Fly ball! Caught for the out!');
    expect(outSpeech(call('double-play'), false)).toBe('Double play!');
    expect(outPopText(call('fly'), true)).toBe('Out! Run scores');
    expect(outPopText(call('diving'))).toBe('Diving catch!');
  });
});

describe('batted ball paths', () => {
  const rollSets = [0, 0.13, 0.5, 0.87, 1 - 1e-9].flatMap((side) =>
    [0, 0.5, 1 - 1e-9].flatMap((a) => [0, 0.5, 1 - 1e-9].map((b) => ({ side, a, b }))),
  );
  const KINDS = [...ALL_HIT_KINDS, ...ALL_OUT_KINDS];
  const spots: Record<string, Vec> = {
    pop: POSITION_SPOTS.SS,
    fly: POSITION_SPOTS.RF,
    liner: POSITION_SPOTS['3B'],
    diving: POSITION_SPOTS.LF,
    ground: POSITION_SPOTS['2B'],
    'double-play': POSITION_SPOTS.SS,
    'force-second': POSITION_SPOTS.P,
  };

  it('starts every path at the bat and ends at rest', () => {
    for (const kind of KINDS) {
      for (const rolls of FULL ? rollSets : rollSets.filter((_, i) => i % 5 === 0)) {
        const ball = planBatted(kind, rolls, spots[kind]);
        expect(ball.position(0, at(0, 0, 0))).toMatchObject(CONTACT);
        expect(ball.end).toBeGreaterThan(0);
        expect(ball.airTime).toBeGreaterThan(0);
        expect(ball.airTime).toBeLessThanOrEqual(ball.end + 1e-9);
        const end = ball.position(ball.end, at(0, 0, 0));
        expect(end.x).toBeCloseTo(ball.rest.x, 6);
        expect(end.z).toBeCloseTo(ball.rest.z, 6);
        const later = ball.position(ball.end + 5, at(0, 0, 0));
        expect(later).toEqual(ball.rest);
        // The path is continuous and never goes below the ground.
        const p = at(0, 0, 0);
        let last = { ...CONTACT };
        for (let t = 0; t <= ball.end; t += 0.02) {
          ball.position(t, p);
          expect(p.y).toBeGreaterThanOrEqual(BALL_RADIUS - 0.05);
          expect(Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z)).toBeLessThan(2.5);
          last = { ...p };
        }
        expect(ball.zone).toBe(zoneOf(ball.theta));
      }
    }
  });

  it('clears the wall on a home run by the margin each kind promises', () => {
    const margins = { 'homer-liner': 0.4, 'homer-moonshot': 3, 'homer-scraper': 0.9 } as const;
    for (const kind of ['homer-liner', 'homer-moonshot', 'homer-scraper'] as const) {
      for (const rolls of rollSets) {
        const ball = planBatted(kind, rolls);
        expect(ball.overWall).toBe(true);
        expect(ball.firstTouch.what).toBe('stands');
        const rest = Math.hypot(ball.rest.x, ball.rest.z);
        expect(rest).toBeGreaterThan(wallRadius(ball.theta) + 1);
        const out = at(0, 0, 0);
        let height = Infinity;
        for (let t = 0; t <= ball.airTime; t += 0.002) {
          ball.position(t, out);
          if (Math.hypot(out.x, out.z) >= wallRadius(fieldAngle(out))) {
            height = out.y;
            break;
          }
        }
        expect(height).toBeGreaterThanOrEqual(WALL_HEIGHT + margins[kind] - 0.05);
        if (kind === 'homer-scraper') expect(height).toBeLessThan(WALL_HEIGHT + 1.3);
        // The wall is cleared in fair ground.
        expect(Math.abs(ball.theta)).toBeLessThan(FOUL_ANGLE);
      }
    }
  });

  it('keeps every ball that stays in the park in fair ground and inside the wall', () => {
    const inPlay = KINDS.filter((k) => !k.startsWith('homer') && k !== 'foul-pop');
    for (const kind of inPlay) {
      for (const rolls of FULL ? rollSets : rollSets.filter((_, i) => i % 5 === 0)) {
        const ball = planBatted(kind, rolls, spots[kind]);
        expect(ball.overWall).toBe(false);
        const out = at(0, 0, 0);
        for (let t = 0; t <= ball.end; t += 0.02) {
          ball.position(t, out);
          expect(isFair(out), `${kind} ${JSON.stringify(rolls)} ${t} ${JSON.stringify(out)}`).toBe(
            true,
          );
          expect(Math.hypot(out.x, out.z)).toBeLessThanOrEqual(wallRadius(fieldAngle(out)) + 1e-6);
        }
        expect(Math.hypot(ball.rest.x, ball.rest.z)).toBeLessThan(
          wallRadius(fieldAngle(ball.rest)),
        );
      }
    }
  });

  it('hits the wall below its top on a double off the wall, and caroms back', () => {
    for (const rolls of rollSets) {
      const ball = planBatted('double-wall', rolls);
      expect(ball.firstTouch.what).toBe('wall');
      expect(ball.firstTouch.p.y).toBeGreaterThanOrEqual(1.4 - 1e-9);
      expect(ball.firstTouch.p.y).toBeLessThanOrEqual(2.2 + 1e-9);
      expect(ball.firstTouch.p.y).toBeLessThan(WALL_HEIGHT);
      const at0 = ball.firstTouch.p;
      expect(Math.hypot(at0.x, at0.z)).toBeCloseTo(wallRadius(ball.theta), 6);
      const back = wallRadius(ball.theta) - Math.hypot(ball.rest.x, ball.rest.z);
      expect(back).toBeGreaterThan(4);
      expect(back).toBeLessThan(9);
      // It meets the wall at its first touch time, below the top, and not before.
      const out = at(0, 0, 0);
      ball.position(ball.firstTouch.t - 0.001, out);
      expect(Math.hypot(out.x, out.z)).toBeLessThanOrEqual(wallRadius(fieldAngle(out)) + 1e-6);
      expect(out.y).toBeLessThan(WALL_HEIGHT);
    }
  });

  it('puts a foul pop in foul ground behind or beside the plate, and a pop on the infield', () => {
    for (const rolls of rollSets) {
      const foul = planBatted('foul-pop', rolls);
      expect(Math.abs(fieldAngle(foul.rest))).toBeGreaterThan(FOUL_ANGLE);
      expect(foul.rest.z).toBeGreaterThanOrEqual(1);
      expect(foul.rest.z).toBeLessThanOrEqual(3.5);
      expect(foul.rest.y).toBeCloseTo(1.6, 6);
      expect(foul.firstTouch.what).toBe('air-catch');
      const pop = planBatted('pop', rolls, POSITION_SPOTS['2B']);
      expect(
        Math.hypot(pop.rest.x - POSITION_SPOTS['2B'].x, pop.rest.z - POSITION_SPOTS['2B'].z),
      ).toBeLessThan(3);
      expect(pop.rest.y).toBeCloseTo(1.8, 6);
    }
  });

  it('catches a fly near the outfielder and a diving catch low and to his side', () => {
    for (const rolls of rollSets) {
      const fly = planBatted('fly', rolls, POSITION_SPOTS.CF);
      expect(
        Math.hypot(fly.rest.x - POSITION_SPOTS.CF.x, fly.rest.z - POSITION_SPOTS.CF.z),
      ).toBeLessThan(6.5);
      expect(Math.hypot(fly.rest.x, fly.rest.z)).toBeGreaterThanOrEqual(26 - 1e-6);
      expect(Math.hypot(fly.rest.x, fly.rest.z)).toBeLessThanOrEqual(33 + 1e-6);
      expect(fly.rest.y).toBeCloseTo(2, 6);
      const dive = planBatted('diving', rolls, POSITION_SPOTS.CF);
      expect(dive.rest.y).toBeCloseTo(0.3, 6);
      const r = Math.hypot(dive.rest.x, dive.rest.z);
      expect(r).toBeGreaterThanOrEqual(20 - 1e-6);
      expect(r).toBeLessThanOrEqual(24 + 1e-6);
    }
  });

  it('plays a ground ball to the fielder and a comebacker faster than the rest', () => {
    for (const rolls of rollSets) {
      const ground = planBatted('ground', rolls, POSITION_SPOTS.SS);
      expect(
        Math.hypot(ground.rest.x - POSITION_SPOTS.SS.x, ground.rest.z - POSITION_SPOTS.SS.z),
      ).toBeLessThan(3.1);
      const slow = BATTED_SLOWER.ground;
      expect(ground.end).toBeGreaterThanOrEqual(0.55 * slow - 1e-9);
      expect(ground.end).toBeLessThanOrEqual(0.8 * slow + 1e-9);
      const dp = planBatted('double-play', rolls, POSITION_SPOTS.SS);
      expect(dp.end).toBeLessThanOrEqual(0.65 * BATTED_SLOWER['double-play'] + 1e-9);
      expect(planBatted('ground', rolls, POSITION_SPOTS.P).end).toBeCloseTo(0.35 * slow, 6);
    }
  });

  it('puts the kinds of single where the design says', () => {
    for (const rolls of rollSets) {
      const liner = planBatted('single-liner', rolls);
      expect(Math.hypot(liner.firstTouch.p.x, liner.firstTouch.p.z)).toBeGreaterThan(18.9);
      expect(Math.hypot(liner.firstTouch.p.x, liner.firstTouch.p.z)).toBeLessThan(23.1);
      const bloop = planBatted('single-bloop', rolls);
      expect(bloop.firstTouch.t).toBeCloseTo(1.35 * BATTED_SLOWER['single-bloop'], 6);
      const chopper = planBatted('single-chopper', rolls);
      expect(Math.hypot(chopper.firstTouch.p.x, chopper.firstTouch.p.z)).toBeLessThan(2);
      const hole = Math.abs(zoneOf(planBatted('single-grounder', rolls).theta) === 'CF' ? 0 : 30);
      expect([0, 30]).toContain(hole);
    }
    const left = planBatted('single-grounder', { side: 0.1, a: 0.5, b: 0.5 });
    const middle = planBatted('single-grounder', { side: 0.5, a: 0.5, b: 0.5 });
    const right = planBatted('single-grounder', { side: 0.9, a: 0.5, b: 0.5 });
    expect(left.rest.x).toBeLessThan(-5);
    expect(Math.abs(middle.rest.x)).toBeLessThan(2);
    expect(right.rest.x).toBeGreaterThan(5);
  });
});

describe('the play script', () => {
  const rolls = (n: number) => {
    let seed = n * 7919 + 13;
    const next = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
    return { side: next(), a: next(), b: next() };
  };
  const inputFor = (
    kind: HitKind,
    r: ReturnType<typeof rolls>,
    mask: number,
    outs = 0,
  ): PlayInput => {
    const ball = planBatted(kind, r);
    const bases: Bases = [Boolean(mask & 1), Boolean(mask & 2), Boolean(mask & 4)];
    const adv = advanceOnHit(bases, kind, ball.zone);
    return {
      ball,
      moves: adv.moves,
      retired: [],
      bases,
      outs,
      call: kind,
      spots: POSITION_SPOTS,
      leads: [null, BASE_SPOTS[1], BASE_SPOTS[2], BASE_SPOTS[3]],
      runs: adv.runs,
    };
  };

  it('breaks no rule for any hit, base state, outs or seed', () => {
    for (const kind of ALL_HIT_KINDS) {
      for (let seed = 0; seed < runs(20, 4); seed++) {
        const r = rolls(seed);
        for (let mask = 0; mask < 8; mask++) {
          for (const outs of [0, 1, 2]) {
            const input = inputFor(kind, r, mask, outs);
            const script = planPlay(input);
            expect(checkScript(script, input), `${kind} ${seed} ${mask}`).toEqual([]);
          }
        }
      }
    }
  });

  it('has the batter at first about 2.2 seconds after he sets off on a single', () => {
    for (const kind of ['single-liner', 'single-grounder', 'single-bloop'] as const) {
      const script = planPlay(inputFor(kind, rolls(2), 0));
      const batter = script.runners.find((r) => r.from === 0)!;
      const first = batter.touches.find((x) => x.base === 1)!;
      expect(first.at - batter.leaveAt).toBeGreaterThan(1.9);
      expect(first.at - batter.leaveAt).toBeLessThan(2.4);
    }
  });

  it('lets the people run the script: a runner on the field is where the script says', () => {
    for (const kind of ['double-gap', 'single-liner'] as const) {
      const script = planPlay(inputFor(kind, rolls(4), 3));
      for (const runner of script.runners) {
        if (runner.holdAt) continue;
        const person = createPerson({ shirt: 1, pants: 2 });
        const mover = createMover(person);
        const start = runner.from === 0 ? BASE_SPOTS[0] : BASE_SPOTS[runner.from];
        person.root.position.set(start.x, 0, start.z);
        mover.runTo(runner.route, runner.speed);
        const arriveBase = runner.touches.at(-1)!;
        const frames = Math.round((arriveBase.at - runner.leaveAt) * 60);
        for (let i = 0; i < frames; i++) mover.update(1 / 60, i / 60);
        const there = BASE_SPOTS[arriveBase.base % 4];
        expect(
          Math.hypot(person.root.position.x - there.x, person.root.position.z - there.z),
        ).toBeLessThan(0.6);
      }
    }
  });

  it('plans the same play twice for the same input', () => {
    const input = inputFor('double-gap', rolls(3), 3);
    expect(JSON.stringify(planPlay(input).legs)).toBe(JSON.stringify(planPlay(input).legs));
  });

  it('keeps a play within eight seconds unless it is a home run', () => {
    for (const kind of ALL_HIT_KINDS.filter((k) => !k.startsWith('homer'))) {
      for (let mask = 0; mask < 8; mask++) {
        expect(planPlay(inputFor(kind, rolls(5), mask)).duration).toBeLessThanOrEqual(PLAY_MAX);
      }
    }
  });

  it('notices a broken script', () => {
    const input = inputFor('single-liner', rolls(1), 1);
    const script = planPlay(input);
    script.legs[1] = { ...script.legs[1], start: script.legs[1].start + 1 };
    expect(checkScript(script, input).length).toBeGreaterThan(0);
  });

  const assign = (kind: HitKind, r: { side: number; a: number; b: number }, mask: number) => {
    const input = inputFor(kind, r, mask);
    const f = pickFielder(kind, input.ball);
    const target =
      Math.max(...input.moves.map((m) => m.to)) >= 4
        ? 4
        : Math.max(...input.moves.map((m) => m.to), 2);
    return {
      input,
      a: assignDefense({
        kind,
        theta: input.ball.theta,
        zone: input.ball.zone,
        fielder: f.fielder,
        pickup: f.p,
        target: kind === 'single-chopper' ? 1 : target,
        moves: input.moves,
      }),
      fielder: f.fielder,
    };
  };

  it('plays a single to right with a runner on first the textbook way', () => {
    const { a, fielder } = assign('single-liner', { side: 0.95, a: 1, b: 0.5 }, 1);
    expect(fielder).toBe('RF');
    expect(a.SS.role).toBe('cutoff');
    expect(a['3B']).toMatchObject({ role: 'cover', base: 3 });
    expect(a.P).toMatchObject({ role: 'backupBase', base: 3 });
    expect(a.LF).toMatchObject({ role: 'backupBase', base: 3 });
    expect(a.CF.role).toBe('backupFielder');
  });

  it('plays a double to left-centre with the shortstop relaying and second baseman trailing', () => {
    const { a } = assign('double-gap', { side: 0.1, a: 0.5, b: 0.5 }, 1);
    expect(a.SS.role).toBe('relay');
    expect(a['2B'].role).toBe('trail');
    expect(a['1B']).toMatchObject({ role: 'cover', base: 2 });
    expect(a.C).toMatchObject({ role: 'cover', base: 4 });
  });

  it('plays a chopper to third with first covered and the catcher and right fielder backing up', () => {
    const { a, fielder } = assign('single-chopper', { side: 0.1, a: 0.5, b: 0.5 }, 0);
    expect(fielder).toBe('3B');
    expect(a['1B']).toMatchObject({ role: 'cover', base: 1 });
    expect(a.C).toMatchObject({ role: 'backupBase', base: 1 });
    expect(a.RF).toMatchObject({ role: 'backupBase', base: 1 });
  });

  it('rounds the bases in curves close to the base path', () => {
    for (let from = 0; from < 4; from++) {
      for (let to = from + 1; to <= 4; to++) {
        const { points, baseAt } = roundRouteInfo(from, to);
        expect(roundRoute(from, to)).toEqual(points);
        for (const p of points) {
          let nearest = Infinity;
          for (let d = 0; d <= LAP; d += 0.1)
            nearest = Math.min(
              nearest,
              Math.hypot(
                p.x - basePathPoint(d, at(0, 0, 0)).x,
                p.z - basePathPoint(d, at(0, 0, 0)).z,
              ),
            );
          expect(nearest).toBeLessThan(1.5);
        }
        for (let b = from + 1; b <= to; b++) {
          const spot = BASE_SPOTS[b % 4];
          const p = points[baseAt[b]];
          expect(Math.hypot(p.x - spot.x, p.z - spot.z)).toBeLessThan(0.3);
        }
      }
    }
  });
});

describe('the mound and the camera frame', () => {
  it('raises the ground on the mound and slopes it to the flat', () => {
    expect(groundHeight(MOUND.x, MOUND.z)).toBe(MOUND_HEIGHT);
    expect(groundHeight(MOUND.x + 1, MOUND.z)).toBe(MOUND_HEIGHT);
    expect(groundHeight(MOUND.x + 2.4, MOUND.z)).toBe(0);
    expect(groundHeight(MOUND.x + 1.7, MOUND.z)).toBeCloseTo(MOUND_HEIGHT / 2, 6);
    expect(groundHeight(10, -3)).toBe(0);
  });

  const SCREENS: [number, number][] = [
    [390, 844],
    [844, 390],
    [1024, 768],
    [1366, 1024],
  ];
  const plays: Vec[][] = [
    [at(14, 1.3, -22), at(-4, 1.3, -14), at(-8.5, 0, -8.5)],
    [at(-20, 1, -30), at(-10, 1, -22), at(0, 0, 0)],
    [at(-8, 1.2, -9), at(0, 1.2, -17), at(8.5, 0, -8.5)],
  ];
  it.each(SCREENS)('keeps the points of a play inside the band at %ix%i', (w, h) => {
    const fit = fitView(w, h);
    const band = hitBand(w, h);
    const home = homeView(w / h);
    for (const points of plays) {
      const cam = at(0, 0, 0);
      const look = at(0, 0, 0);
      followGoal(points[0], cam, look, home);
      const shot = frameAction(points, cam, fit.fov, w, h, band);
      expect(shot.fov).toBeGreaterThanOrEqual(fit.fov);
      expect(shot.fov).toBeLessThanOrEqual(FRAME_MAX_FOV);
      const lift = (band.top + band.bottom) / 2 - h / 2;
      // On a narrow screen the first two (the ball and its receiver) win over the rest.
      for (const p of w < 800 ? points.slice(0, 2) : points) {
        const s = project(p, cam, shot.look, shot.fov, w, h);
        expect(s.y + lift).toBeGreaterThanOrEqual(band.top + 27);
        expect(s.y + lift).toBeLessThanOrEqual(band.bottom - 27);
        expect(s.x).toBeGreaterThanOrEqual(27);
        expect(s.x).toBeLessThanOrEqual(w - 27);
      }
    }
  });

  it('keeps the catcher mitt on the glove spot after he goes home', () => {
    const catcher = createCatcher();
    catcher.update(0.016, 0);
    catcher.run(at(3, 0, 4), 8);
    for (let i = 0; i < 60; i++) catcher.update(1 / 30, i / 30);
    catcher.goHome(8);
    for (let i = 0; i < 120; i++) catcher.update(1 / 30, 3 + i / 30);
    const mitt = catcher.mittPosition(new Vector3());
    expect(mitt.x).toBeCloseTo(GLOVE.x, 1);
    expect(mitt.z).toBeCloseTo(GLOVE.z, 1);
  });
});

describe('the play script for outs', () => {
  const AIR: [OutKind, Position[]][] = [
    ['pop', ['1B', '2B', 'SS', '3B']],
    ['foul-pop', ['C']],
    ['fly', ['LF', 'CF', 'RF']],
    ['liner', ['3B', 'SS', '2B', '1B', 'P']],
    ['diving', ['LF', 'CF', 'RF']],
  ];
  const GROUND: [OutKind, string, Position][] = [
    ['ground', '6-3', 'SS'],
    ['ground', '4-3', '2B'],
    ['ground', '5-3', '3B'],
    ['ground', '3U', '1B'],
    ['ground', '3-1', '1B'],
    ['ground', '1-3', 'P'],
    ['double-play', '6-4-3', 'SS'],
    ['double-play', '4-6-3', '2B'],
    ['double-play', '5-4-3', '3B'],
    ['double-play', '1-6-3', 'P'],
    ['force-second', '6-4', 'SS'],
    ['force-second', '4-6', '2B'],
    ['force-second', '5-4', '3B'],
  ];
  const calls: OutCall[] = [
    ...AIR.flatMap(([kind, fs]) =>
      fs.map((fielder) => ({ kind, fielder, zone: 'CF' as FieldZone })),
    ),
    ...GROUND.map(([kind, chain, fielder]) => ({ kind, fielder, chain, zone: 'CF' as FieldZone })),
  ];
  const planFor = (call: OutCall, seed: number, mask: number, outs: number) => {
    let n = seed * 7919 + 13;
    const next = () => (n = (n * 1664525 + 1013904223) % 4294967296) / 4294967296;
    const ball = planBatted(
      call.kind,
      { side: next(), a: next(), b: next() },
      POSITION_SPOTS[call.fielder],
    );
    const real = { ...call, zone: ball.zone };
    const bases: Bases = [Boolean(mask & 1), Boolean(mask & 2), Boolean(mask & 4)];
    const state = midGame(1, 'bottom', [0], [0], { outs, bases });
    const result = applyOut(state, real);
    const input: PlayInput = {
      ball,
      moves: result.moves,
      retired: result.retired,
      bases,
      outs,
      call: real,
      spots: POSITION_SPOTS,
      leads: [null, BASE_SPOTS[1], BASE_SPOTS[2], BASE_SPOTS[3]],
      runs: result.runs,
    };
    return { input, script: planPlay(input), result };
  };

  it('breaks no rule for any out, fielder, base state, outs or seed', () => {
    for (const call of calls) {
      for (let seed = 0; seed < runs(12, 3); seed++) {
        for (let mask = 0; mask < 8; mask++) {
          // A double play and a force need a runner on first.
          if ((call.kind === 'double-play' || call.kind === 'force-second') && !(mask & 1))
            continue;
          for (const outs of [0, 1, 2]) {
            const { input, script } = planFor(call, seed, mask, outs);
            expect(
              checkScript(script, input),
              `${call.kind} ${call.chain ?? call.fielder} ${seed} ${mask} ${outs}`,
            ).toEqual([]);
          }
        }
      }
    }
  });

  it('puts the runner at second out before the batter at first on a double play', () => {
    const call = calls.find((c) => c.chain === '6-4-3')!;
    const { script } = planFor(call, 1, 1, 0);
    const outs = script.events.filter((e) => e.type === 'out');
    expect(outs.map((e) => (e.type === 'out' ? e.who : -1))).toEqual([1, 0]);
    expect(outs[0].at).toBeLessThan(outs[1].at);
    expect(script.runners.find((r) => r.from === 1)!.finish).toBe('out');
  });

  it('scores the run on a sacrifice fly after the catch', () => {
    const call = calls.find((c) => c.kind === 'fly' && c.fielder === 'CF')!;
    const { script, result } = planFor(call, 2, 4, 0);
    expect(result.sacFly).toBe(true);
    const run = script.events.find((e) => e.type === 'run')!;
    const catches = script.events.filter((e) => e.type === 'catch');
    expect(run.at).toBeGreaterThanOrEqual(catches[0].at);
    expect(script.runners.find((r) => r.from === 3)!.holdAt!.until).toBeCloseTo(catches[0].at, 6);
  });

  it('has the pitcher cover first on a 3-1 and the catcher toss his mask on a foul pop', () => {
    const covering = planFor(
      calls.find((c) => c.chain === '3-1')!,
      1,
      0,
      0,
    ).script;
    const throwLeg = covering.legs.find((l) => l.kind === 'throw');
    expect(throwLeg && throwLeg.kind === 'throw' ? throwLeg.to_ : '').toBe('P');
    const foul = planFor(
      calls.find((c) => c.kind === 'foul-pop')!,
      1,
      0,
      0,
    ).script;
    expect(foul.fielders.C.some((a) => a.do === 'pose' && a.pose === 'mask-off')).toBe(true);
    const dive = planFor(
      calls.find((c) => c.kind === 'diving')!,
      1,
      0,
      0,
    ).script;
    expect(dive.fielders[dive.fielder].some((a) => a.do === 'pose' && a.pose === 'dive')).toBe(
      true,
    );
  });
});

describe('the swoop to the wide view', () => {
  it('rises and pulls back from the batting view', () => {
    for (const aspect of [0.46, 1, 1.7]) {
      const home = homeView(aspect);
      const wide = wideView(aspect);
      expect(wide.cam.y).toBeCloseTo(home.cam.y + 5, 6);
      expect(wide.cam.z).toBeCloseTo(home.cam.z + 3, 6);
      expect(wide.look).toEqual(home.look);
    }
  });

  it('starts at the mound view, ends at the wide view and flies higher in between', () => {
    const from = moundView(0.5).cam;
    const to = wideView(0.5).cam;
    for (const [s, want] of [
      [0, from],
      [1, to],
    ] as const) {
      const p = swoopPosition(from, to, s);
      expect(p.x).toBeCloseTo(want.x, 9);
      expect(p.y).toBeCloseTo(want.y, 9);
      expect(p.z).toBeCloseTo(want.z, 9);
    }
    const mid = swoopPosition(from, to, 0.5);
    expect(mid.y).toBeGreaterThan(Math.max(from.y, to.y) + 3);
    for (let s = 0.1; s < 1; s += 0.1) {
      expect(swoopPosition(from, to, s).y).toBeGreaterThan(Math.min(from.y, to.y));
    }
    expect(SWOOP_SECONDS).toBeCloseTo(0.7, 6);
  });
});

describe('positioning for the situation', () => {
  const on = (...bases: number[]): Bases => [
    bases.includes(1),
    bases.includes(2),
    bases.includes(3),
  ];
  const normal = POSITION_SPOTS;

  it('stands in the normal spots with nobody on', () => {
    expect(fieldingSpots(on(), 0)).toEqual(normal);
    expect(fieldingSpots(on(2), 1)).toEqual(normal);
  });

  it('plays double-play depth with a runner on first and fewer than two out', () => {
    const spots = fieldingSpots(on(1, 2), 1);
    expect(spots.SS).toEqual({ x: -3.6, y: 0, z: -13.6 });
    expect(spots['2B']).toEqual({ x: 3.2, y: 0, z: -14.2 });
    expect(fieldingSpots(on(1, 2), 2).SS).toEqual(normal.SS);
  });

  it('has the first baseman hold a runner on first when second is empty', () => {
    expect(fieldingSpots(on(1), 2)['1B']).toEqual({ x: 8.1, y: 0, z: -8.9 });
    expect(fieldingSpots(on(1, 2), 0)['1B']).toEqual(normal['1B']);
  });

  it('brings the infield in with a runner on third, first empty and fewer than two out', () => {
    const spots = fieldingSpots(on(3), 0);
    for (const p of ['2B', 'SS', '3B'] as const) {
      expect(spots[p].x).toBeCloseTo(normal[p].x * 0.75, 6);
      expect(spots[p].z).toBeCloseTo(normal[p].z * 0.75, 6);
    }
    expect(spots['1B'].z).toBeCloseTo(normal['1B'].z * 0.9, 6);
    expect(fieldingSpots(on(3), 2)).toEqual(normal);
    expect(fieldingSpots(on(1, 3), 0)['3B']).toEqual(normal['3B']);
  });

  it('keeps every fielder in fair ground and inside the wall for every base state', () => {
    for (let mask = 0; mask < 8; mask++) {
      for (const outs of [0, 1, 2]) {
        const spots = fieldingSpots(on(...[1, 2, 3].filter((b) => mask & (1 << (b - 1)))), outs);
        for (const p of Object.keys(spots) as Position[]) {
          const spot = spots[p];
          if (p === 'C') continue;
          expect(Math.abs(fieldAngle(spot))).toBeLessThanOrEqual(FOUL_ANGLE + 1e-9);
          expect(Math.hypot(spot.x, spot.z)).toBeLessThan(wallRadius(fieldAngle(spot)));
        }
      }
    }
  });

  it('takes leads a few steps off each base, towards the next', () => {
    for (const base of [1, 2, 3] as const) {
      const lead = leadSpot(base);
      const bag = BASE_SPOTS[base];
      expect(Math.hypot(lead.x - bag.x, lead.z - bag.z)).toBeLessThanOrEqual(3);
      expect(Math.hypot(lead.x - bag.x, lead.z - bag.z)).toBeGreaterThan(1);
    }
    const first = leadSpot(1);
    expect(Math.hypot(first.x - BASE_SPOTS[2].x, first.z - BASE_SPOTS[2].z)).toBeLessThan(
      BASE_SIDE - 1,
    );
    // Off third towards home and a little into foul ground, on the left.
    const third = leadSpot(3);
    expect(third.z).toBeGreaterThan(BASE_SPOTS[3].z);
    expect(third.x).toBeLessThan(BASE_SPOTS[3].x + 1.7);
  });
});

describe('pop-ups over the picture', () => {
  const band = { top: 150, bottom: 700 };
  it('keeps a pop-up where its spot is when that is in the band', () => {
    expect(popPosition({ x: 200, y: 400 }, false, 400, band)).toEqual({ x: 200, y: 400 });
  });
  it('moves one whose spot is off screen, behind the camera or under the HUD to the middle of the band', () => {
    for (const shown of [
      { x: -50, y: 400 },
      { x: 200, y: 20 },
      { x: 200, y: 760 },
      { x: 390, y: 400 },
    ]) {
      expect(popPosition(shown, false, 400, band)).toEqual({ x: 200, y: 425 });
    }
    expect(popPosition({ x: 200, y: 400 }, true, 400, band)).toEqual({ x: 200, y: 425 });
  });
  it('stays left of a card beside the field', () => {
    const p = popPosition({ x: 600, y: 400 }, false, 844, {
      top: 100,
      bottom: 330,
      right: 500,
    });
    expect(p.x).toBeLessThanOrEqual(470);
  });
});

describe('the ballpark', () => {
  it('builds the field, and redraws the scoreboard without a canvas', () => {
    const scene = new Scene();
    const field = buildField(scene);
    expect(scene.children.length).toBeGreaterThan(30);
    expect(() =>
      field.setBoard({
        usAbbr: 'KEV',
        themAbbr: 'TOL',
        line: lineScore(midGame(3, 'bottom', [1, 0, 2], [0, 4, 1])),
        inning: 3,
        half: 'bottom',
        outs: 2,
      }),
    ).not.toThrow();
    // Fireworks go off beyond the outfield wall and well above it.
    expect(field.fireworksCentre.z).toBeLessThan(-wallRadius(0));
    expect(field.fireworksCentre.y).toBeGreaterThan(15);
  });

  it('draws the outs dots inside the scoreboard border, lined up with the numbers', () => {
    const centres = boardDotCentres();
    expect(centres).toHaveLength(3);
    const half = BOARD_DOT_RADIUS + BOARD_DOT_STROKE / 2;
    // The last dot's outer edge sits on the numbers' right edge, inside the 504px border.
    expect(centres[2] + half).toBeCloseTo(BOARD_RIGHT_EDGE, 6);
    expect(centres[2] + half).toBeLessThan(504 - 3);
    expect(centres[2]).toBeGreaterThan(455);
    expect(centres[2]).toBeLessThan(461);
    // The same spacing as before, and the dots do not touch each other.
    expect(centres[1] - centres[0]).toBe(BOARD_DOT_SPACING);
    expect(centres[2] - centres[1]).toBe(BOARD_DOT_SPACING);
    expect(BOARD_DOT_SPACING).toBeGreaterThan(2 * half);
    // Clear of the OUTS label (at x 40, four 40px capitals wide, at most 0.8em each).
    expect(centres[0] - half).toBeGreaterThan(40 + 4 * 40 * 0.8);
  });

  it('bursts fireworks after the rocket has climbed, and clears them', () => {
    const effects = createEffects();
    let bursts = 0;
    effects.onBurst = () => bursts++;
    effects.firework(at(0, 30, -50), 0xff0000, 0.2);
    effects.update(0.1);
    expect(bursts).toBe(0);
    for (let i = 0; i < 100; i++) effects.update(0.016);
    expect(bursts).toBe(1);
    effects.crack(CONTACT);
    effects.pop(GLOVE);
    effects.dust(at(0, 0, -20));
    effects.trail(at(0, 2, -5), 0.5);
    effects.halo(at(0, 2, -5), 0.8, 0.05);
    effects.setScale(500);
    effects.update(0.016);
    effects.clear();
    effects.update(0.016);
  });
});

describe('manifest', () => {
  it('is a points game called Batter Up', async () => {
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const manifest = JSON.parse(
      readFileSync(resolve(import.meta.dirname, '../src/games/batter-up/game.json'), 'utf8'),
    );
    expect(manifest.id).toBe('batter-up');
    expect(manifest.title).toBe('Batter Up');
    expect(manifest.scoring).toBe('score');
    expect(manifest.tags).toEqual(['sports', '3d']);
  });
});

// ---------- The power bar ----------

describe('the power bar', () => {
  it('is empty at the start, full after one sweep and empty after two', () => {
    for (const sweep of [0.3, 0.5, 0.7]) {
      expect(barPower(0, sweep)).toBe(0);
      expect(barPower(sweep, sweep)).toBe(1);
      expect(barPower(2 * sweep, sweep)).toBeCloseTo(0, 12);
      expect(barPower(3 * sweep, sweep)).toBeCloseTo(1, 12);
    }
    expect(BAR_CURVE).toBe(2);
  });

  it('is a quarter full at the middle of the way up, and rises and falls steadily', () => {
    expect(barPower(0.35, 0.7)).toBeCloseTo(0.25, 12);
    expect(barPower(1.05, 0.7)).toBeCloseTo(0.25, 12);
    let last = -1;
    for (let t = 0; t <= 0.7; t += 0.01) {
      const p = barPower(t, 0.7);
      expect(p).toBeGreaterThanOrEqual(last);
      last = p;
    }
    last = 1;
    for (let t = 0.7; t <= 1.4; t += 0.01) {
      const p = barPower(t, 0.7);
      expect(p).toBeLessThanOrEqual(last + 1e-12);
      last = p;
    }
  });

  it('moves fastest at the top and slowest at the bottom', () => {
    const sweep = 0.7;
    const share = (from: number, to: number) => {
      let n = 0;
      const steps = 20000;
      for (let i = 0; i < steps; i++) {
        const p = barPower((i / steps) * sweep, sweep);
        if (p >= from && p < to) n++;
      }
      return n / steps;
    };
    // The top 6% takes a few per cent of the time; the bottom 30% takes over half of it.
    expect(share(PERFECT, 1.01)).toBeLessThan(0.035);
    expect(share(0, LOW)).toBeGreaterThan(0.5);
    expect(share(0, LOW)).toBeGreaterThan(share(PERFECT, 1.01) * 10);
  });

  it('opens the perfect window for about 42 ms a pass at 0.7 s and 18 ms at 0.3 s', () => {
    const window = (sweep: number) => {
      let n = 0;
      const step = 0.00005;
      for (let t = 0; t < sweep * 2; t += step) if (barPower(t, sweep) >= PERFECT) n++;
      return n * step;
    };
    expect(window(BAR_QUICK) * 1000).toBeGreaterThan(40);
    expect(window(BAR_QUICK) * 1000).toBeLessThan(45);
    expect(window(BAR_SLOW) * 1000).toBeGreaterThan(17);
    expect(window(BAR_SLOW) * 1000).toBeLessThan(19.5);
  });

  it('sweeps 0.7 s for an instant answer and 0.3 s for the whole clock, linearly between', () => {
    expect(barSweep(0, 10)).toBeCloseTo(0.7, 12);
    expect(barSweep(10, 10)).toBeCloseTo(0.3, 12);
    expect(barSweep(5, 10)).toBeCloseTo(0.5, 12);
    expect(barSweep(-3, 10)).toBeCloseTo(0.7, 12);
    expect(barSweep(99, 10)).toBeCloseTo(0.3, 12);
    expect(barSweep(4, 0)).toBeCloseTo(0.7, 12);
  });

  it('is full on pass k at sweep * (2k + 1), and finds the next pass', () => {
    expect(passTime(0, 0.7)).toBeCloseTo(0.7, 12);
    expect(passTime(1, 0.7)).toBeCloseTo(2.1, 12);
    for (let k = 0; k < 5; k++) expect(barPower(passTime(k, 0.5), 0.5)).toBeCloseTo(1, 12);
    expect(nextPass(0, 0.7)).toBe(0);
    expect(nextPass(0.7, 0.7)).toBe(0);
    expect(nextPass(0.71, 0.7)).toBe(1);
    expect(nextPass(2.1, 0.7)).toBe(1);
    expect(nextPass(2.2, 0.7)).toBe(2);
    expect(nextPass(-1, 0.7)).toBe(0);
  });

  it('names the batting zones at 0.3, 0.8 and 0.94', () => {
    expect(batZone(0)).toBe('weak');
    expect(batZone(LOW - 0.001)).toBe('weak');
    expect(batZone(LOW)).toBe('solid');
    expect(batZone(HIGH - 0.001)).toBe('solid');
    expect(batZone(HIGH)).toBe('strong');
    expect(batZone(PERFECT - 0.001)).toBe('strong');
    expect(batZone(PERFECT)).toBe('perfect');
    expect(batZone(1)).toBe('perfect');
  });

  it('names the pitching zones at 0.3, 0.7 and 0.94', () => {
    expect(pitchZone(0)).toBe('low');
    expect(pitchZone(LOW - 0.001)).toBe('low');
    expect(pitchZone(LOW)).toBe('middle');
    expect(pitchZone(PITCH_HIGH - 0.001)).toBe('middle');
    expect(pitchZone(PITCH_HIGH)).toBe('high');
    expect(pitchZone(PERFECT - 0.001)).toBe('high');
    expect(pitchZone(PERFECT)).toBe('perfect');
  });

  it('stacks the zones from the bottom to the top without a gap, and has a word for each', () => {
    for (const kind of ['bat', 'pitch'] as const) {
      const zones = barZones(kind);
      expect(zones).toHaveLength(4);
      expect(zones[0].to).toBe(1);
      expect(zones.at(-1)!.from).toBe(0);
      for (let i = 0; i < zones.length - 1; i++) expect(zones[i].from).toBe(zones[i + 1].to);
      expect(zones[0].name).toBe('gold');
    }
    expect(barWord('bat', 1)).toBe('Perfect!');
    expect(barWord('bat', 0.85)).toBe('Crushed it!');
    expect(barWord('bat', 0.5)).toBe('Solid!');
    expect(barWord('bat', 0.1)).toBe('Weak…');
    expect(barWord('pitch', 0.97)).toBe('Perfect pitch!');
    expect(barWord('pitch', 0.8)).toBe('Great pitch!');
    expect(barWord('pitch', 0.5)).toBe('Strike zone!');
    expect(barWord('pitch', 0.1)).toBe('Meatball!');
  });
});

describe('the odds of a swing and a pitch', () => {
  const onBases = (...on: number[]): Bases => [on.includes(1), on.includes(2), on.includes(3)];
  const topOf = (more: Partial<GameState> = {}) => midGame(1, 'top', [0], [0], more);
  const lcg = (seed: number) => {
    let s = seed >>> 0;
    return () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  };
  const tally = (power: number, state: GameState, n = 4000) => {
    const rnd = lcg(7);
    const counts: Record<string, number> = {};
    for (let i = 0; i < n; i++) {
      const r = swingResult(power, state, rnd);
      const key = r.kind === 'hit' ? r.hit : 'out';
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return (key: string) => (counts[key] ?? 0) / n;
  };

  it('makes a perfect tap always a home run, and nothing else a home run', () => {
    const rnd = lcg(3);
    for (let i = 0; i < 500; i++) {
      for (const p of [PERFECT, 0.97, 1]) {
        expect(swingResult(p, topOf(), rnd)).toEqual({ kind: 'hit', hit: 'homer' });
      }
      for (const p of [0, 0.2, 0.5, 0.79, 0.8, 0.93]) {
        const r = swingResult(p, topOf({ bases: onBases(1, 2) }), rnd);
        expect(r.kind === 'hit' && r.hit === 'homer').toBe(false);
      }
    }
  });

  it('gives a strong tap mostly extra bases, a solid one mostly singles, a weak one mostly outs', () => {
    const strong = tally(0.85, topOf());
    expect(strong('single')).toBeCloseTo(0.1, 1);
    expect(strong('double')).toBeCloseTo(0.55, 1);
    expect(strong('triple')).toBeCloseTo(0.2, 1);
    expect(strong('out')).toBeCloseTo(0.15, 1);
    const solid = tally(0.5, topOf());
    expect(solid('single')).toBeCloseTo(0.6, 1);
    expect(solid('double')).toBeCloseTo(0.15, 1);
    expect(solid('out')).toBeCloseTo(0.25, 1);
    expect(solid('triple')).toBe(0);
    const weak = tally(0.1, topOf());
    expect(weak('single')).toBeCloseTo(0.25, 1);
    expect(weak('out')).toBeCloseTo(0.75, 1);
    expect(weak('double') + weak('triple') + weak('homer')).toBe(0);
  });

  it('keeps a weak single to grounders, bloops and choppers, and sums every table to one', () => {
    const rnd = lcg(11);
    for (let i = 0; i < 300; i++) {
      const r = swingResult(0.1, topOf(), rnd);
      if (r.kind === 'hit') {
        expect(r.kinds).toEqual(['single-grounder', 'single-bloop', 'single-chopper']);
      }
    }
    for (const p of [0.1, 0.5, 0.85, 0.97]) {
      const t = tally(p, topOf());
      expect(t('single') + t('double') + t('triple') + t('homer') + t('out')).toBeCloseTo(1, 9);
    }
  });

  it('shares the zones out over one swing of the bar by their time', () => {
    // A tap at a random moment lands in the top 6% for about 3% of the time.
    const rnd = lcg(5);
    let homers = 0;
    const n = 20000;
    for (let i = 0; i < n; i++) {
      const p = barPower(rnd() * 0.7, 0.7);
      const r = swingResult(p, topOf(), rnd);
      if (r.kind === 'hit' && r.hit === 'homer') homers++;
    }
    expect(homers / n).toBeGreaterThan(0.02);
    expect(homers / n).toBeLessThan(0.04);
  });

  it('turns a ground ball into a double play only with a runner on first and fewer than two out', () => {
    const rnd = lcg(9);
    const seen = (state: GameState, power: number) => {
      const out = new Set<OutKind>();
      for (let i = 0; i < 2000; i++) {
        const r = swingResult(power, state, rnd);
        if (r.kind === 'out') out.add(r.out);
      }
      return out;
    };
    expect(seen(topOf({ bases: onBases(1) }), 0.1).has('double-play')).toBe(true);
    expect(seen(topOf({ bases: onBases(2) }), 0.1).has('double-play')).toBe(false);
    expect(seen(topOf(), 0.1).has('double-play')).toBe(false);
    expect(seen(topOf({ bases: onBases(1), outs: 2 }), 0.1).has('double-play')).toBe(false);
    expect(seen(topOf({ bases: onBases(1) }), 0.1).has('fly')).toBe(false);
  });

  it('always gets an out from a perfect pitch, a double play when one is on', () => {
    const rnd = lcg(13);
    let dps = 0;
    const n = 2000;
    for (let i = 0; i < n; i++) {
      const r = pitchResult(0.97, bottomOf({ bases: onBases(1) }), rnd);
      expect(r.kind).toBe('out');
      if (r.kind === 'out' && r.out === 'double-play') dps++;
      const none = pitchResult(0.97, bottomOf(), rnd);
      expect(none.kind === 'out' && ['ground', 'pop'].includes(none.out)).toBe(true);
      const two = pitchResult(0.97, bottomOf({ bases: onBases(1), outs: 2 }), rnd);
      expect(two.kind === 'out' && ['ground', 'pop'].includes(two.out)).toBe(true);
    }
    expect(dps / n).toBeCloseTo(0.7, 1);
  });

  it('waits for the green answer after a rival hit only when the answer was wrong', () => {
    expect(rivalHitWaitsForTap(false)).toBe(true);
    expect(rivalHitWaitsForTap(true)).toBe(false);
  });

  it('makes a high pitch an easy out and a middle one always a strike', () => {
    const rnd = lcg(17);
    const seen = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      expect(pitchResult(0.5, bottomOf({ bases: onBases(1) }), rnd)).toEqual({ kind: 'strike' });
      const r = pitchResult(0.8, bottomOf(), rnd);
      expect(r.kind).toBe('out');
      if (r.kind === 'out') seen.add(r.out);
    }
    expect([...seen].sort()).toEqual(['fly', 'ground', 'pop']);
  });

  it('gives the rival a hit or a hard out about half and half off a low pitch, never a homer', () => {
    const rnd = lcg(19);
    let hits = 0;
    const n = 4000;
    const seen = new Set<string>();
    for (let i = 0; i < n; i++) {
      const r = pitchResult(0.1, bottomOf(), rnd);
      expect(r.kind).not.toBe('strike');
      if (r.kind === 'hit') {
        hits++;
        expect(['single', 'double']).toContain(r.hit);
      } else if (r.kind === 'out') seen.add(r.out);
    }
    expect(hits / n).toBeGreaterThan(0.46);
    expect(hits / n).toBeLessThan(0.54);
    expect([...seen].sort()).toEqual(['diving', 'ground', 'liner']);
  });
});

describe('running up to speed', () => {
  it('takes a little longer than the straight run, by half the ramp', () => {
    expect(runTime(0, 6)).toBe(0);
    expect(runTime(30, 6)).toBeCloseTo(30 / 6 + RAMP / 2, 12);
    // Too short to reach top speed: it speeds up the whole way.
    const short = (6 * RAMP) / 2 / 2;
    expect(runTime(short, 6)).toBeCloseTo(Math.sqrt((2 * short * RAMP) / 6), 12);
    expect(runTime(short, 6)).toBeLessThan(RAMP);
  });

  it('is continuous where the ramp ends, and slower than a flying start', () => {
    const edge = (6 * RAMP) / 2;
    expect(runTime(edge - 1e-9, 6)).toBeCloseTo(runTime(edge + 1e-9, 6), 6);
    for (const d of [0.5, 2, 9, 25]) expect(runTime(d, 6)).toBeGreaterThan(d / 6);
  });

  it('is undone by runDistance', () => {
    for (const speed of [4.2, 5.4, 6.6, 9]) {
      for (const d of [0.2, 1, 3, 8, 27]) {
        const t = runTime(d, speed);
        expect(runDistance(t, d, speed)).toBeCloseTo(d, 9);
        expect(runDistance(t + 5, d, speed)).toBeCloseTo(d, 9);
        expect(runDistance(t / 2, d, speed)).toBeLessThan(d);
        expect(runDistance(0, d, speed)).toBe(0);
        expect(runDistance(-1, d, speed)).toBe(0);
      }
    }
  });

  it('speeds up evenly, then runs at the top speed', () => {
    expect(runDistance(RAMP / 2, 100, 6)).toBeCloseTo((6 * (RAMP / 2) ** 2) / (2 * RAMP), 12);
    expect(runDistance(RAMP + 1, 100, 6) - runDistance(RAMP, 100, 6)).toBeCloseTo(6, 9);
  });
});

describe('ground plays by situation', () => {
  const state = (on: number[], outs: number) =>
    bottomOf({ bases: [on.includes(1), on.includes(2), on.includes(3)], outs });
  /** Every label a fielder can make with these bases and outs, over a spread of dice. */
  const labels = (fielder: Position, on: number[], outs: number, double: boolean) => {
    const seen = new Map<string, GroundPlay>();
    for (let i = 0; i < 40; i++) {
      for (const r of [0.01, 0.3, 0.55, 0.9, i / 40]) {
        const play = groundPlay(fielder, state(on, outs), double, () => r);
        seen.set(chainLabel(play), play);
      }
    }
    return seen;
  };
  const only = (fielder: Position, on: number[], outs: number, double: boolean) =>
    [...labels(fielder, on, outs, double).keys()].sort();

  it('labels a play like a scorebook', () => {
    const play = (fielder: Position, ...steps: [Position, 1 | 2 | 3 | 4][]): GroundPlay => ({
      fielder,
      lookBack: false,
      steps: steps.map(([by, base]) => ({ by, base, touch: 'force', retires: 0 })),
    });
    expect(chainLabel(play('SS', ['2B', 2], ['1B', 1]))).toBe('6-4-3');
    expect(chainLabel(play('1B', ['1B', 1]))).toBe('3U');
    expect(chainLabel(play('3B', ['3B', 3], ['1B', 1]))).toBe('5U-3');
    expect(chainLabel(play('1B', ['SS', 2], ['1B', 1]))).toBe('3-6-3');
    expect(chainLabel(play('P', ['C', 4], ['1B', 1]))).toBe('1-2-3');
  });

  it('throws to first with nobody on, or with runners not in force', () => {
    for (const outs of [0, 1, 2]) {
      expect(only('SS', [], outs, false)).toEqual(['6-3']);
      expect(only('2B', [], outs, false)).toEqual(['4-3']);
      expect(only('3B', [], outs, false)).toEqual(['5-3']);
      expect(only('P', [], outs, false)).toEqual(['1-3']);
      expect(only('1B', [], outs, false)).toEqual(['3-1', '3U']);
    }
    expect(only('SS', [2], 2, false)).toEqual(['6-3']);
    expect(only('SS', [3], 2, false)).toEqual(['6-3']);
  });

  it('forces at second or goes to first with a runner on first and two out', () => {
    expect(only('SS', [1], 2, false)).toEqual(['6-3', '6-4']);
    expect(only('2B', [1], 2, false)).toEqual(['4-3', '4-6']);
    expect(only('3B', [1], 2, false)).toEqual(['5-3']);
    expect(only('1B', [1], 2, false)).toEqual(['3-1', '3U']);
    expect(only('P', [1], 2, false)).toEqual(['1-3']);
    // With two out a double play is never asked for or made.
    expect(only('SS', [1], 2, true)).toEqual(['6-3', '6-4']);
  });

  it('steps on third or throws to second with first and second on and two out', () => {
    expect(only('3B', [1, 2], 2, false)).toEqual(['5-4', '5U']);
    expect(only('SS', [1, 2], 2, false)).toEqual(['6-4']);
    expect(only('2B', [1, 2], 2, false)).toEqual(['4-6']);
    expect(only('3B', [1, 2, 3], 2, false)).toEqual(['5-4', '5U']);
    // Never home with two out.
    for (const f of ['P', '1B', '3B', 'SS', '2B'] as const) {
      for (const label of only(f, [1, 2, 3], 2, true)) expect(label.includes('2')).toBe(false);
    }
  });

  it('turns two, or forces at second, with a runner on first and fewer than two out', () => {
    for (const outs of [0, 1]) {
      expect(only('SS', [1], outs, true)).toEqual(['6-4-3']);
      expect(only('2B', [1], outs, true)).toEqual(['4-6-3']);
      expect(only('3B', [1], outs, true)).toEqual(['5-4-3']);
      expect(only('1B', [1], outs, true)).toEqual(['3-6-3']);
      expect(only('P', [1], outs, true)).toEqual(['1-6-3']);
      expect(only('SS', [1], outs, false)).toEqual(['6-4']);
      expect(only('2B', [1], outs, false)).toEqual(['4-6']);
      expect(only('3B', [1], outs, false)).toEqual(['5-4']);
      expect(only('1B', [1], outs, false)).toEqual(['3U']);
      expect(only('P', [1], outs, false)).toEqual(['1-6']);
    }
  });

  it('turns two with first and second on: 5U-3 or 5-4-3 for the third baseman', () => {
    expect(only('3B', [1, 2], 0, true)).toEqual(['5-4-3', '5U-3']);
    expect(only('3B', [1, 2], 1, false)).toEqual(['5-4', '5U']);
    expect(only('SS', [1, 2], 0, true)).toEqual(['6-4-3']);
  });

  it('forces the runner out at home with the bases loaded, with one out or none', () => {
    expect(only('P', [1, 2, 3], 0, true)).toEqual(['1-2-3']);
    expect(only('1B', [1, 2, 3], 1, true)).toEqual(['3-2-3']);
    expect(only('3B', [1, 2, 3], 0, true)).toEqual(['5-2-3']);
    expect(only('P', [1, 2, 3], 0, false)).toEqual(['1-2']);
    expect(only('1B', [1, 2, 3], 0, false)).toEqual(['3-2']);
    expect(only('3B', [1, 2, 3], 1, false)).toEqual(['5-2']);
    // The middle infielders play it as with a runner on first.
    expect(only('SS', [1, 2, 3], 0, true)).toEqual(['6-4-3']);
    expect(only('2B', [1, 2, 3], 0, false)).toEqual(['4-6']);
    const home = groundPlay('P', state([1, 2, 3], 0), false, () => 0.5);
    expect(kindOfPlay(home)).toBe('force-home');
    expect(home.steps[0]).toMatchObject({ by: 'C', base: 4, retires: 3, touch: 'force' });
  });

  it('looks a runner on third back and throws to first, or tags him out at home one time in five', () => {
    for (const on of [[3], [2, 3]]) {
      const plain = groundPlay('SS', state(on, 0), false, () => 0.5);
      expect(chainLabel(plain)).toBe('6-3');
      expect(plain.lookBack).toBe(true);
      const break_ = groundPlay('SS', state(on, 1), false, () => 0.05);
      expect(chainLabel(break_)).toBe('6-2');
      expect(kindOfPlay(break_)).toBe('tag-home');
      expect(break_.steps[0]).toMatchObject({ by: 'C', base: 4, touch: 'tag', retires: 3 });
    }
    // With two out he is not looked back and does not break first.
    const two = groundPlay('SS', state([3], 2), false, () => 0.05);
    expect(chainLabel(two)).toBe('6-3');
    expect(two.lookBack).toBe(false);
  });

  it('checks a runner on second only when the ball goes to the left side or the mound', () => {
    for (const f of ['SS', '3B', 'P'] as const) {
      expect(groundPlay(f, state([2], 0), false, () => 0.5).lookBack).toBe(true);
    }
    for (const f of ['2B', '1B'] as const) {
      expect(groundPlay(f, state([2], 1), false, () => 0.5).lookBack).toBe(false);
    }
  });

  it('applies every play: the runner on first is forced out at second and the batter is safe', () => {
    const r = applyOut(
      state([1], 0),
      makeOut('ground', state([1], 0), () => 0.5, '6-4'),
    );
    expect(r.retired).toEqual([1]);
    expect(r.state.bases).toEqual([true, false, false]);
    expect(r.state.outs).toBe(1);
  });
});

describe('the script of every situation play', () => {
  const seeded = (seed: number) => {
    let n = seed * 7919 + 13;
    return () => (n = (n * 1664525 + 1013904223) % 4294967296) / 4294967296;
  };
  const planFor = (kind: OutKind, mask: number, outs: number, seed: number, chain?: string) => {
    const next = seeded(seed);
    const bases: Bases = [Boolean(mask & 1), Boolean(mask & 2), Boolean(mask & 4)];
    const state = midGame(1, 'bottom', [0], [0], { outs, bases });
    const picked = makeOut(kind, state, next, chain);
    const ball = planBatted(
      picked.kind,
      { side: next(), a: next(), b: next() },
      POSITION_SPOTS[picked.fielder],
    );
    const call: OutCall = {
      ...picked,
      zone: ball.zone,
      depth: Math.hypot(ball.rest.x, ball.rest.z),
    };
    const result = applyOut(state, call, next);
    const input: PlayInput = {
      ball,
      moves: result.moves,
      retired: result.retired,
      bases,
      outs,
      call,
      spots: POSITION_SPOTS,
      leads: [null, BASE_SPOTS[1], BASE_SPOTS[2], BASE_SPOTS[3]],
      runs: result.runs,
    };
    return { input, script: planPlay(input), result, call };
  };

  it('breaks no rule for any ball, base state, outs or seed', () => {
    for (const kind of [
      'ground',
      'double-play',
      'pop',
      'foul-pop',
      'fly',
      'liner',
      'diving',
    ] as const) {
      for (let seed = 0; seed < runs(40, 6); seed++) {
        for (let mask = 0; mask < 8; mask++) {
          for (const outs of [0, 1, 2]) {
            const { input, script, call } = planFor(kind, mask, outs, seed);
            expect(
              checkScript(script, input),
              `${kind} ${call.chain} ${seed} ${mask} ${outs}`,
            ).toEqual([]);
          }
        }
      }
    }
  });
});

describe('sending runners on a hit', () => {
  const seeded = (seed: number) => {
    let n = seed * 7919 + 13;
    return () => (n = (n * 1664525 + 1013904223) % 4294967296) / 4294967296;
  };
  const leads = [null, leadSpot(1), leadSpot(2), leadSpot(3)];
  const hitBall = (kind: HitKind, seed: number) => {
    const next = seeded(seed);
    return planBatted(kind, { side: next(), a: next(), b: next() });
  };
  const KINDS: HitKind[] = ALL_HIT_KINDS.filter((k) => hitOfKind(k) !== 'homer');

  it('always takes the forced bases, and no one passes the runner ahead or shares his base', () => {
    for (const kind of KINDS) {
      for (let seed = 0; seed < runs(30, 6); seed++) {
        const ball = hitBall(kind, seed);
        for (const bases of ALL_BASES) {
          for (const r of [0.01, 0.3, 0.7, 0.99]) {
            const sent = sendRunners(bases, kind, ball, POSITION_SPOTS, leads, () => r);
            const forced = advance(bases, BASES_FOR[hitOfKind(kind)]);
            const finals: number[] = [];
            for (const m of sent.moves) {
              const least = forced.moves.find((f) => f.from === m.from)!.to;
              expect(m.to).toBeGreaterThanOrEqual(least);
              expect(m.to).toBeLessThanOrEqual(least + 1);
              if (m.to < 4) finals.push(m.to);
            }
            expect(new Set(finals).size).toBe(finals.length);
            // Everybody is either moved or the one thrown out, and at most one is out.
            const out = sent.thrownOut ? 1 : 0;
            expect(sent.moves.length + out).toBe(forced.moves.length);
          }
        }
      }
    }
  });

  it('never stretches the batter or a hit that is not judged', () => {
    for (const kind of KINDS) {
      const ball = hitBall(kind, 1);
      const sent = sendRunners([true, true, true], kind, ball, POSITION_SPOTS, leads, () => 0.01);
      expect(sent.moves.find((m) => m.from === 0)!.to).toBe(BASES_FOR[hitOfKind(kind)]);
    }
    const triple = sendRunners(
      [true, true, true],
      'triple-gap',
      hitBall('triple-gap', 1),
      POSITION_SPOTS,
      leads,
      () => 0.01,
    );
    expect(triple.thrownOut).toBeUndefined();
    expect(triple.moves.filter((m) => m.to === 4)).toHaveLength(3);
  });

  it('sends a runner when the throw is early enough and holds him when it would beat him', () => {
    let went = 0;
    let held = 0;
    let tried = 0;
    for (const kind of KINDS) {
      for (let seed = 0; seed < runs(20, 5); seed++) {
        const ball = hitBall(kind, seed);
        for (const from of [1, 2]) {
          const bases: Bases = [from === 1, from === 2, false];
          const full = advanceOnHit(bases, kind, ball.zone);
          const forced = advance(bases, BASES_FOR[hitOfKind(kind)]);
          const extra = full.moves.find((m) => m.from === from)!.to;
          const least = forced.moves.find((m) => m.from === from)!.to;
          if (extra === least) continue;
          const margin =
            throwTime(kind, ball, POSITION_SPOTS, least + 1) -
            runnerTime(from, least + 1, leads[from]);
          // With the dice at the extremes: 0.99 never takes a try, 0.01 always does (and is out).
          const low = sendRunners(bases, kind, ball, POSITION_SPOTS, leads, () => 0.01);
          const high = sendRunners(bases, kind, ball, POSITION_SPOTS, leads, () => 0.99);
          const ended = (r: typeof low) => r.moves.find((m) => m.from === from)?.to;
          if (margin >= SEND_SAFE) {
            went++;
            expect(ended(low)).toBe(least + 1);
            expect(ended(high)).toBe(least + 1);
            expect(low.thrownOut).toBeUndefined();
          } else if (margin >= SEND_TRY) {
            tried++;
            expect(ended(high)).toBe(least);
            expect(low.thrownOut).toEqual({ from, base: least + 1 });
          } else {
            held++;
            expect(ended(low)).toBe(least);
            expect(low.thrownOut).toBeUndefined();
          }
        }
      }
    }
    // Over the sweeps every outcome happens.
    expect(went).toBeGreaterThan(0);
    expect(held).toBeGreaterThan(0);
    expect(tried).toBeGreaterThan(0);
  });

  it('puts one runner in eight out on a try, and half the tries stay home', () => {
    let tries = 0;
    let outs = 0;
    let stayed = 0;
    const next = seeded(99);
    for (const kind of KINDS) {
      for (let seed = 0; seed < 30; seed++) {
        const ball = hitBall(kind, seed);
        for (const from of [1, 2]) {
          const bases: Bases = [from === 1, from === 2, false];
          const full = advanceOnHit(bases, kind, ball.zone);
          const forced = advance(bases, BASES_FOR[hitOfKind(kind)]);
          const least = forced.moves.find((m) => m.from === from)!.to;
          if (full.moves.find((m) => m.from === from)!.to === least) continue;
          const margin =
            throwTime(kind, ball, POSITION_SPOTS, least + 1) -
            runnerTime(from, least + 1, leads[from]);
          if (margin >= SEND_SAFE || margin < SEND_TRY) continue;
          for (let i = 0; i < 400; i++) {
            const sent = sendRunners(bases, kind, ball, POSITION_SPOTS, leads, next);
            tries++;
            if (sent.thrownOut) outs++;
            else if (sent.moves.find((m) => m.from === from)!.to === least) stayed++;
          }
        }
      }
    }
    expect(tries).toBeGreaterThan(400);
    expect(stayed / tries).toBeGreaterThan(0.44);
    expect(stayed / tries).toBeLessThan(0.56);
    expect(outs / tries).toBeGreaterThan(0.5 * THROWN_OUT * 0.8);
    expect(outs / tries).toBeLessThan(0.5 * THROWN_OUT * 1.2);
  });

  it('applies a thrown-out runner: an out, no run for him, the batter keeps his hit', () => {
    const state = midGame(1, 'top', [0], [], { bases: [true, false, false], outs: 0 });
    const r = applyHit(state, 'single', {
      kind: 'single-liner',
      zone: 'RF',
      send: {
        moves: [{ from: 0, to: 1 }],
        thrownOut: { from: 1, base: 3 },
      },
    });
    expect(r.retired).toEqual([1]);
    expect(r.state.outs).toBe(1);
    expect(r.state.bases).toEqual([true, false, false]);
    expect(r.runs).toBe(0);
  });

  it('counts the runs of those who crossed when a thrown-out runner makes the third out', () => {
    const state = midGame(1, 'top', [0], [], { bases: [true, false, true], outs: 2 });
    const r = applyHit(state, 'single', {
      kind: 'single-grounder',
      zone: 'LF',
      send: {
        moves: [
          { from: 3, to: 4 },
          { from: 0, to: 1 },
        ],
        thrownOut: { from: 1, base: 3 },
      },
    });
    expect(r.state.outs).toBe(3);
    expect(r.runs).toBe(1);
    expect(halfOver(r.state)).toBe('outs');
  });

  it('can end the game in the bottom of the last inning on a run that crossed before the out', () => {
    const state = midGame(6, 'bottom', [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0], {
      bases: [true, false, true],
      outs: 1,
    });
    const r = applyHit(state, 'single', {
      kind: 'single-grounder',
      zone: 'LF',
      send: {
        moves: [
          { from: 3, to: 4 },
          { from: 0, to: 1 },
        ],
        thrownOut: { from: 1, base: 3 },
      },
    });
    expect(r.state).toMatchObject({ over: true, winner: 'them', walkOff: true });
    expect(r.state.outs).toBe(2);
  });
});

describe('who takes the extra base over many real hits', () => {
  const chances = (hit: 'single' | 'double', count: number) => {
    const r = seededRandom(7);
    const found: {
      margin: number;
      from: number;
      sent: ReturnType<typeof sendRunners>;
      base: number;
    }[] = [];
    for (let i = 0; i < count; i++) {
      const kind = pickHitKind(hit, r());
      const ball = planBatted(kind, { side: r(), a: r(), b: r() });
      for (const from of [1, 2]) {
        const bases: Bases = [from === 1, from === 2, false];
        const spots = fieldingSpots(bases, 0);
        const leads: (Vec | null)[] = [null, null, null, null];
        leads[from] = leadSpot(from as 1 | 2);
        const forced = advance(bases, BASES_FOR[hit]);
        const full = advanceOnHit(bases, kind, ball.zone);
        const least = forced.moves.find((m) => m.from === from)!.to;
        if (full.moves.find((m) => m.from === from)!.to === least) continue;
        const margin =
          throwTime(kind, ball, spots, least + 1) - runnerTime(from, least + 1, leads[from]);
        found.push({
          margin,
          from,
          base: least + 1,
          sent: sendRunners(bases, kind, ball, spots, leads, r),
        });
      }
    }
    return found;
  };
  const share = (list: { margin: number }[], test: (m: number) => boolean) =>
    list.filter((c) => test(c.margin)).length / list.length;

  it('has singles safe, tried and held, from where the ball goes', () => {
    const list = chances('single', runs(6000, 1500));
    expect(share(list, (m) => m >= SEND_SAFE)).toBeGreaterThan(0.3);
    expect(share(list, (m) => m >= SEND_SAFE)).toBeLessThan(0.6);
    const tries = share(list, (m) => m < SEND_SAFE && m >= SEND_TRY);
    expect(tries).toBeGreaterThan(0.25);
    expect(tries).toBeLessThan(0.5);
    expect(share(list, (m) => m < SEND_TRY)).toBeGreaterThan(0.1);
  });

  it('mostly holds the runner from first at third on a double, and sends some home', () => {
    const list = chances('double', runs(6000, 1500));
    expect(share(list, (m) => m >= SEND_SAFE)).toBeGreaterThan(0.02);
    expect(share(list, (m) => m < SEND_TRY)).toBeGreaterThan(0.5);
    const tries = share(list, (m) => m < SEND_SAFE && m >= SEND_TRY);
    expect(tries).toBeGreaterThan(0.1);
    expect(tries).toBeLessThan(0.4);
  });

  it('throws out about one in eight of the tries that are taken, and the runner from second can be one', () => {
    const list = chances('single', runs(6000, 3000));
    const tried = list.filter((c) => c.margin < SEND_SAFE && c.margin >= SEND_TRY);
    const taken = tried.filter(
      (c) =>
        c.sent.thrownOut?.from === c.from ||
        c.sent.moves.some((m) => m.from === c.from && m.to === c.base),
    );
    const out = tried.filter((c) => c.sent.thrownOut?.from === c.from);
    expect(taken.length).toBeGreaterThan(200);
    expect(out.length / taken.length).toBeGreaterThan(0.07);
    expect(out.length / taken.length).toBeLessThan(0.2);
    expect(out.some((c) => c.from === 2 && c.base === 4)).toBe(true);
  });
});

describe('the script of a hit with a runner thrown out', () => {
  const seeded = (seed: number) => {
    let n = seed * 7919 + 13;
    return () => (n = (n * 1664525 + 1013904223) % 4294967296) / 4294967296;
  };
  it('breaks no rule for any hit, base state, outs or seed with the dice at their extremes', () => {
    const leads = [null, BASE_SPOTS[1], BASE_SPOTS[2], BASE_SPOTS[3]];
    let thrown = 0;
    for (const kind of ALL_HIT_KINDS.filter((k) => hitOfKind(k) !== 'homer')) {
      for (let seed = 0; seed < runs(30, 6); seed++) {
        const next = seeded(seed);
        const ball = planBatted(kind, { side: next(), a: next(), b: next() });
        for (let mask = 0; mask < 8; mask++) {
          const bases: Bases = [Boolean(mask & 1), Boolean(mask & 2), Boolean(mask & 4)];
          for (const r of [0.01, 0.99]) {
            const sent = sendRunners(bases, kind, ball, POSITION_SPOTS, leads, () => r);
            const state = midGame(1, 'top', [0], [], { bases, outs: 0 });
            const out = applyHit(state, hitOfKind(kind), { kind, zone: ball.zone, send: sent });
            if (sent.thrownOut) thrown++;
            const input: PlayInput = {
              ball,
              moves: out.moves,
              retired: out.retired,
              thrownOut: sent.thrownOut,
              bases,
              outs: 0,
              call: kind,
              spots: POSITION_SPOTS,
              leads,
              runs: out.runs,
            };
            expect(checkScript(planPlay(input), input), `${kind} ${seed} ${mask} ${r}`).toEqual([]);
          }
        }
      }
    }
    expect(thrown).toBeGreaterThan(0);
  });
});

describe('every ground play, applied', () => {
  const FIELDERS: Position[] = ['SS', '2B', '3B', '1B', 'P'];
  const seeded = (seed: number) => {
    let n = seed * 7919 + 13;
    return () => (n = (n * 1664525 + 1013904223) % 4294967296) / 4294967296;
  };

  it('loses nobody and counts nobody twice, whatever the fielder, bases, outs or dice', () => {
    let plays = 0;
    for (const fielder of FIELDERS) {
      for (const bases of ALL_BASES) {
        for (const outs of [0, 1, 2]) {
          for (const double of [false, true]) {
            for (let seed = 0; seed < runs(30, 6); seed++) {
              const state = bottomOf({ bases, outs });
              const play = groundPlay(fielder, state, double, seeded(seed));
              const call: OutCall = {
                kind: kindOfPlay(play),
                fielder,
                zone: 'CF',
                chain: chainLabel(play),
                play,
              };
              const result = applyOut(state, call);
              plays++;
              const people = [0, ...[1, 2, 3].filter((b) => bases[b - 1])];
              // Everybody is out, moves, or (a runner) stays where he was; nobody twice.
              const homes = new Set<number>();
              const end: number[] = [];
              for (const who of people) {
                const out = result.retired.includes(who);
                const move = result.moves.find((m) => m.from === who);
                expect(out && move, `${chainLabel(play)} ${who}`).toBeFalsy();
                if (out) continue;
                const to = move ? move.to : who;
                if (who === 0 && !move) throw new Error('the batter is nowhere');
                if (outs + result.retired.length >= MAX_OUTS) continue;
                if (to >= 4) homes.add(who);
                else end.push(to);
              }
              expect(result.retired.length).toBe(play.steps.length);
              expect(result.state.outs).toBe(Math.min(outs + play.steps.length, MAX_OUTS));
              expect(result.state.outs).toBeLessThanOrEqual(MAX_OUTS);
              if (result.state.outs < MAX_OUTS) {
                expect(new Set(end).size).toBe(end.length);
                expect(result.state.bases.filter(Boolean)).toHaveLength(end.length);
                for (const b of end) expect(result.state.bases[b - 1]).toBe(true);
                expect(result.runs).toBe(homes.size);
              } else {
                // No run on the third out, and nobody is left on a base that counts.
                expect(result.runs).toBe(0);
              }
              // A double play (or a force out) with two out is never planned.
              if (outs === 2) expect(play.steps).toHaveLength(1);
            }
          }
        }
      }
    }
    expect(plays).toBeGreaterThan(1000);
  });

  it('scores no run on a force that is the third out, and keeps the forced runners moving', () => {
    const state = bottomOf({ bases: [true, true, true], outs: 2 });
    const play = groundPlay('SS', state, false, () => 0.5);
    expect(kindOfPlay(play)).toBe('force-second');
    const r = applyOut(state, { kind: 'force-second', fielder: 'SS', zone: 'LC', play });
    expect(r.runs).toBe(0);
    expect(r.state.outs).toBe(3);
    expect(r.moves.every((m) => m.to < 4)).toBe(true);
    expect(r.moves.map((m) => m.from).sort()).toEqual([0, 2]);
  });

  it('puts the runner on third out at the plate, and the others move up, on a tag', () => {
    const state = bottomOf({
      bases: [true, true, true].map((_, i) => i !== 0) as unknown as Bases,
    });
    const play = groundPlay('SS', state, false, () => 0.05);
    const r = applyOut(state, {
      kind: kindOfPlay(play),
      fielder: 'SS',
      zone: 'LC',
      play,
    });
    expect(r.retired).toEqual([3]);
    expect(r.runs).toBe(0);
    expect(r.state.outs).toBe(1);
    // The batter is safe at first and the runner from second is on third.
    expect(r.state.bases).toEqual([true, false, true]);
  });

  it('turns every 5U-3 and 1-2-3 into two outs with the right people', () => {
    const four = groundPlay('3B', bottomOf({ bases: [true, true, false] }), true, () => 0.01);
    expect(chainLabel(four)).toBe('5U-3');
    expect(four.steps.map((st) => st.retires)).toEqual([2, 0]);
    const home = groundPlay('P', bottomOf({ bases: [true, true, true] }), true, () => 0.5);
    expect(chainLabel(home)).toBe('1-2-3');
    expect(home.steps.map((st) => [st.by, st.base, st.retires])).toEqual([
      ['C', 4, 3],
      ['1B', 1, 0],
    ]);
  });
});

describe('line drives doubled off and tagging up', () => {
  const state = (on: number[], outs = 0) =>
    bottomOf({ bases: [on.includes(1), on.includes(2), on.includes(3)], outs });

  it('doubles a runner off one line drive in five, with a runner on and fewer than two out', () => {
    const kinds = (st: GameState, r: number) =>
      makeOut(
        'liner',
        st,
        (() => {
          let i = 0;
          const v = [0.1, r, 0.5, 0.5];
          return () => v[i++ % 4];
        })(),
      ).kind;
    expect(kinds(state([1]), 0.1)).toBe('double-off');
    expect(kinds(state([1]), 0.5)).toBe('liner');
    expect(kinds(state([]), 0.1)).toBe('liner');
    expect(kinds(state([1], 2), 0.1)).toBe('liner');
  });

  it("throws or steps on the fielder's base, else the lead runner's", () => {
    const base = (f: Position, on: number[]) => doubleOffPlay(f, state(on)).steps[0];
    expect(base('3B', [3])).toMatchObject({ by: '3B', base: 3, retires: 3 });
    expect(base('SS', [2])).toMatchObject({ by: 'SS', base: 2, retires: 2 });
    expect(base('2B', [2])).toMatchObject({ by: '2B', base: 2, retires: 2 });
    expect(base('1B', [1])).toMatchObject({ by: '1B', base: 1, retires: 1 });
    expect(base('P', [1])).toMatchObject({ by: '1B', base: 1, retires: 1 });
    // Nobody on the base he plays: the lead runner's.
    expect(base('3B', [1, 2])).toMatchObject({ base: 2, retires: 2 });
    expect(base('SS', [1])).toMatchObject({ base: 1, retires: 1 });
    expect(base('3B', [1, 2, 3])).toMatchObject({ base: 3, retires: 3 });
  });

  it('puts out the batter and the runner, and the others hold', () => {
    const st = state([1, 3]);
    const play = doubleOffPlay('SS', st);
    const r = applyOut(st, { kind: 'double-off', fielder: 'SS', zone: 'LC', play });
    expect(r.retired).toEqual([0, 3]);
    expect(r.state.outs).toBe(2);
    expect(r.state.bases).toEqual([true, false, false]);
    expect(r.runs).toBe(0);
    expect(r.moves).toEqual([]);
  });

  it('tags from third on a deep fly, tries on a middling one and holds on a short one', () => {
    const on3 = state([3]);
    const fly = (depth: number, rolls: number[]) => {
      let i = 0;
      return applyOut(
        on3,
        { kind: 'fly', fielder: 'CF', zone: 'CF', depth },
        () => rolls[i++] ?? 0.99,
      );
    };
    expect(TAG_SURE).toBe(28);
    expect(TAG_TRY).toBe(26);
    expect(fly(31, [])).toMatchObject({ runs: 1, sacFly: true, retired: [0] });
    expect(fly(25, [0.01, 0.01])).toMatchObject({ runs: 0, sacFly: false, retired: [0] });
    expect(fly(25, []).state.bases).toEqual([false, false, true]);
    // A try: half go (a roll under 0.5), and one in eight of those is out.
    expect(fly(27, [0.9]).state.bases).toEqual([false, false, true]);
    expect(fly(27, [0.4, 0.9])).toMatchObject({ runs: 1, sacFly: true, retired: [0] });
    const out = fly(27, [0.4, 0.05]);
    expect(out).toMatchObject({ runs: 0, sacFly: false, retired: [0, 3] });
    expect(out.state.outs).toBe(2);
    expect(out.state.bases).toEqual([false, false, false]);
    expect(THROWN_OUT).toBe(1 / 8);
  });

  it('makes the third out of the half when the runner is thrown out after the catch', () => {
    const st = state([3], 1);
    const r = applyOut(
      st,
      { kind: 'fly', fielder: 'CF', zone: 'CF', depth: 27 },
      (() => {
        const v = [0.4, 0.05];
        let i = 0;
        return () => v[i++];
      })(),
    );
    expect(r.state.outs).toBe(3);
    expect(r.runs).toBe(0);
    expect(halfOver(r.state)).toBe('outs');
  });
});

describe('what every fielder does on an out', () => {
  const spot = (kind: OutKind, f: Position): Vec => {
    const ball = planBatted(kind, { side: 0.3, a: 0.5, b: 0.5 }, POSITION_SPOTS[f]);
    return { x: ball.rest.x, y: 0, z: ball.rest.z };
  };
  const roles = (
    kind: OutKind,
    f: Position,
    bases: Bases,
    steps: { by: Position; base: number }[] = [],
  ) =>
    assignDefense({
      kind,
      theta: 0,
      zone: 'CF',
      fielder: f,
      pickup: spot(kind, f),
      target: 0,
      moves: [],
      bases,
      steps,
    });

  it('gives every position a role, and every base a runner could take a cover', () => {
    for (const [kind, f] of [
      ['ground', 'SS'],
      ['ground', '1B'],
      ['ground', '3B'],
      ['ground', 'P'],
      ['double-play', '2B'],
      ['pop', '3B'],
      ['foul-pop', 'C'],
      ['fly', 'CF'],
      ['fly', 'LF'],
      ['liner', 'SS'],
      ['diving', 'RF'],
    ] as [OutKind, Position][]) {
      for (const bases of ALL_BASES) {
        const a = roles(kind, f, bases);
        for (const p of ['P', 'C', '1B', '2B', 'SS', '3B', 'LF', 'CF', 'RF'] as Position[]) {
          expect(a[p], `${kind} ${f} ${p}`).toBeTruthy();
        }
        if (kind !== 'ground' && kind !== 'double-play') continue;
        const covered = (b: number) =>
          Object.values(a).some((x) => x.role === 'cover' && x.base === b);
        expect(covered(1) || f === '1B', `${f} first`).toBe(true);
        if (bases[0]) expect(covered(2), `${f} second`).toBe(true);
      }
    }
  });

  it('has the first baseman cover first, the pitcher when he fields, and the catcher trail or cover home', () => {
    const ss = roles('ground', 'SS', EMPTY_BASES);
    expect(ss['1B']).toMatchObject({ role: 'cover', base: 1 });
    expect(ss.C).toMatchObject({ role: 'backupBase', base: 1 });
    expect(ss.RF).toMatchObject({ role: 'backupBase', base: 1 });
    expect(ss.CF).toMatchObject({ role: 'backupBase', base: 2 });
    expect(ss.LF).toMatchObject({ role: 'backupBase', base: 3 });
    const first = roles('ground', '1B', EMPTY_BASES);
    expect(first.P).toMatchObject({ role: 'cover', base: 1 });
    const runnerOn2 = roles('ground', 'SS', [false, true, false]);
    expect(runnerOn2.C).toMatchObject({ role: 'cover', base: 4 });
    const on1 = roles('ground', 'SS', [true, false, false]);
    expect(on1['2B']).toMatchObject({ role: 'cover', base: 2 });
    const on1_2b = roles('ground', '2B', [true, false, false]);
    expect(on1_2b.SS).toMatchObject({ role: 'cover', base: 2 });
  });

  it('sends two infielders in for a pop-up and the rest to their bags; the catcher fields a foul pop', () => {
    const pop = roles('pop', '3B', EMPTY_BASES);
    expect(pop['3B'].role).toBe('callForIt');
    const converging = (['1B', '2B', 'SS'] as Position[]).filter(
      (p) => pop[p].role === 'backupFielder',
    );
    expect(converging).toHaveLength(2);
    const foul = roles('foul-pop', 'C', [false, false, true]);
    expect(foul.C.role).toBe('field');
    expect(foul.P).toMatchObject({ role: 'cover', base: 4 });
  });

  it('has a fly with nobody on backed up by the next outfielder with a middle infielder as the cutoff', () => {
    const a = roles('fly', 'LF', EMPTY_BASES);
    expect(a.CF.role).toBe('backupFielder');
    expect(['SS', '2B'].some((p) => a[p as Position].role === 'cutoff')).toBe(true);
    const tagging = roles('fly', 'CF', [false, false, true]);
    expect(tagging.C).toMatchObject({ role: 'cover', base: 4 });
    expect(tagging.P).toMatchObject({ role: 'backupBase', base: 4 });
    expect(['3B', '1B'].some((p) => tagging[p as Position].role === 'cutoff')).toBe(true);
  });
});

describe('close plays at the base', () => {
  const seeded = (seed: number) => {
    let n = seed * 7919 + 13;
    return () => (n = (n * 1664525 + 1013904223) % 4294967296) / 4294967296;
  };
  /** Real hits, with the runners, leads and positions of the game. */
  const hits = (kind: HitKind, mask: number, seed: number) => {
    const next = seeded(seed);
    for (let i = 0; i < 5; i++) next();
    const ball = planBatted(kind, { side: next(), a: next(), b: next() });
    const bases: Bases = [Boolean(mask & 1), Boolean(mask & 2), Boolean(mask & 4)];
    const spots = fieldingSpots(bases, 1);
    const leads = [
      { x: 0.9, y: 0, z: 0.2 },
      ...([1, 2, 3] as const).map((b) => (bases[b - 1] ? leadSpot(b) : null)),
    ];
    const send = sendRunners(bases, kind, ball, spots, leads, next);
    const state = midGame(1, 'top', [0], [], { bases, outs: 1 });
    const out = applyHit(state, hitOfKind(kind), { kind, zone: ball.zone, send });
    const input: PlayInput = {
      ball,
      moves: out.moves,
      retired: out.retired,
      thrownOut: send.thrownOut,
      bases,
      outs: 1,
      call: kind,
      spots,
      leads,
      runs: out.runs,
    };
    return { input, script: planPlay(input), ball };
  };
  const throwTo = (script: PlayScript, base: number) =>
    script.legs.find(
      (l) => l.kind === 'throw' && l.to.x === throwSpot(base).x && l.to.z === throwSpot(base).z,
    );

  it('is a close throw to third, and safe, on every triple', () => {
    for (const kind of ['triple-corner', 'triple-gap'] as const) {
      for (let seed = 0; seed < runs(60, 12); seed++) {
        for (let mask = 0; mask < 8; mask++) {
          const { script } = hits(kind, mask, seed);
          const batter = script.runners.find((r) => r.from === 0)!;
          const leg = throwTo(script, 3)!;
          expect(leg, `${kind} ${seed} ${mask}`).toBeDefined();
          expect(leg.end - batter.arriveAt).toBeGreaterThan(0.1);
          expect(leg.end - batter.arriveAt).toBeLessThan(0.7);
          expect(batter.finish).toBe('slide');
          // He is past second well before the ball is even back in the infield.
          const second = batter.touches.find((t) => t.base === 2)!.at;
          const relay = script.legs.find((l) => l.kind === 'throw')!;
          expect(relay.end).toBeGreaterThan(second);
        }
      }
    }
  });

  it('hits every triple to the right field corner or the deepest part of the park', () => {
    for (let seed = 0; seed < 20; seed++) {
      expect(hits('triple-corner', 0, seed).ball.zone).toBe('RL');
      expect(hits('triple-corner', 0, seed).script.fielder).toBe('RF');
      const gap = hits('triple-gap', 0, seed);
      expect(Math.hypot(gap.ball.kick!.p.x, gap.ball.kick!.p.z)).toBeGreaterThan(37);
    }
  });

  it('is nearly always a close throw to a base on a double, and never one that beats a runner', () => {
    let close = 0;
    let all = 0;
    for (const kind of ['double-gap', 'double-line', 'double-wall'] as const) {
      for (let seed = 0; seed < runs(60, 12); seed++) {
        for (let mask = 0; mask < 8; mask++) {
          const { script } = hits(kind, mask, seed);
          all++;
          if (script.runners.some((r) => r.slides || (r.finish === 'out' && r.from > 0))) close++;
        }
      }
    }
    expect(close / all).toBeGreaterThan(0.85);
  });

  it('never gives up on a runner: no throw to the pitcher while one runs, none who could be beaten', () => {
    for (const kind of ALL_HIT_KINDS.filter((k) => hitOfKind(k) !== 'homer')) {
      for (let seed = 0; seed < runs(60, 12); seed++) {
        for (let mask = 0; mask < 8; mask++) {
          const { input, script } = hits(kind, mask, seed);
          const bad = checkScript(script, input).filter((x) => /pitcher while|could have/.test(x));
          expect(bad, `${kind} ${seed} ${mask}`).toEqual([]);
          const pick = pickFielder(kind, input.ball, input.spots);
          for (const r of script.runners) {
            const to = input.moves.find((m) => m.from === r.from)?.to;
            if (to === undefined || r.finish === 'out') continue;
            // A chopper is thrown to first, an outfielder's ball to second or further.
            if (to === 1 && kind !== 'single-chopper') continue;
            const soonest = throwArrival(kind, pick.fielder, pick.t, pick.p, to);
            expect(soonest - r.arriveAt, `${kind} ${seed} ${mask} ${to}`).toBeGreaterThan(-0.36);
          }
        }
      }
    }
  });

  it('catches a script that throws to the pitcher too early', () => {
    const { input, script } = hits('single-grounder', 0, 3);
    const leg = script.legs.find((l) => l.kind === 'throw' && l.to_ === 'P')!;
    expect(leg).toBeDefined();
    leg.start = 1;
    expect(checkScript(script, input).join()).toContain('to the pitcher while');
  });

  it('sends a tagging runner only when the throw is close: the fielder never holds the ball', () => {
    let tags = 0;
    for (let seed = 0; seed < runs(400, 80); seed++) {
      for (let mask = 2; mask < 8; mask++) {
        const next = seeded(seed * 8 + mask);
        const bases: Bases = [Boolean(mask & 1), Boolean(mask & 2), Boolean(mask & 4)];
        const state = midGame(1, 'bottom', [0], [0], { outs: 0, bases });
        const spots = fieldingSpots(bases, 0);
        const picked = makeOut('fly', state, next);
        const roll = { side: next(), a: next(), b: next() };
        const ball = planBatted('fly', roll, spots[picked.fielder]);
        const depth = Math.hypot(ball.rest.x, ball.rest.z);
        const call: OutCall = { ...picked, zone: ball.zone, depth };
        const result = applyOut(state, call, next);
        if (!result.moves.length) continue;
        tags++;
        const leads = [null, ...([1, 2, 3] as const).map((b) => leadSpot(b))];
        const script = planPlay({
          ball,
          moves: result.moves,
          retired: result.retired,
          bases,
          outs: 0,
          call,
          spots,
          leads,
          runs: result.runs,
        });
        const leg = script.legs.find((l) => l.kind === 'throw')!;
        expect(leg.start - ball.end).toBeLessThan(1);
      }
    }
    expect(tags).toBeGreaterThan(20);
  });

  it('throws on to first after a force at second, and the batter just beats it', () => {
    let on = 0;
    for (let seed = 0; seed < runs(200, 60); seed++) {
      const next = seeded(seed);
      const bases: Bases = [true, false, false];
      const state = midGame(1, 'bottom', [0], [0], { outs: 0, bases });
      const picked = makeOut('ground', state, next, '6-4');
      if (picked.kind !== 'force-second') continue;
      const spots = fieldingSpots(bases, 0);
      const roll = { side: next(), a: next(), b: next() };
      const ball = planBatted(picked.kind, roll, spots[picked.fielder]);
      const call: OutCall = { ...picked, zone: ball.zone, depth: 14 };
      const result = applyOut(state, call, next);
      const input: PlayInput = {
        ball,
        moves: result.moves,
        retired: result.retired,
        bases,
        outs: 0,
        call,
        spots,
        leads: [null, leadSpot(1), null, null],
        runs: result.runs,
      };
      const script = planPlay(input);
      expect(checkScript(script, input)).toEqual([]);
      const leg = throwTo(script, 1);
      if (!leg) continue;
      on++;
      const batter = script.runners.find((r) => r.from === 0)!;
      expect(leg.end - batter.arriveAt).toBeGreaterThanOrEqual(SAFE_MARGIN - 1e-6);
      expect(leg.end - batter.arriveAt).toBeLessThan(0.65);
    }
    expect(on).toBeGreaterThan(5);
  });
});

describe('the call of a runner thrown out', () => {
  it('is only shown, never spoken, while the green answer is being read after a miss', () => {
    const r = thrownLineStep(newThrownLine(), { type: 'out', base: 3, waitsForTap: true });
    expect(r.say).toBeNull();
    expect(r.show).toBe('Thrown out at third!');
    expect(thrownLineDone(r.state)).toBe(true);
  });

  it('waits for the hit call to end, then is said, and the play waits for it', () => {
    let s = newThrownLine();
    let r = thrownLineStep(s, { type: 'out', base: 4, waitsForTap: false });
    expect(r.say).toBeNull();
    expect(thrownLineDone(r.state)).toBe(false);
    s = r.state;
    r = thrownLineStep(s, { type: 'callEnded' });
    expect(r.say).toBe(THROWN_OUT_SPEECH[4]);
    expect(thrownLineDone(r.state)).toBe(false);
    r = thrownLineStep(r.state, { type: 'lineEnded' });
    expect(thrownLineDone(r.state)).toBe(true);
  });

  it('is said at once when the hit call has already ended, and finishes at once when muted', () => {
    let r = thrownLineStep(newThrownLine(), { type: 'callEnded' });
    expect(thrownLineDone(r.state)).toBe(true);
    r = thrownLineStep(r.state, { type: 'out', base: 2, waitsForTap: false });
    expect(r.say).toBe('Thrown out at second!');
    // A muted line ends on the next tick, which is just the same event.
    r = thrownLineStep(r.state, { type: 'lineEnded' });
    expect(thrownLineDone(r.state)).toBe(true);
  });

  it('has nothing to say for a base that is not thrown to, or if no runner is out', () => {
    const r = thrownLineStep(newThrownLine(), { type: 'out', base: 1, waitsForTap: false });
    expect(r.say).toBeNull();
    expect(thrownLineDone(r.state)).toBe(true);
  });

  it('counts a catch clamped to 26 as 26 whatever the float says', () => {
    const on3 = bottomOf({ bases: [false, false, true] });
    const fly = (depth: number) =>
      applyOut(on3, { kind: 'fly', fielder: 'CF', zone: 'CF', depth }, () => 0.9);
    // Both are tries (he stays home on the 0.9 roll); neither is a hold that would be a sure stay.
    expect(fly(26).state.bases).toEqual(fly(26 - 1e-9).state.bases);
    expect(fly(26 - 1e-9).state.bases).toEqual([false, false, true]);
    const goes = (depth: number) =>
      applyOut(on3, { kind: 'fly', fielder: 'CF', zone: 'CF', depth }, () => 0.3 as number).runs;
    expect(goes(26 - 1e-9)).toBe(goes(26));
    expect(goes(25.9)).toBe(0);
    expect(goes(28 - 1e-9)).toBe(1);
  });
});

describe('infielders the ball goes past', () => {
  const planKind = (kind: HitKind, seed: number, mask: number) => {
    let n = seed * 7919 + 13;
    const next = () => (n = (n * 1664525 + 1013904223) % 4294967296) / 4294967296;
    const ball = planBatted(kind, { side: next(), a: next(), b: next() });
    const bases: Bases = [Boolean(mask & 1), Boolean(mask & 2), Boolean(mask & 4)];
    const adv = advanceOnHit(bases, kind, ball.zone);
    const input: PlayInput = {
      ball,
      moves: adv.moves,
      retired: [],
      bases,
      outs: 0,
      call: kind,
      spots: POSITION_SPOTS,
      leads: [null, leadSpot(1), leadSpot(2), leadSpot(3)],
      runs: adv.runs,
    };
    return { ball, input, script: planPlay(input) };
  };
  /** Closest the ball comes to a spot on the ground before it is fielded, and when. */
  const closest = (ball: BattedBall, spot: Vec, until: number) => {
    const p = at(0, 0, 0);
    let best = { d: Infinity, t: 0, y: 0 };
    for (let t = 0.05; t <= Math.min(until, ball.end); t += 0.05) {
      ball.position(t, p);
      const d = Math.hypot(p.x - spot.x, p.z - spot.z);
      if (d < best.d) best = { d, t, y: p.y };
    }
    return best;
  };
  const misses = (script: ReturnType<typeof planPlay>, pose: 'dive-miss' | 'leap') =>
    (['1B', '2B', 'SS', '3B'] as Position[]).filter((p) =>
      script.fielders[p].some((a) => a.do === 'pose' && a.pose === pose),
    );

  it('has an idle infielder within 3.5 of a ground ball chase it and dive and miss', () => {
    let seen = 0;
    for (const kind of ['single-grounder', 'single-chopper'] as const) {
      for (let seed = 0; seed < runs(60, 20); seed++) {
        for (let mask = 0; mask < 8; mask++) {
          const { ball, input, script } = planKind(kind, seed, mask);
          expect(checkScript(script, input), `${kind} ${seed} ${mask}`).toEqual([]);
          for (const p of misses(script, 'dive-miss')) {
            seen++;
            expect(p).not.toBe(script.fielder);
            expect(script.roles[p]).toBe('watch');
            const c = closest(ball, POSITION_SPOTS[p], ball.end);
            expect(c.d).toBeLessThanOrEqual(3.5);
            const pose = script.fielders[p].find((a) => a.do === 'pose' && a.pose === 'dive-miss')!;
            expect(Math.abs(pose.at - c.t)).toBeLessThan(0.45);
          }
        }
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('has an idle infielder within 2.5 sideways of a line drive leap and miss, and nobody farther', () => {
    let seen = 0;
    for (let seed = 0; seed < runs(80, 30); seed++) {
      for (let mask = 0; mask < 8; mask++) {
        const { ball, input, script } = planKind('single-liner', seed, mask);
        expect(checkScript(script, input), `liner ${seed} ${mask}`).toEqual([]);
        for (const p of misses(script, 'leap')) {
          seen++;
          const c = closest(ball, POSITION_SPOTS[p], ball.end);
          expect(c.d).toBeLessThanOrEqual(2.5);
          expect(c.d).toBeGreaterThanOrEqual(1.2);
        }
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('does nothing for a fly, a double or a home run', () => {
    for (const kind of ['double-gap', 'triple-gap', 'homer-liner', 'single-bloop'] as const) {
      const { script } = planKind(kind, 3, 0);
      expect(misses(script, 'dive-miss')).toEqual([]);
      expect(misses(script, 'leap').filter((p) => p !== script.fielder)).toEqual([]);
    }
  });
});

describe('the batter on a ball in the air', () => {
  it('runs for first until the catch and does not leave the field before it', () => {
    for (const kind of ['pop', 'foul-pop', 'fly', 'liner', 'diving'] as const) {
      for (let seed = 0; seed < runs(20, 5); seed++) {
        let n = seed * 7919 + 13;
        const next = () => (n = (n * 1664525 + 1013904223) % 4294967296) / 4294967296;
        const state = bottomOf();
        const picked = makeOut(kind, state, next);
        const ball = planBatted(
          picked.kind,
          { side: next(), a: next(), b: next() },
          POSITION_SPOTS[picked.fielder],
        );
        const call: OutCall = {
          ...picked,
          zone: ball.zone,
          depth: Math.hypot(ball.rest.x, ball.rest.z),
        };
        const result = applyOut(state, call);
        const input: PlayInput = {
          ball,
          moves: result.moves,
          retired: result.retired,
          bases: state.bases,
          outs: 0,
          call,
          spots: POSITION_SPOTS,
          leads: [null, BASE_SPOTS[1], BASE_SPOTS[2], BASE_SPOTS[3]],
          runs: 0,
        };
        const script = planPlay(input);
        const batter = script.runners.find((r) => r.from === 0)!;
        const catchAt = script.events.find((e) => e.type === 'catch')!.at;
        expect(batter.retireAt, kind).toBeGreaterThanOrEqual(catchAt);
        // He is still on his way (or standing) at the catch, never already walking off.
        expect(batter.arriveAt).toBeLessThanOrEqual(catchAt + 0.3);
      }
    }
  });
});

describe('realistic movement', () => {
  const DEG = Math.PI / 180;
  const finite = (v: unknown): boolean =>
    typeof v === 'number'
      ? Number.isFinite(v)
      : v !== null && typeof v === 'object' && Object.values(v).every(finite);

  const buildScript = (kind: string, mask: number, outs: number, seed: number, out = false) => {
    let n = seed * 7919 + 13;
    const next = () => (n = (n * 1664525 + 1013904223) % 4294967296) / 4294967296;
    const bases: Bases = [Boolean(mask & 1), Boolean(mask & 2), Boolean(mask & 4)];
    const state = midGame(1, 'bottom', [0], [0], { outs, bases });
    const leads = [null, BASE_SPOTS[1], BASE_SPOTS[2], BASE_SPOTS[3]];
    if (!out) {
      const hit = kind as HitKind;
      const ball = planBatted(hit, { side: next(), a: next(), b: next() });
      const result = applyHit(state, hitOfKind(hit), { kind: hit, zone: ball.zone });
      const input: PlayInput = {
        ball,
        moves: result.moves,
        retired: result.retired,
        bases,
        outs,
        call: hit,
        spots: POSITION_SPOTS,
        leads,
        runs: result.runs,
      };
      return { script: planPlay(input), input };
    }
    const picked = makeOut(kind as OutKind, state, next);
    const ball = planBatted(
      picked.kind,
      { side: next(), a: next(), b: next() },
      POSITION_SPOTS[picked.fielder],
    );
    const call: OutCall = {
      ...picked,
      zone: ball.zone,
      depth: Math.hypot(ball.rest.x, ball.rest.z),
    };
    const result = applyOut(state, call, next);
    const input: PlayInput = {
      ball,
      moves: result.moves,
      retired: result.retired,
      bases,
      outs,
      call,
      spots: POSITION_SPOTS,
      leads,
      runs: result.runs,
    };
    return { script: planPlay(input), input };
  };

  it('turns the head toward the ball, never past 70 degrees sideways or 40 up or down', () => {
    const me = at(0, 0, 0);
    for (const target of [
      at(0, 1, 10),
      at(10, 1, 0),
      at(0, 1, -10),
      at(-3, 40, 1),
      at(2, -5, 0.5),
    ]) {
      for (const body of [0, 1, 2.5, -2, Math.PI]) {
        const goal = headGoal(me, body, target);
        expect(Math.abs(goal.yaw)).toBeLessThanOrEqual(HEAD_YAW_MAX + 1e-9);
        expect(Math.abs(goal.pitch)).toBeLessThanOrEqual(HEAD_PITCH_MAX + 1e-9);
      }
    }
    // Straight ahead and level needs no turn; a ball to his left turns the head left (+).
    expect(headGoal(me, 0, at(0, 1.48, 10)).yaw).toBeCloseTo(0, 9);
    expect(headGoal(me, 0, at(5, 1.48, 5)).yaw).toBeCloseTo(45 * DEG, 6);
    expect(headGoal(me, 0, at(0, 20, 10)).pitch).toBeGreaterThan(0);
    expect(headGoal(me, 0, at(0, 0, 10)).pitch).toBeLessThan(0);
  });

  it('eases the head after the ball, never faster than its quickest turn', () => {
    const head: Head = { yaw: 0, pitch: 0 };
    const goal: Head = { yaw: HEAD_YAW_MAX, pitch: -HEAD_PITCH_MAX };
    let last = 0;
    for (let i = 0; i < 120; i++) {
      stepHead(head, goal, 1 / 12);
      expect(head.yaw - last).toBeLessThanOrEqual(HEAD_RATE / 12 + 1e-9);
      expect(Math.abs(head.yaw)).toBeLessThanOrEqual(HEAD_YAW_MAX + 1e-9);
      last = head.yaw;
    }
    expect(head.yaw).toBeCloseTo(goal.yaw, 3);
    expect(HEAD_RATE / 12).toBeLessThan(30 * DEG);
  });

  it('has a person watch what he is told to, and let go of the head when a pose has it', () => {
    const fielder = createFielder('SS', 0);
    fielder.mover.look = at(10, 1.5, -5);
    for (let i = 0; i < 90; i++) fielder.mover.update(1 / 60, i / 60);
    const turned = fielder.mover.head.yaw;
    expect(Math.abs(turned)).toBeGreaterThan(0.3);
    expect(Math.abs(turned)).toBeLessThanOrEqual(HEAD_YAW_MAX + 1e-9);
    // A pose that holds the head (a catch looking up) keeps its own.
    fielder.act('settle');
    expect(posesHead('settle')).toBe(true);
    expect(posesHead('throw')).toBe(false);
    for (let i = 0; i < 60; i++) fielder.mover.update(1 / 60, 2 + i / 60);
    expect(fielder.mover.person.head.rotation.y).toBeCloseTo(0, 6);
    // With nothing to watch the head comes back to the front.
    fielder.actions.stop();
    fielder.mover.look = null;
    for (let i = 0; i < 90; i++) fielder.mover.update(1 / 60, 4 + i / 60);
    expect(Math.abs(fielder.mover.head.yaw)).toBeLessThan(0.01);
  });

  it('never shows a head jump or a head past its limits, whatever the pose asks for', () => {
    const fielder = createFielder('3B', 1);
    const rotation = fielder.mover.person.head.rotation;
    let lastYaw = rotation.y;
    let lastPitch = -rotation.x;
    const poses = ['settle', 'ready', 'leap', 'scoop', 'watch', 'throw', 'over-shoulder'] as const;
    for (let i = 0; i < 12 * 14; i++) {
      if (i % 9 === 0) fielder.act(poses[(i / 9) % poses.length], { toward: at(10, 1, -10) });
      fielder.mover.look = i % 20 < 10 ? at(-12, 30, 5) : at(9, 0, -9);
      fielder.mover.update(1 / 12, i / 12);
      expect(Math.abs(rotation.y - lastYaw)).toBeLessThanOrEqual((HEAD_JUMP * 1) / 12 + 1e-9);
      expect(Math.abs(-rotation.x - lastPitch)).toBeLessThanOrEqual((HEAD_JUMP * 1) / 12 + 1e-9);
      expect(Math.abs(rotation.y)).toBeLessThanOrEqual(HEAD_YAW_MAX + 1e-9);
      expect(Math.abs(rotation.x)).toBeLessThanOrEqual(HEAD_PITCH_MAX + 1e-9);
      lastYaw = rotation.y;
      lastPitch = -rotation.x;
    }
    expect((HEAD_JUMP * 1) / 12).toBeLessThan(30 * DEG);
  });

  it('picks the first step by where the ball is: behind, to the side or ahead', () => {
    expect(firstStepFor(Math.PI)).toBe('drop');
    expect(firstStepFor(-150 * DEG)).toBe('drop');
    expect(firstStepFor(80 * DEG)).toBe('cross');
    expect(firstStepFor(-60 * DEG)).toBe('cross');
    expect(firstStepFor(10 * DEG)).toBe('charge');
  });

  it('leans into the first 0.35 s, banks no more than 8 degrees and gathers over the last 1.5', () => {
    expect(leanIn(0)).toBeCloseTo(LEAN_IN, 9);
    expect(leanIn(FIRST_STEP)).toBe(0);
    expect(leanIn(5)).toBe(0);
    for (let t = 0; t < 1; t += 0.05) {
      expect(leanIn(t)).toBeGreaterThanOrEqual(0);
      expect(leanIn(t)).toBeLessThanOrEqual(LEAN_IN);
    }
    for (const rate of [-40, -3, 0, 2, 9, 40]) {
      expect(Math.abs(bankFor(rate))).toBeLessThanOrEqual(BANK_MAX + 1e-12);
    }
    expect(bankFor(5)).toBeGreaterThan(0);
    expect(gatherK(5)).toBe(0);
    expect(gatherK(1.5)).toBe(0);
    expect(gatherK(1.2)).toBe(1);
    expect(gatherK(0)).toBe(1);
    expect(gatherK(1.35)).toBeGreaterThan(0);
    expect(gatherK(1.35)).toBeLessThan(1);
  });

  it('keeps a running person inside his ranges: roll under 8 degrees, lean and legs finite', () => {
    const person = createPerson({ shirt: 1, pants: 2 });
    const mover = createMover(person);
    mover.setYaw(0);
    mover.runTo([at(-5, 0, -12), at(6, 0, -3)], 6.6, undefined, { gather: true });
    for (let i = 0; i < 400; i++) {
      mover.update(1 / 60, i / 60);
      expect(Math.abs(person.body.rotation.z)).toBeLessThanOrEqual(BANK_MAX + 1e-6);
      expect(Math.abs(person.torso.rotation.x)).toBeLessThan(1.2);
      expect(Number.isFinite(person.body.position.y)).toBe(true);
    }
  });

  it('runs a curved route that ends on the spot and gets there when the straight run would', () => {
    const goal = at(-9, 0, -14);
    const times = (via?: Vec[], warm = false) => {
      const mover = createMover(createPerson({ shirt: 1, pants: 2 }));
      mover.place(2, 3);
      if (warm) {
        // Already running when the new leg begins: no speeding up again.
        mover.runTo([at(2, 0, -100)], 6.6);
        for (let i = 0; i < 90; i++) mover.update(1 / 120, i / 120);
        mover.place(2, 3);
      }
      let arrivedAt = -1;
      const dt = 1 / 240;
      mover.runTo([goal], 6.6, () => (arrivedAt = t), { via });
      let t = 0;
      while (arrivedAt < 0 && t < 10) {
        t += dt;
        mover.update(dt, t);
      }
      expect(mover.person.root.position.x).toBeCloseTo(goal.x, 6);
      expect(mover.person.root.position.z).toBeCloseTo(goal.z, 6);
      return arrivedAt;
    };
    const via = arcVia(at(2, 0, 3), goal, 2, 1);
    expect(via.length).toBe(1);
    // It really bends: two units off the straight line.
    expect(Math.abs(via[0].x - (2 + (goal.x - 2) * 0.6))).toBeGreaterThan(0.5);
    for (const warm of [false, true]) {
      expect(times(via, warm)).toBeCloseTo(times(undefined, warm), 1);
      expect(Math.abs(times(via, warm) - times(undefined, warm))).toBeLessThan(0.02);
    }
    expect(times([at(5, 0, 0), at(-5, 0, -5)])).toBeCloseTo(times(), 1);
  });

  it('curves an outfielder around a ground ball and an infielder to his glove side', () => {
    const from = at(0, 0, -20);
    const to = at(6, 0, -5);
    expect(routeVia('outfield', from, to, false)).toEqual([]);
    const round = routeVia('outfield', from, to, true);
    expect(round.length).toBe(1);
    expect(
      Math.hypot(
        round[0].x - (from.x + (to.x - from.x) * 0.6),
        round[0].z - (from.z + (to.z - from.z) * 0.6),
      ),
    ).toBeCloseTo(2, 6);
    const circle = routeVia('infield', at(0, 0, -10), at(8, 0, -4), true);
    expect(circle.length).toBe(1);
    // Short runs go straight.
    expect(routeVia('infield', at(0, 0, 0), at(1, 0, 1), true)).toEqual([]);
  });

  it('builds every fielder pose without a NaN, at any moment, side, throw and height', () => {
    const person = createPerson({ shirt: 1, pants: 2, glove: 'left' });
    const names = Object.keys(FIELDER_POSES) as (keyof typeof FIELDER_POSES)[];
    expect(names.length).toBeGreaterThanOrEqual(27);
    for (const name of names) {
      for (const side of [-1, 1] as const) {
        for (const sidearm of [false, true]) {
          for (const aim of [0, 1, 3]) {
            for (let t = 0; t <= 2; t += 0.04) {
              const pose = neutralPose();
              buildPose(name, pose, t, t * 3, side, t % 0.2 < 0.1 ? 0.22 : 0.38, sidearm, aim);
              expect(finite(pose), `${name} ${t}`).toBe(true);
              person.apply(pose);
            }
          }
        }
      }
    }
  });

  it('keeps a throw, a tag and a stretch in range through their whole length', () => {
    for (const name of ['throw', 'pivot', 'tag', 'stretch', 'flip', 'lob'] as const) {
      for (let t = 0; t <= 2; t += 0.02) {
        const pose = neutralPose();
        buildPose(name, pose, t, 0, 1, 0.38, true, 2);
        expect(Math.abs(pose.lean), `${name} lean`).toBeLessThan(1.3);
        expect(Math.abs(pose.twist), `${name} twist`).toBeLessThan(1);
        expect(Math.abs(pose.lift), `${name} lift`).toBeLessThan(0.5);
        for (const limb of [pose.armL, pose.armR, pose.legL, pose.legR]) {
          expect(Math.abs(limb.raise)).toBeLessThan(3.2);
          expect(limb.bend).toBeGreaterThanOrEqual(-1e-9);
          expect(limb.bend).toBeLessThan(2.1);
        }
      }
    }
  });

  it('holds the tag on the foot, then shows it', () => {
    const early = neutralPose();
    const held = neutralPose();
    const shown = neutralPose();
    buildPose('tag', early, 0.3, 0, 1, 0.22);
    buildPose('tag', held, 0.5, 0, 1, 0.22);
    buildPose('tag', shown, 1.2, 0, 1, 0.22);
    expect(held.armL.raise).toBeCloseTo(early.armL.raise, 6);
    expect(shown.armL.raise).toBeGreaterThan(early.armL.raise + 1);
  });

  it('stretches higher for a high throw at first base', () => {
    const low = neutralPose();
    const high = neutralPose();
    buildPose('stretch', low, 1, 0, 1, 0.22, false, 0);
    buildPose('stretch', high, 1, 0, 1, 0.22, false, 3);
    expect(high.armL.raise).toBeGreaterThan(low.armL.raise);
    expect(high.lean).toBeLessThan(low.lean);
  });

  it('hops an outfielder 0.4 forward on a crow hop, and nobody else', () => {
    const from = at(3, 0, -30);
    const dir = { x: 0, z: 1 };
    expect(crowHop(from, dir, 0, 0.38).z).toBeCloseTo(-30, 9);
    expect(crowHop(from, dir, 0.38, 0.38).z).toBeCloseTo(-30 + CROW_HOP, 9);
    expect(crowHop(from, dir, 9, 0.38).x).toBeCloseTo(3, 9);
    const fielder = createFielder('CF', 3);
    fielder.mover.place(0, -30);
    fielder.act('throw', { toward: at(0, 0, 0) });
    for (let i = 0; i < 60; i++) fielder.mover.update(1 / 60, i / 60);
    expect(fielder.mover.person.root.position.z).toBeCloseTo(-30 + CROW_HOP, 6);
    const infielder = createFielder('SS', 4);
    const start = infielder.mover.person.root.position.z;
    infielder.act('throw', { toward: at(8, 0, -8) });
    for (let i = 0; i < 60; i++) infielder.mover.update(1 / 60, i / 60);
    expect(infielder.mover.person.root.position.z).toBeCloseTo(start, 9);
  });

  it('moves the ball from the glove to the throwing hand just before the throw', () => {
    const end = 2;
    expect(transferBlend(0, end)).toBe(0);
    expect(transferBlend(end - 0.5, end)).toBe(0);
    expect(transferBlend(end, end)).toBe(1);
    expect(transferBlend(end + 1, end)).toBe(1);
    let last = 0;
    for (let t = end - 0.5; t <= end; t += 0.005) {
      const k = transferBlend(t, end);
      expect(k).toBeGreaterThanOrEqual(last - 1e-12);
      last = k;
    }
    expect(TRANSFER).toBeGreaterThan(0.1);
  });

  it('turns a scoop, a catch and a receive into the pose that fits the ball', () => {
    const ctx = {
      position: 'SS' as const,
      speed: 0,
      behind: false,
      ballHeight: 0,
      longThrow: false,
    };
    expect(refinePose('scoop', ctx)).toBe('scoop');
    expect(refinePose('scoop', { ...ctx, speed: 5 })).toBe('charge');
    expect(refinePose('scoop', { ...ctx, ballHeight: 0.5 })).toBe('short-hop');
    expect(refinePose('settle', { ...ctx, ballHeight: 8 })).toBe('settle');
    expect(refinePose('settle', { ...ctx, ballHeight: 2 })).toBe('basket');
    expect(refinePose('settle', { ...ctx, ballHeight: 1, speed: 6 })).toBe('slide-catch');
    expect(refinePose('settle', { ...ctx, ballHeight: 8, behind: true, speed: 5 })).toBe(
      'over-shoulder',
    );
    expect(refinePose('receive', { ...ctx, position: 'C', longThrow: true })).toBe('block');
    expect(refinePose('receive', { ...ctx, position: 'C' })).toBe('receive');
    expect(refinePose('tag', ctx)).toBe('tag');
  });

  it('hides the bat of anyone running, and gives it back for the next swing', () => {
    const batter = createBatter();
    const bat = () => {
      const pivot = batter.person.torso.children.find(
        (c) => c.children.length === 1 && c.children[0].type === 'Group',
      )!;
      return pivot.children[0];
    };
    expect(bat().visible).toBe(true);
    for (const go of ['runnerStance', 'lead', 'slide', 'retreat'] as const) {
      batter[go]();
      expect(bat().visible, go).toBe(false);
    }
    batter.tagUp(at(0, 0, -5));
    expect(bat().visible).toBe(false);
    batter.ready();
    expect(bat().visible).toBe(true);
  });

  it('sets the catcher up on the plate for a force at home, and blocks only a long throw', () => {
    const ctx = {
      position: 'C' as const,
      speed: 0,
      behind: false,
      ballHeight: 1,
      longThrow: false,
    };
    expect(refinePose('receive', { ...ctx, forceHome: true })).toBe('plate-force');
    expect(refinePose('receive', { ...ctx, forceHome: true, longThrow: true })).toBe('plate-force');
    expect(refinePose('receive', { ...ctx, longThrow: true })).toBe('block');
    expect(refinePose('receive', { ...ctx, position: 'SS', forceHome: true })).toBe('receive');
    const pose = neutralPose();
    buildPose('plate-force', pose, 0.5, 0, 1, 0.3);
    expect(pose.legL.raise).toBeGreaterThan(0.5);
  });

  it('rounds the turn at a bag wide and comes back, reaching the bag when the script says', () => {
    const { script } = buildScript('single-grounder', 0, 0, 3);
    const batter = script.runners.find((r) => r.from === 0)!;
    expect(batter.finish).toBe('turn-and-back');
    const turn = wideTurn(batter, at(0, 0, 0))!;
    expect(turn).not.toBeNull();
    expect(turn.in).toEqual(batter.route.slice(0, batter.route.length - 2));
    expect(turn.via.length).toBe(1);
    const bag = batter.route[batter.route.length - 1];
    expect(turn.round.at(-1)).toEqual(bag);
    // Round, not a hairpin: part of the loop is well off the line out to the far point and back.
    const far = batter.route[batter.route.length - 2];
    const along = Math.hypot(far.x - bag.x, far.z - bag.z);
    const lateral = (p: Vec) =>
      Math.abs(((far.x - bag.x) * (p.z - bag.z) - (far.z - bag.z) * (p.x - bag.x)) / along);
    expect(Math.max(...turn.round.map(lateral))).toBeGreaterThan(1.2);
    const arrive = (via?: Vec[]) => {
      const mover = createMover(createPerson({ shirt: 1, pants: 2 }));
      mover.place(0, 0);
      let t = 0;
      let when = -1;
      mover.runTo(turn.in, batter.speed, () => (when = t), { via });
      while (when < 0 && t < 20) {
        t += 1 / 240;
        mover.update(1 / 240, t);
      }
      return when;
    };
    expect(Math.abs(arrive(turn.via) - arrive(undefined))).toBeLessThan(0.02);
    expect(wideTurn({ ...batter, route: [bag] }, at(0, 0, 0))).toBeNull();
  });

  it('bends no fielder within 0.8 of another, and to the glove side or away from the throw', () => {
    let bent = 0;
    for (const kind of ['ground', 'double-play', 'liner', 'fly', 'diving', 'pop'] as const) {
      for (let seed = 0; seed < runs(40, 6); seed++) {
        for (let mask = 0; mask < 8; mask++) {
          for (const outs of [0, 1, 2]) {
            const { script } = buildScript(kind, mask, outs, seed, true);
            const F = script.fielder;
            const run = script.fielders[F].find((a) => a.do === 'run');
            if (!run || run.do !== 'run') continue;
            const from = POSITION_SPOTS[F];
            const outfield = F === 'LF' || F === 'CF' || F === 'RF';
            const ground = /ground|double-play/.test(kind);
            const others = Object.fromEntries(
              POSITIONS.filter((q) => q !== F).map((q) => [
                q,
                fielderTrack(script.fielders[q], POSITION_SPOTS[q]),
              ]),
            );
            const make = (o: number) =>
              routeVia(outfield ? 'outfield' : 'infield', from, run.to, ground, o);
            const via = safeVia(from, run.to, run.at, run.speed, script.duration, others, make);
            if (make(2).length) bent++;
            const straight = bentTrack(from, run.to, [], run.at, run.speed);
            const track = bentTrack(from, run.to, via, run.at, run.speed);
            for (const q of Object.keys(others)) {
              let a = Infinity;
              let b = Infinity;
              for (let t = run.at; t <= script.duration; t += 0.1) {
                const o = others[q](t);
                a = Math.min(a, Math.hypot(straight(t).x - o.x, straight(t).z - o.z));
                b = Math.min(b, Math.hypot(track(t).x - o.x, track(t).z - o.z));
              }
              expect(b, `${kind} ${seed} ${mask} ${outs} ${F} vs ${q}`).toBeGreaterThanOrEqual(
                Math.min(0.8, a) - 1e-9,
              );
            }
            const full = make(2);
            if (full.length) {
              const dx = run.to.x - from.x;
              const dz = run.to.z - from.z;
              const d = Math.hypot(dx, dz);
              // Positive is to his left (the glove side when he faces where he runs).
              const side = (dz * (full[0].x - from.x) - dx * (full[0].z - from.z)) / d;
              const home = (dz * (0 - run.to.x) - dx * (0 - run.to.z)) / d;
              if (!outfield) expect(side).toBeGreaterThan(0);
              else expect(Math.sign(side)).toBe(home > 0 ? -1 : 1);
            }
          }
        }
      }
    }
    expect(bent).toBeGreaterThan(0);
  });

  describe('a whole play on the real people', () => {
    const POS = ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'] as const;
    const build = () => {
      const state = midGame(1, 'bottom', [0], [0], { outs: 0, bases: [false, false, false] });
      let n = 11;
      const rnd = () => (n = (n * 1664525 + 1013904223) % 4294967296) / 4294967296;
      const picked = makeOut('ground', state, rnd);
      const ball = planBatted(
        picked.kind,
        { side: rnd(), a: rnd(), b: rnd() },
        POSITION_SPOTS[picked.fielder],
      );
      const call: OutCall = {
        ...picked,
        zone: ball.zone,
        depth: Math.hypot(ball.rest.x, ball.rest.z),
      };
      const result = applyOut(state, call, rnd);
      const input: PlayInput = {
        ball,
        moves: result.moves,
        retired: result.retired,
        bases: state.bases,
        outs: 0,
        call,
        spots: POSITION_SPOTS,
        leads: [null, BASE_SPOTS[1], BASE_SPOTS[2], BASE_SPOTS[3]],
        runs: 0,
      };
      return planPlay(input);
    };
    const actors = () => {
      const ids = ['1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'] as const;
      const map: Record<
        string,
        | ReturnType<typeof createFielder>
        | ReturnType<typeof createPitcher>
        | ReturnType<typeof createCatcher>
      > = {
        P: createPitcher(),
        C: createCatcher(),
      };
      ids.forEach((id, i) => (map[id] = createFielder(id, i)));
      return map;
    };

    it('shows the ball in the hand, passes it, and sends it back to the pitcher before the end', () => {
      const script = build();
      const map = actors();
      const balls: { kind: string; at: Vec; t: number }[] = [];
      let time = 0;
      let endedAt = -1;
      const host: PlayHost = {
        actor: (p) => map[p] as ReturnType<typeof createFielder>,
        runner: () => null,
        ball: (p, kind) => balls.push({ kind, at: { ...p }, t: time }),
        hideBall: () => {},
        scored: () => {},
        retired: () => {},
      };
      const runner = createPlayRunner(host);
      runner.start(
        script,
        () => {},
        () => (endedAt = time),
      );
      const heads = new Set<string>();
      for (let i = 0; i < 60 * 14 && endedAt < 0; i++) {
        time += 1 / 60;
        runner.update(1 / 60);
        for (const p of POS)
          (map[p] as ReturnType<typeof createFielder>).mover.update(1 / 60, time);
        for (const p of POS) {
          const head = (map[p] as ReturnType<typeof createFielder>).mover.head;
          expect(Math.abs(head.yaw)).toBeLessThanOrEqual(HEAD_YAW_MAX + 1e-9);
          if (Math.abs(head.yaw) > 0.1) heads.add(p);
        }
      }
      // The play and its return both ran: it ended after the script, with the ball back to the pitcher.
      expect(endedAt).toBeGreaterThan(script.duration + 0.4);
      expect(endedAt).toBeLessThan(script.duration + 2);
      expect(heads.size).toBeGreaterThan(2);
      const last = balls[balls.length - 1];
      expect(last.kind).toBe('held');
      const pitcher = (map.P as ReturnType<typeof createPitcher>).mover.person.root.position;
      expect(Math.hypot(last.at.x - pitcher.x, last.at.z - pitcher.z)).toBeLessThan(1.6);
      expect(balls.some((b) => b.kind === 'throw' && b.t > script.duration)).toBe(true);
      // Settling leaves nobody watching the ball.
      runner.settle();
      for (const p of POS)
        expect((map[p] as ReturnType<typeof createFielder>).mover.look).toBeNull();
    });

    it('a skip before the end puts everybody where the script ends, with no return throw', () => {
      const script = build();
      const map = actors();
      const host: PlayHost = {
        actor: (p) => map[p] as ReturnType<typeof createFielder>,
        runner: () => null,
        ball: () => {},
        hideBall: () => {},
        scored: () => {},
        retired: () => {},
      };
      const runner = createPlayRunner(host);
      runner.start(
        script,
        () => {},
        () => {},
      );
      for (let i = 0; i < 30; i++) runner.update(1 / 60);
      runner.settle();
      expect(runner.active).toBe(false);
      const f = script.fielder;
      const last = script.fielders[f].filter((a) => a.do === 'run').at(-1);
      if (last && last.do === 'run') {
        const pos = (map[f] as ReturnType<typeof createFielder>).mover.person.root.position;
        expect(pos.x).toBeCloseTo(last.to.x, 6);
        expect(pos.z).toBeCloseTo(last.to.z, 6);
      }
    });
  });
});
