/**
 * Combo counter with a slowly draining window. When the window runs out the
 * combo does not vanish at once – it decays tier by tier, giving the player a
 * chance to recover. Misses damage the combo according to the mode's penalty.
 */
import type { ComboConfig } from '../config/balance';

export interface ComboHitResult {
  count: number;
  multiplier: number;
  tierUp: boolean;
  milestone: boolean;
}

export interface ComboMissResult {
  lost: number;
  count: number;
}

export class ComboState {
  readonly config: ComboConfig;
  count = 0;
  best = 0;
  /** Seconds left in the current window. */
  timer = 0;
  /** Full length of the current window (for the HUD bar). */
  window = 0;
  /** Scales the window, e.g. events or accessibility. */
  windowScale = 1;

  constructor(config: ComboConfig) {
    this.config = config;
  }

  get tier(): number {
    return Math.floor(this.count / this.config.hitsPerTier);
  }

  get multiplier(): number {
    return Math.min(this.config.maxMultiplier, 1 + this.tier * this.config.multiplierPerTier);
  }

  /** 0..1 remaining window for HUD display. */
  get windowFraction(): number {
    return this.window <= 0 ? 0 : Math.max(0, Math.min(1, this.timer / this.window));
  }

  windowFor(count: number): number {
    const c = this.config;
    return (
      Math.max(c.minWindowSec, c.baseWindowSec - c.windowShrinkPerHit * Math.max(0, count - 1)) *
      this.windowScale
    );
  }

  registerHit(): ComboHitResult {
    const prevTier = this.tier;
    this.count += 1;
    if (this.count > this.best) this.best = this.count;
    this.window = this.windowFor(this.count);
    this.timer = this.window;
    return {
      count: this.count,
      multiplier: this.multiplier,
      tierUp: this.tier > prevTier,
      milestone: this.count % this.config.milestoneEvery === 0,
    };
  }

  registerMiss(): ComboMissResult {
    const before = this.count;
    switch (this.config.missPenalty) {
      case 'reset':
        this.count = 0;
        break;
      case 'halve':
        this.count = Math.floor(this.count / 2);
        break;
      case 'subtract':
        this.count = Math.max(0, this.count - this.config.missSubtract);
        break;
    }
    if (this.count === 0) {
      this.timer = 0;
      this.window = 0;
    } else {
      this.window = this.windowFor(this.count);
      this.timer = Math.min(this.timer, this.window);
    }
    return { lost: before - this.count, count: this.count };
  }

  /** Scale the combo down by a factor (e.g. trickster penalty). */
  applyFactor(factor: number): number {
    const before = this.count;
    this.count = Math.floor(this.count * factor);
    if (this.count === 0) this.timer = 0;
    return before - this.count;
  }

  /**
   * Advance the window timer. Returns the number of combo points lost through decay
   * in this step (0 most of the time).
   */
  update(dt: number): number {
    if (this.count <= 0) return 0;
    this.timer -= dt;
    if (this.timer > 0) return 0;
    const before = this.count;
    const hpt = this.config.hitsPerTier;
    // Drop to the start of the previous tier (or zero).
    const tierStart = Math.floor((this.count - 1) / hpt) * hpt;
    this.count = tierStart === this.count ? Math.max(0, this.count - hpt) : tierStart;
    if (this.count > 0) {
      this.window = this.windowFor(this.count) * this.config.decayWindowFraction;
      this.timer = this.window;
    } else {
      this.timer = 0;
      this.window = 0;
    }
    return before - this.count;
  }

  reset(): void {
    this.count = 0;
    this.best = 0;
    this.timer = 0;
    this.window = 0;
  }
}
