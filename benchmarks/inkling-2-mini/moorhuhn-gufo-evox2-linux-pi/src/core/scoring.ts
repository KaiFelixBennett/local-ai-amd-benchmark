/**
 * Pure scoring logic — no Phaser, no DOM. Fully unit-testable.
 */
import type { ModeConfig } from './config';
import { BASE_RANK_THRESHOLDS, COMBO, PERFECT, SCORE_RULES } from './config';
import type { RankId } from './types';

export interface ScoreInput {
  basePoints: number;
  speed: number; // px/s
  size: number; // scale (1 = normal)
  depth: number; // 1 = far, 3 = close
  /** 0 = dead center → 1 = at hitbox edge */
  precision: number;
  comboMultiplier: number; // current combo multiplier (1 = none)
  eventMultiplier: number; // active event bonus (usually 1)
  perfect: boolean;
  longshot: boolean;
  trickshot: boolean;
  multikill: boolean;
  warmsCompleted: boolean;
  perfectStreak: boolean;
}

export interface ScoreBreakdown {
  total: number;
  parts: { label: string; amount: number }[];
}

export function comboMultiplier(combo: number): number {
  const tier = Math.floor(combo / COMBO.tierSize);
  return Math.min(COMBO.maxMult, 1 + COMBO.multiplierPerTier * tier);
}

export function isPerfectHit(precision: number): boolean {
  return precision <= PERFECT.innerFraction;
}

export function calcPoints(input: ScoreInput): ScoreBreakdown {
  const {
    basePoints, speed, size, depth, precision,
    comboMultiplier: comboMult, eventMultiplier,
    perfect, longshot, trickshot, multikill, warmsCompleted, perfectStreak,
  } = input;

  const parts: { label: string; amount: number }[] = [];
  let total = basePoints;
  parts.push({ label: 'base', amount: total });

  // speed bonus (up to +100% at ~520 px/s)
  const speedBonus = Math.min(1.0, (speed / 520) * SCORE_RULES.speedFactorPerPxPerSec);
  const speedPart = Math.round(basePoints * speedBonus);
  if (speedPart > 0) parts.push({ label: 'speed', amount: speedPart });
  total += speedPart;

  // depth bonus: background targets (smaller depth) pay 15% more
  const depthBonus = Math.max(0, (3 - depth) / 2) * (SCORE_RULES.depthFactorBase - 1);
  const depthPart = Math.round(basePoints * depthBonus);
  if (depthPart > 0) parts.push({ label: 'depth', amount: depthPart });
  total += depthPart;

  // precision bonus: closer to center → more. Centre (0) gives +25%, edge (1) gives 0%.
  const precisionBonus = Math.max(0, (1 - precision) * 0.25);
  const precisionPart = Math.round(basePoints * precisionBonus);
  if (precisionPart > 0) parts.push({ label: 'precision', amount: precisionPart });
  total += precisionPart;

  // small size bonus
  if (size < 0.7) {
    const smallPart = Math.round(basePoints * (SCORE_RULES.smallTargetBonus - 1));
    if (smallPart > 0) parts.push({ label: 'small', amount: smallPart });
    total += smallPart;
  }

  // perfect bonus
  if (perfect) {
    const perfectPart = Math.round(basePoints * (SCORE_RULES.perfectMultiplier - 1));
    parts.push({ label: 'perfect', amount: perfectPart });
    total += perfectPart;
  }

  // longshot
  if (longshot) {
    const longshotPart = Math.round(basePoints * (SCORE_RULES.longshotBonus - 1));
    parts.push({ label: 'longshot', amount: longshotPart });
    total += longshotPart;
  }

  // trickshot
  if (trickshot) {
    const trickshotPart = Math.round(basePoints * (SCORE_RULES.trickshotBonus - 1));
    parts.push({ label: 'trickshot', amount: trickshotPart });
    total += trickshotPart;
  }

  // multikill
  if (multikill) {
    const multiPart = Math.round(basePoints * (SCORE_RULES.multikillBonus - 1));
    parts.push({ label: 'multikill', amount: multiPart });
    total += multiPart;
  }

  // swarm bonus
  if (warmsCompleted) {
    const warmsPart = Math.round(basePoints * (SCORE_RULES.warmsBonus - 1));
    parts.push({ label: 'swarm', amount: warmsPart });
    total += warmsPart;
  }

  // perfect streak bonus
  if (perfectStreak) {
    const streakPart = Math.round(basePoints * (SCORE_RULES.perfectStreakBonus - 1));
    parts.push({ label: 'streak', amount: streakPart });
    total += streakPart;
  }

  // multiplicative factors
  const eventPart = Math.round(total * (eventMultiplier - 1));
  if (eventPart > 0) parts.push({ label: 'event', amount: eventPart });
  total += eventPart;

  const comboPart = Math.round(total * (comboMult - 1));
  if (comboPart > 0) parts.push({ label: 'combo', amount: comboPart });
  total += comboPart;

  // cap
  if (total > 999999) total = 999999;

  return { total, parts };
}

// ---------------------------------------------------------------------------
// Ranks
// ---------------------------------------------------------------------------
export function computeRank(score: number, mode: ModeConfig): RankId {
  const scale = mode.rankScale;
  let rank: RankId = 'D';
  for (const t of BASE_RANK_THRESHOLDS) {
    if (score >= t.points * scale) rank = t.rank;
  }
  return rank;
}

export function rankProgress(score: number, mode: ModeConfig): { rank: RankId; next: RankId | null; progress: number } {
  const scale = mode.rankScale;
  const thresholds = BASE_RANK_THRESHOLDS.map((t) => ({ rank: t.rank, points: t.points * scale }));
  const idx = thresholds.findIndex((t) => score < t.points);
  const current = idx === -1 ? thresholds[thresholds.length - 1]! : thresholds[idx - 1];
  const next = idx === -1 ? null : thresholds[idx]!;
  const prevPoints = current ? current.points : 0;
  const nextPoints = next ? next.points : prevPoints + 1;
  const progress = next ? Math.min(1, Math.max(0, (score - prevPoints) / (nextPoints - prevPoints))) : 1;
  const rank = computeRank(score, mode);
  return { rank, next: next ? next.rank : null, progress };
}

/** XP needed to reach level n (1-based). */
export function xpForLevel(level: number): number {
  return 400 + (level - 1) * 650;
}

/** Compute (level, xpInLevel, xpForNext) from total XP. */
export function xpToLevel(totalXp: number): { level: number; xpInLevel: number; xpNeeded: number } {
  let level = 1;
  let remaining = totalXp;
  while (remaining >= xpForLevel(level)) {
    remaining -= xpForLevel(level);
    level++;
  }
  return { level, xpInLevel: remaining, xpNeeded: xpForLevel(level) };
}
