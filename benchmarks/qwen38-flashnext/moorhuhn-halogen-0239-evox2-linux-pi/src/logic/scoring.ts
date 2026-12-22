import type { ScoreBreakdown, ShotScoreInput } from './types';
import { BALANCE } from '../config/balance';

/**
 * Pure scoring math. Deterministic: same input → same breakdown.
 * The runtime assembles the input (speed/depth/size/precision come from
 * the shot, combo/event multipliers from the combo/event systems).
 */

export function isPerfectHit(distNorm: number): boolean {
  return distNorm <= BALANCE.perfectHitZoneNorm;
}

export function computeShotScore(input: ShotScoreInput): ScoreBreakdown {
  const b = BALANCE;
  const speedFactor = 1 + clamp01(input.speedNorm) * b.speedFactorGain;
  const depthFactor = 1 + (1 - clamp01(input.depth)) * b.depthFactorGain;
  const sizeFactor = 1 + (1 - clamp01(input.sizeNorm)) * b.sizeFactorGain;
  const precisionFactor = input.isPerfect
    ? b.perfectFactor
    : 1 + (1 - clamp01(input.precisionNorm)) * b.precisionFactorGain;
  const timeFactor = 1 + clamp01(input.timeLeftFrac) * b.timeFactorGain;

  const core =
    input.base *
    speedFactor *
    depthFactor *
    sizeFactor *
    precisionFactor *
    input.comboMultiplier *
    input.eventMultiplier *
    timeFactor;

  const bonusMultikill =
    input.bonuses.multikill >= b.multikillWindow.minKills
      ? b.multikillWindow.bonusPerExtraKill * (input.bonuses.multikill - 1)
      : 0;
  const bonusLongshot = input.bonuses.longshot ? b.longshotBonus : 0;
  const bonusTrickshot = input.bonuses.trickshot ? b.trickshotBonus : 0;
  const bonusSwarm = input.bonuses.swarm ? b.swarmBonus : 0;
  const bonusStreak = input.bonuses.streakBonus;

  const total = Math.round(
    core + bonusLongshot + bonusTrickshot + bonusSwarm + bonusMultikill + bonusStreak,
  );
  return {
    base: input.base,
    speedFactor,
    depthFactor,
    sizeFactor,
    precisionFactor,
    comboFactor: input.comboMultiplier,
    eventFactor: input.eventMultiplier,
    timeFactor,
    bonusLongshot,
    bonusTrickshot,
    bonusSwarm,
    bonusMultikill,
    bonusStreak,
    total,
  };
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}
