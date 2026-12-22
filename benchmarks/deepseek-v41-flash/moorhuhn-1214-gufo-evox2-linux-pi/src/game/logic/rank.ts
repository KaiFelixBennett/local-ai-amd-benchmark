import { MODE_CONFIGS, type ModeId } from '../../config/modes';
import type { Rank } from '../../core/types';

/** Basisschwellen für eine ausgewogene 120-Sekunden-Runde. */
export const BASE_RANK_THRESHOLDS: readonly number[] = [0, 3000, 7000, 13000, 22000, 34000, 52000];
export const RANK_ORDER: readonly Rank[] = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];

export function rankThresholds(modeId: ModeId, elapsedMs = 120_000): number[] {
  const mode = MODE_CONFIGS[modeId];
  const endlessScale = mode.endless ? Math.min(4, Math.max(0.3, elapsedMs / 120_000)) : 1;
  const scale = mode.rankScale * endlessScale;
  if (modeId === 'tutorial') return [0, 10_000, 20_000, 30_000, 40_000, 50_000, 60_000];
  return BASE_RANK_THRESHOLDS.map((value) => Math.round(value * scale));
}

export function calculateRank(score: number, modeId: ModeId, elapsedMs = 120_000): Rank {
  if (modeId === 'tutorial') return 'D';
  const thresholds = rankThresholds(modeId, elapsedMs);
  const safeScore = Math.max(0, score);
  let rankIndex = 0;
  for (let i = 0; i < thresholds.length; i++) {
    const threshold = thresholds[i] ?? Number.MAX_SAFE_INTEGER;
    if (safeScore >= threshold) rankIndex = i;
  }
  return RANK_ORDER[rankIndex] ?? 'D';
}

export interface RankProgress {
  rank: Rank;
  index: number;
  currentThreshold: number;
  nextRank: Rank | null;
  nextThreshold: number | null;
  fraction: number;
  thresholds: number[];
}

export function rankProgress(score: number, modeId: ModeId, elapsedMs = 120_000): RankProgress {
  const thresholds = rankThresholds(modeId, elapsedMs);
  const rank = calculateRank(score, modeId, elapsedMs);
  const index = RANK_ORDER.indexOf(rank);
  const currentThreshold = thresholds[index] ?? 0;
  const nextThreshold = index < RANK_ORDER.length - 1 ? (thresholds[index + 1] ?? null) : null;
  const nextRank = index < RANK_ORDER.length - 1 ? (RANK_ORDER[index + 1] ?? null) : null;
  const safeScore = Math.max(0, score);
  const fraction =
    nextThreshold === null
      ? 1
      : Math.max(0, Math.min(1, (safeScore - currentThreshold) / Math.max(1, nextThreshold - currentThreshold)));
  return { rank, index, currentThreshold, nextRank, nextThreshold, fraction, thresholds };
}

export function rankLabelKey(rank: Rank): string {
  return `rank.${rank}`;
}
