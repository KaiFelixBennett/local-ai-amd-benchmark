/**
 * Central balance values. Modes override individual fields; systems only read
 * these typed objects so tuning never requires touching gameplay code.
 */

export interface WeaponConfig {
  magazineSize: number;
  /** Minimum time between two shots. */
  fireCooldownMs: number;
  /** Delay before the first shell goes in. */
  reloadStartMs: number;
  /** Time per inserted shell. */
  shellInsertMs: number;
  autoReload: boolean;
  /** Spare shells outside the magazine, null = unlimited. */
  reserveAmmo: number | null;
  /** Radius (screen px) of the shot's hit test around the crosshair centre. */
  shotRadius: number;
}

export type MissPenaltyMode = 'reset' | 'halve' | 'subtract';

export interface ComboConfig {
  /** Seconds the combo stays alive after a hit at combo 1. */
  baseWindowSec: number;
  /** Lower bound for the window at high combos. */
  minWindowSec: number;
  /** Window reduction per combo step. */
  windowShrinkPerHit: number;
  hitsPerTier: number;
  multiplierPerTier: number;
  maxMultiplier: number;
  missPenalty: MissPenaltyMode;
  /** Amount for 'subtract'. */
  missSubtract: number;
  /** Fraction of the window granted again after a timeout decay step. */
  decayWindowFraction: number;
  /** A milestone event every N combo. */
  milestoneEvery: number;
}

export interface ScoringConfig {
  speedRef: number;
  speedSpan: number;
  speedWeight: number;
  depthWeight: number;
  /** Hitbox radius (px, on screen) considered "normal size". */
  sizeRef: number;
  sizeWeight: number;
  precisionWeight: number;
  perfectBonus: number;
  /** Normalised ellipse distance <= this counts as perfect (overridden per target). */
  finaleFraction: number;
  finaleMultiplier: number;
  longshotDepth: number;
  longshotBonus: number;
  trickshotBonus: number;
  multikillBonusPerExtra: number;
  swarmBonusPerMember: number;
  swarmWindowSec: number;
  streakMilestones: readonly number[];
  streakBonus: number;
  perfectStreakMilestones: readonly number[];
  perfectStreakBonus: number;
  /** Bonus per hit while the round has no miss yet ("flawless"). */
  flawlessBonusPerHit: number;
  /** Hits whose total reaches this are "significant" and show a breakdown. */
  breakdownThreshold: number;
  roundStep: number;
}

export interface DifficultyConfig {
  min: number;
  max: number;
  start: number;
  /** Max change of the factor per second – keeps adaptation smooth and readable. */
  maxChangePerSec: number;
  targetAccuracy: number;
  /** Reaction time (s) considered average. */
  referenceReactionSec: number;
  weights: {
    accuracy: number;
    combo: number;
    reaction: number;
    misses: number;
    scorePace: number;
    time: number;
  };
  /** Combo that counts as "strong". */
  comboRef: number;
  /** Misses per minute considered struggling. */
  missesPerMinuteRef: number;
  /** Seconds before adaptation starts (not enough data yet). */
  warmupSec: number;
}

export interface SpawnConfig {
  baseIntervalSec: number;
  minIntervalSec: number;
  intervalJitter: number;
  maxActive: number;
  groupCooldownSec: number;
  specialCooldownSec: number;
}

export interface ProgressionConfig {
  xpPerScore: number;
  xpPerHit: number;
  xpPerPerfect: number;
  xpRankBonus: Record<string, number>;
  quillsPerScore: number;
  levelBaseXp: number;
  levelGrowthXp: number;
  maxLevel: number;
}

export const WEAPON: WeaponConfig = {
  magazineSize: 6,
  fireCooldownMs: 115,
  reloadStartMs: 140,
  shellInsertMs: 115,
  autoReload: true,
  reserveAmmo: null,
  shotRadius: 10,
};

export const COMBO: ComboConfig = {
  baseWindowSec: 2.6,
  minWindowSec: 1.2,
  windowShrinkPerHit: 0.05,
  hitsPerTier: 5,
  multiplierPerTier: 0.5,
  maxMultiplier: 6,
  missPenalty: 'halve',
  missSubtract: 3,
  decayWindowFraction: 0.55,
  milestoneEvery: 10,
};

export const SCORING: ScoringConfig = {
  speedRef: 200,
  speedSpan: 600,
  speedWeight: 0.5,
  depthWeight: 0.6,
  sizeRef: 46,
  sizeWeight: 0.4,
  precisionWeight: 0.25,
  perfectBonus: 0.5,
  finaleFraction: 0.13,
  finaleMultiplier: 1.25,
  longshotDepth: 0.72,
  longshotBonus: 60,
  trickshotBonus: 150,
  multikillBonusPerExtra: 120,
  swarmBonusPerMember: 80,
  swarmWindowSec: 3,
  streakMilestones: [10, 20, 30, 50, 75, 100],
  streakBonus: 150,
  perfectStreakMilestones: [3, 5, 8, 12],
  perfectStreakBonus: 120,
  flawlessBonusPerHit: 5,
  breakdownThreshold: 250,
  roundStep: 5,
};

export const DIFFICULTY: DifficultyConfig = {
  min: 0.78,
  max: 1.38,
  start: 1,
  maxChangePerSec: 0.035,
  targetAccuracy: 0.55,
  referenceReactionSec: 1.6,
  weights: { accuracy: 0.32, combo: 0.18, reaction: 0.14, misses: 0.16, scorePace: 0.12, time: 0.08 },
  comboRef: 20,
  missesPerMinuteRef: 14,
  warmupSec: 8,
};

export const SPAWN: SpawnConfig = {
  baseIntervalSec: 0.85,
  minIntervalSec: 0.26,
  intervalJitter: 0.35,
  maxActive: 22,
  groupCooldownSec: 9,
  specialCooldownSec: 6,
};

export const PROGRESSION: ProgressionConfig = {
  xpPerScore: 1 / 30,
  xpPerHit: 2,
  xpPerPerfect: 3,
  xpRankBonus: { D: 0, C: 20, B: 50, A: 90, S: 140, SS: 200, SSS: 300 },
  quillsPerScore: 1 / 250,
  levelBaseXp: 350,
  levelGrowthXp: 180,
  maxLevel: 50,
};
