/**
 * Pure progression system: XP/levels, unlocks, highscores, daily records,
 * challenge progress and achievement evaluation.
 *
 * `applyRound()` mutates the given SaveData in place and returns a diff so
 * the UI can celebrate level-ups, new achievements, records, etc. All
 * computations are deterministic and unit-testable.
 */

import type { MapId, ModeId, TargetId } from '../core/types';
import { localDateKey } from '../core/rng';
import { XP, xpForLevel } from '../config/balance';
import { ACHIEVEMENTS, type AchievementContext } from '../config/achievements';
import { CHALLENGES, type ChallengeDef } from '../config/challenges';
import { getMap, MAPS } from '../config/maps';
import { getMode } from '../config/modes';
import { propsForMap } from '../config/props';
import { isBetterRank } from './rank';
import type { RoundSummary } from './round';
import { roundXp } from './round';
import type { SaveData } from './save';

// ------------------------------------------------------------------- levels

export function levelForXp(xp: number): number {
  let level = 1;
  while (level < XP.maxLevel && xp >= xpForLevel(level + 1)) level += 1;
  return level;
}

// ------------------------------------------------------------------ unlocks

export interface CosmeticUnlock {
  kind: 'crosshair' | 'hud' | 'weaponSkin';
  id: string;
  level: number;
  achievement?: string;
}

export const COSMETIC_UNLOCKS: readonly CosmeticUnlock[] = [
  { kind: 'crosshair', id: 'classic', level: 1 },
  { kind: 'crosshair', id: 'feather', level: 2 },
  { kind: 'crosshair', id: 'ring', level: 3 },
  { kind: 'crosshair', id: 'cross', level: 5 },
  { kind: 'crosshair', id: 'moon', level: 7 },
  { kind: 'crosshair', id: 'skull', level: 10, achievement: 'rank_sss' },
  { kind: 'hud', id: 'standard', level: 1 },
  { kind: 'hud', id: 'wood', level: 2 },
  { kind: 'hud', id: 'minimal', level: 4 },
  { kind: 'hud', id: 'neon', level: 6 },
  { kind: 'weaponSkin', id: 'standard', level: 1 },
  { kind: 'weaponSkin', id: 'moorland', level: 3 },
  { kind: 'weaponSkin', id: 'moonlit', level: 6 },
  { kind: 'weaponSkin', id: 'golden', level: 8, achievement: 'score_25k' },
];

export function isMapUnlocked(mapId: MapId, level: number): boolean {
  return getMap(mapId).unlockLevel <= level;
}

export function isModeUnlocked(modeId: ModeId, level: number): boolean {
  return getMode(modeId).unlockLevel <= level;
}

export function isCosmeticUnlocked(
  kind: CosmeticUnlock['kind'],
  id: string,
  level: number,
  achievements: SaveData['achievements'],
): boolean {
  const entry = COSMETIC_UNLOCKS.find((c) => c.kind === kind && c.id === id);
  if (!entry) return false;
  if (level >= entry.level) return true;
  if (entry.achievement && achievements[entry.achievement]?.unlocked) return true;
  return false;
}

/** All maps/modes/cosmetics that became unlocked when reaching `level`. */
export function unlocksAtLevel(
  oldLevel: number,
  newLevel: number,
  achievements: SaveData['achievements'],
): { maps: MapId[]; modes: ModeId[]; cosmetics: string[] } {
  const maps: MapId[] = [];
  const modes: ModeId[] = [];
  const cosmetics: string[] = [];
  for (const m of MAPS) {
    if (m.unlockLevel > oldLevel && m.unlockLevel <= newLevel) maps.push(m.id);
  }
  for (const mode of Object.keys({ classic: 1, blitz: 1, precision: 1, endless: 1, daily: 1, zen: 1 }) as ModeId[]) {
    if (isModeUnlocked(mode, newLevel) && !isModeUnlocked(mode, oldLevel)) modes.push(mode);
  }
  for (const c of COSMETIC_UNLOCKS) {
    const wasUnlocked =
      c.level <= oldLevel || (c.achievement !== undefined && achievements[c.achievement]?.unlocked === true);
    const isUnlocked =
      c.level <= newLevel || (c.achievement !== undefined && achievements[c.achievement]?.unlocked === true);
    if (!wasUnlocked && isUnlocked) cosmetics.push(`${c.kind}:${c.id}`);
  }
  return { maps, modes, cosmetics };
}

// ---------------------------------------------------------------- challenges

function challengeValue(def: ChallengeDef, summary: RoundSummary): number {
  switch (def.metric) {
    case 'noMissStreak':
      return summary.maxNoMissStreak;
    case 'perfectStreak':
      return summary.maxPerfectStreak;
    case 'swarmFast':
      return summary.swarmFastKills;
    case 'bossNoMiss':
      return summary.bossNoMissKills;
    case 'hiddenMaps':
      return summary.hiddenCompleteMaps.length;
    case 'accuracyRounds':
      return summary.shots >= 10 && summary.accuracy >= 0.8 ? 1 : 0;
    case 'chainStages':
      return summary.chainStagesMax;
    case 'goldStorm':
      return summary.goldStormHits;
    default:
      return 0;
  }
}

// ----------------------------------------------------------------- applyRound

export interface ApplyRoundResult {
  xpGained: number;
  oldLevel: number;
  newLevel: number;
  newAchievements: string[];
  completedChallenges: string[];
  challengeProgress: { id: string; progress: number; goal: number; completed: boolean }[];
  newHighscore: boolean;
  previousBest: number;
  rankImproved: boolean;
  dailyUpdated: boolean;
  dailyStreak: number;
  unlockedMaps: MapId[];
  unlockedModes: ModeId[];
  unlockedCosmetics: string[];
}

const HIGHSCORE_CAP = 100;

export function applyRound(save: SaveData, summary: RoundSummary, now = new Date()): ApplyRoundResult {
  const stats = save.stats;

  // --- cumulative stats ---------------------------------------------------
  stats.roundsPlayed += 1;
  stats.totalShots += summary.shots;
  stats.totalHits += summary.hits;
  stats.totalMisses += summary.misses;
  stats.totalPerfect += summary.perfectHits;
  stats.totalScore += summary.score;
  stats.playtimeMs += summary.durationMs;
  if (summary.maxCombo > stats.maxComboEver) stats.maxComboEver = summary.maxCombo;
  if (summary.chainStagesMax > stats.maxChainStages) stats.maxChainStages = summary.chainStagesMax;
  stats.chainsTriggered += summary.chainsTriggered;
  stats.decoyHits += summary.decoyHits;
  stats.goldHitsEver += summary.goldHits;
  stats.stormGoldHits += summary.goldStormHits;
  stats.swarmFullKills += summary.swarmBonuses;

  for (const [id, count] of Object.entries(summary.targetsHit)) {
    if (count === undefined) continue;
    stats.targetsHit[id] = (stats.targetsHit[id] ?? 0) + count;
  }
  for (const boss of summary.bossesDefeated) {
    stats.bossesDefeated[boss] = (stats.bossesDefeated[boss] ?? 0) + 1;
  }
  if (!stats.mapsPlayed.includes(summary.mapId)) stats.mapsPlayed.push(summary.mapId);
  if (!stats.modesPlayed.includes(summary.modeId)) stats.modesPlayed.push(summary.modeId);
  for (const secret of summary.secretChains) {
    if (!stats.secretsFound.includes(secret as MapId)) stats.secretsFound.push(secret as MapId);
  }
  if (summary.modeId === 'zen') stats.zenRounds += 1;
  if (summary.modeId === 'endless' && summary.durationMs > stats.endlessBestMs) {
    stats.endlessBestMs = summary.durationMs;
  }
  if (summary.modeId === 'blitz' && summary.score > stats.blitzBest) stats.blitzBest = summary.score;
  if (summary.modeId === 'precision' && summary.shots >= 10 && summary.accuracy > stats.precisionBestAccuracy) {
    stats.precisionBestAccuracy = summary.accuracy;
  }
  if (summary.featherstormSurvived) stats.featherstormSurvived += 1;

  // --- daily challenge ----------------------------------------------------
  let dailyUpdated = false;
  if (summary.dailyKey !== null) {
    const key = summary.dailyKey;
    stats.dailyPlayed += 1;
    if (stats.lastDailyKey === null) {
      stats.dailyStreak = 1;
    } else if (stats.lastDailyKey === key) {
      // replaying the same day keeps the streak
    } else {
      const yesterday = localDateKey(new Date(now.getTime() - 86_400_000));
      stats.dailyStreak = stats.lastDailyKey === yesterday ? stats.dailyStreak + 1 : 1;
    }
    stats.lastDailyKey = key;

    if (save.daily === null || save.daily.key !== key) {
      save.daily = { key, seed: summary.seed, best: summary.score, rank: summary.rank, played: 1 };
    } else {
      save.daily.played += 1;
      if (summary.score > save.daily.best) {
        save.daily.best = summary.score;
        save.daily.rank = summary.rank;
      }
    }
    dailyUpdated = true;
  }

  // --- highscore ----------------------------------------------------------
  const previousBest = save.highscores
    .filter((h) => h.modeId === summary.modeId && h.mapId === summary.mapId)
    .reduce((max, h) => Math.max(max, h.score), 0);
  const newHighscore = summary.score > previousBest;
  const rankImproved =
    newHighscore ||
    save.highscores.some(
      (h) =>
        h.modeId === summary.modeId &&
        h.mapId === summary.mapId &&
        h.score === previousBest &&
        isBetterRank(summary.rank, h.rank as RoundSummary['rank']),
    );

  save.highscores.push({
    modeId: summary.modeId,
    mapId: summary.mapId,
    score: summary.score,
    rank: summary.rank,
    accuracy: summary.accuracy,
    dateKey: localDateKey(now),
    seed: summary.seed,
  });
  save.highscores.sort((a, b) => b.score - a.score);
  if (save.highscores.length > HIGHSCORE_CAP) {
    save.highscores.length = HIGHSCORE_CAP;
  }
  if (summary.score > stats.bestScore) stats.bestScore = summary.score;

  // --- XP & levels ----------------------------------------------------------
  const oldLevel = levelForXp(save.progress.xp);
  let xpGained = roundXp(
    summary.score,
    summary.rank,
    XP.scoreFactor,
    XP.rankBonus[summary.rank],
  );

  // --- challenges -----------------------------------------------------------
  const completedChallenges: string[] = [];
  const challengeProgress: ApplyRoundResult['challengeProgress'] = [];
  for (const def of CHALLENGES) {
    const value = challengeValue(def, summary);
    if (value <= 0) {
      const existing = save.challenges[def.id];
      if (existing) {
        challengeProgress.push({
          id: def.id,
          progress: existing.progress,
          goal: def.goal,
          completed: existing.completed,
        });
      }
      continue;
    }
    const existing = save.challenges[def.id] ?? { progress: 0, completed: false };
    if (def.track === 'best') {
      existing.progress = Math.max(existing.progress, value);
    } else {
      existing.progress += value;
    }
    const wasCompleted = existing.completed;
    if (existing.progress >= def.goal && !wasCompleted) {
      existing.completed = true;
      completedChallenges.push(def.id);
      xpGained += def.xp;
      if (!save.progress.badges.includes(`challenge:${def.id}`)) {
        save.progress.badges.push(`challenge:${def.id}`);
      }
    }
    save.challenges[def.id] = existing;
    challengeProgress.push({
      id: def.id,
      progress: existing.progress,
      goal: def.goal,
      completed: existing.completed,
    });
  }

  // --- achievements -----------------------------------------------------------
  const ctx = buildAchievementContext(save, summary);
  const newAchievements: string[] = [];
  for (const ach of ACHIEVEMENTS) {
    const record = save.achievements[ach.id];
    if (record?.unlocked) continue;
    if (ach.check(ctx)) {
      save.achievements[ach.id] = { unlocked: true, unlockedAt: now.toISOString() };
      newAchievements.push(ach.id);
      xpGained += ach.xp;
      if (!save.progress.badges.includes(`achievement:${ach.id}`)) {
        save.progress.badges.push(`achievement:${ach.id}`);
      }
    }
  }

  // --- apply XP ----------------------------------------------------------------
  save.progress.xp += xpGained;
  const newLevel = levelForXp(save.progress.xp);
  save.progress.level = newLevel;

  const unlocks = unlocksAtLevel(oldLevel, newLevel, save.achievements);

  return {
    xpGained,
    oldLevel,
    newLevel,
    newAchievements,
    completedChallenges,
    challengeProgress,
    newHighscore,
    previousBest,
    rankImproved,
    dailyUpdated,
    dailyStreak: stats.dailyStreak,
    unlockedMaps: unlocks.maps,
    unlockedModes: unlocks.modes,
    unlockedCosmetics: unlocks.cosmetics,
  };
}

export function buildAchievementContext(save: SaveData, summary: RoundSummary | null): AchievementContext {
  const stats = save.stats;
  return {
    stats: {
      roundsPlayed: stats.roundsPlayed,
      totalScore: stats.totalScore,
      bestScore: stats.bestScore,
      totalShots: stats.totalShots,
      totalHits: stats.totalHits,
      totalPerfect: stats.totalPerfect,
      maxComboEver: stats.maxComboEver,
      playtimeMs: stats.playtimeMs,
      dailyPlayed: stats.dailyPlayed,
      dailyStreak: stats.dailyStreak,
      bossesDefeated: stats.bossesDefeated as AchievementContext['stats']['bossesDefeated'],
      mapsPlayed: stats.mapsPlayed,
      modesPlayed: stats.modesPlayed,
      secretsFound: stats.secretsFound,
      decoyHits: stats.decoyHits,
      chainsTriggered: stats.chainsTriggered,
      maxChainStages: stats.maxChainStages,
      goldHitsEver: stats.goldHitsEver,
      stormGoldHits: stats.stormGoldHits,
      swarmFullKills: stats.swarmFullKills,
      zenRounds: stats.zenRounds,
      endlessBestMs: stats.endlessBestMs,
      blitzBest: stats.blitzBest,
      precisionBestAccuracy: stats.precisionBestAccuracy,
      featherstormSurvived: stats.featherstormSurvived,
    },
    lastRound: summary
      ? {
          score: summary.score,
          rank: summary.rank,
          accuracy: summary.accuracy,
          shots: summary.shots,
          maxCombo: summary.maxCombo,
          perfectHits: summary.perfectHits,
          modeId: summary.modeId,
          mapId: summary.mapId,
          durationMs: summary.durationMs,
          bossesDefeated: summary.bossesDefeated,
          goldHits: summary.goldHits,
          decoyHits: summary.decoyHits,
          swarmBonuses: summary.swarmBonuses,
          chainStagesMax: summary.chainStagesMax,
          secretChains: summary.secretChains,
          eventActiveAtEnd: summary.eventActiveAtEnd ?? undefined,
        }
      : null,
  };
}

/** Maps where every hidden prop was found during a round. */
export function computeHiddenCompleteMaps(
  mapId: MapId,
  hiddenFound: ReadonlySet<string>,
): MapId[] {
  const hidden = propsForMap(mapId).filter((p) => p.hidden);
  if (hidden.length === 0) return [];
  const all = hidden.every((p) => hiddenFound.has(p.id));
  return all ? [mapId] : [];
}

/** Total hidden props on a map (for progress UI). */
export function hiddenPropCount(mapId: MapId): number {
  return propsForMap(mapId).filter((p) => p.hidden).length;
}

export type { TargetId };