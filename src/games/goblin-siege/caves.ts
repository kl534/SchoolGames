/** Crystal Caves scenery: a dark cave roof with stalactites, glowing crystals and mushrooms, drifting motes. */
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  Points,
  PointsMaterial,
  SphereGeometry,
} from 'three';

export const CAVE_MOTES = 40;
/** The lowest a stalactite tip hangs: above the tallest fort (12 m), so goblins are never hidden. */
export const STALACTITE_TIP_MIN = 15;
export const CRYSTAL_PURPLE = 0xb07cff;
export const CRYSTAL_CYAN = 0x6fe3ff;

export interface Caves {
  group: Group;
  update(elapsed: number): void;
}

export function buildCaves(): Caves {
  const group = new Group();
  const rock = new MeshLambertMaterial({ color: 0x120d22, flatShading: true });

  // The ragged roof across the top of the far background, and stalactites hanging from it.
  const roof = new Mesh(new BoxGeometry(220, 12, 14), rock);
  roof.position.set(25, 26, -42);
  group.add(roof);
  for (let i = 0; i < 26; i++) {
    const length = 2 + ((i * 7) % 5) * 0.9;
    const r = 0.7 + ((i * 3) % 4) * 0.28;
    const spike = new Mesh(new ConeGeometry(r, length, 6), rock);
    spike.rotation.x = Math.PI;
    // The roof's underside is at y 20; the tip stays above `STALACTITE_TIP_MIN`.
    spike.position.set(-32 + i * 4.6 + ((i * 5) % 3), 20 - length / 2, -40 - ((i * 3) % 4) * 2);
    group.add(spike);
  }

  // Crystal clusters: hexagonal prisms with a pointed tip that glow, along the back and the sides.
  const glowMaterials = [CRYSTAL_PURPLE, CRYSTAL_CYAN].map(
    (color) =>
      new MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.75,
        roughness: 0.3,
        flatShading: true,
      }),
  );
  const prism = new CylinderGeometry(1, 1, 1, 6);
  const tip = new ConeGeometry(1, 1, 6);
  const crystal = (material: MeshStandardMaterial, r: number, h: number): Group => {
    const g = new Group();
    const body = new Mesh(prism, material);
    body.scale.set(r, h, r);
    body.position.y = h / 2;
    g.add(body);
    const point = new Mesh(tip, material);
    point.scale.set(r, r * 1.6, r);
    point.position.y = h + r * 0.8;
    g.add(point);
    return g;
  };
  const clusters: [number, number, number, number][] = [
    // x, z, size, material
    [-6, -14, 1.5, 0],
    [4, -24, 2.2, 1],
    [14, -16, 1.2, 0],
    [24, -30, 2.6, 0],
    [34, -18, 1.4, 1],
    [44, -26, 2.1, 1],
    [54, -14, 1.6, 0],
    [62, -22, 2.3, 0],
    [-12, -6, 1.7, 1],
    [66, -7, 1.9, 1],
    [-2, -34, 3.0, 1],
    [48, -38, 3.2, 0],
  ];
  clusters.forEach(([x, z, size, m], k) => {
    for (let n = 0; n < 4; n++) {
      const c = crystal(glowMaterials[(m + (n % 2)) % 2], 0.28 * size, (1.6 + n * 0.8) * size);
      c.position.set(x + (n - 1.5) * 0.55 * size, -0.2, z + (n % 2) * 0.6);
      c.rotation.z = (n - 1.5) * 0.22 + (k % 2 ? 0.1 : -0.1);
      group.add(c);
    }
  });

  // Glowing blue-green mushrooms on the ground, behind the play line and a few in front.
  const stemMaterial = new MeshLambertMaterial({ color: 0xcfeee8 });
  const capMaterial = new MeshBasicMaterial({ color: 0x45f0c8 });
  const stemGeometry = new CylinderGeometry(0.1, 0.14, 1, 8);
  const capGeometry = new SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const mushrooms: [number, number, number][] = [
    [-3, -3.5, 1.1],
    [3, -4.5, 0.8],
    [8, -3, 1.3],
    [17, -5, 1.0],
    [20, -3.2, 0.7],
    [33, -4, 1.2],
    [38, -3.4, 0.8],
    [46, -5, 1.4],
    [55, -3.5, 1.0],
    [60, -4.5, 0.8],
    [-1, 6, 0.9],
    [12, 7, 0.8],
    [40, 6.5, 1.0],
    [57, 7, 0.9],
  ];
  for (const [x, z, s] of mushrooms) {
    const mushroom = new Group();
    const stem = new Mesh(stemGeometry, stemMaterial);
    stem.scale.y = 0.9 * s;
    stem.position.y = 0.45 * s;
    mushroom.add(stem);
    const cap = new Mesh(capGeometry, capMaterial);
    cap.scale.set(s, 0.8 * s, s);
    cap.position.y = 0.85 * s;
    mushroom.add(cap);
    mushroom.position.set(x, 0, z);
    group.add(mushroom);
  }

  // Slow drifting light motes.
  const moteData = new Float32Array(CAVE_MOTES * 3);
  const moteHome = new Float32Array(CAVE_MOTES * 3);
  for (let i = 0; i < CAVE_MOTES; i++) {
    moteHome[i * 3] = -6 + ((i * 37) % 100) * 0.01 * 66;
    moteHome[i * 3 + 1] = 1 + ((i * 53) % 100) * 0.01 * 13;
    moteHome[i * 3 + 2] = -12 + ((i * 71) % 100) * 0.01 * 15;
  }
  moteData.set(moteHome);
  const moteGeometry = new BufferGeometry();
  moteGeometry.setAttribute('position', new BufferAttribute(moteData, 3));
  const motes = new Points(
    moteGeometry,
    new PointsMaterial({
      color: 0x9fe8ff,
      size: 0.32,
      sizeAttenuation: true,
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  );
  motes.frustumCulled = false;
  group.add(motes);
  group.visible = false;

  return {
    group,
    update(elapsed) {
      for (let i = 0; i < CAVE_MOTES; i++) {
        moteData[i * 3] = moteHome[i * 3] + Math.sin(elapsed * 0.25 + i * 1.7) * 1.4;
        moteData[i * 3 + 1] = moteHome[i * 3 + 1] + Math.sin(elapsed * 0.35 + i * 2.3) * 0.9;
        moteData[i * 3 + 2] = moteHome[i * 3 + 2] + Math.cos(elapsed * 0.2 + i) * 0.8;
      }
      moteGeometry.attributes.position.needsUpdate = true;
    },
  };
}
