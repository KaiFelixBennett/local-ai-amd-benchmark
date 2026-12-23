/**
 * Combo-System: Zähler, Multiplikator, auslaufendes Zeitfenster, Streaks.
 */
import type { MissPenalty } from './config';

export type ComboOptions = {
  windowSec: number;
  windowMinSec: number;
  step: number;
  maxCombo: number;
  missPenalty: MissPenalty;
};

export type HitResult = {
  combo: number;
  multiplier: number;
  /** true, wenn ein neuer Multiplikator-Schritt erreicht wurde. */
  milestone: boolean;
};

export type MissResult = {
  broke: boolean;
  lost: number;
  combo: number;
};

export const COMBO_MAX_MULTIPLIER = 8;

export class ComboSystem {
  combo = 0;
  bestCombo = 0;
  perfectStreak = 0;
  bestPerfectStreak = 0;
  streakNoMiss = 0;
  bestStreakNoMiss = 0;
  /** Verbleibende Zeit des Combo-Fensters in Sekunden. */
  windowRemaining = 0;
  readonly windowSec: number;
  readonly windowMinSec: number;
  readonly step: number;
  readonly maxCombo: number;
  readonly missPenalty: MissPenalty;

  constructor(opts: ComboOptions) {
    this.windowSec = opts.windowSec;
    this.windowMinSec = opts.windowMinSec;
    this.step = opts.step;
    this.maxCombo = opts.maxCombo;
    this.missPenalty = opts.missPenalty;
  }

  get multiplier(): number {
    return ComboSystem.multiplierFor(this.combo, this.step);
  }

  get isActive(): boolean {
    return this.combo > 0;
  }

  /** Anteil des verbleibenden Zeitfensters (1 = voll, 0 = abgelaufen). */
  get windowFraction(): number {
    return this.windowRemaining <= 0 ? 0 : Math.min(1, this.windowRemaining / this.windowSec);
  }

  /** Kombiniert ein Zeitfenster mit dem aktiven Event (z. B. kürzer bei Blitz-Phasen). */
  static multiplierFor(combo: number, step: number): number {
    if (combo <= 0) return 1;
    return Math.min(COMBO_MAX_MULTIPLIER, 1 + Math.floor(combo / step) * 0.5);
  }

  registerHit(perfect: boolean): HitResult {
    const before = this.multiplier;
    this.combo = Math.min(this.maxCombo, this.combo + 1);
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.streakNoMiss++;
    this.bestStreakNoMiss = Math.max(this.bestStreakNoMiss, this.streakNoMiss);
    if (perfect) {
      this.perfectStreak++;
      this.bestPerfectStreak = Math.max(this.bestPerfectStreak, this.perfectStreak);
    } else {
      this.perfectStreak = 0;
    }
    // Das Fenster wird mit steigender Combo leicht kürzer, aber nie unter dem Minimum.
    const shrink = Math.min(1, this.combo / 30) * (this.windowSec - this.windowMinSec);
    this.windowRemaining = this.windowSec - shrink;
    return { combo: this.combo, multiplier: this.multiplier, milestone: this.multiplier > before };
  }

  /**
   * Registriert einen Fehlschuss. Je nach Modus wird die Combo zurückgesetzt,
   * halbiert oder nur leicht beschädigt.
   */
  registerMiss(): MissResult {
    const before = this.combo;
    this.streakNoMiss = 0;
    this.perfectStreak = 0;
    switch (this.missPenalty) {
      case 'reset':
        this.combo = 0;
        this.windowRemaining = 0;
        break;
      case 'halve':
        this.combo = Math.floor(this.combo / 2);
        this.windowRemaining = Math.max(0, this.windowRemaining * 0.5);
        break;
      case 'soft':
        this.combo = Math.max(0, this.combo - 2);
        break;
    }
    const lost = before - this.combo;
    return { broke: before > 0 && this.combo === 0, lost, combo: this.combo };
  }

  /** Rüstungstreffer beschädigen die Combo nicht, erhöhen sie aber auch nicht. */
  registerArmorHit(): void {
    this.windowRemaining = Math.max(this.windowRemaining, this.windowSec * 0.6);
  }

  /**
   * Zeit aktualisieren. Läuft das Fenster ab, zerfällt die Combo langsam
   * (ein Punkt pro 0.35 s), bis ein neuer Treffer sie stabilisiert.
   */
  update(dtSec: number): void {
    if (this.combo <= 0) return;
    if (this.windowRemaining > 0) {
      this.windowRemaining -= dtSec;
      return;
    }
    this.decayAccum += dtSec;
    while (this.decayAccum >= 0.35 && this.combo > 0) {
      this.decayAccum -= 0.35;
      this.combo--;
    }
  }

  private decayAccum = 0;

  reset(): void {
    this.combo = 0;
    this.bestCombo = 0;
    this.perfectStreak = 0;
    this.bestPerfectStreak = 0;
    this.streakNoMiss = 0;
    this.bestStreakNoMiss = 0;
    this.windowRemaining = 0;
    this.decayAccum = 0;
  }
}
