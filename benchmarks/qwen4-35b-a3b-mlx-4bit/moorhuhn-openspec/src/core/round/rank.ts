/** D–SSS rank evaluation from score thresholds. Pure. */

export type RankId = 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

export const RANK_THRESHOLDS: readonly { rank: RankId; minScore: number }[] = [
  { rank: 'D', minScore: 0 },
  { rank: 'C', minScore: 3_500 },
  { rank: 'B', minScore: 6_500 },
  { rank: 'A', minScore: 10_000 },
  { rank: 'S', minScore: 15_000 },
  { rank: 'SS', minScore: 21_000 },
  { rank: 'SSS', minScore: 28_000 },
];

export function rankForScore(score: number): RankId {
  let rank: RankId = 'D';
  for (const entry of RANK_THRESHOLDS) {
    if (score >= entry.minScore) rank = entry.rank;
  }
  return rank;
}