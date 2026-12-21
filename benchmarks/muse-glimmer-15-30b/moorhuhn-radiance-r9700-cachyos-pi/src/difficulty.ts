/**
 * Difficulty Director – bounded, explainable adaptation.
 * The factor is clamped to [0.8, 1.5] so it can never unfairly overwhelm
 * new players or stay trivial for experts.
 */
export const DIFFICULTY_MIN = 0.8;
export const DIFFICULTY_MAX = 1.5;

export interface DifficultyInputs {
  hitRate: number; // 0..1
  combo: number;
  avgReactionMs: number;
  remainingSeconds: number;
  totalDurationSeconds: number;
  missCount: number;
  score: number;
}

export interface DifficultyInfo {
  factor: number;
  reason: string;
}

export function computeDifficultyFactor(input: DifficultyInputs): DifficultyInfo {
  let delta = 0;
  const reasons: string[] = [];

  // Good hit rate -> slightly harder
  if (input.hitRate > 0.75) {
    delta += 0.15;
    reasons.push('high accuracy');
  } else if (input.hitRate < 0.35 && input.missCount >= 4) {
    delta -= 0.12;
    reasons.push('low accuracy');
  }

  // High combo -> harder
  if (input.combo >= 10) {
    delta += 0.15;
    reasons.push('long combo');
  } else if (input.combo >= 6) {
    delta += 0.07;
  }

  // Fast reactions -> harder
  if (input.avgReactionMs > 0 && input.avgReactionMs < 280) {
    delta += 0.1;
    reasons.push('very fast reactions');
  }

  // Many misses -> easier (bounded by clamp)
  if (input.missCount >= 8) {
    delta -= 0.1;
    reasons.push('many misses');
  }

  // Late in the round -> always a bit harder (final surge)
  const elapsedRatio =
    input.totalDurationSeconds > 0
      ? 1 - input.remainingSeconds / input.totalDurationSeconds
      : 0;
  if (elapsedRatio > 0.85) {
    delta += 0.1;
    reasons.push('final phase');
  }

  const factor = clamp(DIFFICULTY_MIN + delta, DIFFICULTY_MIN, DIFFICULTY_MAX);
  return {
    factor,
    reason: reasons.length > 0 ? reasons.join(', ') : 'stable',
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}