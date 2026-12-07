/** The sky, grass, dirt, hills and clouds of the siege field. */
import {
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  BufferAttribute,
  BufferGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  Points,
  PointsMaterial,
  SphereGeometry,
  type Scene,
} from 'three';
import { FORT_X } from './forts';
import { WORLDS, type WorldTheme } from './worlds';

const CLOUDS = 5;
const HILLS = 12;
const HILL_SCALE: [number, number, number] = [1.6, 0.55, 1];
const DUNE_SCALE: [number, number, number] = [2.4, 0.32, 1]; // wider and lower
const SNOWFLAKES = 150;
const SNOW_FALL = 1.1; // m/s
const SNOW_BOX = { x0: -8, x1: 60, y1: 22, z0: -14, z1: 9 };

export interface Scenery {
  update(delta: number, elapsed: number): void;
  /** Recolours the sky, grass, dirt and hills, and shows the world's extras (snow, desert). */
  setWorld(theme: WorldTheme): void;
}

export function buildScenery(scene: Scene): Scenery {
  const first = WORLDS[0];
  scene.background = new Color(first.sky);

  scene.add(new HemisphereLight(0xffffff, 0x88aa66, 1.4));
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

  // Snowflakes: small white points that fall slowly and wrap around the view.
  const flakeData = new Float32Array(SNOWFLAKES * 3);
  const flakeDrift = new Float32Array(SNOWFLAKES);
  for (let i = 0; i < SNOWFLAKES; i++) {
    // A fixed spread (no random numbers), so a shot of the scene is the same every time.
    flakeData[i * 3] = SNOW_BOX.x0 + ((i * 37) % 100) * 0.01 * (SNOW_BOX.x1 - SNOW_BOX.x0);
    flakeData[i * 3 + 1] = ((i * 53) % 100) * 0.01 * SNOW_BOX.y1;
    flakeData[i * 3 + 2] = SNOW_BOX.z0 + ((i * 71) % 100) * 0.01 * (SNOW_BOX.z1 - SNOW_BOX.z0);
    flakeDrift[i] = 0.3 + ((i * 13) % 7) * 0.08;
  }
  const flakeGeometry = new BufferGeometry();
  flakeGeometry.setAttribute('position', new BufferAttribute(flakeData, 3));
  const snowfall = new Points(
    flakeGeometry,
    new PointsMaterial({ color: 0xffffff, size: 0.28, sizeAttenuation: true }),
  );
  snowfall.frustumCulled = false;
  snowfall.visible = false;
  scene.add(snowfall);

  // Desert extras: six cartoon cacti behind the play line and a distant pyramid.
  const desert = new Group();
  const cactusMaterial = new MeshLambertMaterial({ color: 0x4fa04a });
  const trunkGeometry = new CylinderGeometry(0.35, 0.4, 2.4, 12);
  const armGeometry = new CylinderGeometry(0.22, 0.22, 0.9, 10);
  const upGeometry = new CylinderGeometry(0.22, 0.22, 0.9, 10);
  [
    [4, -6, 1],
    [12, -9, 1.3],
    [42, -7, 1.1],
    [48, -10, 1.5],
    [54, -6, 0.9],
    [19, -13, 1.4],
  ].forEach(([x, z, s]) => {
    const cactus = new Group();
    const trunk = new Mesh(trunkGeometry, cactusMaterial);
    trunk.position.y = 1.2;
    cactus.add(trunk);
    for (const side of [-1, 1]) {
      const arm = new Mesh(armGeometry, cactusMaterial);
      arm.rotation.z = Math.PI / 2;
      arm.position.set(side * 0.55, 1.2 + side * 0.15, 0);
      const up = new Mesh(upGeometry, cactusMaterial);
      up.position.set(side * 0.95, 1.7 + side * 0.15, 0);
      cactus.add(arm, up);
    }
    cactus.position.set(x, 0, z);
    cactus.scale.setScalar(s);
    desert.add(cactus);
  });
  const pyramid = new Mesh(
    new ConeGeometry(9, 8, 4),
    new MeshLambertMaterial({ color: 0xd9b36a, flatShading: true }),
  );
  pyramid.rotation.y = Math.PI / 4;
  pyramid.position.set(32, 4, -35);
  desert.add(pyramid);
  desert.visible = false;
  scene.add(desert);

  // Five puffy clouds drifting slowly to the right, and round again.
  const clouds: { group: Group; speed: number }[] = [];
  const puff = new SphereGeometry(1, 12, 8);
  const white = new MeshBasicMaterial({ color: 0xffffff });
  for (let i = 0; i < CLOUDS; i++) {
    const group = new Group();
    for (let k = 0; k < 4; k++) {
      const ball = new Mesh(puff, white);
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
  const sunMaterial = sunDisc.material as MeshBasicMaterial;

  return {
    update(delta, elapsed) {
      for (const c of clouds) {
        c.group.position.x += c.speed * delta;
        if (c.group.position.x > 100) c.group.position.x = -50;
      }
      if (snowfall.visible) {
        for (let i = 0; i < SNOWFLAKES; i++) {
          let y = flakeData[i * 3 + 1] - SNOW_FALL * delta;
          if (y < 0) y += SNOW_BOX.y1;
          flakeData[i * 3 + 1] = y;
          flakeData[i * 3] += Math.sin(elapsed * 0.7 + i) * flakeDrift[i] * delta;
        }
        flakeGeometry.attributes.position.needsUpdate = true;
      }
    },
    setWorld(theme) {
      (scene.background as Color).set(theme.sky);
      grassMaterial.color.set(theme.ground);
      dirtMaterial.color.set(theme.dirt);
      theme.hills.forEach((color, i) => hillMaterials[i].color.set(color));
      const isDesert = theme.extras === 'desert';
      for (const cap of caps) cap.visible = theme.extras === 'snow';
      snowfall.visible = theme.extras === 'snow';
      desert.visible = isDesert;
      hillList.forEach((hill) => hill.scale.set(...(isDesert ? DUNE_SCALE : HILL_SCALE)));
      // A big pale sun disc in the desert.
      sunDisc.scale.setScalar(isDesert ? 2.2 : 1);
      sunMaterial.color.set(isDesert ? 0xfff8dc : 0xfff3b0);
    },
  };
}
