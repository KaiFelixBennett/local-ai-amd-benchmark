/**
 * Rangbewertung von D bis SSS anhand des Verhältnisses Score / Par-Score.
 */
import { RANKS, type RankDef } from './config';
import type { RankId } from './types';
import { at } from './safe';

export function rankFor(score: number, parScore: number): RankDef {
  const par = Math.max(1, parScore);
  const ratio = score / par;
  let result = at(RANKS, 0);
  for (const r of RANKS) {
    if (ratio >= r.minRatio) result = r;
  }
  return result;
}

export function rankIndex(id: RankId): number {
  return RANKS.findIndex((r) => r.id === id);
}

export function rankFromIndex(index: number): RankId {
  const clamped = Math.max(0, Math.min(RANKS.length - 1, Math.round(index)));
  return at(RANKS, clamped).id;
}

export function nextRankThreshold(score: number, parScore: number): RankDef | null {
  const par = Math.max(1, parScore);
  const ratio = score / par;
  for (const r of RANKS) {
    if (ratio < r.minRatio) return r;
  }
  return null;
}
