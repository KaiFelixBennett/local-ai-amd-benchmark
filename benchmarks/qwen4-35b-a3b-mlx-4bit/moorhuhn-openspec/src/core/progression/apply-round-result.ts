import type { MapId } from '../maps/map-definitions';
import type { GameModeId } from '../modes/game-modes';
import type { SaveGame } from '../save/schema';
import { ACHIEVEMENTS, BADGES, CHALLENGES, type AwardContext } from './awards';
import type { RoundOutcome } from './outcome';
import { unlocksForLevel } from './unlocks';
import { levelForXp, xpForRound } from './xp';

/** What a finished round changed; returned by `applyRoundResult`. */
export interface ProgressionEvents {
  xpGained: number;
  levelsGained: number;
  newMaps: MapId[];
  newModes: GameModeId[];
  feathersEarned: number;
  feathersTotal: number;
  badgesAwarded: string[];
  achievementsAwarded: string[];
  challengesCompleted: string[];
}

/**
 * Folds one finished round into the save: accumulates `stats`, then grants
 * XP, level unlocks, feathers, and one-time awards. Mutates `save` in
 * place; pure with respect to everything else. Awards are guarded by list
 * membership, so re-applying the same outcome never double-awards.
 */
export function applyRoundResult(save: SaveGame, outcome: RoundOutcome): ProgressionEvents {
  const { stats, progress } = save;

  // --- cumulative statistics (moved verbatim from PlayScene.handleRoundEnd)
  stats.roundsPlayed += 1;
  stats.bestScore = Math.max(stats.bestScore, outcome.score);
  stats.totalScore += outcome.score;
  stats.shotsFired += outcome.shots;
  stats.hits += outcome.hits;
  stats.misses += outcome.misses;
  stats.perfectHits += outcome.perfects;
  stats.playtimeSeconds += Math.round(outcome.durationMs / 1000);
  if (!stats.mapsPlayed.includes(outcome.map)) stats.mapsPlayed.push(outcome.map);
  for (const [id, count] of Object.entries(outcome.typeCounts)) {
    stats.targetHits[id] = (stats.targetHits[id] ?? 0) + (count ?? 0);
  }

  // --- XP, level, unlocks
  const xpGained = xpForRound(outcome);
  progress.xp += xpGained;
  const newLevel = levelForXp(progress.xp);
  const levelsGained = Math.max(0, newLevel - progress.level);
  progress.level = newLevel;
  const { maps: newMaps, modes: newModes } = unlocksForLevel(
    newLevel,
    progress.unlockedMaps,
    progress.unlockedModes,
  );
  progress.unlockedMaps.push(...newMaps);
  progress.unlockedModes.push(...newModes);

  // --- feathers (earned from play only)
  const feathersEarned = Math.floor(outcome.score / 100) + (outcome.bossDefeated ? 50 : 0);
  progress.feathers += feathersEarned;

  // --- one-time awards (badges, then challenges, then achievements so the
  // challenges-4 achievement can fire in the same round it completes)
  const ctx: AwardContext = { outcome, stats, progress };

  const badgesAwarded: string[] = [];
  for (const badge of BADGES) {
    if (!progress.badges.includes(badge.id) && badge.check(ctx)) {
      progress.badges.push(badge.id);
      badgesAwarded.push(badge.id);
    }
  }

  const challengesCompleted: string[] = [];
  for (const challenge of CHALLENGES) {
    if (!progress.challengesCompleted.includes(challenge.id) && challenge.check(ctx)) {
      progress.challengesCompleted.push(challenge.id);
      challengesCompleted.push(challenge.id);
    }
  }

  const achievementsAwarded: string[] = [];
  for (const achievement of ACHIEVEMENTS) {
    if (!progress.achievements.includes(achievement.id) && achievement.check(ctx)) {
      progress.achievements.push(achievement.id);
      achievementsAwarded.push(achievement.id);
    }
  }

  return {
    xpGained,
    levelsGained,
    newMaps,
    newModes,
    feathersEarned,
    feathersTotal: progress.feathers,
    badgesAwarded,
    achievementsAwarded,
    challengesCompleted,
  };
}