import './style.css';
import {
  NeutralToneMapping,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  MathUtils,
  Matrix4,
  PCFSoftShadowMap,
  PMREMGenerator,
  Raycaster,
  Vector2,
  type Material,
  type Mesh,
  type Texture,
  Vector3,
  type Object3D,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from 'three';
import { CSM } from 'three/addons/csm/CSM.js';
import { pressAnswers } from '../../shared/answers';
import {
  preloadGolfSounds,
  scheduleClick,
  sfx,
  speak,
  stopSpeaking,
  unlockAudio,
} from '../../shared/audio';
import { createFactFeed, type FactFeed } from '../../shared/feed';
import { createPointerInput, onPress } from '../../shared/input';
import { showPreview } from '../../shared/preview';
import { showResults } from '../../shared/results';
import { DANCE_SECONDS, yawToward } from '../../shared/dances';
import { chooseDance } from '../../shared/dances/dev';
import { starsFor } from '../../shared/round';
import { createProgressBar, type ProgressBar } from '../../shared/assets';
import { createScene, MAX_DELTA } from '../../shared/scene';
import { startGameSession, type GameSession } from '../../shared/session';
import { createTapFlow } from '../../shared/tapflow';
import { createTimers } from '../../shared/timers';
import { answerOptions, promptSpeech, type Fact } from '../../shared/topics';
import { createBackButton, createMuteButton, createPauseOverlay, menuUrl } from '../../shared/ui';
import { hideFactMap, showFactMap } from '../../shared/maps';
import { BALL_R, createBall, flightPoint, flightSeconds } from './ball';
import { CHEER_AFTER_CUP, CUP_SOUND_DELAY, strikeSound } from './sounds';
import { createTravel, type Travel } from './travel';
import { HOLES, holeYards, surfaceAt, type Hole } from './course';
import { COURSES, holesOf, slotOf, type Course, type CourseId } from './courses';
import { showCoursePicker } from './picker';
import {
  devBigMap,
  devCam,
  devClubPlan,
  devGfx,
  devImpostorAtlas,
  showAtlas,
  devHoleState,
  devHolesOk,
  devIntroAt,
  devOverview,
  devPlace,
  devQuality,
  devShadows,
  devTrees,
  devSide,
  devSplashAt,
  devStrike,
  devTap,
  devTop,
  devSkipIntro,
  devStart,
  devSwing,
  devSweep,
  devTarget,
  type DevCam,
  devWinDance,
} from './dev';
import { createCaddie } from './caddie';
import { createSplash, type Splash } from './splash';
import { DROP_FALL, DROP_GLIDE, penaltyDropY, SPLASH_HOLD, splashScale } from './splash-motion';
import { bakeImpostors, type ImpostorAtlas } from './impostor';
import { createGolfer, type GolfMove } from './golfer';
import { createArrow } from './arrow';
import { createBackdrop } from './backdrop';
import { createGuide } from './guide';
import { buildHole, CUP_AID_RANGE, SKY, type HoleScene } from './hole';
import { createSky, type Sky } from './sky';
import { nextFrame, takeLoading } from './loading';
import { disposeForeAssets, loadForeAssets, NO_ASSETS, type ForeAssets } from './assets';
import { FALLBACK_LOOK, litTree, useCascadedLightChunk, type Look } from './ground';
import { createBlades } from './grass';
import { createPost, type Post } from './post';
import { adaptGfx, gfxSettings, pickGfx, sunSetup, type DeviceInfo, type Gfx } from './quality';
import { POND_DEPTH, standY, surfaceY } from './terrain';
import { createHud, SURFACE_NAMES, type Bands, type CardCell } from './hud';
import {
  afterShot,
  callKindFor,
  holeCall,
  BACK_NINE_SPEECH,
  holeIntro,
  holeOver,
  holeScore,
  LAST_HOLE_SPEECH,
  NEW_BEST_SPEECH,
  nameFor,
  reactionFor,
  pillFor,
  relFromStored,
  relText,
  ROUND_OVER_SPEECH,
  roundOutcome,
  shotCall,
  tapWord,
  startHole,
  storedFor,
  totalVsPar,
  type HoleState,
} from './rules';
import {
  AIM_STEP,
  clampTarget,
  DIST_STEP,
  finishShot,
  isPutt,
  planShot,
  predictRest,
  PUTT_DIST_STEP,
  reachFor,
  aimSwingFor,
  arrowAngle,
  arrowSweep,
  isDeadStraight,
  nextPass,
  passTime,
  SWEEP_QUICK,
  mishit,
  strikeShot,
  suggestTarget,
  type Outcome,
  type Plan,
  type Result,
  type XZ,
} from './shot';
import { timingFor } from './swing';
import {
  aimView,
  centreShift,
  centreShiftX,
  followView,
  introView,
  landView,
  overView,
  placeView,
  splashView,
  type CamView,
  type Vec,
} from './views';

const GAME_ID = 'fore';

/** Seconds the hole is shown from above before the golfer is lined up. */
const INTRO_FOR = 2.6;
/** The flyover sweeps from the tee to the green over this many seconds of the intro. */
const SWEEP_FOR = 2.4;
/** Seconds the shot call stays up, and the hole call. */
const SHOT_HOLD = 1.2;
const HOLE_HOLD = 2.0;
/** Seconds the big scorecard stays up before the results. */
const FINAL_FOR = 3.0;
const PILL_FOR = 1.6;
/** The question and answers go this long after the answer. */
const HIDE_QUESTION_AFTER = 0.5;
/** The camera's move to the aim view as the arrow opens, seconds. */
const ARROW_VIEW_MOVE = 0.35;
/** How long after the camera settles the course is frozen behind the arrow, seconds. */
const FREEZE_AFTER = 0.1;
/** How far ahead the arrow's clicks are booked on the audio clock, ms. */
const CLICK_AHEAD_MS = 250;
/** Seconds after a result is ready before a tap skips ahead. */
const SKIP_RESULT_AFTER = 0.6;
/** A tap cuts the hole flyover short once it has been running this long (not by a double tap). */
const SKIP_INTRO_AFTER = 0.3;
/** A tap in flight lands the ball once it has been flying this long. */
const FAST_AFTER = 0.3;
/** A holed ball takes this long to drop out of sight in the cup, seconds. */
const HOLE_DROP_FOR = 0.15;

type Phase =
  | 'preview'
  | 'intro'
  | 'aim'
  | 'ask'
  | 'reveal'
  | 'arrow'
  | 'swing'
  | 'flight'
  | 'landed'
  | 'result'
  | 'holecall'
  | 'over'
  | 'done';

type ViewKind = 'intro' | 'aim' | 'place' | 'ask' | 'follow' | 'land' | 'splash';

const lerpVec = (a: Vec, b: Vec, t: number): Vec => ({
  x: MathUtils.lerp(a.x, b.x, t),
  y: MathUtils.lerp(a.y, b.y, t),
  z: MathUtils.lerp(a.z, b.z, t),
});

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** localStorage key for the quality tier a slow device was stepped down to. */
const GFX_KEY = 'fore.gfx';

function readSavedGfx(): Gfx | null {
  try {
    const saved = localStorage.getItem(GFX_KEY);
    return saved === 'low' || saved === 'medium' || saved === 'high' ? saved : null;
  } catch {
    return null;
  }
}

function saveGfx(gfx: Gfx): void {
  try {
    localStorage.setItem(GFX_KEY, gfx);
  } catch {
    // Private mode or blocked storage: the tier is just picked again next time.
  }
}

/** What the picker needs to know about this device. */
function deviceInfo(renderer: WebGLRenderer): DeviceInfo {
  let gpu = '';
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '');
  } catch {
    gpu = '';
  }
  return {
    gpu,
    cores: navigator.hardwareConcurrency ?? 0,
    minSide: Math.min(window.screen.width, window.screen.height),
    mobile: /Android|iPhone|iPad|Mobile/.test(navigator.userAgent) || navigator.maxTouchPoints > 1,
  };
}

/** Neutral tone mapping keeps the greens (AgX turned every lawn grey); a little under 1 keeps the sunlit grass from clipping. */
const EXPOSURE = 0.75;
/** The sun's intensity (the cascaded map's lights add up to the same). */
const SUN_PLAIN = 3.2;

/** Frames of the first aim that are timed to decide whether to step the quality down. */
const SAMPLE_FRAMES = 120;

function run(session: GameSession): void {
  const container = document.getElementById('game');
  if (!container) throw new Error('Missing #game container');

  // ---------- Scene ----------
  const ctx = createScene(container, { fov: 40, near: 0.5, far: 900 });
  const { scene, camera, renderer } = ctx;
  scene.background = new Color(SKY);
  scene.fog = new Fog(SKY, 260, 1500);
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = EXPOSURE;

  // Quality: the dev address, else the tier saved after a slow run, else a guess from the device.
  const forcedGfx = devGfx();
  let gfx: Gfx = forcedGfx ?? readSavedGfx() ?? pickGfx(deviceInfo(renderer));
  const farTrees = devTrees();
  const settingsFor = (g: Gfx) => {
    const base = gfxSettings(g);
    return farTrees ? { ...base, farTrees } : base;
  };
  let settings = settingsFor(gfx);
  // The shadow map is fixed for the page (a step down changes the rest at the next hole).
  const pageSettings = settings;
  const shadows = devShadows() && settings.shadows !== 'none';
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = PCFSoftShadowMap;

  // Light: the sun (its direction is fixed once the sky picture is read) and, on the high tier,
  // its cascaded shadow map. Without the picture a faint hemisphere light fills the shade.
  const sunDir = new Vector3(...sunSetup(null).dir);
  const sun = new DirectionalLight(0xfff1dc, SUN_PLAIN);
  const single = shadows && pageSettings.shadows === 'single';
  let csm: CSM | null = null;
  if (shadows && pageSettings.shadows === 'cascaded') {
    csm = new CSM({
      camera,
      parent: scene,
      cascades: pageSettings.cascades,
      maxFar: pageSettings.shadowFar,
      shadowMapSize: pageSettings.shadowSize,
      shadowBias: -0.0003,
      lightDirection: sunDir.clone().negate(),
      lightIntensity: 3.2,
    });
    csm.lights.forEach((l) => {
      l.color.set(0xfff1dc);
      l.shadow.normalBias = 0.02;
    });
  } else {
    scene.add(sun, sun.target);
    if (single) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(pageSettings.shadowSize, pageSettings.shadowSize);
      const box = sun.shadow.camera;
      box.left = box.bottom = -30;
      box.right = box.top = 30;
      box.near = 1;
      box.far = 220;
      sun.shadow.bias = -0.0003;
      sun.shadow.normalBias = 0.02;
    }
  }
  // One lights chunk on every tier, so medium and low colour like high (see the function).
  const restoreLights = useCascadedLightChunk();
  let fill: HemisphereLight | null = null;
  let envTarget: WebGLRenderTarget | null = null;
  let sky: Sky | null = null;
  let assets: ForeAssets = NO_ASSETS;
  /** The far trees' baked pictures: made once behind the loading screen, kept on a tier change. */
  let impostors: ImpostorAtlas | null = null;
  /** What a hole is built with: the tier, the pictures, the shadow map. */
  const makeLook = (): Look => ({
    settings,
    assets,
    csm,
    sun: sunDir,
    shadows,
    impostors,
  });
  let look: Look = FALLBACK_LOOK;

  // The aids and the tracer are brighter when a tone-mapping post pass follows.
  const glow = settings.post ? 1.5 : 1;
  const ball = createBall(glow);
  scene.add(ball.object, ball.world);
  // In the scene from the start so `warmUp` compiles it; rebuilt for a lower tier.
  let splash: Splash = createSplash(gfx);
  scene.add(splash.object);
  const guide = createGuide(glow);
  scene.add(guide.object);
  const arrow = createArrow(glow);
  scene.add(arrow.group);
  // Close grass blades round the ball, regrown for each shot (laid out on a worker, started as
  // soon as the next lie is known, so landing never stalls the camera).
  const blades = createBlades(settings.blades, HOLES);
  scene.add(blades.object);
  let bladeKey = '';
  const bladeSeed = (index: number, at: XZ) =>
    index * 7919 + Math.round(at.x * 100) * 31 + Math.round(at.z * 100);
  const prepareBlades = (index: number, at: XZ) =>
    blades.prepare(index, at, bladeSeed(index, at), settings.blades);
  const growBlades = () => {
    const key = `${holeIndex}:${hstate.at.x.toFixed(2)},${hstate.at.z.toFixed(2)}:${settings.blades}`;
    if (key === bladeKey) return;
    bladeKey = key;
    blades.rebuild(holeIndex, hstate.at, bladeSeed(holeIndex, hstate.at), settings.blades);
  };
  const golfer = createGolfer();
  scene.add(golfer.root);
  const caddie = createCaddie();
  scene.add(caddie.root);
  // Real shadows from the people; the round blob under them is the fallback with shadows off.
  for (const root of [golfer.root, caddie.root]) {
    root.traverse((o: Object3D) => {
      if (o.name === 'blob') o.visible = !shadows;
      else if ((o as { isMesh?: boolean }).isMesh) o.castShadow = shadows;
    });
  }
  litTree(csm, scene);

  // The effects chain (medium and high): the pass settings follow the tier, so a step down
  // rebuilds it at once.
  let post: Post | null = null;
  let frameDelta = 0.016;
  const sizeRenderer = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, settings.pixelRatio));
    const buffer = renderer.getDrawingBufferSize(new Vector2());
    ball.setResolution(buffer.x, buffer.y);
    post?.setSize(w, h);
  };
  const buildPost = () => {
    post?.dispose();
    post = null;
    sizeRenderer();
    if (!settings.post) return;
    post = createPost(
      renderer,
      scene,
      camera,
      settings,
      Math.max(container.clientWidth, 1),
      Math.max(container.clientHeight, 1),
    );
  };
  /** The whole course, through the effects chain when there is one. */
  const fullRender = () => {
    if (post) post.render(frameDelta);
    else renderer.render(scene, camera);
  };
  const backdrop = createBackdrop(renderer);
  /**
   * While the arrow sweeps over a still course, one full frame (arrow hidden) is held as a picture
   * and each frame draws only that picture and the arrow.
   */
  const renderFrame = () => {
    if (!freezeFrames) {
      fullRender();
      return;
    }
    if (!backdrop.ready) {
      arrow.setVisible(false);
      fullRender();
      backdrop.capture();
      arrow.setVisible(true);
    }
    backdrop.draw(arrow.group, camera);
  };
  ctx.setRender(renderFrame);
  buildPost();
  // After the shared scene's own resize, so this tier's pixel ratio wins.
  /** The container may have a new size: the loop's `layout` reads it again. */
  let sizeDirty = true;
  const onResize = () => {
    sizeDirty = true;
    sizeRenderer();
  };
  const resizeWatcher = new ResizeObserver(onResize);
  resizeWatcher.observe(container);
  window.addEventListener('orientationchange', onResize);

  // Everything the loaded pictures change: the sky and what it lights, the fog, the look.
  let assetsReady = false;
  let bar: ProgressBar | null = null;
  let afterAssets: (() => void) | null = null;
  const applyAssets = (loaded: ForeAssets) => {
    assets = loaded;
    const picture = loaded.sky;
    const { dir, yaw } = sunSetup(picture?.sun ?? null);
    sunDir.set(...dir);
    csm?.lightDirection.copy(sunDir).negate();
    if (picture) {
      const pmrem = new PMREMGenerator(renderer);
      envTarget = pmrem.fromEquirectangular(picture.hdr);
      pmrem.dispose();
      scene.environment = envTarget.texture;
      scene.environmentIntensity = 1;
      scene.environmentRotation.set(0, yaw, 0);
      const [r, g, b] = picture.horizon;
      // A bright haze: the exposure takes a quarter off, so the colour is lifted to match.
      scene.fog = new Fog(
        new Color().setRGB(
          Math.min(r / EXPOSURE, 1),
          Math.min(g / EXPOSURE, 1),
          Math.min(b / EXPOSURE, 1),
        ),
        260,
        1500,
      );
      scene.background = scene.fog.color;
    } else {
      fill = new HemisphereLight(0xdff0ff, 0x5e8a46, 0.4);
      scene.add(fill);
    }
    sky = createSky(picture, yaw, scene.fog ? (scene.fog as Fog).color : undefined, sunDir);
    scene.add(sky.object);
    look = makeLook();
    // The realistic people take over from the rig, which keeps driving them (and falls back to
    // being seen if the models did not load).
    golfer.setModel(loaded.people, shadows);
    caddie.setModel(loaded.people, shadows);
    litTree(csm, golfer.root);
    litTree(csm, caddie.root);
    assetsReady = true;
    bar?.remove();
    bar = null;
    afterAssets?.();
    afterAssets = null;
  };
  // The loading screen covers the first half of its bar with the pictures, then `warmUp` builds
  // the holes and compiles the shaders under the rest.
  const loading = takeLoading();
  const assetsLoaded = loadForeAssets(
    Math.min(8, renderer.capabilities.getMaxAnisotropy()),
    (f) => {
      bar?.update(f);
      loading.progress(f * 0.5);
    },
  )
    .then(applyAssets)
    .catch(() => applyAssets(NO_ASSETS));
  const whenAssets = (go: () => void) => {
    if (assetsReady) {
      go();
      return;
    }
    bar ??= createProgressBar(document.body);
    afterAssets = go;
  };
  // Timing the first aim decides whether a slow device steps down a tier.
  const samples: number[] = [];
  /** Whether frames are being timed: never with a forced tier, nor between a step down and the next hole. */
  let sampling = forcedGfx === null;
  /**
   * Every hole is built once, behind the loading screen, and kept: only one is shown. A step down
   * in quality changes the look, so the kept holes go and are built again as they are reached.
   */
  const holeScenes = new Map<number, HoleScene>();
  let holesLook: Look | null = null;
  let holeScene: HoleScene | null = null;
  const sceneForHole = (index: number): HoleScene => {
    if (holesLook !== look) {
      // The hole in play stays until the next one replaces it (see `startHoleAt`).
      holeScenes.forEach((h) => h !== holeScene && h.dispose());
      holeScenes.clear();
      holesLook = look;
    }
    let built = holeScenes.get(index);
    if (!built) {
      built = buildHole(HOLES[index], look);
      built.object.visible = false;
      scene.add(built.object);
      holeScenes.set(index, built);
    }
    return built;
  };
  /** Every material picture under `root`, to upload ahead of its first frame. */
  const mapsIn = (root: Object3D): Set<Texture> => {
    const textures = new Set<Texture>();
    root.traverse((o) => {
      const material = (o as Mesh).material as Material | Material[] | undefined;
      for (const m of [material ?? []].flat()) {
        const map = (m as { map?: Texture | null }).map;
        if (map) textures.add(map);
      }
    });
    return textures;
  };
  /**
   * The next hole of the round is built (and compiled out of the scene) on every hole call; after
   * a step down in quality the holes are built again at the new tier as they are reached. It is built (and its shaders compiled, out of the scene) while the hole call shows,
   * so the next tee does not stall on it.
   */
  const prebuildNext = () => {
    const next = holeIndex + 1;
    if (next > course.last || (holesLook === look && holeScenes.has(next))) return;
    after(0.3, () => {
      if (disposed || holeIndex + 1 !== next || phase !== 'holecall') return;
      const built = sceneForHole(next);
      built.object.removeFromParent();
      built.object.visible = true;
      mapsIn(built.object).forEach((t) => ctx.renderer.initTexture(t));
      ctx.renderer.compileAsync(built.object, camera, scene).catch(() => {
        // Compiled on its first frame instead.
      });
    });
  };

  // ---------- HUD ----------
  const hud = createHud();
  const tapFlow = createTapFlow();
  createBackButton();
  const mute = createMuteButton();
  const pause = createPauseOverlay({
    onPause: () => {
      ctx.stop();
      stopSpeaking();
      pauseArrow();
    },
    onResume: () => {
      resumeArrow();
      ctx.start();
    },
  });

  // ---------- State ----------
  let phase: Phase = 'preview';
  let feed: FactFeed = createFactFeed(() => session.chooseFacts());
  /** The course being played (the Front 9 until one is picked) and the last one picked. */
  let course: Course = COURSES[0];
  let lastPick: CourseId | null = null;
  let disposePicker: (() => void) | null = null;
  let bestAtStart = session.highScore(slotOf(course));
  let holeIndex = 0;
  let hole: Hole = HOLES[0];
  /** The ground's height under a point of this hole (below grade in a bunker). */
  /** The drawn ground (with the grass layer on top): everything rests on this. */
  const ground = (x: number, z: number) => surfaceY(hole, x, z);
  /** Where a person stands: no foot ever below the drawn ground. */
  const standGround = (x: number, z: number) => standY(hole, x, z);
  /** Puts the ball at rest (or in flight) at `p`, whose y is its height above the flat ground. */
  const putBall = (
    p: { x: number; y: number; z: number },
    lie?: Parameters<typeof ball.place>[1],
  ) => {
    const g = ground(p.x, p.z);
    ball.place({ x: p.x, y: p.y + g, z: p.z }, lie, g);
  };
  let hstate: HoleState = startHole(hole);
  let scores: number[] = [];
  /** Where the player wants the ring (the plan clamps it to the limits). */
  let ringWant: XZ = { ...hole.pin };
  /** A dev address's ring spot for the first shot. */
  let devWant: XZ | null = null;
  let plan: Plan = devClubPlan(planShot(hole, hstate.at, hstate.lie, ringWant), hstate.lie);
  /** Where a perfect shot with the plan comes to rest. */
  let restNow: Result = predictRest(hole, plan);
  /** A finger is down on the picture placing the ring; where it is (px). */
  let holding = false;
  let finger = { x: 0, y: 0 };
  const raycaster = new Raycaster();
  /** `?bigmap=1`: the big map opens once, with the first aim. */
  let bigPending = devBigMap();
  /** `?strike=`: played 1 s after the first aim view. */
  let strikePending = devStrike();
  /** `?win=dance`: the round-over ending at the first aim, and its dance held for ever. */
  let winPending = devWinDance();
  let devPending = true;
  let fact: Fact | undefined;
  let options: string[] = [];
  let chosen = -1;
  /** Ticks up for each shot, so late callbacks can tell they are stale. */
  let turn = 0;
  let speechToken = 0;
  let speechDone = false;
  let answerTime = 0;
  let clockTotal = 10;
  let lastTick = 0;
  let forcedQuality = devQuality();

  // The shot.
  let outcome: Outcome | null = null;
  let result: Result | null = null;
  let afterHole: HoleState = hstate;
  let missed = false;
  let swingAt = 0;
  let flightT = 0;
  let flightDur = 1;
  /** The outcome the ball is drawn flying (touching down inside the rough wall). */
  let flightOutcome: Outcome | null = null;
  /** How the ball gets there: the flight, the hops and the roll (not for a tree or the water). */
  let travel: Travel | null = null;
  let holeDropAt = -1;
  /** Where a holed ball dropped: on its own line, inside the cup. */
  let dropAt: XZ = { x: 0, z: 0 };
  let launched = false;
  /** The arrow is up and a tap hits (it opens HIDE_QUESTION_AFTER after a right answer). */
  let arrowReady = false;
  /**
   * The arrow runs on the real clock, not the frame clock: `performance.now()` when it started
   * (moved on by any pause), so a slow frame never slows it and a tap reads it at the tap's own time.
   */
  let arrowStartMs = 0;
  let arrowPausedMs = -1;
  /** This shot's sweep, seconds (from how long the answer took). */
  let arrowSweepS = SWEEP_QUICK;
  /** The clicks booked on the audio clock, and which pass over dead straight is booked next. */
  let clicks: { at: number; cancel: (() => void) | null }[] = [];
  let nextClick = 0;
  /** From this game time on the arrow is drawn over a frozen picture of the course. */
  let frozenAt = Infinity;
  /** Whether this frame draws the frozen picture and the arrow only. */
  let freezeFrames = false;
  let golfMove: GolfMove = 'address';
  let golfSince = 0;
  let splashAt = -1;
  /** When the dropped ball started falling after a splash (-1: none). */
  let penaltyDropAt = -1;

  // The result.
  let resultAt = 0;
  let speechOver = false;
  let holdOver = false;

  // Delayed actions run on game time so pausing freezes them too.
  let gameTime = 0;
  const timers = createTimers();
  const after = timers.after;

  // ---------- Layout and the camera ----------
  let viewW = 0;
  let viewH = 0;
  let bands: Bands = {
    aim: { top: 0, bottom: 0 },
    ask: { top: 0, bottom: 0 },
    play: { top: 0, bottom: 0 },
  };
  let goal: ViewKind = 'intro';
  let introAt = 0;
  const cur: CamView = {
    pos: { x: 0, y: 55, z: -45 },
    look: { x: 0, y: 0, z: 100 },
    fov: 50,
    shift: 0,
    shiftX: 0,
  };
  let from: CamView = { ...cur };
  let target: CamView = { ...cur };
  let moveT = 1;
  let moveDur = 0.5;
  const lookAtPoint = new Vector3();
  let ballPos = { x: 0, y: BALL_R, z: 0 };

  const golferAt = (): Vec => ({
    x: golfer.root.position.x,
    y: 0,
    z: golfer.root.position.z,
  });

  /** A dev camera 5 yd from the golfer at chest height, for checking the swing from each side. */
  const devCamView = (cam: DevCam): CamView => {
    const g = golfer.root.position;
    const chest = { x: -Math.cos(plan.dir), z: Math.sin(plan.dir) };
    const line = { x: Math.sin(plan.dir), z: Math.cos(plan.dir) };
    const ballAt = hstate.at;
    const eye = (x: number, z: number): Vec => ({ x, y: 1.2, z });
    const [pos, look]: [Vec, Vec] =
      cam === 'face'
        ? [eye(g.x + chest.x * 5, g.z + chest.z * 5), { x: g.x, y: 1, z: g.z }]
        : cam === 'dtl'
          ? [
              eye(ballAt.x - line.x * 5, ballAt.z - line.z * 5),
              { x: ballAt.x + line.x * 5, y: 0.9, z: ballAt.z + line.z * 5 },
            ]
          : [eye(g.x + line.x * 5, g.z + line.z * 5), { x: g.x, y: 1, z: g.z }];
    return {
      pos,
      look,
      fov: 40,
      shift: centreShift(viewH, bands.aim),
      shiftX: centreShiftX(viewW, bands.aim),
    };
  };

  /** Where the predicted rest is, for fitting the view (none when it holes out or hits a tree). */
  const restPoint = (): XZ | undefined =>
    restNow.kind === 'rest' && restNow.tree === undefined
      ? restNow.at
      : restNow.kind === 'water'
        ? restNow.splash
        : undefined;

  const buildView = (kind: ViewKind): CamView => {
    const dev = devCam();
    if (dev && kind !== 'intro') return devCamView(dev);
    switch (kind) {
      case 'intro':
        if (devOverview()) return overView(hole, viewW, viewH);
        return introView(
          hole,
          viewW,
          viewH,
          bands.play,
          devIntroAt() ?? (gameTime - introAt) / SWEEP_FOR,
        );
      case 'aim':
        return aimView(plan, hole, golferAt(), viewW, viewH, bands.aim, restPoint());
      case 'place':
        return placeView(plan, hole, golferAt(), viewW, viewH, bands.aim, reachFor(hstate.lie));
      case 'ask':
        return aimView(plan, hole, golferAt(), viewW, viewH, bands.ask, restPoint());
      case 'follow':
        return followView(ballPos, plan.dir, isPutt(plan), viewW, viewH, bands.play);
      case 'splash':
        return splashView(
          result?.kind === 'water' ? result.splash : afterHole.at,
          plan.dir,
          viewW,
          viewH,
          bands.play,
        );
      case 'land':
        return landView(
          { x: afterHole.at.x, y: 0, z: afterHole.at.z },
          plan.dir,
          viewW,
          viewH,
          bands.play,
        );
    }
  };

  /** Eases the camera to a view (or snaps there with 0 seconds). */
  const goTo = (kind: ViewKind, seconds: number) => {
    goal = kind;
    if (!viewW) return;
    from = {
      pos: { ...cur.pos },
      look: { ...cur.look },
      fov: cur.fov,
      shift: cur.shift,
      shiftX: cur.shiftX,
    };
    target = buildView(kind);
    moveT = seconds <= 0 ? 1 : 0;
    moveDur = seconds;
  };

  /** Re-aims the target of the view we are in (the aim moved) without restarting the ease. */
  const retarget = (seconds: number) => goTo(goal, seconds);

  /** Fits the view to the page; true when the size changed. */
  const layout = (force = false): boolean => {
    // Reading the size forces the browser to lay the page out: only after a resize (see
    // `resizeWatcher`), not every frame.
    if (!force && !sizeDirty) return false;
    sizeDirty = false;
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!force && w === viewW && h === viewH) return false;
    viewW = w;
    viewH = h;
    bands = hud.measureBands();
    camera.aspect = w / Math.max(h, 1);
    target = buildView(goal);
    from = target;
    moveT = 1;
    return true;
  };

  const applyCamera = () => {
    if (goal === 'follow' || goal === 'intro') target = buildView(goal);
    const e = moveT >= 1 ? 1 : ease(moveT);
    const a = moveT >= 1 ? target : from;
    cur.pos = lerpVec(a.pos, target.pos, e);
    cur.look = lerpVec(a.look, target.look, e);
    cur.fov = MathUtils.lerp(a.fov, target.fov, e);
    cur.shift = MathUtils.lerp(a.shift, target.shift, e);
    cur.shiftX = MathUtils.lerp(a.shiftX, target.shiftX, e);
    camera.fov = cur.fov;
    camera.setViewOffset(viewW, viewH, cur.shiftX, cur.shift, viewW, viewH);
    camera.updateProjectionMatrix();
    camera.position.set(cur.pos.x, cur.pos.y, cur.pos.z);
    lookAtPoint.set(cur.look.x, cur.look.y, cur.look.z);
    camera.lookAt(lookAtPoint);
    camera.updateMatrixWorld();
  };

  // ---------- Showing the game ----------
  /** The pars of the holes of the round, in order. */
  const roundPars = () => holesOf(course).map((i) => HOLES[i].par);
  /** One hole's cell: `scores` holds only the holes played this round. */
  const cellFor = (i: number): CardCell => {
    const at = i - course.first;
    return {
      n: i + 1,
      par: HOLES[i].par,
      strokes:
        at < 0
          ? null
          : at < scores.length
            ? scores[at]
            : i === holeIndex && hstate.strokes + hstate.penalties > 0
              ? hstate.strokes + hstate.penalties
              : null,
      current: i === holeIndex && scores.length <= at,
    };
  };
  const nineCells = (first: number): CardCell[] =>
    Array.from({ length: 9 }, (_, k) => cellFor(first + k));
  const renderCard = () => {
    // The strip shows the nine in play; a Full 18's back nine has an Out cell for the front.
    const first = holeIndex >= 9 ? 9 : 0;
    const out =
      course.id === 'full' && first === 9
        ? totalVsPar(scores.slice(0, 9), roundPars().slice(0, 9))
        : null;
    hud.renderCard(nineCells(first), totalVsPar(scores, roundPars()), out);
  };

  const setGolf = (move: GolfMove) => {
    golfMove = move;
    golfSince = gameTime;
  };

  const makePlan = (): Plan =>
    devClubPlan(planShot(hole, hstate.at, hstate.lie, ringWant), hstate.lie);

  const placeGolfer = () => {
    growBlades();
    golfer.setClub(plan.club);
    golfer.stand(hstate.at, plan.dir, plan.club.id, standGround);
    caddie.stand(golfer.root.position, plan.dir, standGround);
    // The flash ring around the cup shows on the green and when the pin is near.
    const toPin = Math.hypot(hole.pin.x - hstate.at.x, hole.pin.z - hstate.at.z);
    holeScene?.setCupAid(hstate.lie === 'green' || toPin <= CUP_AID_RANGE);
  };

  /** Plans the shot from the wanted ring spot and shows the ring, the chips and the maps. */
  const refreshAim = () => {
    plan = makePlan();
    ringWant = { ...plan.landing };
    const over = surfaceAt(hole, plan.landing.x, plan.landing.z);
    restNow = predictRest(hole, plan);
    const treeStop = restNow.kind === 'rest' && restNow.tree !== undefined;
    guide.update(plan, over, restNow, treeStop, ground);
    const putt = isPutt(plan);
    const toPin = Math.hypot(hole.pin.x - hstate.at.x, hole.pin.z - hstate.at.z);
    hud.renderChips(
      {
        club: `${putt ? 'Putter' : plan.club.name} · ${Math.round(plan.carry)} yd`,
        surface: SURFACE_NAMES[over],
        pin: `Pin ${Math.round(toPin)} yd`,
      },
      putt,
    );
    hud.renderMap(hole, hstate.at, { at: plan.landing, r: plan.ringR, over });
    if (hud.bigMapOpen) hud.showBigMap(hole, hstate.at, plan, restNow, hstate.lie);
    placeGolfer();
  };

  /** Puts the ring (as near as the limits allow) at `want`; the camera follows unless a finger holds it. */
  const moveRing = (want: XZ) => {
    if (phase !== 'aim') return;
    ringWant = want;
    refreshAim();
    if (goal === 'aim') retarget(0.15);
  };

  // ---------- Speech ----------
  const sayLines = (lines: string[], thisTurn: number, done: () => void) => {
    const token = ++speechToken;
    const say = (i: number) => {
      if (token !== speechToken || turn !== thisTurn) return;
      if (i >= lines.length) {
        done();
        return;
      }
      speak(lines[i], () => say(i + 1));
    };
    say(0);
  };

  // ---------- Starting a hole ----------
  const startHoleAt = (index: number) => {
    holeIndex = index;
    hole = HOLES[index];
    // Frames are judged afresh on each hole (after a step down, on the holes built at the new tier).
    samples.length = 0;
    sampling = forcedGfx === null;
    let previous = holeScene;
    holeScene = sceneForHole(index);
    if (previous && previous !== holeScene && ![...holeScenes.values()].includes(previous)) {
      previous.dispose();
    }
    // Only the hole in play stays in the scene: a hidden object still has its matrices worked
    // out every frame. Of the built holes only this one, the next and the two first holes (1 and
    // 10, built by `warmUp` for a new round) are kept; the rest are disposed.
    const keep = new Set([index, index + 1, 0, 9]);
    for (const [i, built] of holeScenes) {
      if (keep.has(i)) {
        if (built !== holeScene) built.object.removeFromParent();
      } else {
        if (built === previous) previous = null;
        built.dispose();
        holeScenes.delete(i);
      }
    }
    previous?.object.removeFromParent();
    holeScene.object.visible = true;
    scene.add(holeScene.object);
    caddie.dance(null);
    const first = devPending;
    hstate = first ? devHoleState(hole) : startHole(hole);
    devWant = first ? devTarget(hole, hstate) : null;
    ringWant = clampTarget(hole, hstate.at, hstate.lie, hole.pin);
    const skipIntro = first && devSkipIntro();
    devPending = false;
    const thisTurn = ++turn;
    timers.clear();
    tapFlow.disarm();
    hud.hideBanner();
    hud.hidePill();
    hud.showQuestion(false);
    hud.showControls(false);
    hud.showMap(false);
    guide.setVisible(false);
    plan = makePlan();
    placeGolfer();
    ball.setVisible(true);
    splash.update(null);
    penaltyDropAt = -1;
    putBall({ x: hstate.at.x, y: BALL_R, z: hstate.at.z }, hstate.lie);
    hud.renderMap(hole, hstate.at, null);
    renderCard();
    setGolf('address');
    ball.setAddress(false);
    if (skipIntro) {
      beginAim(0);
      return;
    }
    phase = 'intro';
    introAt = gameTime;
    goTo('intro', 0);
    hud.showBanner(
      `Hole ${index + 1}`,
      `Par ${hole.par} · ${holeYards(hole)} yd · ${hole.shape}`,
      'info',
      'aim',
    );
    const lines = [holeIntro(index)];
    if (course.id === 'full' && index === 9) lines.push(BACK_NINE_SPEECH);
    if (index === course.last) lines.push(LAST_HOLE_SPEECH);
    sayLines(lines, thisTurn, () => undefined);
    after(INTRO_FOR, () => {
      if (turn === thisTurn && phase === 'intro' && devIntroAt() === null && !devOverview()) {
        beginAim(0.9);
      }
    });
  };

  const beginAim = (seconds: number) => {
    phase = 'aim';
    // Each shot starts on the smart suggestion (a dev address may place the first one).
    ringWant = devWant ?? suggestTarget(hole, hstate.at, hstate.lie);
    devWant = null;
    hud.hideBanner();
    hud.showQuestion(false);
    guide.setVisible(true);
    guide.setAimLine(true);
    arrow.setVisible(false);
    arrowReady = false;
    stopArrowClock();
    ball.setVisible(true);
    splash.update(null);
    penaltyDropAt = -1;
    putBall({ x: hstate.at.x, y: BALL_R, z: hstate.at.z }, hstate.lie);
    ball.setAddress(true);
    refreshAim();
    renderCard();
    hud.showControls(true);
    hud.showMap(true);
    setGolf('address');
    goTo(devPlace() ? 'place' : 'aim', seconds);
    if (winPending) {
      // The camera of a finished hole, as at the real end of a round.
      winPending = false;
      afterHole = hstate;
      ball.setAddress(false);
      goTo('land', 0);
      finishGame();
      return;
    }
    if (strikePending) {
      const kind = strikePending;
      strikePending = null;
      const thisTurn = turn;
      after(1, () => {
        if (turn === thisTurn) strikeDev(kind);
      });
    }
    if (bigPending) {
      bigPending = false;
      hud.showBigMap(hole, hstate.at, plan, restNow, hstate.lie);
    }
  };

  // ---------- Asking ----------
  const readQuestion = (thisTurn: number) => {
    if (!fact) return;
    const token = ++speechToken;
    speak(promptSpeech(fact), () => {
      if (token !== speechToken || turn !== thisTurn || phase !== 'ask') return;
      speechDone = true;
    });
  };

  /** Tap Swing!: the question is read and the clock starts once the reading ends. */
  const ask = () => {
    if (phase !== 'aim') return;
    unlockAudio();
    timers.clear();
    tapFlow.disarm();
    stopSpeaking();
    hud.hideBanner();
    hud.hidePill();
    hud.showControls(false);
    hud.showMap(false);
    hud.hideBigMap();
    holding = false;
    const thisTurn = ++turn;
    fact = feed.take();
    options = answerOptions(session.topic, fact, 4);
    chosen = -1;
    clockTotal = session.timerSecondsFor(fact);
    answerTime = 0;
    speechDone = false;
    lastTick = Math.ceil(clockTotal);
    phase = 'ask';
    hud.setOptions(options);
    hud.setQuestion(fact.prompt);
    showFactMap(fact);
    hud.setClock(1, false);
    hud.showQuestion(true);
    // A long question may be taller: the view fits the band that is left.
    bands = hud.measureBands();
    goTo('ask', 0.35);
    readQuestion(thisTurn);
  };

  const updateAsk = (delta: number) => {
    if (phase !== 'ask') return;
    if (speechDone) answerTime += delta;
    const remaining = clockTotal - (speechDone ? answerTime : 0);
    const seconds = Math.max(Math.ceil(remaining), 0);
    if (seconds < lastTick && seconds > 0 && seconds <= 3) sfx.tick();
    lastTick = seconds;
    hud.setClock(Math.max(remaining, 0) / clockTotal, seconds <= 3 && speechDone);
    if (speechDone && remaining <= 0) timeUp();
  };

  /** The kid taps an answer, while the question is read or the clock runs. */
  const select = (index: number) => {
    if (phase !== 'ask' || !fact) return;
    if (options[index] === undefined) return;
    try {
      unlockAudio();
      stopSpeaking();
    } catch {
      // Audio trouble must never stop the swing.
    }
    speechToken++;
    // A tap before the question has been read out counts as no time used at all.
    const used = speechDone ? answerTime : 0;
    chosen = index;
    hud.lock();
    answered(options[index] === fact.answer, used, false);
  };

  const timeUp = () => {
    if (phase !== 'ask' || !fact) return;
    chosen = -1;
    hud.lock();
    answered(false, clockTotal, true);
  };

  const answered = (right: boolean, used: number, timedOut: boolean) => {
    const f = fact;
    if (!f) return;
    const thisTurn = turn;
    if (right) {
      feed.recordHit(f);
      hideFactMap();
      session.recordAnswer(f, true);
    } else {
      feed.recordMiss(f);
      hideFactMap();
      session.recordAnswer(f, false);
    }
    hud.mark(chosen, options.indexOf(f.answer), right);
    hud.setClock(null, false);

    // A dev address may force the next shot's strike, whatever the answer.
    const forced = forcedQuality;
    forcedQuality = null;
    const strikeRight = forced ? forced === 'perfect' : right;

    if (strikeRight) {
      // The ring stays; the question goes, then the arrow sweeps until a tap: the slower the
      // answer, the faster it sweeps.
      arrowSweepS = devSweep() ?? arrowSweep(used, clockTotal);
      phase = 'arrow';
      arrowReady = false;
      after(HIDE_QUESTION_AFTER, () => {
        if (turn !== thisTurn) return;
        hud.showQuestion(false);
        openArrow();
      });
      return;
    }

    guide.setVisible(false);
    topShot();
    missed = true;
    phase = 'reveal';
    after(HIDE_QUESTION_AFTER, () => {
      if (turn !== thisTurn) return;
      // The question goes; the answers stay up for the tap.
      hud.showQuestion(false, true);
    });
    // A math fact shows its picture instead of the statement.
    hud.showBanner(
      timedOut ? "Time's up!" : 'Not quite!',
      f.visual ? '' : f.statement,
      'miss',
      'ask',
    );
    // The fact is read now, before the swing; the game then waits for the green answer.
    tapFlow.reveal(hud.buttons, options, f, {
      avoid: hud.avoid,
      problem: f.prompt,
      chosen: options[chosen],
      delay: 0,
    });
  };

  /** Works out the flight of the planned shot as struck (`outcome` is set): where it ends and how it gets there. */
  const prepareFlight = () => {
    if (!outcome) return;
    result = finishShot(hole, plan, outcome);
    afterHole = afterShot(hstate, hole, result);
    // The blades round where the ball will rest, while it flies (and the next tee's after a holed ball).
    prepareBlades(holeIndex, afterHole.at);
    if (afterHole.holed && holeIndex < course.last) {
      prepareBlades(holeIndex + 1, startHole(HOLES[holeIndex + 1]).at);
    }
    if (result.kind === 'rest' && result.tree !== undefined) {
      // A ball that hits a tree stops flying and drops there.
      flightOutcome = outcome;
      travel = null;
      flightDur = flightSeconds(plan, flightOutcome) * result.tree;
    } else {
      // Otherwise it touches down (inside the rough wall), hops and rolls to where it rests.
      flightOutcome = { ...outcome, land: result.land };
      travel = createTravel(plan, flightOutcome, result, hole.pin, ground);
      flightDur = travel.seconds;
    }
  };

  /** A wrong answer: the topped mis-hit, to a random side (or the dev one). */
  const topShot = () => {
    outcome = mishit(plan, devSide() ?? (Math.random() < 0.5 ? -1 : 1));
    prepareFlight();
  };

  // ---------- The arrow ----------
  /** The arrow's angle at `ms` on the `performance.now()` clock, degrees. */
  const arrowAt = (ms: number): number => {
    const max = aimSwingFor(plan);
    const tap = devTap();
    const deg = tap ?? arrowAngle((ms - arrowStartMs) / 1000, max, arrowSweepS);
    return Math.min(Math.max(deg, -max), max);
  };

  /** Books a click for each pass over dead straight in the next CLICK_AHEAD_MS. */
  const bookClicks = () => {
    if (devTap() !== null) return;
    const now = performance.now();
    clicks = clicks.filter((c) => c.at > now - 200);
    for (;;) {
      const at = arrowStartMs + passTime(nextClick, arrowSweepS) * 1000;
      if (at > now + CLICK_AHEAD_MS) break;
      if (at >= now - 5) clicks.push({ at, cancel: scheduleClick((at - now) / 1000) });
      nextClick++;
    }
  };

  const cancelClicks = () => {
    const now = performance.now();
    for (const c of clicks) if (c.at > now) c.cancel?.();
    clicks = [];
  };

  /** The arrow is gone: no clicks left, the course drawn in full again. */
  const stopArrowClock = () => {
    cancelClicks();
    frozenAt = Infinity;
    freezeFrames = false;
    backdrop.drop();
  };

  const pauseArrow = () => {
    if (phase !== 'arrow' || !arrowReady) return;
    arrowPausedMs = performance.now();
    cancelClicks();
  };

  const resumeArrow = () => {
    if (arrowPausedMs < 0) return;
    const now = performance.now();
    arrowStartMs += now - arrowPausedMs;
    arrowPausedMs = -1;
    // The next pass over dead straight after now.
    nextClick = nextPass((now - arrowStartMs) / 1000, arrowSweepS);
  };

  const openArrow = () => {
    phase = 'arrow';
    arrowReady = true;
    arrowStartMs = performance.now();
    arrowPausedMs = -1;
    nextClick = 0;
    clicks = [];
    arrow.place(plan.from, plan.dir, plan.carry, ground);
    const deg = arrowAt(arrowStartMs);
    arrow.setAngle(deg);
    arrow.setStraight(isDeadStraight(deg, aimSwingFor(plan)));
    arrow.setVisible(true);
    guide.setAimLine(false);
    hud.showQuestion(false);
    hud.showControls(false);
    hud.showMap(false);
    hud.showPill('Tap to hit!', true);
    goTo('aim', ARROW_VIEW_MOVE);
    // Once the camera has settled, the course is drawn once and held.
    frozenAt = gameTime + ARROW_VIEW_MOVE + FREEZE_AFTER;
    bookClicks();
  };

  const updateArrow = () => {
    if (phase !== 'arrow' || !arrowReady) return;
    const deg = arrowAt(performance.now());
    arrow.setAngle(deg);
    arrow.setStraight(isDeadStraight(deg, aimSwingFor(plan)));
    // A click on the audio clock each time it passes dead straight, so the tap can be timed by ear.
    bookClicks();
  };

  /** The tap: the arrow's angle then sends the full carry off line by that much. */
  const strikeAt = (off: number) => {
    arrowReady = false;
    stopArrowClock();
    outcome = strikeShot(plan, off);
    prepareFlight();
    missed = false;
    arrow.setAngle(outcome.off);
    arrow.setStraight(isDeadStraight(outcome.off, aimSwingFor(plan)));
    hud.hidePill();
    guide.setVisible(false);
    const { word, tone } = tapWord(outcome.off, aimSwingFor(plan));
    hud.showBanner(word, '', tone === 'good' ? 'good' : 'info', 'aim');
    startSwing();
  };

  /** `stamp` is when the finger or key went down (an event's timeStamp, the `performance.now()` clock). */
  const hit = (stamp?: number) => {
    if (phase !== 'arrow' || !arrowReady) return;
    const now = performance.now();
    const at = stamp !== undefined && stamp <= now && stamp > now - 500 ? stamp : now;
    const off = arrowAt(at);
    unlockAudio();
    strikeAt(off);
  };

  /** A finger down anywhere but a button hits, on the way down (before anything else sees it). */
  const onArrowDown = (e: PointerEvent) => {
    if (phase !== 'arrow' || !arrowReady || pause.isPaused) return;
    const target = e.target as Element | null;
    if (target?.closest?.('button, a')) return;
    hit(e.timeStamp);
  };
  window.addEventListener('pointerdown', onArrowDown, { capture: true });

  /** `?strike=`: a shot with no question, 1 s after the first aim view. */
  const strikeDev = (kind: 'arrow' | 'right' | 'wrong') => {
    if (phase !== 'aim') return;
    timers.clear();
    ++turn;
    hud.showControls(false);
    hud.showMap(false);
    hud.hideBigMap();
    holding = false;
    arrowSweepS = devSweep() ?? SWEEP_QUICK;
    if (kind === 'arrow') {
      openArrow();
    } else if (kind === 'right') {
      phase = 'arrow';
      arrowStartMs = performance.now();
      strikeAt(arrowAt(arrowStartMs));
    } else {
      guide.setVisible(false);
      topShot();
      missed = false;
      startSwing();
    }
  };

  // ---------- The swing and the flight ----------
  const startSwing = () => {
    phase = 'swing';
    launched = false;
    swingAt = gameTime;
    flightT = 0;
    ballPos = { x: plan.from.x, y: BALL_R, z: plan.from.z };
    ball.clearTrail();
    ball.setAddress(false);
    setGolf(outcome?.quality === 'duff' ? 'top' : 'swing');
    goTo('follow', 0.6);
  };

  const updateSwing = () => {
    if (phase !== 'swing') return;
    if (!launched && gameTime - swingAt >= timingFor(plan.club).impact) {
      launched = true;
      const strike = strikeSound(plan, hstate.lie, outcome?.quality ?? 'perfect');
      sfx.golfStrike(strike.kind, strike.power);
      arrow.setVisible(false);
      // The club throws up grass or sand where it meets the ground (the putter just rolls it).
      if (!isPutt(plan)) {
        ball.puff(
          hstate.lie === 'sand' ? 'sand' : 'grass',
          { ...plan.from, y: ground(plan.from.x, plan.from.z) },
          gameTime,
          plan.dir,
        );
      }
      phase = 'flight';
      flightT = 0;
      ballPos = { x: plan.from.x, y: BALL_R, z: plan.from.z };
    }
  };

  const updateFlight = (delta: number) => {
    if (phase !== 'flight' || !outcome || !flightOutcome) return;
    flightT += delta;
    const u = flightT / flightDur;
    // A ball that hits a tree stops flying at that point of its path.
    const stop = result?.kind === 'rest' ? (result.tree ?? 1) : 1;
    const flown = flightPoint(plan, flightOutcome, Math.min(u, 1) * stop);
    const p = travel ? travel.at(flightT) : { ...flown, y: flown.y + ground(flown.x, flown.z) };
    ballPos = p;
    const g = ground(p.x, p.z);
    ball.place(p, 'rough', g);
    // Putts roll along the green and a duff just skips: no tracer.
    if (!isPutt(plan) && flightOutcome.quality !== 'duff') ball.trail(gameTime, p, g);
    if (u >= 1) land();
  };

  /** The ball has finished: where it ended, the new lie, and the camera settling there. */
  const land = () => {
    if (phase !== 'flight' && phase !== 'swing') return;
    if (!outcome || !result) return;
    phase = 'landed';
    ball.endTrail(gameTime);
    hstate = afterHole;
    // The golfer and the caddie walk up to the ball, so their reactions are in the landing view.
    placeGolfer();
    if (result.kind === 'holed') {
      // The ball drops into the cup (see the loop) and then goes.
      const drop = result.at ?? hole.pin;
      putBall({ x: drop.x, y: BALL_R, z: drop.z }, 'green');
      dropAt = drop;
      holeDropAt = gameTime;
    } else if (result.kind === 'water') {
      ball.setVisible(false);
      splashAt = gameTime;
      splash.start(
        result.splash,
        -POND_DEPTH,
        splashScale(outcome.land, result.splash, outcome.quality === 'duff'),
      );
    } else {
      putBall({ x: result.at.x, y: BALL_R, z: result.at.z }, result.surface);
    }
    if (result.kind === 'water') sfx.splash();
    else if (outcome.quality === 'miss' || outcome.quality === 'duff') sfx.miss();
    else if (result.kind === 'holed') {
      // The clunk and rattle in the cup, then the crowd.
      sfx.cupDrop(CUP_SOUND_DELAY);
      after(CHEER_AFTER_CUP, () => sfx.cheer());
    } else sfx.tick();
    ballPos = { x: hstate.at.x, y: 0, z: hstate.at.z };
    if (result.kind === 'water') {
      goTo('splash', 0.6);
      // Held on the splash for a while, then the camera glides to the drop and the ball falls.
      if (devSplashAt() === null) {
        const thisTurn = turn;
        after(SPLASH_HOLD, () => {
          if (turn !== thisTurn) return;
          goTo('land', DROP_GLIDE);
          putBall({ x: hstate.at.x, y: BALL_R + penaltyDropY(0), z: hstate.at.z }, hstate.lie);
          ball.setVisible(true);
          penaltyDropAt = gameTime;
        });
      }
    } else goTo('land', 1.0);
    renderCard();
    if (!missed) showResult();
    // After a miss the reveal is already waiting; the tap on the green answer shows the result.
  };

  // ---------- The result ----------
  const showResult = () => {
    if (!outcome || !result) return;
    const thisTurn = turn;
    phase = 'result';
    resultAt = gameTime;
    const call = shotCall(callKindFor(result, outcome.quality, isPutt(plan)));
    const holed = result.kind === 'holed';
    const isBad = outcome.quality === 'miss' || outcome.quality === 'duff';
    hud.showBanner(call, '', holed ? 'good' : isBad ? 'miss' : 'info', 'aim');
    hud.showPill(`${pillFor(result)} · Shot ${hstate.strokes}`);
    after(PILL_FOR, () => hud.hidePill());
    if (isBad || result.kind === 'water') setGolf('groan');
    else if (holed || (result.kind === 'rest' && result.surface === 'green' && !isPutt(plan))) {
      setGolf('cheer');
    } else setGolf('follow');
    // The caddie reacts to the shot, or to the hole when this shot ends it.
    caddie.react(
      reactionFor(
        result,
        holeOver(hstate) ? nameFor(holeScore(hstate), hole.par, hstate.holed) : null,
        { quality: outcome.quality, putt: isPutt(plan) },
      ),
    );
    speechOver = false;
    holdOver = false;
    sayLines([call], thisTurn, () => (speechOver = true));
    if (result.kind !== 'water') after(SHOT_HOLD, () => (holdOver = true));
    else if (devSplashAt() === null) after(SPLASH_HOLD + DROP_GLIDE + 0.3, () => (holdOver = true));
  };

  /** A miss never moves on by itself: only a tap on the green answer does, and then the golfer swings. */
  const proceedAfterMiss = () => {
    hud.hideBanner();
    hud.showQuestion(false);
    missed = false;
    startSwing();
  };

  const advance = () => {
    if (phase !== 'result') return;
    timers.clear();
    speechToken++;
    stopSpeaking();
    hud.hideBanner();
    hud.hidePill();
    hud.showQuestion(false);
    if (holeOver(hstate)) {
      showHoleCall();
      return;
    }
    // Back to the aim from the new lie (the ring starts on a fresh suggestion).
    ball.setVisible(true);
    splash.update(null);
    splashAt = -1;
    penaltyDropAt = -1;
    beginAim(0.7);
  };

  const showHoleCall = () => {
    const thisTurn = ++turn;
    phase = 'holecall';
    resultAt = gameTime;
    const score = holeScore(hstate);
    const name = nameFor(score, hole.par, hstate.holed);
    const line = holeCall(name);
    scores = [...scores, score];
    renderCard();
    const rel = score - hole.par;
    hud.showBanner(
      line.replace(/[.!]$/, ''),
      '',
      rel <= -1 && hstate.holed ? 'good' : 'info',
      'aim',
    );
    if (hstate.holed && rel <= -1) sfx.cheer();
    // Holed in par or better: the golfer and the caddie dance.
    const dance = hstate.holed && rel <= 0;
    if (dance) celebrate();
    else setGolf(rel >= 2 || !hstate.holed ? 'groan' : 'follow');
    prebuildNext();
    speechOver = false;
    holdOver = false;
    sayLines([line], thisTurn, () => (speechOver = true));
    after(dance ? Math.max(HOLE_HOLD, DANCE_SECONDS) : HOLE_HOLD, () => (holdOver = true));
  };

  /** The golfer and the caddie do one random victory dance together, turned to face the camera. */
  const celebrate = () => {
    const id = chooseDance();
    golfer.setDance(id);
    setGolf('dance');
    caddie.dance(id);
    // Towards where the camera is going (it may still be easing there).
    for (const r of [golfer.root, caddie.root]) {
      r.rotation.y = yawToward({ x: r.position.x, z: r.position.z }, target.pos);
    }
  };

  const nextHole = () => {
    if (phase !== 'holecall') return;
    timers.clear();
    speechToken++;
    stopSpeaking();
    hud.hideBanner();
    if (holeIndex >= course.last) {
      finishGame();
      return;
    }
    startHoleAt(holeIndex + 1);
  };

  const updateGate = () => {
    if (phase === 'result' && !missed && speechOver && holdOver) advance();
    else if (phase === 'holecall' && speechOver && holdOver) nextHole();
  };

  // ---------- The end ----------
  const roundTotals = () => {
    const rel = totalVsPar(scores, roundPars());
    const strokes = scores.reduce((s, n) => s + n, 0);
    return { rel, strokes };
  };

  const finishGame = () => {
    hideFactMap();
    phase = 'over';
    const thisTurn = ++turn;
    tapFlow.disarm();
    hud.hideBanner();
    hud.showControls(false);
    hud.showMap(false);
    hud.showQuestion(false);
    guide.setVisible(false);
    const { rel, strokes } = roundTotals();
    hud.showBanner('Round over', '', 'info', 'aim');
    const best = storedFor(rel) > bestAtStart;
    speak(best ? NEW_BEST_SPEECH : ROUND_OVER_SPEECH);
    sfx.cheer();
    // The golfer and the caddie dance first, then the big card over them, then the results.
    celebrate();
    if (devWinDance()) return;
    after(DANCE_SECONDS, () => {
      if (turn !== thisTurn || phase !== 'over') return;
      if (course.id === 'full') {
        const pair = (a: number, b: number) =>
          totalVsPar(scores.slice(a, b), roundPars().slice(a, b));
        hud.renderBigCard(nineCells(0), nineCells(9), pair(0, 9), pair(9, 18));
      }
      hud.setCardBig(true, `${strokes} strokes · ${relText(rel)}`);
      after(FINAL_FOR, () => {
        if (turn === thisTurn && phase === 'over') finishRun();
      });
    });
  };

  const finishRun = () => {
    hideFactMap();
    if (phase !== 'over') return;
    phase = 'done';
    timers.clear();
    stopSpeaking();
    hud.hideBanner();
    hud.showCard(false);
    const { rel, strokes } = roundTotals();
    const stored = storedFor(rel);
    const stars = starsFor(feed.correct, feed.answered);
    session.recordStars(stars);
    session.recordScore(stored, slotOf(course));
    const best = Math.max(session.highScore(slotOf(course)), stored);
    showResults({
      topicId: session.topic.id,
      steps: session.takeStepReport(),
      correct: feed.correct,
      total: feed.answered,
      stars,
      newBest: false,
      missed: feed.missed(),
      playerName: session.player?.name,
      score: stored,
      scoreText: relText(rel),
      outcome: roundOutcome(strokes, rel),
      highScore: best,
      highScoreText: `Best ${course.label}: ${relText(relFromStored(best))}`,
      newHighScore: stored > bestAtStart,
      playAgainLabel: 'Play again ⛳',
      onPlayAgain: () => startGame(false),
    });
  };

  const startGame = (withPreview: boolean) => {
    timers.clear();
    turn++;
    speechToken++;
    tapFlow.disarm();
    stopSpeaking();
    feed = createFactFeed(() => session.chooseFacts());
    fact = undefined;
    options = [];
    outcome = null;
    result = null;
    missed = false;
    splashAt = -1;
    penaltyDropAt = -1;
    splash.update(null);
    forcedQuality = devQuality();
    holding = false;
    hud.hideBigMap();
    hud.setCardBig(false);
    hud.hideBanner();
    hud.hidePill();
    hud.showQuestion(false);
    hud.showControls(false);
    hud.showMap(false);
    disposePicker?.();
    disposePicker = null;
    const dev = withPreview || devPending ? devStart() : null;
    /** The round starts: `start` is where, with the scores of the holes before it. */
    const begin = (picked: Course, start: { hole: number; scores: number[] }) => {
      disposePicker = null;
      course = picked;
      lastPick = picked.id;
      bestAtStart = session.highScore(slotOf(course));
      scores = start.scores;
      hud.showCard(true);
      hud.showMap(false);
      if (devHolesOk()) {
        // Every hole of the course played at once, a little over and under par, for the results.
        const wobble = [1, 0, -1, 2, 0, 1, 0, -1, 1];
        scores = holesOf(course).map((i, k) => HOLES[i].par + wobble[k % 9]);
        holeIndex = course.last;
        hole = HOLES[holeIndex];
        phase = 'over';
        finishRun();
        return;
      }
      if (!withPreview) {
        devPending = false;
        startHoleAt(course.first);
        return;
      }
      phase = 'preview';
      holeIndex = start.hole;
      hole = HOLES[holeIndex];
      plan = makePlan();
      showHoleBehind(holeIndex);
      goTo('intro', 0);
      showPreview({
        topic: session.topic,
        facts: feed.peek(10),
        onDone: () => whenAssets(() => startHoleAt(start.hole)),
      });
    };
    if (dev?.course) {
      begin(dev.course, dev);
      return;
    }
    // The course card, over the first hole's view: the scorecard, map and controls stay hidden.
    hud.showCard(false);
    phase = 'preview';
    holeIndex = 0;
    hole = HOLES[0];
    hstate = startHole(hole);
    plan = makePlan();
    showHoleBehind(0);
    goTo('intro', 0);
    disposePicker = showCoursePicker(lastPick, (picked) => {
      disposePicker?.();
      begin(picked, { hole: picked.first, scores: [] });
    });
  };

  /** Shows a hole's ground behind the course card and the preview (nothing is in play yet). */
  const showHoleBehind = (index: number) => {
    const previous = holeScene;
    holeScene = sceneForHole(index);
    if (previous && previous !== holeScene) previous.object.removeFromParent();
    holeScene.object.visible = true;
    scene.add(holeScene.object);
    putBall({ x: hstate.at.x, y: BALL_R, z: hstate.at.z }, hstate.lie);
  };

  // ---------- Input ----------
  const swingNow = () => {
    if (phase === 'aim' && !hud.bigMapOpen) ask();
  };

  /** Turns the ring round the ball by `deg` (positive is right on screen), keeping its distance. */
  const nudge = (deg: number) => {
    if (phase !== 'aim') return;
    const dir = plan.dir - deg * (Math.PI / 180);
    moveRing({
      x: plan.from.x + plan.carry * Math.sin(dir),
      z: plan.from.z + plan.carry * Math.cos(dir),
    });
  };

  /** Moves the ring farther (positive) or shorter along the same line. */
  const nudgeDist = (sign: 1 | -1) => {
    if (phase !== 'aim') return;
    const step = isPutt(plan) ? PUTT_DIST_STEP : DIST_STEP;
    const d = Math.max(plan.carry + sign * step, 0);
    moveRing({
      x: plan.from.x + d * Math.sin(plan.dir),
      z: plan.from.z + d * Math.cos(plan.dir),
    });
  };

  /** The ground point under the finger: the ray from the camera, or (above the horizon) the reach along it. */
  const placeFromFinger = () => {
    const box = ctx.renderer.domElement.getBoundingClientRect();
    const ndc = new Vector2(
      ((finger.x - box.left) / Math.max(box.width, 1)) * 2 - 1,
      -(((finger.y - box.top) / Math.max(box.height, 1)) * 2 - 1),
    );
    raycaster.setFromCamera(ndc, camera);
    const { origin, direction } = raycaster.ray;
    if (direction.y < -1e-4) {
      const t = -origin.y / direction.y;
      moveRing({ x: origin.x + direction.x * t, z: origin.z + direction.z * t });
    } else {
      const len = Math.hypot(direction.x, direction.z) || 1;
      const reach = reachFor(hstate.lie);
      moveRing({
        x: plan.from.x + (direction.x / len) * reach,
        z: plan.from.z + (direction.z / len) * reach,
      });
    }
  };

  const letGo = () => {
    if (!holding) return;
    holding = false;
    if (phase === 'aim') goTo('aim', 0.35);
  };

  const skip = () => {
    if (tapFlow.armed) return;
    if (
      phase === 'intro' &&
      gameTime - introAt >= SKIP_INTRO_AFTER &&
      devIntroAt() === null &&
      !devOverview()
    ) {
      // Cut the flyover and the hole's introduction short and line up the shot.
      speechToken++;
      stopSpeaking();
      beginAim(0.6);
    } else if ((phase === 'flight' || phase === 'swing') && gameTime - swingAt >= FAST_AFTER) {
      land();
    } else if (phase === 'result' && gameTime - resultAt >= SKIP_RESULT_AFTER) {
      advance();
    } else if (phase === 'holecall' && gameTime - resultAt >= SKIP_RESULT_AFTER) {
      nextHole();
    }
  };

  const onAnswer = (index: number) => {
    if (tapFlow.armed) {
      // After a miss only the green answer moves on; any other answer is ignored.
      if (tapFlow.tap(index)) proceedAfterMiss();
      return;
    }
    if (phase === 'ask') select(index);
    else skip();
  };

  const unpress: (() => void)[] = [];
  const press = (button: HTMLElement, handler: () => void) => {
    // A touch press doesn't count as a user gesture for iOS audio; the release does.
    button.addEventListener('pointerup', unlockAudio);
    unpress.push(onPress(button, handler));
  };
  unpress.push(pressAnswers(hud.buttons, onAnswer));
  press(hud.swing, swingNow);
  press(hud.nudgeLeft, () => nudge(-AIM_STEP));
  press(hud.nudgeRight, () => nudge(AIM_STEP));
  press(hud.farther, () => nudgeDist(1));
  press(hud.shorter, () => nudgeDist(-1));
  hud.onMapPlace(moveRing);
  hud.onMapTap(() => {
    if (phase !== 'aim' || hud.bigMapOpen) return;
    hud.showBigMap(hole, hstate.at, plan, restNow, hstate.lie);
  });
  hud.hear.addEventListener('click', () => {
    unlockAudio();
    if (!fact || phase !== 'ask') return;
    const thisTurn = turn;
    const token = ++speechToken;
    speak(promptSpeech(fact), () => {
      if (token !== speechToken || turn !== thisTurn || phase !== 'ask') return;
      speechDone = true;
    });
  });

  // A finger on the picture puts the ring where it touches; the camera rises while it is down.
  const stopPointer = createPointerInput(ctx.renderer.domElement, {
    onDragStart: (state) => {
      unlockAudio();
      if (phase !== 'aim') return;
      holding = true;
      finger = { x: state.x, y: state.y };
      placeFromFinger();
      goTo('place', 0.25);
    },
    onDrag: (state) => {
      finger = { x: state.x, y: state.y };
    },
    onDragEnd: letGo,
    onTap: skip,
  });
  window.addEventListener('pointercancel', letGo);

  const onKey = (e: KeyboardEvent) => {
    if (pause.isPaused) return;
    const index = Number(e.key) - 1;
    if ((phase === 'ask' || tapFlow.armed) && index >= 0 && index < hud.buttons.length) {
      onAnswer(index);
      return;
    }
    if (phase === 'intro' && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      skip();
      return;
    }
    if (phase === 'arrow' && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      hit(e.timeStamp);
      return;
    }
    if (phase !== 'aim') return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      swingNow();
      return;
    }
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      e.preventDefault();
      nudge(-AIM_STEP);
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      e.preventDefault();
      nudge(AIM_STEP);
    } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      e.preventDefault();
      nudgeDist(1);
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      e.preventDefault();
      nudgeDist(-1);
    }
  };
  window.addEventListener('keydown', onKey);

  // ---------- Light, depth of field and quality, once a frame ----------
  const chest = new Vector3();
  const focus = new Vector3();
  const csmProjection = new Matrix4();
  const followLight = () => {
    // The light and its shadow box follow what the camera looks at.
    focus.set(cur.look.x, 0, cur.look.z);
    if (csm) {
      // The cascades' split frustums only change with the camera's projection (and redoing them
      // walks every lit material), so only then.
      if (!csmProjection.equals(camera.projectionMatrix)) {
        csmProjection.copy(camera.projectionMatrix);
        csm.updateFrustums();
      }
      csm.update();
    } else {
      sun.position.copy(focus).addScaledVector(sunDir, 100);
      sun.target.position.copy(focus);
    }
    // Depth of field only while the swing is watched up close (never while aiming).
    const close = phase === 'swing' || devCam() !== null;
    chest.set(golfer.root.position.x, golfer.root.position.y + 1.2, golfer.root.position.z);
    post?.setDof(close, camera.position.distanceTo(chest));
  };
  /**
   * Times the fully drawn frames of play (camera moves and flights included; the frozen arrow
   * frames and stalls are not), 120 at a time; a slow median drops the tier one step, and the
   * timing waits for the next hole, built at the new tier, before it judges again.
   */
  const watchFrames = (delta: number) => {
    if (!sampling || phase === 'preview' || phase === 'done' || phase === 'over') return;
    if (delta >= MAX_DELTA) return;
    samples.push(delta * 1000);
    if (samples.length < SAMPLE_FRAMES) return;
    const median = [...samples].sort((a, b) => a - b)[SAMPLE_FRAMES / 2];
    samples.length = 0;
    const next = adaptGfx(median, gfx);
    if (next === gfx) return;
    sampling = false;
    gfx = next;
    settings = settingsFor(gfx);
    saveGfx(gfx);
    buildPost();
    look = makeLook();
    // The splash is built for the tier: a new one replaces the old.
    scene.remove(splash.object);
    splash.dispose();
    splash = createSplash(gfx);
    scene.add(splash.object);
    // Compile its shaders now, so the next splash does not stall a frame.
    splash.object.visible = true;
    const fresh = splash;
    ctx.renderer
      .compileAsync(fresh.object, camera, scene)
      .catch(() => {})
      .finally(() => {
        if (splashAt < 0 || result?.kind !== 'water') fresh.object.visible = false;
      });
    // A splash playing right now carries on on the new one.
    if (splashAt >= 0 && result?.kind === 'water') {
      splash.start(
        result.splash,
        -POND_DEPTH,
        splashScale(outcome?.land ?? result.splash, result.splash, outcome?.quality === 'duff'),
      );
    }
  };

  // ---------- Loop ----------
  ctx.onUpdate((delta) => {
    const resized = layout();
    if (resized) {
      // A new size: draw the course in full again and hold a new picture once it settles.
      backdrop.drop();
      if (frozenAt !== Infinity) frozenAt = gameTime + FREEZE_AFTER;
    }
    freezeFrames =
      phase === 'arrow' && arrowReady && gameTime >= frozenAt && !resized && devCam() === null;
    if (freezeFrames) {
      // The course is held still: only the clocks and the arrow move.
      gameTime += delta;
      frameDelta = delta;
      tapFlow.update(delta);
      timers.update(delta);
      updateArrow();
      return;
    }
    gameTime += delta;
    tapFlow.update(delta);
    timers.update(delta);
    if (moveT < 1) moveT = Math.min(1, moveT + delta / Math.max(moveDur, 1e-3));

    // The ring follows the finger even while the camera is still rising.
    if (holding && phase === 'aim') placeFromFinger();
    updateAsk(delta);
    updateArrow();
    updateSwing();
    updateFlight(delta);
    updateGate();
    // A miss whose reveal has not been tapped yet leaves the ball where it landed.
    splash.update(
      splashAt >= 0 && result?.kind === 'water' ? (devSplashAt() ?? gameTime - splashAt) : null,
    );
    if (penaltyDropAt >= 0) {
      const u = gameTime - penaltyDropAt;
      putBall(
        { x: hstate.at.x, y: BALL_R + (u <= DROP_FALL ? penaltyDropY(u) : 0), z: hstate.at.z },
        hstate.lie,
      );
      if (u > DROP_FALL) penaltyDropAt = -1;
    }

    ball.trail(gameTime);
    if (holeDropAt >= 0) {
      const u = (gameTime - holeDropAt) / HOLE_DROP_FOR;
      ball.sink(dropAt, u);
      if (u >= 1) {
        ball.setVisible(false);
        holeDropAt = -1;
      }
    }
    ball.update(gameTime);
    const frozen = devSwing();
    if (frozen !== null) golfer.play(devTop() ? 'top' : 'swing', frozen, delta);
    else golfer.play(golfMove, gameTime - golfSince, delta);
    caddie.update(delta);
    holeScene?.update(gameTime);
    blades.update(gameTime);
    sky?.update(gameTime, camera.position, hole.length / 2);
    applyCamera();
    frameDelta = delta;
    followLight();
    watchFrames(delta);
  });

  /**
   * The slow work, done once behind the loading screen so play never stalls: build the first holes (1 and 10),
   * then compile every shader and upload every texture (hidden things too, like the aim ring, the
   * splash and the other holes) and draw one frame, which also makes the shadow map.
   */
  const warmUp = async () => {
    await assetsLoaded;
    // Baked unless the page is held on the high tier, which draws real trees (a step down from
    // medium or low keeps the atlas; a forced `?trees=` needs it too).
    if (forcedGfx !== 'high' || farTrees === 'cards') {
      try {
        impostors = bakeImpostors(ctx.renderer, assets);
        look = makeLook();
        if (devImpostorAtlas()) showAtlas(impostors, ctx.renderer);
      } catch {
        impostors = null;
      }
    }
    // Only the two possible first holes (and a dev address) are built now; the rest as they come.
    const warm = [...new Set([0, 9, devStart().hole])];
    const steps = warm.length + 2;
    const at = (step: number) => loading.progress(0.5 + (0.5 * step) / steps);
    at(0.5);
    await nextFrame();
    for (const [k, i] of warm.entries()) {
      sceneForHole(i);
      at(k + 1);
      await nextFrame();
    }
    placeGolfer();
    applyCamera();
    followLight();
    const hidden: Object3D[] = [];
    // Everything is drawn in the warm-up frame, outside the view and the shadow box too, so the
    // shadow pass compiles its depth shaders for every caster (else the first shot that brings a
    // new kind of caster into the light's box stalls while one compiles).
    const culled: Object3D[] = [];
    scene.traverse((o) => {
      if (!o.visible) {
        hidden.push(o);
        o.visible = true;
      }
      if (o.frustumCulled) {
        culled.push(o);
        o.frustumCulled = false;
      }
    });
    const textures = mapsIn(scene);
    try {
      await ctx.renderer.compileAsync(scene, camera);
    } catch {
      // A browser without parallel compiling still compiles in the render below.
    }
    at(warm.length + 1);
    await nextFrame();
    textures.forEach((t) => ctx.renderer.initTexture(t));
    // Through the effects chain when there is one, so its passes compile too.
    if (post) post.render(frameDelta);
    else ctx.renderer.render(scene, camera);
    hidden.forEach((o) => (o.visible = false));
    culled.forEach((o) => (o.frustumCulled = true));
    backdrop.warm(arrow.group, camera);
    loading.progress(1);
    await nextFrame();
    loading.done();
  };

  let disposed = false;
  layout(true);
  void warmUp().then(() => {
    if (disposed) return;
    ctx.start();
    startGame(true);
  });

  window.addEventListener('pagehide', () => {
    disposed = true;
    stopSpeaking();
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('pointerdown', onArrowDown, { capture: true });
    stopArrowClock();
    backdrop.dispose();
    splash.dispose();
    window.removeEventListener('pointercancel', letGo);
    stopPointer();
    tapFlow.dispose();
    unpress.forEach((fn) => fn());
    pause.dispose();
    mute.dispose();
    hud.dispose();
    holeScenes.forEach((h) => h.dispose());
    if (holeScene && ![...holeScenes.values()].includes(holeScene)) holeScene.dispose();
    blades.dispose();
    sky?.dispose();
    resizeWatcher.disconnect();
    window.removeEventListener('orientationchange', onResize);
    post?.dispose();
    csm?.remove();
    restoreLights();
    csm?.dispose();
    envTarget?.dispose();
    fill?.dispose();
    impostors?.dispose();
    disposeForeAssets(assets);
    ctx.dispose();
  });
}

const session = startGameSession(GAME_ID);
if (session) {
  preloadGolfSounds();
  run(session);
} else location.replace(menuUrl());
