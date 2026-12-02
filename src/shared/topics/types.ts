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
