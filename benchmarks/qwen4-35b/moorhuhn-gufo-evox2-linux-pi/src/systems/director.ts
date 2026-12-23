/**
 * Difficulty Director: reacts to player performance and shapes spawn pacing.
 * Bounded, smooth and explainable – good players get more action, struggling
 * players get breathing room. Pure logic, unit tested.
 */
import { BALANCE } from '../config/balance';
import { clamp, lerp } from '../core/math';

export interface DirectorInput {
  /** rolling accuracy 0..1 */
  accuracy: number;
  /** current combo count */
  combo: number;
  /** misses in the recent past (last ~20 shots) */
  recentMisses: number;
  /** 0 = round start, 1 = round end (0 for endless-like modes) */
  timeFrac: number;
  /** score so far */
  score: number;
}

export interface DirectorState {
  /** master pacing factor: <1 calmer, >1 more intense */
  factor: number;
  /** spawn interval multiplier derived from factor */
  intervalScale: number;
  /** allowed concurrent targets */
  maxConcurrent: number;
  /** speed multiplier for targets */
  speedScale: number;
  /** rare species chance boost */
  rareBoost: number;
  /** human readable reason for the current state (debug / tuning) */
  reason: string;
}

export class DifficultyDirector {
  private factor = 1;
  private reason = 'start';
  private enabled: boolean;

  constructor(enabled = true) {
    this.enabled = enabled;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  /** Target factor from raw performance signals (pure). */
  static targetFactor(input: DirectorInput): { target: number; reason: string } {
    const d = BALANCE.director;
    let t = 1;
    const parts: string[] = [];

    if (input.accuracy < d.easeBelowAccuracy && input.recentMisses >= 3) {
      // struggling: ease off
      t -= 0.3;
      parts.push('ease:lowAccuracy');
    } else if (input.accuracy > d.boostAboveAccuracy) {
      t += clamp((input.accuracy - d.boostAboveAccuracy) * 0.9, 0, 0.25);
      parts.push('boost:highAccuracy');
    }

    if (input.combo >= 12) {
      t += 0.12;
      parts.push('boost:combo');
    }
    if (input.recentMisses >= 6) {
      t -= 0.18;
      parts.push('ease:misses');
    }
    // late round: slightly more pressure in timed modes
    if (input.timeFrac > 0 && input.timeFrac < 0.25) {
      t += 0.08;
      parts.push('rush:finale');
    }
    if (input.score > 20_000) {
      t += 0.06;
      parts.push('boost:score');
    }

    return { target: clamp(t, d.minFactor, d.maxFactor), reason: parts.join(',') || 'steady' };
  }

  /** Advance the smoothing towards the target factor. */
  update(input: DirectorInput, dtMs: number): DirectorState {
    if (!this.enabled) {
      return this.stateOf(1, 'director:off');
    }
    const { target, reason } = DifficultyDirector.targetFactor(input);
    const alpha = clamp((dtMs / 1000) * BALANCE.director.responsiveness * 4, 0, 1);
    this.factor = lerp(this.factor, target, alpha);
    this.reason = reason;
    return this.stateOf(this.factor, reason);
  }

  /** Fixed factor for deterministic daily runs. */
  fixed(t: number): DirectorState {
    // gentle deterministic curve: 0.9 -> 1.25 across the round
    const f = lerp(0.9, 1.25, clamp(t, 0, 1));
    return this.stateOf(f, 'daily:fixed');
  }

  private stateOf(factor: number, reason: string): DirectorState {
    const sp = BALANCE.spawn;
    const intervalScale = 1 / factor;
    const maxConcurrent = Math.round(
      lerp(sp.maxConcurrentBase, sp.maxConcurrentHard, clamp01ish((factor - 0.75) / 0.7)),
    );
    const speedScale = 0.9 + factor * 0.14;
    const rareBoost = clamp(factor - 0.6, 0.4, 1.6);
    return {
      factor,
      intervalScale: clamp(intervalScale, 0.55, 1.5),
      maxConcurrent,
      speedScale,
      rareBoost,
      reason,
    };
  }

  reset(): void {
    this.factor = 1;
    this.reason = 'reset';
  }

  get currentFactor(): number {
    return this.factor;
  }

  get currentReason(): string {
    return this.reason;
  }
}

function clamp01ish(v: number): number {
  return clamp(v, 0, 1);
}
