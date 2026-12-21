/**
 * Deterministic hit score calculation with a human readable breakdown.
 */
import type { ScoringConfig } from '../config/balance';
import { clamp01, roundTo } from '../core/math';

export type ScoreLineKey =
  | 'base'
  | 'speed'
  | 'depth'
  | 'size'
  | 'precision'
  | 'perfect'
  | 'combo'
  | 'event'
  | 'finale'
  | 'spotlight'
  | 'longshot'
  | 'trickshot'
  | 'multikill'
  | 'swarm'
  | 'flawless'
  | 'armor';

export interface ScoreLine {
  key: ScoreLineKey;
  /** Points for additive lines, factor for multiplicative lines. */
  value: number;
  multiplicative: boolean;
}

export interface HitScoreInput {
  baseScore: number;
  /** Current speed in px/s. */
  speed: number;
  /** 0 near .. 1 far. */
  depth: number;
  /** On-screen hitbox radius (average of rx, ry) in px. */
  size: number;
  /** Normalised ellipse distance of the shot: 0 centre, 1 edge. */
  precision: number;
  perfect: boolean;
  comboMultiplier: number;
  /** Fraction of the round time remaining (null for untimed modes). */
  timeRemainingFraction: number | null;
  eventMultiplier: number;
  spotlight: boolean;
  trickshot: boolean;
  /** Number of targets hit by the same shot (1 = single). */
  multikill: number;
  flawless: boolean;
}

export interface HitScoreResult {
  total: number;
  lines: ScoreLine[];
  longshot: boolean;
  significant: boolean;
}

export function computeHitScore(input: HitScoreInput, cfg: ScoringConfig): HitScoreResult {
  const lines: ScoreLine[] = [];
  const base = Math.max(0, input.baseScore);
  lines.push({ key: 'base', value: base, multiplicative: false });

  const speedFactor = clamp01((input.speed - cfg.speedRef) / cfg.speedSpan);
  const speedBonus = Math.round(base * speedFactor * cfg.speedWeight);
  if (speedBonus > 0) lines.push({ key: 'speed', value: speedBonus, multiplicative: false });

  const depthBonus = Math.round(base * clamp01(input.depth) * cfg.depthWeight);
  if (depthBonus > 0) lines.push({ key: 'depth', value: depthBonus, multiplicative: false });

  const sizeBonus = Math.round(base * clamp01(1 - input.size / cfg.sizeRef) * cfg.sizeWeight);
  if (sizeBonus > 0) lines.push({ key: 'size', value: sizeBonus, multiplicative: false });

  let precisionBonus: number;
  if (input.perfect) {
    precisionBonus = Math.round(base * cfg.perfectBonus);
    lines.push({ key: 'perfect', value: precisionBonus, multiplicative: false });
  } else {
    precisionBonus = Math.round(base * clamp01(1 - input.precision) * cfg.precisionWeight);
    if (precisionBonus > 0) lines.push({ key: 'precision', value: precisionBonus, multiplicative: false });
  }

  const subtotal = base + speedBonus + depthBonus + sizeBonus + precisionBonus;

  let multiplier = 1;
  if (input.comboMultiplier > 1) {
    multiplier *= input.comboMultiplier;
    lines.push({ key: 'combo', value: input.comboMultiplier, multiplicative: true });
  }
  if (input.eventMultiplier !== 1) {
    multiplier *= input.eventMultiplier;
    lines.push({ key: 'event', value: input.eventMultiplier, multiplicative: true });
  }
  if (input.timeRemainingFraction !== null && input.timeRemainingFraction <= cfg.finaleFraction) {
    multiplier *= cfg.finaleMultiplier;
    lines.push({ key: 'finale', value: cfg.finaleMultiplier, multiplicative: true });
  }
  if (input.spotlight) {
    multiplier *= 2;
    lines.push({ key: 'spotlight', value: 2, multiplicative: true });
  }

  let total = roundTo(subtotal * multiplier, cfg.roundStep);

  const longshot = input.depth >= cfg.longshotDepth;
  if (longshot) {
    total += cfg.longshotBonus;
    lines.push({ key: 'longshot', value: cfg.longshotBonus, multiplicative: false });
  }
  if (input.trickshot) {
    total += cfg.trickshotBonus;
    lines.push({ key: 'trickshot', value: cfg.trickshotBonus, multiplicative: false });
  }
  if (input.multikill > 1) {
    const bonus = cfg.multikillBonusPerExtra * (input.multikill - 1);
    total += bonus;
    lines.push({ key: 'multikill', value: bonus, multiplicative: false });
  }
  if (input.flawless && cfg.flawlessBonusPerHit > 0) {
    total += cfg.flawlessBonusPerHit;
    lines.push({ key: 'flawless', value: cfg.flawlessBonusPerHit, multiplicative: false });
  }

  return { total, lines, longshot, significant: total >= cfg.breakdownThreshold };
}

/** Swarm bonus when every member of a formation fell within the window. */
export function computeSwarmBonus(
  members: number,
  hitTimesSec: readonly number[],
  cfg: ScoringConfig,
): number {
  if (members <= 1 || hitTimesSec.length < members) return 0;
  const sorted = [...hitTimesSec].sort((a, b) => a - b);
  const span = sorted[sorted.length - 1]! - sorted[0]!;
  if (span > cfg.swarmWindowSec) return 0;
  return cfg.swarmBonusPerMember * members;
}

/** Bonus reached when crossing a streak milestone, 0 otherwise. */
export function streakMilestoneBonus(streak: number, cfg: ScoringConfig): number {
  const idx = cfg.streakMilestones.indexOf(streak);
  return idx < 0 ? 0 : cfg.streakBonus * (idx + 1);
}

export function perfectStreakMilestoneBonus(perfectStreak: number, cfg: ScoringConfig): number {
  const idx = cfg.perfectStreakMilestones.indexOf(perfectStreak);
  return idx < 0 ? 0 : cfg.perfectStreakBonus * (idx + 1);
}
