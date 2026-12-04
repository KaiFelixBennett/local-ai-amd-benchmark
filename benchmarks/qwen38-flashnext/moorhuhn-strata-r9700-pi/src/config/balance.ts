/**
 * Central balance configuration. Every gameplay number that designers may want to
 * tune lives here (or in the sibling config files) — never inline in systems.
 */

import type { GameModeId, MapId, QualityTier } from '../core/types';

/** Fixed logical playfield. Phaser scales this to the window (FIT). */
export const VIEW = {
  width: 1600,
  height: 900,
  /** Safe band where targets may spawn / travel. */
  top: 60,
  bottom: 830,
  left: 40,
  right: 1560,
  /** HUD strip kept mostly clear of gameplay. */
  hudBand: 96,
} as const;

export const WEAPON = {
  magazineSize: 6,
  reloadMs: 900,
  /** reloading can be cancelled (keeps spent progress) while aiming */
  reloadCancelAllowed: true,
  minFireIntervalMs: 105,
  /** shots that miss cost a fraction of the combo timer */
  missComboPenalty: 0.45,
  /** Precision mode: total shots available for the whole round */
  precisionTotalAmmo: 30,
  recoilKickPx: 16,
  crosshairPulse: 0.34,
  screenshakePixels: 7,
  screenshakeDurationMs: 130,
  hitstopMs: 40,
  perfectHitstopMs: 62,
  autoReloadOnEmpty: true,
} as const;

export const SCORING = {
  /** distance from hitbox centre (0..1) below which a hit counts as perfect */
  perfectHitRatio: 0.34,
  perfectBaseBonus: 0.45,
  perfectStreakBonusPer: 0.08,
  perfectStreakMax: 0.6,
  speedFactorMin: 0.9,
  speedFactorMax: 1.65,
  /** reference speed used to normalise the speed factor (px/s) */
  speedReference: 320,
  depthFactorMin: 1.0,
  depthFactorMax: 1.9,
  sizeFactorMin: 1.0,
  sizeFactorMax: 1.55,
  /** precision inside the hitbox: dead centre gets up to +this fraction */
  precisionFactorMax: 0.35,
  multikillWindowMs: 620,
  multikillBonus: [0, 60, 160, 320, 560, 900],
  swarmBonusWindowMs: 3200,
  swarmBonus: 750,
  cleanRoundWindow: true,
  longshotDistanceRatio: 0.62,
  longshotBonus: 220,
  trickshotBonus: 480,
  noMissStreakBonusPer: 35,
  noMissStreakMax: 600,
  timeBonusPerRemainingSecond: 6,
  /** score gained from environment interactions is multiplied by this */
  envScoreScale: 1,
} as const;

export const COMBO = {
  /** combo expires this many seconds after the last hit (mode overrides) */
  baseWindowSec: 3.2,
  blitzWindowSec: 1.5,
  zenWindowSec: 5.0,
  /** multiplier grows by this per combo step and is clamped */
  step: 0.12,
  maxMultiplier: 6,
  /** soft decay: the window shrinks a little as combo grows (still bounded) */
  windowShrinkPerStep: 0.012,
  minWindowSec: 1.1,
  milestones: [5, 10, 15, 20, 30, 40],
  /** a miss removes this many combo steps (never drops below 0) */
  missComboStepsLost: 2,
  streakBonusThresholds: [3, 6, 10, 15, 22],
  streakBonusPoints: [40, 120, 260, 480, 900],
} as const;

export const RANK_THRESHOLDS: { rank: 'SSS' | 'SS' | 'S' | 'A' | 'B' | 'C' | 'D'; min: number }[] = [
  { rank: 'SSS', min: 42000 },
  { rank: 'SS', min: 32000 },
  { rank: 'S', min: 24000 },
  { rank: 'A', min: 17000 },
  { rank: 'B', min: 11000 },
  { rank: 'C', min: 6000 },
  { rank: 'D', min: 0 },
];

export const DIFFICULTY = {
  /** bounded, explainable difficulty factor */
  min: 0.6,
  max: 1.95,
  start: 0.85,
  /** growth purely from elapsed round time */
  timeGrowthPerSec: 0.0055,
  accuracyUp: 0.35,
  accuracyDown: 0.22,
  /** accuracy window (shots) considered by the director */
  sampleSize: 16,
  perfectBonusPer: 0.01,
  perfectBonusMax: 0.12,
  missReliefPer: 0.03,
  missReliefMax: 0.15,
  reactionTargetMs: 900,
  reactionInfluence: 0.18,
  /** how hard a mode pushes the ceiling */
  modeBias: {
    classic: 1,
    blitz: 1.15,
    precision: 0.92,
    endless: 1.25,
    daily: 1,
    zen: 0.5,
  } as Record<GameModeId, number>,
  /** difficulty clamps per mode, keeps zen friendly */
  modeMax: {
    classic: 1.8,
    blitz: 1.95,
    precision: 1.45,
    endless: 1.95,
    daily: 1.8,
    zen: 1.0,
  } as Record<GameModeId, number>,
  rampUpdateIntervalMs: 750,
} as const;

export const SPAWN = {
  baseIntervalMs: 900,
  minIntervalMs: 260,
  maxActiveTargets: 14,
  maxPerKindDefault: 3,
  /** first spawns appear after a calm opening */
  openingGraceMs: 1400,
} as const;

export const ROUND_PHASES = {
  defaultDurationSec: 120,
  phases: [
    { id: 'calm', from: 0, to: 0.16 },
    { id: 'ramp', from: 0.16, to: 0.38 },
    { id: 'midEvent', from: 0.38, to: 0.56 },
    { id: 'recover', from: 0.56, to: 0.66 },
    { id: 'intense', from: 0.66, to: 0.88 },
    { id: 'finale', from: 0.88, to: 1 },
  ],
} as const;

export const PARTICLE_DENSITY: Record<QualityTier, number> = {
  low: 0.35,
  medium: 0.7,
  high: 1,
};

export const QUALITY_SETTINGS: Record<
  QualityTier,
  {
    maxParticles: number;
    weatherLayers: boolean;
    parallaxLayers: number;
    maxConcurrentSfx: number;
    resolutionScale: number;
    bloom: boolean;
  }
> = {
  low: {
    maxParticles: 140,
    weatherLayers: false,
    parallaxLayers: 3,
    maxConcurrentSfx: 6,
    resolutionScale: 0.8,
    bloom: false,
  },
  medium: {
    maxParticles: 420,
    weatherLayers: true,
    parallaxLayers: 4,
    maxConcurrentSfx: 10,
    resolutionScale: 1,
    bloom: true,
  },
  high: {
    maxParticles: 900,
    weatherLayers: true,
    parallaxLayers: 5,
    maxConcurrentSfx: 14,
    resolutionScale: 1,
    bloom: true,
  },
};

export const UNLOCKS = {
  /** xp thresholds per player level (index 0 = level 2 requirement) */
  xpPerLevel: [0, 500, 1200, 2200, 3600, 5400, 7600, 10200, 13400, 17000, 21000, 26000, 32000, 40000],
  mapUnlockLevel: {
    nebelmoor: 1,
    sturmklippen: 3,
    mondbruch: 6,
  } as Record<MapId, number>,
  modeUnlockLevel: {
    classic: 1,
    blitz: 1,
    precision: 2,
    endless: 4,
    daily: 2,
    zen: 1,
  } as Record<GameModeId, number>,
  /** in-game currency ("Moosmuenze") costs for cosmetics */
  crosshairCost: [0, 300, 550, 800, 1200, 1600, 2200],
  hudSkinCost: [0, 400, 900],
  weaponSkinCost: [0, 500, 1000, 1800],
} as const;

export const XP_RULES = {
  perHit: 1,
  perPerfect: 3,
  perMultikill: 8,
  perChain: 25,
  perMiniBoss: 120,
  perEventSurvived: 15,
  rankMultiplier: {
    D: 0.5,
    C: 0.7,
    B: 0.9,
    A: 1.1,
    S: 1.4,
    SS: 1.7,
    SSS: 2.1,
  } as Record<'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS', number>,
  coinsPerScore: 0.004,
  coinsPerChain: 12,
  coinsPerMiniBoss: 60,
} as const;

export const TIMING = {
  countdownMs: 1900,
  resultsRevealMs: 260,
  maxDeltaSeconds: 0.05,
} as const;
