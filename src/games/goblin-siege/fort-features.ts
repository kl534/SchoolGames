/**
 * `fortFeatures` with the elements added after the audit's core was frozen: the base counts from
 * `forts.ts` plus the pendulums. Tests and the audit cache use this one.
 */
import { fortFeatures as baseFeatures, type Features, type Fort } from './forts';
import './pendulums';

export function fortFeatures(fort: Fort): Features & { pendulums: number } {
  return { ...baseFeatures(fort), pendulums: fort.pendulums?.length ?? 0 };
}
export type { Features };
