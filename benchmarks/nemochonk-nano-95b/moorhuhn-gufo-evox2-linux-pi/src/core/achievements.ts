import { CHALLENGES } from './config';
import type { RoundResult, RoundStats, SaveData } from './types';

export interface AchievementDefinition {
  id: string;
  key: string;
  icon: string;
  condition: (stats: RoundStats, result: RoundResult, save: SaveData) => boolean;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  { id: 'firstFeather', key: 'achievement.firstFeather', icon: '✦', condition: (s) => s.hits >= 1 },
  {
    id: 'clean20',
    key: 'achievement.clean20',
    icon: '✓',
    condition: (s) => s.hits >= 20 && s.misses === 0,
  },
  { id: 'perfect5', key: 'achievement.perfect5', icon: '◎', condition: (s) => s.perfectHits >= 5 },
  { id: 'combo25', key: 'achievement.combo25', icon: '×', condition: (s) => s.highestCombo >= 25 },
  {
    id: 'accuracy80',
    key: 'achievement.accuracy80',
    icon: '➶',
    condition: (s, _r, save) =>
      save.stats.rounds >= 1 && s.shots >= 10 && (s.hits / s.shots) * 100 >= 80,
  },
  {
    id: 'chain5',
    key: 'achievement.chain5',
    icon: '⚙',
    condition: (s) => s.longestChain >= 5 && s.chainBonus > 0,
  },
  {
    id: 'bossClean',
    key: 'achievement.bossClean',
    icon: '♜',
    condition: (s) => s.bossesDefeated > 0 && s.misses === 0,
  },
  {
    id: 'goldStorm',
    key: 'achievement.goldStorm',
    icon: '⚡',
    condition: (s) => s.goldInStorm > 0,
  },
  {
    id: 'rankS',
    key: 'achievement.rankS',
    icon: 'S',
    condition: (_s, r) => ['S', 'SS', 'SSS'].includes(r.rank),
  },
  {
    id: 'nightOwl',
    key: 'achievement.nightOwl',
    icon: '☾',
    condition: (_s, r) => r.location === 'moon' && r.score >= 10000,
  },
  {
    id: 'explorer',
    key: 'achievement.explorer',
    icon: '⌖',
    condition: (_s, _r, save) => save.stats.rounds >= 6,
  },
  {
    id: 'century',
    key: 'achievement.century',
    icon: '100',
    condition: (_s, _r, save) => save.stats.hits >= 100,
  },
];

export function evaluateAchievements(
  save: SaveData,
  stats: RoundStats,
  result: RoundResult,
): string[] {
  const unlocked: string[] = [];
  for (const achievement of ACHIEVEMENTS) {
    if (save.achievements.some((item) => item.id === achievement.id)) continue;
    if (achievement.condition(stats, result, save)) {
      save.achievements.push({ id: achievement.id, unlockedAt: new Date().toISOString() });
      unlocked.push(achievement.id);
    }
  }
  return unlocked;
}

export function evaluateChallenges(
  save: SaveData,
  stats: RoundStats,
  _result: RoundResult,
): string[] {
  void _result;
  const completed: string[] = [];
  const values: Record<string, number> = {
    clean20: stats.misses === 0 ? stats.hits : 0,
    perfect5: stats.perfectHits,
    accuracy80: Math.round((stats.hits / Math.max(1, stats.shots)) * 100),
    chain5: stats.longestChain,
    goldStorm: stats.goldInStorm,
    bossClean: stats.bossesDefeated > 0 && stats.misses === 0 ? 1 : 0,
  };
  for (const challenge of CHALLENGES) {
    const progress = save.challenges.find((item) => item.id === challenge.id) ?? {
      id: challenge.id,
      value: 0,
    };
    progress.value = Math.max(progress.value, values[challenge.id] ?? 0);
    if (progress.value >= challenge.target && !progress.completedAt) {
      progress.completedAt = new Date().toISOString();
      completed.push(challenge.id);
    }
    if (!save.challenges.some((item) => item.id === challenge.id)) save.challenges.push(progress);
  }
  return completed;
}

export function levelFromXp(xp: number): number {
  return Math.max(1, Math.min(20, 1 + Math.floor(Math.sqrt(Math.max(0, xp) / 500))));
}

export function xpForLevel(level: number): number {
  return Math.max(0, (level - 1) ** 2 * 500);
}

export function isResultValid(result: RoundResult): boolean {
  return Number.isFinite(result.score) && result.score >= 0 && Number.isFinite(result.accuracy);
}
