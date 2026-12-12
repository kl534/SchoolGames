/** The sky, grass, dirt, hills and clouds of the siege field. */
import {
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Fog,
  DirectionalLight,
  Group,
  HemisphereLight,
  BufferAttribute,
  BoxGeometry,
  BufferGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  AdditiveBlending,
  Points,
  PointsMaterial,
  SphereGeometry,
  type Scene,
} from 'three';
import { buildCaves } from './caves';
import { buildPirate } from './pirate';
import { buildCandy } from './candy';
import { buildMoon } from './moon';
import { buildJungle } from './jungle';
import { buildHaunted } from './haunted';
import { buildFactory } from './factory';
import { FORT_X } from './forts';
import { WORLDS, type WorldTheme } from './worlds';

const CLOUDS = 5;
const HILLS = 12;
const HILL_SCALE: [number, number, number] = [1.6, 0.55, 1];
const DUNE_SCALE: [number, number, number] = [2.4, 0.32, 1]; // wider and lower
const FIREFLIES = 20;
const SMOKE_PUFFS = 9;
const EMBERS = 28;
const VOLCANO = { x: 30, z: -46, height: 24 };
const SWAMP_FOG = { color: 0x7a8f9e, near: 30, far: 90 };
const ISLANDS = 5;
const BIRDS = 4;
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

  // Swamp extras: crooked dead trees behind the play line, dark puddles with lily pads and
  // fireflies drifting about.
  const swamp = new Group();
  const deadWood = new MeshLambertMaterial({ color: 0x4a3a2c });
  const trunkPart = new CylinderGeometry(0.16, 0.3, 3.2, 7);
  const limbPart = new CylinderGeometry(0.05, 0.12, 1.6, 6);
  [
    [-3, -7, 1.0, 0.12],
    [8, -11, 1.3, -0.15],
    [16, -8, 0.9, 0.18],
    [37, -9, 1.2, -0.1],
    [45, -12, 1.5, 0.14],
    [55, -7, 1.0, -0.18],
    [28, -16, 1.6, 0.1],
  ].forEach(([x, z, scale, lean]) => {
    const tree = new Group();
    const trunk = new Mesh(trunkPart, deadWood);
    trunk.position.y = 1.6;
    trunk.rotation.z = lean;
    tree.add(trunk);
    for (const side of [-1, 1]) {
      const limb = new Mesh(limbPart, deadWood);
      limb.position.set(side * 0.55 + lean * 2, 2.9 + side * 0.2, 0);
      limb.rotation.z = -side * 0.9 + lean;
      tree.add(limb);
    }
    tree.position.set(x, 0, z);
    tree.scale.setScalar(scale);
    swamp.add(tree);
  });
  const puddleMaterial = new MeshLambertMaterial({ color: 0x2f3d33 });
  const padMaterial = new MeshLambertMaterial({ color: 0x5f9a45 });
  const padGeometry = new CircleGeometry(0.4, 14, 0.5, Math.PI * 2 - 0.9);
  [
    [10, 3.5, 1.6],
    [40, 3.2, 1.9],
    [-2, 5.5, 1.4],
    [52, 5.8, 1.7],
    [19, -4.5, 1.8],
    [33, -5, 1.5],
  ].forEach(([x, z, r], k) => {
    const puddle = new Mesh(new CircleGeometry(r, 20), puddleMaterial);
    puddle.rotation.x = -Math.PI / 2;
    puddle.scale.y = 0.6;
    puddle.position.set(x, 0.02, z);
    swamp.add(puddle);
    for (let n = 0; n < 3; n++) {
      const pad = new Mesh(padGeometry, padMaterial);
      pad.rotation.x = -Math.PI / 2;
      pad.rotation.z = k + n * 2;
      pad.position.set(x + (n - 1) * r * 0.45, 0.03, z + (((n * 5) % 3) - 1) * r * 0.2);
      swamp.add(pad);
    }
  });
  const flyData = new Float32Array(FIREFLIES * 3);
  const flyHome = new Float32Array(FIREFLIES * 3);
  for (let i = 0; i < FIREFLIES; i++) {
    flyHome[i * 3] = -4 + ((i * 37) % 100) * 0.01 * 62;
    flyHome[i * 3 + 1] = 1 + ((i * 53) % 100) * 0.01 * 8;
    flyHome[i * 3 + 2] = -10 + ((i * 71) % 100) * 0.01 * 14;
  }
  flyData.set(flyHome);
  const flyGeometry = new BufferGeometry();
  flyGeometry.setAttribute('position', new BufferAttribute(flyData, 3));
  const fireflies = new Points(
    flyGeometry,
    new PointsMaterial({
      color: 0xe4ff6a,
      size: 0.4,
      sizeAttenuation: true,
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  );
  fireflies.frustumCulled = false;
  swamp.add(fireflies);
  swamp.visible = false;
  scene.add(swamp);

  // Volcano extras: a big dark cone behind the forts with a glowing crater and a slow smoke plume,
  // glowing cracks in the ground and a few drifting embers.
  const volcano = new Group();
  const cone = new Mesh(
    new CylinderGeometry(3.2, 22, VOLCANO.height, 22),
    new MeshLambertMaterial({ color: 0x2b2326, flatShading: true }),
  );
  cone.position.set(VOLCANO.x, VOLCANO.height / 2, VOLCANO.z);
  volcano.add(cone);
  const lavaMaterial = new MeshBasicMaterial({ color: 0xff7a1a });
  const crater = new Mesh(new CircleGeometry(3.2, 22), lavaMaterial);
  crater.rotation.x = -Math.PI / 2;
  crater.position.set(VOLCANO.x, VOLCANO.height + 0.05, VOLCANO.z);
  volcano.add(crater);
  const glow = new Mesh(
    new SphereGeometry(3.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    new MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.35, depthWrite: false }),
  );
  glow.position.set(VOLCANO.x, VOLCANO.height, VOLCANO.z);
  volcano.add(glow);
  // Two lava runs down the cone's front.
  [-0.5, 0.45].forEach((lean, k) => {
    const run = new Mesh(new PlaneGeometry(0.9, 11), lavaMaterial);
    run.position.set(VOLCANO.x + lean * 5.5, VOLCANO.height - 6.2 - k, VOLCANO.z + 8.6 - k * 0.4);
    run.rotation.set(-0.38, 0, -lean * 0.45);
    volcano.add(run);
  });
  // The plume: grey puffs that rise from the crater, grow and fade, one after another.
  const smokeMaterials: MeshBasicMaterial[] = [];
  const smoke: Mesh[] = [];
  const smokeGeometry = new SphereGeometry(1, 10, 8);
  for (let i = 0; i < SMOKE_PUFFS; i++) {
    const material = new MeshBasicMaterial({
      color: 0x5c5658,
      transparent: true,
      depthWrite: false,
    });
    const puff = new Mesh(smokeGeometry, material);
    smokeMaterials.push(material);
    smoke.push(puff);
    volcano.add(puff);
  }
  // Glowing cracks: thin emissive strips lying in the dark ground.
  [
    [2, 4.5, 3.2, 0.3],
    [9, 6.5, 2.4, -0.5],
    [-3, 3.2, 2.0, 0.8],
    [15, 4.0, 2.8, -0.2],
    [40, 4.8, 3.0, 0.4],
    [47, 3.4, 2.2, -0.7],
    [54, 6.0, 2.6, 0.1],
    [33, -4.5, 3.5, 0.6],
    [22, -6.0, 3.0, -0.3],
  ].forEach(([x, z, length, turn]) => {
    const crack = new Mesh(new PlaneGeometry(length, 0.14), lavaMaterial);
    crack.rotation.set(-Math.PI / 2, 0, turn);
    crack.position.set(x, 0.03, z);
    volcano.add(crack);
  });
  const emberData = new Float32Array(EMBERS * 3);
  const emberHome = new Float32Array(EMBERS * 3);
  for (let i = 0; i < EMBERS; i++) {
    emberHome[i * 3] = -4 + ((i * 37) % 100) * 0.01 * 62;
    emberHome[i * 3 + 1] = ((i * 53) % 100) * 0.01 * 14;
    emberHome[i * 3 + 2] = -9 + ((i * 71) % 100) * 0.01 * 14;
  }
  emberData.set(emberHome);
  const emberGeometry = new BufferGeometry();
  emberGeometry.setAttribute('position', new BufferAttribute(emberData, 3));
  const embers = new Points(
    emberGeometry,
    new PointsMaterial({
      color: 0xff9a3c,
      size: 0.3,
      sizeAttenuation: true,
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  );
  embers.frustumCulled = false;
  volcano.add(embers);
  volcano.visible = false;
  scene.add(volcano);

  // Sky Castle extras: the ground is a soft white cloud bank (the plane plus a row of big
  // overlapping spheres along its back edge and a few in front, below the play line), five
  // floating islands far behind that bob slowly, and a few birds gliding across.
  const sky = new Group();
  const bankMaterial = new MeshLambertMaterial({ color: 0xffffff });
  const bank = new SphereGeometry(1, 14, 8);
  for (let i = 0; i < 34; i++) {
    const ball = new Mesh(bank, bankMaterial);
    const r = 2 + ((i * 7) % 5) * 0.35;
    ball.scale.set(1.5, 0.7, 1);
    ball.position.set(-30 + i * 3.4, -0.3 - ((i * 3) % 3) * 0.15, -5.5 - ((i * 5) % 4) * 0.8);
    ball.scale.multiplyScalar(r / 2);
    sky.add(ball);
  }
  for (let i = 0; i < 7; i++) {
    const ball = new Mesh(bank, bankMaterial);
    ball.scale.set(3.4, 1.4, 2);
    ball.position.set(-4 + i * 11, -1.3 - (i % 2) * 0.4, 9 + (i % 3) * 1.5);
    sky.add(ball);
  }
  const rockMaterial = new MeshLambertMaterial({ color: 0x8a6a4a, flatShading: true });
  const grassTop = new MeshLambertMaterial({ color: 0x7ccf5a });
  const stoneMaterial = new MeshLambertMaterial({ color: 0xece6f3 });
  const roofMaterial = new MeshLambertMaterial({ color: 0xe55a5a });
  const islands: { group: Group; home: number; speed: number }[] = [];
  for (let i = 0; i < ISLANDS; i++) {
    const group = new Group();
    const r = 4.5 + ((i * 3) % 4) * 1.2;
    const under = new Mesh(new ConeGeometry(r, r * 1.4, 9), rockMaterial);
    under.rotation.x = Math.PI;
    under.position.y = -r * 0.7;
    group.add(under);
    const top = new Mesh(new CylinderGeometry(r, r * 0.95, 0.5, 12), grassTop);
    group.add(top);
    if (i === 2) {
      // The one with a tiny tower.
      const tower = new Mesh(new CylinderGeometry(0.7, 0.8, 3, 8), stoneMaterial);
      tower.position.set(0.5, 1.7, 0);
      group.add(tower);
      const roof = new Mesh(new ConeGeometry(1.0, 1.4, 8), roofMaterial);
      roof.position.set(0.5, 3.9, 0);
      group.add(roof);
    }
    const home = 7 + ((i * 5) % 4) * 3.5;
    group.position.set(-6 + i * 17, home, -30 - i * 6);
    islands.push({ group, home, speed: 0.4 + i * 0.13 });
    sky.add(group);
  }
  const birdMaterial = new MeshBasicMaterial({ color: 0x6a4a5a });
  const birds: { group: Group; wings: Mesh[]; speed: number }[] = [];
  for (let i = 0; i < BIRDS; i++) {
    const group = new Group();
    const wings = [-1, 1].map((side) => {
      const wing = new Mesh(new BoxGeometry(0.9, 0.1, 0.1), birdMaterial);
      wing.position.x = side * 0.42;
      wing.rotation.z = side * -0.4;
      group.add(wing);
      return wing;
    });
    group.position.set(-10 + i * 22, 13 + (i % 3) * 3, -18 - (i % 2) * 6);
    group.scale.setScalar(1.3);
    birds.push({ group, wings, speed: 1.6 + i * 0.4 });
    sky.add(group);
  }
  sky.visible = false;
  scene.add(sky);

  // Crystal Caves extras: a dark roof with stalactites, glowing crystals and mushrooms, motes.
  const caves = buildCaves();
  scene.add(caves.group);

  // Pirate Cove extras: a sea band, palm trees, a goblin pirate ship, seagulls and a treasure chest.
  const pirate = buildPirate();
  scene.add(pirate.group);

  // Candy Land extras: gumdrop hills, lollipop trees, candy canes, a chocolate river and sprinkles.
  const candy = buildCandy();
  scene.add(candy.group);

  // Moon Base extras: stars, the Earth, craters, domes, antennas and a parked rocket.
  const moon = buildMoon();
  scene.add(moon.group);

  // Jungle Temple extras: leafy trees, vines, a waterfall, a temple, parrots and monkeys.
  const jungle = buildJungle();
  scene.add(jungle.group);

  // Haunted Castle extras: a moon, a castle, fences, pumpkins, bats, ghosts and mist.
  const haunted = buildHaunted();
  scene.add(haunted.group);

  // Robot Factory extras: a steel wall with gears, steam pipes, blinking lights and a waving robot arm.
  const factory = buildFactory();
  scene.add(factory.group);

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
  const sunMaterial = sunDisc.material as MeshBasicMaterial;

  return {
    update(delta, elapsed) {
      for (const c of clouds) {
        c.group.position.x += c.speed * delta;
        if (c.group.position.x > 100) c.group.position.x = -50;
      }
      if (sky.visible) {
        for (const isle of islands) {
          isle.group.position.y = isle.home + Math.sin(elapsed * isle.speed) * 0.6;
        }
        birds.forEach((b, i) => {
          b.group.position.x += b.speed * delta;
          if (b.group.position.x > 90) b.group.position.x = -20;
          b.group.position.y += Math.sin(elapsed * 0.6 + i) * 0.4 * delta;
          const flap = Math.sin(elapsed * 5 + i * 2) * 0.35;
          b.wings[0].rotation.z = -0.4 + flap;
          b.wings[1].rotation.z = 0.4 - flap;
        });
      }
      if (caves.group.visible) caves.update(elapsed);
      if (pirate.group.visible) pirate.update(elapsed, delta);
      if (candy.group.visible) candy.update(elapsed, delta);
      if (moon.group.visible) moon.update(elapsed);
      if (jungle.group.visible) jungle.update(elapsed, delta);
      if (haunted.group.visible) haunted.update(elapsed);
      if (factory.group.visible) factory.update(elapsed);
      if (swamp.visible) {
        for (let i = 0; i < FIREFLIES; i++) {
          flyData[i * 3] = flyHome[i * 3] + Math.sin(elapsed * 0.5 + i * 1.7) * 1.2;
          flyData[i * 3 + 1] = flyHome[i * 3 + 1] + Math.sin(elapsed * 0.8 + i * 2.3) * 0.7;
          flyData[i * 3 + 2] = flyHome[i * 3 + 2] + Math.cos(elapsed * 0.4 + i) * 0.8;
        }
        flyGeometry.attributes.position.needsUpdate = true;
      }
      if (volcano.visible) {
        smoke.forEach((puff, i) => {
          // Each puff lives 9 s: it rises from the crater, swells and fades; they are spread evenly.
          const age = ((elapsed + (i * 9) / SMOKE_PUFFS) % 9) / 9;
          puff.position.set(
            VOLCANO.x + Math.sin(age * 3 + i) * 1.5 + age * 6,
            VOLCANO.height + 2 + age * 16,
            VOLCANO.z + 1,
          );
          puff.scale.setScalar(1.6 + age * 3.4);
          smokeMaterials[i].opacity = 0.7 * Math.sin(Math.PI * Math.min(1, age * 1.15)) ** 1.2;
        });
        for (let i = 0; i < EMBERS; i++) {
          emberData[i * 3] = emberHome[i * 3] + Math.sin(elapsed * 0.4 + i * 1.3) * 1.0;
          emberData[i * 3 + 1] = (emberHome[i * 3 + 1] + elapsed * (0.8 + (i % 5) * 0.15)) % 15;
          emberData[i * 3 + 2] = emberHome[i * 3 + 2];
        }
        emberGeometry.attributes.position.needsUpdate = true;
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
      swamp.visible = theme.extras === 'swamp';
      volcano.visible = theme.extras === 'volcano';
      const isSky = theme.extras === 'sky';
      sky.visible = isSky;
      const isCaves = theme.extras === 'caves';
      caves.group.visible = isCaves;
      const isPirate = theme.extras === 'pirate';
      pirate.group.visible = isPirate;
      const isCandy = theme.extras === 'candy';
      candy.group.visible = isCandy;
      const isMoon = theme.extras === 'moon';
      moon.group.visible = isMoon;
      jungle.group.visible = theme.extras === 'jungle';
      const isHaunted = theme.extras === 'haunted';
      haunted.group.visible = isHaunted;
      const isFactory = theme.extras === 'factory';
      factory.group.visible = isFactory;
      // Underground and on the Moon: no clouds or sun disc. The caves light is a little dimmer and
      // cooler; the Moon's a little bright and cool, so everything reads clearly.
      for (const c of clouds) c.group.visible = !isCaves && !isMoon && !isHaunted && !isFactory;
      sunDisc.visible = !isCaves && !isMoon && !isHaunted && !isFactory;
      hemi.color.set(isCaves ? 0xb4b8ff : isMoon ? 0xdfe6ff : isHaunted ? 0xc9c0ff : 0xffffff);
      hemi.intensity = isCaves ? 1.2 : isMoon ? 1.7 : isHaunted ? 1.5 : 1.4;
      sun.color.set(isCaves ? 0xc8d0ff : isMoon ? 0xe6edff : isHaunted ? 0xd8d0ff : 0xffffff);
      sun.intensity = isCaves ? 1.35 : isMoon ? 1.7 : isHaunted ? 1.55 : 1.6;
      // A soft grey-green mist in the swamp, and none anywhere else.
      scene.fog =
        theme.extras === 'swamp' ? new Fog(SWAMP_FOG.color, SWAMP_FOG.near, SWAMP_FOG.far) : null;
      hillList.forEach((hill) =>
        hill.scale.set(...(isDesert || isPirate || isCandy || isMoon ? DUNE_SCALE : HILL_SCALE)),
      );
      // A big pale sun disc in the desert.
      sunDisc.scale.setScalar(isDesert ? 2.2 : isSky ? 3.4 : 1);
      sunDisc.position.set(isSky ? 14 : -10, isSky ? 9 : 28, -60);
      sunMaterial.color.set(isDesert ? 0xfff8dc : isSky ? 0xff8f3d : 0xfff3b0);
      // Grey ash clouds in the Volcano, pink and gold ones at sunset in the sky.
      white.color.set(
        theme.extras === 'volcano' ? 0x8c7b7a : theme.extras === 'sky' ? 0xffc2d8 : 0xffffff,
      );
      whiteAlt.color.set(
        theme.extras === 'volcano' ? 0x8c7b7a : theme.extras === 'sky' ? 0xffe0a0 : 0xffffff,
      );
    },
  };
}
