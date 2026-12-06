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

export const SKY_COLOR = 0x9fd8ff;
export const GRASS_COLOR = 0x6abf4b;
const DIRT_COLOR = 0xb08a5a;
const HILL_COLORS = [0x58b04a, 0x4ea143, 0x63b955];
const CLOUDS = 5;

export interface Scenery {
  update(delta: number, elapsed: number): void;
}

export function buildScenery(scene: Scene): Scenery {
  scene.background = new Color(SKY_COLOR);

  scene.add(new HemisphereLight(0xffffff, 0x88aa66, 1.4));
  const sun = new DirectionalLight(0xffffff, 1.6);
  sun.position.set(-8, 20, 14);
  scene.add(sun);

  // A long grass plane (x -40..90, z -15..85) with a dirt strip under the fort. It runs well on
  // toward the camera, so the view never sees its front edge.
  const grass = new Mesh(
    new PlaneGeometry(130, 100),
    new MeshLambertMaterial({ color: GRASS_COLOR }),
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.set(25, 0, 35);
  scene.add(grass);
  const dirt = new Mesh(new PlaneGeometry(14, 5), new MeshLambertMaterial({ color: DIRT_COLOR }));
  dirt.rotation.x = -Math.PI / 2;
  dirt.position.set(FORT_X, 0.01, 0);
  scene.add(dirt);
  const pad = new Mesh(new PlaneGeometry(6, 4), new MeshLambertMaterial({ color: DIRT_COLOR }));
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(-0.4, 0.01, 0);
  scene.add(pad);
  // Far grass, so the ground runs on to the hills.
  const meadow = new Mesh(
    new PlaneGeometry(260, 60),
    new MeshLambertMaterial({ color: GRASS_COLOR }),
  );
  meadow.rotation.x = -Math.PI / 2;
  meadow.position.set(25, -0.01, -45);
  scene.add(meadow);

  // Rolling hills behind (z -20..-40).
  for (let i = 0; i < 12; i++) {
    const r = 7 + ((i * 37) % 6);
    const hill = new Mesh(
      new SphereGeometry(r, 24, 12),
      new MeshLambertMaterial({ color: HILL_COLORS[i % HILL_COLORS.length] }),
    );
    hill.scale.set(1.6, 0.55, 1);
    hill.position.set(-30 + i * 11, -r * 0.25, -20 - ((i * 13) % 21));
    scene.add(hill);
  }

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

  return {
    update(delta) {
      for (const c of clouds) {
        c.group.position.x += c.speed * delta;
        if (c.group.position.x > 100) c.group.position.x = -50;
      }
    },
  };
}
