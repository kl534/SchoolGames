import { describe, expect, it } from 'vitest';
import {
  chooseMixFacts,
  isMixId,
  mixId,
  mixNames,
  mixShares,
  mixTitle,
  mixTopic,
  mixTopicOfFact,
  parseMix,
} from '../src/shared/mix';
import { emptyProgress } from '../src/shared/progress';
import { seededRandom } from '../src/shared/random';
import { answerOptions, getTopic, TOPICS, type Topic } from '../src/shared/topics';
import { runs } from './helpers/full';

const topic = (id: string): Topic => getTopic(id)!;
const six = ['times-3', 'times-4', 'times-7', 'times-8', 'state-capitals', 'addition-1-10'];

describe('mixId', () => {
  it('sorts into TOPICS order, drops duplicates and unknown ids', () => {
    const ordered = mixId(['state-capitals', 'times-7', 'times-7', 'nope']);
    expect(ordered).toBe('mix:times-7,state-capitals');
    expect(mixId(['times-7', 'state-capitals'])).toBe(ordered);
  });

  it('throws for fewer than 2', () => {
    expect(() => mixId(['times-7'])).toThrow();
    expect(() => mixId(['times-7', 'times-7', 'nope'])).toThrow();
  });
});

describe('parseMix', () => {
  it('round-trips mixId and accepts reversed order', () => {
    const id = mixId(['times-7', 'state-capitals']);
    expect(parseMix(id)?.map((t) => t.id)).toEqual(['times-7', 'state-capitals']);
    expect(parseMix('mix:state-capitals,times-7')?.map((t) => t.id)).toEqual([
      'times-7',
      'state-capitals',
    ]);
    expect(isMixId(id)).toBe(true);
  });

  it('rejects anything else', () => {
    for (const bad of [
      null,
      undefined,
      '',
      'times-7',
      'mix:',
      'mix:times-7',
      'mix:times-7,times-7',
      'mix:times-7,nope',
      'my-level',
    ]) {
      expect(parseMix(bad)).toBeUndefined();
      expect(isMixId(bad)).toBe(false);
    }
  });
});

describe('mixTitle and mixNames', () => {
  it('names two, four and six topics', () => {
    const topics = parseMix(mixId(six))!;
    expect(mixTitle(topics.slice(0, 2))).toBe('Mix of 2 topics');
    expect(mixNames(topics.slice(0, 2))).toBe('Addition 1–10, 3 times table');
    expect(mixNames(topics.slice(0, 4))).toBe(
      topics
        .slice(0, 4)
        .map((t) => t.title)
        .join(', '),
    );
    expect(mixTitle(topics)).toBe('Mix of 6 topics');
    expect(mixNames(topics)).toMatch(/, [^,]+ \+ 2 more$/);
    expect(mixNames(topics).split(', ')).toHaveLength(4);
  });
});

describe('mixTopic', () => {
  const topics = [topic('times-7'), topic('state-capitals')];

  it('is the same object on repeat calls, with the real facts', () => {
    const mix = mixTopic(topics);
    expect(mixTopic([...topics].reverse())).toBe(mix);
    expect(mix.id).toBe('mix:times-7,state-capitals');
    expect(mix.title).toBe('Mix of 2 topics');
    expect(mix.subject).toBe('Mix');
    expect(mix.description).toBe(mixNames(topics));
    expect(mix.facts).toEqual([...topics[0].facts, ...topics[1].facts]);
    mix.facts.forEach((f, i) => {
      expect(f).toBe([...topics[0].facts, ...topics[1].facts][i]);
    });
  });

  it("gives four distinct options from the fact's own topic", () => {
    const mix = mixTopic(topics);
    for (let seed = 1; seed <= runs(20, 4); seed++) {
      const random = seededRandom(seed);
      for (const fact of mix.facts) {
        const own = mixTopicOfFact(topics, fact);
        const options = answerOptions(mix, fact, 4, random);
        expect(new Set(options).size).toBe(4);
        expect(options).toContain(fact.answer);
        // Times answers are numbers, capital answers and trap cities never are.
        for (const o of options) {
          expect(Number.isNaN(Number(o))).toBe(own.id !== 'times-7');
        }
      }
    }
  });

  it('mixTopicOfFact throws for a fact outside the mix', () => {
    expect(() => mixTopicOfFact(topics, topic('times-3').facts[0])).toThrow();
  });
});

describe('mixShares', () => {
  it('sums to the count and stays level', () => {
    const random = seededRandom(7);
    for (let i = 0; i < runs(2000, 300); i++) {
      const n = 1 + Math.floor(random() * 30);
      const c = 1 + Math.floor(random() * 20);
      const shares = mixShares(n, c, random);
      expect(shares).toHaveLength(n);
      expect(shares.reduce((a, b) => a + b, 0)).toBe(c);
      expect(Math.min(...shares)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...shares) - Math.min(...shares)).toBeLessThanOrEqual(1);
      if (n > c) expect(shares.filter((s) => s === 1)).toHaveLength(c);
    }
  });
});

describe('chooseMixFacts', () => {
  it('gives a full round with an even share per topic', () => {
    const topics = parseMix(mixId(six.slice(0, 3)))!;
    for (let seed = 1; seed <= runs(200, 30); seed++) {
      const random = seededRandom(seed);
      const count = 1 + Math.floor(random() * 12);
      const facts = chooseMixFacts(topics, emptyProgress(), count, random, 0);
      expect(facts).toHaveLength(count);
      const per = topics.map((t) => facts.filter((f) => t.facts.includes(f)).length);
      expect(per.reduce((a, b) => a + b, 0)).toBe(count);
      expect(Math.max(...per) - Math.min(...per)).toBeLessThanOrEqual(1);
    }
  });

  it('with more topics than facts picks that many topics', () => {
    const topics = parseMix(mixId(six))!;
    const facts = chooseMixFacts(topics, emptyProgress(), 4, seededRandom(3), 0);
    const per = topics.map((t) => facts.filter((f) => t.facts.includes(f)).length);
    expect(per.filter((n) => n === 1)).toHaveLength(4);
  });
});

describe('fact identity', () => {
  it('no Fact object is in two topics', () => {
    const owner = new Map<object, string>();
    const shared: string[] = [];
    for (const t of TOPICS) {
      for (const f of t.facts) {
        const prev = owner.get(f);
        if (prev) shared.push(`${prev} / ${t.id}: ${f.id}`);
        owner.set(f, t.id);
      }
    }
    expect(shared).toEqual([]);
  });
});
