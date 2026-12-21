/**
 * Pure scoring, combo and rank logic – no Phaser dependency, fully testable.
 * Balance values mirror the spec: base value is modified by speed, depth,
 * size, precision, combo and event multipliers.
 */

export const COMBO_WINDOW_MS = 3500;
export const MAX_MULTIPLIER = 5;
export const MIN_MULTIPLIER = 1;

export type Rank = 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

export interface HitFactors {
  basePoints: number;
  /** 0..1 – fraction of the target's speed range */
  speedFactor: number;
  /** true if the hit was inside the inner (perfect) hitbox */
  isPerfect: boolean;
  /** apparent depth: 0 = far background, 1 = very close foreground */
  depth: number;
  /** 0..1 – how large the target is relative to the average */
  sizeFactor: number;
  /** current combo count before this hit */
  combo: number;
  /** active event multiplier (e.g. 2 during Featherstorm) */
  eventMultiplier: number;
  /** true if the hit is a swarm member */
  isSwarmMember: boolean;
  /** true if the target was moving away fast (longshot) */
  isLongshot: boolean;
  /** true if a trickshot (hit while diving / behind foreground) */
  isTrickshot: boolean;
  /** true if the hit was against a mini-boss */
  isBossHit: boolean;
}

export interface ScoreBreakdown {
  base: number;
  speedBonus: number;
  depthBonus: number;
  sizeBonus: number;
  perfectBonus: number;
  comboBonus: number;
  eventBonus: number;
  total: number;
  multiplier: number;
}

export function comboMultiplier(combo: number): number {
  // +10% per combo hit, capped at MAX_MULTIPLIER
  const mult = 1 + Math.max(0, combo - 1) * 0.1;
  return Math.min(MAX_MULTIPLIER, Math.round(mult * 10) / 10);
}

export function calculateHitScore(f: HitFactors): ScoreBreakdown {
  const speedBonus = Math.round(f.basePoints * 0.25 * clamp01(f.speedFactor));
  const depthBonus = Math.round(f.basePoints * 0.2 * clamp01(f.depth));
  const sizeBonus = Math.round(f.basePoints * 0.15 * clamp01(f.sizeFactor));
  const perfectBonus = f.isPerfect ? Math.round(f.basePoints * 0.5) : 0;
  const comboBonus = Math.round(f.basePoints * 0.1 * Math.min(f.combo, 20));
  const subtotal = f.basePoints + speedBonus + depthBonus + sizeBonus + perfectBonus + comboBonus;
  const eventBonus = f.eventMultiplier > 1 ? subtotal * (f.eventMultiplier - 1) : 0;
  // Cap event multiplier at 3x total
  const cappedTotal = Math.min(
    Math.round(subtotal * f.eventMultiplier),
    subtotal * 3,
  );
  const total = cappedTotal;
  return {
    base: f.basePoints,
    speedBonus,
    depthBonus,
    sizeBonus,
    perfectBonus,
    comboBonus,
    eventBonus: Math.round(eventBonus),
    total,
    multiplier: f.eventMultiplier,
  };
}

export function isPerfectHit(distance: number, hitRadius: number): boolean {
  return distance <= hitRadius * 0.4;
}

export function getRank(
  score: number,
  accuracy: number,
  perfectRatio: number,
): Rank {
  // Combined evaluation: score thresholds combined with accuracy/precision.
  // A very low accuracy can never yield a high rank.
  if (accuracy < 0.25) return 'D';
  if (score < 400 || accuracy < 0.35) return 'D';
  if (score < 900 || accuracy < 0.4) return 'C';
  if (score < 1500 || accuracy < 0.45) return 'B';
  if (score < 2400 || accuracy < 0.5) return 'A';
  if (score < 3400 || accuracy < 0.55) return 'S';
  if (score < 4600 || accuracy < 0.6) return 'SS';
  // SSS requires both very high score and precision.
  if (perfectRatio < 0.08 && score < 5200) return 'SS';
  return 'SSS';
}

export function rankPoints(rank: Rank): number {
  switch (rank) {
    case 'D':
      return 0;
    case 'C':
      return 5;
    case 'B':
      return 10;
    case 'A':
      return 20;
    case 'S':
      return 30;
    case 'SS':
      return 50;
    case 'SSS':
      return 80;
  }
}

export function xpForRound(score: number, hits: number, rank: Rank): number {
  return Math.max(0, Math.floor(score / 20) + hits * 2 + rankPoints(rank));
}

export function levelFromXp(xp: number): number {
  // Level grows quadratically; level 1 at 0 XP.
  return Math.floor(Math.sqrt(Math.max(0, xp) / 100)) + 1;
}

export function xpForNextLevel(level: number): number {
  return level * level * 100;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function feathersForScore(score: number): number {
  return Math.floor(score / 100);
}