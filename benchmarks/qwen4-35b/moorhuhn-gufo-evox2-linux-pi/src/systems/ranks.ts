/** Rank computation D..SSS. Pure and testable. */
import type { ModeId, RankId } from '../core/types';

export const RANKS: RankId[] = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];

export const RANK_COLORS: Record<RankId, string> = {
  D: '#9aa0a6',
  C: '#8fb98f',
  B: '#6fb7e8',
  A: '#b58fe8',
  S: '#f2a541',
  SS: '#ff7a4d',
  SSS: '#ffd75e',
};

/** Base score thresholds per rank (classic-like reference). */
const BASE_THRESHOLDS: Record<RankId, number> = {
  D: 0,
  C: 2500,
  B: 6000,
  A: 11000,
  S: 18000,
  SS: 27000,
  SSS: 38000,
};

/** Mode multipliers on the thresholds (harder modes demand less raw score). */
const MODE_SCALE: Partial<Record<ModeId, number>> = {
  classic: 1,
  blitz: 0.55,
  precision: 0.7,
  endless: 0.85,
  daily: 1,
  zen: 0.5,
};

export interface RankInput {
  score: number;
  mode: ModeId;
  /** 0..1 */
  accuracy: number;
  bestCombo: number;
}

/**
 * Rank is derived from score, then adjusted by accuracy: high accuracy lifts
 * the rank by up to one step, terrible accuracy can sink it by one step.
 */
export function computeRank(input: RankInput): RankId {
  const scale = MODE_SCALE[input.mode] ?? 1;
  // effective score: reward accuracy a bit in the ranking formula
  const accFactor = 0.75 + input.accuracy * 0.5; // 0.75 .. 1.25
  const comboBoost = Math.min(0.15, input.bestCombo * 0.002);
  const effective = input.score * accFactor * (1 + comboBoost);

  let idx = 0;
  for (let i = 0; i < RANKS.length; i++) {
    if (effective >= BASE_THRESHOLDS[RANKS[i]] * scale) idx = i;
  }

  return RANKS[Math.max(0, Math.min(RANKS.length - 1, idx))];
}

export function rankIndex(rank: RankId): number {
  return RANKS.indexOf(rank);
}

export function rankLabel(rank: RankId): string {
  return rank;
}

/** Is this rank "spectacular" (confetti territory)? */
export function isTopRank(rank: RankId): boolean {
  return rankIndex(rank) >= rankIndex('S');
}
