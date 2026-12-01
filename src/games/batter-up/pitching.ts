/**
 * The bottom half of an inning: we pitch. The question is read while the pitcher stands set, then
 * the clock runs. A right answer opens the power bar and the height it is tapped at sets the odds
 * of a strike, an out or a hit for the rival; a wrong answer (or none) is a hit for the rival. A ball in play is a planned play on the field, seen
 * from a camera that swoops up to a high wide shot behind the plate.
 */
import { Vector3 } from 'three';
import { sfx, speak, stopSpeaking, unlockAudio } from '../../shared/audio';
import type { TapFlow } from '../../shared/tapflow';
import { promptSpeech, statementSpeech, type Fact } from '../../shared/topics';
import type { Ball, Batter, Catcher, Pitcher, Prop, Umpire } from './characters';
import type { Effects } from './effects';
import { sendRunners } from './advance';
import { planBatted, type BattedBall } from './batted';
import { planPlay, type PlayEvent, type PlayScript } from './choreo';
import { devBar, devChain, devRandom, devSweep, devSwing, forcedPlay } from './dev';
import {
  BASE_SPOTS,
  CONTACT,
  GLOVE,
  GLOVE_TIME,
  MISS_POINT,
  ZIP_TIME,
  arcPosition,
  type Vec,
} from './flight';
import type { Hud } from './hud';
import { barSweep } from './power';
import type { PowerBar } from './powerbar';
import {
  applyHit,
  applyOut,
  applyStrike,
  cpuHitFor,
  cpuHitSpeech,
  hitKindWord,
  hitOfKind,
  makeOut,
  outPopText,
  outSpeech,
  pickHitKind,
  pitchResult,
  pitchStrikeCall,
  rivalHitWaitsForTap,
  type GameState,
  type Hit,
  type HitKind,
  type Move,
  type OutCall,
  newThrownLine,
  thrownLineDone,
  thrownLineStep,
  type ThrownEvent,
  type OutKind,
  type Position,
} from './rules';
import { rivalHitTitle, type Team } from './teams';

/** Seconds a good pitch's result or an announcement stays up before a tap can skip it. */
export const SKIP_BANNER_AFTER = 0.6;
/** Least seconds the end-of-half and final banners stay up. */
export const HALF_END_FOR = 2.4;
/** Seconds the call on a good pitch stays up. */
const CALL_FOR = 1.0;
/** How often the rival swings and misses a strike, rather than letting it go by. */
const SWING_AND_MISS = 0.4;

/** Seconds after a right answer before the question gives way to the power bar. */
const BAR_DELAY = 0.25;
/** A wrong answer or a time-out: the pitcher winds up this long before he lets go. */
const MISS_WIND = 0.3;

/** What the rival's at-bat comes to on this pitch. */
type Call =
  | { kind: 'strike' }
  | { kind: 'out'; out: OutKind }
  | { kind: 'hit'; hit: Hit; forced?: HitKind; right?: boolean };

/** What the pitching needs from the game: the people and the ball, and the game's own state. */
export interface PitchingHost {
  hud: Hud;
  /** Waits for a tap on the green answer after the rival hits our pitch. */
  tapFlow: TapFlow;
  pitcher: Pitcher;
  /** The power bar a right answer opens (the game feeds it taps and frames). */
  bar: PowerBar;
  catcher: Catcher;
  umpire: Umpire;
  ball: Ball;
  effects: Effects;
  /** What the scorebug shows; it lags the real state while a play is still happening. */
  shown: { runs: number; strikes: number; outs: number };
  rival(): Team;
  /** The rival's batter at the plate. */
  batter(): Batter;
  state(): GameState;
  /** Takes a new state (and saves the progress it makes). */
  commit(next: GameState): void;
  /** Puts the next question up and returns it, with the seconds its clock runs. */
  ask(): { fact: Fact; options: string[]; seconds: number };
  /** Records an answer with the feed and the session. */
  answered(fact: Fact, correct: boolean): void;
  /**
   * Starts a play on the field (the camera swoops up to watch it). `extra` hears every event of
   * it; `onEnd` runs when it is done.
   */
  startPlay(
    script: PlayScript,
    batted: BattedBall,
    moves: Move[],
    retired: number[],
    extra: ((e: PlayEvent) => void) | undefined,
    onEnd: () => void,
  ): void;
  /** Settles a play that is over (or skipped): everybody to where they finish, camera back. */
  endPlay(): void;
  /** The pitcher lets go: runners edge off their bags. */
  pitchReleased(): void;
  /** The pitch was not put in play: runners are back at their leads. */
  resetLeads(): void;
  /** Where every fielder stands and where each runner stands now. */
  snapshot(): { spots: Record<Position, Vec>; leads: (Vec | null)[] };
  /** The batter at the plate walks off. */
  sendOff(): void;
  addProp(prop: Prop): void;
  putBall(p: Vec): void;
  toScreen(world: Vec): { x: number; y: number };
  refresh(): void;
  /** Game time, in seconds. */
  now(): number;
  after(seconds: number, fn: () => void): void;
  clearTimers(): void;
  /** The play is over; `batterGone` says the next batter must step up. */
  playOver(batterGone: boolean): void;
}

export interface Pitching {
  /** The next pitch: the question and the pitcher set. */
  begin(): void;
  update(delta: number): void;
  /** An answer button (or key): answers the question, or skips ahead during a good call. */
  press(index: number): void;
  /** The power bar was tapped at this height: the pitch goes. */
  barTapped(power: number): void;
  /** The player tapped the green answer after a hit: finishes the play and moves on. */
  proceed(): void;
  /** The hear button: reads the question again, or the fact during a call. */
  hear(): void;
  /** A tap on the field: skips ahead during a good call. */
  skip(): void;
  /** Forgets the pitch in hand, for a new game. */
  reset(): void;
}

interface Leg {
  to: Vec;
  seconds: number;
  /** How far the ball rises above the straight line; a ground ball hops instead. */
  lift?: number;
  ground?: boolean;
  onEnd?: () => void;
}

export function createPitching(host: PitchingHost): Pitching {
  const { hud, pitcher, catcher, umpire, ball, effects, shown, tapFlow, bar } = host;
  let devBarShown = false;
  type Phase = 'idle' | 'set' | 'live' | 'bar' | 'delivery' | 'play';
  let phase: Phase = 'idle';
  /** Ticks up for each pitch, so late callbacks can tell they are stale. */
  let turn = 0;
  let fact: Fact | undefined;
  let options: string[] = [];
  let chosen = -1;
  let total = 10;
  let elapsed = 0;
  let lastTick = 0;
  let speechToken = 0;
  /** Replays of the fact the player asked for during a call; the next pitch waits for them. */
  let replaying = 0;
  let resultAt = 0;
  let resultDone: (() => void) | null = null;
  let ending: (() => void) | null = null;
  /** A play on the field is running (so it must be settled when the result is over). */
  let played = false;

  const handPoint = new Vector3();
  const here: Vec = { ...GLOVE };
  const scratch: Vec = { x: 0, y: 0, z: 0 };
  let flight: { from: Vec; legs: Leg[]; t: number } | null = null;

  const put = (p: Vec) => {
    here.x = p.x;
    here.y = p.y;
    here.z = p.z;
    host.putBall(p);
  };

  const fly = (legs: Leg[], from: Vec = here) => {
    flight = { from: { ...from }, legs, t: 0 };
  };

  // ---------- The question ----------
  const readQuestion = () => {
    if (!fact) return;
    const token = ++speechToken;
    const thisTurn = turn;
    speak(promptSpeech(fact), () => {
      if (token !== speechToken || turn !== thisTurn || phase !== 'set') return;
      // The clock starts once the question has been read.
      phase = 'live';
      elapsed = 0;
      lastTick = Math.ceil(total);
    });
  };

  const begin = () => {
    host.clearTimers();
    tapFlow.disarm();
    stopSpeaking();
    bar.close();
    hud.hideBanner();
    const thisTurn = ++turn;
    ({ fact, options, seconds: total } = host.ask());
    chosen = -1;
    elapsed = 0;
    replaying = 0;
    resultDone = null;
    ending = null;
    flight = null;
    played = false;
    hud.setClock(1);
    hud.hideQuestion(false);
    ball.setVisible(false);
    ball.setGlow(false);
    umpire.reset();
    host.batter().ready();
    pitcher.reset();
    phase = 'set';
    readQuestion();
    if (devBar() === 'pitch' && !devBarShown) {
      devBarShown = true;
      host.after(1, () => {
        if (turn !== thisTurn || (phase !== 'set' && phase !== 'live')) return;
        stopSpeaking();
        speechToken++;
        openBar(0);
      });
    }
  };

  // ---------- Answering ----------
  const press = (index: number) => {
    if (phase !== 'set' && phase !== 'live') {
      skip();
      return;
    }
    if (!fact || options[index] === undefined) return;
    try {
      unlockAudio();
      stopSpeaking();
    } catch {
      // Audio trouble must never stop the pitch.
    }
    speechToken++;
    // An answer before the clock has started counts as no time used at all.
    const used = phase === 'live' ? elapsed : 0;
    const correct = options[index] === fact.answer;
    chosen = index;
    hud.lock();
    hud.buttons[index].classList.add('chosen');
    host.answered(fact, correct);
    if (!correct) {
      deliver(rivalHit());
      return;
    }
    // A right answer opens the power bar; how long it took only sets the bar's speed.
    hud.markHit(chosen);
    phase = 'bar';
    const thisTurn = turn;
    host.after(BAR_DELAY, () => {
      if (turn === thisTurn && phase === 'bar') openBar(used);
    });
  };

  /** The question gives way to the bar: the pitcher holds at the top of his wind-up. */
  const openBar = (used: number) => {
    phase = 'bar';
    hud.hideQuestion(true);
    pitcher.windUp();
    bar.open(devSweep() ?? barSweep(used, total), 'pitch');
    if (devSwing()) {
      const thisTurn = turn;
      host.after(0.5, () => {
        if (turn === thisTurn && phase === 'bar') bar.tapAt(performance.now());
      });
    }
  };

  /** The tap on the bar: the dice decide the pitch, then it is thrown and played out. */
  const barTapped = (power: number) => {
    if (phase !== 'bar') return;
    deliver(goodPitch(power));
  };

  /** A right answer tapped at a height: what the dice say, or the kind the dev address forces. */
  const goodPitch = (power: number): Call => {
    const forced = forcedPlay();
    if (forced.out) return { kind: 'out', out: forced.out };
    if (devChain()) return { kind: 'out', out: 'double-play' };
    if (forced.hit)
      return { kind: 'hit', hit: hitOfKind(forced.hit), forced: forced.hit, right: true };
    const result = pitchResult(power, host.state(), devRandom);
    return result.kind === 'hit' ? { ...result, right: true } : result;
  };

  const rivalHit = (): Call => {
    const forced = forcedPlay().hit;
    return { kind: 'hit', hit: forced ? hitOfKind(forced) : cpuHitFor(devRandom()), forced };
  };

  /** The clock ran out: the pitch is a gift. */
  const timeUp = () => {
    if (!fact) return;
    chosen = -1;
    hud.lock();
    hud.setClock(0);
    host.answered(fact, false);
    deliver(rivalHit());
  };

  /** The pitcher throws (winding up a moment first if he is not up), and the ball zips to the plate. */
  const deliver = (call: Call) => {
    phase = 'delivery';
    const thisTurn = turn;
    const release = () =>
      pitcher.release(() => {
        if (turn !== thisTurn || phase !== 'delivery') return;
        host.pitchReleased();
        pitcher.handPosition(handPoint);
        put(handPoint);
        ball.setVisible(true);
        ball.setGlow(false);
        sfx.whoosh();
        const batter = host.batter();
        const swings = call.kind !== 'strike' || devRandom() < SWING_AND_MISS;
        if (swings) batter.swing();
        if (call.kind === 'strike') {
          // Past the bat, or past a batter who lets it go.
          const legs: Leg[] = swings
            ? [
                { to: MISS_POINT, seconds: ZIP_TIME },
                { to: GLOVE, seconds: GLOVE_TIME },
              ]
            : [{ to: GLOVE, seconds: ZIP_TIME + GLOVE_TIME }];
          legs[legs.length - 1].onEnd = () => strike();
          fly(legs);
        } else {
          fly([{ to: CONTACT, seconds: ZIP_TIME, onEnd: () => contact(call) }]);
        }
      });
    if (pitcher.windTime > 0) {
      release();
    } else {
      pitcher.windUp();
      host.after(MISS_WIND, release);
    }
  };

  // ---------- Results ----------
  /**
   * A call is up: it is over when the play, the speech and the time to read it are all done.
   * `mark` says each is; a tap (or all three) ends it. After a hit the call never ends by itself:
   * with `waitForTap` only `proceed` (the player tapping the green answer) ends it.
   */
  const startResult = (batterGone: boolean, sendOff = batterGone, waitForTap = false) => {
    phase = 'play';
    resultAt = host.now();
    const thisTurn = turn;
    const flags = { play: false, speech: false, hold: false };
    const check = () => {
      if (
        !waitForTap &&
        turn === thisTurn &&
        phase === 'play' &&
        !replaying &&
        Object.values(flags).every(Boolean)
      ) {
        finish(batterGone, sendOff);
      }
    };
    resultDone = check;
    ending = () => finish(batterGone, sendOff);
    return (what: keyof typeof flags) => {
      flags[what] = true;
      check();
    };
  };

  /** The call is made: on to the next pitch, or the next batter. */
  const finish = (batterGone: boolean, sendOff: boolean) => {
    if (phase !== 'play') return;
    phase = 'idle';
    tapFlow.disarm();
    stopSpeaking();
    host.clearTimers();
    hud.hideBanner();
    flight = null;
    resultDone = null;
    ending = null;
    ball.setVisible(false);
    ball.setGlow(false);
    umpire.reset();
    shown.outs = host.state().outs;
    if (played) host.endPlay();
    played = false;
    if (sendOff) host.sendOff();
    host.playOver(batterGone);
  };

  /** Where a call shows on the picture, above the plate. */
  const callAt = () => host.toScreen({ x: 0, y: 2.6, z: 0.05 });

  /** A good pitch: the call pops up over the plate and is said; the right answer lights up. */
  const callGood = (
    text: string,
    spoken: string,
    mark: (what: 'play' | 'speech' | 'hold') => void,
  ) => {
    hud.markHit(chosen);
    const at = callAt();
    hud.pop(text, at.x, at.y, 'good');
    speak(spoken, () => mark('speech'));
    host.after(CALL_FOR, () => mark('hold'));
  };

  /** The ball is in the catcher's mitt and the umpire makes the call. */
  const strike = () => {
    if (!fact) return;
    put(GLOVE);
    sfx.glove();
    catcher.pop();
    effects.pop(GLOVE);
    host.resetLeads();
    const before = host.state();
    const outcome = applyStrike(before);
    host.commit(outcome.state);
    const call = pitchStrikeCall(before.strikes + 1);
    shown.strikes = call.out ? 3 : outcome.state.strikes;
    shown.outs = outcome.state.outs;
    host.refresh();
    umpire.callStrike(call.out);
    if (call.out) host.batter().slump();
    const mark = startResult(call.out);
    callGood(call.title, call.spoken, mark);
    mark('play');
  };

  /** The bat meets the ball. */
  const contact = (call: Call) => {
    if (call.kind === 'strike') return;
    sfx.bat();
    effects.crack(CONTACT);
    const batter = host.batter();
    const dropped = batter.dropBat();
    if (dropped) host.addProp(dropped);
    if (call.kind === 'hit') rivalHits(call);
    else outPlay(call);
  };

  const rolls = () => ({ side: devRandom(), a: devRandom(), b: devRandom() });

  /** A wrong answer: the rival hits it. The right answer and why are shown. */
  const rivalHits = (call: Extract<Call, { kind: 'hit' }>) => {
    if (!fact) return;
    const current = fact;
    const kind = call.forced ?? pickHitKind(call.hit, devRandom());
    const hit = hitOfKind(kind);
    const path = planBatted(kind, rolls());
    const before = host.state();
    const { spots, leads } = host.snapshot();
    // Runners who could take an extra base are judged against the throw; one may be out.
    const send = sendRunners(before.bases, kind, path, spots, leads, devRandom);
    const outcome = applyHit(before, hit, { kind, zone: path.zone, send });
    host.commit(outcome.state);
    host.refresh();
    const waits = rivalHitWaitsForTap(call.right === true);
    const mark = startResult(true, false, waits);
    if (waits) {
      hud.mark(chosen, options.indexOf(current.answer), false);
      hud.showBanner(
        rivalHitTitle(host.rival(), hitKindWord(kind)),
        current.statement,
        'miss',
        'aside',
      );
      sfx.miss();
      // The green answer pulses at once; the game waits for a tap on it, however long it takes.
      // The hit is called, then the fact is read out.
      tapFlow.reveal(hud.buttons, options, current, {
        avoid: hud.avoid,
        lead: cpuHitSpeech(hit),
        chosen: options[chosen],
      });
    } else {
      // A right answer with a poor pitch: the rival's hit is only called, and the play ends by itself.
      hud.showBanner(rivalHitTitle(host.rival(), hitKindWord(kind)), '', 'info', 'top');
      speak(cpuHitSpeech(hit), () => {
        mark('speech');
        thrownStep({ type: 'callEnded' });
      });
      host.after(CALL_FOR, () => mark('hold'));
    }
    // A runner thrown out: after a miss the green answer is being read, so it is only shown as
    // words at the base; else it is said once the call is over, and the play waits for it.
    let thrownLine = newThrownLine();
    let playEnded = false;
    const turnNow = turn;
    const thrownStep = (event: ThrownEvent) => {
      if (turn !== turnNow) return;
      const next = thrownLineStep(thrownLine, event);
      thrownLine = next.state;
      if (next.show && event.type === 'out') {
        const at = host.toScreen(BASE_SPOTS[event.base % 4]);
        hud.pop(next.show, at.x, at.y - 30, 'bad');
      }
      if (next.say) speak(next.say, () => thrownStep({ type: 'lineEnded' }));
      if (playEnded && thrownLineDone(thrownLine)) mark('play');
    };
    const script = planPlay({
      ball: path,
      moves: outcome.moves,
      retired: outcome.retired,
      thrownOut: send.thrownOut,
      bases: before.bases,
      outs: before.outs,
      call: kind,
      spots,
      leads,
      runs: outcome.runs,
    });
    played = true;
    host.startPlay(
      script,
      path,
      outcome.moves,
      outcome.retired,
      (e) => {
        // A runner thrown out: the call follows the hit's.
        if (e.type === 'out' && e.base !== undefined && e.base >= 2) {
          thrownStep({ type: 'out', base: e.base, waitsForTap: waits });
        }
      },
      () => {
        playEnded = true;
        if (thrownLineDone(thrownLine)) mark('play');
      },
    );
  };

  /** A right pitch: the rival's batter is out, one way or another. */
  const outPlay = (call: Extract<Call, { kind: 'out' }>) => {
    const picked = makeOut(call.out, host.state(), devRandom, devChain() ?? undefined);
    const { spots, leads } = host.snapshot();
    const path = planBatted(picked.kind, rolls(), spots[picked.fielder]);
    // Where the ball really comes down is the zone and the depth that count for the runners.
    const out: OutCall = {
      ...picked,
      zone: path.zone,
      depth: Math.hypot(path.rest.x, path.rest.z),
    };
    const before = host.state();
    const result = applyOut(before, out, devRandom);
    host.commit(result.state);
    hud.markHit(chosen);
    const thrown = result.retired.some((w) => w > 0) && out.kind === 'fly';
    const spoken = outSpeech(out, result.sacFly, thrown);
    const text = outPopText(out, result.sacFly, thrown);
    // The batter who is out leaves by himself (the play sends him off); a forced one runs on.
    const mark = startResult(true, false);
    const script = planPlay({
      ball: path,
      moves: result.moves,
      retired: result.retired,
      bases: before.bases,
      outs: before.outs,
      call: out,
      spots,
      leads,
      runs: result.runs,
    });
    let called = false;
    const outsInPlay = result.retired.length;
    let seen = 0;
    played = true;
    host.startPlay(
      script,
      path,
      result.moves,
      result.retired,
      (e) => {
        if (e.type !== 'out') return;
        seen++;
        // The call comes with the last out of the play: "Double play!" after both.
        if (seen >= outsInPlay && !called) {
          called = true;
          callGood(text, spoken, mark);
        }
      },
      () => mark('play'),
    );
  };

  // ---------- Frame ----------
  const update = (delta: number) => {
    if (phase === 'live') {
      elapsed += delta;
      const u = elapsed / total;
      hud.setClock(1 - u);
      const seconds = Math.ceil(total - elapsed);
      if (seconds < lastTick && seconds > 0 && seconds <= 3) sfx.tick();
      lastTick = seconds;
      if (elapsed >= total) timeUp();
    }
    if (flight) {
      const leg = flight.legs[0];
      if (!leg) {
        flight = null;
      } else {
        flight.t += delta;
        const s = flight.t / leg.seconds;
        arcPosition(flight.from, leg.to, s, leg.lift ?? 0, scratch);
        put(scratch);
        ball.spin(delta, 30);
        effects.trail(here);
        if (s >= 1) {
          flight.legs.shift();
          flight.from = { ...leg.to };
          flight.t = 0;
          if (!flight.legs.length) flight = null;
          leg.onEnd?.();
        }
      }
    }
  };

  // ---------- Input ----------
  const skip = () => {
    if (tapFlow.armed) return;
    if (phase === 'play' && host.now() - resultAt >= SKIP_BANNER_AFTER) ending?.();
  };

  /** The player tapped the green answer: the play ends where it would have, then the next pitch. */
  const proceed = () => {
    if (phase === 'play') ending?.();
  };

  const hear = () => {
    if (!fact) return;
    const current = fact;
    const thisTurn = turn;
    if (phase === 'play' && hud.callInPanel()) {
      // The call has taken the question's place: the button says the fact again.
      replaying++;
      speechToken++;
      speak(statementSpeech(current), () => {
        replaying--;
        if (turn === thisTurn) resultDone?.();
      });
    } else if (phase === 'set') {
      readQuestion();
    } else if (phase === 'live') {
      speak(promptSpeech(current));
    }
  };

  const reset = () => {
    bar.close();
    tapFlow.disarm();
    turn++;
    speechToken++;
    phase = 'idle';
    flight = null;
    played = false;
    resultDone = null;
    ending = null;
    replaying = 0;
  };

  return { begin, update, press, barTapped, proceed, hear, skip, reset };
}
