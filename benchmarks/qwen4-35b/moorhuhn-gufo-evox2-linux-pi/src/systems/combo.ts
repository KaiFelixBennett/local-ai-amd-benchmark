/**
 * Combo & streak bookkeeping. Pure class with injected time so it is fully
 * deterministic and unit-testable.
 */
import { BALANCE } from '../config/balance';
import { comboMultiplier } from './scoring';

export interface ComboState {
  count: number;
  multiplier: number;
  perfectStreak: number;
  noMissStreak: number;
  bestCombo: number;
  bestPerfectStreak: number;
  bestNoMissStreak: number;
}

export interface ComboTickResult {
  /** combo expired naturally in this tick */
  expired: boolean;
  /** combo was damaged by a miss in this tick */
  damaged: boolean;
}

export class ComboTracker {
  count = 0;
  perfectStreak = 0;
  noMissStreak = 0;
  bestCombo = 0;
  bestPerfectStreak = 0;
  bestNoMissStreak = 0;
  /** timestamp of the last hit */
  private lastHitAt = Number.NEGATIVE_INFINITY;
  /** effective window in ms (mode scaled) */
  private windowMs: number;
  /** zen-style soft mode: misses barely hurt */
  private softMode: boolean;

  constructor(windowMs: number = BALANCE.combo.windowMs, softMode = false) {
    this.windowMs = windowMs;
    this.softMode = softMode;
  }

  get multiplier(): number {
    return comboMultiplier(this.count);
  }

  /** Fraction of the combo window that is left (0..1). */
  windowFraction(now: number): number {
    if (this.count <= 0) return 0;
    const elapsed = now - this.lastHitAt;
    return Math.max(0, 1 - elapsed / this.windowMs);
  }

  timeUntilExpiry(now: number): number {
    return Math.max(0, this.lastHitAt + this.windowMs - now);
  }

  /** Register a successful hit. Returns the new combo count. */
  registerHit(now: number, perfect: boolean): number {
    this.count += 1;
    this.lastHitAt = now;
    this.noMissStreak += 1;
    if (perfect) this.perfectStreak += 1;
    else this.perfectStreak = 0;
    if (this.count > this.bestCombo) this.bestCombo = this.count;
    if (this.perfectStreak > this.bestPerfectStreak) this.bestPerfectStreak = this.perfectStreak;
    if (this.noMissStreak > this.bestNoMissStreak) this.bestNoMissStreak = this.noMissStreak;
    return this.count;
  }

  /**
   * Register a miss. Misses damage the combo: below `missWipeBelow` the combo
   * is wiped, otherwise it is halved (never fully destroyed by one mistake).
   * Zen mode only shaves a single hit off the combo.
   */
  registerMiss(now: number): ComboTickResult {
    this.perfectStreak = 0;
    this.noMissStreak = 0;
    void now;
    if (this.count <= 0) return { expired: false, damaged: false };
    if (this.softMode) {
      this.count = Math.max(0, this.count - 1);
      return { expired: false, damaged: this.count === 0 };
    }
    if (this.count < BALANCE.combo.missWipeBelow) {
      this.count = 0;
      return { expired: false, damaged: true };
    }
    const kept = Math.floor(this.count * BALANCE.combo.missRetention);
    this.count = kept;
    return { expired: false, damaged: kept === 0 };
  }

  /** Expire stale combos. Call every frame with the current time. */
  update(now: number): ComboTickResult {
    if (this.count > 0 && now - this.lastHitAt > this.windowMs) {
      this.count = 0;
      return { expired: true, damaged: false };
    }
    return { expired: false, damaged: false };
  }

  reset(): void {
    this.count = 0;
    this.perfectStreak = 0;
    this.noMissStreak = 0;
    this.lastHitAt = Number.NEGATIVE_INFINITY;
  }

  snapshot(): ComboState {
    return {
      count: this.count,
      multiplier: this.multiplier,
      perfectStreak: this.perfectStreak,
      noMissStreak: this.noMissStreak,
      bestCombo: this.bestCombo,
      bestPerfectStreak: this.bestPerfectStreak,
      bestNoMissStreak: this.bestNoMissStreak,
    };
  }
}
