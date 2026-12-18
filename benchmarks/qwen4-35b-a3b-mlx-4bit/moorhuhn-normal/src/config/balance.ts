/**
 * Central balancing values. Everything tunable lives here or in the sibling
 * config files — no hard-coded magic numbers inside gameplay systems.
 */

import type { ModeId, Rank } from '../core/types';

export const WORLD = {
  width: 1280,
  height: 720,
  /** Birds never fly below this y (ground line) or above -margin. */
  groundY: 660,
  skyTop: -60,
} as const;

export const WEAPON = {
  magazineSize: 6,
  reloadMs: 900,
  /** Delay after the last shot before auto-reload kicks in. */
  autoReloadDelayMs: 320,
  /** Precision mode: limited reserve, no auto reload. */
  precision: {
    reserveAmmo: 24,
    reloadMs: 1100,
  },
} as const;

export const SCORING = {
  /** Reference speed for the speed bonus (px/s). */
  refSpeed: 220,
  speedBonusMax: 0.3,
  depthBonusMax: 0.25,
  sizeBonusMax: 0.25,
  precisionBonusMax: 0.35,
  perfectBonus: 0.5,
  /** Clutch bonus: hits later in the round are worth slightly more. */
  clutchBonusMax: 0.2,
  swarmBonus: 0.5,
  trickBonus: 0.75,
  longshotBonus: 0.5,
  /** Multiplier applied per combo step on top of the subtotal. */
  comboStepBonus: 0.25,
  /** Täuscher penalty: fraction of its base value lost. */
  decoyPenalty: 0.6,
} as const;

export const COMBO = {
  classic: {
    windowMs: 4200,
    step: 4,
    increment: 0.25,
    maxMultiplier: 3,
    missPenalty: 'halve' as const,
    milestoneEvery: 10,
  },
  blitz: {
    windowMs: 2600,
    step: 2,
    increment: 0.5,
    maxMultiplier: 5,
    missPenalty: 'halve' as const,
    milestoneEvery: 8,
  },
  precision: {
    windowMs: 5000,
    step: 3,
    increment: 0.34,
    maxMultiplier: 4,
    missPenalty: 'break' as const,
    milestoneEvery: 6,
  },
  endless: {
    windowMs: 3800,
    step: 3,
    increment: 0.3,
    maxMultiplier: 4,
    missPenalty: 'halve' as const,
    milestoneEvery: 10,
  },
  daily: {
    windowMs: 4200,
    step: 4,
    increment: 0.25,
    maxMultiplier: 3,
    missPenalty: 'halve' as const,
    milestoneEvery: 10,
  },
  zen: {
    windowMs: 8000,
    step: 4,
    increment: 0.25,
    maxMultiplier: 3,
    missPenalty: 'none' as const,
    milestoneEvery: 10,
  },
} as const;

export type ComboPreset = (typeof COMBO)[keyof typeof COMBO];

export const RANK_THRESHOLDS: Record<ModeId, Record<Rank, number>> = {
  classic: { D: 0, C: 4000, B: 9000, A: 15000, S: 22000, SS: 30000, SSS: 40000 },
  blitz: { D: 0, C: 3000, B: 7000, A: 12000, S: 18000, SS: 25000, SSS: 33000 },
  precision: { D: 0, C: 2500, B: 5500, A: 9500, S: 14000, SS: 19000, SSS: 25000 },
  endless: { D: 0, C: 8000, B: 18000, A: 32000, S: 50000, SS: 75000, SSS: 110000 },
  daily: { D: 0, C: 4000, B: 9000, A: 15000, S: 22000, SS: 30000, SSS: 40000 },
  zen: { D: 0, C: 2000, B: 5000, A: 9000, S: 14000, SS: 20000, SSS: 28000 },
};

export const DIRECTOR = {
  baseIntervalMs: 1500,
  minIntervalMs: 520,
  maxIntervalMs: 2800,
  /** Exponential smoothing factor for the intensity signal. */
  smoothing: 0.2,
  /** Accuracy above/below this drives intensity up/down. */
  targetAccuracy: 0.72,
  /** Reaction time (ms) considered "fast". */
  fastReactionMs: 900,
  slowReactionMs: 1800,
  /** Soft cap for low player levels so beginners are not overwhelmed. */
  levelSoftCap: [
    { maxLevel: 2, cap: 0.55 },
    { maxLevel: 4, cap: 0.75 },
    { maxLevel: 99, cap: 1 },
  ] as const,
  /** How many misses in a row before the director relaxes. */
  missRelaxThreshold: 4,
} as const;

export const XP = {
  /** XP = score * factor + flat bonus per rank. */
  scoreFactor: 0.08,
  rankBonus: { D: 10, C: 25, B: 50, A: 90, S: 150, SS: 240, SSS: 400 } as Record<Rank, number>,
  /** Cumulative XP needed to reach level n (1-indexed): 200 * (n-1)^1.5. */
  curveBase: 200,
  curveExponent: 1.5,
  maxLevel: 50,
} as const;

export function xpForLevel(level: number): number {
  const n = Math.max(1, Math.min(XP.maxLevel, level));
  return Math.round(XP.curveBase * Math.pow(n - 1, XP.curveExponent));
}

export const FX = {
  screenshakeShot: 0.12,
  screenshakeHit: 0.22,
  screenshakeBossHit: 0.4,
  screenshakeExplosion: 0.8,
  hitstopMs: 28,
  hitstopBossMs: 55,
  slowMoScale: 0.35,
  slowMoMs: 700,
  /** Max simultaneous particles per emitter family (quality-scaled). */
  particles: { low: 60, medium: 140, high: 260 },
  maxActiveSfx: 24,
} as const;

export const ENDLESS = {
  patienceMax: 100,
  patienceMissCost: 12,
  patienceHitGain: 4,
  /** Difficulty ramp: intensity += rampPerMinute each minute. */
  rampPerMinute: 0.18,
  /** Boss appears every N minutes of survival. */
  bossEveryMs: 75_000,
} as const;

export const SPAWN = {
  /** Max concurrently alive birds (excluding bosses). */
  maxActive: 14,
  /** Formation sizes for swarm targets. */
  swarmMin: 4,
  swarmMax: 7,
  /** Delay between individual members of a formation. */
  formationDelayMs: 180,
  /** How long a missed bird keeps fleeing before despawning (ms). */
  fleeMs: 1400,
} as const;

export const SAVE_KEY = 'moorland-mayhem-featherstorm:save';
export const SAVE_VERSION = 3;