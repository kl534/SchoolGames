/**
 * Every element plug-in, in the order their hooks run (see `../elements.ts`). Add an element: write
 * `plugins/<id>.ts` (an `ElementDef` with that `id`), add it here, and list it in MAP.md. Nothing in
 * this folder counts as "core" for the audit's code fingerprint: each fort's saved result depends on
 * the plug-in files of the elements that fort uses (`tests/goblin-siege-audit-cache.ts`), and on
 * their ids in this order.
 */
import type { ElementDef } from '../elements';
import { balloonsElement } from './balloons';
import { beltsElement } from './belts';
import { bouldersElement } from './boulders';
import { breakablesElement } from './breakables';
import { moversElement } from './movers';
import { padsElement } from './pads';
import { pendulumsElement } from './pendulums';
import { portalsElement } from './portals';
import { ropesElement } from './ropes';
import { shieldsElement } from './shields';
import { zonesElement } from './zones';

export const ELEMENTS: ElementDef[] = [
  shieldsElement,
  balloonsElement,
  zonesElement,
  beltsElement,
  moversElement,
  padsElement,
  bouldersElement,
  ropesElement,
  pendulumsElement,
  portalsElement,
  breakablesElement,
];
