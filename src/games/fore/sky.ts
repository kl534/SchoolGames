/** The sky dome (the photo sky), birds, and the hills behind each hole. */
import {
  BackSide,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type Material,
} from 'three';
import { seededRandom } from '../../shared/random';
import type { SkyAssets } from './assets';
import type { Hole } from './course';
import { FALLBACK_LOOK, scaleUV, turfMaterial, type Look } from './ground';
import { buildTreeLayer, type TreePlacement } from './trees';

export const HORIZON = 0xcfe9ff;
const ZENITH = 0x3f95e8;
/** The photo dome's clear sky as it should look on screen: deep blue overhead, softer half way. */
const ZENITH_SKY = 0x2f78d0;
const MIDDLE_SKY = 0x6aa6e2;
const DOME_R = 600;
const BIRDS = 4;

export interface Sky {
  object: Group;
  /** `t` seconds of game time; the birds cross the sky around the middle of a hole `centreZ` down. */
  update(t: number, camera: { x: number; y: number; z: number }, centreZ: number): void;
  dispose(): void;
}

/**
 * The dome that shows the photo sky, graded: each pixel looks up the picture along its own
 * direction. The picture's clouds keep their own shading (sunlit white tops, soft blue-grey
 * bellies, a silver rim near the sun); the blue between them is replaced by a deep, clean
 * gradient from the zenith down to a pale haze at the horizon, with a warm glow round the sun.
 * Low clouds fade into the haze, so the far ones never look like a grey band. `boost` undoes the
 * renderer's exposure, so the colours on screen are the ones asked for.
 */
function photoDome(sky: SkyAssets, yaw: number, horizon: Color, sun: Vector3): ShaderMaterial {
  // The renderer's exposure is 0.75: lift the colours so they end up the ones asked for.
  const boost = 1 / 0.75;
  const lift = (hex: number) => {
    const c = new Color(hex).multiplyScalar(boost);
    return new Vector3(c.r, c.g, c.b);
  };
  return new ShaderMaterial({
    uniforms: {
      map: { value: sky.dome },
      yaw: { value: yaw },
      zenith: { value: lift(ZENITH_SKY) },
      middle: { value: lift(MIDDLE_SKY) },
      horizon: { value: new Vector3(horizon.r, horizon.g, horizon.b) },
      sun: { value: sun.clone().normalize() },
      boost: { value: boost },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D map;
      uniform float yaw;
      uniform vec3 zenith;
      uniform vec3 middle;
      uniform vec3 horizon;
      uniform vec3 sun;
      uniform float boost;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float c = cos(yaw);
        float s = sin(yaw);
        vec3 r = vec3(d.x * c + d.z * s, d.y, -d.x * s + d.z * c);
        vec2 uv = vec2(atan(r.z, r.x) * 0.15915494 + 0.5, asin(clamp(r.y, -1.0, 1.0)) * 0.31830989 + 0.5);
        vec3 tex = texture2D(map, uv).rgb;
        float luma = dot(tex, vec3(0.2126, 0.7152, 0.0722));
        float e = clamp(d.y, 0.0, 1.0);

        // The clear sky: deep blue overhead, a softer blue half way, pale haze at the horizon.
        vec3 blue = mix(middle, zenith, smoothstep(0.25, 1.0, e));
        blue = mix(horizon, blue, pow(smoothstep(0.0, 0.4, e), 0.6));
        float toSun = max(dot(d, sun), 0.0);
        // A wide warm glow and a tight bright halo round the sun.
        vec3 glow = vec3(1.0, 0.92, 0.78) * (pow(toSun, 8.0) * 0.12 + pow(toSun, 120.0) * 0.35);
        vec3 col = blue + glow * boost;

        // Clouds are the parts of the picture that are white rather than blue.
        float whiteness = tex.r / max(tex.b, 0.001);
        float cloud = smoothstep(0.5, 0.82, whiteness) * smoothstep(0.08, 0.2, luma);
        // Their shading: the picture's own brightness, from blue-grey bellies to sunlit tops.
        float lit = smoothstep(0.25, 0.9, luma);
        vec3 belly = mix(middle, vec3(0.62, 0.67, 0.77) * boost, 0.8);
        vec3 top = vec3(1.0, 0.99, 0.96) * boost;
        vec3 cloudCol = mix(belly, top, lit);
        // A silver rim on the clouds nearest the sun.
        cloudCol += vec3(1.0, 0.95, 0.85) * pow(toSun, 24.0) * 0.25 * boost;
        // Low clouds sink into the haze; none below the horizon.
        float far = smoothstep(0.0, 0.07, e);
        cloudCol = mix(horizon, cloudCol, far);
        col = mix(col, cloudCol, cloud * smoothstep(0.0, 0.04, e));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: BackSide,
    fog: false,
    depthWrite: false,
    depthTest: false,
  });
}

/**
 * The sky: the photo dome turned by `yaw` (the same turn as the scene's environment, so the sun in
 * the picture is where the light comes from), or a plain gradient dome when the picture is missing.
 */
export function createSky(
  sky: SkyAssets | null = null,
  yaw = 0,
  horizon: Color = new Color(HORIZON),
  sun: Vector3 = new Vector3(-0.45, 0.62, -0.64),
): Sky {
  const object = new Group();
  const rand = seededRandom(5);
  const geometries: BufferGeometry[] = [];
  const materials: Material[] = [];

  const dome = new SphereGeometry(DOME_R, 48, 28);
  let domeMaterial: Material;
  if (sky) {
    domeMaterial = photoDome(sky, yaw, horizon, sun);
  } else {
    // Horizon colour at and below the horizon up to the zenith colour.
    const pos = dome.getAttribute('position');
    const horizon = new Color(HORIZON);
    const zenith = new Color(ZENITH);
    const mix = new Color();
    const colours: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const k = Math.max(pos.getY(i) / DOME_R, 0) ** 0.6;
      mix.copy(horizon).lerp(zenith, k);
      colours.push(mix.r, mix.g, mix.b);
    }
    dome.setAttribute('color', new Float32BufferAttribute(colours, 3));
    domeMaterial = new MeshBasicMaterial({
      vertexColors: true,
      side: BackSide,
      fog: false,
      depthWrite: false,
      depthTest: false,
    });
  }
  const domeMesh = new Mesh(dome, domeMaterial);
  domeMesh.renderOrder = -10;
  domeMesh.frustumCulled = false;
  object.add(domeMesh);
  geometries.push(dome);
  materials.push(domeMaterial);

  // Birds: a V of two thin triangles that flaps, crossing the sky every 25 to 40 seconds.
  const wing = new BufferGeometry();
  wing.setAttribute(
    'position',
    new Float32BufferAttribute([0, 0, 0, 1.8, 0, 0.2, 0.3, 0, -0.6], 3),
  );
  wing.computeVertexNormals();
  const birdMaterial = new MeshBasicMaterial({ color: 0x2a2f3a, side: DoubleSide });
  geometries.push(wing);
  materials.push(birdMaterial);
  const birds = Array.from({ length: BIRDS }, (_, i) => {
    const group = new Group();
    const right = new Mesh(wing, birdMaterial);
    const left = new Mesh(wing, birdMaterial);
    left.scale.x = -1;
    group.add(left, right);
    group.scale.setScalar(4);
    group.visible = false;
    object.add(group);
    return {
      group,
      left,
      right,
      period: 25 + rand() * 15,
      offset: i * 9 + rand() * 6,
      y: 90 + rand() * 50,
      z: (rand() * 2 - 1) * 250,
    };
  });

  return {
    object,
    update(t, camera, centreZ) {
      object.position.set(0, 0, 0);
      domeMesh.position.set(camera.x, camera.y, camera.z);
      for (const b of birds) {
        const u = (t + b.offset) % b.period;
        const flight = 18;
        b.group.visible = u < flight;
        if (!b.group.visible) continue;
        b.group.position.set(-320 + (u / flight) * 640, b.y, centreZ + b.z);
        const flap = Math.sin(t * 9 + b.offset) * 0.5;
        b.right.rotation.z = flap;
        b.left.rotation.z = -flap;
        b.group.rotation.y = -Math.PI / 2 + 0.4;
      }
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      object.removeFromParent();
    },
  };
}

// ---------- Hills ----------

interface Ridge {
  /** Centre of the ridge on the ground. */
  x: number;
  z: number;
  /** Length along the ridge and depth across it, yards. */
  len: number;
  depth: number;
  /** The ridge runs along z (the sides) or along x (beyond the green). */
  alongZ: boolean;
  peak: number;
  seed: number;
}

/** Height of a ridge at (u along, v across), both 0..1: a rolling crest with a smooth foot. */
function ridgeHeight(r: Ridge, u: number, v: number): number {
  const wave =
    0.6 + 0.28 * Math.sin(u * 13 + r.seed) + 0.16 * Math.sin(u * 27 + v * 3 + r.seed * 2.3);
  const foot = Math.sin(Math.PI * v) ** 1.1 * Math.sin(Math.PI * u) ** 0.4;
  return Math.max(0, r.peak * wave * foot);
}

const NEAR = new Color(0x6a8f55);
const HAZE = new Color(0xa9c4b8);

export interface Hills {
  object: Group;
  dispose(): void;
}

/** Three low-poly ridges 250 to 420 yd away: both sides and beyond the green, with pines on top. */
export function buildHills(h: Hole, look: Look = FALLBACK_LOOK): Hills {
  const object = new Group();
  const rand = seededRandom(Math.round(h.length * 17 + h.pin.x * 311 + 7));
  const mid = h.length / 2 + 100;
  const ridges: Ridge[] = [
    {
      x: -330,
      z: mid,
      len: h.length + 700,
      depth: 170,
      alongZ: true,
      peak: 20 + rand() * 40,
      seed: 1,
    },
    {
      x: 330,
      z: mid,
      len: h.length + 700,
      depth: 170,
      alongZ: true,
      peak: 20 + rand() * 40,
      seed: 2,
    },
    {
      x: 0,
      z: h.length + 330,
      len: 1000,
      depth: 160,
      alongZ: false,
      peak: 20 + rand() * 40,
      seed: 3,
    },
  ];
  const geometries: BufferGeometry[] = [];
  // The turf's maps, tinted by the vertex colours (green near, hazy blue-grey far).
  const material = turfMaterial(look, 'rough');
  material.color.set(0xffffff);
  material.vertexColors = true;
  const pines: TreePlacement[] = [];
  for (const r of ridges) {
    const g = new PlaneGeometry(r.len, r.depth, Math.round(r.len / 10), 28);
    const pos = g.getAttribute('position');
    const colours: number[] = [];
    const tint = new Color();
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) / r.len + 0.5;
      const v = pos.getY(i) / r.depth + 0.5;
      const y = ridgeHeight(r, u, v);
      // Across the ridge is local y; on the ground it is -x for the sides' ridges, -z for the far one.
      const across = (v - 0.5) * r.depth;
      const dist = Math.abs(r.alongZ ? r.x - across : r.z - h.length - across);
      tint.copy(NEAR).lerp(HAZE, Math.min(Math.max((dist - 250) / 170, 0), 1));
      colours.push(tint.r, tint.g, tint.b);
      pos.setZ(i, y);
    }
    g.setAttribute('color', new Float32BufferAttribute(colours, 3));
    scaleUV(g, r.len / 20, r.depth / 20);
    g.computeVertexNormals();
    g.rotateX(-Math.PI / 2);
    if (r.alongZ) g.rotateY(Math.PI / 2);
    g.translate(r.x, 0, r.z);
    geometries.push(g);
    const ridge = new Mesh(g, material);
    ridge.receiveShadow = look.shadows;
    object.add(ridge);
    // Pines along the crest nearest the course.
    if (r.alongZ) {
      for (let along = 0.02; along < 0.98; along += 0.024) {
        const u = along + (rand() - 0.5) * 0.01;
        const v = r.x < 0 ? 0.28 + rand() * 0.12 : 0.72 - rand() * 0.12;
        const y = ridgeHeight(r, u, v);
        if (y < 5) continue;
        pines.push({
          // The z-run was turned a quarter: local x (u) maps to -z, local y (v) to -x.
          x: r.x - (v - 0.5) * r.depth,
          z: r.z - (u - 0.5) * r.len,
          y,
          species: 'pine',
          r: 5 + rand() * 3,
          height: 24 + rand() * 10,
          yaw: rand() * 6.28,
          blob: false,
          share: 0.3,
        });
      }
    }
  }
  const layer = buildTreeLayer(pines, look);
  object.add(layer.object);
  return {
    object,
    dispose() {
      layer.dispose();
      geometries.forEach((g) => g.dispose());
      material.dispose();
      object.removeFromParent();
    },
  };
}
