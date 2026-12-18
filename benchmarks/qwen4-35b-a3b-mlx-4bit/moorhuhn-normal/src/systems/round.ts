/**
 * Round summary: the complete result payload produced at the end of a round
 * and consumed by the result screen, progression, highscores and achievements.
 */

import type { BossTargetId, MapId, ModeId, PropId, Rank, TargetId } from '../core/types';
import { getMode } from '../config/modes';
import { computeRank } from './rank';

export interface RoundSummary {
  modeId: ModeId;
  mapId: MapId;
  seed: number;
  /** Set for daily-challenge rounds. */
  dailyKey: string | null;

  score: number;
  shots: number;
  hits: number;
  misses: number;
  /** hits / shots, 0 when no shots were fired. */
  accuracy: number;
  perfectHits: number;
  maxPerfectStreak: number;
  maxCombo: number;
  /** Longest run of hits without a miss in this round. */
  maxNoMissStreak: number;
  bestShot: { points: number; targetId: TargetId | null };
  /** Average spawn→hit reaction time in ms (0 when unknown). */
  avgReactionMs: number;
  targetsHit: Partial<Record<TargetId, number>>;

  /** Points awarded purely by events/props (for the result breakdown). */
  eventBonuses: number;
  chainsTriggered: number;
  chainStagesMax: number;
  secretChains: string[];

  bossesDefeated: BossTargetId[];
  bossNoMissKills: number;

  durationMs: number;
  timeLeftMs: number | null;
  rank: Rank;

  hiddenFound: PropId[];
  /** Maps where ALL hidden props were found during this round. */
  hiddenCompleteMaps: MapId[];

  decoyHits: number;
  swarmBonuses: number;
  /** Swarms fully downed within 3 seconds. */
  swarmFastKills: number;
  trickshots: number;
  longshots: number;
  goldHits: number;
  /** Goldschnabel hits while a thunderstorm was active. */
  goldStormHits: number;
  featherstormSurvived: boolean;
  /** Id of the event active when the round ended (or null). */
  eventActiveAtEnd: string | null;

  /** Endless-mode patience at the end (0..1), null for other modes. */
  patienceFrac: number | null;
}

export function computeRoundRank(summary: RoundSummary): Rank {
  const mode = getMode(summary.modeId);
  return computeRank(summary.score, mode.rankThresholds);
}

/** XP awarded for a round: score-based + rank bonus. */
export function roundXp(score: number, _rank: Rank, scoreFactor: number, rankBonus: number): number {
  return Math.round(score * scoreFactor) + rankBonus;
}