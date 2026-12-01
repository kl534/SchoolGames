import './style.css';
import { MathUtils, Vector3, type Object3D } from 'three';
import { pressAnswers } from '../../shared/answers';
import { sfx, speak, stopSpeaking, unlockAudio } from '../../shared/audio';
import { createFactFeed, type FactFeed } from '../../shared/feed';
import { createPointerInput } from '../../shared/input';
import { showPreview } from '../../shared/preview';
import { showResults } from '../../shared/results';
import { starsFor } from '../../shared/round';
import { createScene } from '../../shared/scene';
import { startGameSession, type GameSession } from '../../shared/session';
import { createTapFlow } from '../../shared/tapflow';
import { createTimers } from '../../shared/timers';
import { answerOptions, promptSpeech, statementSpeech, type Fact } from '../../shared/topics';
import { createBackButton, createMuteButton, createPauseOverlay, menuUrl } from '../../shared/ui';
import { hideFactMap, showFactMap } from '../../shared/maps';
import {
  createBall,
  createBatter,
  createCatcher,
  createFielder,
  createPitcher,
  createUmpire,
  FIELDER_SPOTS,
  type Batter,
  type Actor,
  type Fielder,
  type FielderId,
  type Prop,
} from './characters';
import { sendRunners } from './advance';
import { planBatted, type BattedBall } from './batted';
import { planPlay, type PlayEvent, type PlayScript } from './choreo';
import { fieldingSpots, leadSpot, POSITIONS } from './defense';
import { createPlayRunner } from './play';
import {
  devBar,
  devPlayAt,
  devPower,
  devChain,
  devRandom,
  devStart,
  devSweep,
  devSwing,
  forcedPlay,
} from './dev';
import { createEffects, fireworkColour } from './effects';
import { buildField } from './field';
import {
  BALL_RADIUS,
  BASE_SPOTS,
  CONTACT,
  dashPosition,
  GLOVE,
  GLOVE_TIME,
  MISS_POINT,
  ZIP_TIME,
  type Vec,
} from './flight';
import { createHud } from './hud';
import {
  centreShift,
  fireworksAim,
  fireworksFit,
  fitMoundView,
  fitView,
  followGoal,
  frameAction,
  SWOOP_SECONDS,
  swoopPosition,
  wideView,
  hitBand,
  ballScale,
  homeView,
  hudRects,
  keepBoardClear,
  moundView,
  popPosition,
  type HomeView,
  type PlayBand,
  type Rect,
  type ViewFit,
} from './layout';
import { barSweep } from './power';
import { createPowerBar } from './powerbar';
import { createPitching, HALF_END_FOR, SKIP_BANNER_AFTER } from './pitching';
import {
  applyHit,
  applyOut,
  applyStrike,
  easeToward,
  EXTRA_INNINGS,
  finalSpeech,
  halfEndSpeech,
  halfEndTitle,
  halfOver,
  hitKindSpeech,
  hitLabel,
  hitOfKind,
  hitSubtitle,
  inningBanner,
  inningSpeech,
  INNINGS,
  isBatting,
  makeOut,
  leadSpeech,
  lineScore,
  newGame,
  nextHalf,
  PLAY_BALL,
  outPopText,
  outSpeech,
  pickHitKind,
  runsText,
  swingResult,
  type OutCall,
  newThrownLine,
  thrownLineDone,
  thrownLineStep,
  type ThrownEvent,
  type OutKind,
  type SwingResult,
  strikeCall,
  totals,
  YOU_WIN,
  type GameState,
  type Move,
  type Position,
} from './rules';
import {
  coloursOf,
  loseSpeech,
  matchupSpeech,
  OUR_COLOURS,
  ourAbbr,
  outcomeText,
  pickRival,
  scoreLine,
  teamName,
  walkOffSpeech,
  type Team,
} from './teams';

const GAME_ID = 'batter-up';

/** Seconds the name of a hit stays up while the ball is in the air. */
const BANNER_FOR = 1.4;
/** Seconds after a right answer before the question gives way to the power bar. */
const BAR_DELAY = 0.25;
/** A wrong answer or a time-out: the pitcher winds up this long before he lets go. */
const MISS_WIND = 0.3;
/** Seconds into a hit before a tap can skip the rest of it. */
const HIT_FAST_FORWARD_AFTER = 1.4;
/** Seconds an announcement (a new inning, the end of one) stays up at least. */
const ANNOUNCE_FOR = 1.8;

type Phase =
  | 'preview'
  | 'announce'
  | 'set'
  | 'live'
  | 'bar'
  | 'swing'
  | 'result'
  | 'hit'
  | 'pitching'
  | 'done';

type CamMode = 'home' | 'follow' | 'frame' | 'swoop' | 'mound';

function run(session: GameSession): void {
  const container = document.getElementById('game');
  if (!container) throw new Error('Missing #game container');

  // ---------- Scene ----------
  const ctx = createScene(container, { fov: 60, near: 0.3, far: 600 });
  const { scene, camera } = ctx;
  const field = buildField(scene);
  const effects = createEffects();
  scene.add(effects.object);
  const ball = createBall();
  ball.setVisible(false);
  scene.add(ball.object);
  const pitcher = createPitcher();
  const catcher = createCatcher();
  const umpire = createUmpire();
  scene.add(pitcher.root, catcher.root, umpire.root);
  const fielders: Fielder[] = (Object.keys(FIELDER_SPOTS) as FielderId[]).map((id, i) =>
    createFielder(id, i),
  );
  fielders.forEach((f) => scene.add(f.mover.person.root));
  /** All nine, by position. */
  const actors = {
    P: pitcher,
    C: catcher,
    ...Object.fromEntries(fielders.map((f) => [f.id, f])),
  } as unknown as Record<Position, Actor>;

  // ---------- HUD ----------
  const hud = createHud();
  const tapFlow = createTapFlow();
  createBackButton();
  const mute = createMuteButton();
  const pause = createPauseOverlay({
    onPause: () => {
      ctx.stop();
      stopSpeaking();
      bar.pause();
    },
    onResume: () => {
      ctx.start();
      bar.resume();
    },
  });
  /** The power bar after a right answer, in both halves; a tap goes to the half being played. */
  const bar = createPowerBar({
    onTap: (power) => (phase === 'pitching' ? pitching.barTapped(power) : barTapped(power)),
    fixed: devPower(),
  });
  const onVisibility = () => {
    if (document.hidden) bar.pause();
    else if (!pause.isPaused) bar.resume();
  };
  document.addEventListener('visibilitychange', onVisibility);

  // ---------- State ----------
  let phase: Phase = 'preview';
  let feed: FactFeed = createFactFeed(() => session.chooseFacts());
  let state: GameState = newGame();
  /** The high score when this run began; the run saves its score as it goes. */
  let bestAtStart = session.highScore();
  /** Who we play this game, and how we are called on the scorebug. */
  let rival: Team = pickRival(Math.random());
  let usAbbr = 'YOU';
  /** What the scorebug shows; it lags the real state while a play is still happening. */
  const shown = { runs: 0, strikes: 0, outs: 0 };
  let fact: Fact | undefined;
  let options: string[] = [];
  let chosen = -1;
  /** Ticks up for each pitch, so late callbacks can tell they are stale. */
  let turn = 0;

  // The question and its clock.
  let speechToken = 0;
  /** Seconds the clock runs for this question, and how many of them have gone since it was read. */
  let clockTotal = 10;
  let elapsed = 0;
  const ballPos: Vec = { ...GLOVE };
  let lastTick = 0;
  /** Dev only: the power bar has been opened by `?bar=bat` already. */
  let devBarShown = false;
  /** The ball's current dash (zipping to the bat, then the mitt), if any. */
  let dash: {
    from: Vec;
    segments: { to: Vec; dur: number; onEnd?: () => void }[];
    t: number;
  } | null = null;

  // The people.
  let batter: Batter = createBatter();
  let onBase: (Batter | null)[] = [null, null, null];
  let leaving: Batter[] = [];
  let props: Prop[] = [];

  // A hit in progress.
  /** How much the ball is scaled up now, so its trail can match. */
  let ballScaleNow = 1;
  /** The path of the ball in play, and the script of the play being run. */
  let plan: BattedBall | null = null;
  let script: PlayScript | null = null;
  /** The people in the play: the batter, and the runners from first, second and third. */
  let playFigures: (Batter | null)[] = [null, null, null, null];
  let fireworksFrom = Infinity;
  /** The batter at the plate was just struck out. */
  let struckOut = false;
  /** Skips the announcement on screen, once it has been up a moment. */
  let skipAnnounce: (() => void) | null = null;
  let announceToken = 0;

  // The camera.
  let camMode: CamMode = 'home';
  let home: HomeView = homeView(0.5);
  let mound: HomeView = moundView(0.5);
  /** The high wide view a rival's ball in play swoops up to, and how far through the swoop we are. */
  let wide: HomeView = wideView(0.5);
  let swoopT = 0;
  /** The part of the screen between the question and the answers, for plays seen while we pitch. */
  let liveBand: PlayBand = { top: 0, bottom: 0 };
  /** The pitching view's field of view and shift, for this screen. */
  let moundFit: ViewFit = { fov: 60, shift: 0 };
  const cam = new Vector3(home.cam.x, home.cam.y, home.cam.z);
  const look = new Vector3(home.look.x, home.look.y, home.look.z);
  const goalPos: Vec = { ...home.cam };
  const goalLook: Vec = { ...home.look };
  const handPoint = new Vector3();
  const aimPos: Vec = { x: 0, y: 0, z: 0 };
  const aimLook: Vec = { x: 0, y: 0, z: 0 };
  const lerp = MathUtils.lerp;
  /** The part of the screen a play seen while we pitch is framed in: not under the fact card. */
  const playBandNow = (): PlayBand => {
    const card = hud.bannerRect();
    return { ...liveBand, right: card ? card.left - 8 : undefined };
  };
  const point = new Vector3();

  // Delayed actions run on game time so pausing freezes them too. `after` is for the flow of the
  // game and is wiped at each pitch; `later` is for scenery and only cleared on a new game.
  let gameTime = 0;
  const timers = createTimers();
  const scenery = createTimers();
  const after = timers.after;
  const later = scenery.after;

  /** Everyone and everything added to the scene during play, so a new game can clear it away. */
  const spawned = new Set<Object3D>();
  const spawn = (object: Object3D) => {
    spawned.add(object);
    scene.add(object);
  };
  /** Takes something out of the scene for good, freeing what it was made of. */
  const retire = (object: Object3D) => {
    spawned.delete(object);
    scene.remove(object);
    object.traverse((child) => {
      const part = child as Partial<{ geometry: { dispose(): void }; material: unknown }>;
      part.geometry?.dispose();
      const materials = Array.isArray(part.material) ? part.material : [part.material];
      materials.forEach((m) => (m as { dispose?: () => void } | undefined)?.dispose?.());
    });
  };

  // ---------- Layout ----------
  let viewW = 0;
  let viewH = 0;

  /** The batting view's field of view and shift, for this screen. */
  let fit: ViewFit = { fov: 60, shift: 0 };
  /** What the camera uses now: it eases between the batting view and the views of a hit. */
  let viewFov = 60;
  let viewShift = 0;
  /** The part of the screen a hit plays out in (the question is hidden), and its two framings. */
  let hitFrame = {
    band: hitBand(0, 0),
    blocked: [] as Rect[],
    shift: 0,
    fireworks: { fov: 60, shift: 0 } as ViewFit,
  };

  const applyView = () => {
    camera.fov = viewFov;
    camera.setViewOffset(viewW, viewH, 0, viewShift, viewW, viewH);
    camera.updateProjectionMatrix();
    effects.setScale(
      (viewH * ctx.renderer.getPixelRatio()) / (2 * Math.tan((viewFov * Math.PI) / 360)),
    );
  };

  /** Works out where a hit's view goes, from where the scorebug really is. */
  const measureHit = () => {
    const bug = hud.bugRect();
    const band = hitBand(viewW, viewH, bug.bottom);
    hitFrame = {
      band,
      blocked: hudRects(viewW, viewH, bug),
      shift: centreShift(viewH, band),
      fireworks: fireworksFit(viewW, viewH, fit.fov, band),
    };
  };

  const layout = (force = false) => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!force && w === viewW && h === viewH) return;
    viewW = w;
    viewH = h;
    const measured = hud.measureBand();
    // A little air between the HUD and the field.
    fit = fitView(w, h, { top: measured.top + 8, bottom: measured.bottom - 8 });
    home = homeView(w / Math.max(h, 1));
    mound = moundView(w / Math.max(h, 1));
    wide = wideView(w / Math.max(h, 1));
    liveBand = { top: measured.top + 8, bottom: measured.bottom - 8 };
    moundFit = fitMoundView(w, h, { top: measured.top + 8, bottom: measured.bottom - 8 });
    camera.aspect = w / Math.max(h, 1);
    const pitchingNow = !isBatting(state);
    viewFov = pitchingNow ? moundFit.fov : fit.fov;
    viewShift = pitchingNow ? moundFit.shift : fit.shift;
    measureHit();
    applyView();
  };

  /**
   * Where a pop-up for a spot in the world goes, through the live camera, kept inside the part of
   * the screen the play is shown in (clear of the scorebug and the answers).
   */
  const toScreen = (world: Vec) => {
    const p = point.set(world.x, world.y, world.z).project(camera);
    const band = isBatting(state) ? hitFrame.band : playBandNow();
    return popPosition(
      { x: ((p.x + 1) / 2) * viewW, y: ((1 - p.y) / 2) * viewH },
      p.z > 1,
      viewW,
      band,
    );
  };

  // ---------- Saving ----------
  /** Stars are only worth saving once there are enough answers to judge by. */
  const MIN_ANSWERS_FOR_STARS = 10;
  /**
   * Saves how the run stands: the score as the high score, and the stars once there are enough
   * answers. Each answer is saved by the session as it is given, so the player can quit at any
   * moment and keep everything so far. Both are "best so far" records, so saving them again at
   * the end, or on the next run, never takes anything away.
   */
  const saveProgress = () => {
    session.recordScore(totals(state).us);
    if (feed.answered >= MIN_ANSWERS_FOR_STARS) {
      session.recordStars(starsFor(feed.correct, feed.answered));
    }
  };

  // ---------- HUD helpers ----------
  const refresh = () => {
    const line = lineScore(state, shown.runs);
    hud.renderBug({
      usAbbr,
      themAbbr: rival.abbr,
      usRuns: line.usTotal,
      themRuns: line.themTotal,
      inning: state.inning,
      half: state.half,
      best: Math.max(session.highScore(), 0),
      outs: shown.outs,
      strikes: shown.strikes,
      bases: state.bases,
    });
    field.setBoard({
      usAbbr,
      themAbbr: rival.abbr,
      line,
      inning: state.inning,
      half: state.half,
      outs: shown.outs,
    });
  };

  // ---------- The ball ----------
  const putBall = (p: Vec, followed = false) => {
    ballPos.x = p.x;
    ballPos.y = p.y;
    ballPos.z = p.z;
    const far = camera.position.distanceTo(point.set(p.x, p.y, p.z));
    if (!followed) {
      // Far from the camera the ball is drawn bigger, so it can still be seen.
      ball.place(ballPos, MathUtils.clamp(far / 20, 1, 3));
      return;
    }
    // A ball in flight after a hit is never smaller than a few pixels on screen, however far
    // it goes. A bigger ball must not sink into the ground.
    const scale = ballScale(far, viewFov, viewH);
    ball.place({ x: p.x, y: Math.max(p.y, BALL_RADIUS * scale), z: p.z }, scale);
    ballScaleNow = scale;
  };

  /** Sends the ball along straight segments, running each one's `onEnd` as it gets there. */
  const startDash = (
    segments: { to: Vec; dur: number; onEnd?: () => void }[],
    from: Vec = ballPos,
  ) => {
    dash = { from: { ...from }, segments: [...segments], t: 0 };
  };

  const updateDash = (delta: number) => {
    if (!dash) return;
    const current = dash;
    const segment = current.segments[0];
    if (!segment) {
      dash = null;
      return;
    }
    current.t += delta;
    const s = current.t / segment.dur;
    putBall(dashPosition(current.from, segment.to, s, { x: 0, y: 0, z: 0 }));
    ball.spin(delta, 30);
    effects.trail(ballPos);
    if (s >= 1) {
      current.segments.shift();
      current.from = { ...segment.to };
      current.t = 0;
      if (!current.segments.length && dash === current) dash = null;
      segment.onEnd?.();
    }
  };

  // ---------- Batting ----------
  /** Takes the next fact and puts its question and answers up, for either side of the game. */
  const ask = () => {
    fact = feed.take();
    options = answerOptions(session.topic, fact, 4);
    chosen = -1;
    hud.setOptions(options);
    hud.setQuestion(fact.prompt);
    showFactMap(fact);
    // A long prompt may need to drop below the scorebug; then the view fits the new band.
    if (hud.settleQuestion()) layout(true);
    return { fact, options, seconds: session.timerSecondsFor(fact) };
  };

  /** Starts a new pitch: the question and the answers up, the pitcher set while it is read. */
  const nextPitch = () => {
    if (state.over || phase === 'done') return;
    timers.clear();
    tapFlow.disarm();
    stopSpeaking();
    bar.close();
    hud.hideBanner();
    const thisTurn = ++turn;
    ({ seconds: clockTotal } = ask());
    elapsed = 0;
    dash = null;
    hud.setClock(1);
    hud.hideQuestion(false);
    ball.setVisible(false);
    ball.setGlow(false);
    umpire.reset();
    batter.ready();
    pitcher.reset();
    phase = 'set';
    refresh();
    readQuestion(thisTurn);
    if (devBar() === 'bat' && !devBarShown) {
      devBarShown = true;
      after(1, () => {
        if (turn !== thisTurn || (phase !== 'set' && phase !== 'live')) return;
        stopSpeaking();
        speechToken++;
        openBar(0);
      });
    }
  };

  /** Reads the question out. The clock starts once it is finished. */
  const readQuestion = (thisTurn: number) => {
    if (!fact) return;
    const token = ++speechToken;
    speak(promptSpeech(fact), () => {
      if (token !== speechToken || turn !== thisTurn || phase !== 'set') return;
      phase = 'live';
      elapsed = 0;
      lastTick = Math.ceil(clockTotal);
    });
  };

  /** The clock runs while the question is waiting for an answer. */
  const updateClock = (delta: number) => {
    if (phase !== 'live') return;
    elapsed += delta;
    hud.setClock(1 - elapsed / clockTotal);
    const seconds = Math.ceil(clockTotal - elapsed);
    if (seconds < lastTick && seconds > 0 && seconds <= 3) sfx.tick();
    lastTick = seconds;
    if (elapsed >= clockTotal) timeUp();
  };

  // ---------- Answering ----------
  /** The player picks an answer, while the question is being read or the clock runs. */
  const select = (index: number) => {
    if ((phase !== 'set' && phase !== 'live') || !fact) return;
    if (options[index] === undefined) return;
    try {
      unlockAudio();
      stopSpeaking();
    } catch {
      // Audio trouble must never stop the swing.
    }
    speechToken++;
    // A tap before the question has been read out counts as no time used at all.
    const used = phase === 'live' ? elapsed : 0;
    const correct = options[index] === fact.answer;
    chosen = index;
    hud.lock();
    hud.buttons[index].classList.add('chosen');
    if (correct) {
      feed.recordHit(fact);
      hideFactMap();
      session.recordAnswer(fact, true);
      hud.markHit(chosen);
      // A right answer opens the power bar; how long the answer took only sets its speed.
      phase = 'bar';
      const thisTurn = turn;
      after(BAR_DELAY, () => {
        if (turn === thisTurn && phase === 'bar') openBar(used);
      });
    } else {
      phase = 'swing';
      feed.recordMiss(fact);
      hideFactMap();
      session.recordAnswer(fact, false);
      throwPitch(() => {
        batter.swing();
        startDash([
          { to: MISS_POINT, dur: ZIP_TIME },
          { to: GLOVE, dur: GLOVE_TIME, onEnd: () => strike(false) },
        ]);
      });
    }
  };

  /** The question gives way to the bar: the pitcher holds at the top of his wind-up. */
  const openBar = (used: number) => {
    phase = 'bar';
    hud.hideQuestion(true);
    pitcher.windUp();
    bar.open(devSweep() ?? barSweep(used, clockTotal), 'bat');
    if (devSwing()) {
      const thisTurn = turn;
      after(0.5, () => {
        if (turn === thisTurn && phase === 'bar') bar.tapAt(performance.now());
      });
    }
  };

  /** The tap on the bar: the pitcher throws, the bat meets the ball on time. */
  const barTapped = (power: number) => {
    if (phase !== 'bar') return;
    phase = 'swing';
    throwPitch(() => {
      batter.swing();
      startDash([{ to: CONTACT, dur: ZIP_TIME, onEnd: () => contact(power) }]);
    });
  };

  /**
   * The pitcher throws (after winding up a moment if he is not already up); `thrown` runs as the
   * ball leaves his hand, which is put there.
   */
  const throwPitch = (thrown: () => void) => {
    const thisTurn = turn;
    const release = () =>
      pitcher.release(() => {
        if (turn !== thisTurn) return;
        pitchReleased();
        pitcher.handPosition(handPoint);
        putBall(handPoint);
        ball.setVisible(true);
        ball.setGlow(false);
        sfx.whoosh();
        thrown();
      });
    if (pitcher.windTime > 0) {
      release();
    } else {
      pitcher.windUp();
      after(MISS_WIND, release);
    }
  };

  /** The clock runs out with nobody having answered: a called strike. */
  const timeUp = () => {
    if (!fact) return;
    phase = 'swing';
    chosen = -1;
    hud.lock();
    hud.setClock(0);
    feed.recordMiss(fact);
    hideFactMap();
    session.recordAnswer(fact, false);
    throwPitch(() =>
      startDash([{ to: GLOVE, dur: ZIP_TIME + GLOVE_TIME, onEnd: () => strike(true) }]),
    );
  };

  // ---------- Strikes ----------
  /** The ball is in the catcher's mitt and the umpire makes the call. */
  const strike = (called: boolean) => {
    if (!fact) return;
    const current = fact;
    ball.setVisible(true);
    putBall(GLOVE);
    sfx.glove();
    catcher.pop();
    effects.pop(GLOVE);
    const call = strikeCall(state.strikes + 1, called);
    resetLeads();
    const outcome = applyStrike(state);
    state = outcome.state;
    saveProgress();
    struckOut = call.out;
    shown.strikes = call.out ? 3 : state.strikes;
    shown.outs = state.outs;
    umpire.callStrike(call.out);
    if (call.out) batter.slump();
    refresh();
    phase = 'result';
    hud.mark(chosen, options.indexOf(current.answer), false);
    hud.showBanner(call.title, current.statement, 'miss', 'aside');
    sfx.miss();
    // The green answer pulses at once. The game waits for a tap on it, however long that takes.
    tapFlow.reveal(hud.buttons, options, current, {
      avoid: hud.avoid,
      lead: call.spoken,
      chosen: options[chosen],
    });
  };

  /** After a result: the same batter again, or the next one if that was an out. */
  const advance = () => {
    tapFlow.disarm();
    stopSpeaking();
    timers.clear();
    hud.hideBanner();
    ball.setVisible(false);
    umpire.reset();
    if (struckOut) {
      struckOut = false;
      // Struck out: the batter trudges off.
      sendOff();
      afterPlay(true, 0);
      return;
    }
    nextPitch();
  };

  /** The batter at the plate trudges off to the dugout. */
  const sendOff = () => {
    leaving.push(batter);
    const gone = batter;
    gone.mover.runTo([{ x: -6, y: 0, z: 4.5 }], 3.2);
    later(1.8, () => retire(gone.person.root));
  };

  /** A new batter for the side at bat: ours in their own colours, the rival's in theirs. */
  const newBatter = () => {
    batter = createBatter();
    const colours = isBatting(state) ? OUR_COLOURS : coloursOf(rival);
    batter.person.recolour(colours.shirt, colours.cap);
    spawn(batter.person.root);
  };

  /** The next batter walks to the plate. */
  const stepUp = () => {
    newBatter();
    shown.strikes = state.strikes;
    shown.outs = state.outs;
    refresh();
  };

  /**
   * A play is over. The game may be won, the half-inning may be done, or else the next pitch
   * comes up (with the next batter first, if this one is done) after `delay` seconds.
   */
  const afterPlay = (batterGone: boolean, delay: number) => {
    if (state.over) {
      finishGame();
      return;
    }
    const reason = halfOver(state);
    if (reason) {
      endHalf(reason);
      return;
    }
    if (batterGone) stepUp();
    if (isBatting(state)) {
      if (delay > 0) after(delay, nextPitch);
      else nextPitch();
    } else {
      after(delay, beginPitching);
    }
  };

  // ---------- Hits ----------
  const playRunner = createPlayRunner({
    actor: (p) => actors[p],
    runner: (from) => playFigures[from],
    ball: (p, kind, delta) => {
      ball.setVisible(true);
      if (kind === 'held') {
        putBall(p);
        ball.setGlow(false);
        return;
      }
      putBall(p, true);
      ball.spin(delta, kind === 'throw' ? 30 : 18);
      ball.setGlow(kind === 'batted');
      // The trail grows with the ball, so it can be followed all the way.
      if (kind === 'throw' || (kind === 'batted' && plan && playRunner.time < plan.airTime)) {
        effects.trail(ballPos, Math.max(0.5, BALL_RADIUS * 2 * ballScaleNow));
      }
    },
    hideBall: () => {
      ball.setVisible(false);
      ball.setGlow(false);
    },
    scored: (from) => {
      const fig = playFigures[from];
      if (!fig) return;
      playFigures[from] = null;
      retire(fig.person.root);
    },
    retired: (from) => walkOff(from),
    maskOff: () => {
      const mask = catcher.tossMask();
      if (mask) props.push(mask);
    },
  });

  /** The three dice of a ball's path (from the seed in dev, else random). */
  const rolls = () => ({ side: devRandom(), a: devRandom(), b: devRandom() });

  /** What the swing does: the dev address may force a kind of hit or out. */
  const swingFor = (power: number): SwingResult => {
    const forced = forcedPlay();
    if (forced.hit) return { kind: 'hit', hit: hitOfKind(forced.hit) };
    if (forced.out) return { kind: 'out', out: forced.out };
    // `?chain=6-4-3` asks for that ground play, as a ground ball that may be a double play.
    if (devChain()) return { kind: 'out', out: 'double-play' };
    return swingResult(power, state, devRandom);
  };

  /** Counts plays, so a late end of a line belongs to its own play. */
  let thrownPlay = 0;
  let callEnded: () => void = () => {};

  /** The bat meets the ball at the power the bar was tapped at. */
  const contact = (power: number) => {
    sfx.bat();
    measureHit();
    effects.crack(CONTACT);
    const result = swingFor(power);
    const dropped = batter.dropBat();
    if (dropped) {
      props.push(dropped);
      spawn(dropped.object);
    }
    if (result.kind === 'out') {
      batOut(result.out);
      return;
    }
    // The power picks the hit; a random kind of that hit is the play.
    const kind = forcedPlay().hit ?? pickHitKind(result.hit, devRandom(), result.kinds);
    const hit = hitOfKind(kind);
    const ballPlan = planBatted(kind, rolls());
    const before = state;
    const { spots, leads } = snapshotField();
    // The runners who could take an extra base are judged against the throw; one may be out.
    const send = sendRunners(before.bases, kind, ballPlan, spots, leads, devRandom);
    const outcome = applyHit(state, hit, { kind, zone: ballPlan.zone, send });
    state = outcome.state;
    saveProgress();
    refresh();

    // The play: where everybody is, and what the rules decided.
    plan = ballPlan;
    script = planPlay({
      ball: ballPlan,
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
    fireworksFrom = hit === 'homer' ? plan.airTime * 0.78 : Infinity;
    phase = 'hit';
    camMode = 'follow';
    dash = null;
    ball.setVisible(true);
    // A runner thrown out is called after the hit's own call, never over it, and the play
    // waits for it to be said (a tap still skips it).
    let thrownLine = newThrownLine();
    let waitingToEnd = false;
    const playId = ++thrownPlay;
    const thrownStep = (event: ThrownEvent) => {
      if (playId !== thrownPlay) return;
      const next = thrownLineStep(thrownLine, event);
      thrownLine = next.state;
      if (next.say) speak(next.say, () => thrownStep({ type: 'lineEnded' }));
      if (waitingToEnd && thrownLineDone(thrownLine)) {
        waitingToEnd = false;
        endPlay();
      }
    };
    callEnded = () => thrownStep({ type: 'callEnded' });
    startPlay(
      script,
      outcome.moves,
      outcome.retired,
      (e) => {
        if (e.type === 'out' && e.base !== undefined && e.base >= 2) {
          thrownStep({ type: 'out', base: e.base, waitsForTap: false });
        }
      },
      () => {
        if (thrownLineDone(thrownLine)) endPlay();
        else waitingToEnd = true;
      },
    );
    const detail = [hitSubtitle(kind, plan.zone, script.fielder), runsText(outcome.runs)]
      .filter(Boolean)
      .join(' · ');
    hud.showBanner(hitLabel(hit), detail, 'hit', 'top');
    // The callout has been seen and heard; it comes down so it never hides the ball.
    after(BANNER_FOR, () => hud.hideBanner());
    speak(hitKindSpeech(kind), () => callEnded());
    after(0.35, hit === 'homer' ? sfx.bigCheer : sfx.cheer);
  };

  /** A right answer, a weak swing: the ball is caught. Plain baseball, the announcer says so. */
  const batOut = (kind: OutKind) => {
    const picked = makeOut(kind, state, devRandom, devChain() ?? undefined);
    const { spots, leads } = snapshotField();
    const path = planBatted(picked.kind, rolls(), spots[picked.fielder]);
    // Where the ball really comes down is the zone and the depth that count for the runners.
    const out: OutCall = {
      ...picked,
      zone: path.zone,
      depth: Math.hypot(path.rest.x, path.rest.z),
    };
    const before = state;
    const result = applyOut(before, out, devRandom);
    state = result.state;
    saveProgress();
    refresh();
    plan = path;
    script = planPlay({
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
    fireworksFrom = Infinity;
    phase = 'hit';
    camMode = 'follow';
    dash = null;
    ball.setVisible(true);
    let seen = 0;
    let called = false;
    startPlay(
      script,
      result.moves,
      result.retired,
      (e) => {
        if (e.type !== 'out') return;
        seen++;
        // The call comes with the last out of the play: "Double play!" after both.
        if (seen >= result.retired.length && !called) {
          called = true;
          const thrown = result.retired.some((w) => w > 0) && out.kind === 'fly';
          hud.showBanner(outPopText(out, result.sacFly, thrown), '', 'info', 'top');
          after(BANNER_FOR, () => hud.hideBanner());
          speak(outSpeech(out, result.sacFly, thrown));
        }
      },
      endPlay,
    );
  };

  /** Where every fielder stands and where each runner stands now. */
  const snapshotField = () => {
    const spots = {} as Record<Position, Vec>;
    for (const p of POSITIONS) {
      const at = actors[p].mover.person.root.position;
      spots[p] = { x: at.x, y: 0, z: at.z };
    }
    const leads: (Vec | null)[] = [
      null,
      ...onBase.map((fig) => (fig ? { ...fig.person.root.position } : null)),
    ];
    return { spots, leads };
  };

  /**
   * Starts a play on the field: the people in it are those on the bases and the batter. Whoever
   * moves ends up on the base the rules say; whoever is out leaves the bases; the rest stay.
   */
  const startPlay = (
    next: PlayScript,
    moves: Move[],
    retiredFrom: number[],
    extra: ((e: PlayEvent) => void) | undefined,
    onEnd: () => void,
  ) => {
    playFigures = [batter, ...onBase];
    const nextBases: (Batter | null)[] = [null, null, null];
    playFigures.forEach((fig, from) => {
      if (!fig || from === 0 || retiredFrom.includes(from)) return;
      if (!moves.some((m) => m.from === from)) nextBases[from - 1] = fig;
    });
    for (const move of moves) {
      const fig = playFigures[move.from];
      if (fig && move.to < 4) nextBases[move.to - 1] = fig;
    }
    onBase = nextBases;
    script = next;
    playRunner.start(
      next,
      (e) => {
        onPlayEvent(e);
        extra?.(e);
      },
      onEnd,
    );
  };

  /** A runner who is out (or the batter) walks off the field. */
  const walkOff = (from: number) => {
    const fig = playFigures[from];
    if (!fig) return;
    playFigures[from] = null;
    leaving.push(fig);
    fig.mover.halt();
    fig.mover.runTo([{ x: -6, y: 0, z: 4.5 }], 3.2);
    later(1.8, () => retire(fig.person.root));
  };

  /** Things that happen in a play as it runs: a catch, a run scoring, a slide. */
  const onPlayEvent = (e: PlayEvent) => {
    const us = isBatting(state);
    switch (e.type) {
      case 'catch':
        sfx.glove();
        // The ball is in a glove: from here the camera frames the play, not the flight.
        if (camMode === 'follow' && plan && !plan.overWall) camMode = 'frame';
        break;
      case 'run': {
        shown.runs++;
        refresh();
        hud.flashRuns(us ? 'us' : 'them');
        if (us) sfx.chime();
        const at = toScreen(BASE_SPOTS[0]);
        hud.pop('+1', at.x, at.y - 30, us ? 'good' : 'bad');
        break;
      }
      case 'safe':
        effects.dust({ ...BASE_SPOTS[e.base % 4], y: 0.1 }, 8);
        if (e.base === 4) umpire.callSafe();
        break;
      case 'out':
        shown.outs++;
        refresh();
        break;
      case 'wall':
      case 'land':
      case 'dust':
        effects.dust({ x: e.p.x, y: 0.1, z: e.p.z }, 7);
        break;
    }
  };

  /** The play is over: back to the batting view and the next batter. */
  const endPlay = () => {
    if (phase !== 'hit') return;
    thrownPlay++;
    playRunner.settle();
    playFigures = [null, null, null, null];
    shown.runs = state.runs;
    refresh();
    plan = null;
    script = null;
    camMode = 'home';
    ball.setVisible(false);
    ball.setGlow(false);
    stopSpeaking();
    hud.hideBanner();
    effects.onBurst = null;
    positionField(true);
    timers.clear();
    afterPlay(true, 0.7);
  };

  /** How fast the fielders and runners jog to their places while the next question is read. */
  const JOG_SPEED = 5;

  /**
   * Everybody takes up the spot the bases and outs call for: the fielders where they play (double-play
   * depth, the infield in, the first baseman holding a runner), the runners off their bags. With
   * `jog` they walk there; otherwise they are just put there (a new half-inning).
   */
  const positionField = (jog: boolean) => {
    const spots = fieldingSpots(state.bases, state.outs);
    for (const p of POSITIONS) {
      const actor = actors[p];
      // The catcher always goes back to his crouch behind the plate.
      if (p !== 'C') actor.setHome(spots[p]);
      if (jog) actor.goHome(JOG_SPEED);
      else {
        actor.mover.halt();
        actor.mover.place(actor.home.x, actor.home.z);
        actor.mover.face(p === 'C' ? { x: 0, y: 0, z: -10 } : { x: 0, y: 0, z: 0 });
      }
    }
    onBase.forEach((fig, i) => {
      if (!fig) return;
      const lead = leadSpot((i + 1) as 1 | 2 | 3);
      fig.lead();
      if (jog) fig.mover.runTo([lead], JOG_SPEED, () => fig.lead());
      else {
        fig.mover.halt();
        fig.mover.place(lead.x, lead.z);
      }
    });
  };

  /** The pitcher lets go: runners edge a step further off their bags, the first baseman shuffles. */
  const pitchReleased = () => {
    onBase.forEach((fig, i) => {
      if (!fig) return;
      const base = (i + 1) as 1 | 2 | 3;
      const lead = leadSpot(base);
      const next = BASE_SPOTS[(base + 1) % 4];
      const d = Math.hypot(next.x - lead.x, next.z - lead.z);
      fig.mover.runTo(
        [
          {
            x: lead.x + ((next.x - lead.x) / d) * 1,
            y: 0,
            z: lead.z + ((next.z - lead.z) / d) * 1,
          },
        ],
        4,
      );
    });
    if (state.bases[0] && !state.bases[1]) {
      const first = actors['1B'];
      const to = BASE_SPOTS[2];
      const from = first.mover.person.root.position;
      const d = Math.hypot(to.x - from.x, to.z - from.z);
      first.run(
        { x: from.x + ((to.x - from.x) / d) * 2, y: 0, z: from.z + ((to.z - from.z) / d) * 2 },
        4,
        { x: 0, y: 0, z: 0 },
      );
    }
  };

  /** After a pitch that is not put in play, the runners are back at their leads. */
  const resetLeads = () => {
    onBase.forEach((fig, i) => {
      if (!fig) return;
      const lead = leadSpot((i + 1) as 1 | 2 | 3);
      fig.mover.runTo([lead], 5, () => fig.lead());
    });
    actors['1B'].goHome(4);
  };

  /** Dev only: how much of the frame a held `?playAt=` play let through, so the people hold too. */
  let holdScale = 1;
  const updateHit = (delta: number) => {
    if (!plan) return;
    // Dev only: `?playAt=` holds the play at that time, for a look at one moment of it.
    const holdAt = devPlayAt();
    if (holdAt !== null) {
      const whole = delta;
      delta = Math.min(delta, holdAt - playRunner.time);
      holdScale = Math.max(delta, 0) / Math.max(whole, 1e-9);
      if (delta <= 0) return;
    } else holdScale = 1;
    playRunner.update(delta);
    if (!plan) return;
    const hitT = playRunner.time;
    // Fireworks over the scoreboard once the ball clears the wall.
    if (hitT >= fireworksFrom) {
      fireworksFrom = Infinity;
      effects.onBurst = () => sfx.firework();
      // The callout has done its job; clear the sky for the show.
      after(0.2, () => hud.hideBanner());
      const centre = field.fireworksCentre;
      for (let i = 0; i < 7; i++) {
        const x = centre.x + (i - 3) * 5 + (Math.random() - 0.5) * 3;
        const y = centre.y + (Math.random() - 0.5) * 10;
        effects.firework({ x, y, z: centre.z }, fireworkColour(i), 0.1 + i * 0.24);
      }
    }
    if (camMode === 'follow' && plan.overWall && hitT > plan.airTime + 1.4) {
      camMode = isBatting(state) ? 'home' : 'mound';
    }
  };

  // ---------- Pitching ----------
  const pitching = createPitching({
    hud,
    tapFlow,
    pitcher,
    bar,
    catcher,
    umpire,
    ball,
    effects,
    shown,
    rival: () => rival,
    batter: () => batter,
    state: () => state,
    commit: (next) => {
      state = next;
      saveProgress();
    },
    ask,
    answered: (answered, correct) => {
      if (correct) feed.recordHit(answered);
      else feed.recordMiss(answered);
      hideFactMap();
      session.recordAnswer(answered, correct);
    },
    startPlay: (next, batted, moves, retiredFrom, extra, onEnd) => {
      plan = batted;
      fireworksFrom = Infinity;
      swoopT = 0;
      camMode = 'swoop';
      ball.setVisible(true);
      startPlay(next, moves, retiredFrom, extra, onEnd);
    },
    endPlay: () => {
      playRunner.settle();
      playFigures = [null, null, null, null];
      script = null;
      shown.runs = state.runs;
      shown.outs = state.outs;
      refresh();
      camMode = 'mound';
      ball.setVisible(false);
      ball.setGlow(false);
      positionField(true);
    },
    pitchReleased,
    resetLeads,
    sendOff,
    addProp: (prop) => {
      props.push(prop);
      spawn(prop.object);
    },
    putBall: (p) => putBall(p),
    toScreen,
    refresh,
    now: () => gameTime,
    after,
    clearTimers: timers.clear,
    playOver: (batterGone) => afterPlay(batterGone, 0.4),
    snapshot: snapshotField,
  });

  /** The rival's turn at bat: our pitch. */
  const beginPitching = () => {
    phase = 'pitching';
    pitching.begin();
  };

  // ---------- The game's flow ----------
  /**
   * Puts a banner up and says some lines, then calls `then`: once the lines are said and the
   * banner has been up for `hold` seconds, or when a tap skips it.
   */
  const announce = (
    title: string,
    detail: string,
    kind: 'info' | 'good' | 'miss',
    lines: string[],
    then: () => void,
    hold = ANNOUNCE_FOR,
  ) => {
    phase = 'announce';
    tapFlow.disarm();
    const token = ++announceToken;
    const startedAt = gameTime;
    stopSpeaking();
    hud.hideQuestion(true);
    hideFactMap();
    hud.showBanner(title, detail, kind);
    let spoken = false;
    let shownLongEnough = false;
    let done = false;
    const go = () => {
      if (done || token !== announceToken) return;
      done = true;
      skipAnnounce = null;
      stopSpeaking();
      hud.hideBanner();
      then();
    };
    const next = () => {
      if (spoken && shownLongEnough) go();
    };
    const say = (i: number) => {
      if (done || token !== announceToken) return;
      if (i >= lines.length) {
        spoken = true;
        next();
        return;
      }
      speak(lines[i], () => say(i + 1));
    };
    say(0);
    after(hold, () => {
      shownLongEnough = true;
      next();
    });
    skipAnnounce = () => {
      if (gameTime - startedAt >= SKIP_BANNER_AFTER) go();
    };
  };

  /** The half-inning is over: the banner and the score, then the other side comes in. */
  const endHalf = (reason: 'outs' | 'mercy') => {
    timers.clear();
    turn++;
    shown.runs = state.runs;
    shown.outs = state.outs;
    refresh();
    const { us, them } = totals(state);
    announce(
      halfEndTitle(reason),
      scoreLine(rival, us, them),
      'info',
      [halfEndSpeech(reason), leadSpeech(us - them)],
      changeSides,
      HALF_END_FOR,
    );
  };

  /** Everybody leaves the field, the teams swap jobs, and the camera moves to the other end. */
  const setSide = () => {
    shown.runs = 0;
    shown.strikes = 0;
    shown.outs = 0;
    timers.clear();
    [...spawned].forEach(retire);
    props = [];
    onBase = [null, null, null];
    leaving = [];
    dash = null;
    plan = null;
    script = null;
    playFigures = [null, null, null, null];
    effects.clear();
    effects.onBurst = null;
    ball.setVisible(false);
    ball.setGlow(false);
    // Whoever is in the field wears the colours of the side that is not at bat.
    const batting = isBatting(state);
    const wear = batting ? coloursOf(rival) : OUR_COLOURS;
    for (const p of POSITIONS) {
      const a = actors[p];
      a.setColours(wear);
      a.mover.halt();
      a.actions.stop();
    }
    catcher.restoreMask();
    positionField(false);
    newBatter();
    pitcher.reset();
    umpire.reset();
    camMode = batting ? 'home' : 'mound';
    hud.hideQuestion(true);
    hideFactMap();
    hud.hideBanner();
    refresh();
  };

  /** The next half-inning, or the end of the game. */
  const changeSides = () => {
    state = nextHalf(state);
    if (state.over) {
      finishGame();
      return;
    }
    startHalf();
  };

  /** "Top of the 3rd. You're up to bat!", and then the first pitch of the half. */
  const startHalf = () => {
    setSide();
    devRunners();
    const { inning, half } = state;
    const batting = half === 'top';
    const banner = inningBanner(inning, half);
    const extra = batting && inning === INNINGS + 1;
    announce(
      extra ? EXTRA_INNINGS : banner.title,
      extra ? `${banner.title}. ${banner.detail}` : banner.detail,
      'info',
      [...(extra ? [EXTRA_INNINGS] : []), inningSpeech(inning, half)],
      () => (batting ? nextPitch() : beginPitching()),
    );
  };

  /** The game is won or lost: the banner, then the results. */
  const finishGame = () => {
    hideFactMap();
    timers.clear();
    turn++;
    const { us, them } = totals(state);
    shown.runs = state.runs;
    refresh();
    const won = state.winner === 'us';
    const title = won ? 'You win!' : state.walkOff ? 'Walk-off!' : `${rival.nickname} win!`;
    const line = won ? YOU_WIN : state.walkOff ? walkOffSpeech(rival) : loseSpeech(rival);
    announce(
      title,
      scoreLine(rival, us, them),
      won ? 'good' : 'miss',
      [line],
      finishRun,
      HALF_END_FOR,
    );
  };

  const finishRun = () => {
    hideFactMap();
    phase = 'done';
    hud.hideBanner();
    hud.hideQuestion(true);
    hideFactMap();
    camMode = 'home';
    const { us, them } = totals(state);
    const stars = starsFor(feed.correct, feed.answered);
    session.recordStars(stars);
    session.recordScore(us);
    const newHighScore = us > bestAtStart;
    refresh();
    if (newHighScore) sfx.cheer();
    speak(finalSpeech(us));
    showResults({
      topicId: session.topic.id,
      steps: session.takeStepReport(),
      correct: feed.correct,
      total: feed.answered,
      stars,
      newBest: false,
      missed: feed.missed(),
      playerName: session.player?.name,
      score: us,
      outcome: outcomeText(rival, us, them),
      highScore: session.highScore(),
      newHighScore,
      playAgainLabel: 'Play ball ⚾',
      onPlayAgain: () => startRun(false),
    });
  };

  // ---------- Run flow ----------
  const startRun = (withPreview: boolean) => {
    timers.clear();
    scenery.clear();
    turn++;
    announceToken++;
    skipAnnounce = null;
    speechToken++;
    struckOut = false;
    tapFlow.disarm();
    stopSpeaking();
    pitching.reset();
    feed = createFactFeed(() => session.chooseFacts());
    state = newGame();
    rival = pickRival(Math.random());
    usAbbr = ourAbbr(session.player?.name, rival);
    bestAtStart = session.highScore();
    fact = undefined;
    options = [];
    devSetup();
    setSide();
    if (!withPreview) {
      startIntro();
      return;
    }
    phase = 'preview';
    showPreview({ topic: session.topic, facts: feed.peek(10), onDone: startIntro });
  };

  /** Dev only: begins the game in the half, with the outs and runners the address asks for. */
  let devRunnersPending = false;
  const devSetup = () => {
    const start = devStart();
    const touched =
      start.half ||
      start.bases ||
      start.outs ||
      start.inning ||
      start.us !== undefined ||
      start.them !== undefined;
    if (!touched) return;
    const inning = start.inning ?? 1;
    const half = start.half ?? 'top';
    // Each side's total goes into its first inning; the half in play starts with its own runs.
    const us = Array.from({ length: inning }, (_, i) => (i === 0 ? (start.us ?? 0) : 0));
    const them = Array.from({ length: half === 'bottom' ? inning : inning - 1 }, (_, i) =>
      i === 0 ? (start.them ?? 0) : 0,
    );
    state = {
      ...state,
      inning,
      half,
      us,
      them,
      runs: (half === 'top' ? us : them).at(-1) ?? 0,
      bases: start.bases ?? state.bases,
      outs: start.outs ?? state.outs,
    };
    devRunnersPending = true;
  };

  /** Dev only: puts the runners the address asked for on their bases, once the field is set. */
  const devRunners = () => {
    if (!devRunnersPending) return;
    devRunnersPending = false;
    shown.outs = state.outs;
    state.bases.forEach((on, i) => {
      if (!on) return;
      const runner = createBatter();
      const colours = isBatting(state) ? OUR_COLOURS : coloursOf(rival);
      runner.person.recolour(colours.shirt, colours.cap);
      runner.mover.place(BASE_SPOTS[i + 1].x, BASE_SPOTS[i + 1].z);
      runner.runnerStance();
      spawn(runner.person.root);
      onBase[i] = runner;
    });
    positionField(false);
    refresh();
  };

  /** "Today you play the Toledo Mud Hens! Play ball!" and then the first inning. */
  const startIntro = () => {
    sfx.cheer();
    announce(
      PLAY_BALL,
      `vs ${teamName(rival)}`,
      'info',
      [matchupSpeech(rival), PLAY_BALL],
      startHalf,
      1.6,
    );
  };

  // ---------- Input ----------
  /** A tap while a good hit or call is showing skips ahead. A miss waits for the green answer. */
  const skip = () => {
    if (tapFlow.armed) return;
    if (phase === 'hit' && playRunner.time >= HIT_FAST_FORWARD_AFTER) endPlay();
    else if (phase === 'pitching') pitching.skip();
    else if (phase === 'announce') skipAnnounce?.();
  };
  const onAnswer = (index: number) => {
    if (tapFlow.armed) {
      // After a miss only the green answer moves on; any other answer is ignored.
      if (tapFlow.tap(index)) {
        if (phase === 'pitching') pitching.proceed();
        else if (phase === 'result') advance();
      }
      return;
    }
    if (phase === 'pitching') pitching.press(index);
    else if (phase === 'set' || phase === 'live') select(index);
    else skip();
  };
  const unpress = pressAnswers(hud.buttons, onAnswer);
  hud.hear.addEventListener('click', () => {
    unlockAudio();
    if (phase === 'pitching') {
      pitching.hear();
    } else if (fact && hud.callInPanel()) {
      // The call has taken the question's place: the button says the fact again.
      speechToken++;
      speak(statementSpeech(fact));
    } else if (fact) {
      const token = ++speechToken;
      const thisTurn = turn;
      speak(promptSpeech(fact), () => {
        if (token !== speechToken || turn !== thisTurn || phase !== 'set') return;
        phase = 'live';
        elapsed = 0;
        lastTick = Math.ceil(clockTotal);
      });
    }
  });
  const stopPointer = createPointerInput(ctx.renderer.domElement, {
    onDragStart: () => unlockAudio(),
    onTap: skip,
  });
  // Keys 1-4 pick the answers from left to right.
  const onKey = (e: KeyboardEvent) => {
    if (pause.isPaused) return;
    const index = Number(e.key) - 1;
    if (index >= 0 && index < hud.buttons.length) onAnswer(index);
  };
  window.addEventListener('keydown', onKey);

  // ---------- Loop ----------
  ctx.onUpdate((delta, time) => {
    layout();
    gameTime += delta;
    tapFlow.update(delta);
    timers.update(delta);
    scenery.update(delta);

    // --- The people ---
    // A play held by `?playAt=` holds its people too (they only move as far as the play has run).
    const peopleDelta = playRunner.active ? delta * holdScale : delta;
    pitcher.update(peopleDelta, time);
    catcher.update(peopleDelta, time);
    umpire.update(delta, time);
    const figures = new Set<Batter>([batter, ...leaving]);
    playFigures.forEach((fig) => fig && figures.add(fig));
    onBase.forEach((fig) => fig && figures.add(fig));
    figures.forEach((fig) => fig.mover.update(peopleDelta, time));
    fielders.forEach((f) => f.mover.update(peopleDelta, time));
    props = props.filter((p) => {
      const alive = p.update(delta);
      if (!alive) retire(p.object);
      return alive;
    });

    // --- The pitch, the swing and the hit ---
    updateClock(delta);
    bar.update(performance.now());
    updateDash(delta);
    pitching.update(delta);
    if (phase === 'hit' || playRunner.active) updateHit(delta);
    if (phase === 'result' || phase === 'swing') {
      // The ball stays in the mitt.
      if (!dash && phase === 'result') ball.place(GLOVE);
    }
    effects.update(delta);

    // --- The camera: behind the plate, or following the ball ---
    let goalFov = fit.fov;
    let goalShift = fit.shift;
    const pitchingPlay = !isBatting(state);
    if (camMode === 'swoop' && plan) {
      // Up and over the players to the high wide shot, the look leading from the plate to the ball.
      swoopT += delta;
      const s = Math.min(swoopT / SWOOP_SECONDS, 1);
      const eased = s * s * (3 - 2 * s);
      swoopPosition(mound.cam, wide.cam, eased, goalPos);
      followGoal(ballPos, aimPos, aimLook, wide);
      goalLook.x = lerp(mound.look.x, aimLook.x, eased);
      goalLook.y = lerp(mound.look.y, aimLook.y, eased);
      goalLook.z = lerp(mound.look.z, aimLook.z, eased);
      goalFov = lerp(moundFit.fov, fit.fov, eased);
      goalShift = lerp(moundFit.shift, centreShift(viewH, playBandNow()), eased);
      // It is a scripted move: the camera goes exactly where it says.
      cam.set(goalPos.x, goalPos.y, goalPos.z);
      look.set(goalLook.x, goalLook.y, goalLook.z);
      viewFov = goalFov;
      viewShift = goalShift;
      applyView();
      if (s >= 1) camMode = 'follow';
    } else if ((camMode === 'follow' || camMode === 'frame') && plan) {
      const base = pitchingPlay ? wide : home;
      const band = pitchingPlay ? playBandNow() : hitFrame.band;
      // Once the fireworks are up, the shot is of the scoreboard and the bursts.
      const closing =
        !pitchingPlay &&
        fireworksFrom === Infinity &&
        plan.overWall &&
        playRunner.time >= plan.airTime * 0.78;
      followGoal(closing ? fireworksAim() : ballPos, goalPos, goalLook, base);
      if (closing) {
        goalFov = hitFrame.fireworks.fov;
        goalShift = hitFrame.fireworks.shift;
      } else if (camMode === 'frame' && script) {
        // The ball is in play on the field: frame it and where it is going.
        goalShift = centreShift(viewH, band);
        const now = playRunner.time;
        const marks = script.frames.filter((f) => f.from <= now).at(-1)?.points ?? [];
        const shot = frameAction([ballPos, ...marks], goalPos, fit.fov, viewW, viewH, band);
        Object.assign(goalLook, shot.look);
        goalFov = shot.fov;
      } else if (pitchingPlay) {
        goalShift = centreShift(viewH, band);
      } else {
        goalShift = hitFrame.shift;
        keepBoardClear(
          ballPos,
          goalPos,
          goalLook,
          fit.fov,
          viewW,
          viewH,
          hitFrame.band,
          hitFrame.blocked,
        );
      }
    } else {
      const view = camMode === 'mound' ? mound : home;
      Object.assign(goalPos, view.cam);
      Object.assign(goalLook, view.look);
      if (camMode === 'mound') {
        goalFov = moundFit.fov;
        goalShift = moundFit.shift;
      }
      // Crossing the field between the two ends, the camera rises so it flies over the players.
      goalPos.y += Math.min(Math.abs(cam.z - goalPos.z) / 6, 1) * 4;
    }
    const follow = camMode === 'follow' || camMode === 'frame' || camMode === 'swoop';
    cam.x = easeToward(cam.x, goalPos.x, follow ? 1.8 : 2.2, delta);
    cam.y = easeToward(cam.y, goalPos.y, follow ? 1.8 : 2.2, delta);
    cam.z = easeToward(cam.z, goalPos.z, follow ? 1.8 : 2.2, delta);
    look.x = easeToward(look.x, goalLook.x, follow ? 3.5 : 3, delta);
    look.y = easeToward(look.y, goalLook.y, follow ? 3.5 : 3, delta);
    look.z = easeToward(look.z, goalLook.z, follow ? 3.5 : 3, delta);
    // The picture slides and zooms along with the camera, and only while it still has to.
    const settle = (now: number, goal: number, near: number) =>
      Math.abs(goal - now) < near ? goal : easeToward(now, goal, 2.5, delta);
    const nextShift = settle(viewShift, goalShift, 0.05);
    const nextFov = settle(viewFov, goalFov, 0.02);
    if (nextShift !== viewShift || nextFov !== viewFov) {
      viewShift = nextShift;
      viewFov = nextFov;
      applyView();
    }
    camera.position.set(cam.x + Math.sin(time * 0.5) * 0.03, cam.y, cam.z);
    camera.lookAt(look);
    camera.updateMatrixWorld();
  });

  layout();
  refresh();
  ctx.start();
  startRun(true);

  window.addEventListener('pagehide', () => {
    stopSpeaking();
    window.removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onVisibility);
    bar.dispose();
    stopPointer();
    tapFlow.dispose();
    unpress();
    pause.dispose();
    mute.dispose();
    effects.clear();
    ctx.dispose();
  });
}

const session = startGameSession(GAME_ID);
if (session) run(session);
else location.replace(menuUrl());
