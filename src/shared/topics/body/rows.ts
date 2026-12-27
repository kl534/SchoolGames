import { BODY_SHAPES, type BodyLayer } from '../../body/body-data';
import { shuffle } from '../../random';
import type { DistractorFn, Fact, Topic } from '../types';

/** One body part to name, as written in the data files. */
export interface NameRow {
  /** Key of `BODY_SHAPES`; also the fact id. */
  part: string;
  /** Button text. */
  name: string;
  /** 'These are' / 'Those are'. */
  plural?: true;
  /** The everyday name: 'thigh bone'. */
  everyday?: string;
  /** One sentence about its job. */
  job: string;
  /** Part ids it is easily mixed up with. */
  near: string[];
}

/** One question about what a part does, as written in the data files. */
export interface JobRow {
  /** kebab-case, unique in its topic. */
  id: string;
  /** HUD line, at most 24 characters. */
  prompt: string;
  /** The full question: it is spoken. */
  question: string;
  /** Button text, at most 20 characters. */
  answer: string;
  /** Distinct, none equal to the answer, each at most 20 characters. */
  wrong: [string, string, string];
  /** The answer as a sentence; at most 80 characters. */
  say: string;
  why: string;
  /** Green on the miss card; none = the why alone. */
  parts?: string[];
}

type Meta = Omit<Topic, 'facts' | 'distractors'>;

const lower = (text: string): string => text.toLowerCase();

function nameFact(layer: BodyLayer, ask: { prompt: string; spoken: string }, rows: NameRow[]) {
  return (row: NameRow): Fact => {
    const the = lower(row.name);
    const verb = row.plural ? 'These are' : 'This is';
    const said = row.everyday
      ? `${verb} the ${the}, your ${row.everyday}. ${row.job}`
      : `${verb} the ${the}. ${row.job}`;
    return {
      id: row.part,
      prompt: ask.prompt,
      spokenPrompt: ask.spoken,
      answer: row.name,
      statement: row.everyday ? `${row.name} (${row.everyday})` : row.name,
      spokenStatement: said,
      wrongLines: Object.fromEntries(
        rows
          .filter((other) => other !== row)
          .map((other) => [
            other.name,
            `${other.plural ? 'Those are' : "That's"} the ${lower(other.name)}.`,
          ]),
      ),
      map: { kind: 'body', layer, part: row.part, everyday: row.everyday },
    };
  };
}

/** Builds a topic of body parts to name: one near neighbour and two from another view. */
export function nameTopic(
  meta: Meta,
  layer: BodyLayer,
  ask: { prompt: string; spoken: string },
  rows: NameRow[],
): Topic {
  const byPart = new Map(rows.map((row) => [row.part, row]));
  const distractors: DistractorFn = (fact, count, random) => {
    const row = byPart.get(fact.id);
    if (!row) return [];
    const view = BODY_SHAPES[row.part]?.view;
    const picked: NameRow[] = [];
    const take = (list: NameRow[]): void => {
      for (const other of list) {
        if (picked.length < count && !picked.includes(other) && other !== row) picked.push(other);
      }
    };
    const near = row.near.map((id) => byPart.get(id)).filter((r): r is NameRow => !!r);
    take(shuffle(near, random).slice(0, 1));
    const others = rows.filter((other) => other !== row && !row.near.includes(other.part));
    take(
      shuffle(
        others.filter((other) => BODY_SHAPES[other.part]?.view !== view),
        random,
      ),
    );
    take(shuffle(rows, random));
    return picked.map((other) => other.name);
  };
  return {
    ...meta,
    facts: rows.map(nameFact(layer, ask, rows)),
    distractors,
  };
}

/** Builds a topic of body jobs; the wrong answers are the ones written for each fact. */
export function jobTopic(meta: Meta, layer: BodyLayer, rows: JobRow[]): Topic {
  const wrongs = new Map<string, readonly string[]>(rows.map((row) => [row.id, row.wrong]));
  const facts: Fact[] = rows.map((row) => ({
    id: row.id,
    prompt: row.prompt,
    answer: row.answer,
    statement: row.say,
    spokenPrompt: row.question,
    spokenStatement: `${row.say} ${row.why}`,
    play: {
      question: row.question,
      why: row.why,
      body: row.parts && { layer, parts: row.parts },
    },
  }));
  const distractors: DistractorFn = (fact, count, random) =>
    shuffle(wrongs.get(fact.id) ?? [], random).slice(0, count);
  return { ...meta, facts, distractors };
}
