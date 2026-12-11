import {
  PATHS,
  getPath,
  levelLabel,
  levelsOpen,
  pathForLevelTopic,
  pathOfTopic,
  type LevelPath,
  type PathId,
} from '../shared/levels';
import { isMixId, mixNames, mixTitle, parseMix } from '../shared/mix';
import { TOPICS, getTopic, groupBySubject, type Fact, type Topic } from '../shared/topics';
import {
  STEP_NAMES,
  countSteps,
  learnStep,
  reviewAt,
  reviewDue,
  type LearnStep,
  type PlayerProgress,
  type StepCounts,
} from '../shared/progress';
import { LEVEL_COUNT, levelOf } from '../shared/typing/course';
import { TOTAL_LEARNABLE, TYPING_LEVEL_ID, emptyTyping } from '../shared/typing/progress';
import { practiceCount, typingSteps } from '../shared/typing/report';

/** How many choice ids `progress.recent` keeps; `recent[0]` is the current one. */
export const RECENT_MAX = 4;

/** Hero card colours on the picker: gradient start and border. */
export const PATH_COLORS: Record<PathId, { from: string; edge: string }> = {
  math: { from: '#1e3a8a', edge: '#3b82f6' },
  'social-studies': { from: '#7c2d12', edge: '#f97316' },
  vocabulary: { from: '#4c1d95', edge: '#a855f7' },
};

export const PATH_EMOJI: Record<PathId, string> = {
  math: '🔢',
  'social-studies': '🌎',
  vocabulary: '📖',
};

/** The Typing card on the picker: not a `LevelPath` (it has no facts), so it has its own look. */
export const TYPING_CARD = { emoji: '⌨️', from: '#064e3b', edge: '#10b981' };

/** Topics matching a pattern become number tiles; `n` is the first capture group. */
const TILE_PATTERNS: { pattern: RegExp; label: string }[] = [
  { pattern: /^times-(\d+)$/, label: 'Times tables' },
  { pattern: /^divide-by-(\d+)$/, label: 'Divide by' },
];

/** True for a path's level topic id, the Typing path's id, a topic id in TOPICS or a valid mix id. */
export function isChoice(id: string | null | undefined): id is string {
  return (
    Boolean(id) &&
    (id === TYPING_LEVEL_ID ||
      pathForLevelTopic(id) !== undefined ||
      getTopic(id) !== undefined ||
      isMixId(id))
  );
}

/** The first valid id in `recent`; else the path saved in the old `homePath`; else 'my-level'. */
export function currentChoice(progress: PlayerProgress): string {
  const recent = (progress.recent ?? []).find(isChoice);
  if (recent) return recent;
  return (getPath(progress.homePath) ?? PATHS[0]).levelTopicId;
}

/**
 * Moves `id` to the front of `progress.recent` (no duplicates, at most RECENT_MAX, invalid ids
 * dropped). If `recent` has no valid id yet, it is first seeded with `currentChoice(progress)`, so
 * the choice the player was on (e.g. the default My Level · Math) stays in the list.
 * For a path id also sets `progress.homePath = path.id` (the Typing choice leaves `homePath` as it
 * is: it is not a `LevelPath`). Throws on a non-choice id.
 */
export function rememberChoice(progress: PlayerProgress, id: string): void {
  if (!isChoice(id)) throw new Error(`Not a choice: ${id}`);
  const seeded = (progress.recent ?? []).some(isChoice)
    ? (progress.recent ?? [])
    : [currentChoice(progress)];
  const rest = seeded.filter((r) => r !== id && isChoice(r));
  progress.recent = [id, ...rest].slice(0, RECENT_MAX);
  const path = pathForLevelTopic(id);
  if (path) progress.homePath = path.id;
}

/**
 * The path to offer "Back to My Level" for: undefined when `choiceId` is a path itself;
 * for a topic, `pathOfTopic(choiceId) ?? getPath(progress.homePath) ?? PATHS[0]`.
 */
export function levelPathFor(progress: PlayerProgress, choiceId: string): LevelPath | undefined {
  if (pathForLevelTopic(choiceId) || choiceId === TYPING_LEVEL_ID) return undefined;
  if (isMixId(choiceId)) return getPath(progress.homePath) ?? PATHS[0];
  return pathOfTopic(choiceId) ?? getPath(progress.homePath) ?? PATHS[0];
}

export interface ChoiceInfo {
  id: string;
  kind: 'path' | 'topic' | 'typing' | 'mix';
  /** 'My Level · Math', 'My Level · Typing', or the topic title ('7 times table'). */
  title: string;
  /** Short name for chips: the path title ('Math') or the topic title. */
  short: string;
  /** Path: levelLabel(levelsOpen(progress, path), path). Topic: topic.description. */
  subtitle: string;
  /** Learned or Solid facts: `steps[3] + steps[4]`. */
  mastered: number;
  /** Facts per step: [new, started, almost, learned, solid]. */
  steps: StepCounts;
  /** Learned facts whose review time has come. */
  due: number;
  total: number;
}

function topicSteps(progress: PlayerProgress, topic: Topic): StepCounts {
  return countSteps(
    progress,
    topic.id,
    topic.facts.map((f) => f.id),
  );
}

function topicDue(progress: PlayerProgress, topic: Topic, now: number): number {
  const stats = progress.facts[topic.id] ?? {};
  return topic.facts.filter((f) => reviewDue(stats[f.id], now)).length;
}

/** Facts per step, summed over `topics`. */
function topicsSteps(progress: PlayerProgress, topics: readonly Topic[]): StepCounts {
  return topics.reduce<StepCounts>(
    (sum, t) => {
      const counts = topicSteps(progress, t);
      return sum.map((n, i) => n + counts[i]) as StepCounts;
    },
    [0, 0, 0, 0, 0],
  );
}

/** Learned facts due for review, summed over `topics`. */
function topicsDue(progress: PlayerProgress, topics: readonly Topic[], now: number): number {
  return topics.reduce((sum, t) => sum + topicDue(progress, t, now), 0);
}

/**
 * '12 / 40 learned · 7 solid · 5 almost · 8 started'. "Learned" counts Learned and Solid facts
 * together, "solid" is the Solid ones among them; the other parts only when above 0.
 */
export function masteryText(steps: StepCounts, total: number): string {
  const parts = [`${steps[3] + steps[4]} / ${total} learned`];
  if (steps[4] > 0) parts.push(`${steps[4]} solid`);
  if (steps[2] > 0) parts.push(`${steps[2]} almost`);
  if (steps[1] > 0) parts.push(`${steps[1]} started`);
  return parts.join(' · ');
}

/** '7 times table, 3 of 10 learned, 2 solid, 2 almost, 3 started' (zero parts left out, as above). */
export function masteryLabel(title: string, steps: StepCounts, total: number): string {
  const parts = [title, `${steps[3] + steps[4]} of ${total} learned`];
  if (steps[4] > 0) parts.push(`${steps[4]} solid`);
  if (steps[2] > 0) parts.push(`${steps[2]} almost`);
  if (steps[1] > 0) parts.push(`${steps[1]} started`);
  return parts.join(', ');
}

/** '🕒 9:40 pm', or '🕒 tomorrow 1:15 am' when `at` is on a later local day than now. */
export function readyLabel(at: number, now: number): string {
  const date = new Date(at);
  const time = date
    .toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    .toLowerCase();
  const later = date.toDateString() !== new Date(now).toDateString();
  return `🕒 ${later ? 'tomorrow ' : ''}${time}`;
}

export function pathChoiceInfo(
  progress: PlayerProgress,
  path: LevelPath,
  now: number = Date.now(),
): ChoiceInfo {
  const steps = topicsSteps(progress, path.topics);
  return {
    id: path.levelTopicId,
    kind: 'path',
    title: `My Level · ${path.title}`,
    short: path.title,
    subtitle: levelLabel(levelsOpen(progress, path), path),
    mastered: steps[3] + steps[4],
    steps,
    due: topicsDue(progress, path.topics, now),
    total: path.topics.reduce((sum, t) => sum + t.facts.length, 0),
  };
}

/**
 * The Typing path: 'Level 7 of 40: r u', and a bar of what is learned over every key skill and
 * speed level (see `typingSteps`); `due` counts the passed keys that need practice.
 */
export function typingChoiceInfo(progress: PlayerProgress): ChoiceInfo {
  const tp = progress.typing ?? emptyTyping();
  const steps = typingSteps(tp);
  const open = Math.min(Math.max(tp.open, 1), LEVEL_COUNT);
  return {
    id: TYPING_LEVEL_ID,
    kind: 'typing',
    title: 'My Level · Typing',
    short: 'Typing',
    subtitle: `Level ${open} of ${LEVEL_COUNT}: ${levelOf(open).title}`,
    mastered: steps[3],
    steps,
    due: practiceCount(tp),
    total: TOTAL_LEARNABLE,
  };
}

export function choiceInfo(
  progress: PlayerProgress,
  id: string,
  now: number = Date.now(),
): ChoiceInfo {
  if (id === TYPING_LEVEL_ID) return typingChoiceInfo(progress);
  const path = pathForLevelTopic(id);
  if (path) return pathChoiceInfo(progress, path, now);
  const mix = parseMix(id);
  if (mix) {
    const steps = topicsSteps(progress, mix);
    return {
      id,
      kind: 'mix',
      title: mixTitle(mix),
      short: mixTitle(mix),
      subtitle: mixNames(mix),
      mastered: steps[3] + steps[4],
      steps,
      due: topicsDue(progress, mix, now),
      total: mix.reduce((sum, t) => sum + t.facts.length, 0),
    };
  }
  const topic = getTopic(id);
  if (!topic) throw new Error(`Not a choice: ${id}`);
  const steps = topicSteps(progress, topic);
  return {
    id,
    kind: 'topic',
    title: topic.title,
    short: topic.title,
    subtitle: topic.description,
    mastered: steps[3] + steps[4],
    steps,
    due: topicDue(progress, topic, now),
    total: topic.facts.length,
  };
}

export interface TileGroup {
  /** 'Times tables' or 'Divide by'. */
  label: string;
  /** In number order 1..10; `n` is the tile's text. */
  tiles: { n: number; topic: Topic }[];
}
export interface PickerSection {
  subject: string;
  /** 'addition', 'social-studies': lowercase kebab of the subject, used as the element id `pick-<anchor>`. */
  anchor: string;
  tiles?: TileGroup;
  /** Every other topic of the subject, in TOPICS order. */
  rows: Topic[];
}

/** groupBySubject(topics), with topics matching TILE_PATTERNS pulled into `tiles`. */
export function pickerSections(topics: Topic[] = TOPICS): PickerSection[] {
  return groupBySubject(topics).map(({ subject, topics: list }) => {
    const section: PickerSection = {
      subject,
      anchor: subject
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, ''),
      rows: [],
    };
    for (const topic of list) {
      const hit = TILE_PATTERNS.map((t) => ({ t, m: t.pattern.exec(topic.id) })).find((x) => x.m);
      if (!hit?.m || (section.tiles && section.tiles.label !== hit.t.label)) {
        section.rows.push(topic);
        continue;
      }
      section.tiles ??= { label: hit.t.label, tiles: [] };
      section.tiles.tiles.push({ n: Number(hit.m[1]), topic });
    }
    section.tiles?.tiles.sort((a, b) => a.n - b.n);
    return section;
  });
}

export interface FactListItem {
  fact: Fact;
  step: LearnStep;
  /** When a Learned fact's next review counts (`reviewAt`); null for any other step. */
  reviewAt: number | null;
  /** A Learned fact whose review time has come. */
  due: boolean;
}
export interface FactListSection {
  heading: string;
  /** Set for a topic's step groups. */
  step?: LearnStep;
  items: FactListItem[];
}

/** The order a topic's step groups are listed in. */
const STEP_ORDER: LearnStep[] = [4, 3, 2, 1, 0];

/**
 * The fact list page's sections for a choice. A topic: its facts grouped by step (Solid, Learned, Almost,
 * Started, New; empty groups left out). A path: its open levels newest first, each fact under the
 * earliest level that has it.
 */
export function factListSections(
  progress: PlayerProgress,
  choiceId: string,
  now: number,
): FactListSection[] {
  // The Typing path has no facts to list.
  if (choiceId === TYPING_LEVEL_ID) return [];
  const item = (fact: Fact, topicId: string): FactListItem => {
    const stat = progress.facts[topicId]?.[fact.id];
    return {
      fact,
      step: learnStep(stat),
      reviewAt: reviewAt(stat),
      due: reviewDue(stat, now),
    };
  };
  const path = pathForLevelTopic(choiceId);
  if (path) {
    const seen = new Set<Fact>();
    const sections: FactListSection[] = [];
    path.levels.slice(0, levelsOpen(progress, path)).forEach((level, i) => {
      const items: FactListItem[] = [];
      for (const { topic, fact } of level.facts) {
        if (seen.has(fact)) continue;
        seen.add(fact);
        items.push(item(fact, topic.id));
      }
      if (items.length > 0) sections.push({ heading: levelLabel(i + 1, path), items });
    });
    return sections.reverse();
  }
  const mix = parseMix(choiceId);
  if (mix) {
    return mix.map((topic) => {
      const items = topic.facts.map((fact) => item(fact, topic.id));
      return {
        heading: topic.title,
        items: STEP_ORDER.flatMap((step) => items.filter((i) => i.step === step)),
      };
    });
  }
  const topic = getTopic(choiceId);
  if (!topic) throw new Error(`Not a choice: ${choiceId}`);
  const all = topic.facts.map((fact) => item(fact, topic.id));
  return STEP_ORDER.map((step) => ({
    heading: STEP_NAMES[step],
    step,
    items: all.filter((i) => i.step === step),
  })).filter((section) => section.items.length > 0);
}

/** The topic ids of the current choice when it is a mix, else none. */
export function mixTicks(progress: PlayerProgress): string[] {
  return (parseMix(currentChoice(progress)) ?? []).map((t) => t.id);
}
