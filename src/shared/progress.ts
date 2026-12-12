import { deviceStore, readJson, writeJson, type KeyValueStore } from './storage';
import { normalizeTyping, type TypingProgress } from './typing/progress';

export interface Player {
  id: string;
  name: string;
  avatar: string;
  /** True when the player belongs to the signed-in sync account. */
  account?: true;
}

export interface FactStat {
  correct: number;
  wrong: number;
  /** Correct answers in a row; reset by a wrong answer. */
  streak: number;
  /** Timestamp (ms) of the last answer. */
  lastSeen: number;
  /**
   * Right answers in a row, at any speed, capped at `LEARN_STREAK`; reset by a wrong answer.
   * Missing in progress saved before it existed.
   */
  learnStreak?: number;
  /**
   * Timestamp (ms) of the answer that made the fact Learned, or of its last counted review;
   * deleted by a wrong answer.
   */
  learnedAt?: number;
  /** Reviews counted since the fact was Learned, 0 to `SOLID_REVIEWS`; reset by a wrong answer. */
  reviews?: number;
}

export interface PlayerProgress {
  /** topicId -> factId -> stats */
  facts: Record<string, Record<string, FactStat>>;
  /** topicId -> gameId -> best stars (0-3) */
  best: Record<string, Record<string, number>>;
  /** topicId -> gameId -> high score, for games that score in points instead of stars. */
  highScores: Record<string, Record<string, number>>;
  /**
   * topicId -> gameId -> ladder rung; unlike `best` it can go down. Rungs kept for every topic
   * alike are under `ANY_TOPIC` (see `recordGameLadder`).
   */
  ladders?: Record<string, Record<string, number>>;
  /** How many My Level levels the player has opened; it never goes down. */
  levelsOpen?: number;
  /** Which `LEVELS` layout `levelsOpen` counts in; see `migrateMissingNumberLevels`. */
  levelsVersion?: number;
  /** Open-level count of every path except math (math uses `levelsOpen`), by path id. */
  pathLevelsOpen?: Record<string, number>;
  /** Which `SOCIAL_STUDIES_LEVELS` order `pathLevelsOpen['social-studies']` counts in; see `migrateSocialStudiesOrder`. */
  socialLevelsVersion?: number;
  /** Which `VOCAB_LAYOUTS` layout `pathLevelsOpen.vocabulary` counts in; see `migrateVocabularySets`. Missing means 1. */
  vocabLevelsVersion?: number;
  /** 2 once `migrateLearnNoWait` has run. */
  learnVersion?: number;
  /** The home tab last used: a path id. */
  homePath?: string;
  /** Choice ids the menu was last set to, newest first; `recent[0]` is the home page's choice. See `src/menu/choices.ts`. */
  recent?: string[];
  /** The Typing path: open level, key history, clock speed (see `src/shared/typing/progress.ts`). */
  typing?: TypingProgress;
  /** When (ms) this was last saved on a device; set only for account players, used by sync. */
  savedAt?: number;
}

export const AVATARS = ['🦊', '🐼', '🐯', '🐸', '🐙', '🦄', '🐶', '🐱', '🐵', '🦁', '🐧', '🐢'];
export const MAX_NAME_LENGTH = 20;
/** A fact is Learned once its `learnStreak` reaches this: right answers in a row, at any speed. */
export const LEARN_STREAK = 3;
/** A Learned fact is Solid after this many reviews. */
export const SOLID_REVIEWS = 2;
/** A right answer at least this long (6 hours) after the last counted one is a review. */
export const REVIEW_SPACING_MS = 6 * 60 * 60 * 1000;

/**
 * Seconds to answer a fact, indexed by its current streak; longer streaks get less time.
 * The last entry applies to every streak beyond the list.
 */
export const TIMER_SECONDS_BY_STREAK = [15, 10, 5];

export function emptyProgress(): PlayerProgress {
  return { facts: {}, best: {}, highScores: {} };
}

/** How far a fact is: 0 New, 1 Started, 2 Almost, 3 Learned, 4 Solid. */
export type LearnStep = 0 | 1 | 2 | 3 | 4;
export const STEP_NAMES: Record<LearnStep, string> = {
  0: 'New',
  1: 'Started',
  2: 'Almost',
  3: 'Learned',
  4: 'Solid',
};
/** Facts per step, indexed by step: [new, started, almost, learned, solid]. */
export type StepCounts = [number, number, number, number, number];

/** 4 when Learned with `SOLID_REVIEWS` reviews, 3 when Learned, else the streak (0 to 2). */
export function learnStep(stat: FactStat | undefined): LearnStep {
  const streak = stat?.learnStreak ?? 0;
  if (streak >= LEARN_STREAK) return (stat?.reviews ?? 0) >= SOLID_REVIEWS ? 4 : 3;
  return Math.max(streak, 0) as LearnStep;
}

/** Learned or Solid; needs no wait. */
export function isLearned(stat: FactStat | undefined): boolean {
  return learnStep(stat) >= 3;
}

/** Learned and reviewed `SOLID_REVIEWS` times. */
export function isSolid(stat: FactStat | undefined): boolean {
  return learnStep(stat) === 4;
}

/** When a Learned fact's next right answer counts as a review; null otherwise. */
export function reviewAt(stat: FactStat | undefined): number | null {
  if (learnStep(stat) !== 3 || stat?.learnedAt === undefined) return null;
  return stat.learnedAt + REVIEW_SPACING_MS;
}

/** True for a Learned fact whose review time has come (one with no `learnedAt` is due). */
export function reviewDue(stat: FactStat | undefined, now: number): boolean {
  if (learnStep(stat) !== 3) return false;
  const at = reviewAt(stat);
  return at === null || now >= at;
}

/** Seconds the player gets to answer a fact: 15 when new or just missed, then 10, then 5. */
export function timerSecondsFor(stat: FactStat | undefined): number {
  const last = TIMER_SECONDS_BY_STREAK.length - 1;
  return TIMER_SECONDS_BY_STREAK[Math.min(stat?.streak ?? 0, last)];
}

/**
 * How likely a fact is to be picked for the next round. Unseen and often-missed
 * facts come up more; mastered facts still appear now and then.
 */
export function factWeight(stat: FactStat | undefined): number {
  if (!stat) return 2;
  const ratio = (1 + 2 * stat.wrong) / (1 + stat.correct);
  const mastery = isSolid(stat) ? 0.5 : 1;
  return Math.min(Math.max(ratio * mastery, 0.2), 6);
}

/**
 * Saves one answer. A right `retry` (the fact asked again soon after a miss, its answer just
 * shown) proves nothing, so it only updates `lastSeen`; a wrong retry counts like any miss.
 */
export function recordAnswer(
  progress: PlayerProgress,
  topicId: string,
  factId: string,
  correct: boolean,
  now: number = Date.now(),
  retry = false,
): FactStat {
  const topic = (progress.facts[topicId] ??= {});
  const stat = (topic[factId] ??= { correct: 0, wrong: 0, streak: 0, lastSeen: 0 });
  if (correct && !retry) {
    stat.correct++;
    stat.streak++;
    const step = learnStep(stat);
    if (step < 3) {
      stat.learnStreak = (stat.learnStreak ?? 0) + 1;
      if (stat.learnStreak >= LEARN_STREAK) {
        stat.learnedAt = now;
        stat.reviews = 0;
      }
    } else if (step === 3 && reviewDue(stat, now)) {
      stat.reviews = (stat.reviews ?? 0) + 1;
      stat.learnedAt = now;
    }
  } else if (!correct) {
    stat.wrong++;
    stat.streak = 0;
    stat.learnStreak = 0;
    stat.reviews = 0;
    delete stat.learnedAt;
  }
  stat.lastSeen = now;
  return stat;
}

/** Stores the stars if they beat the previous best; returns true for a new best. */
export function recordBest(
  progress: PlayerProgress,
  topicId: string,
  gameId: string,
  stars: number,
): boolean {
  const topic = (progress.best[topicId] ??= {});
  if (stars <= (topic[gameId] ?? -1)) return false;
  topic[gameId] = stars;
  return true;
}

/** The `ladders` key of rungs a game keeps for every topic alike. */
export const ANY_TOPIC = '*';

/**
 * A rung the game keeps for every topic alike (`slot` keeps another one, under
 * `<game id>-<slot>`). Before one is saved it is the highest of the game's per-topic rungs, so a
 * player who played under several topics keeps the furthest one.
 */
export function gameLadder(progress: PlayerProgress, gameId: string, slot?: string): number {
  const ladders = progress.ladders ?? {};
  const saved = ladders[ANY_TOPIC]?.[slot ? `${gameId}-${slot}` : gameId];
  if (saved !== undefined) return saved;
  let best = 0;
  for (const [topicId, games] of Object.entries(ladders)) {
    if (topicId !== ANY_TOPIC) best = Math.max(best, games[gameId] ?? 0);
  }
  return best;
}

/** Stores a rung the game keeps for every topic alike (it can go down). */
export function recordGameLadder(
  progress: PlayerProgress,
  gameId: string,
  rung: number,
  slot?: string,
): void {
  recordLadder(progress, ANY_TOPIC, slot ? `${gameId}-${slot}` : gameId, rung);
}

/** Stores a ladder rung for the topic and game, replacing the old one (it can go down). */
export function recordLadder(
  progress: PlayerProgress,
  topicId: string,
  gameId: string,
  rung: number,
): void {
  (progress.ladders ??= {})[topicId] ??= {};
  progress.ladders[topicId][gameId] = rung;
}

/** Stores the score if it is above zero and beats the previous high score; true for a new one. */
export function recordHighScore(
  progress: PlayerProgress,
  topicId: string,
  gameId: string,
  score: number,
): boolean {
  if (score <= 0 || score <= (progress.highScores[topicId]?.[gameId] ?? 0)) return false;
  (progress.highScores[topicId] ??= {})[gameId] = score;
  return true;
}

export function countMastered(
  progress: PlayerProgress,
  topicId: string,
  factIds: string[],
): number {
  const stats = progress.facts[topicId] ?? {};
  return factIds.filter((id) => isLearned(stats[id])).length;
}

/** Counts the facts of a topic by step (missing stats are New). */
export function countSteps(
  progress: PlayerProgress,
  topicId: string,
  factIds: string[],
): StepCounts {
  const stats = progress.facts[topicId] ?? {};
  const counts: StepCounts = [0, 0, 0, 0, 0];
  for (const id of factIds) counts[learnStep(stats[id])]++;
  return counts;
}

/** What a round changed. Each fact counts once, by where it started and ended the round. */
export interface StepReport {
  /** Ended on Started or Almost, higher than it started. */
  movedUp: number;
  /** Ended Learned, started below it. */
  learned: number;
  /** Ended Solid, started below it. */
  solid: number;
}

export function stepReport(entries: Iterable<{ start: LearnStep; end: LearnStep }>): StepReport {
  const report: StepReport = { movedUp: 0, learned: 0, solid: 0 };
  for (const { start, end } of entries) {
    if (end === 4) {
      if (start < 4) report.solid++;
    } else if (end === 3) {
      if (start < 3) report.learned++;
    } else if (end > start) {
      report.movedUp++;
    }
  }
  return report;
}

/** Topics that hold the times and divide facts with a number above 10 (see `migrateAboveTenTables`). */
const BIG_TIMES_TOPIC = 'multiplication-11-16';
const BIG_DIVIDE_TOPIC = 'division-11-16';
/** The small tables stop here; a fact with a bigger number moved to the topics above. */
const SMALL_TABLE_LIMIT = 10;

/**
 * Brings progress saved before the above-10 times and divide facts got their own topics up to
 * date: copies those facts' stats, and the stars and high scores of the tables 11 to 16, to
 * `multiplication-11-16` and `division-11-16`. Copies only (the old entries stay), never
 * overwrites what the new topic already has, so running it again changes nothing. Returns true
 * when it changed something.
 */
export function migrateAboveTenTables(progress: PlayerProgress): boolean {
  let changed = false;

  const tableOfTopic = (topicId: string) => {
    const times = /^times-(\d+)$/.exec(topicId);
    if (times) return { big: BIG_TIMES_TOPIC, table: Number(times[1]), times: true };
    const divide = /^divide-by-(\d+)$/.exec(topicId);
    if (divide) return { big: BIG_DIVIDE_TOPIC, table: Number(divide[1]), times: false };
    return null;
  };

  for (const [topicId, stats] of Object.entries(progress.facts)) {
    const old = tableOfTopic(topicId);
    if (!old) continue;
    for (const [factId, stat] of Object.entries(stats)) {
      const parts = (old.times ? /^(\d+)x(\d+)$/ : /^(\d+)\/(\d+)$/).exec(factId);
      if (!parts || Number(parts[2]) !== old.table) continue;
      const first = Number(parts[1]);
      if (!old.times && first % old.table !== 0) continue;
      const n = old.times ? first : first / old.table;
      if (n <= SMALL_TABLE_LIMIT && old.table <= SMALL_TABLE_LIMIT) continue;
      const target = (progress.facts[old.big] ??= {});
      if (target[factId] === undefined) {
        target[factId] = { ...stat };
        changed = true;
      }
    }
  }

  for (const records of [progress.best, progress.highScores]) {
    for (const [topicId, games] of Object.entries(records)) {
      const old = tableOfTopic(topicId);
      if (!old || old.table <= SMALL_TABLE_LIMIT) continue;
      for (const [gameId, value] of Object.entries(games)) {
        if (value > (records[old.big]?.[gameId] ?? 0)) {
          (records[old.big] ??= {})[gameId] = value;
          changed = true;
        }
      }
    }
  }
  return changed;
}

/** The My Level layout `levelsOpen` is counted in. Version 2 added the missing-number levels. */
export const LEVELS_VERSION = 2;

/**
 * Where old level `i + 1` (of the 30 before the missing-number levels) sits now, 1-based. The
 * levels test checks it against the old titles.
 */
export const OLD_LEVEL_SPOTS = [
  1, 2, 5, 6, 13, 14, 17, 18, 21, 22, 25, 26, 37, 38, 41, 42, 45, 46, 55, 56, 59, 60, 63, 64, 73,
  74, 77, 78, 81, 82,
];

/**
 * Moves `levelsOpen` from the old 30-level layout to the current one (the same plain level, with
 * every level before it open) and stamps the version. Returns true when it changed `levelsOpen`;
 * running it again changes nothing.
 */
export function migrateMissingNumberLevels(progress: PlayerProgress): boolean {
  let changed = false;
  if (progress.levelsVersion !== LEVELS_VERSION && typeof progress.levelsOpen === 'number') {
    const old = Math.min(Math.max(1, Math.floor(progress.levelsOpen)), OLD_LEVEL_SPOTS.length);
    progress.levelsOpen = OLD_LEVEL_SPOTS[old - 1];
    changed = true;
  }
  progress.levelsVersion = LEVELS_VERSION;
  return changed;
}

/** The Social Studies order `pathLevelsOpen` is counted in. Version 2 put the capitals last. */
export const SOCIAL_LEVELS_VERSION = 2;

/**
 * Moves the Social Studies open-level count from the old order (5 capital levels, 5 state levels,
 * 7 country levels) to the new one (state levels, country levels, then capitals). The state and
 * country levels a player opened stay open; the capital levels, now last, are earned again.
 * Returns true when it changed the count; running it again changes nothing.
 */
export function migrateSocialStudiesOrder(progress: PlayerProgress): boolean {
  let changed = false;
  const old = progress.pathLevelsOpen?.['social-studies'];
  if (progress.socialLevelsVersion !== SOCIAL_LEVELS_VERSION && typeof old === 'number') {
    const states = Math.min(Math.max(old - 5, 0), 5);
    const countries = Math.max(old - 10, 0);
    const now = countries > 0 ? 5 + countries : Math.max(states, 1);
    if (progress.pathLevelsOpen && now !== old) {
      progress.pathLevelsOpen['social-studies'] = now;
      changed = true;
    }
  }
  progress.socialLevelsVersion = SOCIAL_LEVELS_VERSION;
  return changed;
}

/**
 * Sets per vocabulary grade (VOCAB_GRADES order) in each layout `vocabLevelsVersion` counts in;
 * version v is VOCAB_LAYOUTS[v - 1]. Append a layout whenever a grade gains sets; never edit one.
 * The levels test checks the last against VOCAB_GRADES.
 */
export const VOCAB_LAYOUTS: readonly (readonly number[])[] = [
  [6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6], // v1: 300 words a grade
  [8, 8, 10, 6, 6, 6, 6, 6, 6, 6, 6, 6], // v2: M1, Grades 2–4
  [8, 8, 10, 10, 10, 10, 6, 6, 6, 6, 6, 6], // v3: M2, Grades 5–7
  [8, 8, 10, 10, 10, 10, 10, 10, 10, 6, 6, 6], // v4: M3, Grades 8–10
  [8, 8, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10], // v5: M4, Grades 11, 12 and College
  [8, 8, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10], // v6: Sight Words levels 1–3 before Grade 2
];
export const VOCAB_LEVELS_VERSION = VOCAB_LAYOUTS.length;
/**
 * From this layout on, the open count includes the sight-word levels at the front of the path.
 * `VOCAB_LEAD_LEVELS` is how many (`SIGHT_LEVEL_COUNT` in `levels-vocabulary.ts`; a test keeps
 * them equal). The grade sets of a layout start after them.
 */
export const VOCAB_LEAD_SINCE = 6;
export const VOCAB_LEAD_LEVELS = 3;
const leadOf = (version: number): number => (version >= VOCAB_LEAD_SINCE ? VOCAB_LEAD_LEVELS : 0);

const sumOf = (sets: readonly number[], count: number): number =>
  sets.slice(0, count).reduce((a, b) => a + b, 0);

/**
 * Where open count `open` (1-based, in layout `from`) belongs in layout `to`: the same grade and
 * set, but never past the first new set of an earlier grade that gained sets.
 */
export function moveVocabOpen(
  open: number,
  from: readonly number[],
  to: readonly number[],
): number {
  const total = sumOf(from, from.length);
  const o = Math.min(Math.max(1, Math.floor(open)), total);
  let g = 0;
  while (o > sumOf(from, g + 1)) g++;
  const s = o - sumOf(from, g) - 1;
  const spot = sumOf(to, g) + s + 1;
  for (let h = 0; h < g; h++) {
    if (to[h] > from[h]) return Math.min(spot, sumOf(to, h) + from[h] + 1);
  }
  return spot;
}

/**
 * Moves `pathLevelsOpen.vocabulary` to the current layout and stamps `vocabLevelsVersion`. A count
 * saved before the sight levels moves on past them; with no count, a player who has played
 * Vocabulary before (synonym or antonym stats) opens the first grade set, not sight words.
 * Returns true when it changed the count; running it again changes nothing.
 */
export function migrateVocabularySets(progress: PlayerProgress): boolean {
  const from = progress.vocabLevelsVersion ?? 1;
  if (from > VOCAB_LEVELS_VERSION) return false;
  let changed = false;
  const old = progress.pathLevelsOpen?.vocabulary;
  if (from < VOCAB_LEVELS_VERSION && progress.pathLevelsOpen && typeof old === 'number') {
    if (old > leadOf(from)) {
      const now =
        moveVocabOpen(
          old - leadOf(from),
          VOCAB_LAYOUTS[from - 1],
          VOCAB_LAYOUTS[VOCAB_LAYOUTS.length - 1],
        ) + leadOf(VOCAB_LEVELS_VERSION);
      if (now !== old) {
        progress.pathLevelsOpen.vocabulary = now;
        changed = true;
      }
    }
  } else if (
    from < VOCAB_LEAD_SINCE &&
    old === undefined &&
    Object.keys(progress.facts ?? {}).some(
      (k) => k.startsWith('synonyms-') || k.startsWith('antonyms-'),
    )
  ) {
    progress.pathLevelsOpen = { ...progress.pathLevelsOpen, vocabulary: VOCAB_LEAD_LEVELS + 1 };
    changed = true;
  }
  progress.vocabLevelsVersion = VOCAB_LEVELS_VERSION;
  return changed;
}

/** The learning rules `learnVersion` counts in. Version 2 dropped the wait and added reviews. */
export const LEARN_VERSION = 2;

/**
 * A fact Learned the old way (3 right answers over 3 spaced days) becomes Solid. Only a stat with
 * `learnStreak >= LEARN_STREAK` and no `reviews` changes; running it again changes nothing.
 * Returns true when it changed something.
 */
export function migrateLearnNoWait(progress: PlayerProgress): boolean {
  let changed = false;
  for (const stats of Object.values(progress.facts)) {
    for (const stat of Object.values(stats)) {
      if ((stat.learnStreak ?? 0) >= LEARN_STREAK && stat.reviews === undefined) {
        stat.reviews = SOLID_REVIEWS;
        changed = true;
      }
    }
  }
  progress.learnVersion = LEARN_VERSION;
  return changed;
}

/** Games whose id changed: old id -> new id. */
const RENAMED_GAMES: Record<string, string> = { 'fairway-golf': 'fore' };

/**
 * Copies the stars and high scores saved under a game's old id to its new id. Copies only (the
 * old entries stay) and keeps the better value, so running it again changes nothing. Returns true
 * when it changed something.
 */
export function migrateRenamedGames(progress: PlayerProgress): boolean {
  let changed = false;
  for (const records of [progress.best, progress.highScores]) {
    for (const games of Object.values(records)) {
      for (const [oldId, newId] of Object.entries(RENAMED_GAMES)) {
        const value = games[oldId];
        if (value !== undefined && value > (games[newId] ?? 0)) {
          games[newId] = value;
          changed = true;
        }
      }
    }
  }
  return changed;
}

/**
 * Turns whatever was saved (or sent by another device) into a complete `PlayerProgress`: fills the
 * fields older saves lack and runs the migrations. Pure; storage-free.
 */
export function normalizeProgress(data: Partial<PlayerProgress>): PlayerProgress {
  // Progress saved before high scores existed has no `highScores`; before My Level, no `levelsOpen`.
  const progress: PlayerProgress = {
    facts: data.facts ?? {},
    best: data.best ?? {},
    highScores: data.highScores ?? {},
  };
  if (typeof data.levelsOpen === 'number') progress.levelsOpen = data.levelsOpen;
  if (data.ladders && typeof data.ladders === 'object') progress.ladders = data.ladders;
  if (data.pathLevelsOpen && typeof data.pathLevelsOpen === 'object') {
    progress.pathLevelsOpen = data.pathLevelsOpen;
  }
  if (typeof data.homePath === 'string') progress.homePath = data.homePath;
  if (Array.isArray(data.recent)) {
    // 4 is RECENT_MAX in src/menu/choices.ts (shared code does not import the menu).
    progress.recent = data.recent.filter((id): id is string => typeof id === 'string').slice(0, 4);
  }
  if (data.typing && typeof data.typing === 'object')
    progress.typing = normalizeTyping(data.typing);
  if (typeof data.savedAt === 'number') progress.savedAt = data.savedAt;
  migrateAboveTenTables(progress);
  migrateRenamedGames(progress);
  if (typeof data.levelsVersion === 'number') progress.levelsVersion = data.levelsVersion;
  migrateMissingNumberLevels(progress);
  if (typeof data.socialLevelsVersion === 'number') {
    progress.socialLevelsVersion = data.socialLevelsVersion;
  }
  migrateSocialStudiesOrder(progress);
  if (typeof data.vocabLevelsVersion === 'number') {
    progress.vocabLevelsVersion = data.vocabLevelsVersion;
  }
  migrateVocabularySets(progress);
  migrateLearnNoWait(progress);
  return progress;
}

const PLAYERS_KEY = 'sg:players';
const CURRENT_KEY = 'sg:current-player';
const progressKey = (playerId: string) => `sg:progress:${playerId}`;
const ACCOUNT_KEY = 'sg:sync:account';
const DIRTY_KEY = 'sg:sync:dirty';
const REMOVED_KEY = 'sg:sync:removed';

export interface ProgressStore {
  listPlayers(): Player[];
  addPlayer(name: string, avatar: string): Player;
  removePlayer(id: string): void;
  currentPlayer(): Player | null;
  setCurrentPlayer(id: string | null): void;
  load(playerId: string): PlayerProgress;
  save(playerId: string, progress: PlayerProgress): void;
  /** Adds players from the account that are missing here (as account players); never touches `current`. */
  upsertAccountPlayers(players: Player[]): void;
  /** Flags players as belonging to the account and queues them to be pushed. */
  markAccount(ids: string[] | 'all'): void;
  /** Sign-out: keep the players as local-only, or remove every account player and their progress. */
  releaseAccount(removeLocal: boolean): void;
  /** Writes progress that came from the server: no `savedAt` stamp, not marked dirty. */
  saveSynced(playerId: string, progress: PlayerProgress): void;
  /** Player ids with changes not yet pushed. */
  takeDirty(): string[];
  /** Everything waiting to be pushed. */
  pending(): { dirty: string[]; removed: string[] };
  /** Drops ids that were pushed from the waiting lists. */
  clearPending(dirty: string[], removed: string[]): void;
}

/** Players and their progress, kept on this device only. */
export function createProgressStore(store: KeyValueStore = deviceStore()): ProgressStore {
  const listPlayers = () => readJson<Player[]>(store, PLAYERS_KEY, []);
  const readIds = (key: string) => readJson<string[]>(store, key, []);
  const addId = (key: string, id: string) => {
    const ids = readIds(key);
    if (!ids.includes(id)) writeJson(store, key, [...ids, id]);
  };
  const dropId = (key: string, id: string) => {
    const ids = readIds(key);
    if (ids.includes(id))
      writeJson(
        store,
        key,
        ids.filter((x) => x !== id),
      );
  };

  return {
    listPlayers,
    addPlayer(name, avatar) {
      const trimmed = name.trim().slice(0, MAX_NAME_LENGTH);
      if (!trimmed) throw new Error('Player name is required');
      const player: Player = {
        id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
        name: trimmed,
        avatar: AVATARS.includes(avatar) ? avatar : AVATARS[0],
      };
      const signedIn = store.getItem(ACCOUNT_KEY) !== null;
      if (signedIn) player.account = true;
      writeJson(store, PLAYERS_KEY, [...listPlayers(), player]);
      if (signedIn) addId(DIRTY_KEY, player.id);
      return player;
    },
    removePlayer(id) {
      const had = listPlayers().find((p) => p.id === id)?.account === true;
      writeJson(
        store,
        PLAYERS_KEY,
        listPlayers().filter((p) => p.id !== id),
      );
      store.removeItem(progressKey(id));
      if (store.getItem(CURRENT_KEY) === id) store.removeItem(CURRENT_KEY);
      if (had) {
        addId(REMOVED_KEY, id);
        dropId(DIRTY_KEY, id);
      }
    },
    currentPlayer() {
      const id = store.getItem(CURRENT_KEY);
      return listPlayers().find((p) => p.id === id) ?? null;
    },
    setCurrentPlayer(id) {
      if (id === null) store.removeItem(CURRENT_KEY);
      else store.setItem(CURRENT_KEY, id);
    },
    load(playerId) {
      return normalizeProgress(readJson<Partial<PlayerProgress>>(store, progressKey(playerId), {}));
    },
    save(playerId, progress) {
      if (listPlayers().some((p) => p.id === playerId && p.account)) {
        progress.savedAt = Date.now();
        addId(DIRTY_KEY, playerId);
      }
      writeJson(store, progressKey(playerId), progress);
    },
    upsertAccountPlayers(players) {
      const have = listPlayers();
      const added = players
        .filter((p) => !have.some((h) => h.id === p.id))
        .map((p): Player => ({ id: p.id, name: p.name, avatar: p.avatar, account: true }));
      if (added.length > 0) writeJson(store, PLAYERS_KEY, [...have, ...added]);
    },
    markAccount(ids) {
      const all = listPlayers();
      const marked = all.filter((p) => ids === 'all' || ids.includes(p.id));
      if (marked.length === 0) return;
      writeJson(
        store,
        PLAYERS_KEY,
        all.map((p) => (marked.includes(p) ? { ...p, account: true as const } : p)),
      );
      for (const p of marked) addId(DIRTY_KEY, p.id);
    },
    releaseAccount(removeLocal) {
      const all = listPlayers();
      if (removeLocal) {
        for (const p of all) if (p.account) store.removeItem(progressKey(p.id));
        const current = store.getItem(CURRENT_KEY);
        if (all.some((p) => p.account && p.id === current)) store.removeItem(CURRENT_KEY);
        writeJson(
          store,
          PLAYERS_KEY,
          all.filter((p) => !p.account),
        );
      } else {
        writeJson(
          store,
          PLAYERS_KEY,
          all.map((p) => ({ id: p.id, name: p.name, avatar: p.avatar })),
        );
      }
      store.removeItem(DIRTY_KEY);
      store.removeItem(REMOVED_KEY);
    },
    saveSynced(playerId, progress) {
      writeJson(store, progressKey(playerId), progress);
    },
    takeDirty: () => readIds(DIRTY_KEY),
    pending: () => ({ dirty: readIds(DIRTY_KEY), removed: readIds(REMOVED_KEY) }),
    clearPending(dirty, removed) {
      const left = (key: string, gone: string[]) => {
        const ids = readIds(key).filter((id) => !gone.includes(id));
        if (ids.length > 0) writeJson(store, key, ids);
        else store.removeItem(key);
      };
      left(DIRTY_KEY, dirty);
      left(REMOVED_KEY, removed);
    },
  };
}

/** Device-wide preferences such as mute. */
export function getSetting(key: string, store: KeyValueStore = deviceStore()): string | null {
  return store.getItem(`sg:setting:${key}`);
}

export function setSetting(key: string, value: string, store: KeyValueStore = deviceStore()): void {
  try {
    store.setItem(`sg:setting:${key}`, value);
  } catch {
    // Ignore: the preference just won't persist.
  }
}
