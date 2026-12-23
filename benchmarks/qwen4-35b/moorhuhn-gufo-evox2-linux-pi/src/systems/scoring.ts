/** Pure score computation. Deterministic and unit-testable. */
import { BALANCE } from '../config/balance';
import { clamp01 } from '../core/math';
import type { HitQuality } from '../core/types';

export interface HitScoreInput {
  baseScore: number;
  /** current target speed px/s */
  targetSpeed: number;
  /** 0 = far/small, 1 = near/big */
  depth: number;
  /** rendered scale at hit time */
  scale: number;
  /** 0 = dead center, 1 = hitbox edge */
  precision: number;
  /** combo count BEFORE this hit */
  comboBefore: number;
  /** remaining time fraction 0..1 (1 for untimed modes) */
  timeLeftFrac: number;
  /** active event multiplier */
  eventMultiplier: number;
  /** distance from screen center in px (longshot detection) */
  centerDistancePx: number;
  /** flat bonus (chains, swarm completion, props…) */
  flatBonus?: number;
}

export interface ScoreFactor {
  key: string;
  mult: number;
}

export interface ScoreBreakdown {
  total: number;
  base: number;
  factors: ScoreFactor[];
  quality: HitQuality;
  perfect: boolean;
  graze: boolean;
  longshot: boolean;
}

export function hitQuality(precision: number, perfectRatio: number): HitQuality {
  if (precision <= perfectRatio) return 'perfect';
  if (precision <= BALANCE.scoring.grazePrecision) return 'good';
  return 'graze';
}

/** Combo multiplier for a given combo count. */
export function comboMultiplier(combo: number): number {
  const c = BALANCE.combo;
  const steps = Math.floor(combo / c.step);
  return Math.min(c.maxMultiplier, 1 + steps * c.stepBonus);
}

/**
 * Compute the full score for one hit. All factors are multiplicative and
 * listed for the results breakdown UI.
 */
export function computeHitScore(input: HitScoreInput): ScoreBreakdown {
  const quality = hitQuality(input.precision, 0.4); // refined by caller when needed
  return computeHitScoreWith(input, quality);
}

export function computeHitScoreWith(input: HitScoreInput, quality: HitQuality): ScoreBreakdown {
  const s = BALANCE.scoring;
  const factors: ScoreFactor[] = [];

  // speed factor: faster targets are worth more
  const speedMult = 1 + Math.min(0.4, (input.targetSpeed / 100) * s.speedFactorPer100);
  if (speedMult > 1.001) factors.push({ key: 'speed', mult: speedMult });

  // depth factor: far (small) targets are worth more
  const depthMult = 1 + clamp01(0.5 - input.depth) * 2 * s.depthBonusFar;
  if (depthMult > 1.001) factors.push({ key: 'depth', mult: depthMult });

  // size factor: small targets are worth more
  const sizeMult = 1 + clamp01(1 - input.scale) * s.sizePenaltySmall;
  if (sizeMult > 1.001) factors.push({ key: 'size', mult: sizeMult });

  // precision
  let precisionMult = 1;
  if (quality === 'perfect') precisionMult = 1 + s.perfectBonus;
  if (quality === 'graze') precisionMult = 1 - s.grazePenalty;
  if (precisionMult !== 1) factors.push({ key: quality, mult: precisionMult });

  // combo multiplier
  const comboMult = comboMultiplier(input.comboBefore);
  if (comboMult > 1.001) factors.push({ key: 'combo', mult: comboMult });

  // time urgency: late hits count more
  const urgency = clamp01((0.25 - input.timeLeftFrac) / 0.25) * s.timeUrgencyMax;
  const timeMult = 1 + urgency;
  if (timeMult > 1.001) factors.push({ key: 'timeUrgency', mult: timeMult });

  // longshot
  const longshot = input.centerDistancePx >= s.longshotDistancePx;
  const longshotMult = longshot ? 1 + s.longshotBonus : 1;
  if (longshot) factors.push({ key: 'longshot', mult: longshotMult });

  // event multiplier
  const eventMult = Math.max(0.1, input.eventMultiplier);
  if (eventMult > 1.001) factors.push({ key: 'event', mult: eventMult });

  let total = input.baseScore;
  for (const f of factors) total *= f.mult;
  if (input.flatBonus) total += input.flatBonus;

  return {
    total: Math.max(1, Math.round(total)),
    base: input.baseScore,
    factors,
    quality,
    perfect: quality === 'perfect',
    graze: quality === 'graze',
    longshot,
  };
}

/** Bonus points for combo streak milestones. Returns 0 when none apply. */
export function comboStreakBonus(newCombo: number): number {
  const c = BALANCE.combo;
  if (newCombo > 0 && newCombo % c.streakBonusEvery === 0) return c.streakBonusPoints;
  return 0;
}

export function perfectStreakBonus(streak: number): number {
  const c = BALANCE.combo;
  if (streak > 0 && streak % c.perfectStreakBonusEvery === 0) return c.perfectStreakBonusPoints;
  return 0;
}

/** Multikill bonus for the Nth kill inside the multikill window. */
export function multikillBonus(killsInWindow: number): number {
  if (killsInWindow <= 1) return 0;
  return (killsInWindow - 1) * BALANCE.scoring.multikillBonusPerExtra;
}

/** No-miss milestone bonus. */
export function noMissBonus(noMissStreak: number): number {
  if (noMissStreak > 0 && noMissStreak % BALANCE.scoring.noMissMilestone === 0) {
    return BALANCE.scoring.noMissMilestoneBonus;
  }
  return 0;
}
