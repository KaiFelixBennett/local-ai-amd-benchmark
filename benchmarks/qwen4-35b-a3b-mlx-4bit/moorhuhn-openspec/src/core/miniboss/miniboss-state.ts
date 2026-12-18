/** Pure mini-boss fight state: HP, phases, misses and rewards. */

import type { MiniBossDefinition, MiniBossPhase } from './miniboss-definitions';

export interface MiniBossHitResult {
  /** True when this hit destroyed the boss. */
  destroyed: boolean;
  /** True when this hit crossed a phase boundary. */
  phaseChanged: boolean;
  fromPhase: number;
  toPhase: number;
  /** Remaining HP fraction after this hit, 0..1. */
  hpFraction: number;
}

export interface MiniBossRewardLine {
  labelKey: string;
  value: number;
}

export interface MiniBossReward {
  score: number;
  bonusTimeMs: number;
  lines: MiniBossRewardLine[];
}

/** Score bonus per phase survived (boundary crossed). */
const PHASE_BONUS = 150;
/** Extra score for defeating the boss without a single missed shot. */
const NO_MISS_BONUS = 300;
/** Extra bonus time in ms for a no-miss defeat. */
const NO_MISS_TIME_BONUS = 1500;

/**
 * Tracks one mini-boss fight: hits, derived phase index, misses during the
 * fight, and the reward computed on defeat.
 */
export class MiniBossState {
  readonly definition: MiniBossDefinition;

  private hitsValue = 0;
  private missesValue = 0;
  private phaseValue = 0;
  private destroyed = false;

  constructor(definition: MiniBossDefinition) {
    this.definition = definition;
  }

  get hits(): number {
    return this.hitsValue;
  }

  get misses(): number {
    return this.missesValue;
  }

  get isDestroyed(): boolean {
    return this.destroyed;
  }

  /** Remaining HP fraction, 0..1. */
  get hpFraction(): number {
    const { maxHits } = this.definition;
    return Math.max(0, (maxHits - this.hitsValue) / maxHits);
  }

  /** Current phase index, derived from the remaining HP fraction. */
  get phaseIndex(): number {
    const { phases } = this.definition;
    const raw = Math.floor((1 - this.hpFraction) * phases.length);
    return Math.min(Math.max(raw, 0), phases.length - 1);
  }

  get currentPhase(): MiniBossPhase {
    return this.definition.phases[this.phaseIndex] ?? this.definition.phases[0]!;
  }

  /** Registers a hit; returns the result or null when already destroyed. */
  registerHit(): MiniBossHitResult | null {
    if (this.destroyed) return null;
    const fromPhase = this.phaseValue;
    this.hitsValue += 1;
    this.phaseValue = this.phaseIndex;
    const destroyed = this.hitsValue >= this.definition.maxHits;
    this.destroyed = destroyed;
    return {
      destroyed,
      phaseChanged: this.phaseValue !== fromPhase,
      fromPhase,
      toPhase: this.phaseValue,
      hpFraction: this.hpFraction,
    };
  }

  /** Registers a missed shot during the fight. */
  registerMiss(): void {
    this.missesValue += 1;
  }

  /** Reward for defeating the boss; valid after destruction. */
  reward(): MiniBossReward {
    const { baseScore, phases, rewardBonusMs } = this.definition;
    const noMiss = this.missesValue === 0;
    const phaseBonus = PHASE_BONUS * (phases.length - 1);
    const noMissBonus = noMiss ? NO_MISS_BONUS : 0;
    const lines: MiniBossRewardLine[] = [
      { labelKey: 'miniboss.reward.base', value: baseScore },
    ];
    if (phaseBonus > 0) lines.push({ labelKey: 'miniboss.reward.phases', value: phaseBonus });
    if (noMissBonus > 0) lines.push({ labelKey: 'miniboss.reward.no-miss', value: noMissBonus });
    return {
      score: baseScore + phaseBonus + noMissBonus,
      bonusTimeMs: rewardBonusMs + (noMiss ? NO_MISS_TIME_BONUS : 0),
      lines,
    };
  }
}