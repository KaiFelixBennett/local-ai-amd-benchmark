/** Combo state machine: stack count, decaying window and multiplier. Pure/testable. */

export const COMBO_TIER_SIZE = 5;
export const COMBO_TIER_BONUS = 0.25;
export const COMBO_MULTIPLIER_CAP = 5;

export function comboMultiplier(count: number): number {
  if (count <= 0) return 1;
  const tier = Math.floor(count / COMBO_TIER_SIZE);
  return Math.min(COMBO_MULTIPLIER_CAP, 1 + tier * COMBO_TIER_BONUS);
}

export interface ComboConfig {
  window: number;
  missComboLoss: number;
  missWindowLoss: number;
  zen?: boolean;
}

export interface ComboHitResult {
  count: number;
  multiplier: number;
  milestone: boolean;
  tier: number;
}

export interface ComboMissResult {
  count: number;
  multiplier: number;
  lost: number;
  broken: boolean;
}

export class ComboSystem {
  count = 0;
  timer = 0;
  maxCount = 0;
  private config: ComboConfig;

  constructor(config: ComboConfig) {
    this.config = config;
  }

  get multiplier(): number {
    return comboMultiplier(this.count);
  }

  get isActive(): boolean {
    return this.count > 0 && this.timer > 0;
  }

  get windowProgress(): number {
    return this.config.window > 0 ? Math.max(0, Math.min(1, this.timer / this.config.window)) : 0;
  }

  reset(): void {
    this.count = 0;
    this.timer = 0;
    this.maxCount = 0;
  }

  /** Register a hit; refreshes the window and returns milestone info. */
  hit(extendWindow = 0): ComboHitResult {
    this.count += 1;
    this.timer = this.config.window + extendWindow;
    this.maxCount = Math.max(this.maxCount, this.count);
    const tier = Math.floor(this.count / COMBO_TIER_SIZE);
    const milestone = this.count % COMBO_TIER_SIZE === 0;
    return { count: this.count, multiplier: this.multiplier, milestone, tier };
  }

  /** A missed shot damages combo instead of instantly erasing the round. */
  miss(): ComboMissResult {
    if (this.count <= 0) {
      this.timer = 0;
      return { count: 0, multiplier: 1, lost: 0, broken: false };
    }
    const before = this.count;
    if (this.config.zen) {
      this.timer = Math.max(this.timer, this.config.window * 0.7);
      return { count: this.count, multiplier: this.multiplier, lost: 0, broken: false };
    }
    const loss = Math.max(1, this.config.missComboLoss);
    this.count = Math.max(0, this.count - loss);
    this.timer = Math.max(0, this.timer - this.config.missWindowLoss);
    if (this.timer <= 0) this.count = 0;
    if (this.count === 0) this.timer = 0;
    return {
      count: this.count,
      multiplier: this.multiplier,
      lost: before - this.count,
      broken: this.count === 0,
    };
  }

  /** Decay window; returns true when combo just expired. */
  update(dt: number): boolean {
    if (this.count <= 0 || this.timer <= 0) return false;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 0;
      this.count = 0;
      return true;
    }
    return false;
  }
}

export function comboWindowRemaining(timer: number, window: number): number {
  if (window <= 0) return 0;
  return Math.max(0, Math.min(1, timer / window));
}
