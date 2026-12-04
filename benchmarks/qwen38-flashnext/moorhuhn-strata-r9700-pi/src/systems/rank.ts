/** Rank rating derived from the final score (D … SSS). */

import { RANK_THRESHOLDS } from '../config/balance';
import type { RankId } from '../core/types';

export interface RankResult {
  rank: RankId;
  min: number;
  nextRank: RankId | null;
  nextAt: number | null;
  /** 0..1 progress inside the current rank band (relative to the next band) */
  progress: number;
}

const ORDER: RankId[] = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];

export function rankIndex(rank: RankId): number {
  return ORDER.indexOf(rank);
}

export function rankForScore(score: number): RankResult {
  const value = Math.max(0, Math.floor(score));
  for (let i = 0; i < RANK_THRESHOLDS.length; i++) {
    const entry = RANK_THRESHOLDS[i];
    if (!entry) continue;
    if (value >= entry.min) {
      const next = RANK_THRESHOLDS[i - 1];
      const nextAt = next ? next.min : null;
      const progress = next ? Math.min(1, (value - entry.min) / Math.max(1, next.min - entry.min)) : 1;
      return {
        rank: entry.rank,
        min: entry.min,
        nextRank: next ? next.rank : null,
        nextAt,
        progress,
      };
    }
  }
  const lowest = RANK_THRESHOLDS[RANK_THRESHOLDS.length - 1];
  return {
    rank: lowest ? lowest.rank : 'D',
    min: lowest ? lowest.min : 0,
    nextRank: 'C',
    nextAt: RANK_THRESHOLDS.find((r) => r.rank === 'C')?.min ?? null,
    progress: 0,
  };
}

export function rankColor(rank: RankId): string {
  switch (rank) {
    case 'SSS':
      return '#ffd166';
    case 'SS':
      return '#ffb066';
    case 'S':
      return '#ff8a5c';
    case 'A':
      return '#8ce88a';
    case 'B':
      return '#6fd3e8';
    case 'C':
      return '#9aa7bd';
    default:
      return '#7d8698';
  }
}

export function rankCelebrates(rank: RankId): boolean {
  return rank === 'S' || rank === 'SS' || rank === 'SSS';
}
