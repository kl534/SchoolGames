/**
 * A cartoon goblin: green, pointy-eared, grinning, in a little tunic. A helmeted goblin wears a
 * big steel helmet that clangs off on the first hard knock; the Goblin King is the same figure,
 * scaled up, with a purple cape, a gold crown and a bushy beard.
 */
import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  SphereGeometry,
  BufferAttribute,
  BufferGeometry,
  Line,
  LineBasicMaterial,
  TorusGeometry,
} from 'three';
import {
  BALLOON_R,
  BALLOON_UP,
  GOBLIN_H,
  KING_H,
  SHIELD_H,
  SHIELD_W,
  type GoblinKind,
} from './forts';
import { SHIELD_OFFSET } from './shields';
import type { BodyPose } from './physics';
import { WORLDS, type WorldTheme } from './worlds';

export interface Goblin {
  object: Group;
  setPose(p: BodyPose): void;
  /** Hops twice and waves both arms for this long. */
  jeer(seconds: number): void;
  update(delta: number, elapsed: number): void;
  /** Hides the goblin and bursts into green smoke and stars (and, for the King, gold coins). */
  pop(): void;
  /** The steel helmet flies off spinning and fades; the goblin goes on bare-headed. */
  helmetOff(): void;
  /** A balloon goblin's string runs from his hands to this point (world metres), or hides. */
  setTie(tie: { x: number; y: number } | null): void;
  /** The balloon bursts into red scraps and the goblin's arms flail as he falls. */
  balloonPop(): void;
  /** The King flashes white and wobbles; after the first hit (`hitsLeft` 1) his crown is crooked. */
  kingHit(hitsLeft: number): void;
}

export const POP_SECONDS = 0.6;
const PUFFS = 8;
const STARS = 5;
const COINS = 8;
const KING_POP = 1.5; // a bigger pop for the King
export const HELMET_SECONDS = 0.8;
export const KING_WOBBLE_SECONDS = 0.5;
const HOPS = 2;
const HOP_HEIGHT = 0.25;

const GREEN = 0x6cc24a;
const skin = new MeshStandardMaterial({ color: GREEN, roughness: 0.8 });
const tunic = new MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.9 });
const hair = new MeshStandardMaterial({ color: 0x3e5a24, roughness: 1 });
const gem = new MeshStandardMaterial({ color: 0xd62839, roughness: 0.2 });
const beard = new MeshStandardMaterial({ color: 0xd8d1c0, roughness: 1 });
const white = new MeshBasicMaterial({ color: 0xffffff });
const black = new MeshBasicMaterial({ color: 0x15151a });
const mouthDark = new MeshBasicMaterial({ color: 0x3a1020 });
const sphere = new SphereGeometry(1, 16, 12);
const BALLOON_RED = 0xe74c3c;
const SCRAPS = 6;
export const FLAIL_SECONDS = 1.5;
const stringMaterial = new LineBasicMaterial({ color: 0x2a2a2e });
const puffGeometry = new SphereGeometry(0.18, 8, 6);
const starGeometry = new OctahedronGeometry(0.12);
const coinGeometry = new CylinderGeometry(0.11, 0.11, 0.03, 12);

/** A unit sphere mesh, scaled and placed. */
function ball(
  material: MeshStandardMaterial | MeshBasicMaterial,
  r: [number, number, number],
  p: [number, number, number],
): Mesh {
  const m = new Mesh(sphere, material);
  m.scale.set(...r);
  m.position.set(...p);
  return m;
}

export function createGoblin(kind: GoblinKind = 'plain', theme: WorldTheme = WORLDS[0]): Goblin {
  const cape = new MeshStandardMaterial({ color: theme.kingCape, roughness: 0.8 });
  const gold = new MeshStandardMaterial({ color: theme.kingTrim, roughness: 0.3, metalness: 0.7 });
  const object = new Group();
  // The body parts live in `visual`, so a hop or a bob does not move the physics pose.
  const visual = new Group();
  object.add(visual);
  const half = GOBLIN_H / 2;

  visual.add(ball(skin, [0.26, 0.25, 0.22], [0, -half + 0.26, 0]));
  const belt = new Mesh(new CylinderGeometry(0.265, 0.3, 0.2, 14), tunic);
  belt.position.set(0, -half + 0.2, 0);
  visual.add(belt);
  const head = new Group();
  head.position.set(0, 0.1, 0);
  visual.add(head);
  head.add(ball(skin, [0.26, 0.23, 0.22], [0, 0, 0]));
  for (const side of [-1, 1]) {
    // Long pointy ears.
    const ear = new Mesh(new ConeGeometry(0.07, 0.34, 8), skin);
    ear.rotation.z = -side * (Math.PI / 2 + 0.25);
    ear.position.set(side * 0.38, 0.04, 0);
    head.add(ear);
  }
  // Bare head: a little tuft of hair.
  const tuft = new Mesh(new ConeGeometry(0.05, 0.14, 6), hair);
  tuft.position.set(0, 0.25, 0);
  head.add(tuft);

  // A steel helmet: a big dome, a brim and a line of rivets. It has its own materials, so it can fade.
  let helmet: Group | null = null;
  let helmetMaterials: MeshStandardMaterial[] = [];
  if (kind === 'helmet') {
    helmet = new Group();
    const steel = new MeshStandardMaterial({
      color: 0xb8c0c8,
      roughness: 0.35,
      metalness: 0.6,
      transparent: true,
    });
    const rivetMaterial = new MeshStandardMaterial({
      color: 0x7f8791,
      roughness: 0.4,
      metalness: 0.6,
      transparent: true,
    });
    helmetMaterials = [steel, rivetMaterial];
    const dome = new Mesh(new SphereGeometry(0.33, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), steel);
    dome.position.set(0, 0.09, 0);
    dome.scale.set(1, 0.85, 0.95);
    helmet.add(dome);
    const brim = new Mesh(new TorusGeometry(0.325, 0.035, 6, 20), steel);
    brim.rotation.x = Math.PI / 2;
    brim.position.set(0, 0.1, 0);
    helmet.add(brim);
    for (let i = 0; i < 7; i++) {
      const rivet = ball(rivetMaterial, [0.03, 0.03, 0.03], [0, 0, 0]);
      rivet.position.set((i - 3) * 0.085, 0.19, 0.3 - Math.abs(i - 3) * 0.018);
      helmet.add(rivet);
    }
    head.add(helmet);
  }

  // Two big white eyes with black pupils.
  const eyes: Mesh[] = [];
  for (const side of [-1, 1]) {
    const eye = ball(white, [0.1, 0.11, 0.05], [side * 0.11, 0.02, 0.2]);
    head.add(eye);
    eyes.push(eye);
    head.add(ball(black, [0.045, 0.055, 0.03], [side * 0.11, 0.0, 0.245]));
  }
  // A wide toothy grin.
  const mouth = new Group();
  mouth.position.set(0, -0.1, 0.2);
  const hole = new Mesh(new BoxGeometry(0.26, 0.07, 0.03), mouthDark);
  mouth.add(hole);
  for (const x of [-0.08, 0, 0.08]) {
    const tooth = new Mesh(new BoxGeometry(0.05, 0.04, 0.03), white);
    tooth.position.set(x, 0.03, 0.005);
    mouth.add(tooth);
  }
  head.add(mouth);

  // Stubby arms, pivoting at the shoulder so they can wave.
  const arms: Group[] = [];
  for (const side of [-1, 1]) {
    const arm = new Group();
    arm.position.set(side * 0.27, -0.12, 0);
    arm.add(ball(skin, [0.07, 0.17, 0.07], [side * 0.04, -0.1, 0]));
    visual.add(arm);
    arms.push(arm);
  }

  // The King: the same figure, scaled up, with a cape, a beard and a crown.
  const crown = new Group();
  const flashers: MeshStandardMaterial[] = [];
  /** The Sky Castle King's two feathered wings, flapping gently. */
  const wings: Group[] = [];
  /** The Robot Factory King's antenna light, blinking red and yellow. */
  let blinker: MeshBasicMaterial | null = null;
  if (kind === 'king') {
    const back = new Mesh(new BoxGeometry(0.62, 0.8, 0.04), cape);
    back.position.set(0, -0.08, -0.24);
    visual.add(back);
    const shoulders = new Mesh(new CylinderGeometry(0.2, 0.3, 0.16, 12), cape);
    shoulders.position.set(0, -0.08, -0.05);
    visual.add(shoulders);
    if (theme.kingGear !== 'scarf') {
      for (const [x, y, r] of [
        [-0.12, -0.13, 0.1],
        [0, -0.17, 0.12],
        [0.12, -0.13, 0.1],
        [-0.06, -0.22, 0.08],
        [0.07, -0.22, 0.08],
      ]) {
        head.add(ball(beard, [r, r * 1.1, r * 0.8], [x, y, 0.18]));
      }
    }
    if (theme.kingGear === 'fur') {
      // A fluffy white collar round the neck.
      const fur = new MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
      for (let i = 0; i < 9; i++) {
        const a = (i / 8) * Math.PI;
        visual.add(
          ball(fur, [0.1, 0.09, 0.1], [Math.cos(a) * 0.3, -0.04 - Math.sin(a) * 0.04, 0.1]),
        );
      }
    } else if (theme.kingGear === 'scarf') {
      // A headscarf in the trim colour wrapped over the head, with a tail down the back.
      const scarf = new MeshStandardMaterial({ color: theme.kingTrim, roughness: 0.9 });
      const wrap = new Mesh(
        new SphereGeometry(0.29, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.45),
        scarf,
      );
      wrap.position.set(0, 0.04, -0.01);
      head.add(wrap);
      const tail = new Mesh(new BoxGeometry(0.16, 0.34, 0.04), scarf);
      tail.position.set(0.2, -0.1, -0.2);
      tail.rotation.z = 0.2;
      head.add(tail);
    }
    crown.position.set(0, 0.2, 0);
    if (theme.kingGear === 'pirate') {
      // A black tricorn: a flat brim, three upturned points, a gold trim, and an eye patch.
      const felt = new MeshStandardMaterial({ color: 0x1b1b22, roughness: 0.9 });
      const brim = new Mesh(new CylinderGeometry(0.34, 0.34, 0.04, 3), felt);
      brim.rotation.y = Math.PI / 2;
      brim.position.set(0, -0.02, 0);
      crown.add(brim);
      const dome = new Mesh(new CylinderGeometry(0.17, 0.22, 0.16, 10), felt);
      dome.position.set(0, 0.06, 0);
      crown.add(dome);
      const trim = new Mesh(new TorusGeometry(0.33, 0.014, 4, 3), gold);
      trim.rotation.set(Math.PI / 2, 0, Math.PI / 2);
      trim.position.set(0, -0.0, 0);
      crown.add(trim);
      crown.add(ball(gold, [0.045, 0.045, 0.03], [0, 0.07, 0.22]));
      const patch = ball(
        new MeshStandardMaterial({ color: 0x15151a, roughness: 0.6 }),
        [0.1, 0.11, 0.05],
        [-0.11, 0.02, 0.215],
      );
      head.add(patch);
    } else if (theme.kingGear === 'candy') {
      // A crown of candy: a pink-and-white striped band with five gumdrops on top, and a lollipop
      // sceptre in his hand (a white stick and a red-and-white swirl disc).
      const pink = new MeshStandardMaterial({ color: 0xff6fb5, roughness: 0.4 });
      const sugar = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
      const band = new Mesh(new CylinderGeometry(0.2, 0.22, 0.1, 12), pink);
      crown.add(band);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        crown.add(ball(sugar, [0.03, 0.055, 0.03], [Math.sin(a) * 0.21, 0, Math.cos(a) * 0.21]));
      }
      const drops = [0xff5252, 0xffd54f, 0x66e08a, 0x4fc3ff, 0xc774ff];
      drops.forEach((color, i) => {
        const x = (i - 2) * 0.095;
        crown.add(
          ball(
            new MeshStandardMaterial({ color, roughness: 0.3 }),
            [0.052, 0.07, 0.052],
            [x, 0.1 - Math.abs(i - 2) * 0.012, 0],
          ),
        );
      });
      const sceptre = new Group();
      sceptre.position.set(0.4, -0.2, 0.18);
      const stick = new Mesh(new CylinderGeometry(0.018, 0.018, 0.6, 6), sugar);
      stick.position.y = 0.05;
      sceptre.add(stick);
      const disc = new Mesh(new CylinderGeometry(0.13, 0.13, 0.04, 16), pink);
      disc.rotation.x = Math.PI / 2;
      disc.position.y = 0.4;
      sceptre.add(disc);
      for (let i = 0; i < 4; i++) {
        const arc = new Mesh(new TorusGeometry(0.03 + i * 0.026, 0.009, 4, 14), sugar);
        arc.position.set(0, 0.4, 0.025);
        sceptre.add(arc);
      }
      visual.add(sceptre);
    } else if (theme.kingGear === 'feathers') {
      // A tall headdress: a gold band and a fan of seven long feathers, red, yellow and blue.
      crown.add(new Mesh(new CylinderGeometry(0.2, 0.22, 0.1, 12), gold));
      const colors = [0xe53935, 0xffd54f, 0x2f7fe0];
      for (let i = 0; i < 7; i++) {
        const a = (i - 3) * 0.3;
        const feather = ball(
          new MeshStandardMaterial({ color: colors[i % 3], roughness: 0.7 }),
          [0.06, 0.26, 0.025],
          [Math.sin(a) * 0.26, 0.04 + Math.cos(a) * 0.26, -0.01 * Math.abs(i - 3)],
        );
        feather.rotation.z = -a;
        crown.add(feather);
      }
      crown.add(ball(gem, [0.04, 0.04, 0.04], [0, 0, 0.215]));
    } else {
      const band = new Mesh(new CylinderGeometry(0.2, 0.22, 0.1, 12), gold);
      crown.add(band);
      const crystal = theme.kingGear === 'crystal';
      // The Crystal Caves King wears three tall glowing cyan crystal shards on his band instead.
      const shard = crystal
        ? new MeshStandardMaterial({
            color: 0x7fe7ff,
            emissive: 0x2fc8e8,
            emissiveIntensity: 0.9,
            roughness: 0.25,
          })
        : gold;
      for (const x of [-0.14, 0, 0.14]) {
        const tall = x === 0 ? 0.36 : 0.28;
        const point = crystal
          ? new Mesh(new ConeGeometry(0.055, tall, 6), shard)
          : new Mesh(new ConeGeometry(0.06, 0.16, 5), gold);
        point.position.set(x, crystal ? 0.05 + tall / 2 : 0.12, 0);
        if (crystal) point.rotation.z = -x * 1.2;
        crown.add(point);
        if (!crystal) crown.add(ball(gem, [0.035, 0.035, 0.035], [x, 0.21, 0]));
      }
      crown.add(ball(gem, [0.04, 0.04, 0.04], [0, 0, 0.215]));
    }
    if (theme.kingGear === 'moss') {
      // Moss growing on the crown.
      const moss = new MeshStandardMaterial({ color: 0x6b8f3a, roughness: 1 });
      for (const [x, z] of [
        [-0.13, 0.08],
        [0.02, -0.1],
        [0.14, 0.05],
      ]) {
        crown.add(ball(moss, [0.07, 0.04, 0.07], [x, 0.08, z]));
      }
    }
    head.add(crown);
    if (theme.kingGear === 'space') {
      // A round glass bubble helmet over his head and crown, with a white collar ring and a glint.
      const glass = new MeshStandardMaterial({
        color: 0xbfeeff,
        transparent: true,
        opacity: 0.28,
        roughness: 0.05,
      });
      const bubble = ball(glass, [0.5, 0.5, 0.45], [0, 0.1, 0]);
      head.add(bubble);
      const collar = new Mesh(
        new TorusGeometry(0.34, 0.04, 6, 18),
        new MeshStandardMaterial({ color: 0xe9edf5, roughness: 0.5 }),
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, -0.2, 0);
      head.add(collar);
      head.add(
        ball(
          new MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }),
          [0.05, 0.1, 0.02],
          [-0.22, 0.3, 0.3],
        ),
      );
    }
    if (theme.kingGear === 'ghost') {
      // A see-through glowing ghost sheet draped over his crown: a soft dome with two friendly eye
      // holes on its front and wavy flaps hanging down either side of his head.
      const sheet = new MeshStandardMaterial({
        color: 0xf2f2ff,
        emissive: 0x9fa0ff,
        emissiveIntensity: 0.6,
        transparent: true,
        opacity: 0.4,
        roughness: 0.6,
        depthWrite: false,
      });
      head.add(ball(sheet, [0.46, 0.4, 0.42], [0, 0.18, -0.02]));
      for (const x of [-0.3, 0.3]) {
        head.add(ball(sheet, [0.1, 0.24, 0.1], [x, -0.04, -0.02]));
      }
      const hole = new MeshStandardMaterial({ color: 0x2a1f4f, roughness: 0.8 });
      for (const x of [-0.14, 0.14]) {
        head.add(ball(hole, [0.06, 0.085, 0.03], [x, 0.33, 0.36]));
      }
    }
    if (theme.kingGear === 'robot') {
      // A shiny steel robot helmet over his crown: a dome with a dark visor strip and rivets, an
      // antenna on top with a light that blinks.
      const steel = new MeshStandardMaterial({ color: 0xcfd8dc, metalness: 0.8, roughness: 0.25 });
      head.add(ball(steel, [0.46, 0.4, 0.42], [0, 0.18, -0.02]));
      const visor = new MeshStandardMaterial({ color: 0x263238, roughness: 0.3 });
      head.add(ball(visor, [0.36, 0.07, 0.1], [0, 0.26, 0.33]));
      for (const x of [-0.3, 0.3]) head.add(ball(steel, [0.06, 0.06, 0.06], [x, 0.14, 0.26]));
      const stalk = new Mesh(new CylinderGeometry(0.015, 0.015, 0.3, 6), steel);
      stalk.position.set(0, 0.74, 0);
      head.add(stalk);
      blinker = new MeshBasicMaterial({ color: 0xff5252 });
      head.add(ball(blinker, [0.05, 0.05, 0.05], [0, 0.9, 0]));
    }
    if (theme.kingGear === 'cowboy') {
      // A wide brown cowboy hat over his crown (a flat brim, a dented crown, a darker band), a red
      // bandana knotted at his neck and a gold sheriff's star pinned on his chest.
      const felt = new MeshStandardMaterial({ color: 0x7a4e2a, roughness: 0.9 });
      const band = new MeshStandardMaterial({ color: 0x4a2c14, roughness: 0.9 });
      head.add(ball(felt, [0.62, 0.05, 0.5], [0, 0.2, 0]));
      const hatTop = new Mesh(new CylinderGeometry(0.2, 0.26, 0.26, 12), felt);
      hatTop.position.set(0, 0.34, 0);
      head.add(hatTop);
      head.add(ball(felt, [0.2, 0.05, 0.2], [0, 0.47, 0]));
      const hatBand = new Mesh(new CylinderGeometry(0.265, 0.27, 0.07, 12), band);
      hatBand.position.set(0, 0.26, 0);
      head.add(hatBand);
      const bandana = new MeshStandardMaterial({ color: 0xd32f2f, roughness: 0.8 });
      const wrap = new Mesh(new TorusGeometry(0.24, 0.07, 6, 16), bandana);
      wrap.rotation.x = Math.PI / 2;
      wrap.position.set(0, -0.2, 0);
      head.add(wrap);
      const point = new Mesh(new ConeGeometry(0.13, 0.26, 4), bandana);
      point.rotation.x = Math.PI;
      point.position.set(0, -0.34, 0.2);
      head.add(point);
      const star = new Mesh(new CylinderGeometry(0.1, 0.1, 0.03, 5), gold);
      star.rotation.x = Math.PI / 2;
      star.position.set(0.1, -half + 0.34, 0.22);
      visual.add(star);
    }
    if (theme.kingGear === 'ninja') {
      // A black ninja hood and mask over his whole head with only his eyes showing, and a red
      // headband knotted at the back with two long tails (his crown sits on top of it all).
      const black = new MeshStandardMaterial({ color: 0x1b1b1f, roughness: 0.85 });
      head.add(ball(black, [0.285, 0.26, 0.25], [0, -0.005, -0.005]));
      const slit = new MeshStandardMaterial({ color: 0xe0b48a, roughness: 0.8 });
      head.add(ball(slit, [0.2, 0.05, 0.05], [0, 0.07, 0.2]));
      const white = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
      for (const x of [-0.09, 0.09]) {
        head.add(ball(white, [0.05, 0.035, 0.02], [x, 0.07, 0.245]));
        head.add(ball(black, [0.02, 0.025, 0.02], [x, 0.07, 0.262]));
      }
      const red = new MeshStandardMaterial({ color: 0xd32f2f, roughness: 0.7 });
      const headband = new Mesh(new TorusGeometry(0.275, 0.04, 6, 20), red);
      headband.rotation.x = Math.PI / 2;
      headband.position.set(0, 0.14, 0);
      head.add(headband);
      head.add(ball(red, [0.06, 0.06, 0.05], [0, 0.14, -0.28]));
      for (const side of [-1, 1]) {
        const tail = new Mesh(new BoxGeometry(0.07, 0.4, 0.02), red);
        tail.position.set(side * 0.09, -0.03, -0.35);
        tail.rotation.set(0.25, 0, side * 0.3);
        head.add(tail);
      }
    }
    if (theme.kingGear === 'caveman') {
      // A spotted orange leopard-print pelt over one shoulder, a big bone through his crown and a
      // bone club held at his side.
      const fur = new MeshStandardMaterial({ color: 0xf08a24, roughness: 1 });
      const spot = new MeshStandardMaterial({ color: 0x4e2a12, roughness: 1 });
      const boneMat = new MeshStandardMaterial({ color: 0xf5efdc, roughness: 0.6 });
      const pelt = new Mesh(new BoxGeometry(0.4, 0.13, 0.36), fur);
      pelt.position.set(-0.17, -half + 0.52, -0.02);
      pelt.rotation.z = 0.5;
      visual.add(pelt);
      for (const [x, y, z] of [
        [-0.26, 0.5, 0.17],
        [-0.14, 0.42, 0.18],
        [-0.04, 0.34, 0.18],
        [-0.22, 0.38, -0.18],
      ]) {
        visual.add(ball(spot, [0.045, 0.045, 0.03], [x, -half + y, z]));
      }
      const shaft = new Mesh(new CylinderGeometry(0.035, 0.035, 0.62, 6), boneMat);
      shaft.rotation.z = Math.PI / 2;
      shaft.position.set(0, 0.34, 0);
      head.add(shaft);
      for (const x of [-0.31, 0.31]) {
        for (const z of [-0.05, 0.05]) head.add(ball(boneMat, [0.065, 0.065, 0.065], [x, 0.34, z]));
      }
      const club = new Mesh(new CylinderGeometry(0.035, 0.03, 0.44, 6), boneMat);
      club.position.set(0.3, -half + 0.4, 0.14);
      club.rotation.z = -0.35;
      visual.add(club);
      visual.add(ball(boneMat, [0.09, 0.09, 0.09], [0.37, -half + 0.62, 0.14]));
    }
    if (theme.kingGear === 'ringmaster') {
      // A tall black top hat with a gold band (his crown points sit on the band), and a red
      // tailcoat with two long tails behind and a row of gold buttons down the front.
      const black = new MeshStandardMaterial({ color: 0x1b1b1f, roughness: 0.6 });
      const red = new MeshStandardMaterial({ color: 0xc62828, roughness: 0.75 });
      head.add(ball(black, [0.4, 0.04, 0.38], [0, 0.2, 0]));
      const crownHat = new Mesh(new CylinderGeometry(0.24, 0.26, 0.5, 12), black);
      crownHat.position.set(0, 0.46, 0);
      head.add(crownHat);
      const hatBand = new Mesh(new CylinderGeometry(0.265, 0.27, 0.1, 12), gold);
      hatBand.position.set(0, 0.28, 0);
      head.add(hatBand);
      for (const x of [-0.12, 0, 0.12]) {
        const point = new Mesh(new ConeGeometry(0.05, 0.12, 4), gold);
        point.position.set(x, 0.36, 0.22 - Math.abs(x) * 0.5);
        head.add(point);
      }
      visual.add(ball(red, [0.27, 0.3, 0.24], [0, -half + 0.52, 0.01]));
      for (const x of [-0.12, 0.12]) {
        const tail = new Mesh(new BoxGeometry(0.16, 0.38, 0.05), red);
        tail.position.set(x, -half + 0.3, -0.2);
        tail.rotation.x = 0.2;
        visual.add(tail);
      }
      for (const y of [0.62, 0.5, 0.38]) {
        visual.add(ball(gold, [0.035, 0.035, 0.03], [0, -half + y, 0.25]));
      }
    }
    if (theme.kingGear === 'dragon') {
      // Green dragon-scale armour on his chest and shoulders (rows of little gold-edged scales),
      // and a pair of small curved cream horns on his crown.
      const scale = new MeshStandardMaterial({ color: 0x2e8b3d, roughness: 0.5, metalness: 0.2 });
      const edge = new MeshStandardMaterial({ color: 0x1b5e20, roughness: 0.6 });
      const horn = new MeshStandardMaterial({ color: 0xfff3d6, roughness: 0.5 });
      visual.add(ball(scale, [0.28, 0.3, 0.25], [0, -half + 0.52, 0.01]));
      for (const side of [-1, 1]) {
        visual.add(ball(scale, [0.13, 0.1, 0.13], [side * 0.27, -half + 0.66, 0]));
        const spike = new Mesh(new ConeGeometry(0.04, 0.12, 4), edge);
        spike.position.set(side * 0.3, -half + 0.76, 0);
        spike.rotation.z = -side * 0.4;
        visual.add(spike);
        const h = new Mesh(new ConeGeometry(0.06, 0.24, 6), horn);
        h.position.set(side * 0.2, 0.36, 0.02);
        h.rotation.z = -side * 0.45;
        head.add(h);
      }
      for (const [x, y] of [
        [-0.08, 0.62],
        [0.08, 0.62],
        [0, 0.5],
        [-0.1, 0.4],
        [0.1, 0.4],
      ]) {
        visual.add(ball(edge, [0.06, 0.05, 0.03], [x, -half + y, 0.25]));
      }
    }
    if (theme.kingGear === 'diver') {
      // A round brass diving helmet over his head and crown with a glass face plate (his face
      // shows through it), a ring at the neck and a bent snorkel tube up one side.
      const brass = new MeshStandardMaterial({ color: 0xc9a227, metalness: 0.7, roughness: 0.35 });
      head.add(ball(brass, [0.5, 0.48, 0.46], [0, 0.12, -0.04]));
      const plate = new MeshStandardMaterial({
        color: 0xbfeeff,
        transparent: true,
        opacity: 0.35,
        roughness: 0.05,
      });
      head.add(ball(plate, [0.3, 0.24, 0.08], [0, 0.04, 0.38]));
      const rim = new Mesh(new TorusGeometry(0.22, 0.035, 6, 16), brass);
      rim.position.set(0, 0.04, 0.4);
      rim.scale.set(1.2, 1, 1);
      head.add(rim);
      const collar = new Mesh(new TorusGeometry(0.34, 0.05, 6, 18), brass);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, -0.22, 0);
      head.add(collar);
      const tube = new Mesh(new CylinderGeometry(0.03, 0.03, 0.55, 6), brass);
      tube.position.set(0.36, 0.45, 0);
      tube.rotation.z = -0.25;
      head.add(tube);
      head.add(ball(brass, [0.07, 0.05, 0.07], [0.44, 0.74, 0]));
    }
    if (theme.kingGear === 'wings') {
      // Two small white feathered wings on his back, hinged at the shoulder.
      const feather = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
      for (const side of [-1, 1]) {
        const wing = new Group();
        wing.position.set(side * 0.12, 0.0, -0.3);
        for (let i = 0; i < 3; i++) {
          const f = ball(
            feather,
            [0.22 - i * 0.03, 0.06, 0.03],
            [side * (0.2 + i * 0.07), 0.14 - i * 0.1, 0],
          );
          f.rotation.z = side * (0.35 - i * 0.35);
          wing.add(f);
        }
        wing.userData.side = side;
        visual.add(wing);
        wings.push(wing);
      }
    }
    visual.scale.setScalar(KING_H / GOBLIN_H);
    // The King has his own materials, so a hit can flash him white without every goblin flashing.
    visual.traverse((o) => {
      const m = o instanceof Mesh ? o.material : null;
      if (o instanceof Mesh && m instanceof MeshStandardMaterial) {
        o.material = m.clone();
        flashers.push(o.material as MeshStandardMaterial);
      }
    });
  }

  // A shield goblin: a red bandana, and a round wooden shield on his catapult side (it is a flat
  // disc facing the catapult, with a darker rim, a metal boss and plank lines).
  if (kind === 'shield') {
    const cloth = new MeshStandardMaterial({ color: 0xc0392b, roughness: 0.9 });
    const band = new Mesh(new CylinderGeometry(0.265, 0.27, 0.09, 14), cloth);
    band.position.set(0, 0.13, 0);
    head.add(band);
    const knot = new Mesh(new BoxGeometry(0.16, 0.07, 0.03), cloth);
    knot.position.set(0.24, 0.1, -0.14);
    knot.rotation.z = -0.5;
    head.add(knot);
    const shieldGroup = new Group();
    shieldGroup.position.set(SHIELD_OFFSET, 0, 0);
    const wood = new MeshStandardMaterial({ color: 0xb9814a, roughness: 0.85 });
    const rim = new MeshStandardMaterial({ color: 0x6a4222, roughness: 0.9 });
    const metal = new MeshStandardMaterial({ color: 0xb8c0c8, roughness: 0.35, metalness: 0.6 });
    const disc = new Mesh(new CylinderGeometry(SHIELD_H / 2, SHIELD_H / 2, SHIELD_W, 20), wood);
    disc.rotation.z = Math.PI / 2;
    shieldGroup.add(disc);
    const ring = new Mesh(new TorusGeometry(SHIELD_H / 2, 0.035, 6, 24), rim);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = -SHIELD_W / 2;
    shieldGroup.add(ring);
    for (const z of [-0.14, 0.14]) {
      const plank = new Mesh(new BoxGeometry(SHIELD_W + 0.01, SHIELD_H - 0.1, 0.02), rim);
      plank.position.set(-0.005, 0, z);
      shieldGroup.add(plank);
    }
    const boss = ball(metal, [0.1, 0.1, 0.1], [-SHIELD_W / 2, 0, 0]);
    boss.scale.x = 0.06;
    shieldGroup.add(boss);
    visual.add(shieldGroup);
  }

  // A balloon goblin: a red balloon over his head (kept upright while he tilts), a knot, his hands
  // up on the string, his feet dangling, and a thin string down to where he is tied.
  const balloon = new Group();
  const balloonMaterial = new MeshStandardMaterial({
    color: BALLOON_RED,
    roughness: 0.25,
    metalness: 0.1,
    emissive: BALLOON_RED,
    emissiveIntensity: 0.15,
  });
  const lineGeometry = new BufferGeometry();
  lineGeometry.setAttribute('position', new BufferAttribute(new Float32Array(6), 3));
  const tieLine = new Line(lineGeometry, stringMaterial);
  tieLine.frustumCulled = false;
  tieLine.visible = false;
  if (kind === 'balloon') {
    balloon.add(ball(balloonMaterial, [BALLOON_R, BALLOON_R * 1.12, BALLOON_R * 0.9], [0, 0, 0]));
    const glint = ball(white, [0.07, 0.1, 0.03], [-0.17, 0.2, BALLOON_R * 0.85]);
    glint.rotation.z = 0.5;
    balloon.add(glint);
    const knot = new Mesh(new ConeGeometry(0.07, 0.12, 8), balloonMaterial);
    knot.rotation.z = Math.PI;
    knot.position.set(0, -BALLOON_R * 1.12 - 0.04, 0);
    balloon.add(knot);
    object.add(balloon);
    // The string from the knot down to his hands, and dangling feet.
    const hold = new Mesh(
      new CylinderGeometry(0.012, 0.012, 1, 4),
      new MeshBasicMaterial({ color: 0x2a2a2e }),
    );
    const knotY = BALLOON_UP - BALLOON_R * 1.12 - 0.1;
    hold.scale.y = knotY - 0.3;
    hold.position.set(0, 0.3 + (knotY - 0.3) / 2, 0);
    visual.add(hold);
    for (const side of [-1, 1])
      visual.add(ball(skin, [0.09, 0.07, 0.12], [side * 0.12, -half + 0.02, 0.05]));
    object.add(tieLine);
  }

  // State.
  let flailLeft = 0;
  const scraps: { mesh: Mesh; vx: number; vy: number }[] = [];
  let kingHitAge = -1;
  let helmetFlight: { age: number; vx: number; vy: number } | null = null;
  let jeerLeft = 0;
  let jeerTotal = 1;
  let blinkAt = 3 + Math.random() * 2;
  let blinkUntil = 0;
  let popAge = -1;
  const bits: { mesh: Mesh; vx: number; vy: number; spin: number; star: boolean }[] = [];
  const bigger = kind === 'king' ? KING_POP : 1;

  return {
    object,
    setPose(p) {
      object.position.set(p.x, p.y, 0);
      object.rotation.z = p.angle;
      if (kind === 'balloon') {
        // The balloon stays straight up over him whatever way he tilts.
        const c = Math.cos(-p.angle);
        const s = Math.sin(-p.angle);
        balloon.position.set(-s * BALLOON_UP, c * BALLOON_UP, 0);
        balloon.rotation.z = -p.angle;
      }
    },
    setTie(tie) {
      tieLine.visible = !!tie && balloon.visible;
      if (!tie) return;
      // Into the goblin's own space: undo his position and tilt.
      const dx = tie.x - object.position.x;
      const dy = tie.y - object.position.y;
      const c = Math.cos(-object.rotation.z);
      const s = Math.sin(-object.rotation.z);
      const pos = lineGeometry.attributes.position as BufferAttribute;
      pos.setXYZ(0, 0, 0.3, 0);
      pos.setXYZ(1, dx * c - dy * s, dx * s + dy * c, 0);
      pos.needsUpdate = true;
    },
    balloonPop() {
      if (kind !== 'balloon' || !balloon.visible) return;
      balloon.visible = false;
      tieLine.visible = false;
      flailLeft = FLAIL_SECONDS;
      for (let i = 0; i < SCRAPS; i++) {
        const mesh = new Mesh(
          new BoxGeometry(0.16, 0.12, 0.02),
          new MeshBasicMaterial({ color: BALLOON_RED, transparent: true }),
        );
        mesh.position.copy(balloon.position);
        object.add(mesh);
        const a = (i / SCRAPS) * Math.PI * 2;
        scraps.push({ mesh, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3 + 1.5 });
      }
    },
    jeer(seconds) {
      jeerLeft = seconds;
      jeerTotal = seconds;
    },
    pop() {
      if (popAge >= 0) return;
      popAge = 0;
      visual.visible = false;
      object.rotation.z = 0;
      const kingPop = kind === 'king' ? 2 : 1;
      for (let i = 0; i < PUFFS * kingPop; i++) {
        const mesh = new Mesh(
          puffGeometry,
          new MeshBasicMaterial({ color: i % 2 ? 0x8fe06a : 0x5fb23c, transparent: true }),
        );
        object.add(mesh);
        const a = (i / (PUFFS * kingPop)) * Math.PI * 2;
        bits.push({
          mesh,
          vx: Math.cos(a) * 1.4 * bigger,
          vy: (Math.sin(a) * 1.4 + 0.6) * bigger,
          spin: 0,
          star: false,
        });
      }
      for (let i = 0; i < STARS * kingPop; i++) {
        const mesh = new Mesh(
          starGeometry,
          new MeshBasicMaterial({ color: 0xffd43b, transparent: true }),
        );
        object.add(mesh);
        const a = Math.PI * 0.15 + (i / (STARS * kingPop - 1)) * Math.PI * 0.7;
        bits.push({
          mesh,
          vx: Math.cos(a) * 2.2 * bigger,
          vy: Math.sin(a) * 3.2 * bigger,
          spin: 8,
          star: true,
        });
      }
      if (kind === 'king') {
        for (let i = 0; i < COINS; i++) {
          const mesh = new Mesh(
            coinGeometry,
            new MeshBasicMaterial({ color: 0xffcc33, transparent: true }),
          );
          mesh.rotation.x = Math.PI / 2;
          object.add(mesh);
          const a = Math.PI * 0.1 + (i / (COINS - 1)) * Math.PI * 0.8;
          bits.push({
            mesh,
            vx: Math.cos(a) * 2.8,
            vy: Math.sin(a) * 4.2,
            spin: 10,
            star: true,
          });
        }
      }
    },
    helmetOff() {
      if (!helmet || helmetFlight) return;
      helmetFlight = { age: 0, vx: 2.2, vy: 4.5 };
    },
    kingHit(hitsLeft) {
      if (kind !== 'king') return;
      kingHitAge = 0;
      if (hitsLeft <= 1) {
        // The crown slips to one side.
        crown.rotation.z = -0.55;
        crown.position.set(0.07, 0.19, 0);
      }
    },
    update(delta, elapsed) {
      if (blinker) blinker.color.set(Math.floor(elapsed * 2) % 2 ? 0xffeb3b : 0xff5252);
      for (const wing of wings) {
        wing.rotation.y = -wing.userData.side * (0.5 + Math.sin(elapsed * 4) * 0.25);
      }
      for (let i = scraps.length - 1; i >= 0; i--) {
        const sc = scraps[i];
        sc.vy -= 9 * delta;
        sc.mesh.position.x += sc.vx * delta;
        sc.mesh.position.y += sc.vy * delta;
        sc.mesh.rotation.z += 12 * delta;
        const m = sc.mesh.material as MeshBasicMaterial;
        m.opacity -= delta / 0.7;
        if (m.opacity <= 0) {
          object.remove(sc.mesh);
          sc.mesh.geometry.dispose();
          m.dispose();
          scraps.splice(i, 1);
        }
      }
      if (helmet && helmetFlight) {
        const f = helmetFlight;
        f.age += delta;
        f.vy -= 14 * delta;
        helmet.position.x += f.vx * delta;
        helmet.position.y += f.vy * delta;
        helmet.rotation.z -= 11 * delta;
        const fade = Math.max(0, 1 - f.age / HELMET_SECONDS);
        for (const m of helmetMaterials) m.opacity = fade;
        if (f.age >= HELMET_SECONDS) {
          helmet.parent?.remove(helmet);
          helmet = null;
        }
      }
      if (kingHitAge >= 0) {
        kingHitAge += delta;
        const f = Math.min(1, kingHitAge / KING_WOBBLE_SECONDS);
        for (const m of flashers) {
          m.emissive.setHex(0xffffff);
          m.emissiveIntensity = (1 - f) * 0.9;
        }
        visual.rotation.z = Math.sin(kingHitAge * 38) * 0.14 * (1 - f);
        if (f >= 1) {
          kingHitAge = -1;
          visual.rotation.z = 0;
          for (const m of flashers) m.emissiveIntensity = 0;
        }
      }
      if (popAge >= 0) {
        popAge += delta;
        const f = Math.min(1, popAge / POP_SECONDS);
        for (const b of bits) {
          b.mesh.position.x += b.vx * delta;
          b.mesh.position.y += b.vy * delta;
          if (b.star) b.vy -= 6 * delta;
          b.mesh.rotation.z += b.spin * delta;
          b.mesh.scale.setScalar(b.star ? 1 - f * 0.4 : 1 + f * 2.2);
          (b.mesh.material as MeshBasicMaterial).opacity = 1 - f * f;
        }
        if (f >= 1) {
          for (const b of bits) {
            object.remove(b.mesh);
            (b.mesh.material as MeshBasicMaterial).dispose();
          }
          bits.length = 0;
          popAge = -2;
          object.visible = false;
        }
        return;
      }
      if (popAge === -2) return;
      // Idle: a small bob and a blink every 3 to 5 seconds.
      let bob = Math.sin(elapsed * 3 + object.position.x) * 0.015;
      if (elapsed >= blinkAt) {
        blinkUntil = elapsed + 0.12;
        blinkAt = elapsed + 3 + Math.random() * 2;
      }
      const blinking = elapsed < blinkUntil;
      eyes.forEach((e) => e.scale.set(0.1, blinking ? 0.015 : 0.11, 0.05));

      let wave = 0;
      let wide = 1;
      if (jeerLeft > 0) {
        jeerLeft = Math.max(0, jeerLeft - delta);
        const f = 1 - jeerLeft / jeerTotal;
        bob = Math.abs(Math.sin(f * Math.PI * HOPS)) * HOP_HEIGHT;
        wave = Math.sin(f * Math.PI * 2 * HOPS * 2);
        wide = 2.2;
      }
      visual.position.y = bob;
      mouth.scale.set(1, wide, 1);
      arms[0].rotation.z = jeerLeft > 0 ? -2.3 - wave * 0.4 : -0.15;
      arms[1].rotation.z = jeerLeft > 0 ? 2.3 + wave * 0.4 : 0.15;
      if (kind === 'balloon' && jeerLeft <= 0) {
        if (balloon.visible) {
          // Holding the string up high.
          arms[0].rotation.z = -2.9 - Math.sin(elapsed * 2 + object.position.x) * 0.08;
          arms[1].rotation.z = 2.9 + Math.sin(elapsed * 2 + object.position.x) * 0.08;
        } else if (flailLeft > 0) {
          flailLeft = Math.max(0, flailLeft - delta);
          const flap = Math.sin(elapsed * 22);
          arms[0].rotation.z = -2.4 - flap * 0.7;
          arms[1].rotation.z = 2.4 + flap * 0.7;
        }
      }
    },
  };
}
