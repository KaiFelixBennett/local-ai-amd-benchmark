import type { DifficultyBounds } from '../config/types';

export interface DifficultyInput {
  /** 0..1 overall accuracy of the round so far. */
  accuracy: number;
  /** Current combo count. */
  combo: number;
  /** Smoothed reaction time in ms; 0 when no data yet. */
  reactionMs: number;
  /** Remaining time fraction 0..1 (0 for endless). */
  timeRemainingFrac: number;
  /** Misses within the last ~10 shots. */
  recentMisses: number;
  /** Score / expected score for elapsed time (0..2). */
  scoreProgress: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Transparent difficulty factor. Base 1.0 plus bounded, explainable contributions.
 * Every term is documented and clamped so a bad start can never spiral unfairly.
 */
export function computeDifficulty(input: DifficultyInput, bounds: DifficultyBounds): number {
  const accuracy = clamp(input.accuracy, 0, 1);
  const combo = clamp(input.combo, 0, 30);
  const scoreProgress = clamp(input.scoreProgress, 0, 2);
  const misses = clamp(input.recentMisses, 0, 6);
  const timeFrac = clamp(input.timeRemainingFrac, 0, 1);

  // Accuracy: 50% is neutral, 100% gives full weight, 0% gives negative weight.
  let raw = 1 + (accuracy - 0.5) * bounds.accuracyWeight;
  // Combo pressure: up to 30 stacks adds full comboWeight.
  raw += (combo / 30) * bounds.comboWeight;
  // Performance relative to expected pace.
  raw += (scoreProgress / 2) * bounds.scoreWeight;
  // Recent misses ease the director off.
  raw -= (misses / 6) * bounds.missWeight;
  // Fast reactions raise difficulty, slow ones lower it (neutral at ~800ms).
  if (input.reactionMs > 0) {
    const reactionFactor = clamp((800 - clamp(input.reactionMs, 250, 1600)) / 800, -1, 1);
    raw += reactionFactor * bounds.reactionWeight;
  }
  // Closing seconds: slight end rush only in timed rounds.
  if (timeFrac > 0 && timeFrac < 0.25) {
    raw += ((0.25 - timeFrac) / 0.25) * bounds.timeWeight;
  }
  return Math.round(clamp(raw, bounds.min, bounds.max) * 1000) / 1000;
}

export class DifficultyDirector {
  factor: number;
  private readonly bounds: DifficultyBounds;

  constructor(bounds: DifficultyBounds) {
    this.bounds = bounds;
    this.factor = clamp(1, bounds.min, bounds.max);
  }

  reset(): void {
    this.factor = clamp(1, this.bounds.min, this.bounds.max);
  }

  /** Smoothly follow the bounded target factor. */
  update(dt: number, input: DifficultyInput): number {
    const target = computeDifficulty(input, this.bounds);
    const alpha = 1 - Math.exp(-Math.max(0, dt) * this.bounds.smoothing);
    this.factor += (target - this.factor) * clamp(alpha, 0, 1);
    return this.factor;
  }

  target(input: DifficultyInput): number {
    return computeDifficulty(input, this.bounds);
  }
}

/** Spawn interval scales down with difficulty, but never faster than a floor. */
export function scaledSpawnInterval(base: number, factor: number): number {
  const divisor = clamp(factor, 0.75, 2.4);
  return Math.max(base * 0.42, base / divisor);
}

/** Target speed multiplier derived from difficulty (gentler than raw factor). */
export function difficultySpeedMul(factor: number): number {
  return 0.86 + (factor - 0.85) * 0.42;
}

export function expectedScoreAt(elapsed: number, duration: number): number {
  const progress = duration > 0 ? clamp(elapsed / duration, 0, 1) : clamp(elapsed / 60, 0, 4);
  return progress * 8000;
}

/** Smooth reaction-time average. Returns 0 for the first sample. */
export function updateReactionAverage(
  current: number,
  sampleMs: number,
  sampleWeight = 0.25
): number {
  const sample = clamp(sampleMs, 100, 4000);
  if (current <= 0) return sample;
  return current + (sample - current) * sampleWeight;
}
