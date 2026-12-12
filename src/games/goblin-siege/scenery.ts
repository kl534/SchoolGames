/** The sky, grass, dirt, hills and clouds of the siege field. */
import {
  CircleGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  SphereGeometry,
  type Scene,
} from 'three';
import { FORT_X } from './forts';
import {
  buildWorldScenery,
  HILL_SCALE,
  resetEnv,
  type SceneryEnv,
  type WorldScenery,
} from './scenery-kit';
import { WORLDS, type WorldTheme } from './worlds';

const CLOUDS = 5;
const HILLS = 12;

export interface Scenery {
  update(delta: number, elapsed: number): void;
  /** Recolours the sky, grass, dirt and hills, and shows the world's scenery parts (`WorldTheme.scenery`). */
  setWorld(theme: WorldTheme): void;
}

export function buildScenery(scene: Scene): Scenery {
  const first = WORLDS[0];
  scene.background = new Color(first.sky);

  const hemi = new HemisphereLight(0xffffff, 0x88aa66, 1.4);
  scene.add(hemi);
  const sun = new DirectionalLight(0xffffff, 1.6);
  sun.position.set(-8, 20, 14);
  scene.add(sun);

  // A long grass plane (x -40..90, z -15..85) with a dirt strip under the fort. It runs well on
  // toward the camera, so the view never sees its front edge.
  const grassMaterial = new MeshLambertMaterial({ color: first.ground });
  const dirtMaterial = new MeshLambertMaterial({ color: first.dirt });
  const grass = new Mesh(new PlaneGeometry(130, 100), grassMaterial);
  grass.rotation.x = -Math.PI / 2;
  grass.position.set(25, 0, 35);
  scene.add(grass);
  const dirt = new Mesh(new PlaneGeometry(14, 5), dirtMaterial);
  dirt.rotation.x = -Math.PI / 2;
  dirt.position.set(FORT_X, 0.01, 0);
  scene.add(dirt);
  const pad = new Mesh(new PlaneGeometry(6, 4), dirtMaterial);
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(-0.4, 0.01, 0);
  scene.add(pad);
  // Far grass, so the ground runs on to the hills.
  const meadow = new Mesh(new PlaneGeometry(260, 60), grassMaterial);
  meadow.rotation.x = -Math.PI / 2;
  meadow.position.set(25, -0.01, -45);
  scene.add(meadow);

  // Rolling hills behind (z -20..-40).
  const hillMaterials = first.hills.map((color) => new MeshLambertMaterial({ color }));
  const capMaterial = new MeshLambertMaterial({ color: 0xffffff });
  const caps: Mesh[] = [];
  const hillList: Mesh[] = [];
  for (let i = 0; i < HILLS; i++) {
    const r = 7 + ((i * 37) % 6);
    const hill = new Mesh(new SphereGeometry(r, 24, 12), hillMaterials[i % hillMaterials.length]);
    hill.scale.set(...HILL_SCALE);
    hillList.push(hill);
    hill.position.set(-30 + i * 11, -r * 0.25, -20 - ((i * 13) % 21));
    // A white cap on the top of the hill, shown in the snowy world.
    const cap = new Mesh(
      new SphereGeometry(r * 1.01, 24, 8, 0, Math.PI * 2, 0, Math.PI * 0.3),
      capMaterial,
    );
    cap.visible = false;
    hill.add(cap);
    caps.push(cap);
    scene.add(hill);
  }

  // Five puffy clouds drifting slowly to the right, and round again.
  const clouds: { group: Group; speed: number }[] = [];
  const puff = new SphereGeometry(1, 12, 8);
  const white = new MeshBasicMaterial({ color: 0xffffff });
  /** Every other cloud: the same white, except pink and gold at sunset in the sky. */
  const whiteAlt = new MeshBasicMaterial({ color: 0xffffff });
  for (let i = 0; i < CLOUDS; i++) {
    const group = new Group();
    for (let k = 0; k < 4; k++) {
      const ball = new Mesh(puff, i % 2 === 0 ? white : whiteAlt);
      ball.position.set((k - 1.5) * 1.6, k % 2 === 0 ? 0 : 0.5, 0);
      ball.scale.set(1.5, 1.1, 0.8);
      group.add(ball);
    }
    group.position.set(-20 + i * 24, 14 + (i % 3) * 3, -30 - (i % 2) * 8);
    group.scale.setScalar(1.6 + (i % 3) * 0.4);
    scene.add(group);
    clouds.push({ group, speed: 0.25 + i * 0.05 });
  }

  // A faint sun disc far back, for a little life.
  const sunDisc = new Mesh(new CircleGeometry(4, 24), new MeshBasicMaterial({ color: 0xfff3b0 }));
  sunDisc.position.set(-10, 28, -60);
  scene.add(sunDisc);

  const env: SceneryEnv = {
    scene,
    hemi,
    sun,
    caps,
    hills: hillList,
    clouds: { groups: clouds.map((c) => c.group), white, whiteAlt },
    sunDisc,
  };
  /** Each world's scenery, built the first time the world is shown. */
  const built = new Map<WorldTheme, WorldScenery>();
  let current: WorldScenery | null = null;

  return {
    update(delta, elapsed) {
      for (const c of clouds) {
        c.group.position.x += c.speed * delta;
        if (c.group.position.x > 100) c.group.position.x = -50;
      }
      current?.update(delta, elapsed);
    },
    setWorld(theme) {
      (scene.background as Color).set(theme.sky);
      grassMaterial.color.set(theme.ground);
      dirtMaterial.color.set(theme.dirt);
      theme.hills.forEach((color, i) => hillMaterials[i].color.set(color));
      // The plain look first, then whatever this world's parts change.
      resetEnv(env);
      if (current) scene.remove(current.group);
      current = null;
      if (theme.scenery.length === 0) return;
      let world = built.get(theme);
      if (!world) {
        world = buildWorldScenery(theme.scenery);
        built.set(theme, world);
      }
      scene.add(world.group);
      world.apply(env);
      current = world;
    },
  };
}
