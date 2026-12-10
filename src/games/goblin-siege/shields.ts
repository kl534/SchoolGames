/**
 * A shield goblin's round wooden shield, as a second box on the goblin's body (cannon-es only, no
 * three.js). A hit on the shield is never a knock; the push still moves the goblin.
 */
import { Box, Vec3, type Body, type Shape } from 'cannon-es';
import { BLOCK_DEPTH, GOBLIN_W, SHIELD_H, SHIELD_W } from './forts';

/** How far the shield's centre is from the goblin's centre, along x (it is on the catapult side). */
export const SHIELD_OFFSET = -(GOBLIN_W / 2 + SHIELD_W / 2);

/** Adds the shield box to a goblin's body and returns it. */
export function addShield(body: Body): Shape {
  const shape = new Box(new Vec3(SHIELD_W / 2, SHIELD_H / 2, BLOCK_DEPTH / 2));
  body.addShape(shape, new Vec3(SHIELD_OFFSET, 0, 0));
  return shape;
}

/** The two bodies and shapes of a contact, as cannon-es reports them in a collide event. */
export interface ShapeContact {
  bi: Body;
  si: Shape;
  sj: Shape;
}

/** Whether this contact is on `self`'s shield (`shield`: its second box). */
export function onShield(
  contact: ShapeContact,
  self: Body,
  shield: Shape | null | undefined,
): boolean {
  if (!shield) return false;
  return (contact.bi === self ? contact.si : contact.sj) === shield;
}
