import './style.css';
import { Mesh, MeshBasicMaterial, SphereGeometry, Vector3 } from 'three';
import { fillAnswers, lockAnswers, pressAnswers } from '../../shared/answers';
import { sfx, speak, stopSpeaking, unlockAudio } from '../../shared/audio';
import { createPointerInput } from '../../shared/input';
import { useOwnHearButton } from '../../shared/listen';
import { hideFactMap, showFactMap } from '../../shared/maps';
import { showPreview } from '../../shared/preview';
import { showResults } from '../../shared/results';
import { createRound, scoreSpeech, starsFor, type Round } from '../../shared/round';
import { createScene } from '../../shared/scene';
import { startGameSession, type GameSession } from '../../shared/session';
import { createTapFlow } from '../../shared/tapflow';
import { createTimers } from '../../shared/timers';
import { answerOptions, promptSpeech, type Fact } from '../../shared/topics';
import { createBackButton, createMuteButton, createPauseOverlay, menuUrl } from '../../shared/ui';
import { createFortView, createRock } from './blocks';
import { createCatapult } from './catapult';
import { devAim, devCleared, devFling, devFort, devJeer, devShot } from './dev';
import { FORT_X, FORTS, type Fort } from './forts';
import { createPhysics, SETTLE_MAX } from './physics';
import {
  aimFromDrag,
  callFor,
  LAUNCH_POINT,
  nextFort,
  outcomeLine,
  PREVIEW_DOTS,
  previewPath,
  type Aim,
} from './rules';
import { buildScenery } from './scenery';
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
  const rockMesh = createRock();
  rockMesh.visible = false;
  scene.add(rockMesh);
  const physics = createPhysics();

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
  const rocksBar = el('div', 'gs-rocks', row);
  rocksBar.setAttribute('aria-hidden', 'true');
  const chips = el('div', 'gs-chips', row);
  const goblinChip = el('div', 'gs-chip', chips);
  const scoreChip = el('div', 'gs-chip', chips);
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
  let round: Round = createRound([]);
  let fact: Fact | undefined;
  let options: string[] = [];
  let chosen = -1;
  let turn = 0;
  let score = 0;
  let fortsCleared = 0;
  let fortIndex = 0;
  let fort: Fort = FORTS[0];
  let clockLeft = 0;
  let clockTotal = 1;
  let clockRunning = false;
  let lastTick = 0;
  // The dev hooks that only act once.
  let devFlingPending = devFling();
  let devJeerPending = devJeer();
  let devClearedPending = devCleared();

  // Fling state.
  let flingReady = false;
  let aim: Aim | null = null;
  let dragging = false;
  let idleFor = 0;
  let launched = false;
  let aliveBefore = 0;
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

  const renderRocks = () => {
    const items = Array.from({ length: round.length }, (_, i) => {
      const dot = document.createElement('span');
      const result = round.results[i];
      dot.className = `gs-rock${result === true ? ' goal' : result === false ? ' miss' : ''}`;
      if (i === round.played && phase !== 'done' && phase !== 'preview')
        dot.classList.add('current');
      return dot;
    });
    rocksBar.replaceChildren(...items);
  };

  const renderChips = () => {
    goblinChip.textContent = `👺 ${alive} left`;
    scoreChip.textContent = `⭐ ${score}`;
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
    const spec = devClearedPending ? { ...fort, goblins: [] } : fort;
    devClearedPending = false;
    physics.build(spec);
    fortView.build(spec, popIn);
    alive = spec.goblins.length;
    renderChips();
  };

  // ---------- Round flow ----------
  const startRound = () => {
    tapFlow.disarm();
    timers.clear();
    turn++;
    const facts = session.chooseFacts();
    round = createRound(facts);
    score = 0;
    fortsCleared = 0;
    options = [];
    fact = undefined;
    phase = 'preview';
    flingReady = false;
    following = false;
    clockRunning = false;
    setPlayVisible(false);
    physics.removeRock();
    rockMesh.visible = false;
    showArc(null);
    catapult.setWind(0);
    catapult.setGlow(false);
    buildFort(devFort() ?? nextFort(null), false);
    goTo(FORT_Q, 0);
    renderRocks();
    showPreview({
      topic: session.topic,
      facts,
      onDone: () => {
        phase = 'intro';
        const thisTurn = turn;
        // Hold on the fort for a moment, then pan home to the catapult.
        after(0.6, () => {
          if (turn !== thisTurn) return;
          setPlayVisible(true);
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
    rockMesh.visible = false;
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

    fact = round.current();
    if (!fact) {
      finishRound();
      return;
    }
    const current = fact;
    options = answerOptions(session.topic, current, ANSWER_COUNT);
    chosen = -1;
    fillAnswers(answers, options, 'gs-answer');
    problemText.textContent = current.prompt;
    showFactMap(current);
    setPlayVisible(true);
    phase = 'question';
    renderRocks();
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
    round.record(true);
    renderRocks();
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
    round.record(false);
    renderRocks();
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
    if (round.done) {
      finishRound();
      return;
    }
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
    goTo(HOME_A, 0.5);
    rockMesh.visible = true;
    catapult.setGlow(true);
    const held = devAim();
    if (held) {
      // Dev: hold the catapult wound to this aim with its arc shown.
      aim = held;
      catapult.setWind(held.power);
      showArc(held);
    }
    const shot = devShot();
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
    const thisTurn = turn;
    after(LAUNCH_DELAY, () => {
      if (turn !== thisTurn || phase !== 'flight') return;
      physics.launch(shot);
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
    score += knocked;
    renderChips();
    const fortCleared = alive === 0;
    const call = callFor({
      knocked,
      touchedFort: physics.touchedFort,
      fortCleared,
      moreToCome: !round.done,
    });
    const good = fortCleared || knocked > 0;
    showBanner(call.banner, '', good ? 'good' : 'warn');
    speak(call.speech);
    const thisTurn = turn;
    if (fortCleared) {
      phase = 'clear';
      sfx.cheer();
      fortsCleared++;
      after(1.8, () => {
        if (turn !== thisTurn) return;
        if (round.done) {
          finishRound();
          return;
        }
        // The next, bigger fort grows into place; hold on it, then pan home.
        banner.hidden = true;
        physics.removeRock();
        rockMesh.visible = false;
        buildFort(nextFort(fortIndex), true);
        goTo(FORT_A, 0.4);
        after(1.2, () => {
          if (turn !== thisTurn) return;
          goTo(HOME_Q, 1.0);
          startTurn();
        });
      });
      return;
    }
    after(1.4, () => {
      if (turn !== thisTurn) return;
      if (round.done) {
        finishRound();
        return;
      }
      goTo(HOME_Q, 0.8);
      startTurn();
    });
  };

  const finishRound = () => {
    hideFactMap();
    tapFlow.disarm();
    phase = 'done';
    clockRunning = false;
    setPlayVisible(false);
    rockMesh.visible = false;
    const stars = starsFor(round.correct, round.length);
    session.recordStars(stars);
    const newHighScore = session.recordScore(score);
    if (stars === 3 || newHighScore) sfx.cheer();
    speak(scoreSpeech(round.correct, round.length));
    showResults({
      topicId: session.topic.id,
      steps: session.takeStepReport(),
      correct: round.correct,
      total: round.length,
      stars,
      newBest: false,
      missed: round.missed(),
      playerName: session.player?.name,
      score,
      highScore: session.highScore(),
      newHighScore,
      outcome: outcomeLine(score, fortsCleared),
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
      else {
        sfx.boing();
        alive = Math.max(0, alive - 1);
        renderChips();
      }
    }
    fortView.update(delta, elapsed);
    catapult.update(delta);
    scenery.update(delta, elapsed);

    // The rock rides in the bucket until it is thrown, then follows its body.
    const rock = launched ? physics.rock() : null;
    if (rock) {
      rockMesh.visible = true;
      rockMesh.position.set(rock.x, rock.y, 0);
      rockMesh.rotation.z = rock.angle;
    } else if (phase === 'fling' || (phase === 'flight' && !launched)) {
      const b = catapult.bucket();
      rockMesh.visible = true;
      rockMesh.position.set(b.x, b.y, 0);
      rockMesh.rotation.z = 0;
    } else if (launched && phase === 'flight') {
      rockMesh.visible = false;
    }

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
    ctx.dispose();
  });
}

const session = startGameSession(GAME_ID);
if (session) run(session);
else location.replace(menuUrl());
