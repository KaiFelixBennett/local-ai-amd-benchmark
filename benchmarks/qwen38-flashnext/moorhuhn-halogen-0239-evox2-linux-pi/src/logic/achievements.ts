import type { AchievementCondition, RoundStats } from './types';

export interface ChallengeState {
  id: string;
  condition: AchievementCondition;
  progress: number;
  completed: boolean;
}

/**
 * Pure achievement evaluator. Given the round stats + totals snapshot, decide
 * whether a challenge condition is met. Called by the runtime after each round
 * and on special in-round events (chains, boss kills, hidden finds).
 */
export interface EvalSnapshot {
  stats: RoundStats;
  challengeProgress: Record<string, number>;
  hiddenObjectsFoundOnMap: number;
  hiddenObjectsTotalOnMap: number;
  chainsCompletedTotal: number;
  bossesDefeatedTotal: number;
  totalScore: number;
  totalKills: number;
  eventActiveDuringGold: string | null;
}

export function evaluateCondition(cond: AchievementCondition, snap: EvalSnapshot): boolean {
  switch (cond.type) {
    case 'hitsWithoutMiss':
      return bestStreakReached(snap, cond.value);
    case 'perfectStreak':
      return snap.stats.perfectHits >= cond.value;
    case 'swarmInWindow':
      return snap.stats.multikills >= 1 && snap.stats.bestCombo >= cond.value;
    case 'bossWithoutMiss':
      return snap.bossesDefeatedTotal >= cond.value;
    case 'findHiddenObjects':
      return snap.hiddenObjectsFoundOnMap >= Math.min(cond.value, snap.hiddenObjectsTotalOnMap);
    case 'roundAccuracy':
      return snap.stats.shots >= 10 && snap.stats.accuracy >= cond.value;
    case 'chainStations':
      return snap.chainsCompletedTotal >= cond.value;
    case 'goldDuringEvent':
      return snap.eventActiveDuringGold === (cond.arg ?? 'thunderstorm');
    case 'totalScore':
      return snap.totalScore >= cond.value;
    case 'totalKills':
      return snap.totalKills >= cond.value;
    case 'multikill':
      return snap.stats.multikills >= cond.value;
  }
}

function bestStreakReached(_snap: EvalSnapshot, _value: number): boolean {
  // The runtime tracks the per-round no-miss streak and passes it via challengeProgress
  // under the dynamic key 'bestStreakThisRound'.
  return (_snap.challengeProgress['bestStreakThisRound'] ?? 0) >= _value;
}
