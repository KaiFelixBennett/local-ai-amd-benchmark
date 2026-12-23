/**
 * Central balancing values. Everything that shapes game feel lives here so
 * tweaking never requires touching system code.
 */
import type { ModeId } from '../core/types';

export const GAME_W = 1280;
export const GAME_H = 720;

export const BALANCE = {
  weapon: {
    magSize: 6,
    reloadMs: 1150,
    fireCooldownMs: 140,
    autoReloadDelayMs: 180,
    dryFireSoundCooldownMs: 250,
  },
  precision: {
    totalAmmo: 48,
    reloadMs: 1400,
  },
  combo: {
    windowMs: 4200,
    /** hits per multiplier step */
    step: 3,
    stepBonus: 0.25,
    maxMultiplier: 4,
    /** multiplier kept after a miss (misses "damage" the combo) */
    missRetention: 0.5,
    /** combo below this is wiped entirely by a miss */
    missWipeBelow: 3,
    streakBonusEvery: 5,
    streakBonusPoints: 150,
    perfectStreakBonusEvery: 3,
    perfectStreakBonusPoints: 250,
  },
  scoring: {
    perfectPrecision: 0.38, // inner hitbox fraction = perfect
    grazePrecision: 0.82,
    perfectBonus: 0.5, // +50%
    grazePenalty: 0.25, // -25%
    speedFactorPer100: 0.05, // +5% per 100 px/s
    depthBonusFar: 0.45, // small far targets worth up to +45%
    sizePenaltySmall: 0.35, // tiny targets worth up to +35%
    timeUrgencyMax: 0.3, // late-round hits worth up to +30%
    longshotDistancePx: 620,
    longshotBonus: 0.35,
    trickshotBonus: 0.6,
    swarmBonus: 400,
    swarmWindowMs: 3000,
    multikillWindowMs: 900,
    multikillBonusPerExtra: 100,
    noMissMilestone: 10,
    noMissMilestoneBonus: 200,
    decoyPenalty: -120,
    missComboDamage: true,
  },
  xp: {
    perScorePoint: 0.02,
    featherPerScore: 0.01,
    bossBonus: 25,
  },
  director: {
    minFactor: 0.75,
    maxFactor: 1.45,
    /** how strongly the director reacts */
    responsiveness: 0.25,
    easeBelowAccuracy: 0.32,
    boostAboveAccuracy: 0.62,
  },
  spawn: {
    baseIntervalMs: 1500,
    minIntervalMs: 420,
    maxConcurrentBase: 5,
    maxConcurrentHard: 9,
    offscreenMargin: 90,
    despawnGraceMs: 4000,
  },
  endless: {
    missLimit: 40,
    rampPerMinute: 0.16,
  },
  zen: {
    durationMs: 180_000,
  },
  rounds: {
    classicMs: 120_000,
    blitzMs: 60_000,
    precisionMs: 75_000,
    dailyMs: 120_000,
  },
  slowmo: {
    timeScale: 0.45,
    durationMs: 2600,
  },
  hitstopMs: 24,
  bossHitstopMs: 90,
} as const;

export const MODE_ORDER: ModeId[] = ['classic', 'blitz', 'precision', 'endless', 'daily', 'zen'];

export function modeDurationMs(mode: ModeId): number {
  switch (mode) {
    case 'classic':
      return BALANCE.rounds.classicMs;
    case 'blitz':
      return BALANCE.rounds.blitzMs;
    case 'precision':
      return BALANCE.rounds.precisionMs;
    case 'daily':
      return BALANCE.rounds.dailyMs;
    case 'zen':
      return BALANCE.zen.durationMs;
    case 'endless':
      return Number.POSITIVE_INFINITY;
  }
}
