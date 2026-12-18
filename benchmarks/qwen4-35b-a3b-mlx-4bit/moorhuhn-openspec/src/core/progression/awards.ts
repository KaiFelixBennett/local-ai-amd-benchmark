import {
  ENVIRONMENT_DEFINITIONS,
  type EnvironmentTypeId,
} from '../environment/environment-definitions';
import type { Progress, Stats } from '../save/schema';
import type { RoundOutcome } from './outcome';

/** Everything an award check may look at; `stats`/`progress` are post-round. */
export interface AwardContext {
  outcome: RoundOutcome;
  stats: Stats;
  progress: Progress;
}

export interface AwardDefinition {
  id: string;
  /** i18n key for the localized label. */
  labelKey: string;
  check(ctx: AwardContext): boolean;
}

/** Exclusive hidden-object ids of one map (single-entry `maps` scope). */
export function exclusiveObjectsOf(map: RoundOutcome['map']): EnvironmentTypeId[] {
  return (Object.keys(ENVIRONMENT_DEFINITIONS) as EnvironmentTypeId[]).filter((id) => {
    const scope = ENVIRONMENT_DEFINITIONS[id].maps;
    return scope !== undefined && scope.length === 1 && scope[0] === map;
  });
}

/** Short-term milestone badges; awarded at most once, stored in `progress.badges`. */
export const BADGES: readonly AwardDefinition[] = [
  {
    id: 'first-round',
    labelKey: 'badge.first-round',
    check: ({ stats }) => stats.roundsPlayed >= 1,
  },
  {
    id: 'combo-20',
    labelKey: 'badge.combo-20',
    check: ({ outcome }) => outcome.maxCombo >= 20,
  },
  {
    id: 'perfect-10',
    labelKey: 'badge.perfect-10',
    check: ({ outcome }) => outcome.perfects >= 10,
  },
  {
    id: 'first-boss',
    labelKey: 'badge.first-boss',
    check: ({ outcome }) => outcome.bossDefeated,
  },
  {
    id: 'chain-master',
    labelKey: 'badge.chain-master',
    check: ({ outcome }) => outcome.chainStationsMax >= 5,
  },
  {
    id: 'map-tour',
    labelKey: 'badge.map-tour',
    check: ({ stats }) =>
      ['nebelmoor', 'sturmklippen', 'mondbruch'].every((map) =>
        stats.mapsPlayed.includes(map),
      ),
  },
  {
    id: 'gold-hunter',
    labelKey: 'badge.gold-hunter',
    check: ({ stats }) => (stats.targetHits['goldschnabel'] ?? 0) >= 10,
  },
];

/** Long-term goals; awarded at most once, stored in `progress.achievements`. */
export const ACHIEVEMENTS: readonly AwardDefinition[] = [
  {
    id: 'rounds-10',
    labelKey: 'achievement.rounds-10',
    check: ({ stats }) => stats.roundsPlayed >= 10,
  },
  {
    id: 'hits-250',
    labelKey: 'achievement.hits-250',
    check: ({ stats }) => stats.hits >= 250,
  },
  {
    id: 'perfects-50',
    labelKey: 'achievement.perfects-50',
    check: ({ stats }) => stats.perfectHits >= 50,
  },
  {
    id: 'score-25k',
    labelKey: 'achievement.score-25k',
    check: ({ stats }) => stats.totalScore >= 25_000,
  },
  {
    id: 'playtime-600',
    labelKey: 'achievement.playtime-600',
    check: ({ stats }) => stats.playtimeSeconds >= 600,
  },
  {
    id: 'challenges-4',
    labelKey: 'achievement.challenges-4',
    check: ({ progress }) => progress.challengesCompleted.length >= 4,
  },
];

/**
 * The eight challenges from `prompt.md`; each is a single-round goal and
 * completes at most once, stored in `progress.challengesCompleted`.
 */
export const CHALLENGES: readonly AwardDefinition[] = [
  {
    id: 'c-no-miss-20',
    labelKey: 'challenge.c-no-miss-20',
    check: ({ outcome }) => outcome.bestNoMissStreak >= 20,
  },
  {
    id: 'c-perfect-5',
    labelKey: 'challenge.c-perfect-5',
    check: ({ outcome }) => outcome.bestPerfectStreak >= 5,
  },
  {
    id: 'c-swarm-3s',
    labelKey: 'challenge.c-swarm-3s',
    check: ({ outcome }) => outcome.swarmFastKills >= 1,
  },
  {
    id: 'c-boss-clean',
    labelKey: 'challenge.c-boss-clean',
    check: ({ outcome }) => outcome.bossDefeatedNoMiss,
  },
  {
    id: 'c-hidden-all',
    labelKey: 'challenge.c-hidden-all',
    check: ({ outcome }) => {
      const exclusive = exclusiveObjectsOf(outcome.map);
      return (
        exclusive.length > 0 &&
        exclusive.every((id) => outcome.hiddenTriggered.includes(id))
      );
    },
  },
  {
    id: 'c-accuracy-80',
    labelKey: 'challenge.c-accuracy-80',
    check: ({ outcome }) => outcome.shots >= 10 && outcome.accuracy >= 0.8,
  },
  {
    id: 'c-chain-5',
    labelKey: 'challenge.c-chain-5',
    check: ({ outcome }) => outcome.chainStationsMax >= 5,
  },
  {
    id: 'c-gold-storm',
    labelKey: 'challenge.c-gold-storm',
    check: ({ outcome }) => outcome.goldStormHits >= 1,
  },
];