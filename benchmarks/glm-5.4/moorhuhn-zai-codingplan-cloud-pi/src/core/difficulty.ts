/**
 * Difficulty Director: reagiert begrenzt und geglättet auf die Leistung des Spielers.
 * Der Wert ist ein Multiplikator (1 = Standard), geklemmt auf [DIFFICULTY.min, DIFFICULTY.max].
 */
import { DIFFICULTY } from './config';

export type DifficultyInput = {
  /** Trefferquote 0..1 (oder -1, wenn noch nicht genug Schüsse). */
  accuracy: number;
  combo: number;
  /** Durchschnittliche Reaktionszeit in ms (0 = unbekannt). */
  avgReactionMs: number;
  misses: number;
  /** Verbleibende Zeit als Anteil 0..1. */
  timeLeftRatio: number;
  /** Score im Verhältnis zum Par-Score. */
  scoreRatio: number;
};

export class DifficultyDirector {
  private current: number;
  private baseValue: number;

  constructor(base = 1) {
    this.baseValue = base;
    this.current = base;
  }

  get value(): number {
    return this.current;
  }

  get base(): number {
    return this.baseValue;
  }

  /** Berechnet den Zielwert (ungeglättet) aus den Eingaben. */
  target(input: DifficultyInput): number {
    let acc = 0.6;
    if (input.accuracy >= 0 && input.accuracy <= 1) acc = input.accuracy;
    let reaction = 0.5;
    if (input.avgReactionMs > 0) {
      reaction =
        1 -
        (input.avgReactionMs - DIFFICULTY.goodReactionMs) /
          (DIFFICULTY.badReactionMs - DIFFICULTY.goodReactionMs);
    }
    const comboTerm = Math.min(input.combo, 30) / 30;
    const missTerm = Math.min(input.misses, 15) / 15;
    const timeTerm = 1 - Math.min(1, Math.max(0, input.timeLeftRatio));
    const scoreTerm = Math.min(1.5, Math.max(-0.5, input.scoreRatio - 1));
    const raw =
      this.base +
      DIFFICULTY.weightAccuracy * (acc - 0.6) +
      DIFFICULTY.weightCombo * comboTerm +
      DIFFICULTY.weightReaction * (reaction - 0.5) +
      DIFFICULTY.weightMisses * missTerm +
      DIFFICULTY.weightTimeLeft * timeTerm +
      DIFFICULTY.weightScore * scoreTerm;
    return Math.min(DIFFICULTY.max, Math.max(DIFFICULTY.min, raw));
  }

  /**
   * Glättet den Wert Richtung Ziel mit begrenzter Änderungsrate pro Sekunde.
   * Gibt den neuen Wert zurück.
   */
  update(dtSec: number, input: DifficultyInput): number {
    const target = this.target(input);
    const maxDelta = DIFFICULTY.slewPerSec * Math.max(0, dtSec);
    const delta = Math.min(maxDelta, Math.max(-maxDelta, target - this.current));
    this.current = Math.min(DIFFICULTY.max, Math.max(DIFFICULTY.min, this.current + delta));
    return this.current;
  }

  /** Setzt auf den Basiswert (neue Runde). */
  reset(): void {
    this.current = this.base;
  }

  /** Erhöht Basis und aktuellen Wert dauerhaft (Endlos-Modus, weitere Zyklen). */
  bump(delta: number): void {
    this.baseValue = Math.min(DIFFICULTY.max, this.baseValue + delta);
    this.current = Math.min(DIFFICULTY.max, this.current + delta);
  }
}
