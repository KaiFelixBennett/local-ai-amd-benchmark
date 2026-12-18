/**
 * Live challenge progress for the HUD: maps the running round's state onto
 * each challenge definition's goal so the tracker can show `current/target`.
 */
import type { MapId } from '../maps/map-definitions';
import { CHALLENGES, exclusiveObjectsOf } from '../progression/awards';

/** Everything the tracker may look at mid-round. */
export interface LiveChallengeState {
  map: MapId;
  bestNoMissStreak: number;
  bestPerfectStreak: number;
  swarmFastKills: number;
  bossDefeatedNoMiss: boolean;
  hiddenTriggered: readonly string[];
  shots: number;
  hits: number;
  chainStationsMax: number;
  goldStormHits: number;
}

export interface ChallengeProgressRow {
  id: string;
  labelKey: string;
  current: number;
  target: number;
  complete: boolean;
}

function progressFor(
  id: string,
  state: LiveChallengeState,
): { current: number; target: number; complete: boolean } | null {
  switch (id) {
    case 'c-no-miss-20':
      return { current: state.bestNoMissStreak, target: 20, complete: state.bestNoMissStreak >= 20 };
    case 'c-perfect-5':
      return { current: state.bestPerfectStreak, target: 5, complete: state.bestPerfectStreak >= 5 };
    case 'c-swarm-3s':
      return { current: state.swarmFastKills, target: 1, complete: state.swarmFastKills >= 1 };
    case 'c-boss-clean':
      return {
        current: state.bossDefeatedNoMiss ? 1 : 0,
        target: 1,
        complete: state.bossDefeatedNoMiss,
      };
    case 'c-hidden-all': {
      const exclusive = exclusiveObjectsOf(state.map);
      const triggered = exclusive.filter((obj) => state.hiddenTriggered.includes(obj)).length;
      return {
        current: triggered,
        target: exclusive.length,
        complete: exclusive.length > 0 && triggered === exclusive.length,
      };
    }
    case 'c-accuracy-80': {
      const accuracy = state.shots > 0 ? state.hits / state.shots : 0;
      return {
        current: state.shots >= 10 ? Math.round(accuracy * 100) : 0,
        target: 80,
        complete: state.shots >= 10 && accuracy >= 0.8,
      };
    }
    case 'c-chain-5':
      return { current: state.chainStationsMax, target: 5, complete: state.chainStationsMax >= 5 };
    case 'c-gold-storm':
      return { current: state.goldStormHits, target: 1, complete: state.goldStormHits >= 1 };
    default:
      return null;
  }
}

/**
 * Up to `limit` rows for challenges that are not completed yet, in catalog
 * order. Already-completed challenges are skipped so the HUD shows live goals.
 */
export function challengeProgressRows(
  state: LiveChallengeState,
  completed: readonly string[],
  limit = 3,
): ChallengeProgressRow[] {
  const rows: ChallengeProgressRow[] = [];
  for (const challenge of CHALLENGES) {
    if (completed.includes(challenge.id)) continue;
    const progress = progressFor(challenge.id, state);
    if (!progress || progress.complete) continue;
    rows.push({
      id: challenge.id,
      labelKey: challenge.labelKey,
      current: progress.current,
      target: progress.target,
      complete: false,
    });
    if (rows.length >= limit) break;
  }
  return rows;
}