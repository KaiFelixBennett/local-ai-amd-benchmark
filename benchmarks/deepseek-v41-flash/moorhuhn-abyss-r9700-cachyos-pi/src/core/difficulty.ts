import { COMBO, DIFFICULTY } from './config';

export interface DifficultyInputs {
  /** 0..1 */
  accuracy: number;
  combo: number;
  /** milliseconds between spawn and hit, averaged */
  reactionMs: number;
  /** shots fired minus hits, clamped by caller */
  misses: number;
  shots: number;
  score: number;
  par: number;
  /** remaining seconds; optional so pure callers can omit the time pressure term */
  timeLeft?: number;
  /** total round seconds; 0 or omitted disables the time pressure term */
  duration?: number;
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

export function reactionScore(reactionMs: number): number {
  if (!Number.isFinite(reactionMs)) return 0.5;
  const fast = 260;
  const slow = 1300;
  return clamp(1 - (reactionMs - fast) / (slow - fast), 0, 1);
}

/**
 * Pure target calculation for the Difficulty Director. Returns 0..1 where higher means
 * the game should push harder. Good play raises it, sloppy play lowers it.
 */
export function difficultyTarget(input: DifficultyInputs): number {
  const accuracyScore = clamp(input.accuracy, 0, 1);
  const comboScore = clamp(input.combo / 24, 0, 1);
  const reaction = reactionScore(input.reactionMs);
  const shotCount = Math.max(1, input.shots);
  const missRatio = clamp(input.misses / shotCount, 0, 1);
  const missScore = 1 - missRatio;
  const scoreScore = clamp(input.score / Math.max(1, input.par), 0, 1.5) / 1.5;

  const w = DIFFICULTY.weights;
  const raw =
    accuracyScore * w.accuracy +
    comboScore * w.combo +
    reaction * w.reaction +
    missScore * w.misses +
    scoreScore * w.score;
  const duration = Math.max(0, input.duration ?? 0);
  const timeProgress = duration > 0 ? clamp(1 - Math.max(0, input.timeLeft ?? duration) / duration, 0, 1) : 0;
  // Late-round pressure nudges the target up without letting a single phase dominate.
  const withTime = raw + timeProgress * 0.06;

  return clamp(DIFFICULTY.min + withTime * (DIFFICULTY.max - DIFFICULTY.min), DIFFICULTY.min, DIFFICULTY.max);
}

/**
 * Move the current difficulty toward the target with a capped delta so a single lucky
 * shot cannot spike the whole round.
 */
export function stepDifficulty(current: number, target: number, dtSeconds: number): number {
  const maxDelta = DIFFICULTY.maxDelta * Math.max(0, dtSeconds);
  const desired = (target - current) * DIFFICULTY.smoothing * Math.max(0, dtSeconds);
  const delta = clamp(desired, -maxDelta, maxDelta);
  return clamp(current + delta, DIFFICULTY.min, DIFFICULTY.max);
}

export function comboWindowFor(baseWindow: number, difficulty: number): number {
  const shrink = clamp((difficulty - DIFFICULTY.min) / (DIFFICULTY.max - DIFFICULTY.min), 0, 1);
  return Math.max(COMBO.minWindow, Math.round(baseWindow * (1 - shrink * COMBO.windowShrink)));
}

export function speedMultiplierFor(difficulty: number): number {
  return 0.82 + difficulty * 0.5;
}

export function spawnRateFor(difficulty: number): number {
  return 0.72 + difficulty * 0.85;
}
