/**
 * Player level curve, round rewards and level based unlocks.
 */
import { PROGRESSION, type ProgressionConfig } from '../game/config/balance';
import { MAPS, MAP_IDS } from '../game/config/maps';
import { MODES, MODE_IDS } from '../game/config/modes';
import type { RoundSummary } from '../game/systems/summary';
import type { MapId, ModeId } from '../game/types';

export function xpForLevel(level: number, cfg: ProgressionConfig = PROGRESSION): number {
  return cfg.levelBaseXp + cfg.levelGrowthXp * Math.max(0, level - 1);
}

export interface LevelInfo {
  level: number;
  /** XP earned inside the current level. */
  into: number;
  /** XP needed for the next level. */
  needed: number;
  maxed: boolean;
}

export function levelFromXp(totalXp: number, cfg: ProgressionConfig = PROGRESSION): LevelInfo {
  let level = 1;
  let remaining = Math.max(0, Math.floor(totalXp));
  while (level < cfg.maxLevel && remaining >= xpForLevel(level, cfg)) {
    remaining -= xpForLevel(level, cfg);
    level++;
  }
  const maxed = level >= cfg.maxLevel;
  return { level, into: maxed ? 0 : remaining, needed: xpForLevel(level, cfg), maxed };
}

export interface RoundRewards {
  xp: number;
  quills: number;
}

export function computeRoundRewards(
  summary: RoundSummary,
  cfg: ProgressionConfig = PROGRESSION,
): RoundRewards {
  const mode = MODES[summary.mode];
  const base =
    summary.score * cfg.xpPerScore +
    summary.hits * cfg.xpPerHit +
    summary.perfects * cfg.xpPerPerfect +
    (cfg.xpRankBonus[summary.rank] ?? 0);
  const xp = Math.round(base * mode.xpMultiplier);
  const quills = Math.round(
    (summary.score * cfg.quillsPerScore +
      summary.bossesDefeated.length * 20 +
      summary.secretsFound.length * 15) *
      mode.quillMultiplier,
  );
  return { xp: Math.max(0, xp), quills: Math.max(0, quills) };
}

export function isMapUnlocked(map: MapId, level: number, freePlay: boolean): boolean {
  return freePlay || level >= MAPS[map].unlockLevel;
}

export function isModeUnlocked(mode: ModeId, level: number, freePlay: boolean): boolean {
  return freePlay || level >= MODES[mode].unlockLevel;
}

/** Maps and modes newly unlocked when going from `fromLevel` to `toLevel`. */
export function unlocksBetween(fromLevel: number, toLevel: number): { maps: MapId[]; modes: ModeId[] } {
  return {
    maps: MAP_IDS.filter((m) => MAPS[m].unlockLevel > fromLevel && MAPS[m].unlockLevel <= toLevel),
    modes: MODE_IDS.filter((m) => MODES[m].unlockLevel > fromLevel && MODES[m].unlockLevel <= toLevel),
  };
}
