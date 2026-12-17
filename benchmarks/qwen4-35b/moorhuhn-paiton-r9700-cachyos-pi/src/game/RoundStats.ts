/**
 * Round statistics accumulator. Pure bookkeeping so the result screen can
 * show a full breakdown and tests can verify aggregation.
 */

import type { RoundSummary } from "../logic/rank";

export class RoundStats {
  shots = 0;
  hits = 0;
  misses = 0;
  perfect = 0;
  reactionTimes: number[] = [];
  birdsHit: Record<string, number> = {};
  bestShotPoints = 0;
  bestShotLabel = "";
  eventBonusTotal = 0;
  chainBonuses = 0;
  bossKills = 0;
  chainsCompleted = 0;

  addShot(): void {
    this.shots += 1;
  }

  addHit(birdId: string, points: number, reactionS: number | null, label: string): void {
    this.hits += 1;
    this.birdsHit[birdId] = (this.birdsHit[birdId] ?? 0) + 1;
    if (reactionS !== null && reactionS >= 0) this.reactionTimes.push(reactionS);
    if (points > this.bestShotPoints) {
      this.bestShotPoints = points;
      this.bestShotLabel = label;
    }
  }

  addPerfect(): void {
    this.perfect += 1;
  }

  addMiss(): void {
    this.misses += 1;
  }

  accuracy(): number {
    return this.shots > 0 ? this.hits / this.shots : 0;
  }

  averageReactionMs(): number {
    if (this.reactionTimes.length === 0) return 0;
    const sum = this.reactionTimes.reduce((a, b) => a + b, 0);
    return (sum / this.reactionTimes.length) * 1000;
  }

  toSummary(modeId: string, score: number, bestCombo: number, bestMultiplier: number): RoundSummary {
    return {
      score,
      hits: this.hits,
      misses: this.misses,
      shots: this.shots,
      perfectHits: this.perfect,
      bestCombo,
      bestMultiplier,
      averageReactionMs: this.averageReactionMs(),
      bossKills: this.bossKills,
      chainsCompleted: this.chainsCompleted,
      modeId,
    };
  }
}