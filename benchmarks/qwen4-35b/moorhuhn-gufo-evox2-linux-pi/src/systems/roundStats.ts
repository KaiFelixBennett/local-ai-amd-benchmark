/** Round statistics bookkeeping (pure). */
import type { ModeId, MapId, RoundStats, SpeciesId } from '../core/types';

export function createRoundStats(mode: ModeId, mapId: MapId, seed: number): RoundStats {
  return {
    mode,
    mapId,
    seed,
    score: 0,
    shotsFired: 0,
    shotsHit: 0,
    shotsMissed: 0,
    perfectHits: 0,
    bestCombo: 0,
    bestPerfectStreak: 0,
    noMissStreak: 0,
    bestNoMissStreak: 0,
    longestReactionMs: 0,
    averageReactionMs: 0,
    reactionSamples: 0,
    reactionTotalMs: 0,
    hitsBySpecies: {},
    eventBonuses: 0,
    chainStations: 0,
    bestChainStations: 0,
    swarmKills: 0,
    swarmFastKills: 0,
    bossesDefeated: 0,
    bossesNoMiss: 0,
    goldDuringStorm: 0,
    secretsFound: [],
    hiddenObjectsFound: [],
    feathersEarned: 0,
    xpEarned: 0,
    durationMs: 0,
    rank: 'D',
    timestamp: Date.now(),
    isDaily: mode === 'daily',
    bestHit: null,
    trickshots: 0,
    longshots: 0,
  };
}

export function accuracyOf(r: RoundStats): number {
  if (r.shotsFired <= 0) return 0;
  return r.shotsHit / r.shotsFired;
}

export function registerHitSpecies(r: RoundStats, id: SpeciesId): void {
  r.hitsBySpecies[id] = (r.hitsBySpecies[id] ?? 0) + 1;
}

export function updateBestHit(r: RoundStats, id: SpeciesId, points: number): boolean {
  if (!r.bestHit || points > r.bestHit.points) {
    r.bestHit = { species: id, points };
    return true;
  }
  return false;
}

export function registerReaction(r: RoundStats, ms: number): void {
  r.reactionSamples += 1;
  r.reactionTotalMs += ms;
  r.averageReactionMs = Math.round(r.reactionTotalMs / r.reactionSamples);
  if (ms > r.longestReactionMs) r.longestReactionMs = ms;
}

export function xpFromScore(score: number): number {
  return Math.round(score * 0.02);
}

export function feathersFromScore(score: number, bonus = 0): number {
  return Math.round(score * 0.01) + bonus;
}
