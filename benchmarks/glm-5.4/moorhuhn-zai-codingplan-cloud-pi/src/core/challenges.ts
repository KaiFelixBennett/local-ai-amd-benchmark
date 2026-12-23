/**
 * Tägliche Herausforderungen: drei pro Tag, deterministisch aus dem Datum
 * abgeleitet. Fortschritt wird pro Tag aggregiert.
 */
import { CHALLENGE_POOL, type ChallengeDef } from './config';
import { dailyChallengeIndices } from './daily';
import type { ChallengeState, SaveData } from './savegame';
import { at } from './safe';

export type Aggregate = 'max' | 'sum';

/** Wie der Fortschritt einer Challenge über die Runden des Tages aggregiert wird. */
export const CHALLENGE_AGGREGATE: Record<string, Aggregate> = {
  hiddenObjectsFound: 'sum',
  swarmClears: 'sum',
  bossesDefeated: 'sum',
  perfectHits: 'sum',
  bossNoMiss: 'max',
  goldInStorm: 'max',
};

export function challengeDef(id: string): ChallengeDef | undefined {
  return CHALLENGE_POOL.find((c) => c.id === id);
}

/** Stellt sicher, dass die heutigen Challenges gesetzt sind (3 Stück). */
export function ensureDailyChallenges(state: ChallengeState, dateKey: string): boolean {
  if (state.date === dateKey && state.ids.length > 0) return false;
  const idx = dailyChallengeIndices(new Date(`${dateKey}T12:00:00`), CHALLENGE_POOL.length);
  state.date = dateKey;
  state.ids = idx.map((i) => at(CHALLENGE_POOL, i).id);
  state.progress = {};
  state.completed = [];
  return true;
}

/**
 * Aktualisiert den Fortschritt mit den Metriken einer beendeten Runde.
 * Gibt die IDs der neu erfüllten Challenges zurück.
 */
export function updateChallengeProgress(
  state: ChallengeState,
  metrics: Record<string, number>,
): string[] {
  const done: string[] = [];
  for (const id of state.ids) {
    if (state.completed.includes(id)) continue;
    const def = challengeDef(id);
    if (!def) continue;
    const raw = metrics[def.metric] ?? 0;
    if (def.isFlag && raw <= 0) continue;
    const agg = CHALLENGE_AGGREGATE[def.metric] ?? 'max';
    const prev = state.progress[id] ?? 0;
    const next = agg === 'sum' ? prev + raw : Math.max(prev, raw);
    state.progress[id] = next;
    if (def.isFlag ? next >= 1 : next >= def.target) {
      state.completed.push(id);
      done.push(id);
    }
  }
  return done;
}

export function challengeProgressFor(
  state: ChallengeState,
  id: string,
): { current: number; target: number; done: boolean } {
  const def = challengeDef(id);
  const target = def?.target ?? 1;
  const current = state.progress[id] ?? 0;
  return { current: Math.min(current, target), target, done: state.completed.includes(id) };
}

export function activeChallengeDefs(state: ChallengeState): ChallengeDef[] {
  return state.ids.map((id) => challengeDef(id)).filter((d): d is ChallengeDef => d !== undefined);
}

export function syncDailyChallenges(save: SaveData, dateKey: string): void {
  ensureDailyChallenges(save.challenges, dateKey);
}
