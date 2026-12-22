import type { DifficultyInput, DifficultyState } from '../../core/types';
import { clamp } from './scoring';

export const DIFFICULTY_MIN = 0.64;
export const DIFFICULTY_MAX = 1.62;

/**
 * Begrenzter, nachvollziehbarer Difficulty Director.
 * Er reagiert auf Trefferquote, Combo, Reaktionszeit, Fehlschüsse, Punktestand
 * und verbleibende Zeit. Die Anpassung ist auf ±0,32 begrenzt.
 */
export function computeDifficulty(input: DifficultyInput): DifficultyState {
  const base = clamp(input.base, DIFFICULTY_MIN, DIFFICULTY_MAX);
  if (input.deterministic) {
    return buildState(base, 0, ['daily-fixed']);
  }

  const reasons: string[] = [];
  let adaptive = 0;

  if (input.accuracy > 0.72) {
    adaptive += 0.07 + Math.min(0.05, (input.accuracy - 0.72) * 0.18);
    reasons.push('accuracy-high');
  } else if (input.accuracy < 0.38 && input.accuracy > 0) {
    adaptive -= 0.06 + Math.min(0.06, (0.38 - input.accuracy) * 0.22);
    reasons.push('accuracy-low');
  }

  if (input.combo >= 15) {
    adaptive += 0.055;
    reasons.push('combo-high');
  } else if (input.combo >= 8) {
    adaptive += 0.025;
    reasons.push('combo-warm');
  }

  if (input.reactionMs > 0) {
    if (input.reactionMs < 560) {
      adaptive += 0.05;
      reasons.push('reaction-fast');
    } else if (input.reactionMs > 1550) {
      adaptive -= 0.06;
      reasons.push('reaction-slow');
    }
  }

  if (input.recentMisses >= 3) {
    adaptive -= 0.075;
    reasons.push('misses-recent');
  } else if (input.recentMisses >= 1) {
    adaptive -= 0.025;
    reasons.push('miss');
  }

  const scoreRate = input.score / Math.max(20, input.elapsedSec);
  if (scoreRate > 260) {
    adaptive += 0.04;
    reasons.push('score-high');
  } else if (scoreRate < 70 && input.elapsedSec > 25) {
    adaptive -= 0.035;
    reasons.push('score-low');
  }

  if (input.remainingRatio < 0.14 && input.remainingRatio > 0) {
    adaptive += 0.045;
    reasons.push('final-pressure');
  }

  adaptive = clamp(adaptive, -0.32, 0.32);
  const value = clamp(base + adaptive, DIFFICULTY_MIN, DIFFICULTY_MAX);
  return buildState(value, value - base, reasons.length > 0 ? reasons : ['neutral']);
}

function buildState(value: number, adaptive: number, reason: string[]): DifficultyState {
  return {
    value,
    adaptive,
    spawnRateMult: round2(clamp(0.68 + value * 0.32, 0.88, 1.4)),
    speedMult: round2(clamp(0.76 + value * 0.24, 0.92, 1.2)),
    specialChance: round2(clamp((value - 0.78) * 0.36, 0.03, 0.32)),
    maxTargetsBonus: Math.max(-1, Math.min(2, Math.round((value - 1) * 3))) || 0,
    reason,
  };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
