/**
 * Pure score computation. Deterministic and side-effect free so it can be
 * unit-tested without a browser.
 *
 * Score factors (see spec "Treffer- und Punktesystem"):
 * base value, target speed, depth, size, precision, perfect hit, combo,
 * clutch (remaining time), event multiplier, swarm/trickshot/longshot bonuses.
 */

import { SCORING } from '../config/balance';

export interface ShotInput {
  /** Base point value of the target. */
  basePoints: number;
  /** Target speed in px/s at the moment of the hit. */
  speed: number;
  /** Depth 0 (far) .. 1 (near). Farther = more points. */
  depth: number;
  /** Normalised size 0 (small) .. 1 (large). Smaller = more points. */
  sizeNorm: number;
  /** Hit precision 0 (edge) .. 1 (center). */
  precision: number;
  perfect: boolean;
  /** Current combo multiplier (>= 1). */
  comboMultiplier: number;
  /** Fraction of round time left, 0..1 (used for the clutch bonus). */
  timeLeftFrac: number;
  /** Active event multiplier (>= 1). */
  eventMultiplier: number;
  longshot: boolean;
  trickshot: boolean;
  swarmBonus: boolean;
  /** Flat extra bonus from streaks (e.g. perfect streak). */
  streakBonus: number;
  /** Mode score multiplier. */
  scoreMul: number;
}

export interface ScoreBreakdown {
  base: number;
  speedBonus: number;
  depthBonus: number;
  sizeBonus: number;
  precisionBonus: number;
  perfectBonus: number;
  clutchBonus: number;
  swarmBonusPoints: number;
  trickBonusPoints: number;
  longshotBonusPoints: number;
  streakBonusPoints: number;
  eventBonusPoints: number;
  comboBonusPoints: number;
  /** Final rounded total (after mode multiplier). */
  total: number;
  /** Subtotal before combo/event/mode multipliers (for UI display). */
  subtotal: number;
}

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

export function computeShotScore(input: ShotInput): ScoreBreakdown {
  const base = Math.max(0, input.basePoints);

  // Speed: faster targets are worth up to +30%.
  const speedFactor = clamp((input.speed - SCORING.refSpeed * 0.5) / SCORING.refSpeed, 0, 1);
  const speedBonus = base * SCORING.speedBonusMax * speedFactor;

  // Depth: farther (smaller depth value) = more points, up to +25%.
  const depthBonus = base * SCORING.depthBonusMax * clamp(1 - input.depth, 0, 1);

  // Size: smaller = more points, up to +25%.
  const sizeBonus = base * SCORING.sizeBonusMax * clamp(1 - input.sizeNorm, 0, 1);

  // Precision: center hits up to +35%.
  const precisionBonus = base * SCORING.precisionBonusMax * clamp(input.precision, 0, 1);

  // Perfect hit: flat +50% of base.
  const perfectBonus = input.perfect ? base * SCORING.perfectBonus : 0;

  const preCombo =
    base + speedBonus + depthBonus + sizeBonus + precisionBonus + perfectBonus + input.streakBonus;

  // Clutch: later in the round = slightly more (up to +20%).
  const clutchBonus = preCombo * SCORING.clutchBonusMax * clamp(1 - input.timeLeftFrac, 0, 1);

  // Flat situational bonuses.
  const swarmBonusPoints = input.swarmBonus ? preCombo * SCORING.swarmBonus : 0;
  const trickBonusPoints = input.trickshot ? preCombo * SCORING.trickBonus : 0;
  const longshotBonusPoints = input.longshot ? preCombo * SCORING.longshotBonus : 0;

  const withSituational = preCombo + clutchBonus + swarmBonusPoints + trickBonusPoints + longshotBonusPoints;

  // Event multiplier adds a fraction of the subtotal.
  const eventBonusPoints = withSituational * Math.max(0, input.eventMultiplier - 1);

  // Combo multiplier: each step above 1 adds SCORING.comboStepBonus of the subtotal.
  const comboSteps = Math.max(0, input.comboMultiplier - 1);
  const comboBonusPoints = (withSituational + eventBonusPoints) * comboSteps * SCORING.comboStepBonus;

  const subtotal = Math.round(
    base + speedBonus + depthBonus + sizeBonus + precisionBonus + perfectBonus + input.streakBonus,
  );
  const totalRaw =
    (withSituational + eventBonusPoints + comboBonusPoints) * Math.max(0, input.scoreMul);

  return {
    base: Math.round(base),
    speedBonus: Math.round(speedBonus),
    depthBonus: Math.round(depthBonus),
    sizeBonus: Math.round(sizeBonus),
    precisionBonus: Math.round(precisionBonus),
    perfectBonus: Math.round(perfectBonus),
    clutchBonus: Math.round(clutchBonus),
    swarmBonusPoints: Math.round(swarmBonusPoints),
    trickBonusPoints: Math.round(trickBonusPoints),
    longshotBonusPoints: Math.round(longshotBonusPoints),
    streakBonusPoints: Math.round(input.streakBonus),
    eventBonusPoints: Math.round(eventBonusPoints),
    comboBonusPoints: Math.round(comboBonusPoints),
    total: Math.max(0, Math.round(totalRaw)),
    subtotal,
  };
}

/** Precision 0..1 from a normalized radial distance (0 = center, 1 = edge). */
export function precisionFromDistance(normDist: number): number {
  return clamp(1 - normDist, 0, 1);
}

/** Normalised size 0..1 from a scale factor (0.5 → 0, 1.3 → 1). */
export function sizeNormFromScale(scale: number): number {
  return clamp((scale - 0.5) / 0.8, 0, 1);
}

/** True when the hit is a longshot: far AND small. */
export function isLongshot(depth: number, sizeNorm: number): boolean {
  return depth < 0.35 && sizeNorm < 0.45;
}