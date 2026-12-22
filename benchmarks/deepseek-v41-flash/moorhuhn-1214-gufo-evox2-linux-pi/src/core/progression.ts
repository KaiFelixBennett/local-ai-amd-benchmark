import { MODE_CONFIGS, PUBLIC_MODE_IDS, type ModeConfig, type ModeId } from '../config/modes';
import { MAP_CONFIGS, MAP_IDS, type MapId } from '../config/maps';
import type { RoundSummary } from './types';

export const MAX_LEVEL = 50;

/** Benötigte XP, um von `level`(!) auf `level + 1` zu kommen. */
export function xpForNextLevel(level: number): number {
  return 80 + (Math.max(1, level) - 1) * 40;
}

/** Kumulierte XP-Schwelle für ein Level (Level 1 = 0 XP). */
export function totalXpForLevel(level: number): number {
  const capped = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  let total = 0;
  for (let l = 1; l < capped; l++) total += xpForNextLevel(l);
  return total;
}

export function levelFromXp(xp: number): number {
  const safeXp = Math.max(0, xp);
  let level = 1;
  let remaining = safeXp;
  while (level < MAX_LEVEL && remaining >= xpForNextLevel(level)) {
    remaining -= xpForNextLevel(level);
    level++;
  }
  return level;
}

export interface LevelProgress {
  level: number;
  current: number;
  needed: number;
  fraction: number;
  totalXp: number;
}

export function levelProgress(xp: number): LevelProgress {
  const safeXp = Math.max(0, xp);
  let level = 1;
  let remaining = safeXp;
  while (level < MAX_LEVEL && remaining >= xpForNextLevel(level)) {
    remaining -= xpForNextLevel(level);
    level++;
  }
  const needed = xpForNextLevel(level);
  return {
    level,
    current: remaining,
    needed,
    fraction: level >= MAX_LEVEL ? 1 : Math.max(0, Math.min(1, remaining / needed)),
    totalXp: safeXp,
  };
}

export function xpRewardForRound(summary: RoundSummary): number {
  if (summary.score <= 0 && summary.hits === 0) return 0;
  const base = Math.floor(summary.score / 8);
  const hitBonus = summary.hits * 4;
  const perfectBonus = summary.perfectHits * 8;
  return Math.max(15, base + hitBonus + perfectBonus);
}

export function featherRewardForRound(summary: RoundSummary): number {
  const base = Math.floor(summary.score / 25);
  const accuracyBonus = Math.floor(summary.accuracy * 30);
  return Math.max(summary.hits > 0 ? 12 : 0, base + accuracyBonus);
}

export function modeUnlockEntries(): Array<{ id: string; modeId: ModeId; unlockLevel: number }> {
  return PUBLIC_MODE_IDS.map((id) => ({
    id: `mode:${id}`,
    modeId: id,
    unlockLevel: MODE_CONFIGS[id].unlockLevel,
  }));
}

export function mapUnlockEntries(): Array<{ id: string; mapId: MapId; unlockLevel: number }> {
  return MAP_IDS.map((id) => ({
    id: `map:${id}`,
    mapId: id,
    unlockLevel: MAP_CONFIGS[id].unlockLevel,
  }));
}

export function isModeUnlocked(modeId: ModeId, level: number): boolean {
  if (modeId === 'tutorial') return true;
  return level >= MODE_CONFIGS[modeId].unlockLevel;
}

export function isMapUnlocked(mapId: MapId, level: number): boolean {
  return level >= MAP_CONFIGS[mapId].unlockLevel;
}

export function newlyUnlockedAtLevel(levelBefore: number, levelAfter: number): string[] {
  const unlocked: string[] = [];
  for (const entry of modeUnlockEntries()) {
    if (entry.unlockLevel > levelBefore && entry.unlockLevel <= levelAfter) unlocked.push(entry.id);
  }
  for (const entry of mapUnlockEntries()) {
    if (entry.unlockLevel > levelBefore && entry.unlockLevel <= levelAfter) unlocked.push(entry.id);
  }
  return unlocked;
}

export function bestScoreFor(highscores: ReadonlyArray<{ modeId: string; mapId: string; score: number }>, modeId: ModeId, mapId: MapId): number | null {
  let best: number | null = null;
  for (const entry of highscores) {
    if (entry.modeId === modeId && entry.mapId === mapId) {
      if (best === null || entry.score > best) best = entry.score;
    }
  }
  return best;
}

export function currentModeConfig(modeId: ModeId): ModeConfig {
  return MODE_CONFIGS[modeId];
}
