import { BALANCE, RANK_THRESHOLDS } from '../config/balance';
import type { RoundSummary, RoundStats } from './types';

/** Determine rank D..SSS from score + accuracy thresholds (must meet both). */
export function computeRank(score: number, accuracy: number): RoundSummary['rank'] {
  for (const t of RANK_THRESHOLDS) {
    if (score >= t.minScore && accuracy >= t.minAccuracy) return t.rank;
  }
  return 'D';
}

export function computeXp(score: number, rank: RoundSummary['rank']): number {
  return Math.floor(score / BALANCE.xp.perRoundScoreDiv) + (BALANCE.xp.rankBonus[rank] ?? 0);
}

export function computeFeathers(score: number, rank: RoundSummary['rank']): number {
  return (
    Math.floor(score / BALANCE.feathers.perRoundScoreDiv) + (BALANCE.feathers.rankBonus[rank] ?? 0)
  );
}

/** Level from total XP with a linear-ramp curve. */
export function levelFromXp(totalXp: number): {
  level: number;
  xpIntoLevel: number;
  xpNeeded: number;
} {
  let level = 1;
  let remaining = totalXp;
  for (;;) {
    const need = levelXp(level);
    if (remaining < need) return { level, xpIntoLevel: remaining, xpNeeded: need };
    remaining -= need;
    level++;
    if (level > 200) return { level: 200, xpIntoLevel: 0, xpNeeded: need };
  }
}

function levelXp(level: number): number {
  return 30 + level * 25;
}

export function buildRoundSummary(
  stats: RoundStats,
  opts: { personalBest: boolean; previousBest: number },
): RoundSummary {
  const rank = computeRank(stats.score, stats.accuracy);
  return {
    ...stats,
    rank,
    xpGained: computeXp(stats.score, rank),
    feathersGained: computeFeathers(stats.score, rank),
    personalBest: opts.personalBest,
    previousBest: opts.previousBest,
    newBest: Math.max(opts.previousBest, stats.score),
  };
}
