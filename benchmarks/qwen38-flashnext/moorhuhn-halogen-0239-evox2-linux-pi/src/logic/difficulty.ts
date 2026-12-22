import type { DiffDirectorInput } from './types';

export interface DirectorConfig {
  min: number;
  max: number;
  /** How strongly each signal pushes the factor. */
  hitRateGain: number; // above baseline hit rate → push up
  comboGain: number;
  reactionGain: number; // fast reactions → push up
  missPenalty: number; // many misses → pull down
  lateGameBoost: number; // extra pressure when little time remains
  baselineScore: number; // expected score at 50% time for this mode
  /** Max change per adjustment step (rate limit for predictability). */
  maxStep: number;
  /** Adjustment interval in seconds. */
  adjustEverySec: number;
  baselineHitRate: number;
  baselineReactionMs: number;
}

/**
 * Difficulty Director: bounded, step-limited, explainable.
 * Computes a target factor from player signals; the runtime eases toward it.
 */
export class DifficultyDirector {
  factor: number;
  private cfg: DirectorConfig;
  private sinceAdjust = 0;
  private target: number;

  constructor(cfg: DirectorConfig, initial = 1) {
    this.cfg = cfg;
    this.factor = clamp(initial, cfg.min, cfg.max);
    this.target = this.factor;
  }

  /** Pure computation of the desired factor for a given input. */
  desiredFactor(input: DiffDirectorInput): number {
    const c = this.cfg;
    let f = 1;
    const hitRateDelta = clamp01(input.hitRate) - c.baselineHitRate;
    if (hitRateDelta > 0) f += hitRateDelta * c.hitRateGain;
    else f += hitRateDelta * 0.6; // weaker pull toward baseline for bad accuracy
    f += clamp01(input.comboLevel / 4) * c.comboGain;
    if (input.avgReactionMs > 0 && input.avgReactionMs < c.baselineReactionMs) {
      f += (1 - input.avgReactionMs / c.baselineReactionMs) * c.reactionGain;
    }
    f -= Math.min(input.misses, 12) * c.missPenalty;
    if (c.baselineScore > 0) f += Math.max(0, input.score / c.baselineScore - 0.5) * 0.4;
    if (input.timeLeftFrac < 0.25) f += (0.25 - input.timeLeftFrac) * c.lateGameBoost;
    return clamp(f, c.min, c.max);
  }

  /** Step the director; returns the new factor. Rate-limited by adjustEverySec. */
  tick(dt: number, input: DiffDirectorInput): number {
    this.sinceAdjust += dt;
    if (this.sinceAdjust >= this.cfg.adjustEverySec) {
      this.sinceAdjust = 0;
      this.target = this.desiredFactor(input);
      const delta = this.target - this.factor;
      const step = Math.min(Math.abs(delta), this.cfg.maxStep) * Math.sign(delta);
      this.factor = clamp(this.factor + step, this.cfg.min, this.cfg.max);
    }
    return this.factor;
  }

  reset(factor = 1): void {
    this.factor = clamp(factor, this.cfg.min, this.cfg.max);
    this.target = this.factor;
    this.sinceAdjust = 0;
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
function clamp01(v: number): number {
  return clamp(v, 0, 1);
}
