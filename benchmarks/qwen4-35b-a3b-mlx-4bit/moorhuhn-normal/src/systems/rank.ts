/**
 * Pure rank computation (D → SSS) from a score and the mode's thresholds.
 */

import type { Rank } from '../core/types';

export const RANK_ORDER: readonly Rank[] = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];

export function computeRank(score: number, thresholds: Record<Rank, number>): Rank {
  let rank: Rank = 'D';
  for (const r of RANK_ORDER) {
    if (score >= thresholds[r]) rank = r;
  }
  return rank;
}

/** Progress 0..1 toward the next rank (1 when max rank reached). */
export function rankProgress(score: number, thresholds: Record<Rank, number>): number {
  const rank = computeRank(score, thresholds);
  const idx = RANK_ORDER.indexOf(rank);
  if (idx === RANK_ORDER.length - 1) return 1;
  const current = thresholds[rank];
  const next = thresholds[RANK_ORDER[idx + 1]!];
  if (next <= current) return 1;
  return Math.min(1, Math.max(0, (score - current) / (next - current)));
}

/** Rank index 0..6, useful for UI ordering and comparisons. */
export function rankIndex(rank: Rank): number {
  return RANK_ORDER.indexOf(rank);
}

/** True when `a` is a better rank than `b`. */
export function isBetterRank(a: Rank, b: Rank): boolean {
  return rankIndex(a) > rankIndex(b);
}