/** Accumulates per-round stats purely so they are unit-testable. */

import type { RoundStats, TargetTypeId } from './types';
import { ComboMachine } from './combo';
import { COMBO_BALANCE } from '../config/balance';

export class StatsTracker {
  private stats: RoundStats;
  private reactions: number[] = [];
  private comboMachine: ComboMachine;

  constructor(comboMachine?: ComboMachine) {
    this.comboMachine = comboMachine ?? new ComboMachine(COMBO_BALANCE);
    this.stats = emptyStats();
  }

  get combo(): ComboMachine {
    return this.comboMachine;
  }

  shotFired(): void {
    this.stats.shots += 1;
  }

  shotHit(typeId: TargetTypeId, score: number, perfect: boolean, reactionMs: number): void {
    this.stats.hits += 1;
    this.stats.perfectHits += perfect ? 1 : 0;
    this.stats.hitsPerType[typeId] = (this.stats.hitsPerType[typeId] ?? 0) + 1;
    if (score > this.stats.bestShot.score) this.stats.bestShot = { typeId, score };
    if (reactionMs > 0) this.reactions.push(reactionMs);
  }

  shotMiss(): void {
    this.stats.misses += 1;
  }

  /** An environment prop was hit: counts as a hit for accuracy, scores directly. */
  envHit(points: number): void {
    this.stats.hits += 1;
    this.stats.score += points;
  }

  eventBonus(amount: number): void {
    this.stats.eventBonuses += amount;
  }

  chainCompleted(): void {
    this.stats.chainsCompleted += 1;
  }

  bossDefeated(): void {
    this.stats.bossesDefeated += 1;
  }

  trickshot(): void {
    this.stats.trickshots += 1;
  }

  multikill(): void {
    this.stats.multikills += 1;
  }

  phaseTime(phase: string, dt: number): void {
    this.stats.timeInPhaseSec[phase as keyof RoundStats['timeInPhaseSec']] =
      (this.stats.timeInPhaseSec[phase as keyof RoundStats['timeInPhaseSec']] ?? 0) + dt;
  }

  snapshot(): RoundStats {
    const accuracy = this.stats.shots > 0 ? this.stats.hits / this.stats.shots : 0;
    const avgReactionMs =
      this.reactions.length > 0
        ? this.reactions.reduce((a, b) => a + b, 0) / this.reactions.length
        : 0;
    return {
      ...this.stats,
      accuracy,
      avgReactionMs,
      bestCombo: this.comboMachine.snapshot.bestCombo,
    };
  }
}

function emptyStats(): RoundStats {
  return {
    score: 0,
    hits: 0,
    misses: 0,
    shots: 0,
    accuracy: 0,
    perfectHits: 0,
    bestCombo: 0,
    bestShot: { typeId: 'moorflatterer', score: 0 },
    avgReactionMs: 0,
    hitsPerType: {},
    eventBonuses: 0,
    chainsCompleted: 0,
    bossesDefeated: 0,
    trickshots: 0,
    multikills: 0,
    timeInPhaseSec: {},
  };
}
