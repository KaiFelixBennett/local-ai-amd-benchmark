/** Combo counter with a slowly decaying window. Pure, engine-agnostic. */

export interface ComboTrackerOptions {
  /** Time without a hit after which the combo resets (ms). */
  windowMs?: number;
  /** Combo hits per multiplier step. */
  comboStep?: number;
  /** Multiplier added per step. */
  multiplierStep?: number;
  /** Hard cap for the multiplier. */
  multiplierCap?: number;
  /** When false a miss keeps the combo counter (Zen reduced penalties). */
  missResetsCombo?: boolean;
}

export interface ComboSnapshot {
  combo: number;
  multiplier: number;
  perfectStreak: number;
  noMissStreak: number;
}

export class ComboTracker {
  private readonly windowMs: number;
  private readonly comboStep: number;
  private readonly multiplierStep: number;
  private readonly multiplierCap: number;
  private readonly missResetsCombo: boolean;

  private comboValue = 0;
  private perfectStreakValue = 0;
  private noMissStreakValue = 0;
  private lastHitAt = Number.NEGATIVE_INFINITY;

  constructor(options: ComboTrackerOptions = {}) {
    this.windowMs = options.windowMs ?? 4000;
    this.comboStep = options.comboStep ?? 4;
    this.multiplierStep = options.multiplierStep ?? 0.5;
    this.multiplierCap = options.multiplierCap ?? 4;
    this.missResetsCombo = options.missResetsCombo ?? true;
  }

  get combo(): number {
    return this.comboValue;
  }

  get perfectStreak(): number {
    return this.perfectStreakValue;
  }

  get noMissStreak(): number {
    return this.noMissStreakValue;
  }

  get multiplier(): number {
    const steps = Math.min(Math.floor(this.comboValue / this.comboStep), 6);
    return Math.min(1 + steps * this.multiplierStep, this.multiplierCap);
  }

  /** Fraction of the combo window left (1 = just hit, 0 = expired). */
  windowRemainingFraction(now: number): number {
    if (this.comboValue === 0) return 0;
    const left = 1 - (now - this.lastHitAt) / this.windowMs;
    return Math.max(0, Math.min(1, left));
  }

  registerHit(now: number, perfect: boolean): ComboSnapshot {
    this.comboValue += 1;
    this.lastHitAt = now;
    this.perfectStreakValue = perfect ? this.perfectStreakValue + 1 : 0;
    this.noMissStreakValue += 1;
    return this.snapshot();
  }

  registerMiss(_now: number): ComboSnapshot {
    if (this.missResetsCombo) {
      this.comboValue = 0;
      this.lastHitAt = Number.NEGATIVE_INFINITY;
    }
    this.perfectStreakValue = 0;
    this.noMissStreakValue = 0;
    return this.snapshot();
  }

  /** Expires the combo window; returns true when state changed. */
  update(now: number): boolean {
    if (this.comboValue === 0) return false;
    if (now - this.lastHitAt <= this.windowMs) return false;
    this.comboValue = 0;
    this.lastHitAt = Number.NEGATIVE_INFINITY;
    return true;
  }

  snapshot(): ComboSnapshot {
    return {
      combo: this.comboValue,
      multiplier: this.multiplier,
      perfectStreak: this.perfectStreakValue,
      noMissStreak: this.noMissStreakValue,
    };
  }
}