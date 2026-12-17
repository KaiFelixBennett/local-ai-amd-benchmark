/**
 * Rank evaluation (D .. SSS) from a round summary, plus a small helper that
 * turns the raw round stats into that summary. Pure + testable.
 */

import type { AchState } from "./achievements";

export type Rank = "D" | "C" | "B" | "A" | "S" | "SS" | "SSS";

export const RANK_ORDER: Rank[] = ["D", "C", "B", "A", "S", "SS", "SSS"];

export interface RoundSummary {
  score: number;
  hits: number;
  misses: number;
  shots: number;
  perfectHits: number;
  bestCombo: number;
  bestMultiplier: number;
  averageReactionMs: number;
  bossKills: number;
  chainsCompleted: number;
  modeId: string;
}

export interface RankThresholds {
  /** Par score — roughly an A. */
  par: number;
}

/** Per-mode pars. Unknown modes fall back to classic. */
export function rankThresholdsFor(modeId: string): RankThresholds {
  switch (modeId) {
    case "blitz":
      return { par: 9000 }; // 60s mode
    case "precision":
      return { par: 7000 };
    case "endless":
      return { par: 15000 }; // endless scores are compared to a soft par
    case "zen":
      return { par: 6000 };
    case "daily":
      return { par: 12000 };
    default:
      return { par: 12000 };
  }
}

export function computeRank(summary: RoundSummary): Rank {
  const par = rankThresholdsFor(summary.modeId).par;
  const s = summary.score;
  if (s >= par * 3.0) return "SSS";
  if (s >= par * 2.0) return "SS";
  if (s >= par * 1.5) return "S";
  if (s >= par * 1.0) return "A";
  if (s >= par * 0.66) return "B";
  if (s >= par * 0.33) return "C";
  return "D";
}

export function accuracy(summary: RoundSummary): number {
  return summary.shots > 0 ? summary.hits / summary.shots : 0;
}

/**
 * XP awarded for a finished round. Level curve lives in progression.ts.
 */
export function roundXp(summary: RoundSummary, rank: Rank): number {
  const rankBonus: Record<Rank, number> = {
    D: 10,
    C: 20,
    B: 35,
    A: 55,
    S: 80,
    SS: 110,
    SSS: 150,
  };
  return Math.round(20 + summary.hits * 2 + rankBonus[rank]);
}

/** Feathers — the in-game cosmetic currency. */
export function roundFeathers(summary: RoundSummary, rank: Rank): number {
  const base = Math.round(summary.score / 100);
  const rankBonus: Record<Rank, number> = {
    D: 0,
    C: 2,
    B: 5,
    A: 10,
    S: 18,
    SS: 30,
    SSS: 50,
  };
  return base + rankBonus[rank];
}

/** Full payload handed to the result screen when a round ends. */
export interface RoundResult extends RoundSummary {
  rank: Rank;
  accuracyPct: number;
  bestShotPoints: number;
  bestShotLabel: string;
  eventBonusTotal: number;
  birdsHit: Record<string, number>;
  birdsHitLabels: string[];
  isNewRecord: boolean;
  previousBest: number;
  xpGained: number;
  feathersGained: number;
  newLevel: number | null;
  unlockedAchievements: string[];
  chainBonuses: number;
  roundSeconds: number;
  /** Persisted achievement progress snapshot (set by the game scene). */
  achievementsState?: AchState;
}