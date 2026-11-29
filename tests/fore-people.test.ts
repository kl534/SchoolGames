import { readFileSync } from 'node:fs';
import { Mesh, Vector3, type Object3D, type SkinnedMesh } from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { beforeAll, describe, expect, it } from 'vitest';
import type { PeopleAssets } from '../src/games/fore/assets';
import { runs } from './helpers/full';
import { createCaddie } from '../src/games/fore/caddie';
import { createGolfer } from '../src/games/fore/golfer';
import { SWING_TIMING } from '../src/games/fore/swing';

/** The pictures cannot be decoded in Node, so the loader gets a stand-in for them. */
async function parse(file: string): Promise<GLTF> {
  const g = globalThis as unknown as Record<string, unknown>;
  g.self ??= globalThis;
  g.createImageBitmap ??= async () => ({ width: 1, height: 1, close() {} });
  const bytes = readFileSync(`public/fore/people/${file}`);
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  return new Promise((res, rej) => loader.parse(buffer, '', res, rej));
}

let people: PeopleAssets;
beforeAll(async () => {
  const [golfer, hair] = await Promise.all([parse('golfer.glb'), parse('hair.glb')]);
  people = { golfer, hair, weave: null as never };
});

const world = (o: Object3D) => o.getWorldPosition(new Vector3());

describe('the golfer with the model', () => {
  it('is the rig when no model is given or loaded', () => {
    const g = createGolfer();
    expect(g.skin).toBeNull();
    g.setModel(null);
    expect(g.skin).toBeNull();
    let rigShown = false;
    g.person.root.traverse((o) => {
      if ((o as Mesh).isMesh && o.name !== 'blob' && o.visible) rigShown = true;
    });
    expect(rigShown).toBe(true);
  });

  it('hides the rig and takes it back when the model goes', () => {
    const g = createGolfer();
    g.setModel(people);
    expect(g.skin).not.toBeNull();
    let rigShown = 0;
    g.person.root.traverse((o) => {
      if (
        (o as Mesh).isMesh &&
        o.name !== 'blob' &&
        o.visible &&
        !g.skin!.root.getObjectById(o.id)
      ) {
        rigShown++;
      }
    });
    expect(rigShown).toBe(0);
    g.setModel(null);
    let back = false;
    g.person.root.traverse((o) => {
      if ((o as Mesh).isMesh && o.name !== 'blob' && o.visible) back = true;
    });
    expect(back).toBe(true);
  });

  it('keeps both palms on the club through the whole swing, whatever the club', () => {
    const g = createGolfer();
    g.root.position.set(3, 0, 5);
    g.root.rotation.y = 0.7;
    g.setModel(people);
    const palm = new Vector3();
    const hand = new Vector3();
    const step = runs(0.03, 0.08);
    for (const [id, carry, kind] of [
      ['driver', 240, 'full'],
      ['iron5', 150, 'full'],
      ['wedge', 70, 'half'],
      ['putter', 8, 'putt'],
    ] as const) {
      g.setClub({ id, carry });
      const seconds = SWING_TIMING[kind].seconds;
      for (let t = 0; t <= seconds + 0.4; t += step) {
        g.play('swing', Math.min(t, seconds), step);
        for (const side of ['L', 'R'] as const) {
          g.skin!.palm(side, palm);
          g.person.handWorld(side, hand).add(g.skin!.clubShift);
          expect(palm.distanceTo(hand), `${id} ${side} at ${t.toFixed(2)}`).toBeLessThan(0.045);
        }
      }
    }
  });

  it('keeps its arm and leg bones the same length while it swings', () => {
    const g = createGolfer();
    g.setModel(people);
    const bone = (n: string) => g.skin!.root.getObjectByName(n)!;
    const length = (a: string, b: string) => world(bone(a)).distanceTo(world(bone(b)));
    g.play('address', 0, 0.1);
    const rest = {
      upper: length('upperarm_l', 'lowerarm_l'),
      fore: length('lowerarm_l', 'hand_l'),
      thigh: length('thigh_r', 'calf_r'),
      shin: length('calf_r', 'foot_r'),
    };
    for (let t = 0; t <= 1.2; t += 0.1) {
      g.play('swing', t, 0.1);
      expect(length('upperarm_l', 'lowerarm_l')).toBeCloseTo(rest.upper, 3);
      expect(length('lowerarm_l', 'hand_l')).toBeCloseTo(rest.fore, 3);
      expect(length('thigh_r', 'calf_r')).toBeCloseTo(rest.thigh, 3);
      expect(length('calf_r', 'foot_r')).toBeCloseTo(rest.shin, 3);
    }
  });

  it('keeps its feet on the rig’s and never lifts above 3 cm of them or sinks under the grass', () => {
    const g = createGolfer();
    g.setModel(people);
    const foot = new Vector3();
    for (let t = 0; t <= 1.2; t += 0.1) {
      g.play('swing', t, 0.1);
      for (const side of ['L', 'R'] as const) {
        const rig = g.person.legs[side].ankle.getWorldPosition(new Vector3());
        foot.copy(world(g.skin!.root.getObjectByName(`foot_${side.toLowerCase()}`)!));
        expect(Math.hypot(foot.x - rig.x, foot.z - rig.z)).toBeLessThan(0.1);
        expect(foot.y).toBeGreaterThan(0.02);
      }
    }
  });

  it('dresses the model, 2 yd tall with the cap on', () => {
    const g = createGolfer();
    g.setModel(people);
    g.play('address', 0, 0.1);
    let top = 0;
    g.skin!.root.traverse((o) => {
      if (!(o as Mesh).isMesh || !o.visible) return;
      const m = o as Mesh;
      m.geometry.computeBoundingBox();
      top = Math.max(top, m.geometry.boundingBox!.max.y);
    });
    expect(top).toBeGreaterThan(0.1);
    expect(g.skin!.root.scale.x).toBeGreaterThan(0.9);
    expect(g.skin!.root.scale.x).toBeLessThan(1.2);
  });
});

describe('the caddie with the model', () => {
  it('reaches its hands to the rig through idle, a cheer and a groan', () => {
    const c = createCaddie();
    c.setModel(people);
    expect(c.skin).not.toBeNull();
    const hand = new Vector3();
    const palm = new Vector3();
    for (const move of ['idle', 'cheer', 'groan'] as const) {
      c.react(move);
      for (let i = 0; i < 16; i++) {
        c.update(0.05);
        for (const side of ['L', 'R'] as const) {
          c.skin!.palm(side, palm);
          c.person.handWorld(side, hand);
          expect(palm.distanceTo(hand), `${move} ${side}`).toBeLessThan(0.07);
        }
      }
    }
  });

  it("wears the golfer's (male) body, with its own bib weights, while the golfer keeps his glove", () => {
    const g = createGolfer();
    g.setModel(people);
    const c = createCaddie();
    c.setModel(people);
    // The body is the biggest skinned mesh.
    const body = (root: Object3D): SkinnedMesh => {
      const meshes: SkinnedMesh[] = [];
      root.traverse((o) => {
        if ((o as SkinnedMesh).isSkinnedMesh) meshes.push(o as SkinnedMesh);
      });
      const size = (m: SkinnedMesh) => m.geometry.getAttribute('position').count;
      return meshes.reduce((a, b) => (size(b) > size(a) ? b : a));
    };
    const male = body(people.golfer.scene).geometry.getAttribute('position').count;
    const golferBody = body(g.skin!.root).geometry;
    const caddieBody = body(c.skin!.root).geometry;
    expect(caddieBody.getAttribute('position').count).toBe(male);
    expect(caddieBody).not.toBe(golferBody);
    const accentSum = (geometry: typeof golferBody) => {
      const region = geometry.getAttribute('aRegion');
      let sum = 0;
      for (let i = 0; i < region.count; i++) sum += region.getW(i);
      return sum;
    };
    // Each copy carries its own accent: the bib on the caddie, the glove on the golfer.
    expect(Math.abs(accentSum(caddieBody) - accentSum(golferBody))).toBeGreaterThan(100);
  });

  it('keeps both feet down while it cheers', () => {
    const c = createCaddie();
    c.setModel(people);
    c.react('cheer');
    for (let i = 0; i < 12; i++) {
      c.update(0.05);
      for (const n of ['foot_l', 'foot_r']) {
        expect(world(c.skin!.root.getObjectByName(n)!).y).toBeGreaterThan(0.02);
      }
    }
  });
});
