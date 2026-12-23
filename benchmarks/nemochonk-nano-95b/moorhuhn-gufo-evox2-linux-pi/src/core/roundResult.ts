import { accuracy, calculateRank } from './scoring';
import type { LocationId, ModeId, RoundResult, RoundStats, ScoreBreakdown } from './types';

export interface RoundResultInput {
  stats: RoundStats;
  mode: ModeId;
  location: LocationId;
  seed: number;
  elapsed: number;
  previousBest: number;
  level: number;
  bestHitBreakdown: ScoreBreakdown | null;
}

/** Keep rank, record and presentation metadata out of the Phaser scene. */
export function createRoundResult(input: RoundResultInput): RoundResult {
  const hitRate = accuracy(input.stats);
  const rank = calculateRank(input.stats.score, hitRate, input.stats.hits);
  return {
    ...input.stats,
    hitTypes: [...input.stats.hitTypes],
    mode: input.mode,
    location: input.location,
    accuracy: hitRate,
    rank,
    previousBest: input.previousBest,
    newRecord: input.stats.score > input.previousBest,
    xpEarned: 0,
    coinsEarned: 0,
    levelBefore: input.level,
    levelAfter: input.level,
    duration: input.elapsed / 1000,
    seed: input.seed,
    bestHitBreakdown: input.bestHitBreakdown,
  };
}
