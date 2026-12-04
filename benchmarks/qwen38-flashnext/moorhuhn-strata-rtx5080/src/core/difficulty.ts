/**
 * Difficulty Director: passt Spawn-/Tempo-Faktor begrenzt & nachvollziehbar an.
 * Reine Logik mit fester Anpassungsrate – gut testbar.
 */

export interface DifficultyInput {
  /** null, solange zu wenige Schüsse (unfair für Neue) */
  accuracy: number | null;
  combo: number;
  avgReactionMs: number | null;
  misses: number;
  /** 0..1 Rundenfortschritt */
  elapsedFrac: number;
}

export interface DifficultyConfig {
  min: number;
  max: number;
  step: number;
  adjustEveryMs: number;
}

export class DifficultyDirector {
  factor = 1;
  private lastAdjustAt = -Infinity;
  private cfg: DifficultyConfig;

  constructor(cfg: DifficultyConfig) {
    this.cfg = cfg;
  }

  /** Gibt true zurück, wenn in diesem Tick angepasst wurde. */
  update(now: number, input: DifficultyInput): boolean {
    if (now - this.lastAdjustAt < this.cfg.adjustEveryMs) return false;
    this.lastAdjustAt = now;

    let dir = 0;
    const good =
      (input.accuracy !== null && input.accuracy >= 0.75 && input.misses <= 4) ||
      (input.avgReactionMs !== null && input.avgReactionMs < 380 && input.combo >= 6) ||
      input.combo >= 12;
    const bad =
      (input.accuracy !== null && input.misses >= 6 && input.accuracy < 0.45) ||
      input.combo <= 1 && (input.misses >= 8 || (input.accuracy !== null && input.accuracy < 0.3));

    if (good) dir = 1;
    else if (bad) dir = -1;
    // Grunddramaturgie: im Rundenverlauf leichte Erhöhung.
    const scripted = 1 + 0.25 * input.elapsedFrac;
    const target = clamp(this.factor + dir * this.cfg.step, this.cfg.min, this.cfg.max);
    this.factor = Math.min(this.cfg.max, Math.max(this.cfg.min, lerp(this.factor, scripted, 0.15) + (target - this.factor)));
    return dir !== 0;
  }

  get speedMul(): number {
    return 0.85 + 0.3 * this.factor;
  }

  get spawnIntervalMul(): number {
    return 1 / Math.sqrt(this.factor);
  }

  get weightMul(): number {
    // schwere/harte Ziele werden mit steigendem Faktor gewichteter
    return Math.max(0.5, this.factor);
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
