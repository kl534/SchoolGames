import './style.css';
import { Mesh, MeshBasicMaterial, SphereGeometry, Vector3 } from 'three';
import { fillAnswers, lockAnswers, pressAnswers } from '../../shared/answers';
import { sfx, speak, stopSpeaking, unlockAudio } from '../../shared/audio';
import { createPointerInput } from '../../shared/input';
import { useOwnHearButton } from '../../shared/listen';
import { createFactFeed, type FactFeed } from '../../shared/feed';
import { hideFactMap, showFactMap } from '../../shared/maps';
import { showPreview } from '../../shared/preview';
import { showResults } from '../../shared/results';
import { scoreSpeech, starsFor } from '../../shared/round';
import { createScene } from '../../shared/scene';
import { startGameSession, type GameSession } from '../../shared/session';
import { createTapFlow } from '../../shared/tapflow';
import { createTimers } from '../../shared/timers';
import { answerOptions, promptSpeech, type Fact } from '../../shared/topics';
import { createBackButton, createMuteButton, createPauseOverlay, menuUrl } from '../../shared/ui';
import { createFortView, createMegaRock, createRock } from './blocks';
import { createFireworks, FIREWORK_SECONDS } from './fireworks';
import { createCatapult } from './catapult';
import {
  balloonAim,
  jellyAim,
  glassAim,
  shieldAim,
  devShield,
  moverAim,
  devMover,
  boulderAim,
  devBoulder,
  blastAim,
  devAim,
  devBalloon,
  devJelly,
  devGlass,
  devRope,
  devPad,
  padAim,
  devZone,
  devPortal,
  devBelt,
  devPendulum,
  beltAim,
  portalAim,
  zoneAim,
  ropeAim,
  pendulumAim,
  devBlast,
  devCleared,
  devFling,
  devFort,
  devJeer,
  devFinale,
  devReached,
  devKing,
  devMega,
  devShot,
  devWorld,
  kingFort,
  devSturdy,
} from './dev';
import { FORT_X, FORTS, type Fort } from './forts';
import { progressScore } from './audit';
import { createZoneView } from './zone-view';
import { createPendulumView } from './pendulum-view';
import { createPortalView } from './portal-view';
import { takePendulumApi } from './plugins/pendulums';
import { createBeltView } from './belt-view';
import { inZone } from './zones';
import { createPhysics, MEGA_R, SETTLE_MAX, type ProgressState } from './physics';
import {
  aimFromDrag,
  callFor,
  HELMET_OFF_BANNER,
  isMegaReady,
  MEGA_LINE,
  nextDuds,
  POP_BANNER,
  BOING_BANNER,
  SMASH_BANNER,
  BLOCKED_BANNER,
  LOOK_OUT_BANNER,
  WHOOSH_BANNER,
  SNAP_BANNER,
  KING_WOBBLE_BANNER,
  LAUNCH_POINT,
  loopBanner,
  nextFort,
  finalOutcomeLine,
  isFinalFort,
  outcomeLine,
  PREVIEW_DOTS,
  previewPath,
  worldBanner,
  worldStartSpeech,
  type Aim,
} from './rules';
import { buildScenery } from './scenery';
import { isWorldFort, isWorldStart, WORLDS, worldOf } from './worlds';
import { showWorldPicker } from './world-picker';
import { reachedAfter, startFortIn, worldsOpen } from './start';

/** The game-wide rung slot of the furthest fort the player has reached. */
const REACHED = 'reached';
import {
  ACTION_PAD,
  CAMERA_FOV,
  fitView,
  fortBox,
  homeBox,
  lerpView,
  questionPad,
  type View,
} from './views';

const GAME_ID = 'goblin-siege';

type Phase =
  | 'preview'
  | 'intro'
  | 'question'
  | 'jeer'
  | 'reveal'
  | 'fling'
  | 'flight'
  | 'result'
  | 'clear'
  | 'done';

/** Where the camera is headed: the catapult (home) or the fort, with the question or action pad. */
interface Goal {
  fort: boolean;
  action: boolean;
}

const HOME_Q: Goal = { fort: false, action: false };
const HOME_A: Goal = { fort: false, action: true };
const FORT_Q: Goal = { fort: true, action: false };
const FORT_A: Goal = { fort: true, action: true };

const HINT_AFTER = 2; // s without a drag
const LAUNCH_DELAY = 0.15; // the arm's forward snap
const ANSWER_COUNT = 4;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  parent: HTMLElement,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  parent.appendChild(node);
  return node;
}

function run(session: GameSession): void {
  const container = document.getElementById('game');
  if (!container) throw new Error('Missing #game container');

  // ---------- Scene ----------
  const ctx = createScene(container, { fov: CAMERA_FOV, far: 300 });
  const { scene, camera } = ctx;
  const scenery = buildScenery(scene);
  const catapult = createCatapult();
  scene.add(catapult.object);
  const fortView = createFortView(scene);
  const zoneView = createZoneView(scene);
  const portalView = createPortalView(scene);
  const beltView = createBeltView(scene);
  const pendulumView = createPendulumView(scene);
  const fireworks = createFireworks(scene, () => sfx.firework());
  const rockMesh = createRock();
  rockMesh.visible = false;
  scene.add(rockMesh);
  const megaRock = createMegaRock(scene);
  scene.add(megaRock.mesh);
  const physics = createPhysics();
  const pendulumApi = takePendulumApi();

  // The dotted arc: 12 small white dots.
  const dotGeometry = new SphereGeometry(1, 8, 6);
  const dots = Array.from({ length: PREVIEW_DOTS }, () => {
    const dot = new Mesh(
      dotGeometry,
      new MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false }),
    );
    dot.visible = false;
    dot.renderOrder = 10;
    scene.add(dot);
    return dot;
  });

  // ---------- HUD ----------
  const hud = el('div', 'gs-hud', document.body);
  const problem = el('div', 'gs-problem', hud);
  problem.setAttribute('aria-live', 'polite');
  const problemText = el('span', 'gs-problem-text', problem);
  const hear = el('button', 'gs-hear', problem);
  hear.type = 'button';
  hear.textContent = '🔊';
  hear.setAttribute('aria-label', 'Hear the question');
  // The bar's own 🔊 repeats a sight word too, so the shared hear-again button stays hidden.
  useOwnHearButton();
  const clockBar = el('div', 'gs-clock', hud);
  const clockFill = el('div', 'gs-clock-fill', clockBar);
  const row = el('div', 'gs-row', hud);
  const chips = el('div', 'gs-chips', row);
  const goblinChip = el('div', 'gs-chip', chips);
  const fortChip = el('div', 'gs-chip', chips);
  const answerBox = el('div', 'gs-answers', document.body);
  const answers = Array.from({ length: ANSWER_COUNT }, () => {
    const button = el('button', 'gs-answer', answerBox);
    button.type = 'button';
    return button;
  });
  const tapFlow = createTapFlow();
  const banner = el('div', 'gs-banner', document.body);
  banner.setAttribute('role', 'status');
  const bannerTitle = el('div', 'gs-banner-title', banner);
  const bannerDetail = el('div', 'gs-banner-detail', banner);
  banner.hidden = true;
  const fade = el('div', 'gs-fade', document.body);
  const hint = el('div', 'gs-hint', document.body);
  hint.hidden = true;
  el('span', 'gs-hint-arrow', hint).textContent = '↙';
  el('span', 'gs-hint-text', hint).textContent = 'Pull back and let go!';

  createBackButton();
  const mute = createMuteButton();
  const pause = createPauseOverlay({
    onPause: () => {
      ctx.stop();
      stopSpeaking();
    },
    onResume: () => ctx.start(),
  });

  // ---------- State ----------
  let phase: Phase = 'preview';
  let feed: FactFeed = createFactFeed(() => session.chooseFacts());
  let fact: Fact | undefined;
  let options: string[] = [];
  let chosen = -1;
  let turn = 0;
  let fortIndex = 0;
  let fort: Fort = FORTS[0];
  /** The fort as built (a dev hook may have taken goblins out). */
  let playedFort: Fort = FORTS[0];
  let playedSturdy = 1;
  const themeOf = (fortIdx: number) => WORLDS[devWorld() ?? worldOf(fortIdx)];
  let clockLeft = 0;
  let clockTotal = 1;
  let clockRunning = false;
  let lastTick = 0;
  // The dev hooks that only act once.
  let devFlingPending = devFling();
  let devJeerPending = devJeer();
  let devClearedPending = devCleared();
  let devKingPending = devKing() || devFinale();
  let devBlastPending = devBlast();
  let devBalloonPending = devBalloon();
  let devJellyPending = devJelly();
  let devGlassPending = devGlass();
  /** The last glass break's time, and whether this shot has shown its Smash! banner. */
  let lastGlass = -1;
  let smashShown = false;
  /** Whether this shot has shown its Look out! banner (a boulder started to roll). */
  let lookOutShown = false;
  let devRopePending = devRope();
  let devPadPending = devPad();
  let devZonePending = devZone();
  let devPortalPending = devPortal();
  let devBeltPending = devBelt();
  let devPendulumPending = devPendulum();
  /** Whether this shot has shown its Whoosh! banner (the rock went through a portal). */
  let whooshShown = false;
  /** The zones the rock has already puffed in this shot (one puff per zone per shot). */
  let zonesPuffed = new Set<number>();
  let devShieldPending = devShield();
  let devMoverPending = devMover();
  let devBoulderPending = devBoulder();

  // Fling state.
  let flingReady = false;
  let aim: Aim | null = null;
  let dragging = false;
  let idleFor = 0;
  let launched = false;
  let aliveBefore = 0;
  /** Rocks in a row that did nothing; at MEGA_AFTER the next rock is the Mega Boulder. */
  let duds = 0;
  /** This fling's rock is the Mega Boulder (the bucket holds it), and the one in flight is. */
  let megaNow = false;
  let firedMega = false;
  let megaLanded = false;
  let progressBefore: ProgressState | null = null;
  const devMegaAlways = devMega();
  const hideRock = () => {
    rockMesh.visible = false;
    megaRock.mesh.visible = false;
  };
  /** The mesh that is the current rock: the Mega Boulder or the ordinary one. */
  const rockNow = () => (megaNow ? megaRock.mesh : rockMesh);
  const announceMega = () => {
    showBanner(MEGA_LINE, '', 'good');
    speak(MEGA_LINE);
  };
  let alive = 0;

  // Delayed actions run on game time so pausing freezes them too.
  const timers = createTimers();
  const after = timers.after;

  // ---------- Layout and camera ----------
  let viewW = 0;
  let viewH = 0;
  let aspect = 1;

  const viewOf = (goal: Goal): View => {
    const box = fortBox(fort);
    const target = goal.fort ? box : homeBox(box, aspect);
    return fitView(target, aspect, goal.action ? ACTION_PAD : questionPad(viewH));
  };
  let goal: Goal = FORT_Q;
  let cur: View = { x: FORT_X, y: 4, distance: 30 };
  let from: View = cur;
  let tweenT = 1;
  let tweenDur = 1;
  /** In flight the camera slides between the home and fort views by how far the rock has gone. */
  let following = false;

  const goTo = (to: Goal, seconds: number) => {
    goal = to;
    following = false;
    if (seconds <= 0 || !viewW) {
      tweenT = 1;
      cur = viewOf(goal);
    } else {
      from = cur;
      tweenT = 0;
      tweenDur = seconds;
    }
  };

  const layout = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w === viewW && h === viewH) return;
    const first = viewW === 0;
    viewW = w;
    viewH = h;
    aspect = w / Math.max(h, 1);
    camera.aspect = aspect;
    camera.fov = CAMERA_FOV;
    camera.updateProjectionMatrix();
    if (first) cur = viewOf(goal);
  };

  const project = (x: number, y: number) => {
    const p = new Vector3(x, y, 0).project(camera);
    return { x: ((p.x + 1) / 2) * viewW, y: ((1 - p.y) / 2) * viewH };
  };

  // ---------- HUD helpers ----------
  const setPlayVisible = (visible: boolean) => {
    hud.hidden = !visible;
    answerBox.hidden = !visible;
    if (!visible) {
      banner.hidden = true;
      hint.hidden = true;
    }
  };

  const renderChips = () => {
    goblinChip.textContent = `👺 ${alive} left`;
    fortChip.textContent = `🏰 ${fortIndex + 1}/${FORTS.length}`;
  };

  const setClock = (fraction: number) => {
    const f = Math.min(1, Math.max(0, fraction));
    clockFill.style.transform = `scaleX(${f})`;
    clockBar.classList.toggle('urgent', f < 0.4);
  };

  const showBanner = (title: string, detail: string, kind: 'good' | 'warn') => {
    bannerTitle.textContent = title;
    bannerDetail.textContent = detail;
    bannerDetail.hidden = !detail;
    banner.className = `gs-banner ${kind}`;
    banner.hidden = false;
  };

  const showArc = (shown: Aim | null) => {
    if (!shown) {
      dots.forEach((d) => (d.visible = false));
      return;
    }
    previewPath(shown).forEach((p, i) => {
      const d = dots[i];
      d.visible = true;
      d.position.set(p.x, p.y, 0.8);
      (d.material as MeshBasicMaterial).opacity = 1 - (i / PREVIEW_DOTS) * 0.8;
    });
  };

  // ---------- Fort ----------
  const buildFort = (index: number, popIn: boolean) => {
    fortIndex = index;
    fort = FORTS[index];
    // `?cleared=1`: the very first fort has no goblins, so the first shot clears it.
    // `?king=1`: the world fort with only the King left.
    const spec = devClearedPending
      ? { ...fort, goblins: [] }
      : devKingPending
        ? { ...fort, goblins: fort.goblins.filter((g) => g.kind === 'king') }
        : fort;
    devClearedPending = false;
    devKingPending = false;
    playedFort = spec;
    playedSturdy = devSturdy() ?? WORLDS[worldOf(index)].sturdiness;
    physics.build(spec, { sturdiness: playedSturdy });
    fortView.build(spec, popIn, themeOf(index));
    zoneView.build(spec.zones);
    portalView.build(spec.portals);
    beltView.build(spec.belts);
    pendulumView.build(spec.pendulums);
    zonesPuffed = new Set();
    alive = spec.goblins.length;
    renderChips();
  };

  /** The banner and call for the first fort of a world. */
  const announceWorld = (world: number) => {
    showBanner(worldBanner(world), '', 'good');
    speak(worldStartSpeech(world));
  };

  // ---------- Round flow ----------
  const startRound = () => {
    tapFlow.disarm();
    timers.clear();
    turn++;
    feed = createFactFeed(() => session.chooseFacts());
    options = [];
    fact = undefined;
    phase = 'preview';
    duds = 0;
    megaNow = false;
    flingReady = false;
    following = false;
    clockRunning = false;
    setPlayVisible(false);
    physics.removeRock();
    hideRock();
    showArc(null);
    catapult.setWind(0);
    catapult.setGlow(false);
    // The fort is kept for every topic alike, so switching topics keeps the player's place.
    const saved = Math.min(session.gameRung(), FORTS.length - 1);
    const reached = devReached() ?? Math.max(saved, session.gameRung(REACHED));
    // `?king=1` goes to the latest world fort that exists (or the world of `?fort=`).
    const fixed = devFinale()
      ? FORTS.length - 1
      : devKingPending
        ? kingFort(devFort() ?? FORTS.length - 1)
        : devFort();
    scenery.setWorld(themeOf(fixed ?? saved));
    buildFort(fixed ?? saved, false);
    goTo(FORT_Q, 0);
    const open = worldsOpen(reached);
    if (fixed !== null || open < 2) {
      beginRound();
      return;
    }
    // Ask which world to start in: any world reached; the saved world goes on from its fort.
    const thisTurn = turn;
    const current = Math.min(worldOf(saved), open - 1);
    showWorldPicker({
      open,
      current,
      currentFort: startFortIn(current, saved),
      onPick: (world) => {
        if (turn !== thisTurn) return;
        const first = startFortIn(world, saved);
        // A run started in another world goes on from there: a later visit does too.
        if (first !== saved) session.recordGameRung(first);
        if (first !== fortIndex) {
          scenery.setWorld(themeOf(first));
          buildFort(first, false);
        }
        beginRound();
      },
    });
  };

  /** The preview, then the intro pan, on the fort the round starts on. */
  const beginRound = () => {
    showPreview({
      topic: session.topic,
      facts: feed.peek(10),
      onDone: () => {
        phase = 'intro';
        const thisTurn = turn;
        if (isWorldStart(fortIndex)) announceWorld(worldOf(fortIndex));
        // Hold on the fort for a moment, then pan home to the catapult.
        after(0.6, () => {
          if (turn !== thisTurn) return;
          goTo(HOME_Q, 1.2);
          after(1.2, () => turn === thisTurn && startTurn());
        });
      },
    });
  };

  const startTurn = () => {
    tapFlow.disarm();
    timers.clear();
    physics.removeRock();
    hideRock();
    showArc(null);
    catapult.setWind(0);
    catapult.setGlow(false);
    hint.hidden = true;
    flingReady = false;
    problem.hidden = false;
    clockBar.hidden = false;
    banner.hidden = true;
    const thisTurn = ++turn;

    if (devFlingPending) {
      // Dev: open straight on the fling, with no question and nothing recorded.
      devFlingPending = false;
      fact = undefined;
      setPlayVisible(true);
      problem.hidden = true;
      clockBar.hidden = true;
      enterFling();
      return;
    }

    fact = feed.take();
    const current = fact;
    options = answerOptions(session.topic, current, ANSWER_COUNT);
    chosen = -1;
    fillAnswers(answers, options, 'gs-answer');
    problemText.textContent = current.prompt;
    showFactMap(current);
    setPlayVisible(true);
    phase = 'question';
    renderChips();
    goTo(HOME_Q, 0.8);
    clockRunning = false;
    setClock(1);

    if (devJeerPending) {
      devJeerPending = false;
      miss(true);
      return;
    }

    // The clock starts once the question has been read out.
    speak(promptSpeech(current), () => {
      if (turn !== thisTurn || phase !== 'question') return;
      clockTotal = session.timerSecondsFor(current);
      clockLeft = clockTotal;
      lastTick = Math.ceil(clockLeft);
      clockRunning = true;
    });
  };

  const answer = (index: number) => {
    if (phase !== 'question' || !fact || options[index] === undefined) return;
    try {
      unlockAudio();
      stopSpeaking();
    } catch {
      // Audio trouble must never stop the turn.
    }
    clockRunning = false;
    chosen = index;
    lockAnswers(answers);
    if (options[index] !== fact.answer) {
      miss(false);
      return;
    }
    const current = fact;
    hideFactMap();
    session.recordAnswer(current, true);
    feed.recordHit(current);
    sfx.chime();
    showBanner('Correct!', '', 'good');
    answerBox.hidden = true;
    enterFling();
    const thisTurn = turn;
    after(0.8, () => {
      if (turn !== thisTurn || phase !== 'fling') return;
      banner.hidden = true;
      flingReady = true;
      idleFor = 0;
      if (megaNow) announceMega();
    });
  };

  /** A wrong answer or a time-out: no rock, the goblins jeer, then the fact is shown and read. */
  const miss = (timedOut: boolean) => {
    if (!fact) return;
    const current = fact;
    const thisTurn = turn;
    clockRunning = false;
    lockAnswers(answers);
    hideFactMap();
    session.recordAnswer(current, false);
    feed.recordMiss(current);
    sfx.miss();
    const correctIndex = options.indexOf(current.answer);
    answers[correctIndex]?.classList.add('right');
    if (chosen >= 0) answers[chosen]?.classList.add('wrong');
    phase = 'jeer';
    goTo(FORT_Q, 0.8);
    fortView.jeer(1.2, physics.goblinsOut());
    after(1.2, () => {
      if (turn !== thisTurn || phase !== 'jeer') return;
      phase = 'reveal';
      showBanner(timedOut ? "Time's up!" : 'No rock this time!', current.statement, 'warn');
      // The game waits here until the player taps the green answer.
      tapFlow.reveal(answers, options, current, {
        avoid: [hud, banner],
        problem: current.prompt,
        chosen: options[chosen],
        delay: 0.2,
      });
    });
  };

  const afterReveal = () => {
    banner.hidden = true;
    goTo(HOME_Q, 0.8);
    startTurn();
  };

  // ---------- Fling ----------
  const enterFling = () => {
    phase = 'fling';
    flingReady = false;
    aim = null;
    dragging = false;
    launched = false;
    idleFor = 0;
    hint.hidden = true;
    answerBox.hidden = true;
    // Dev: a fling opened with no question can be dragged at once.
    if (!fact) flingReady = true;
    goTo(HOME_A, 0.5);
    megaNow = devMegaAlways || isMegaReady(duds);
    hideRock();
    rockNow().visible = true;
    catapult.setGlow(true);
    if (megaNow && !fact) announceMega();
    const held = devAim();
    if (held) {
      // Dev: hold the catapult wound to this aim with its arc shown.
      aim = held;
      catapult.setWind(held.power);
      showArc(held);
    }
    // `?blast=1` aims the first fling at the fort's first TNT crate.
    const blast = devBlastPending ? blastAim(playedFort, playedSturdy) : null;
    devBlastPending = false;
    // `?balloon=1` aims the first fling at the fort's first balloon.
    const pop = devBalloonPending ? balloonAim(playedFort, playedSturdy) : null;
    devBalloonPending = false;
    // `?jelly=1` aims the first fling at the fort's first jelly block.
    const jelly = devJellyPending ? jellyAim(playedFort, playedSturdy) : null;
    devJellyPending = false;
    // `?glass=1` aims the first fling at the fort's first glass block.
    const glass = devGlassPending ? glassAim(playedFort, playedSturdy) : null;
    devGlassPending = false;
    // `?rope=1` aims the first fling at the middle of the fort's first rope.
    const rope = devRopePending ? ropeAim(playedFort, playedSturdy) : null;
    devRopePending = false;
    // `?pad=1` aims the first fling at the fort's first bounce pad.
    const pad = devPadPending ? padAim(playedFort, playedSturdy) : null;
    devPadPending = false;
    // `?shield=1` aims the first fling at the fort's first shield goblin.
    const shield = devShieldPending ? shieldAim(playedFort, playedSturdy) : null;
    devShieldPending = false;
    // `?mover=1` aims the first fling at the goblin on the fort's first moving platform.
    const mover = devMoverPending ? moverAim(playedFort, playedSturdy) : null;
    devMoverPending = false;
    // `?zone=1` aims the first fling straight through the fort's first low gravity zone.
    const zone = devZonePending ? zoneAim(playedFort, playedSturdy) : null;
    devZonePending = false;
    // `?portal=1` aims the first fling into the first portal's ring a.
    const portal = devPortalPending ? portalAim(playedFort, playedSturdy) : null;
    devPortalPending = false;
    // `?belt=1` aims the first fling at the stop block of the fort's first belt.
    const belt = devBeltPending ? beltAim(playedFort, playedSturdy) : null;
    devBeltPending = false;
    // `?boulder=1` aims the first fling at the fort's first boulder, to knock it loose.
    const boulder = devBoulderPending ? boulderAim(playedFort, playedSturdy) : null;
    devBoulderPending = false;
    // `?pendulum=1` aims the first fling at the rope of the fort's first swinging log.
    const pendulum = devPendulumPending ? pendulumAim(playedFort, playedSturdy) : null;
    devPendulumPending = false;
    const shot =
      devShot() ??
      blast ??
      pop ??
      jelly ??
      glass ??
      rope ??
      pad ??
      shield ??
      mover ??
      zone ??
      portal ??
      belt ??
      boulder ??
      pendulum;
    if (shot) {
      const thisTurn = turn;
      after(0.5, () => {
        if (turn === thisTurn && phase === 'fling') fire(shot);
      });
    }
  };

  const wind = (next: Aim | null) => {
    aim = next;
    catapult.setWind(next ? next.power : 0);
    showArc(next);
  };

  const fire = (shot: Aim) => {
    if (phase !== 'fling') return;
    phase = 'flight';
    flingReady = false;
    dragging = false;
    hint.hidden = true;
    banner.hidden = true;
    showArc(null);
    catapult.setGlow(false);
    catapult.fire();
    sfx.whoosh();
    launched = false;
    aliveBefore = physics.goblinsOut().filter((o) => !o).length;
    progressBefore = physics.progress();
    firedMega = megaNow;
    megaLanded = false;
    const thisTurn = turn;
    after(LAUNCH_DELAY, () => {
      if (turn !== thisTurn || phase !== 'flight') return;
      physics.launch(shot, firedMega);
      smashShown = false;
      lookOutShown = false;
      whooshShown = false;
      zonesPuffed = new Set();
      launched = true;
      following = true;
    });
  };

  const onSettled = () => {
    phase = 'result';
    following = false;
    goTo(FORT_A, 0.5);
    const out = physics.goblinsOut();
    alive = out.filter((o) => !o).length;
    const knocked = aliveBefore - alive;
    renderChips();
    const fortCleared = alive === 0;
    // Three duds in a row loads the Mega Boulder; progress, a new fort or firing it resets the count.
    const madeProgress = progressBefore
      ? progressScore(progressBefore, physics.progress()) > 0
      : knocked > 0;
    duds = firedMega ? 0 : nextDuds(duds, madeProgress, fortCleared);
    firedMega = false;
    const worldFort = isWorldFort(fortIndex);
    const worldName = WORLDS[worldOf(fortIndex)].name;
    const call = callFor({
      knocked,
      touchedFort: physics.touchedFort,
      fortCleared,
      worldFort,
      worldName,
    });
    const good = fortCleared || knocked > 0;
    showBanner(call.banner, '', good ? 'good' : 'warn');
    let clearSpoken = !fortCleared || worldFort;
    speak(call.speech, () => (clearSpoken = true));
    const thisTurn = turn;
    if (fortCleared) {
      phase = 'clear';
      const next = nextFort(fortIndex);
      session.recordGameRung(reachedAfter(session.gameRung(REACHED), fortIndex, next), REACHED);
      session.recordGameRung(next);
      if (worldFort) {
        // The Goblin King is down: the world is cleared and the run is over; the next visit opens
        // on the next world.
        sfx.bigCheer();
        if (isFinalFort(fortIndex)) {
          // The grand finish: a firework show over the fort, then the results for the whole run.
          fireworks.start();
          after(
            FIREWORK_SECONDS,
            () => turn === thisTurn && finishRound(finalOutcomeLine(feed.correct)),
          );
          return;
        }
        after(3, () => turn === thisTurn && finishRound(outcomeLine(worldName, feed.correct)));
        return;
      }
      sfx.cheer();
      after(1.8, () => {
        if (turn !== thisTurn) return;
        // The next fort grows into place; a new world swaps its scenery under a white fade.
        banner.hidden = true;
        physics.removeRock();
        hideRock();
        const worldChanged = worldOf(next) !== worldOf(fortIndex) && devWorld() === null;
        buildFort(next, true);
        goTo(FORT_A, 0.4);
        let t = 0;
        if (worldChanged) {
          fade.classList.add('on');
          after(0.4, () => {
            scenery.setWorld(themeOf(next));
            fade.classList.remove('on');
          });
          t = 0.8;
        }
        if (next === 0) {
          after(t, () => showBanner(loopBanner(WORLDS[worldOf(next)].name), '', 'good'));
          t += 1.4;
        }
        if (worldChanged && isWorldStart(next)) {
          // The world call waits for the clear call to finish (at most 3 s).
          const announce = (waited: number) => {
            if (turn !== thisTurn) return;
            if (clearSpoken || waited >= 3) announceWorld(worldOf(next));
            else after(0.2, () => announce(waited + 0.2));
          };
          after(t, () => announce(0));
          t += 1.8;
        }
        after(Math.max(t, 1.2), () => {
          if (turn !== thisTurn) return;
          goTo(HOME_Q, 1.0);
          startTurn();
        });
      });
      return;
    }
    after(1.4, () => {
      if (turn !== thisTurn) return;
      goTo(HOME_Q, 0.8);
      startTurn();
    });
  };

  const finishRound = (outcome: string) => {
    hideFactMap();
    tapFlow.disarm();
    phase = 'done';
    clockRunning = false;
    setPlayVisible(false);
    hideRock();
    const stars = starsFor(feed.correct, feed.answered);
    const newBest = session.recordStars(stars);
    if (stars === 3) sfx.cheer();
    speak(scoreSpeech(feed.correct, feed.answered));
    showResults({
      topicId: session.topic.id,
      steps: session.takeStepReport(),
      correct: feed.correct,
      total: feed.answered,
      stars,
      newBest,
      missed: feed.missed(),
      playerName: session.player?.name,
      outcome,
      playAgainLabel: 'Play again 🪨',
      onPlayAgain: startRound,
    });
  };

  // ---------- Input ----------
  /** After a miss, only the green answer moves on; any other answer is ignored. */
  const onAnswerTap = (index: number) => {
    if (tapFlow.armed) {
      if (tapFlow.tap(index)) afterReveal();
      return;
    }
    if (phase === 'question') answer(index);
  };
  pressAnswers(answers, onAnswerTap);
  hear.addEventListener('click', () => {
    unlockAudio();
    if (fact) speak(promptSpeech(fact));
  });
  // Keys 1-4 pick the answers in order.
  const onKey = (e: KeyboardEvent) => {
    const index = Number(e.key) - 1;
    if (!pause.isPaused && index >= 0 && index < ANSWER_COUNT) onAnswerTap(index);
  };
  window.addEventListener('keydown', onKey);

  // The drag works anywhere on the game container; the buttons sit above it.
  const unbindPointer = createPointerInput(container, {
    onDragStart: () => {
      if (phase !== 'fling' || !flingReady || pause.isPaused || devAim()) return;
      unlockAudio();
      dragging = true;
      hint.hidden = true;
    },
    onDrag: (state) => {
      if (!dragging) return;
      wind(aimFromDrag(state.totalDx, state.totalDy, viewW, viewH));
    },
    onDragEnd: (state) => {
      if (!dragging) return;
      dragging = false;
      const final = aimFromDrag(state.totalDx, state.totalDy, viewW, viewH);
      if (final) fire(final);
      else {
        wind(null);
        idleFor = 0;
      }
    },
  });

  // ---------- Loop ----------
  ctx.onUpdate((delta, elapsed) => {
    layout();
    tapFlow.update(delta);
    timers.update(delta);

    if (phase === 'question' && clockRunning) {
      clockLeft -= delta;
      setClock(clockLeft / clockTotal);
      const seconds = Math.ceil(clockLeft);
      if (seconds < lastTick && seconds > 0 && seconds <= 3) sfx.tick();
      lastTick = seconds;
      if (clockLeft <= 0) {
        clockRunning = false;
        chosen = -1;
        miss(true);
      }
    }

    physics.step(delta);
    for (const e of fortView.sync(physics)) {
      if (e.type === 'thud') sfx.thud();
      else if (e.type === 'iceBreak') sfx.crash();
      else if (e.type === 'glassBreak') {
        // A tinkly chime (at most one every 0.1 s in a cascade) and one Smash! banner per shot.
        if (elapsed - lastGlass >= 0.1) sfx.chime();
        lastGlass = elapsed;
        if (!smashShown) showBanner(SMASH_BANNER, '', 'good');
        smashShown = true;
      } else if (e.type === 'boulderRoll') {
        sfx.roll(1.2);
        if (!lookOutShown) showBanner(LOOK_OUT_BANNER, '', 'good');
        lookOutShown = true;
      } else if (e.type === 'portal') {
        sfx.zap();
        const pair = playedFort.portals?.[e.pair];
        if (pair) {
          const other = e.from === 'a' ? 'b' : 'a';
          portalView.flash(e.x, e.y, e.from);
          portalView.flash(FORT_X + pair[other].x, pair[other].y, other);
        }
        if (!whooshShown) showBanner(WHOOSH_BANNER, '', 'good');
        whooshShown = true;
      } else if (e.type === 'blast') sfx.boom();
      else if (e.type === 'jellyBoing') sfx.boing();
      else if (e.type === 'padBoing') {
        sfx.boing();
        showBanner(BOING_BANNER, '', 'good');
      } else if (e.type === 'ropeSnap') {
        sfx.slap();
        showBanner(SNAP_BANNER, '', 'good');
      } else if (e.type === 'balloonPop') {
        sfx.zap();
        showBanner(POP_BANNER, '', 'good');
      } else if (e.type === 'helmetOff') {
        sfx.bat();
        showBanner(HELMET_OFF_BANNER, '', 'good');
      } else if (e.type === 'shieldBlock') {
        sfx.bat();
        showBanner(BLOCKED_BANNER, '', 'good');
      } else if (e.type === 'kingHit') {
        sfx.bat();
        if (e.hitsLeft > 0) showBanner(KING_WOBBLE_BANNER, '', 'good');
      } else if (e.type === 'goblinOut') {
        sfx.boing();
        alive = Math.max(0, alive - 1);
        renderChips();
      }
    }
    pendulumView.sync(pendulumApi.poses());
    for (const snap of pendulumApi.takeSnaps()) {
      sfx.slap();
      showBanner(SNAP_BANNER, '', 'good');
      fortView.fray(snap.x, snap.y);
    }
    fortView.update(delta, elapsed);
    zoneView.update(delta, elapsed);
    portalView.update(delta, elapsed);
    beltView.update(delta, elapsed);
    catapult.update(delta);
    scenery.update(delta, elapsed);
    fireworks.update(delta);

    // The rock rides in the bucket until it is thrown, then follows its body.
    const rock = launched ? physics.rock() : null;
    const held = rockNow();
    if (rock) {
      held.visible = true;
      held.position.set(rock.x, rock.y, 0);
      held.rotation.z = rock.angle;
      // A tiny sparkle puff the first time the rock goes into each low gravity zone in a shot.
      playedFort.zones?.forEach((z, i) => {
        if (!zonesPuffed.has(i) && inZone(z, rock.x, rock.y)) {
          zonesPuffed.add(i);
          zoneView.puff(rock.x, rock.y);
        }
      });
      // The Mega Boulder's first impact: a big dust puff and a boom.
      if (firedMega && !megaLanded && (physics.touchedFort || rock.y <= MEGA_R + 0.1)) {
        megaLanded = true;
        sfx.boom();
        megaRock.puff(rock.x, Math.max(rock.y - MEGA_R * 0.5, 0.4));
      }
    } else if (phase === 'fling' || (phase === 'flight' && !launched)) {
      const b = catapult.bucket();
      held.visible = true;
      held.position.set(b.x, b.y, 0);
      held.rotation.z = 0;
    } else if (launched && phase === 'flight') {
      hideRock();
    }
    megaRock.update(delta, elapsed, rock && firedMega && !megaLanded ? rock : null);

    if (phase === 'flight' && launched) {
      if (physics.settled() || physics.time > SETTLE_MAX) onSettled();
    }

    // Camera.
    if (following && launched) {
      const r = physics.rock();
      const s = r
        ? Math.min(1, Math.max(0, (r.x - LAUNCH_POINT.x) / (FORT_X - 3 - LAUNCH_POINT.x)))
        : 1;
      cur = lerpView(viewOf(HOME_A), viewOf(FORT_A), s);
    } else if (tweenT < 1) {
      tweenT = Math.min(1, tweenT + delta / tweenDur);
      cur = lerpView(from, viewOf(goal), tweenT);
    } else {
      cur = viewOf(goal);
    }
    camera.position.set(cur.x, cur.y, cur.distance);
    camera.updateMatrixWorld();

    // The arc's dots stay about the same size on screen whatever the camera distance.
    const dotR =
      (4 * 2 * cur.distance * Math.tan((CAMERA_FOV / 2) * (Math.PI / 180))) / Math.max(viewH, 1);
    dots.forEach((d) => d.scale.setScalar(dotR));

    // The hint after a pause without a drag.
    if (phase === 'fling' && flingReady && !dragging && !aim) {
      idleFor += delta;
      if (idleFor >= HINT_AFTER && hint.hidden) hint.hidden = false;
    }
    if (!hint.hidden) {
      const base = project(0, 0);
      const w = hint.offsetWidth;
      hint.style.left = `${Math.max(8, Math.min(viewW - w - 8, base.x - w / 2 - 20))}px`;
      hint.style.top = `${Math.min(viewH - hint.offsetHeight - 8, base.y + 12)}px`;
    }
  });

  layout();
  setPlayVisible(false);
  ctx.start();
  startRound();

  window.addEventListener('pagehide', () => {
    stopSpeaking();
    window.removeEventListener('keydown', onKey);
    unbindPointer();
    tapFlow.dispose();
    pause.dispose();
    mute.dispose();
    fortView.dispose();
    zoneView.dispose();
    portalView.dispose();
    beltView.dispose();
    pendulumView.dispose();
    megaRock.dispose();
    fireworks.dispose();
    ctx.dispose();
  });
}

const session = startGameSession(GAME_ID);
if (session) run(session);
else location.replace(menuUrl());
