import { CylinderGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { DANCE_EASE, writeDance, type DanceId } from '../../shared/dances';
import type { PeopleAssets } from './assets';
import { createAnimator, createPerson, type Person } from './person';
import { CADDIE_OUTFIT, createSkinnedPerson, type Skinned } from './skin';
import type { Reaction } from './rules';

/** How long a cheer or a groan lasts before the caddie stands easy again, seconds. */
export const REACTION_SECONDS = 1.3;

export interface Caddie {
  root: Group;
  person: Person;
  /** The realistic model, once `setModel` has put it on. */
  readonly skin: Skinned | null;
  /** Starts a reaction now; `idle` does nothing. It ends by itself after REACTION_SECONDS. */
  react(reaction: Reaction): void;
  /** Dances `id` (with the golfer) until called with null, which stands him easy again. */
  dance(id: DanceId | null): void;
  /** Puts the realistic model on the rig (null brings the rig back). */
  setModel(people: PeopleAssets | null, shadows?: boolean): void;
  /** Poses the caddie; call every frame with the frame time. */
  update(delta: number): void;
  /**
   * Stands 2 yd behind the golfer's back (away from the ball line) and 0.5 yd further along the
   * line, facing the same way as the golfer, who is side-on to a shot along `dir`.
   */
  stand(
    golfer: { x: number; z: number },
    dir: number,
    ground?: (x: number, z: number) => number,
  ): void;
}

/** A standing figure with the golf bag at his feet, who cheers or groans after a shot. */
export function createCaddie(): Caddie {
  const person = createPerson({
    // A deep green polo and charcoal trousers: clearly clothes, nothing near the skin tone.
    shirt: 0x1f7a4d,
    pants: 0x3c414c,
    hat: 'cap',
    hatColor: 0xf4f4f4,
    trousers: true,
    shoe: 0x4a3f33,
    height: 1.9,
  });
  const root = person.root;
  const animator = createAnimator(person);

  // The bag stands at his feet, with three clubs sticking out of the top.
  const bag = new Group();
  const body = new Mesh(
    new CylinderGeometry(0.14, 0.17, 0.9, 12),
    new MeshStandardMaterial({ color: 0x2f4a3a, roughness: 0.8 }),
  );
  body.position.y = 0.45;
  bag.add(body);
  for (const [x, tilt] of [
    [-0.06, -0.18],
    [0.0, 0.02],
    [0.07, 0.2],
  ]) {
    const shaft = new Mesh(
      new CylinderGeometry(0.006, 0.006, 0.45, 5),
      new MeshStandardMaterial({ color: 0xc9ced6, metalness: 0.5, roughness: 0.4 }),
    );
    shaft.position.set(x, 1.05, 0);
    shaft.rotation.z = tilt;
    bag.add(shaft);
  }
  bag.position.set(-0.45, 0, 0.05);
  root.add(bag);

  let skinned: Skinned | null = null;
  let move: Reaction = 'idle';
  let since = 0;
  let now = 0;
  let last: Reaction | DanceId | null = null;
  let dancing: DanceId | null = null;
  let danceSince = 0;

  return {
    root,
    person,
    get skin() {
      return skinned;
    },
    react(reaction) {
      if (reaction === 'idle') return;
      move = reaction;
      since = now;
    },
    dance(id) {
      dancing = id;
      danceSince = now;
      if (id) move = 'idle';
    },
    update(delta) {
      now += delta;
      if (move !== 'idle' && now - since >= REACTION_SECONDS) move = 'idle';
      const doing = dancing ?? move;
      if (doing !== last) {
        animator.transition(dancing ? DANCE_EASE : 0.12);
        last = doing;
      }
      const t = now - since;
      animator.step(delta, (p) => {
        if (dancing) {
          writeDance(p, dancing, now - danceSince);
          return;
        }
        switch (move) {
          case 'idle':
            p.lift = Math.sin(now * 1.6) * 0.004;
            p.armL.raise = 0.05;
            p.armR.raise = 0.05;
            p.armL.out = 0.08;
            p.armR.out = 0.08;
            p.legL.out = p.legR.out = 0.06;
            break;
          case 'cheer':
            p.armL.raise = p.armR.raise = 2.6 + Math.sin(t * 12) * 0.2;
            p.armL.out = p.armR.out = 0.35;
            p.lift = Math.abs(Math.sin(t * 9)) * 0.08;
            p.headPitch = 0.2;
            break;
          case 'groan':
            p.lean = 0.35;
            p.headPitch = -0.6;
            p.armL.raise = p.armR.raise = 0.15;
            p.armL.out = p.armR.out = 0.05;
            p.lift = -0.03;
            p.roll = Math.sin(t * 6) * 0.06;
            break;
        }
      });
      skinned?.update();
    },
    setModel(people, shadows = false) {
      skinned?.dispose();
      skinned = null;
      if (!people) return;
      // The male body, as the golfer's .
      skinned = createSkinnedPerson(people.golfer, person, {
        outfit: CADDIE_OUTFIT,
        accent: 'bib',
        cap: 0x2f5a3a,
        hair: [{ style: 'Hair_Buzzed', colour: 0x3a2616 }],
        hairSource: people.hair,
        weave: people.weave,
        height: 1.9,
      });
      skinned.setShadows(shadows);
    },
    stand(golfer, dir, ground = () => 0) {
      // The golfer faces (-cos dir, sin dir); his back is the other way.
      const back = { x: Math.cos(dir), z: -Math.sin(dir) };
      const along = { x: Math.sin(dir), z: Math.cos(dir) };
      const x = golfer.x + back.x * 2 + along.x * 0.5;
      const z = golfer.z + back.z * 2 + along.z * 0.5;
      root.position.set(x, ground(x, z), z);
      root.rotation.y = dir - Math.PI / 2;
    },
  };
}
