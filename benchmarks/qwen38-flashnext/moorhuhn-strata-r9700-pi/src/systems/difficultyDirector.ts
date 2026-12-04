/**
 * Difficulty director. Bounded and explainable: every contribution is exposed so
 * the debug overlay (and the tests) can see why the factor moved.
 */

import { DIFFICULTY } from '../config/balance';
import type { GameModeId } from '../core/types';
import { clamp, damp } from '../core/math';

export interface DirectorContribution {
  time: number;
  accuracy: number;
  relief: number;
  perfect: number;
  reaction: number;
  modeBias: number;
}

export interface DirectorSnapshot {
  factor: number;
  target: number;
  contributions: DirectorContribution;
  sampleShots: number;
  sampleAccuracy: number;
  avgReactionMs: number;
}

interface ShotRecord {
  hit: boolean;
  reactionMs: number;
}

export class DifficultyDirector {
  private factorValue: number;
  private targetValue: number;
  private readonly mode: GameModeId;
  private start: number;
  private readonly ceiling: number;
  private floor: number;
  private readonly window: ShotRecord[] = [];
  private elapsed = 0;
  private contributionsValue: DirectorContribution = {
    time: 0,
    accuracy: 0,
    relief: 0,
    perfect: 0,
    reaction: 0,
    modeBias: 1,
  };

  constructor(mode: GameModeId, startOverride?: number) {
    this.mode = mode;
    this.start = startOverride ?? DIFFICULTY.start;
    this.ceiling = Math.min(DIFFICULTY.max, DIFFICULTY.modeMax[mode] ?? DIFFICULTY.max);
    this.floor = DIFFICULTY.min;
    this.factorValue = clamp(this.start, this.floor, this.ceiling);
    this.targetValue = this.factorValue;
  }

  get factor(): number {
    return this.factorValue;
  }

  get contributions(): DirectorContribution {
    return this.contributionsValue;
  }

  pushShot(hit: boolean, reactionMs: number): void {
    this.window.push({ hit, reactionMs: clamp(reactionMs, 0, 6000) });
    if (this.window.length > DIFFICULTY.sampleSize) this.window.shift();
  }

  setFloor(floor: number): void {
    this.floor = clamp(floor, DIFFICULTY.min, this.ceiling);
  }

  /** called each director tick; dtSec is real elapsed time */
  update(dtSec: number, progress: number, perfectRatio: number, combo: number): DirectorSnapshot {
    this.elapsed += dtSec;

    const hits = this.window.filter((s) => s.hit).length;
    const accuracy = this.window.length > 0 ? hits / this.window.length : 0.5;
    const misses = this.window.length - hits;

    const timePressure = Math.min(0.8, DIFFICULTY.timeGrowthPerSec * this.elapsed);
    const accuracyPressure =
      this.window.length >= 4 ? clamp(accuracy - 0.5, -0.5, 0.5) * DIFFICULTY.accuracyUp : 0;
    const relief =
      this.window.length >= 6 && accuracy < 0.4
        ? -Math.min(DIFFICULTY.missReliefMax, misses * DIFFICULTY.missReliefPer)
        : 0;
    const perfectBonus = Math.min(DIFFICULTY.perfectBonusMax, perfectRatio * DIFFICULTY.perfectBonusPer * 100);
    const reactions = this.window.map((s) => s.reactionMs);
    const avgReaction = reactions.length > 0 ? reactions.reduce((a, b) => a + b, 0) / reactions.length : DIFFICULTY.reactionTargetMs;
    const reactionInfluence =
      clamp((DIFFICULTY.reactionTargetMs - avgReaction) / DIFFICULTY.reactionTargetMs, -0.5, 0.5) *
      DIFFICULTY.reactionInfluence;

    const modeBias = DIFFICULTY.modeBias[this.mode] ?? 1;
    const comboNudge = clamp(combo, 0, 40) * 0.004;

    const rawBase =
      this.start +
      timePressure +
      accuracyPressure +
      relief +
      perfectBonus +
      reactionInfluence +
      comboNudge +
      progress * 0.22;

    const target = clamp(rawBase * modeBias, this.floor, this.ceiling);
    this.targetValue = target;
    this.factorValue = damp(this.factorValue, target, 1.1, dtSec);
    this.factorValue = clamp(this.factorValue, this.floor, this.ceiling);

    this.contributionsValue = {
      time: timePressure,
      accuracy: accuracyPressure,
      relief,
      perfect: perfectBonus,
      reaction: reactionInfluence,
      modeBias,
    };

    return this.snapshot(accuracy);
  }

  private snapshot(sampleAccuracy: number): DirectorSnapshot {
    const reactions = this.window.map((s) => s.reactionMs);
    return {
      factor: this.factorValue,
      target: this.targetValue,
      contributions: this.contributionsValue,
      sampleShots: this.window.length,
      sampleAccuracy,
      avgReactionMs: reactions.length
        ? reactions.reduce((a, b) => a + b, 0) / reactions.length
        : 0,
    };
  }

  /** spawn interval for the current factor (lower factor → calmer round) */
  spawnInterval(baseMs: number, minMs: number, modeScale = 1, eventScale = 1): number {
    const eased = baseMs / clamp(this.factorValue, 0.4, DIFFICULTY.max);
    return Math.max(minMs, eased * modeScale * eventScale);
  }

  get snapshotMin(): DirectorSnapshot {
    return this.snapshot(0);
  }

  reset(startOverride?: number): void {
    this.window.length = 0;
    this.elapsed = 0;
    if (startOverride !== undefined) this.start = startOverride;
    this.factorValue = clamp(this.start, this.floor, this.ceiling);
    this.targetValue = this.factorValue;
  }

  get startLevel(): number {
    return this.start;
  }
}
