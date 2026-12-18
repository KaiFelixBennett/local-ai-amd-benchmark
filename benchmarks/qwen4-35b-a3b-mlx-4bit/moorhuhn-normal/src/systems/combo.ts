/**
 * Pure combo logic: counter, multiplier, decaying time window, perfect-hit
 * streaks and milestone detection. Misses damage the combo but never make a
 * whole round worthless (spec requirement).
 */

import type { ComboPreset } from '../config/balance';

export type MissPenalty = 'halve' | 'break' | 'none';

export interface ComboHitResult {
  count: number;
  multiplier: number;
  milestone: boolean;
  milestoneValue: number;
  perfectStreak: number;
  /** True when this hit extended an existing streak (no window reset needed). */
  extended: boolean;
}

export interface ComboMissResult {
  count: number;
  multiplier: number;
  /** True when the combo was fully broken. */
  broken: boolean;
  perfectStreak: number;
}

export interface ComboSnapshot {
  count: number;
  multiplier: number;
  perfectStreak: number;
  bestCount: number;
  /** Milliseconds until the combo window expires (0 when no combo). */
  msLeft: number;
}

export class ComboTracker {
  private count = 0;
  private lastHitAt = -Infinity;
  private perfectStreak = 0;
  private bestCount = 0;
  private bestPerfectStreak = 0;

  constructor(private readonly cfg: ComboPreset) {}

  get multiplier(): number {
    const steps = Math.floor(this.count / this.cfg.step);
    return Math.min(this.cfg.maxMultiplier, 1 + steps * this.cfg.increment);
  }

  get currentCount(): number {
    return this.count;
  }

  get currentPerfectStreak(): number {
    return this.perfectStreak;
  }

  get best(): number {
    return this.bestCount;
  }

  get bestPerfectStreakEver(): number {
    return this.bestPerfectStreak;
  }

  hit(nowMs: number, perfect: boolean): ComboHitResult {
    const extended = nowMs - this.lastHitAt <= this.cfg.windowMs;
    this.count = extended ? this.count + 1 : 1;
    this.lastHitAt = nowMs;
    this.perfectStreak = perfect ? this.perfectStreak + 1 : 0;
    if (this.count > this.bestCount) this.bestCount = this.count;
    if (this.perfectStreak > this.bestPerfectStreak) this.bestPerfectStreak = this.perfectStreak;

    const milestone =
      this.cfg.milestoneEvery > 0 && this.count % this.cfg.milestoneEvery === 0;

    return {
      count: this.count,
      multiplier: this.multiplier,
      milestone,
      milestoneValue: this.count,
      perfectStreak: this.perfectStreak,
      extended,
    };
  }

  miss(nowMs: number): ComboMissResult {
    const penalty: MissPenalty = this.cfg.missPenalty;
    let broken = false;
    if (penalty === 'break') {
      this.count = 0;
      broken = true;
    } else if (penalty === 'halve') {
      this.count = Math.floor(this.count / 2);
      broken = this.count === 0 && this.lastHitAt !== -Infinity;
    }
    // 'none' (Zen): misses do not damage the combo at all.
    this.perfectStreak = 0;
    this.lastHitAt = nowMs;
    return {
      count: this.count,
      multiplier: this.multiplier,
      broken,
      perfectStreak: 0,
    };
  }

  /** Decay check: call every frame with the current time. */
  update(nowMs: number): boolean {
    if (this.count > 0 && nowMs - this.lastHitAt > this.cfg.windowMs) {
      this.count = 0;
      this.perfectStreak = 0;
      return true;
    }
    return false;
  }

  reset(): void {
    this.count = 0;
    this.perfectStreak = 0;
    this.lastHitAt = -Infinity;
    // bestCount / bestPerfectStreak persist for the round summary.
  }

  snapshot(nowMs: number): ComboSnapshot {
    const msLeft =
      this.count === 0
        ? 0
        : Math.max(0, this.cfg.windowMs - (nowMs - this.lastHitAt));
    return {
      count: this.count,
      multiplier: this.multiplier,
      perfectStreak: this.perfectStreak,
      bestCount: this.bestCount,
      msLeft,
    };
  }
}