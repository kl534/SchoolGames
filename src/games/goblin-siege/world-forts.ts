/**
 * The forts of every world, in order: one array of ten per world (pure data). Adding a world is one
 * theme in `worlds.ts`, one `forts-<id>.ts` file and one line here.
 */
import type { Fort } from './forts';
import { MEADOW_FORTS } from './forts-meadow';
import { SNOWY_FORTS } from './forts-snowy';
import { DESERT_FORTS } from './forts-desert';
import { SWAMP_FORTS } from './forts-swamp';
import { VOLCANO_FORTS } from './forts-volcano';
import { SKY_FORTS } from './forts-sky';
import { CAVE_FORTS } from './forts-caves';
import { PIRATE_FORTS } from './forts-pirate';
import { CANDY_FORTS } from './forts-candy';
import { MOON_FORTS } from './forts-moon';
import { JUNGLE_FORTS } from './forts-jungle';
import { HAUNTED_FORTS } from './forts-haunted';
import { FACTORY_FORTS } from './forts-factory';
import { REEF_FORTS } from './forts-reef';
import { WEST_FORTS } from './forts-west';
import { DOJO_FORTS } from './forts-dojo';
import { DINO_FORTS } from './forts-dino';
import { CIRCUS_FORTS } from './forts-circus';
import { DRAGON_FORTS } from './forts-dragon';

/** One array of forts per world, in the order of `WORLDS`. */
export const WORLD_FORTS: Fort[][] = [
  MEADOW_FORTS,
  SNOWY_FORTS,
  DESERT_FORTS,
  SWAMP_FORTS,
  VOLCANO_FORTS,
  SKY_FORTS,
  CAVE_FORTS,
  PIRATE_FORTS,
  CANDY_FORTS,
  MOON_FORTS,
  JUNGLE_FORTS,
  HAUNTED_FORTS,
  FACTORY_FORTS,
  REEF_FORTS,
  WEST_FORTS,
  DOJO_FORTS,
  DINO_FORTS,
  CIRCUS_FORTS,
  DRAGON_FORTS,
];

/** Every fort in order. */
export const FORTS: Fort[] = WORLD_FORTS.flat();
