// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { hideListenButton, showListenButton, useOwnHearButton } from '../src/shared/listen';
import { hideFactMap, showFactMap } from '../src/shared/maps';
import { seededRandom } from '../src/shared/random';
import { answerOptions, getTopic, TOPICS, validateTopic } from '../src/shared/topics';
import {
  ALL_SIGHT_WORDS,
  LOOK_ALIKES,
  lookScore,
  SIGHT_PROMPT,
  SIGHT_WORD_PATH_TOPICS,
  SIGHT_WORD_TOPICS,
  SPOKEN_ALONE,
  sightDistractors,
  sightFact,
  sightLine,
} from '../src/shared/topics/sight-words';
import {
  DOLCH_FIRST,
  DOLCH_PRE_PRIMER,
  DOLCH_PRIMER,
  DOLCH_SECOND,
  DOLCH_THIRD,
  type SightRow,
} from '../src/shared/topics/sight-words-data';
import { createSightCardElement } from '../src/shared/wordcard/card';
import { createWordCard } from '../src/shared/wordcard';
import { runs } from './helpers/full';

const LISTS: [string, readonly SightRow[], number, string, string][] = [
  ['pre-primer', DOLCH_PRE_PRIMER, 40, 'a', 'you'],
  ['primer', DOLCH_PRIMER, 52, 'all', 'yes'],
  ['first', DOLCH_FIRST, 41, 'after', 'when'],
  ['second', DOLCH_SECOND, 46, 'always', 'your'],
  ['third', DOLCH_THIRD, 41, 'about', 'warm'],
];

afterEach(() => document.body.replaceChildren());

describe('Dolch lists', () => {
  it.each(LISTS)('%s has its size and first and last word', (_id, rows, size, first, last) => {
    expect(rows).toHaveLength(size);
    expect(rows[0][0]).toBe(first);
    expect(rows.at(-1)![0]).toBe(last);
  });

  it('has 220 distinct words', () => {
    expect(ALL_SIGHT_WORDS).toHaveLength(220);
    expect(new Set(ALL_SIGHT_WORDS).size).toBe(220);
  });

  it('writes every sentence by the rules', () => {
    for (const [word, sentence] of LISTS.flatMap((l) => l[1])) {
      const spans = sentence.match(/\*[^*]+\*/g) ?? [];
      expect(spans, sentence).toHaveLength(1);
      expect(sentence.split('*'), sentence).toHaveLength(3);
      const marked = (spans[0] ?? '').slice(1, -1);
      const first = sentence.startsWith('*');
      expect(first ? marked.toLowerCase() : marked, sentence).toBe(
        first ? word.toLowerCase() : word,
      );
      const plain = sentence.replaceAll('*', '');
      const count = plain.split(/\s+/).length;
      expect(count, sentence).toBeGreaterThanOrEqual(3);
      expect(count, sentence).toBeLessThanOrEqual(7);
      expect(sentence).toMatch(/[.!?]$/);
      expect(sentence).not.toMatch(/\d/);
    }
  });
});

describe('sightFact', () => {
  it('fills every field', () => {
    const row = DOLCH_SECOND.find((r) => r[0] === 'their')!;
    const fact = sightFact(row);
    expect(fact.id).toBe('their');
    expect(fact.prompt).toBe(SIGHT_PROMPT);
    expect(fact.answer).toBe('their');
    expect(fact.statement).toBe('their — It is their dog.');
    expect(sightLine(row)).toBe('Their. … It is their dog. … Their.');
    expect(fact.spokenPrompt).toBe(sightLine(row));
    expect(fact.spokenStatement).toBe(sightLine(row));
    expect(fact.sight).toEqual({ word: 'their', sentence: 'It is *their* dog.' });
    expect(fact.listen).toBe(true);
  });

  it('respells the words Kokoro says wrong alone, only in the spoken line', () => {
    expect(sightLine(['a', 'I see *a* cat.'])).toBe('Uh. … I see a cat. … Uh.');
    expect(sightLine(['am', 'I *am* happy.'])).toBe('Amm. … I am happy. … Amm.');
    expect(sightLine(['live', 'I *live* in a house.'])).toBe('Liv. … I live in a house. … Liv.');
    expect(sightFact(['use', 'We *use* pencils at school.']).statement).toBe(
      'use — We use pencils at school.',
    );
    const words = new Set(SIGHT_WORD_TOPICS.flatMap((t) => t.facts.map((f) => f.id)));
    for (const word of Object.keys(SPOKEN_ALONE)) expect(words.has(word)).toBe(true);
  });

  it('keeps the word as written', () => {
    expect(sightFact(['I', '*I* like cake.']).id).toBe('I');
    expect(sightFact(["don't", "I *don't* like rain."]).answer).toBe("don't");
  });

  it('makes five valid topics, three of them path topics', () => {
    expect(SIGHT_WORD_TOPICS.map((t) => t.id)).toEqual([
      'sight-words-pre-primer',
      'sight-words-primer',
      'sight-words-first',
      'sight-words-second',
      'sight-words-third',
    ]);
    for (const topic of SIGHT_WORD_TOPICS) {
      expect(getTopic(topic.id)).toBe(topic);
      expect(validateTopic(topic)).toEqual([]);
      expect(topic.subject).toBe('Sight Words');
    }
    expect(SIGHT_WORD_PATH_TOPICS.map((t) => t.id)).toEqual([
      'sight-words-first',
      'sight-words-second',
      'sight-words-third',
    ]);
    expect(TOPICS).toEqual(expect.arrayContaining(SIGHT_WORD_TOPICS));
  });
});

describe('look-alikes', () => {
  it('only name Dolch words, once per group', () => {
    for (const group of LOOK_ALIKES) {
      expect(new Set(group).size).toBe(group.length);
      for (const w of group) expect(ALL_SIGHT_WORDS, w).toContain(w);
    }
  });

  it('scores was and saw as closer than was and together', () => {
    expect(lookScore('was', 'saw')).toBeGreaterThan(lookScore('was', 'together'));
  });

  it('gives a non-Dolch answer no distractors', () => {
    const fact = { ...sightFact(['a', 'I see *a* cat.']), answer: 'zebra' };
    expect(sightDistractors(fact, 3, seededRandom(1))).toEqual([]);
  });

  it('offers four distinct options with the answer, for every fact, over many seeds', () => {
    const total = runs(20, 3);
    for (const topic of SIGHT_WORD_TOPICS) {
      for (const fact of topic.facts) {
        for (let seed = 0; seed < total; seed++) {
          const wrong = sightDistractors(fact, 3, seededRandom(seed));
          expect(wrong, fact.id).toHaveLength(3);
          expect(wrong, fact.id).not.toContain(fact.answer);
          const options = answerOptions(topic, fact, 4, seededRandom(seed));
          expect(new Set(options).size, fact.id).toBe(4);
          expect(options, fact.id).toContain(fact.answer);
        }
      }
    }
  }, 60_000);

  it('always offers saw for was, and look-alikes for their', () => {
    const was = getTopic('sight-words-primer')!.facts.find((f) => f.id === 'was')!;
    const their = getTopic('sight-words-second')!.facts.find((f) => f.id === 'their')!;
    const mates = ['there', 'three', 'the', 'they', 'then', 'them', 'this', 'these', 'those'];
    for (let seed = 0; seed < runs(50, 10); seed++) {
      expect(sightDistractors(was, 3, seededRandom(seed))).toContain('saw');
      const wrong = sightDistractors(their, 3, seededRandom(seed));
      expect(wrong.filter((w) => mates.includes(w)).length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('the miss card', () => {
  it('shows the word as written and the sentence with the word marked', () => {
    const fact = sightFact(['I', '*I* like cake.']);
    const { element } = createSightCardElement(fact.sight!);
    expect(element.classList.contains('is-sight')).toBe(true);
    expect(element.querySelector('.sg-wc-word')?.textContent).toBe('I');
    expect(element.querySelector('.sg-wc-mark')?.textContent).toBe('I');
    expect(element.querySelector('.sg-wc-example')?.textContent).toBe('“I like cake.”');
  });

  it('is what createWordCard returns for a sight fact, silent and at once', () => {
    const picture = createWordCard(sightFact(DOLCH_SECOND.find((r) => r[0] === 'their')!))!;
    expect(picture.card.element.querySelector('.sg-wc-word')?.textContent).toBe('their');
    let done = 0;
    picture.start(() => done++);
    expect(done).toBe(1);
  });
});

describe('hear-again button', () => {
  const button = () => document.querySelector<HTMLButtonElement>('.sg-listen');
  const fact = sightFact(DOLCH_SECOND.find((r) => r[0] === 'their')!);
  const plainFact = { id: 'x', prompt: 'x', answer: 'x', statement: 'x' };

  it('shows for a listen fact and hides for another', () => {
    showListenButton(fact);
    expect(button()?.classList.contains('is-shown')).toBe(true);
    expect(button()?.getAttribute('aria-label')).toBe('Hear the word again');
    showListenButton(plainFact);
    expect(button()?.classList.contains('is-shown')).toBe(false);
  });

  it('is shown by showFactMap for a question, hidden on a miss and by hideFactMap', () => {
    showFactMap(fact);
    expect(button()?.classList.contains('is-shown')).toBe(true);
    showFactMap(fact, {});
    expect(button()?.classList.contains('is-shown')).toBe(false);
    showFactMap(fact);
    hideFactMap();
    expect(button()?.classList.contains('is-shown')).toBe(false);
    hideListenButton();
  });

  it('stays hidden in a game with its own hear button', () => {
    showListenButton(fact);
    useOwnHearButton();
    expect(button()?.classList.contains('is-shown')).toBe(false);
    showFactMap(fact);
    expect(button()?.classList.contains('is-shown')).toBe(false);
    hideFactMap();
    useOwnHearButton(false);
    showListenButton(fact);
    expect(button()?.classList.contains('is-shown')).toBe(true);
    hideListenButton();
  });

  it('recreates the button after the page was cleared', () => {
    showListenButton(fact);
    document.body.replaceChildren();
    showListenButton(fact);
    expect(button()?.classList.contains('is-shown')).toBe(true);
  });

  it('keeps its taps from reaching the page', () => {
    showListenButton(fact);
    let reached = 0;
    document.body.addEventListener('pointerdown', () => reached++);
    document.body.addEventListener('pointerup', () => reached++);
    document.body.addEventListener('click', () => reached++);
    for (const type of ['pointerdown', 'pointerup', 'click']) {
      button()!.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
    }
    expect(reached).toBe(0);
  });
});
