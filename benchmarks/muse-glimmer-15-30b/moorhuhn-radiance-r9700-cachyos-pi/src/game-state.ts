import type { MapId, ModeId, RoundStats } from './types';

export interface PendingGame {
  mode: ModeId;
  map: MapId;
  seedOverride?: number;
  isFromDaily: boolean;
}

export const gameState = {
  pendingGame: null as PendingGame | null,
  lastResult: null as RoundStats | null,
  lastResultRank: null as string | null,
  lastResultIsNewRecord: false,
  debugEnabled: false,
  debugInfo: {
    fps: 0,
    activeTargets: 0,
    difficultyFactor: 1,
    seed: 0,
    spawnPhase: 'calm' as string,
  },
  setPendingGame(game: PendingGame): void {
    this.pendingGame = game;
  },
  consumePendingGame(): PendingGame | null {
    const g = this.pendingGame;
    this.pendingGame = null;
    return g;
  },
  setLastResult(stats: RoundStats, rank: string, isNewRecord: boolean): void {
    this.lastResult = stats;
    this.lastResultRank = rank;
    this.lastResultIsNewRecord = isNewRecord;
  },
};

export function requestGame(
  mode: ModeId,
  map: MapId,
  isFromDaily = false,
  seedOverride?: number,
): void {
  gameState.setPendingGame({ mode, map, isFromDaily, seedOverride });
}