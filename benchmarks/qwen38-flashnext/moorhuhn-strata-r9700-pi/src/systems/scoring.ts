/**
 * Pure scoring maths. Deterministic: same inputs → same output, which makes it
 * unit testable and keeps the display layer from inventing numbers.
 */

import { COMBO, SCORING } from '../config/balance';
import { clamp, clamp01, lerp } from '../core/math';

export interface ScoreInput {
  baseScore: number;
  /** effective travel speed in px/s */
  speed: number;
  /** 0 = foreground, 1 = far background */
  depth: number;
  /** render scale of the target (1 = nominal size) */
  scale: number;
  /** distance from hitbox centre divided by hitbox radius (0 = dead centre) */
  hitDistanceRatio: number;
  /** radius (relative to hitbox) that counts as a perfect hit */
  perfectRadiusRatio: number;
  /** combo count *after* this hit */
  combo: number;
  multiplier: number;
  perfectStreak: number;
  eventMultiplier: number;
  /** extra multiplier from scenery / chains / bosses */
  sceneryMultiplier: number;
  multikillIndex: number;
  longshot: boolean;
  trickshot: boolean;
  swarmBonus: boolean;
  swarmBonusKey: string;
  noMissStreak: number;
  streakIndex: number;
}

export interface ScoreBonusLine {
  key: string;
  points: number;
}

export interface ScoreResult {
  total: number;
  perfect: boolean;
  factors: {
    base: number;
    speed: number;
    depth: number;
    size: number;
    precision: number;
    combo: number;
    event: number;
    scenery: number;
  };
  bonuses: ScoreBonusLine[];
  /** raw product before bonuses (useful for debug + breakdown) */
  product: number;
}

export function isPerfectHit(hitDistanceRatio: number, perfectRadiusRatio: number): boolean {
  return hitDistanceRatio >= 0 && hitDistanceRatio <= perfectRadiusRatio;
}

export function speedFactor(speed: number): number {
  const norm = speed / SCORING.speedReference;
  return clamp(norm, SCORING.speedFactorMin, SCORING.speedFactorMax);
}

export function depthFactor(depth: number): number {
  return lerp(SCORING.depthFactorMin, SCORING.depthFactorMax, clamp01(depth));
}

/** smaller targets are worth more */
export function sizeFactor(scale: number): number {
  const norm = clamp01((scale - 0.45) / (1.5 - 0.45));
  return lerp(SCORING.sizeFactorMax, SCORING.sizeFactorMin, norm);
}

export function precisionFactor(hitDistanceRatio: number, perfect: boolean): number {
  const centered = 1 - clamp01(hitDistanceRatio);
  let factor = 1 + SCORING.precisionFactorMax * centered;
  if (perfect) factor += SCORING.perfectBaseBonus;
  return factor;
}

export function perfectStreakBonus(streak: number): number {
  if (streak <= 1) return 0;
  return Math.min(SCORING.perfectStreakMax, (streak - 1) * SCORING.perfectStreakBonusPer);
}

export function comboMultiplier(combo: number, maxMultiplier = COMBO.maxMultiplier): number {
  return Math.min(maxMultiplier, 1 + Math.max(0, combo - 1) * COMBO.step);
}

export function multikillBonus(index: number): number {
  if (index <= 0) return 0;
  const table = SCORING.multikillBonus;
  return table[Math.min(index, table.length - 1)] ?? 0;
}

export function streakBonus(streak: number): { bonus: number; index: number } | null {
  for (let i = COMBO.streakBonusThresholds.length - 1; i >= 0; i--) {
    if (streak === COMBO.streakBonusThresholds[i]) {
      return { bonus: COMBO.streakBonusPoints[i] ?? 0, index: i };
    }
  }
  return null;
}

export function computeScore(input: ScoreInput): ScoreResult {
  const perfect = isPerfectHit(input.hitDistanceRatio, input.perfectRadiusRatio);

  const fSpeed = speedFactor(input.speed);
  const fDepth = depthFactor(input.depth);
  const fSize = sizeFactor(input.scale);
  const fPrecision = precisionFactor(input.hitDistanceRatio, perfect) + perfectStreakBonus(input.perfectStreak);
  const fCombo = Math.max(1, input.multiplier);
  const fEvent = Math.max(0.1, input.eventMultiplier);
  const fScenery = Math.max(0.1, input.sceneryMultiplier);

  const product =
    input.baseScore * fSpeed * fDepth * fSize * fPrecision * fCombo * fEvent * fScenery;

  const bonuses: ScoreBonusLine[] = [];

  const mk = multikillBonus(input.multikillIndex);
  if (mk > 0) bonuses.push({ key: 'bonus.multikill', points: mk });

  if (input.longshot) bonuses.push({ key: 'hud.longshot', points: SCORING.longshotBonus });
  if (input.trickshot) bonuses.push({ key: 'hud.trickshot', points: SCORING.trickshotBonus });
  if (input.swarmBonus) bonuses.push({ key: input.swarmBonusKey, points: SCORING.swarmBonus });

  const sb = streakBonus(input.streakIndex);
  if (sb) bonuses.push({ key: 'bonus.streak', points: sb.bonus });

  if (input.noMissStreak > 0) {
    const clean = Math.min(SCORING.noMissStreakMax, input.noMissStreak * SCORING.noMissStreakBonusPer);
    if (clean > 0) bonuses.push({ key: 'bonus.noMiss', points: clean });
  }

  const bonusTotal = bonuses.reduce((sum, b) => sum + b.points, 0);
  const total = Math.max(1, Math.round(product + bonusTotal));

  return {
    total,
    perfect,
    factors: {
      base: input.baseScore,
      speed: fSpeed,
      depth: fDepth,
      size: fSize,
      precision: fPrecision,
      combo: fCombo,
      event: fEvent,
      scenery: fScenery,
    },
    bonuses,
    product,
  };
}

/** Rounds the breakdown for display and keeps only meaningful lines. */
export function scoreBreakdownLines(result: ScoreResult): { key: string; value: string }[] {
  const f = result.factors;
  const line = (key: string, value: number, suffix = '×'): { key: string; value: string } => ({
    key,
    value: `${value.toFixed(2)}${suffix}`,
  });
  const lines = [
    line('results.breakdown.base', f.base, ''),
    line('results.breakdown.speed', f.speed),
    line('results.breakdown.depth', f.depth),
    line('results.breakdown.precision', f.precision),
    line('results.breakdown.combo', f.combo),
  ];
  if (f.event !== 1) lines.push(line('results.breakdown.event', f.event));
  if (f.scenery !== 1) lines.push(line('results.breakdown.bonus', f.scenery));
  for (const bonus of result.bonuses) {
    lines.push({ key: bonus.key, value: `+${Math.round(bonus.points)}` });
  }
  return lines;
}

/** Time bonus applied once when a fixed-length round ends. */
export function timeBonus(remainingSeconds: number, perSecond: number): number {
  if (perSecond <= 0) return 0;
  return Math.round(Math.max(0, remainingSeconds) * perSecond);
}

export function accuracyOf(hits: number, shots: number): number {
  if (shots <= 0) return 0;
  return clamp01(hits / shots);
}
