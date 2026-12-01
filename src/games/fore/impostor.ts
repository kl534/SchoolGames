/**
 * Cheap far trees: each scenery tree is three crossed upright pictures of a whole tree (6
 * triangles, one instanced mesh for all of them, no bark, no sway). The pictures are baked once at
 * load from the real trees into one atlas (`bakeImpostors`). Browser only for the bake; the cards
 * themselves build in Node with a plain leaf picture instead.
 */
import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  OrthographicCamera,
  Scene,
  SRGBColorSpace,
  Uint16BufferAttribute,
  WebGLRenderTarget,
  type Material,
  type Texture,
  type WebGLProgramParametersWithUniforms,
  type WebGLRenderer,
} from 'three';
import type { ForeAssets } from './assets';
import { litMaterial, type Look } from './ground';
import type { Species } from './scenery';
import { growTree, TREE_BOUNDS } from './trees-grow';
import {
  barkGeometry,
  blobShadows,
  blobTexture,
  BARK_PLAIN,
  BARK_TINT,
  CROWN_COLOURS,
  crownShade,
  keepCardNormals,
  leafGeometry,
  LEAF_TINT,
  tintOf,
  treeScale,
  variantOf,
  VARIANTS,
  type TreeLayer,
  type TreePlacement,
} from './trees';

/** Pixels per cell of the atlas. */
export const IMPOSTOR_CELL = 256;
/** Pixels across the atlas: a 4 x 4 grid, 9 cells used (row = species, column = variant). */
export const IMPOSTOR_ATLAS = 1024;
/**
 * Clear pixels kept round each tree inside its cell, so a card never samples the next cell (a
 * tree's trunk or skirt touching the bottom of its cell showed as a line floating over the tree
 * below it in the atlas). Wide enough to hold down to the 16 px mip level.
 */
export const IMPOSTOR_GUTTER = 16;

const SPECIES: readonly Species[] = ['oak', 'pine', 'birch'];
/** Leaf-coloured, so the mip levels do not get dark fringes at the edge of a tree. */
const CLEAR_COLOUR = 0x33461f;
/** How far the cards' normals lean up from the horizontal. */
const NORMAL_UP = 0.6;

export interface ImpostorAtlas {
  texture: Texture;
  /** UV rect [u0, v0, u1, v1] of species × variant. */
  cell(species: Species, variant: 0 | 1 | 2): readonly [number, number, number, number];
  /** The atlas as pixels, top row first, to look at (browser only). */
  pixels?(renderer: WebGLRenderer): { data: Uint8Array; size: number };
  dispose(): void;
}

/**
 * The 3 crossed quads, unit size (x -1..1, y 0..1), 60 degrees apart round y: 12 vertices, 6
 * triangles. The normals point out from the trunk axis and up a little, so the crown looks round.
 */
export function crossedCards(): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI) / 3;
    // The card's right axis in the ground plane (three's y rotation: x -> (cos, 0, -sin)).
    const rx = Math.cos(a);
    const rz = -Math.sin(a);
    const base = k * 4;
    for (const [sx, y] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 1],
    ] as const) {
      positions.push(rx * sx, y, rz * sx);
      const l = Math.hypot(1, NORMAL_UP);
      normals.push((rx * sx) / l, NORMAL_UP / l, (rz * sx) / l);
      uvs.push((sx + 1) / 2, y);
    }
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  g.setIndex(new Uint16BufferAttribute(index, 1));
  return g;
}

/** UV rect of the tree inside its cell: the cell less the gutter on every side. */
export const cellRect = (species: Species, variant: number): [number, number, number, number] => {
  const x = variant * IMPOSTOR_CELL + IMPOSTOR_GUTTER;
  const y = SPECIES.indexOf(species) * IMPOSTOR_CELL + IMPOSTOR_GUTTER;
  const inner = IMPOSTOR_CELL - 2 * IMPOSTOR_GUTTER;
  return [
    x / IMPOSTOR_ATLAS,
    y / IMPOSTOR_ATLAS,
    (x + inner) / IMPOSTOR_ATLAS,
    (y + inner) / IMPOSTOR_ATLAS,
  ];
};

/** Renders the nine trees (3 species × 3 variants) once into one atlas. Browser only. */
export function bakeImpostors(renderer: WebGLRenderer, assets: ForeAssets): ImpostorAtlas {
  const target = new WebGLRenderTarget(IMPOSTOR_ATLAS, IMPOSTOR_ATLAS, {
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    colorSpace: SRGBColorSpace,
    depthBuffer: true,
  });
  target.texture.colorSpace = SRGBColorSpace;
  const trees = assets.trees;
  const fallbackLeaf = trees ? null : blobTexture();
  const geometries: BufferGeometry[] = [];
  const materials: Material[] = [];
  const scene = new Scene();

  const was = {
    target: renderer.getRenderTarget(),
    colour: renderer.getClearColor(new Color()).clone(),
    alpha: renderer.getClearAlpha(),
    autoClear: renderer.autoClear,
  };
  try {
    renderer.autoClear = false;
    renderer.setClearColor(CLEAR_COLOUR, 0);
    renderer.setRenderTarget(target);
    renderer.clear();
    for (const species of SPECIES) {
      const { height, radius } = TREE_BOUNDS[species];
      const camera = new OrthographicCamera(-radius, radius, height, 0, 1, 200);
      camera.position.set(0, 0, 100);
      camera.lookAt(0, 0, 0);
      const bark = new MeshBasicMaterial({
        map: trees?.barkColor ?? null,
        color: trees ? BARK_TINT[species] : BARK_PLAIN[species],
        side: DoubleSide,
        alphaTest: 0.4,
      });
      const leaves = new MeshBasicMaterial({
        map: trees ? (species === 'pine' ? trees.pine : trees.oak) : fallbackLeaf,
        color: trees ? LEAF_TINT[species] : CROWN_COLOURS[species],
        vertexColors: true,
        side: DoubleSide,
        alphaTest: 0.4,
      });
      materials.push(bark, leaves);
      for (let variant = 0; variant < VARIANTS; variant++) {
        const cards = Math.round(520 * (species === 'pine' ? 0.6 : 1));
        const shape = growTree(species, variant as 0 | 1 | 2, cards);
        const trunk = barkGeometry(shape.segments);
        const crown = leafGeometry(shape.cards, crownShade(species), variant + 1);
        geometries.push(trunk, crown);
        const group = new Group();
        group.add(new Mesh(trunk, bark), new Mesh(crown, leaves));
        scene.add(group);
        const [u0, v0, u1, v1] = cellRect(species, variant).map((c) => c * IMPOSTOR_ATLAS);
        target.viewport.set(u0, v0, u1 - u0, v1 - v0);
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
        scene.remove(group);
      }
    }
  } finally {
    renderer.setRenderTarget(was.target);
    renderer.setClearColor(was.colour, was.alpha);
    renderer.autoClear = was.autoClear;
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    fallbackLeaf?.dispose();
  }

  return {
    texture: target.texture,
    cell: (species, variant) => cellRect(species, variant),
    pixels(r) {
      const data = new Uint8Array(IMPOSTOR_ATLAS * IMPOSTOR_ATLAS * 4);
      const before = r.getRenderTarget();
      r.readRenderTargetPixels(target, 0, 0, IMPOSTOR_ATLAS, IMPOSTOR_ATLAS, data);
      r.setRenderTarget(before);
      return { data, size: IMPOSTOR_ATLAS };
    },
    dispose: () => target.dispose(),
  };
}

/** Maps the unit UVs of a card into its tree's cell of the atlas (the per-instance `cell`). */
const mapIntoCell = (shader: WebGLProgramParametersWithUniforms) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec4 cell;')
    .replace(
      '#include <uv_vertex>',
      '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = mix(cell.xy, cell.zw, vMapUv);\n#endif',
    );
  keepCardNormals(shader);
};

/**
 * The far trees as crossed cards, one instanced mesh for all of them (with no atlas, one per leaf
 * picture, so plain pictures still tell a pine from an oak). Each tree's matrix, shade and cell of
 * the atlas are per instance. Blob shadow decals stay on low, where there is no shadow map.
 */
export function buildImpostorLayer(
  list: readonly TreePlacement[],
  atlas: ImpostorAtlas | null,
  look: Look,
): TreeLayer {
  const object = new Group();
  const geometries: BufferGeometry[] = [];
  const materials: Material[] = [];
  const ownTextures: Texture[] = [];
  const dummy = new Object3D();
  const colour = new Color();
  const msaa = look.settings.msaa > 0;
  const trees = list.filter((t) => t.species !== 'bush');
  const leafTrees = look.assets.trees;
  const fallbackLeaf = atlas || leafTrees ? null : blobTexture();
  if (fallbackLeaf) ownTextures.push(fallbackLeaf);

  const make = (mine: TreePlacement[], map: Texture | null, tinted: boolean) => {
    if (mine.length === 0) return;
    const geometry = crossedCards();
    const cell = new Float32Array(mine.length * 4);
    const material = new MeshStandardMaterial({
      map,
      alphaTest: 0.4,
      alphaToCoverage: msaa,
      side: DoubleSide,
      roughness: 0.85,
      metalness: 0,
    });
    material.onBeforeCompile = mapIntoCell;
    material.customProgramCacheKey = () => 'fore-impostor';
    litMaterial(look.csm, material);
    const mesh = new InstancedMesh(geometry, material, mine.length);
    mine.forEach((t, i) => {
      const species = t.species as Species;
      const { radius, height } = TREE_BOUNDS[species];
      const { sx, sy } = treeScale(species, t.r, t.height);
      dummy.position.set(t.x, t.y ?? 0, t.z);
      dummy.rotation.set(0, t.yaw, 0);
      dummy.scale.set(radius * sx, height * sy, radius * sx);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      const k = tintOf(t);
      // The picture of a baked tree is its colour already; a plain picture takes the species'.
      if (atlas) colour.setRGB(k, k, k);
      else colour.set(tinted ? LEAF_TINT[species] : CROWN_COLOURS[species]).multiplyScalar(k);
      mesh.setColorAt(i, colour);
      const rect = atlas ? atlas.cell(species, variantOf(t)) : [0, 0, 1, 1];
      cell.set(rect, i * 4);
    });
    geometry.setAttribute('cell', new InstancedBufferAttribute(cell, 4));
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = look.shadows;
    geometries.push(geometry);
    materials.push(material);
    object.add(mesh);
  };

  if (atlas) {
    make(trees, atlas.texture, false);
  } else if (leafTrees) {
    make(
      trees.filter((t) => t.species === 'pine'),
      leafTrees.pine,
      true,
    );
    make(
      trees.filter((t) => t.species !== 'pine'),
      leafTrees.oak,
      true,
    );
  } else {
    make(trees, fallbackLeaf, false);
  }

  const blob = look.shadows ? null : blobShadows(list);
  if (blob) {
    geometries.push(blob.geometry);
    materials.push(blob.material);
    object.add(blob.mesh);
  }

  return {
    object,
    update: () => undefined,
    dispose() {
      object.children.forEach((c) => (c as InstancedMesh).dispose?.());
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      ownTextures.forEach((t) => t.dispose());
      object.removeFromParent();
    },
  };
}
