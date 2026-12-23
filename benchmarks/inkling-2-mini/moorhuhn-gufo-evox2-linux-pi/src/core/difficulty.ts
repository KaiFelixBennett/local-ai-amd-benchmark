/**
 * Difficulty Director — bounded, smoothed, fully deterministic given the same stats.
 * Targets hard-but-fair: increases with player skill, decreases with struggle.
 */
import { DIFFICULTY } from './config';
import type { ModeConfig } from './config';

export interface DifficultyInputs {
  hits: number;
  shots: number;
  misses: number;
  avgReactionMs: number | null; // average reaction time of hits; null = unknown
  currentCombo: number;
  timeLeftMs: number | null; // null = endless
  score: number;
  previousBest: number; // best score in this mode (for gate)
  mode: ModeConfig;
}

export class DifficultyDirector {
  private current: number;
  private readonly mode: ModeConfig;

  constructor(mode: ModeConfig, initial = 1) {
    this.mode = mode;
    const cap = Math.min(DIFFICULTY.max, mode.difficultyCap);
    this.current = Math.min(Math.max(initial, DIFFICULTY.min), cap);
  }

  get value(): number {
    return this.current;
  }

  cap(): number {
    return Math.min(DIFFICULTY.max, this.mode.difficultyCap);
  }

  /** Raw target score (before smoothing). Range: [0.8, cap]. */
  target(inputs: DifficultyInputs): number {
    const cap = this.cap();
    let target = 1;

    const hitRate = inputs.shots > 0 ? inputs.hits / inputs.shots : 0.6;
    if (hitRate < DIFFICULTY.hitRateLow) target -= 0.35;
    else if (hitRate > DIFFICULTY.hitRateHigh) target += 0.25;

    const reaction = inputs.avgReactionMs;
    if (reaction !== null && reaction < DIFFICULTY.reactionFastMs) target += 0.2;
    else if (reaction !== null && reaction > DIFFICULTY.reactionSlowMs) target -= 0.15;

    if (inputs.currentCombo >= 25) target += 0.15;
    else if (inputs.currentCombo >= 10) target += 0.08;

    if (inputs.timeLeftMs !== null) {
      if (inputs.timeLeftMs < 15000) target += 0.15; // final-seconds whoop
      if (inputs.timeLeftMs > 90000) target -= 0.12; // calm start
    } else {
      // endless: ramp with elapsed time instead
      target += 0.1;
    }

    // don't over-push near/at previous best
    if (inputs.previousBest > 0 && inputs.score >= inputs.previousBest * DIFFICULTY.scoreGateRatio) {
      target -= 0.1;
    }

    return Math.min(Math.max(target, DIFFICULTY.min), cap);
  }

  step(dtMs: number, inputs: DifficultyInputs): number {
    const t = this.target(inputs);
    const rate = DIFFICULTY.adjustRate * (dtMs / 1000);
    this.current += (t - this.current) * Math.min(1, rate);
    return this.current;
  }
}
