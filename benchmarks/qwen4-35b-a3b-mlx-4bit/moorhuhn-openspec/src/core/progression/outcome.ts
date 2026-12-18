import type { EnvironmentTypeId } from '../environment/environment-definitions';
import type { MapId } from '../maps/map-definitions';
import type { GameModeId } from '../modes/game-modes';
import type { RankId } from '../round/rank';
import type { ScoredEntityId } from '../round/round-stats';

/**
 * Everything one finished round contributes to progression and statistics.
 * Collected by the play scene from the round systems; consumed purely by
 * `applyRoundResult` and the award checks.
 */
export interface RoundOutcome {
  mode: GameModeId;
  map: MapId;
  /** Round duration in ms (playtime accounting). */
  durationMs: number;
  score: number;
  shots: number;
  hits: number;
  misses: number;
  perfects: number;
  /** hits / shots, 0 when no shots were fired. */
  accuracy: number;
  maxCombo: number;
  bestNoMissStreak: number;
  bestPerfectStreak: number;
  /** Per-target-type hit counts of the round. */
  typeCounts: Partial<Record<ScoredEntityId, number>>;
  /** Formations fully destroyed within three seconds. */
  swarmFastKills: number;
  bossDefeated: boolean;
  bossDefeatedNoMiss: boolean;
  /** Exclusive hidden objects triggered during the round. */
  hiddenTriggered: EnvironmentTypeId[];
  /** Longest chain reaction (in stations) triggered during the round. */
  chainStationsMax: number;
  /** Goldschnabel hits landed while a storm event was active. */
  goldStormHits: number;
  rank: RankId;
  newHighscore: boolean;
}

/** A zeroed outcome for the given mode/map; tests and dev helpers use it. */
export function emptyOutcome(mode: GameModeId, map: MapId): RoundOutcome {
  return {
    mode,
    map,
    durationMs: 0,
    score: 0,
    shots: 0,
    hits: 0,
    misses: 0,
    perfects: 0,
    accuracy: 0,
    maxCombo: 0,
    bestNoMissStreak: 0,
    bestPerfectStreak: 0,
    typeCounts: {},
    swarmFastKills: 0,
    bossDefeated: false,
    bossDefeatedNoMiss: false,
    hiddenTriggered: [],
    chainStationsMax: 0,
    goldStormHits: 0,
    rank: 'D',
    newHighscore: false,
  };
}