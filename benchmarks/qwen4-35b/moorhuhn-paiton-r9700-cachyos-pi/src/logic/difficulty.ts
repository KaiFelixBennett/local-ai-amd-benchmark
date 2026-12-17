/**
 * Difficulty Director: bounded, explainable dynamic difficulty.
 *
 * Inputs: accuracy, combo, misses, score, elapsed time.
 * Output: a factor in [min, max] plus a short human-readable reason so the
 * debug overlay (and tests) can prove the adjustment is bounded and fair.
 */

export interface DifficultyConfig {
  min: number;
  max: number;
  /** How fast the factor moves toward the target. */
  smoothing: number;
  /** Accuracy window considered (seconds). */
  accuracyWindow: number;
  /** Weight of each input on the target factor. */
  weights: {
    accuracy: number;
    combo: number;
    misses: number;
    timePressure: number;
    reaction: number;
  };
}

export const DEFAULT_DIFFICULTY: DifficultyConfig = {
  min: 0.55,
  max: 1.65,
  smoothing: 0.35,
  accuracyWindow: 12,
  weights: { accuracy: 0.4, combo: 0.25, misses: 0.15, timePressure: 0.1, reaction: 0.1 },
};

export interface DifficultyInput {
  /** Hits / shots over the rolling window (0..1). 0.5 = neutral. */
  accuracy: number;
  /** Current combo streak. */
  streak: number;
  /** Misses inside the rolling window. */
  recentMisses: number;
  /** Current score (for score-driven pressure). */
  score: number;
  /** Soft par for the mode. */
  par: number;
  /** Elapsed / total round time (0..1). */
  timeProgress: number;
  /** Rolling average reaction time in ms; 0 = unknown (neutral). */
  reactionMs: number;
}

export interface DifficultyState {
  factor: number;
  /** Last dominant input, for debugging. */
  reason: string;
}

export function createDifficultyState(): DifficultyState {
  return { factor: 1, reason: "start" };
}

const clamp = (v: number, lo: number, hi: number): number =>
  Math.min(hi, Math.max(lo, v));

export function targetFactor(input: DifficultyInput, cfg: DifficultyConfig): number {
  const w = cfg.weights;
  const accTerm = (input.accuracy - 0.5) * 2 * w.accuracy; // -w..+w
  const comboTerm = clamp(input.streak / 25, 0, 1) * w.combo;
  const missTerm = -clamp(input.recentMisses / 8, 0, 1) * w.misses;
  const scoreTerm =
    clamp(input.score / Math.max(input.par, 1) - input.timeProgress, -0.5, 0.5) *
    w.timePressure *
    2;
  // Fast reactions earn pressure; slow reactions earn breathing room.
  const reactionTerm =
    input.reactionMs > 0
      ? clamp((450 - input.reactionMs) / 300, -0.5, 0.5) * w.reaction * 2
      : 0;
  return 1 + accTerm + comboTerm + missTerm + scoreTerm + reactionTerm;
}

export function updateDifficulty(
  state: DifficultyState,
  input: DifficultyInput,
  dt: number,
  cfg: DifficultyConfig = DEFAULT_DIFFICULTY,
): DifficultyState {
  const target = clamp(targetFactor(input, cfg), cfg.min, cfg.max);
  const alpha = clamp(cfg.smoothing * dt * 4, 0, 1);
  const factor = state.factor + (target - state.factor) * alpha;
  const bounded = clamp(factor, cfg.min, cfg.max);
  return {
    factor: bounded,
    reason:
      Math.abs(accTermDebug(input)) > 0.05
        ? "accuracy"
        : input.recentMisses > 3
          ? "misses"
          : input.streak > 10
            ? "combo"
            : "pace",
  };
}

function accTermDebug(input: DifficultyInput): number {
  return (input.accuracy - 0.5) * 2 * DEFAULT_DIFFICULTY.weights.accuracy;
}

/**
 * Spawn interval scaling: better players get denser spawns, worse players a
 * breather — but never beyond [minInterval, maxInterval] seconds.
 */
export function spawnIntervalFor(
  baseInterval: number,
  factor: number,
  cfg: { minInterval: number; maxInterval: number },
): number {
  const interval = baseInterval / clamp(factor, 0.3, 3);
  return clamp(interval, cfg.minInterval, cfg.maxInterval);
}