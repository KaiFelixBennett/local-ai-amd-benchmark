import type { MapId, ModeId, RoundSummary, TargetTypeId } from '../types';
import { rankForScore, xpForRound } from './scoring';
import type { RankGrade } from '../types';

/** Runde-Sammeltracker – Trennung von rohen Events und finaler Summary. */

export interface HitRecord {
  typeId: TargetTypeId;
  points: number;
  perfect: boolean;
  reactionMs: number | null;
  longshot: boolean;
  trickshot: boolean;
}

export class RoundTracker {
  score = 0;
  shots = 0;
  hits = 0;
  misses = 0;
  perfectHits = 0;
  bestHit = 0;
  eventBonus = 0;
  bossesDefeated = 0;
  perfectStreakMax = 0;
  hitStreakMax = 0;
  longshots = 0;
  trickshots = 0;
  maxCombo = 0;
  flags = new Set<string>();
  hiddenFound = new Set<string>();
  chainsCompleted = 0;
  longestChain = 0;
  private byType: Partial<Record<TargetTypeId, number>> = {};
  private reactions: number[] = [];

  recordShot(): void {
    this.shots++;
  }

  recordMiss(): void {
    this.misses++;
  }

  recordHit(rec: HitRecord): void {
    this.hits++;
    this.score += rec.points;
    this.perfectHits += rec.perfect ? 1 : 0;
    this.bestHit = Math.max(this.bestHit, rec.points);
    this.byType[rec.typeId] = (this.byType[rec.typeId] ?? 0) + 1;
    if (rec.reactionMs !== null && this.reactions.length < 500) this.reactions.push(rec.reactionMs);
    if (rec.longshot) this.longshots++;
    if (rec.trickshot) this.trickshots++;
  }

  addBonus(points: number): void {
    this.score += points;
    this.eventBonus += points;
  }

  addChain(length: number): void {
    this.chainsCompleted++;
    this.longestChain = Math.max(this.longestChain, length);
  }

  flag(name: string): void {
    this.flags.add(name);
  }

  finish(
    modeId: ModeId,
    mapId: MapId,
    seed: number,
    durationMs: number,
    rankThresholds: number[],
  ): RoundSummary {
    const accuracy = this.shots > 0 ? this.hits / this.shots : 0;
    const avgReactionMs =
      this.reactions.length > 0
        ? Math.round(this.reactions.reduce((s, r) => s + r, 0) / this.reactions.length)
        : null;
    const rank: RankGrade = rankForScore(this.score, rankThresholds);
    const summaryBase = {
      score: this.score,
      accuracy,
      perfectHits: this.perfectHits,
      bossesDefeated: this.bossesDefeated,
    };
    return {
      modeId,
      mapId,
      seed,
      score: this.score,
      shots: this.shots,
      hits: this.hits,
      misses: this.misses,
      accuracy,
      perfectHits: this.perfectHits,
      maxCombo: this.maxCombo,
      bestHit: this.bestHit,
      avgReactionMs,
      targetsByType: this.byType,
      bossesDefeated: this.bossesDefeated,
      eventBonus: this.eventBonus,
      chainsCompleted: this.chainsCompleted,
      longestChain: this.longestChain,
      durationMs,
      finishedAt: Date.now(),
      rank,
      xpEarned: xpForRound(summaryBase),
    };
  }
}

/** Lifetime-Stat-Akkumulation (rein funktional, testbar). */
export interface LifetimeStats {
  rounds: number;
  playtimeMs: number;
  shots: number;
  hits: number;
  misses: number;
  perfectHits: number;
  totalScore: number;
  bossesDefeated: number;
  chainsCompleted: number;
  longshots: number;
  trickshots: number;
  roundsPerMode: Partial<Record<ModeId, number>>;
  scorePerMode: Partial<Record<ModeId, number>>;
  hitsPerType: Partial<Record<TargetTypeId, number>>;
  hiddenFound: Partial<Record<MapId, string[]>>;
}

export function emptyLifetime(): LifetimeStats {
  return {
    rounds: 0,
    playtimeMs: 0,
    shots: 0,
    hits: 0,
    misses: 0,
    perfectHits: 0,
    totalScore: 0,
    bossesDefeated: 0,
    chainsCompleted: 0,
    longshots: 0,
    trickshots: 0,
    roundsPerMode: {},
    scorePerMode: {},
    hitsPerType: {},
    hiddenFound: {},
  };
}

export function mergeLifetime(prev: LifetimeStats, s: RoundSummary): LifetimeStats {
  const next: LifetimeStats = {
    ...prev,
    roundsPerMode: { ...prev.roundsPerMode },
    scorePerMode: { ...prev.scorePerMode },
    hitsPerType: { ...prev.hitsPerType },
    hiddenFound: { ...prev.hiddenFound },
  };
  next.rounds++;
  next.playtimeMs += s.durationMs;
  next.shots += s.shots;
  next.hits += s.hits;
  next.misses += s.misses;
  next.perfectHits += s.perfectHits;
  next.totalScore += s.score;
  next.bossesDefeated += s.bossesDefeated;
  next.chainsCompleted += s.chainsCompleted;
  next.roundsPerMode[s.modeId] = (next.roundsPerMode[s.modeId] ?? 0) + 1;
  next.scorePerMode[s.modeId] = (next.scorePerMode[s.modeId] ?? 0) + s.score;
  for (const [k, v] of Object.entries(s.targetsByType)) {
    const key = k as TargetTypeId;
    next.hitsPerType[key] = (next.hitsPerType[key] ?? 0) + (v ?? 0);
  }
  return next;
}
