import type { TargetTypeId } from '../targets/definitions';
import type { MiniBossId } from '../miniboss/miniboss-definitions';

/** Any entity whose hits are tracked in round statistics. */
export type ScoredEntityId = TargetTypeId | MiniBossId;

/** Aggregated statistics of one played round. Pure, engine-agnostic. */

export interface RoundHitInfo {
  perfect: boolean;
  points: number;
  definitionId: ScoredEntityId;
  /** Time from target spawn to kill (ms); ignored for non-kills. */
  reactionMs: number;
}

export interface RoundStatsSnapshot {
  shots: number;
  hits: number;
  misses: number;
  perfects: number;
  maxCombo: number;
  bestHit: { points: number; definitionId: ScoredEntityId } | null;
  avgReactionMs: number;
  typeCounts: Partial<Record<ScoredEntityId, number>>;
  accuracy: number;
  /** Longest run of hits without an intervening miss. */
  bestNoMissStreak: number;
  /** Longest run of consecutive perfect hits. */
  bestPerfectStreak: number;
}

export class RoundStats {
  private shotsValue = 0;
  private hitsValue = 0;
  private missesValue = 0;
  private perfectsValue = 0;
  private maxComboValue = 0;
  private bestHitValue: { points: number; definitionId: ScoredEntityId } | null = null;
  private noMissStreak = 0;
  private bestNoMissStreakValue = 0;
  private perfectStreak = 0;
  private bestPerfectStreakValue = 0;
  private readonly reactions: number[] = [];
  private readonly typeCounts: Partial<Record<ScoredEntityId, number>> = {};

  registerShot(): void {
    this.shotsValue += 1;
  }

  registerHit(info: RoundHitInfo): void {
    this.hitsValue += 1;
    this.noMissStreak += 1;
    if (this.noMissStreak > this.bestNoMissStreakValue) {
      this.bestNoMissStreakValue = this.noMissStreak;
    }
    if (info.perfect) {
      this.perfectsValue += 1;
      this.perfectStreak += 1;
      if (this.perfectStreak > this.bestPerfectStreakValue) {
        this.bestPerfectStreakValue = this.perfectStreak;
      }
    } else {
      this.perfectStreak = 0;
    }
    if (info.points > (this.bestHitValue?.points ?? -1)) {
      this.bestHitValue = { points: info.points, definitionId: info.definitionId };
    }
    this.typeCounts[info.definitionId] = (this.typeCounts[info.definitionId] ?? 0) + 1;
    if (info.reactionMs > 0) this.reactions.push(info.reactionMs);
  }

  registerMiss(): void {
    this.missesValue += 1;
    this.noMissStreak = 0;
    this.perfectStreak = 0;
  }

  /** Hits since the last miss; resets to 0 on every miss. */
  get currentNoMissStreak(): number {
    return this.noMissStreak;
  }

  /** Consecutive perfect hits; resets on any non-perfect hit or miss. */
  get currentPerfectStreak(): number {
    return this.perfectStreak;
  }

  setCombo(combo: number): void {
    if (combo > this.maxComboValue) this.maxComboValue = combo;
  }

  snapshot(): RoundStatsSnapshot {
    const reactionSum = this.reactions.reduce((sum, r) => sum + r, 0);
    return {
      shots: this.shotsValue,
      hits: this.hitsValue,
      misses: this.missesValue,
      perfects: this.perfectsValue,
      maxCombo: this.maxComboValue,
      bestHit: this.bestHitValue,
      avgReactionMs:
        this.reactions.length > 0 ? Math.round(reactionSum / this.reactions.length) : 0,
      typeCounts: { ...this.typeCounts },
      accuracy: this.shotsValue > 0 ? this.hitsValue / this.shotsValue : 0,
      bestNoMissStreak: this.bestNoMissStreakValue,
      bestPerfectStreak: this.bestPerfectStreakValue,
    };
  }
}