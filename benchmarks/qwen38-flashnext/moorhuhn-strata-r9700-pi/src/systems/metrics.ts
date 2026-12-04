/**
 * Metric extraction + goal evaluation. Both challenges and achievements are
 * expressed as (metric, operator, threshold) so they are trivially testable.
 */

import type { GoalDef, MetricId } from '../config/challenges';
import type { GoalsSave, ProgressSave, StatsSave } from '../save/schema';

export interface RoundMetrics {
  score: number;
  accuracy: number;
  maxCombo: number;
  maxMultiplier: number;
  perfectHits: number;
  perfectStreak: number;
  maxHitStreak: number;
  multikillMax: number;
  chainStationsMax: number;
  chainsCompleted: number;
  secretsFound: number;
  longshots: number;
  trickshots: number;
  envHits: number;
  swarmBonusCount: number;
  goldDuringStorm: number;
  bossKills: number;
  bossKillWithoutMiss: number;
  eventsSeen: number;
  shots: number;
  hits: number;
  misses: number;
  flawless: number; // 0 or 1
  timeSec: number;
  secretChains: string[];
}

export function emptyRoundMetrics(): RoundMetrics {
  return {
    score: 0,
    accuracy: 0,
    maxCombo: 0,
    maxMultiplier: 1,
    perfectHits: 0,
    perfectStreak: 0,
    maxHitStreak: 0,
    multikillMax: 0,
    chainStationsMax: 0,
    chainsCompleted: 0,
    secretsFound: 0,
    longshots: 0,
    trickshots: 0,
    envHits: 0,
    swarmBonusCount: 0,
    goldDuringStorm: 0,
    bossKills: 0,
    bossKillWithoutMiss: 0,
    eventsSeen: 0,
    shots: 0,
    hits: 0,
    misses: 0,
    flawless: 0,
    timeSec: 0,
    secretChains: [],
  };
}

export interface MetricContext {
  round: RoundMetrics;
  stats: StatsSave;
  progress: ProgressSave;
  goals: GoalsSave;
}

/** Lifetime values include the just-finished round (stats are applied first). */
export function metricValue(id: MetricId, ctx: MetricContext, lifetime = false): number {
  const { round, stats, progress } = ctx;
  switch (id) {
    case 'score':
      return round.score;
    case 'accuracy':
      return round.accuracy;
    case 'maxCombo':
      return round.maxCombo;
    case 'maxMultiplier':
      return round.maxMultiplier;
    case 'perfectHits':
      return round.perfectHits;
    case 'perfectStreak':
      return round.perfectStreak;
    case 'maxHitStreak':
      return round.maxHitStreak;
    case 'multikillMax':
      return round.multikillMax;
    case 'chainStationsMax':
      return round.chainStationsMax;
    case 'chainsCompleted':
      return lifetime ? stats.chainsCompleted : round.chainsCompleted;
    case 'secretsFound':
      return round.secretsFound;
    case 'longshots':
      return round.longshots;
    case 'trickshots':
      return round.trickshots;
    case 'envHits':
      return lifetime ? stats.envHits : round.envHits;
    case 'swarmBonusCount':
      return round.swarmBonusCount;
    case 'goldDuringStorm':
      return round.goldDuringStorm;
    case 'bossKills':
      return lifetime ? stats.bossKills : round.bossKills;
    case 'bossKillWithoutMiss':
      return round.bossKillWithoutMiss;
    case 'eventsSeen':
      return lifetime ? stats.eventsSeen : round.eventsSeen;
    case 'timePlayedSec':
      return stats.timePlayedSec;
    case 'noMissRounds':
      return stats.noMissRounds;
    case 'roundsPlayed':
      return stats.roundsPlayed;
    case 'totalShots':
      return stats.totalShots;
    case 'totalHits':
      return stats.totalHits;
    case 'totalScore':
      return stats.totalScore;
    case 'totalPerfect':
      return stats.totalPerfect;
    case 'bestScore':
      return stats.bestScore;
    case 'secretChainsFound':
      return stats.secretChainsFound.length;
    case 'level':
      return progress.level;
    case 'coinsEarned':
      return progress.coins;
    default:
      return 0;
  }
}

export function evaluateGoal(goal: GoalDef, ctx: MetricContext): boolean {
  const value = metricValue(goal.metric, ctx, goal.lifetime === true);
  return goal.op === '>=' ? value >= goal.threshold : value <= goal.threshold;
}

/** Which goals are satisfied by this round (respecting mode/map restrictions). */
export function goalsSatisfied(
  goals: GoalDef[],
  ctx: MetricContext,
  round: { mode: string; map: string },
): GoalDef[] {
  return goals.filter((goal) => {
    if (goal.mode && goal.mode !== round.mode) return false;
    if (goal.map && goal.map !== round.map) return false;
    return evaluateGoal(goal, ctx);
  });
}

/** Progress ratio 0..1 for UI display. */
export function goalProgress(goal: GoalDef, ctx: MetricContext): number {
  const value = metricValue(goal.metric, ctx, goal.lifetime === true);
  if (goal.threshold <= 0) return 1;
  return Math.min(1, Math.max(0, value / goal.threshold));
}
