import { preloadSpeech } from './audio';
import {
  createProgressStore,
  emptyProgress,
  learnStep,
  recordAnswer,
  recordBest,
  recordHighScore,
  gameLadder,
  recordGameLadder,
  recordLadder,
  stepReport,
  timerSecondsFor,
  type LearnStep,
  type Player,
  type StepReport,
} from './progress';
import {
  chooseLevelFacts,
  levelLabel,
  levelsOpen,
  myLevelTopic,
  openForWork,
  pathForLevelTopic,
  setLevelsOpen,
  topicOfFact,
} from './levels';
import { chooseMixFacts, mixTopic, mixTopicOfFact, parseMix } from './mix';
import { devFacts } from './devfacts';
import { scheduleSync } from './sync/engine';
import { chooseRoundFacts, KICKS_PER_ROUND } from './round';
import { getTopic, promptSpeech, statementSpeech, type Fact, type Topic } from './topics';

export interface GameParams {
  topicId: string | null;
}

/** Reads `?topic=<id>` from a game page URL. */
export function parseGameParams(search: string): GameParams {
  return { topicId: new URLSearchParams(search).get('topic') };
}

/** Link to a game page for a topic. */
export function gameUrl(href: string, topicId: string): string {
  return `${href}?${new URLSearchParams({ topic: topicId })}`;
}

export interface GameSession {
  gameId: string;
  topic: Topic;
  /** Null when nobody picked a player; nothing is saved then. */
  player: Player | null;
  /** Facts for a new round, weighted toward the player's weak spots. */
  chooseFacts(count?: number): Fact[];
  /** Seconds to answer this fact now, from its current streak; 15 when nobody is playing. */
  timerSecondsFor(fact: Fact): number;
  /**
   * Saves one answer to the player's fact history. The first time a fact comes back after a miss
   * on this page, a right answer does not count (the player was just shown it).
   */
  recordAnswer(fact: Fact, correct: boolean): void;
  /**
   * What the facts answered since the session started (or the last call) moved: facts that went up
   * a step, facts now learned, and facts whose right answer was held back by the 6-hour wait.
   * Resets the count, so call it once per round or run.
   */
  takeStepReport(): StepReport;
  /** Saves the round's stars; true when it's a new best. */
  recordStars(stars: number): boolean;
  /**
   * The player's high score for this topic and game; 0 when there isn't one yet. A `slot` keeps a
   * separate best for a variant of the game (stored under `<game id>-<slot>`).
   */
  highScore(slot?: string): number;
  /** Saves a run's score; true when it beats the high score (and is above zero). */
  recordScore(score: number, slot?: string): boolean;
  /** The player's ladder rung for this topic and game; 0 when there is none yet. */
  ladderRung(): number;
  /** Saves the ladder rung (it can go down). Without a player it changes memory only. */
  recordLadderRung(rung: number): void;
  /**
   * A rung the game keeps for every topic alike, so switching topics keeps the player's place
   * (`slot` keeps another one, e.g. the furthest reached). A mix reads and saves it too.
   */
  gameRung(slot?: string): number;
  /** Saves a rung kept for every topic (it can go down). Without a player it changes memory only. */
  recordGameRung(rung: number, slot?: string): void;
}

/**
 * Sets up a game page from its URL. Returns null when the topic is missing or unknown.
 * `?topic=my-level` (Math) and `?topic=social-studies-level` are mixed practice: facts come from
 * every open level of the path, answers are saved under each fact's own topic, and stars and high
 * scores under the path's level id.
 * `?topic=mix:<id>,<id>` mixes real topics (see `mix.ts`): each round shares its facts over them,
 * answers are saved under each fact's own topic, and no stars, scores or ladder rungs are saved.
 */
export function startGameSession(
  gameId: string,
  search: string = location.search,
): GameSession | null {
  const params = parseGameParams(search);
  const path = pathForLevelTopic(params.topicId);
  const mix = path ? undefined : parseMix(params.topicId);
  const realTopic = path || mix ? undefined : getTopic(params.topicId);

  const store = createProgressStore();
  const player = store.currentPlayer();
  const progress = player ? store.load(player.id) : emptyProgress();
  const save = () => {
    if (!player) return;
    store.save(player.id, progress);
    scheduleSync();
  };
  const topic = path
    ? myLevelTopic(() => levelLabel(levelsOpen(progress, path), path), path)
    : mix
      ? mixTopic(mix)
      : realTopic;
  if (!topic) return null;
  /** Where a fact's answers are saved: its own topic, which for My Level is not `topic`. */
  const statTopicId = (fact: Fact) =>
    path ? topicOfFact(fact).id : mix ? mixTopicOfFact(mix, fact).id : topic.id;
  /** A mix keeps its ladder rung for the page's life only. */
  let mixRung = 0;
  /** Facts missed on this page whose answer was shown and not yet asked again. */
  const awaitingRetry = new Set<string>();
  /** The step each fact answered since the last `takeStepReport` started on. */
  const roundStart = new Map<string, LearnStep>();

  return {
    gameId,
    topic,
    player,
    // My Level reads the live progress, so a refill picks up levels opened since the last one.
    chooseFacts(count = KICKS_PER_ROUND) {
      if (path) {
        // Open the next level once the open ones run out of facts that need work.
        const open = openForWork(progress, path, count);
        if (open !== levelsOpen(progress, path)) {
          setLevelsOpen(progress, path, open);
          save();
        }
      }
      let facts = path
        ? chooseLevelFacts(progress, count, Math.random, path, Date.now())
        : mix
          ? chooseMixFacts(mix, progress, count, Math.random, Date.now())
          : chooseRoundFacts(topic.facts, progress.facts[topic.id], count);
      const forced = devFacts(topic, search);
      if (forced.length > 0) {
        facts = [...forced, ...facts.filter((f) => !forced.includes(f))].slice(0, count);
      }
      // Fetch the round's voice clips now, while the preview is up.
      preloadSpeech(
        facts.flatMap((f) => [
          promptSpeech(f),
          statementSpeech(f),
          ...Object.values(f.wrongLines ?? {}),
        ]),
      );
      return facts;
    },
    timerSecondsFor: (fact) =>
      timerSecondsFor(player ? progress.facts[statTopicId(fact)]?.[fact.id] : undefined),
    recordAnswer(fact, correct) {
      const key = `${statTopicId(fact)}/${fact.id}`;
      const retry = awaitingRetry.has(key);
      if (correct) awaitingRetry.delete(key);
      else awaitingRetry.add(key);
      const now = Date.now();
      const before = progress.facts[statTopicId(fact)]?.[fact.id];
      if (!roundStart.has(key)) roundStart.set(key, learnStep(before));
      recordAnswer(progress, statTopicId(fact), fact.id, correct, now, retry);
      if (path) setLevelsOpen(progress, path, levelsOpen(progress, path));
      save();
    },
    takeStepReport() {
      const report = stepReport(
        [...roundStart].map(([key, start]) => {
          // Topic ids hold no '/', so the first one splits the key.
          const slash = key.indexOf('/');
          const stat = progress.facts[key.slice(0, slash)]?.[key.slice(slash + 1)];
          return {
            start,
            end: learnStep(stat),
          };
        }),
      );
      roundStart.clear();
      return report;
    },
    recordStars(stars) {
      if (mix) return false;
      const isBest = recordBest(progress, topic.id, gameId, stars);
      save();
      return isBest;
    },
    highScore: (slot) =>
      mix ? 0 : (progress.highScores[topic.id]?.[slot ? `${gameId}-${slot}` : gameId] ?? 0),
    recordScore(score, slot) {
      if (mix) return false;
      const isBest = recordHighScore(
        progress,
        topic.id,
        slot ? `${gameId}-${slot}` : gameId,
        score,
      );
      save();
      return isBest;
    },
    ladderRung: () => (mix ? mixRung : (progress.ladders?.[topic.id]?.[gameId] ?? 0)),
    recordLadderRung(rung) {
      if (mix) {
        mixRung = rung;
        return;
      }
      recordLadder(progress, topic.id, gameId, rung);
      save();
    },
    gameRung: (slot) => gameLadder(progress, gameId, slot),
    recordGameRung(rung, slot) {
      recordGameLadder(progress, gameId, rung, slot);
      save();
    },
  };
}
