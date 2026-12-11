import { chooseRoundFacts, KICKS_PER_ROUND } from './round';
import { answerOptions, getTopic, TOPICS, type Fact, type Topic } from './topics';
import type { PlayerProgress } from './progress';
import { shuffle, type Random } from './random';

/** A mix choice id is `mix:` and its topic ids, comma separated, in TOPICS order. */
export const MIX_PREFIX = 'mix:';
/** Fewest topics in a mix. */
export const MIX_MIN = 2;
/** Names shown on the home card subtitle before `+ K more`. */
export const MIX_NAMES_SHOWN = 4;

/** Canonical id: unknown ids dropped, duplicates dropped, sorted into TOPICS order. Throws when fewer than MIX_MIN remain. */
export function mixId(topicIds: readonly string[]): string {
  const wanted = new Set(topicIds);
  const ids = TOPICS.filter((t) => wanted.has(t.id)).map((t) => t.id);
  if (ids.length < MIX_MIN) throw new Error(`A mix needs ${MIX_MIN} topics or more`);
  return MIX_PREFIX + ids.join(',');
}

/** The topics of a mix id, in TOPICS order; undefined unless it starts with MIX_PREFIX, every part is a known topic, there are no duplicates and there are ≥ MIX_MIN. Accepts a non-canonical order. */
export function parseMix(id: string | null | undefined): Topic[] | undefined {
  if (!id || !id.startsWith(MIX_PREFIX)) return undefined;
  const parts = id.slice(MIX_PREFIX.length).split(',');
  if (parts.length < MIX_MIN || new Set(parts).size !== parts.length) return undefined;
  if (!parts.every((p) => getTopic(p))) return undefined;
  return TOPICS.filter((t) => parts.includes(t.id));
}

export const isMixId = (id: string | null | undefined): boolean => parseMix(id) !== undefined;

/** 'Mix of 3 topics' */
export function mixTitle(topics: readonly Topic[]): string {
  return `Mix of ${topics.length} topics`;
}

/** '7 times table, 8 times table, State capitals'; more than MIX_NAMES_SHOWN: the first 4 then ' + 3 more'. */
export function mixNames(topics: readonly Topic[]): string {
  const names = topics.slice(0, MIX_NAMES_SHOWN).map((t) => t.title);
  const more = topics.length - MIX_NAMES_SHOWN;
  return names.join(', ') + (more > 0 ? ` + ${more} more` : '');
}

/** The real topic a fact of this mix belongs to: the first topic in `topics` whose facts include the object. Throws if none. */
export function mixTopicOfFact(topics: readonly Topic[], fact: Fact): Topic {
  const topic = topics.find((t) => t.facts.includes(fact));
  if (!topic) throw new Error(`Fact ${fact.id} is in none of the mix topics`);
  return topic;
}

const cache = new Map<string, Topic>();

/**
 * The synthetic topic for a mix: id = mixId, title = mixTitle, subject 'Mix', description = mixNames,
 * facts = every fact of every topic in order, distractors from the fact's own topic.
 */
export function mixTopic(topics: readonly Topic[]): Topic {
  const id = mixId(topics.map((t) => t.id));
  const cached = cache.get(id);
  if (cached) return cached;
  const real = parseMix(id) as Topic[];
  const topic: Topic = {
    id,
    title: mixTitle(real),
    subject: 'Mix',
    description: mixNames(real),
    facts: real.flatMap((t) => t.facts),
    distractors: (fact, count, random) =>
      answerOptions(mixTopicOfFact(real, fact), fact, count + 1, random).filter(
        (a) => a !== fact.answer,
      ),
  };
  cache.set(id, topic);
  return topic;
}

/** How many facts each topic gives to a round of `count` (same order as `topics`). */
export function mixShares(
  topicCount: number,
  count: number,
  random: Random = Math.random,
): number[] {
  const order = shuffle(
    Array.from({ length: topicCount }, (_, i) => i),
    random,
  );
  const base = topicCount <= count ? Math.floor(count / topicCount) : 0;
  const extras = topicCount <= count ? count % topicCount : count;
  const shares = new Array<number>(topicCount).fill(base);
  for (const i of order.slice(0, extras)) shares[i] += 1;
  return shares;
}

/** A round: `chooseRoundFacts` per topic, concatenated, then shuffled. Topics with share 0 are skipped. */
export function chooseMixFacts(
  topics: readonly Topic[],
  progress: PlayerProgress,
  count: number = KICKS_PER_ROUND,
  random: Random = Math.random,
  now: number = Date.now(),
): Fact[] {
  const shares = mixShares(topics.length, count, random);
  const facts = topics.flatMap((topic, i) =>
    shares[i] > 0
      ? chooseRoundFacts(topic.facts, progress.facts[topic.id], shares[i], random, now)
      : [],
  );
  return shuffle(facts, random);
}
