import type { Random } from '../random';
import type { Continent } from './countries';

/**
 * What kind of sum a math fact is, with its numbers. `blank` is set on missing-number facts: the
 * operand of the shown equation that is the answer.
 */
export type FactVisual =
  | { kind: 'add'; a: number; b: number; blank?: 'a' | 'b' }
  | { kind: 'subtract'; a: number; b: number; blank?: 'a' | 'b' }
  | { kind: 'multiply'; a: number; b: number; blank?: 'a' | 'b' }
  | { kind: 'divide'; a: number; b: number; blank?: 'a' | 'b' };

/** A fact asked on a map: a US state, or a country of the world shown on its continent, lit. */
export type FactMap =
  | {
      kind: 'us-state';
      /** Key of `US_STATE_SHAPES`, e.g. 'ohio'. */
      state: string;
    }
  | {
      kind: 'world';
      /** Key of `WORLD_SHAPES`, e.g. 'italy'. */
      country: string;
      continent: Continent;
    }
  | {
      kind: 'body';
      layer: 'organs' | 'bones';
      /** Key of `BODY_SHAPES`, e.g. 'femur'. */
      part: string;
      /** The everyday name, shown under the real one in the preview: 'thigh bone'. */
      everyday?: string;
    };

/** A vocabulary word explained on the miss card (see `src/shared/wordcard/`). */
export interface FactMeaning {
  /** The asked head word, lower case as in the data, e.g. 'happy'. */
  word: string;
  partOfSpeech: 'noun' | 'verb' | 'adjective' | 'adverb';
  definition: string;
  /** With the word marked once as *word*. */
  example: string;
  /** Names the answer on the card's last line: 'Synonym: glad'. */
  relation: 'Synonym' | 'Antonym';
}

export type Base = 'first' | 'second' | 'third' | 'home';
export type Fielder = 'P' | 'C' | '1B' | '2B' | 'SS' | '3B' | 'LF' | 'CF' | 'RF';
export const EXTRA_SPOTS = [
  'backstop',
  'behind-3rd',
  'behind-1st',
  'deep-LC',
  'deep-RC',
  'deep-CF',
  'LC-gap',
  'RC-gap',
  'shallow-LF',
  'shallow-RF',
  'hole-right',
  'bunt-3B',
  'bunt-1B',
  'foul-3B',
  'relay-left',
  'relay-right',
  'cutoff-home',
  '3rd-home',
  'over-fence',
  'dugout-1B',
  'behind-2nd',
  'hole-left',
  'cutoff-left',
  'left-line',
] as const;
/** A named point on the field; coordinates in `SPOT_XY` (src/shared/plays/geometry.ts). */
export type Spot = Fielder | Base | (typeof EXTRA_SPOTS)[number];

export interface PlayDiagram {
  /** Runners shown (red helmets) on these spots; usually bases. */
  runners?: Spot[];
  outs?: 0 | 1 | 2;
  /** [balls, strikes]. */
  count?: [number, number];
  /** The batted ball: path from home plate to `to`. */
  hit?: { kind: 'ground' | 'fly' | 'line' | 'pop' | 'bunt'; to: Spot };
  /** Fielders drawn yellow in the question (the ones the question is about). */
  lit?: Fielder[];
  /** The question card shows text only (the drawing would give the answer away); the miss card still draws. */
  textOnly?: true;
  /** The right play, drawn green on the miss card only. */
  show?: {
    throws?: [Spot, Spot][]; // solid arrow from -> to
    moves?: [Fielder, Spot][]; // the fielder's dot drawn at the target, dashed arrow from its spot
    runs?: [Spot, Spot][]; // dotted arrow along the base path
    marks?: Spot[]; // green ring
  };
}

/** A fact: a question asked in words, shown on the centre card (src/shared/plays/). */
export interface FactPlay {
  /** The full question, shown on the card; also the fact's `spokenPrompt`. */
  question: string;
  /** One or two sentences of why, shown on the miss card and spoken after the statement. */
  why: string;
  diagram?: PlayDiagram;
  /** Body facts: the kid drawn on the miss card with these parts green. Never on the question card. */
  body?: { layer: 'organs' | 'bones'; parts: string[] };
}

/** One thing to learn: a prompt with a single correct answer. Answers are text, so words work too. */
export interface Fact {
  /** Unique within its topic and stable across releases; progress is stored under it. */
  id: string;
  /** Shown while playing, e.g. '7 + 8 = ?'. */
  prompt: string;
  /** The correct answer, e.g. '15' or 'said'. */
  answer: string;
  /** The whole fact for the preview and reveals, e.g. '7 + 8 = 15'. */
  statement: string;
  /** Read aloud with the prompt; defaults to `prompt`. */
  spokenPrompt?: string;
  /** Read aloud with the statement; defaults to `statement`. */
  spokenStatement?: string;
  /** Said after a miss when the player picked this wrong answer, before the statement. */
  wrongLines?: Readonly<Record<string, string>>;
  /** Shown on the miss card of a word fact. */
  meaning?: FactMeaning;
  /** A sight-word fact: shown on the miss card. `sentence` marks the word once as *word*. */
  sight?: { word: string; sentence: string };
  /** The prompt is only heard, not read: games show a hear-again button (src/shared/listen/). */
  listen?: boolean;
  visual?: FactVisual;
  /** Shown as a big map while the fact is asked (see `src/shared/maps/`). */
  map?: FactMap;
  /** Shown on the centre play card; see src/shared/plays/. */
  play?: FactPlay;
}

/** Returns up to `count` plausible wrong answers for a fact. */
export type DistractorFn = (fact: Fact, count: number, random: Random) => string[];

/** A set of facts the player picks before choosing a game. */
export interface Topic {
  /** Lowercase kebab-case; used in URLs and saved progress. */
  id: string;
  title: string;
  /** Menu heading the topic is grouped under, e.g. 'Addition'. */
  subject: string;
  description: string;
  facts: Fact[];
  /** Wrong answers for a fact; defaults to other answers from the same topic. */
  distractors?: DistractorFn;
}
