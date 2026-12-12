/**
 * Every element plug-in, in the order their hooks run (see `../elements.ts`). Add an element: write
 * `plugins/<id>.ts` (an `ElementDef` with that `id`), add it here, and list it in MAP.md. Nothing in
 * this folder counts as "core" for the audit's code fingerprint: each fort's saved result depends on
 * the plug-in files of the elements that fort uses (`tests/goblin-siege-audit-cache.ts`), and on
 * their ids in this order.
 */
import type { ElementDef } from '../elements';
import { breakablesElement } from './breakables';
import { shieldsElement } from './shields';
import { padsElement } from './pads';
import { zonesElement } from './zones';

export const ELEMENTS: ElementDef[] = [
  breakablesElement,
  shieldsElement,
  zonesElement,
  padsElement,
];
