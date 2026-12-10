import { describe, expect, it } from 'vitest';
import { SPOT_XY } from '../src/shared/plays/geometry';
import { seededRandom } from '../src/shared/random';
import { answerOptions, validateTopic, type Fielder } from '../src/shared/topics';
import { SPORTS_TOPICS } from '../src/shared/topics/sports';
import { runs } from './helpers/full';

const IDS = [
  'baseball-positions',
  'baseball-rules',
  'baseball-defense',
  'baseball-baserunning',
  'baseball-hitting',
];
const FIELDERS: Fielder[] = ['P', 'C', '1B', '2B', 'SS', '3B', 'LF', 'CF', 'RF'];

describe('the baseball topics', () => {
  it('are five valid topics under Sports, with 18 to 24 facts each', () => {
    expect(SPORTS_TOPICS.map((t) => t.id)).toEqual(IDS);
    for (const topic of SPORTS_TOPICS) {
      expect(validateTopic(topic)).toEqual([]);
      expect(topic.subject).toBe('Sports');
      expect(topic.facts.length).toBeGreaterThanOrEqual(18);
      expect(topic.facts.length).toBeLessThanOrEqual(24);
    }
  });

  it('write every fact for speech and for the screen', () => {
    for (const topic of SPORTS_TOPICS) {
      for (const fact of topic.facts) {
        const where = `${topic.id}/${fact.id}`;
        const play = fact.play!;
        expect(play, where).toBeDefined();
        expect(fact.prompt.length, `${where} prompt`).toBeLessThanOrEqual(24);
        expect(fact.answer.length, `${where} answer`).toBeLessThanOrEqual(20);
        expect(fact.statement.length, `${where} say`).toBeLessThanOrEqual(80);
        expect(fact.spokenPrompt).toBe(play.question);
        expect(fact.spokenStatement).toBe(`${fact.statement} ${play.why}`);
        for (const text of [play.question, fact.statement, play.why]) {
          expect(text, where).not.toMatch(/1st|2nd|3rd/);
        }
      }
    }
  });

  it('give the answer and three distinct hand-written wrong answers', () => {
    for (const topic of SPORTS_TOPICS) {
      for (const fact of topic.facts) {
        const wrong = topic.distractors!(fact, 3, seededRandom(1));
        expect(new Set(wrong).size, fact.id).toBe(3);
        expect(wrong, fact.id).not.toContain(fact.answer);
        for (const text of wrong) expect(text.length, `${fact.id} ${text}`).toBeLessThanOrEqual(20);
      }
    }
  });

  it('offer the answer plus exactly the three wrong ones, for any seed', () => {
    for (const topic of SPORTS_TOPICS) {
      for (const fact of topic.facts) {
        const expected = [fact.answer, ...topic.distractors!(fact, 3, seededRandom(0))].sort();
        for (let seed = 1; seed <= runs(200, 20); seed++) {
          const options = answerOptions(topic, fact, 4, seededRandom(seed));
          expect([...options].sort(), fact.id).toEqual(expected);
        }
      }
    }
  });

  it('only use spots that have a position, and fielders that are fielders', () => {
    for (const topic of SPORTS_TOPICS) {
      for (const fact of topic.facts) {
        const d = fact.play!.diagram;
        if (!d) continue;
        const spots = [
          ...(d.runners ?? []),
          ...(d.hit ? [d.hit.to] : []),
          ...(d.show?.throws ?? []).flat(),
          ...(d.show?.moves ?? []).map(([, spot]) => spot),
          ...(d.show?.runs ?? []).flat(),
          ...(d.show?.marks ?? []),
        ];
        for (const spot of spots) expect(spot in SPOT_XY, `${fact.id} ${spot}`).toBe(true);
        for (const [fielder] of d.show?.moves ?? []) expect(FIELDERS).toContain(fielder);
        for (const fielder of d.lit ?? []) expect(FIELDERS).toContain(fielder);
      }
    }
  });
});
