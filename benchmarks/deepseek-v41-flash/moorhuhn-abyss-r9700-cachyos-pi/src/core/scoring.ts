import { COMBO, PROGRESSION, SCORE } from './config';

export interface HitScoreInput {
  basePoints: number;
  /** target speed in px/s */
  speed: number;
  speedRange: [number, number];
  /** 0 = far background, 1 = close foreground */
  depth: number;
  /** rendered size in px */
  size: number;
  sizeRange: [number, number];
  distanceFromCenter: number;
  innerRadius: number;
  combo: number;
  timeRemaining: number;
  timeTotal: number;
  eventMultiplier: number;
  /** flat bonuses already decided by the caller (longshot, trickshot, multikill …) */
  flatBonus?: number;
}

export interface HitScoreBreakdown {
  total: number;
  base: number;
  speedFactor: number;
  depthFactor: number;
  sizeFactor: number;
  precisionFactor: number;
  comboFactor: number;
  eventFactor: number;
  timeFactor: number;
  flatBonus: number;
  perfect: boolean;
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

export function normalizedSpeed(speed: number, range: [number, number]): number {
  const span = Math.max(1, range[1] - range[0]);
  return clamp01((speed - range[0]) / span);
}

export function comboMultiplier(combo: number): number {
  const steps = Math.floor(Math.max(0, combo) / COMBO.step);
  return Math.min(COMBO.maxMultiplier, 1 + steps * COMBO.stepBonus);
}

export function isPerfectHit(distanceFromCenter: number, innerRadius: number): boolean {
  return distanceFromCenter <= Math.max(0, innerRadius);
}

/**
 * Deterministic score calculation. Every factor is exposed for the in-game breakdown UI
 * and for unit tests.
 */
export function computeHitScore(input: HitScoreInput): HitScoreBreakdown {
  const speedFactor = 1 + normalizedSpeed(input.speed, input.speedRange) * SCORE.speedWeight;
  const depthFactor = 1 + clamp01(input.depth) * SCORE.depthWeight;
  const sizeSpan = Math.max(1, input.sizeRange[1] - input.sizeRange[0]);
  const sizeNormalized = clamp01((input.size - input.sizeRange[0]) / sizeSpan);
  const sizeFactor = 1 + (1 - sizeNormalized) * SCORE.sizeWeight;
  const perfect = isPerfectHit(input.distanceFromCenter, input.innerRadius);
  const precisionFactor = perfect ? SCORE.precisionInner : SCORE.precisionOuter;
  const comboFactor = comboMultiplier(input.combo);
  const eventFactor = 1 + Math.max(0, input.eventMultiplier - 1) * SCORE.eventWeight;
  const timeFactor =
    1 + clamp01(input.timeRemaining / Math.max(1, input.timeTotal)) * SCORE.timeRemainingWeight;
  const flatBonus = Math.max(0, input.flatBonus ?? 0);

  const base = input.basePoints;
  const total = Math.round(
    base * speedFactor * depthFactor * sizeFactor * precisionFactor * comboFactor * eventFactor * timeFactor,
  ) + Math.round(flatBonus);

  return {
    total,
    base,
    speedFactor,
    depthFactor,
    sizeFactor,
    precisionFactor,
    comboFactor,
    eventFactor,
    timeFactor,
    flatBonus,
    perfect,
  };
}

export function comboAfterHit(combo: number, perfect: boolean): number {
  return combo + (perfect ? 2 : 1);
}

export function comboAfterMiss(combo: number, penaltyScale = 1): number {
  const cost = Math.max(1, Math.round(COMBO.missCost * penaltyScale));
  return Math.max(0, combo - cost);
}

/** Misses shorten the remaining combo window instead of killing it outright. */
export function comboWindowAfterMiss(currentWindow: number, baseWindow: number): number {
  return Math.max(COMBO.minWindow, Math.round(currentWindow - baseWindow * 0.18));
}

export function accuracy(hits: number, shots: number): number {
  if (shots <= 0) return 0;
  return Math.min(1, hits / shots);
}

export type Rank = 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

export interface RankResult {
  rank: Rank;
  ratio: number;
  thresholds: Record<Rank, number>;
}

export const RANK_ORDER: Rank[] = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];

/**
 * Ranks are relative to the mode par so a 30k run can be S in Precision and C in Endless.
 * SSS needs 1.35x par, keeping the top rank meaningful.
 */
export function rankFor(score: number, par: number): RankResult {
  const safePar = Math.max(1, par);
  const ratio = Math.max(0, score) / safePar;
  const thresholds: Record<Rank, number> = {
    D: 0,
    C: 0.35,
    B: 0.55,
    A: 0.75,
    S: 0.95,
    SS: 1.15,
    SSS: 1.35,
  };
  let rank: Rank = 'D';
  for (const entry of RANK_ORDER) {
    if (ratio >= thresholds[entry]) rank = entry;
  }
  return { rank, ratio, thresholds };
}

export interface RunSummaryInput {
  score: number;
  hits: number;
  shots: number;
  perfects: number;
  bestCombo: number;
  bestHit: number;
  par: number;
}

export interface RunSummary {
  rank: Rank;
  ratio: number;
  accuracy: number;
  xp: number;
  currency: number;
}

export function summarizeRun(input: RunSummaryInput): RunSummary {
  const rank = rankFor(input.score, input.par);
  const xp = Math.round(
    input.score * PROGRESSION.xpPerPoint +
      input.perfects * PROGRESSION.xpPerPerfect +
      PROGRESSION.xpRoundComplete,
  );
  const currency = Math.round(
    input.score * PROGRESSION.currencyPerPoint + PROGRESSION.currencyPerRound,
  );
  return {
    rank: rank.rank,
    ratio: rank.ratio,
    accuracy: accuracy(input.hits, input.shots),
    xp,
    currency,
  };
}

/** Longshot: the shot must cross at least this many pixels of screen. */
export function isLongshot(distancePx: number): boolean {
  return distancePx >= SCORE.longshotMinPx;
}

export function flatLongshotBonus(): number {
  return SCORE.longshotBonus;
}

export function flatMultikillBonus(kills: number): number {
  if (kills < 2) return 0;
  return Math.round(SCORE.multikillBonus * Math.min(3, kills - 1));
}

export function flatSwarmBonus(): number {
  return SCORE.swarmBonus;
}

export function flatTrickshotBonus(): number {
  return SCORE.trickshotBonus;
}
