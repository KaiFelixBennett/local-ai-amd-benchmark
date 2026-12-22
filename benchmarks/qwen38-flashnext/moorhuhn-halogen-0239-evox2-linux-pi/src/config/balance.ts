/** Central balance configuration. All gameplay tuning lives here. */

export interface ComboTier {
  at: number;
  mult: number;
}
export interface ComboBalance {
  tiers: ComboTier[];
  windowSec: number;
  shrinkPerHitSec: number;
  minWindowSec: number;
  missPenaltyFactor: number;
  milestones: number[];
  streakBonuses: { at: number; bonus: number }[];
  perfectStreakBonus: { at: number; bonus: number }[];
  multikill: { windowSec: number; minKills: number; bonusPerExtraKill: number };
}
export interface AmmoBalance {
  magazineSize: number;
  reloadTimeSec: number;
  autoReloadOnEmpty: boolean;
  totalReserve: number | null;
  allowTacticalReload: boolean;
  blockAfterShotSec: number;
}
export interface RankThreshold {
  rank: 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';
  minScore: number;
  minAccuracy: number;
}

export const BALANCE = {
  perfectHitZoneNorm: 0.4,
  speedFactorGain: 0.6,
  depthFactorGain: 0.7,
  sizeFactorGain: 0.5,
  precisionFactorGain: 0.4,
  perfectFactor: 2.0,
  timeFactorGain: 0.25,
  longshotDepthThreshold: 0.3,
  longshotBonus: 120,
  trickshotBonus: 250,
  swarmBonus: 300,
  multikillWindow: { windowSec: 0.8, minKills: 2, bonusPerExtraKill: 80 },
  difficulty: {
    min: 0.75,
    max: 1.7,
    hitRateGain: 1.2,
    comboGain: 0.25,
    reactionGain: 0.3,
    missPenalty: 0.015,
    lateGameBoost: 0.8,
    baselineScore: 3500,
    maxStep: 0.12,
    adjustEverySec: 8,
    baselineHitRate: 0.6,
    baselineReactionMs: 2200,
  },
  xp: {
    perRoundScoreDiv: 12,
    rankBonus: { D: 0, C: 20, B: 45, A: 80, S: 140, SS: 220, SSS: 350 } as Record<string, number>,
  },
  feathers: {
    perRoundScoreDiv: 40,
    rankBonus: { D: 5, C: 10, B: 15, A: 25, S: 40, SS: 60, SSS: 100 } as Record<string, number>,
  },
};

export const COMBO_BALANCE: ComboBalance = {
  tiers: [
    { at: 3, mult: 1.2 },
    { at: 6, mult: 1.5 },
    { at: 10, mult: 2 },
    { at: 15, mult: 2.5 },
    { at: 25, mult: 3.5 },
  ],
  windowSec: 3.2,
  shrinkPerHitSec: 0.06,
  minWindowSec: 2.2,
  missPenaltyFactor: 0.6,
  milestones: [10, 25, 50],
  streakBonuses: [
    { at: 10, bonus: 150 },
    { at: 20, bonus: 400 },
    { at: 35, bonus: 900 },
  ],
  perfectStreakBonus: [{ at: 5, bonus: 500 }],
  multikill: { windowSec: 0.8, minKills: 2, bonusPerExtraKill: 80 },
};

export const AMMO_BALANCE: AmmoBalance = {
  magazineSize: 6,
  reloadTimeSec: 1.05,
  autoReloadOnEmpty: true,
  totalReserve: null,
  allowTacticalReload: true,
  blockAfterShotSec: 0.08,
};

export const RANK_THRESHOLDS: RankThreshold[] = [
  { rank: 'SSS', minScore: 12000, minAccuracy: 0.75 },
  { rank: 'SS', minScore: 9000, minAccuracy: 0.7 },
  { rank: 'S', minScore: 7000, minAccuracy: 0.65 },
  { rank: 'A', minScore: 5000, minAccuracy: 0.55 },
  { rank: 'B', minScore: 3200, minAccuracy: 0.5 },
  { rank: 'C', minScore: 1800, minAccuracy: 0.4 },
  { rank: 'D', minScore: 0, minAccuracy: 0 },
];

export function xpForLevel(level: number): number {
  return 30 + level * 25;
}
