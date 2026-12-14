/**
 * The worlds `npm run tune` can tune: one line each. A world's fort file exports `TUNING` (one
 * `{ shift, raise }` per fort) and `build<World>Forts(tuning)`; add a line here when a world is added.
 * `world` is 1-based (Robot Factory is 13), like the rows of `tests/goblin-siege-difficulty.ts`.
 */
import type { Fort } from '../src/games/goblin-siege/forts';
import type { Tuning } from '../src/games/goblin-siege/tuning';
import { buildMoonForts, TUNING as MOON } from '../src/games/goblin-siege/forts-moon';
import { buildJungleForts, TUNING as JUNGLE } from '../src/games/goblin-siege/forts-jungle';
import { buildHauntedForts, TUNING as HAUNTED } from '../src/games/goblin-siege/forts-haunted';
import { buildFactoryForts, TUNING as FACTORY } from '../src/games/goblin-siege/forts-factory';
import { buildReefForts, TUNING as REEF } from '../src/games/goblin-siege/forts-reef';
import { buildWestForts, TUNING as WEST } from '../src/games/goblin-siege/forts-west';
import { buildDojoForts, TUNING as DOJO } from '../src/games/goblin-siege/forts-dojo';
import { buildDinoForts, TUNING as DINO } from '../src/games/goblin-siege/forts-dino';
import { buildCircusForts, TUNING as CIRCUS } from '../src/games/goblin-siege/forts-circus';
import { buildDragonForts, TUNING as DRAGON } from '../src/games/goblin-siege/forts-dragon';

export interface TunableWorld {
  world: number;
  /** The fort file under `src/games/goblin-siege/` whose `TUNING` array the tuner rewrites. */
  file: string;
  tuning: Tuning[];
  build: (tuning: Tuning[]) => Fort[];
}

export const TUNABLE: TunableWorld[] = [
  { world: 10, file: 'forts-moon.ts', tuning: MOON, build: buildMoonForts },
  { world: 11, file: 'forts-jungle.ts', tuning: JUNGLE, build: buildJungleForts },
  { world: 12, file: 'forts-haunted.ts', tuning: HAUNTED, build: buildHauntedForts },
  { world: 13, file: 'forts-factory.ts', tuning: FACTORY, build: buildFactoryForts },
  { world: 14, file: 'forts-reef.ts', tuning: REEF, build: buildReefForts },
  { world: 15, file: 'forts-west.ts', tuning: WEST, build: buildWestForts },
  { world: 16, file: 'forts-dojo.ts', tuning: DOJO, build: buildDojoForts },
  { world: 17, file: 'forts-dino.ts', tuning: DINO, build: buildDinoForts },
  { world: 18, file: 'forts-circus.ts', tuning: CIRCUS, build: buildCircusForts },
  { world: 19, file: 'forts-dragon.ts', tuning: DRAGON, build: buildDragonForts },
];
