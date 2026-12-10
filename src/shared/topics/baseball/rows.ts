import { shuffle } from '../../random';
import type { DistractorFn, Fact, PlayDiagram, Topic } from '../types';

/** One baseball question, as written in the data files. */
export interface PlayRow {
  /** kebab-case, unique in its topic. */
  id: string;
  /** HUD line, at most 24 characters. */
  prompt: string;
  /** The full question, in words ('first', not '1st'): it is spoken. */
  question: string;
  /** Button text, at most 20 characters. */
  answer: string;
  /** Distinct, none equal to the answer, each at most 20 characters. */
  wrong: [string, string, string];
  /** The answer as a sentence that restates the key situation; at most 80 characters. */
  say: string;
  why: string;
  diagram?: PlayDiagram;
}

/** Builds a topic of baseball situations; the wrong answers are the ones written for each fact. */
export function playTopic(meta: Omit<Topic, 'facts' | 'distractors'>, rows: PlayRow[]): Topic {
  const wrongs = new Map<string, readonly string[]>(rows.map((row) => [row.id, row.wrong]));
  const facts: Fact[] = rows.map((row) => ({
    id: row.id,
    prompt: row.prompt,
    answer: row.answer,
    statement: row.say,
    spokenPrompt: row.question,
    spokenStatement: `${row.say} ${row.why}`,
    play: { question: row.question, why: row.why, diagram: row.diagram },
  }));
  const distractors: DistractorFn = (fact, count, random) =>
    shuffle(wrongs.get(fact.id) ?? [], random).slice(0, count);
  return { ...meta, facts, distractors };
}
