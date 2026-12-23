/**
 * Combo state machine — pure logic, unit-testable.
 */
import { COMBO } from './config';

export class ComboTracker {
  combo = 0;
  best = 0;
  bestMultiplier = 1;
  perfectStreak = 0;
  maxPerfectStreak = 0;
  /** ms of "room" left before the combo decays */
  windowLeft = 0;
  private readonly windowTotalMs: number;
  private readonly drainPerSec: number;

  constructor(windowMs: number, drainPerSec = 1) {
    this.windowTotalMs = windowMs;
    this.drainPerSec = drainPerSec;
  }

  addHit(isPerfect: boolean): { tier: number; multiplier: number; milestone: boolean } {
    this.combo++;
    this.windowLeft = this.windowTotalMs;
    if (isPerfect) {
      this.perfectStreak++;
      this.maxPerfectStreak = Math.max(this.maxPerfectStreak, this.perfectStreak);
    } else {
      this.perfectStreak = 0;
    }
    this.best = Math.max(this.best, this.combo);
    const tier = Math.floor(this.combo / COMBO.tierSize);
    const multiplier = Math.min(COMBO.maxMult, 1 + COMBO.multiplierPerTier * tier);
    this.bestMultiplier = Math.max(this.bestMultiplier, multiplier);
    const milestone = (COMBO.milestones as readonly number[]).includes(this.combo);
    return { tier, multiplier, milestone };
  }

  /** Fehlschuss schadet dem Combo (nicht doppelt so leicht als es endet, nicht zu hart). */
  miss(): void {
    // take ~35% of the combo (floor 2) away but never below 0
    const damage = Math.min(this.combo, Math.max(2, Math.round(this.combo * 0.35)));
    this.combo = Math.max(0, this.combo - damage);
    this.perfectStreak = 0;
    this.windowLeft = Math.min(this.windowLeft, this.windowTotalMs * 0.35);
  }

  /** call every frame; returns true if combo expired this frame */
  tick(dtSec: number): boolean {
    if (this.combo <= 0 || this.windowLeft <= 0) return false;
    this.windowLeft -= dtSec * 1000 * this.drainPerSec;
    if (this.windowLeft <= 0) {
      this.combo = 0;
      this.perfectStreak = 0;
      this.windowLeft = 0;
      return true;
    }
    return false;
  }

  multiplier(): number {
    if (this.combo <= 0) return 1;
    const tier = Math.floor(this.combo / COMBO.tierSize);
    return Math.min(COMBO.maxMult, 1 + COMBO.multiplierPerTier * tier);
  }

  reset(): void {
    this.combo = 0;
    this.windowLeft = 0;
    this.perfectStreak = 0;
  }

  get isActive(): boolean {
    return this.combo > 0;
  }
}
