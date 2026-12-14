/**
 * The scenery kit: one builder per `SceneryPart` (`scenery-parts.ts`), and `buildWorldScenery`, which
 * builds a world's list of parts. Parts that are reusable props take their numbers and colours from
 * the data; a few are named one-offs wrapping a scene module (`caves.ts`, `pirate.ts`, ...). Nothing
 * here knows which world it is in: the world's list says it all. Three.js only.
 */
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  Points,
  PointsMaterial,
  SphereGeometry,
  type Scene,
} from 'three';
import { buildCaves } from './caves';
import { buildCandy } from './candy';
import { buildFactory } from './factory';
import { buildHaunted } from './haunted';
import { buildJungle } from './jungle';
import { buildMoon } from './moon';
import { buildPirate } from './pirate';
import { buildReef } from './reef';
import { buildDojo } from './dojo';
import { buildCircus } from './circus';
import { buildDino } from './dino';
import { buildDragon } from './dragon';
import { buildWestern } from './western';
import type { SceneryPart } from './scenery-parts';

/** The same everywhere (hills, lights): what a world's parts change and `reset` puts back. */
export const HILL_SCALE: [number, number, number] = [1.6, 0.55, 1];
export const DUNE_SCALE: [number, number, number] = [2.4, 0.32, 1]; // wider and lower
export const DEFAULT_LIGHT = {
  hemi: 0xffffff,
  hemiIntensity: 1.4,
  sun: 0xffffff,
  sunIntensity: 1.6,
};
export const DEFAULT_SUN_DISC = { scale: 1, x: -10, y: 28, color: 0xfff3b0 };

/** What a part may change in the shared scene: the things every world has. */
export interface SceneryEnv {
  scene: Scene;
  hemi: HemisphereLight;
  sun: DirectionalLight;
  /** The white caps on the hills (hidden unless a part shows them). */
  caps: Mesh[];
  hills: Mesh[];
  clouds: { groups: Group[]; white: MeshBasicMaterial; whiteAlt: MeshBasicMaterial };
  sunDisc: Mesh;
}

/** Puts the shared scene back to the plain look (before a world's parts change it). */
export function resetEnv(env: SceneryEnv): void {
  for (const cap of env.caps) cap.visible = false;
  env.hills.forEach((hill) => hill.scale.set(...HILL_SCALE));
  for (const c of env.clouds.groups) c.visible = true;
  env.clouds.white.color.set(0xffffff);
  env.clouds.whiteAlt.color.set(0xffffff);
  env.sunDisc.visible = true;
  setSunDisc(env, DEFAULT_SUN_DISC);
  env.hemi.color.set(DEFAULT_LIGHT.hemi);
  env.hemi.intensity = DEFAULT_LIGHT.hemiIntensity;
  env.sun.color.set(DEFAULT_LIGHT.sun);
  env.sun.intensity = DEFAULT_LIGHT.sunIntensity;
  env.scene.fog = null;
}

function setSunDisc(
  env: SceneryEnv,
  d: { scale: number; x: number; y: number; color: number },
): void {
  env.sunDisc.scale.setScalar(d.scale);
  env.sunDisc.position.set(d.x, d.y, -60);
  (env.sunDisc.material as MeshBasicMaterial).color.set(d.color);
}

/** A built part: props to show with the world, a per-frame update, and what it changes in the env. */
export interface BuiltPart {
  group?: Group;
  update?(delta: number, elapsed: number): void;
  apply?(env: SceneryEnv): void;
}

type Part<K extends SceneryPart['part']> = Extract<SceneryPart, { part: K }>;
type Builders = { [K in SceneryPart['part']]: (p: Part<K>) => BuiltPart };

const SNOW_BOX = { x0: -8, x1: 60, y1: 22, z0: -14, z1: 9 };
const VOLCANO = { x: 30, z: -46, height: 24 };
const SMOKE_PUFFS = 9;

const PROPS: Pick<
  Builders,
  | 'snow'
  | 'cacti'
  | 'pyramid'
  | 'dead-trees'
  | 'puddles'
  | 'fireflies'
  | 'volcano'
  | 'cracks'
  | 'embers'
  | 'cloud-bank'
  | 'islands'
  | 'birds'
> = {
  snow: (p) => {
    const group = new Group();
    // Snowflakes: small white points that fall slowly and wrap around the view.
    const flakeData = new Float32Array(p.flakes * 3);
    const flakeDrift = new Float32Array(p.flakes);
    for (let i = 0; i < p.flakes; i++) {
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

    group.add(snowfall);
    return {
      group,
      apply: (env) => env.caps.forEach((cap) => (cap.visible = true)),
      update(delta, elapsed) {
        for (let i = 0; i < p.flakes; i++) {
          let y = flakeData[i * 3 + 1] - p.fall * delta;
          if (y < 0) y += SNOW_BOX.y1;
          flakeData[i * 3 + 1] = y;
          flakeData[i * 3] += Math.sin(elapsed * 0.7 + i) * flakeDrift[i] * delta;
        }
        flakeGeometry.attributes.position.needsUpdate = true;
      },
    };
  },
  cacti: (p) => {
    const group = new Group();
    const cactusMaterial = new MeshLambertMaterial({ color: 0x4fa04a });
    const trunkGeometry = new CylinderGeometry(0.35, 0.4, 2.4, 12);
    const armGeometry = new CylinderGeometry(0.22, 0.22, 0.9, 10);
    const upGeometry = new CylinderGeometry(0.22, 0.22, 0.9, 10);
    p.at.forEach(([x, z, s]) => {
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
      group.add(cactus);
    });
    return { group };
  },
  pyramid: () => {
    const group = new Group();
    const pyramid = new Mesh(
      new ConeGeometry(9, 8, 4),
      new MeshLambertMaterial({ color: 0xd9b36a, flatShading: true }),
    );
    pyramid.rotation.y = Math.PI / 4;
    pyramid.position.set(32, 4, -35);
    group.add(pyramid);
    return { group };
  },
  'dead-trees': (p) => {
    const group = new Group();
    const deadWood = new MeshLambertMaterial({ color: 0x4a3a2c });
    const trunkPart = new CylinderGeometry(0.16, 0.3, 3.2, 7);
    const limbPart = new CylinderGeometry(0.05, 0.12, 1.6, 6);
    p.at.forEach(([x, z, scale, lean]) => {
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
      group.add(tree);
    });
    return { group };
  },
  puddles: (p) => {
    const group = new Group();
    const puddleMaterial = new MeshLambertMaterial({ color: 0x2f3d33 });
    const padMaterial = new MeshLambertMaterial({ color: 0x5f9a45 });
    const padGeometry = new CircleGeometry(0.4, 14, 0.5, Math.PI * 2 - 0.9);
    p.at.forEach(([x, z, r], k) => {
      const puddle = new Mesh(new CircleGeometry(r, 20), puddleMaterial);
      puddle.rotation.x = -Math.PI / 2;
      puddle.scale.y = 0.6;
      puddle.position.set(x, 0.02, z);
      group.add(puddle);
      for (let n = 0; n < 3; n++) {
        const pad = new Mesh(padGeometry, padMaterial);
        pad.rotation.x = -Math.PI / 2;
        pad.rotation.z = k + n * 2;
        pad.position.set(x + (n - 1) * r * 0.45, 0.03, z + (((n * 5) % 3) - 1) * r * 0.2);
        group.add(pad);
      }
    });
    return { group };
  },
  fireflies: (p) => {
    const group = new Group();
    const flyData = new Float32Array(p.count * 3);
    const flyHome = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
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
    group.add(fireflies);
    return {
      group,
      update(_delta, elapsed) {
        for (let i = 0; i < p.count; i++) {
          flyData[i * 3] = flyHome[i * 3] + Math.sin(elapsed * 0.5 + i * 1.7) * 1.2;
          flyData[i * 3 + 1] = flyHome[i * 3 + 1] + Math.sin(elapsed * 0.8 + i * 2.3) * 0.7;
          flyData[i * 3 + 2] = flyHome[i * 3 + 2] + Math.cos(elapsed * 0.4 + i) * 0.8;
        }
        flyGeometry.attributes.position.needsUpdate = true;
      },
    };
  },
  volcano: () => {
    const group = new Group();
    const cone = new Mesh(
      new CylinderGeometry(3.2, 22, VOLCANO.height, 22),
      new MeshLambertMaterial({ color: 0x2b2326, flatShading: true }),
    );
    cone.position.set(VOLCANO.x, VOLCANO.height / 2, VOLCANO.z);
    group.add(cone);
    const lavaMaterial = new MeshBasicMaterial({ color: 0xff7a1a });
    const crater = new Mesh(new CircleGeometry(3.2, 22), lavaMaterial);
    crater.rotation.x = -Math.PI / 2;
    crater.position.set(VOLCANO.x, VOLCANO.height + 0.05, VOLCANO.z);
    group.add(crater);
    const glow = new Mesh(
      new SphereGeometry(3.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      new MeshBasicMaterial({
        color: 0xffb347,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      }),
    );
    glow.position.set(VOLCANO.x, VOLCANO.height, VOLCANO.z);
    group.add(glow);
    // Two lava runs down the cone's front.
    [-0.5, 0.45].forEach((lean, k) => {
      const run = new Mesh(new PlaneGeometry(0.9, 11), lavaMaterial);
      run.position.set(VOLCANO.x + lean * 5.5, VOLCANO.height - 6.2 - k, VOLCANO.z + 8.6 - k * 0.4);
      run.rotation.set(-0.38, 0, -lean * 0.45);
      group.add(run);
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
      group.add(puff);
    }
    return {
      group,
      update(_delta, elapsed) {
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
      },
    };
  },
  cracks: (p) => {
    const group = new Group();
    const lavaMaterial = new MeshBasicMaterial({ color: 0xff7a1a });
    // Glowing cracks: thin emissive strips lying in the dark ground.
    p.at.forEach(([x, z, length, turn]) => {
      const crack = new Mesh(new PlaneGeometry(length, 0.14), lavaMaterial);
      crack.rotation.set(-Math.PI / 2, 0, turn);
      crack.position.set(x, 0.03, z);
      group.add(crack);
    });
    return { group };
  },
  embers: (p) => {
    const group = new Group();
    const emberData = new Float32Array(p.count * 3);
    const emberHome = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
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
    group.add(embers);
    return {
      group,
      update(_delta, elapsed) {
        for (let i = 0; i < p.count; i++) {
          emberData[i * 3] = emberHome[i * 3] + Math.sin(elapsed * 0.4 + i * 1.3) * 1.0;
          emberData[i * 3 + 1] = (emberHome[i * 3 + 1] + elapsed * (0.8 + (i % 5) * 0.15)) % 15;
          emberData[i * 3 + 2] = emberHome[i * 3 + 2];
        }
        emberGeometry.attributes.position.needsUpdate = true;
      },
    };
  },
  'cloud-bank': () => {
    const group = new Group();
    const bankMaterial = new MeshLambertMaterial({ color: 0xffffff });
    const bank = new SphereGeometry(1, 14, 8);
    for (let i = 0; i < 34; i++) {
      const ball = new Mesh(bank, bankMaterial);
      const r = 2 + ((i * 7) % 5) * 0.35;
      ball.scale.set(1.5, 0.7, 1);
      ball.position.set(-30 + i * 3.4, -0.3 - ((i * 3) % 3) * 0.15, -5.5 - ((i * 5) % 4) * 0.8);
      ball.scale.multiplyScalar(r / 2);
      group.add(ball);
    }
    for (let i = 0; i < 7; i++) {
      const ball = new Mesh(bank, bankMaterial);
      ball.scale.set(3.4, 1.4, 2);
      ball.position.set(-4 + i * 11, -1.3 - (i % 2) * 0.4, 9 + (i % 3) * 1.5);
      group.add(ball);
    }
    return { group };
  },
  islands: (p) => {
    const group = new Group();
    const rockMaterial = new MeshLambertMaterial({ color: 0x8a6a4a, flatShading: true });
    const grassTop = new MeshLambertMaterial({ color: 0x7ccf5a });
    const stoneMaterial = new MeshLambertMaterial({ color: 0xece6f3 });
    const roofMaterial = new MeshLambertMaterial({ color: 0xe55a5a });
    const islands: { group: Group; home: number; speed: number }[] = [];
    for (let i = 0; i < p.count; i++) {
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
      group.add(group);
    }
    return {
      group,
      update(_delta, elapsed) {
        for (const isle of islands) {
          isle.group.position.y = isle.home + Math.sin(elapsed * isle.speed) * 0.6;
        }
      },
    };
  },
  birds: (p) => {
    const group = new Group();
    const birdMaterial = new MeshBasicMaterial({ color: 0x6a4a5a });
    const birds: { group: Group; wings: Mesh[]; speed: number }[] = [];
    for (let i = 0; i < p.count; i++) {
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
      group.add(group);
    }
    return {
      group,
      update(delta, elapsed) {
        birds.forEach((b, i) => {
          b.group.position.x += b.speed * delta;
          if (b.group.position.x > 90) b.group.position.x = -20;
          b.group.position.y += Math.sin(elapsed * 0.6 + i) * 0.4 * delta;
          const flap = Math.sin(elapsed * 5 + i * 2) * 0.35;
          b.wings[0].rotation.z = -0.4 + flap;
          b.wings[1].rotation.z = 0.4 - flap;
        });
      },
    };
  },
};

const BUILDERS: Builders = {
  dunes: () => ({ apply: (env) => env.hills.forEach((hill) => hill.scale.set(...DUNE_SCALE)) }),
  'no-sky': () => ({
    apply(env) {
      for (const c of env.clouds.groups) c.visible = false;
      env.sunDisc.visible = false;
    },
  }),
  lighting: (p) => ({
    apply(env) {
      env.hemi.color.set(p.hemi);
      env.hemi.intensity = p.hemiIntensity;
      env.sun.color.set(p.sun);
      env.sun.intensity = p.sunIntensity;
    },
  }),
  'sun-disc': (p) => ({ apply: (env) => setSunDisc(env, p) }),
  'cloud-tint': (p) => ({
    apply(env) {
      env.clouds.white.color.set(p.a);
      env.clouds.whiteAlt.color.set(p.b);
    },
  }),
  fog: (p) => ({ apply: (env) => (env.scene.fog = new Fog(p.color, p.near, p.far)) }),
  // The scene modules: one-offs that build their whole scene.
  caves: () => {
    const m = buildCaves();
    return { group: m.group, update: (_d, e) => m.update(e) };
  },
  pirate: () => {
    const m = buildPirate();
    return { group: m.group, update: (d, e) => m.update(e, d) };
  },
  candy: () => {
    const m = buildCandy();
    return { group: m.group, update: (d, e) => m.update(e, d) };
  },
  moon: () => {
    const m = buildMoon();
    return { group: m.group, update: (_d, e) => m.update(e) };
  },
  jungle: () => {
    const m = buildJungle();
    return { group: m.group, update: (d, e) => m.update(e, d) };
  },
  haunted: () => {
    const m = buildHaunted();
    return { group: m.group, update: (_d, e) => m.update(e) };
  },
  factory: () => {
    const m = buildFactory();
    return { group: m.group, update: (_d, e) => m.update(e) };
  },
  reef: () => {
    const m = buildReef();
    return { group: m.group, update: (d, e) => m.update(e, d) };
  },
  western: () => {
    const m = buildWestern();
    return { group: m.group, update: (d, e) => m.update(e, d) };
  },
  dojo: () => {
    const m = buildDojo();
    return { group: m.group, update: (d, e) => m.update(e, d) };
  },
  dino: () => {
    const m = buildDino();
    return { group: m.group, update: (d, e) => m.update(e, d) };
  },
  circus: () => {
    const m = buildCircus();
    return { group: m.group, update: (d, e) => m.update(e, d) };
  },
  dragon: () => {
    const m = buildDragon();
    return { group: m.group, update: (d, e) => m.update(e, d) };
  },
  ...PROPS,
};

/** One world's scenery, built from its parts: show `group` while the world is on. */
export interface WorldScenery {
  group: Group;
  update(delta: number, elapsed: number): void;
  /** Changes the shared scene as the world's parts say (after `resetEnv`). */
  apply(env: SceneryEnv): void;
}

export function buildWorldScenery(parts: readonly SceneryPart[]): WorldScenery {
  const group = new Group();
  const built = parts.map((p) => (BUILDERS[p.part] as (p: SceneryPart) => BuiltPart)(p));
  for (const b of built) {
    if (b.group) {
      b.group.visible = true;
      group.add(b.group);
    }
  }
  return {
    group,
    update(delta, elapsed) {
      for (const b of built) b.update?.(delta, elapsed);
    },
    apply(env) {
      for (const b of built) b.apply?.(env);
    },
  };
}
