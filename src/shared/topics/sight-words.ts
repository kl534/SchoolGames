import { shuffle, type Random } from '../random';
import {
  DOLCH_FIRST,
  DOLCH_PRE_PRIMER,
  DOLCH_PRIMER,
  DOLCH_SECOND,
  DOLCH_THIRD,
  type SightRow,
} from './sight-words-data';
import type { Fact, Topic } from './types';

export type { SightRow } from './sight-words-data';

/** The question bar of every sight-word fact: the word is only heard, never shown. */
export const SIGHT_PROMPT = '🔊 Which word?';

const plain = (sentence: string): string => sentence.replaceAll('*', '');

/**
 * How the word is spelled when it is said on its own, where Kokoro reads the plain word wrong:
 * "a." and "I." as abbreviations (letter names, no pause), "am" as A.M., "an" as "un", "live"
 * rhyming with five and "use" as the noun; "wash" stays lower case because "Wash." is read as
 * the abbreviation for Washington. The text is only spoken, never shown.
 */
export const SPOKEN_ALONE: Readonly<Record<string, string>> = {
  a: 'Uh',
  I: 'Eye',
  am: 'Amm',
  an: 'Ann',
  live: 'Liv',
  use: 'Yooz',
  wash: 'wash',
};

/**
 * What is said for a word: the word, a sentence with it, the word again, with a pause between
 * ('Their. … It is their dog. … Their.'). `scripts/voice/generate.py` records the parts apart with
 * `PAUSE_MS` of silence for each " … "; a browser voice pauses there too. The lone word is
 * capitalised: in lower case Kokoro sometimes dropped its full stop.
 */
export function sightLine([word, sentence]: SightRow): string {
  const alone = SPOKEN_ALONE[word] ?? word.charAt(0).toUpperCase() + word.slice(1);
  return `${alone}. … ${plain(sentence)} … ${alone}.`;
}

export function sightFact(row: SightRow): Fact {
  const [word, sentence] = row;
  const line = sightLine(row);
  return {
    id: word,
    prompt: SIGHT_PROMPT,
    answer: word,
    statement: `${word} — ${plain(sentence)}`,
    spokenPrompt: line,
    spokenStatement: line,
    sight: { word, sentence },
    listen: true,
  };
}

const LISTS: readonly (readonly SightRow[])[] = [
  DOLCH_PRE_PRIMER,
  DOLCH_PRIMER,
  DOLCH_FIRST,
  DOLCH_SECOND,
  DOLCH_THIRD,
];

/** All 220 Dolch words, in list order. */
export const ALL_SIGHT_WORDS: readonly string[] = LISTS.flatMap((list) => list.map((r) => r[0]));
const DOLCH = new Set(ALL_SIGHT_WORDS);

/** Words a child mixes up; any two in a group are offered as wrong answers for each other. */
export const LOOK_ALIKES: readonly (readonly string[])[] = [
  ['was', 'saw'],
  ['on', 'no', 'not', 'now', 'own'],
  ['of', 'off', 'for', 'from', 'four'],
  ['the', 'they', 'then', 'them', 'this', 'these', 'those'],
  ['there', 'their', 'three'],
  ['where', 'were', 'when', 'what', 'want', 'went', 'with', 'white', 'which', 'who', 'why'],
  ['who', 'how', 'now', 'new'],
  ['to', 'too', 'two'],
  ['know', 'now', 'no'],
  ['right', 'write', 'ride'],
  ['buy', 'by', 'but'],
  ['its', 'it', 'is', 'if'],
  ['an', 'and', 'any', 'am', 'a'],
  ['come', 'came', 'can'],
  ['said', 'say', 'saw'],
  ['here', 'her', 'help', 'have'],
  ['very', 'every', 'carry'],
  ['going', 'goes', 'give'],
  ['once', 'one', 'only'],
  ['live', 'like', 'little', 'light'],
  ['would', 'could', 'round', 'found', 'around'],
  ['read', 'red', 'ride'],
  ['made', 'make', 'may', 'many'],
  ['get', 'got', 'good', 'give'],
  ['him', 'his', 'has', 'had'],
];

const letterCounts = (word: string): Map<string, number> => {
  const counts = new Map<string, number>();
  for (const ch of word) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  return counts;
};

/** How alike two words look: higher is more alike. */
export function lookScore(a: string, b: string): number {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  let score = 0;
  if (x[0] === y[0]) score += 3;
  if (x.at(-1) === y.at(-1)) score += 2;
  const cx = letterCounts(x);
  const cy = letterCounts(y);
  let shared = 0;
  for (const [ch, n] of cx) shared += Math.min(n, cy.get(ch) ?? 0);
  score += shared;
  if (x.length === y.length && shared === x.length) score += 2;
  return score - 2 * Math.abs(x.length - y.length);
}

/** Up to `count` distinct look-alike Dolch words, never the answer; none for a non-Dolch answer. */
export function sightDistractors(fact: Fact, count: number, random: Random): string[] {
  const answer = fact.answer;
  if (!DOLCH.has(answer)) return [];
  const chosen: string[] = [];
  const add = (words: readonly string[]): void => {
    for (const w of words) if (w !== answer && !chosen.includes(w)) chosen.push(w);
  };
  const groupmates = LOOK_ALIKES.filter((g) => g.includes(answer)).flat();
  add(shuffle([...new Set(groupmates)], random));
  if (chosen.length < count) {
    const others = shuffle(
      ALL_SIGHT_WORDS.filter((w) => w !== answer),
      random,
    ).sort((p, q) => lookScore(answer, q) - lookScore(answer, p));
    add(shuffle(others.slice(0, 6), random));
  }
  if (chosen.length < count) add(shuffle(ALL_SIGHT_WORDS, random));
  return chosen.slice(0, count);
}

function sightTopic(id: string, title: string, rows: readonly SightRow[]): Topic {
  return {
    id,
    title,
    subject: 'Sight Words',
    description: 'Hear a word and tap it.',
    facts: rows.map(sightFact),
    distractors: sightDistractors,
  };
}

/** The five Dolch lists as topics, in list order. */
export const SIGHT_WORD_TOPICS: Topic[] = [
  sightTopic('sight-words-pre-primer', 'Pre-primer sight words', DOLCH_PRE_PRIMER),
  sightTopic('sight-words-primer', 'Primer sight words', DOLCH_PRIMER),
  sightTopic('sight-words-first', 'First grade sight words', DOLCH_FIRST),
  sightTopic('sight-words-second', 'Second grade sight words', DOLCH_SECOND),
  sightTopic('sight-words-third', 'Third grade sight words', DOLCH_THIRD),
];

/** The three that are Vocabulary levels, in order: First, Second, Third. */
export const SIGHT_WORD_PATH_TOPICS: Topic[] = SIGHT_WORD_TOPICS.slice(2);
