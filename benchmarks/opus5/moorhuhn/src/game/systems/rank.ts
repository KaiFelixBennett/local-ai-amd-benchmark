/**
 * Round rating from D to SSS. Combines the score relative to the mode's par
 * score with accuracy so that both spraying and ultra-careful play are judged fairly.
 */
import type { Rank } from '../types';
import { clamp, clamp01 } from '../core/math';

export const RANKS: readonly Rank[] = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];

/** Minimum rating for each rank, ascending. */
export const RANK_THRESHOLDS: Record<Rank, number> = {
  D: 0,
  C: 0.35,
  B: 0.6,
  A: 0.85,
  S: 1.08,
  SS: 1.3,
  SSS: 1.55,
};

export interface RankInput {
  score: number;
  parScore: number;
  accuracy: number;
  shots: number;
  /** Weight of accuracy in the rating (0..1). */
  accuracyWeight: number;
}

export function computeRating(input: RankInput): number {
  const scoreRatio = input.parScore > 0 ? clamp(input.score / input.parScore, 0, 2) : 0;
  const w = clamp01(input.accuracyWeight);
  // Accuracy is mapped so that 50% accuracy ≈ 1.0 contribution and 100% ≈ 1.8.
  const accuracyPart = input.shots > 0 ? clamp01(input.accuracy) * 1.6 + 0.2 : 0;
  return scoreRatio * (1 - w) + accuracyPart * w * Math.min(1, input.shots / 10);
}

export function computeRank(input: RankInput): Rank {
  const rating = computeRating(input);
  let result: Rank = 'D';
  for (const rank of RANKS) {
    if (rating >= RANK_THRESHOLDS[rank]) result = rank;
  }
  // Top ranks demand a minimum of accuracy – no SSS for spraying.
  if ((result === 'SSS' || result === 'SS') && input.accuracy < 0.6) result = 'S';
  return result;
}

export function rankIndex(rank: Rank): number {
  return RANKS.indexOf(rank);
}
