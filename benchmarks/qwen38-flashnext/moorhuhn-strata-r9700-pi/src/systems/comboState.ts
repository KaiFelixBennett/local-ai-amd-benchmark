/**
 * Combo bookkeeping. Time is injected (ms) so the system is deterministic and
 * unit testable without a game loop.
 */

import { COMBO, WEAPON } from '../config/balance';
import { clamp } from '../core/math';

export interface ComboHitResult {
  combo: number;
  multiplier: number;
  milestone: number | null;
  streakBonus: { index: number; points: number } | null;
  streak: number;
  perfectStreak: number;
}

export interface ComboSnapshot {
  combo: number;
  streak: number;
  perfectStreak: number;
  multiplier: number;
  maxCombo: number;
  maxMultiplier: number;
  windowSec: number;
  remainingSec: number;
  remainingRatio: number;
}

export interface ComboOptions {
  windowSec: number;
  maxMultiplier: number;
  /** multiplier applied to the miss penalty (mode dependent) */
  missPenaltyScale: number;
}

export class ComboSystem {
  private comboValue = 0;
  private streakValue = 0;
  private perfectStreakValue = 0;
  private maxComboValue = 0;
  private maxMultiplierValue = 1;
  private remaining: number;
  private windowSec: number;
  private readonly maxMultiplier: number;
  private readonly missPenaltyScale: number;
  /** counts consecutive rounds without a miss (per round, reset on miss) */
  private noMissStreakValue = 0;

  constructor(options: ComboOptions) {
    this.windowSec = Math.max(0.4, options.windowSec);
    this.maxMultiplier = options.maxMultiplier;
    this.missPenaltyScale = options.missPenaltyScale;
    this.remaining = this.windowSec * 1000;
  }

  private currentWindow(): number {
    const shrink = 1 - this.comboValue * COMBO.windowShrinkPerStep;
    return Math.max(COMBO.minWindowSec, this.windowSec * shrink);
  }

  get multiplier(): number {
    return Math.min(this.maxMultiplier, 1 + Math.max(0, this.comboValue - 1) * COMBO.step);
  }

  get combo(): number {
    return this.comboValue;
  }

  get streak(): number {
    return this.streakValue;
  }

  get perfectStreak(): number {
    return this.perfectStreakValue;
  }

  get noMissStreak(): number {
    return this.noMissStreakValue;
  }

  /** dt in ms */
  update(dtMs: number): void {
    if (this.comboValue <= 0) {
      this.remaining = this.currentWindow() * 1000;
      return;
    }
    this.remaining -= dtMs;
    if (this.remaining <= 0) {
      this.breakCombo('timeout');
    }
  }

  registerHit(perfect: boolean): ComboHitResult {
    this.comboValue += 1;
    this.streakValue += 1;
    this.perfectStreakValue = perfect ? this.perfectStreakValue + 1 : 0;
    this.maxComboValue = Math.max(this.maxComboValue, this.comboValue);
    this.maxMultiplierValue = Math.max(this.maxMultiplierValue, this.multiplier);
    this.remaining = this.currentWindow() * 1000;

    const milestones: readonly number[] = COMBO.milestones;
    const milestone = milestones.includes(this.comboValue) ? this.comboValue : null;
    let streakBonus: ComboHitResult['streakBonus'] = null;
    const thresholds: readonly number[] = COMBO.streakBonusThresholds;
    for (let i = thresholds.length - 1; i >= 0; i--) {
      if (this.streakValue === thresholds[i]) {
        streakBonus = { index: i, points: COMBO.streakBonusPoints[i] ?? 0 };
        break;
      }
    }

    return {
      combo: this.comboValue,
      multiplier: this.multiplier,
      milestone,
      streakBonus,
      streak: this.streakValue,
      perfectStreak: this.perfectStreakValue,
    };
  }

  /** a miss costs combo steps and window time, but never nukes the whole round */
  registerMiss(): { combo: number; brokeCombo: boolean } {
    const before = this.comboValue;
    this.streakValue = 0;
    this.perfectStreakValue = 0;
    this.noMissStreakValue = 0;
    this.comboValue = Math.max(0, this.comboValue - COMBO.missComboStepsLost);
    const penalty = clamp(WEAPON.missComboPenalty * this.missPenaltyScale, 0.1, 1.2);
    this.remaining = Math.max(0, this.remaining * (1 - penalty));
    if (this.comboValue === 0 && before > 0) {
      this.remaining = this.currentWindow() * 1000;
      return { combo: 0, brokeCombo: true };
    }
    if (this.remaining <= 0) this.breakCombo('timeout');
    return { combo: this.comboValue, brokeCombo: before > 0 && this.comboValue === 0 };
  }

  breakCombo(_reason: string): void {
    this.comboValue = 0;
    this.streakValue = 0;
    this.perfectStreakValue = 0;
    this.remaining = this.currentWindow() * 1000;
  }

  addComboGift(steps: number): void {
    this.comboValue += steps;
    this.maxComboValue = Math.max(this.maxComboValue, this.comboValue);
    this.remaining = this.currentWindow() * 1000;
  }

  noteCleanShot(): void {
    this.noMissStreakValue += 1;
  }

  refreshWindow(windowSec: number): void {
    this.windowSec = Math.max(0.4, windowSec);
    this.remaining = Math.min(this.remaining, this.currentWindow() * 1000);
  }

  get snapshot(): ComboSnapshot {
    const window = this.currentWindow();
    return {
      combo: this.comboValue,
      streak: this.streakValue,
      perfectStreak: this.perfectStreakValue,
      multiplier: this.multiplier,
      maxCombo: this.maxComboValue,
      maxMultiplier: this.maxMultiplierValue,
      windowSec: window,
      remainingSec: Math.max(0, this.remaining / 1000),
      remainingRatio: clamp(this.remaining / (window * 1000), 0, 1),
    };
  }

  reset(options: ComboOptions): void {
    this.comboValue = 0;
    this.streakValue = 0;
    this.perfectStreakValue = 0;
    this.noMissStreakValue = 0;
    this.maxComboValue = 0;
    this.maxMultiplierValue = 1;
    this.windowSec = Math.max(0.4, options.windowSec);
    this.remaining = this.windowSec * 1000;
  }
}
