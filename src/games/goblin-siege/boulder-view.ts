/** How a rolling boulder and a stone ramp look (three.js): the physics lives in `boulders.ts`. */
import {
  BoxGeometry,
  ExtrudeGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
  Shape,
  SphereGeometry,
  type Material,
} from 'three';
import { BLOCK_DEPTH } from './forts';
import { BOULDER_R, RAMP_FLAT, rampCorners, type RampSpec } from './boulders';

const STONE = 0x9aa0a6;
const CRACK = 0x4a4d52;
const MOSS = 0x5f8f3a;

/** A grey round stone with a few darker cracks and a moss patch; turn it with `rotation.z`. */
export function createBoulderLook(): Group {
  const group = new Group();
  const geometry = new IcosahedronGeometry(BOULDER_R, 2);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const k = 1 + 0.035 * Math.sin(x * 17.3 + y * 11.1) * Math.cos(z * 13.7 + x * 5.3);
    pos.setXYZ(i, x * k, y * k, z * k);
  }
  geometry.computeVertexNormals();
  group.add(
    new Mesh(
      geometry,
      new MeshStandardMaterial({ color: STONE, roughness: 0.95, flatShading: true }),
    ),
  );
  const crackMaterial = new MeshStandardMaterial({ color: CRACK, roughness: 1 });
  // Cracks and the moss sit on the front face, so they turn with the boulder.
  const front = (x: number, y: number) => Math.sqrt(Math.max(0, BOULDER_R ** 2 - x * x - y * y));
  const cracks: [number, number, number, number][] = [
    [-0.12, 0.05, 0.3, 0.6],
    [0.14, -0.14, 0.26, -0.9],
    [0.0, 0.26, 0.2, 1.8],
    [-0.2, -0.22, 0.18, -0.2],
  ];
  for (const [x, y, len, angle] of cracks) {
    const crack = new Mesh(new BoxGeometry(len, 0.035, 0.03), crackMaterial);
    crack.position.set(x, y, front(x, y) + 0.01);
    crack.rotation.z = angle;
    group.add(crack);
  }
  const moss = new Mesh(
    new SphereGeometry(0.17, 10, 6),
    new MeshStandardMaterial({ color: MOSS, roughness: 1 }),
  );
  moss.scale.set(1.2, 0.9, 0.3);
  moss.position.set(0.16, 0.22, front(0.16, 0.22) - 0.01);
  group.add(moss);
  return group;
}

/**
 * A ramp as carved temple stone: its profile extruded, with a few dark steps cut across the slope.
 * The group sits at the middle of the ramp's box, in world metres (`fortX` is the world x of fort x 0).
 */
export function createRampLook(spec: RampSpec, fortX: number, stone: Material): Group {
  const cx = spec.x;
  const cy = spec.y + spec.h / 2;
  const corners = rampCorners(spec).map(([x, y]) => [x - cx, y - cy] as const);
  const shape = new Shape();
  corners.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, { depth: BLOCK_DEPTH, bevelEnabled: false });
  geometry.translate(0, 0, -BLOCK_DEPTH / 2);
  const group = new Group();
  group.add(new Mesh(geometry, stone));
  // Steps cut in the side: dark rungs across the sloped face, from the flat top's inner edge to the foot.
  const right = spec.dir === 'right';
  const from = { x: right ? -spec.w / 2 + RAMP_FLAT : spec.w / 2 - RAMP_FLAT, y: spec.h / 2 };
  const to = { x: right ? spec.w / 2 : -spec.w / 2, y: -spec.h / 2 };
  const rungs = Math.max(2, Math.floor(Math.hypot(to.x - from.x, to.y - from.y) / 0.55));
  const dark = new MeshStandardMaterial({ color: 0x4d5546, roughness: 1 });
  for (let k = 1; k <= rungs; k++) {
    const t = k / (rungs + 1);
    const surface = from.y + (to.y - from.y) * t;
    // A short riser cut down from the sloped face, never reaching below the ramp's bottom.
    const len = Math.min(0.45, (surface + spec.h / 2) * 0.7);
    const rung = new Mesh(new BoxGeometry(0.05, len, 0.04), dark);
    rung.position.set(
      from.x + (to.x - from.x) * t,
      surface - len / 2 - 0.03,
      BLOCK_DEPTH / 2 + 0.01,
    );
    group.add(rung);
  }
  group.position.set(fortX + cx, cy, 0);
  return group;
}
