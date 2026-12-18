/**
 * Difficulty Director: turns round signals (accuracy, combo, reaction time,
 * score, remaining time, misses) into a bounded pressure value and bounded
 * spawn modifiers. Pure logic; the Phaser layer only feeds signals and
 * applies the modifiers.
 */

export interface DifficultySignals {
  shots: number;
  hits: number;
  misses: number;
  /** 0..1 */
  accuracy: number;
  /** Current combo count. */
  combo: number;
  /** Average reaction time of hits in ms; 0 when no hits yet. */
  avgReactionMs: number;
  score: number;
  /** 1 at round start, 0 at round end. */
  remainingFraction: number;
}

export interface DifficultyModifiers {
  /** Multiplies spawn intervals; < 1 spawns faster. */
  spawnIntervalScale: number;
  /** Multiplies entity flight speed. */
  speedScale: number;
  /** Multiplies rare target spawn weights. */
  rareWeightScale: number;
}

export interface DifficultyExplanation {
  contributions: {
    accuracy: number;
    combo: number;
    reaction: number;
    score: number;
    time: number;
  };
  /** 0..1 mercy factor derived from misses. */
  mercy: number;
  graceActive: boolean;
  /** Shown (smoothed) pressure, 0..1. */
  pressure: number;
  modifiers: DifficultyModifiers;
}

const WEIGHTS = { accuracy: 0.3, combo: 0.2, reaction: 0.15, score: 0.15, time: 0.2 } as const;

/** Shots below this count keep pressure capped (new-player grace). */
export const GRACE_SHOTS = 8;
export const GRACE_PRESSURE_CAP = 0.25;
/** Misses needed for full mercy. */
export const MERCY_MISSES = 12;
/** Smoothing time constant in ms. */
export const SMOOTH_TAU_MS = 2000;

export const MODIFIER_BOUNDS = {
  spawnIntervalScale: { min: 0.8, max: 1.25 },
  speedScale: { min: 0.9, max: 1.2 },
  rareWeightScale: { min: 1.0, max: 1.5 },
} as const;

function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function signalShapes(signals: DifficultySignals): DifficultyExplanation['contributions'] {
  return {
    accuracy: clamp01((signals.accuracy - 0.5) / 0.4),
    combo: clamp01(signals.combo / 12),
    reaction: signals.hits > 0 ? clamp01((1500 - signals.avgReactionMs) / 900) : 0,
    score: clamp01(signals.score / 20000),
    time: clamp01((1 - clamp01(signals.remainingFraction)) * 0.5),
  };
}

function modifiersFor(pressure: number): DifficultyModifiers {
  return {
    spawnIntervalScale: 1.25 - 0.45 * pressure,
    speedScale: 0.9 + 0.3 * pressure,
    rareWeightScale: 1 + 0.5 * pressure,
  };
}

export class DifficultyDirector {
  private pressure = 0;
  private last: DifficultyExplanation['contributions'] | null = null;
  private lastMercy = 0;
  private lastGraceActive = false;

  /** Advances smoothing by `dtMs` toward the target pressure of `signals`. */
  update(dtMs: number, signals: DifficultySignals): DifficultyModifiers {
    const contributions = signalShapes(signals);
    const raw =
      WEIGHTS.accuracy * contributions.accuracy +
      WEIGHTS.combo * contributions.combo +
      WEIGHTS.reaction * contributions.reaction +
      WEIGHTS.score * contributions.score +
      WEIGHTS.time * contributions.time;

    const mercy = clamp01(signals.misses / MERCY_MISSES);
    let target = raw * (1 - 0.6 * mercy);
    const graceActive = signals.shots < GRACE_SHOTS;
    if (graceActive) target = Math.min(target, GRACE_PRESSURE_CAP);

    const step = 1 - Math.exp(-Math.max(0, dtMs) / SMOOTH_TAU_MS);
    this.pressure += (target - this.pressure) * step;

    this.last = contributions;
    this.lastMercy = mercy;
    this.lastGraceActive = graceActive;
    return modifiersFor(this.pressure);
  }

  /** Current shown pressure, 0..1. */
  get currentPressure(): number {
    return this.pressure;
  }

  /** Per-signal breakdown for the debug mode (comprehensibility). */
  explain(): DifficultyExplanation {
    return {
      contributions: this.last ?? { accuracy: 0, combo: 0, reaction: 0, score: 0, time: 0 },
      mercy: this.lastMercy,
      graceActive: this.lastGraceActive,
      pressure: this.pressure,
      modifiers: modifiersFor(this.pressure),
    };
  }
}