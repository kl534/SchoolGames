/**
 * Dev-only lab for the word card (not part of the build). Query:
 * `word=<head word>` (default happy), `kind=synonym|antonym`, `answers=row|grid`, `green=0..3`,
 * `view=all&grade=<id>` shows every card of a grade in a scrolling grid at `fit(380, 380)`.
 * Sight words: `sight=<word>` shows that word's miss card over four answers from
 * `sightDistractors` (the bar says `SIGHT_PROMPT`); `view=sight&list=pre-primer|primer|first|second|third`
 * shows every sight card of a list in the grid.
 */
import { seededRandom } from '../random';
import { createTapMarks } from '../tapmarks';
import { antonymFact, synonymFact, vocabDistractors, VOCAB_GRADES } from '../topics/vocabulary';
import type { Fact } from '../topics';
import { SIGHT_WORD_TOPICS, sightDistractors } from '../topics/sight-words';
import { createSightCardElement, createWordCardElement } from './card';

const params = new URLSearchParams(location.search);
const kind = params.get('kind') === 'antonym' ? 'antonym' : 'synonym';

function factOf(word: string, which: string, gradeId?: string): Fact | undefined {
  for (const grade of VOCAB_GRADES) {
    if (gradeId && grade.id !== gradeId) continue;
    const row = grade.rows.find((r) => r[0] === word);
    if (!row) continue;
    const meaning = grade.meanings[word];
    return which === 'antonym' ? antonymFact(row, meaning) : synonymFact(row, meaning);
  }
  return undefined;
}

const sightWord = params.get('sight');
const sightFactOf = (word: string): Fact | undefined =>
  SIGHT_WORD_TOPICS.flatMap((t) => t.facts).find((f) => f.id === word);

if (params.get('view') === 'sight') {
  document.body.classList.add('all');
  const id = `sight-words-${params.get('list') ?? 'pre-primer'}`;
  const topic = SIGHT_WORD_TOPICS.find((t) => t.id === id) ?? SIGHT_WORD_TOPICS[0];
  const grid = document.getElementById('grid')!;
  for (const fact of topic.facts) {
    const { element, fit } = createSightCardElement(fact.sight!);
    grid.appendChild(element);
    fit(380, 380);
  }
} else if (params.get('view') === 'all') {
  document.body.classList.add('all');
  const grade = VOCAB_GRADES.find((g) => g.id === (params.get('grade') ?? '2')) ?? VOCAB_GRADES[0];
  const grid = document.getElementById('grid')!;
  for (const row of grade.rows) {
    const fact = factOf(row[0], kind, grade.id) ?? factOf(row[0], 'synonym', grade.id);
    if (!fact?.meaning) continue;
    const { element, fit } = createWordCardElement(fact.meaning, fact.answer);
    grid.appendChild(element);
    fit(380, 380);
  }
} else {
  const sightFact = sightWord ? sightFactOf(sightWord) : undefined;
  const fact =
    sightFact ?? factOf(params.get('word') ?? 'happy', kind) ?? factOf('happy', 'synonym')!;
  const green = Math.min(Math.max(Number(params.get('green') ?? 2) || 0, 0), 3);
  const bar = document.getElementById('bar')!;
  bar.textContent = fact.prompt;
  const answers = document.getElementById('answers')!;
  if (params.get('answers') === 'grid') answers.classList.add('grid');
  const wrong = sightFact
    ? sightDistractors(fact, 3, seededRandom(7))
    : vocabDistractors(fact, 3, seededRandom(7));
  const texts = [...wrong];
  texts.splice(green, 0, fact.answer);
  const buttons = texts.map((text) => {
    const button = document.createElement('button');
    button.textContent = text;
    answers.appendChild(button);
    return button;
  });
  const marks = createTapMarks();
  const card = sightFact
    ? createSightCardElement(sightFact.sight!)
    : createWordCardElement(fact.meaning!, fact.answer);
  marks.show(buttons, green, [bar], undefined, card);
  const tick = () => {
    marks.update();
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
