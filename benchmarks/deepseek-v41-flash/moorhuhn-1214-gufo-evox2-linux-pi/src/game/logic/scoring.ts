import type { ScoreBreakdown } from '../../core/types';
import type { TargetTypeId } from '../../config/targets';

export type BonusKey = 'streak' | 'perfectStreak' | 'multikill' | 'swarm' | 'flawless' | 'longshot' | 'trickshot';

export const BONUS_LABEL_KEYS: Record<BonusKey, string> = {
  streak: 'bonus.streak',
  perfectStreak: 'bonus.perfectStreak',
  multikill: 'bonus.multikill',
  swarm: 'bonus.swarm',
  flawless: 'bonus.flawless',
  longshot: 'bonus.longshot',
  trickshot: 'bonus.trickshot',
};

export const BONUS_ORDER: readonly BonusKey[] = [
  'streak',
  'perfectStreak',
  'multikill',
  'swarm',
  'flawless',
  'longshot',
  'trickshot',
];

export interface HitScoreInput {
  basePoints: number;
  speed: number;
  depth: number;
  displayScale: number;
  precisionRatio: number;
  comboCount: number;
  comboStep: number;
  maxMultiplier: number;
  remainingRatio: number;
  eventMultiplier: number;
  modeFactor: number;
  bonuses?: Partial<Record<BonusKey, number>>;
  targetType?: TargetTypeId | 'boss' | 'env' | 'balloon';
  depthValue?: number;
  distance?: number;
  title?: string;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function speedFactorFor(speed: number): number {
  return round2(clamp(0.85 + (speed / 300) * 0.45, 0.95, 1.6));
}

export function depthFactorFor(depth: number): number {
  return round2(clamp(0.8 + depth * 0.25, 0.8, 1.3));
}

export function sizeFactorFor(displayScale: number): number {
  return round2(clamp(1 + (1 - displayScale) * 0.25, 0.85, 1.18));
}

export function precisionFactorFor(precisionRatio: number, perfect: boolean): number {
  if (perfect) return 1.35;
  return round2(clamp(1.1 - clamp(precisionRatio, 0, 1) * 0.18, 0.92, 1.1));
}

export function comboMultiplierFor(count: number, step: number, maxMultiplier: number): number {
  return round2(Math.min(maxMultiplier, 1 + Math.max(0, count) * step));
}

/** Faktor für die Schlussphase: In den letzten 25 % steigt der Bonus bis 1,25. */
export function timeFactorFor(remainingRatio: number): number {
  const ratio = clamp(remainingRatio, 0, 1);
  const pressure = clamp(1 - ratio / 0.25, 0, 1);
  return round2(1 + 0.25 * pressure);
}

export function isPerfectHit(precisionRatio: number): boolean {
  return clamp(precisionRatio, 0, 1) <= 0.42;
}

/** Rein deterministische Punkteberechnung, separat testbar. */
export function calculateHitScore(input: HitScoreInput): ScoreBreakdown {
  const perfect = isPerfectHit(input.precisionRatio);
  const speedFactor = speedFactorFor(input.speed);
  const depthFactor = depthFactorFor(input.depth);
  const sizeFactor = sizeFactorFor(input.displayScale);
  const precisionFactor = precisionFactorFor(input.precisionRatio, perfect);
  const comboMultiplier = comboMultiplierFor(input.comboCount, input.comboStep, input.maxMultiplier);
  const timeFactor = timeFactorFor(input.remainingRatio);
  const eventMultiplier = Math.max(0.1, input.eventMultiplier);
  const modeFactor = Math.max(0.1, input.modeFactor);

  const core = Math.max(
    1,
    Math.round(
      input.basePoints *
        speedFactor *
        depthFactor *
        sizeFactor *
        precisionFactor *
        comboMultiplier *
        timeFactor *
        eventMultiplier *
        modeFactor,
    ),
  );

  const bonuses: ScoreBreakdown['bonuses'] = [];
  for (const key of BONUS_ORDER) {
    const value = Math.round(input.bonuses?.[key] ?? 0);
    if (value > 0) {
      bonuses.push({ key, labelKey: BONUS_LABEL_KEYS[key], points: value });
    }
  }
  const bonusSum = bonuses.reduce((sum, bonus) => sum + bonus.points, 0);
  const total = Math.max(0, core + bonusSum);
  return {
    basePoints: input.basePoints,
    speedFactor,
    depthFactor,
    sizeFactor,
    precisionFactor,
    comboMultiplier,
    timeFactor,
    eventMultiplier: round2(eventMultiplier),
    modeFactor: round2(modeFactor),
    core,
    bonuses,
    total,
    perfect,
    targetType: input.targetType,
    depth: input.depthValue,
    distance: input.distance,
    title: input.title,
  };
}

export function isSignificantScore(score: ScoreBreakdown): boolean {
  const bonusSum = score.bonuses.reduce((sum, bonus) => sum + bonus.points, 0);
  return score.perfect || bonusSum > 0 || score.total >= 1500;
}

export function breakdownLineKeys(score: ScoreBreakdown): string[] {
  const keys = ['score.base', 'score.speed', 'score.depth', 'score.size', 'score.precision', 'score.combo'];
  if (score.timeFactor > 1) keys.push('score.time');
  if (score.eventMultiplier > 1) keys.push('score.event');
  if (score.modeFactor !== 1) keys.push('score.mode');
  return keys;
}
