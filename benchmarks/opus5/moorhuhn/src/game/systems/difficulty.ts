/**
 * Difficulty Director: estimates player skill from live performance and moves a
 * bounded difficulty factor toward it at a limited rate. Every contribution is
 * exposed so the debug overlay can explain why the game got harder or easier.
 */
import type { DifficultyConfig } from '../config/balance';
import { approach, clamp } from '../core/math';

export interface PerformanceSample {
  elapsedSec: number;
  shots: number;
  hits: number;
  misses: number;
  combo: number;
  /** Average reaction time in seconds, null if not measured yet. */
  avgReactionSec: number | null;
  score: number;
  /** Score per second a par player achieves. */
  parScorePerSec: number;
  /** 0..1 progress through the round (or cycle). */
  timeProgress: number;
}

export interface DifficultyBreakdown {
  accuracy: number;
  combo: number;
  reaction: number;
  misses: number;
  scorePace: number;
  time: number;
  skill: number;
  target: number;
}

export function emptyBreakdown(start: number): DifficultyBreakdown {
  return { accuracy: 0, combo: 0, reaction: 0, misses: 0, scorePace: 0, time: 0, skill: 0, target: start };
}

/** Pure computation of the target factor and its weighted contributions. */
export function computeDifficultyTarget(
  sample: PerformanceSample,
  cfg: DifficultyConfig,
  adaptive: boolean,
  out: DifficultyBreakdown = emptyBreakdown(cfg.start),
): DifficultyBreakdown {
  const w = cfg.weights;
  const time = clamp(sample.timeProgress, 0, 1) * w.time;
  if (!adaptive || sample.elapsedSec < cfg.warmupSec) {
    out.accuracy = 0;
    out.combo = 0;
    out.reaction = 0;
    out.misses = 0;
    out.scorePace = 0;
    out.time = adaptive ? 0 : time;
    out.skill = out.time;
    out.target = clamp(cfg.start + out.skill * 0.6, cfg.min, cfg.max);
    return out;
  }
  const accuracy =
    sample.shots >= 5 ? clamp((sample.hits / sample.shots - cfg.targetAccuracy) / 0.35, -1, 1) : 0;
  const combo = clamp(sample.combo / cfg.comboRef, 0, 1);
  const reaction =
    sample.avgReactionSec === null
      ? 0
      : clamp((cfg.referenceReactionSec - sample.avgReactionSec) / cfg.referenceReactionSec, -1, 1);
  const minutes = Math.max(sample.elapsedSec / 60, 0.25);
  const misses = -clamp(sample.misses / minutes / cfg.missesPerMinuteRef, 0, 1);
  const expected = sample.parScorePerSec * sample.elapsedSec;
  const scorePace = expected > 0 ? clamp(sample.score / expected - 1, -1, 1) : 0;

  out.accuracy = accuracy * w.accuracy;
  out.combo = combo * w.combo;
  out.reaction = reaction * w.reaction;
  out.misses = misses * w.misses;
  out.scorePace = scorePace * w.scorePace;
  out.time = time;
  out.skill = out.accuracy + out.combo + out.reaction + out.misses + out.scorePace + out.time;
  // Positive skill scales toward max, negative toward min – asymmetric ranges stay bounded.
  const span = out.skill >= 0 ? cfg.max - cfg.start : cfg.start - cfg.min;
  out.target = clamp(cfg.start + out.skill * span * 1.6, cfg.min, cfg.max);
  return out;
}

export class DifficultyDirector {
  readonly config: DifficultyConfig;
  readonly adaptive: boolean;
  /** Additional flat offset, e.g. endless cycles. Still clamped. */
  offset = 0;
  factor: number;
  readonly breakdown: DifficultyBreakdown;

  constructor(config: DifficultyConfig, adaptive: boolean) {
    this.config = config;
    this.adaptive = adaptive;
    this.factor = config.start;
    this.breakdown = emptyBreakdown(config.start);
  }

  update(dt: number, sample: PerformanceSample): number {
    computeDifficultyTarget(sample, this.config, this.adaptive, this.breakdown);
    const target = clamp(this.breakdown.target + this.offset, this.config.min, this.config.max + this.offset);
    this.factor = approach(this.factor, target, this.config.maxChangePerSec * dt);
    return this.factor;
  }
}
