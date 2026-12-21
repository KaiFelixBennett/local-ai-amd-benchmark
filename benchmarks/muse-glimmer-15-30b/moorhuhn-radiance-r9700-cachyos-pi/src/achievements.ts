import type { SaveData } from './types';
import type { Rank } from './scoring';

export interface AchievementContext {
  lastScore: number;
  lastRank: Rank | null;
  lastPerfectHits: number;
  lastMaxCombo: number;
  lastAccuracy: number;
  lastMisses: number;
  lastHitGolden: boolean;
  lastBossDefeated: boolean;
  lastChainLength: number;
  totalGamesAfter: number;
}

export interface AchievementDef {
  id: string;
  nameKey: string;
  descKey: string;
  check: (save: SaveData, ctx: AchievementContext) => boolean;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_game',
    nameKey: 'ach_first_game_name',
    descKey: 'ach_first_game_desc',
    check: (_save, ctx) => ctx.totalGamesAfter >= 1,
  },
  {
    id: 'score_500',
    nameKey: 'ach_score_500_name',
    descKey: 'ach_score_500_desc',
    check: (_save, ctx) => ctx.lastScore >= 500,
  },
  {
    id: 'score_1500',
    nameKey: 'ach_score_1500_name',
    descKey: 'ach_score_1500_desc',
    check: (_save, ctx) => ctx.lastScore >= 1500,
  },
  {
    id: 'score_3000',
    nameKey: 'ach_score_3000_name',
    descKey: 'ach_score_3000_desc',
    check: (_save, ctx) => ctx.lastScore >= 3000,
  },
  {
    id: 'perfect_1',
    nameKey: 'ach_perfect_1_name',
    descKey: 'ach_perfect_1_desc',
    check: (_save, ctx) => ctx.lastPerfectHits >= 1,
  },
  {
    id: 'perfect_5',
    nameKey: 'ach_perfect_5_name',
    descKey: 'ach_perfect_5_desc',
    check: (_save, ctx) => ctx.lastPerfectHits >= 5,
  },
  {
    id: 'combo_5',
    nameKey: 'ach_combo_5_name',
    descKey: 'ach_combo_5_desc',
    check: (_save, ctx) => ctx.lastMaxCombo >= 5,
  },
  {
    id: 'combo_10',
    nameKey: 'ach_combo_10_name',
    descKey: 'ach_combo_10_desc',
    check: (_save, ctx) => ctx.lastMaxCombo >= 10,
  },
  {
    id: 'hit_golden',
    nameKey: 'ach_hit_golden_name',
    descKey: 'ach_hit_golden_desc',
    check: (_save, ctx) => ctx.lastHitGolden,
  },
  {
    id: 'boss',
    nameKey: 'ach_boss_name',
    descKey: 'ach_boss_desc',
    check: (_save, ctx) => ctx.lastBossDefeated,
  },
  {
    id: 'chain',
    nameKey: 'ach_chain_name',
    descKey: 'ach_chain_desc',
    check: (_save, ctx) => ctx.lastChainLength >= 1,
  },
  {
    id: 'chain_5',
    nameKey: 'ach_chain_5_name',
    descKey: 'ach_chain_5_desc',
    check: (_save, ctx) => ctx.lastChainLength >= 5,
  },
  {
    id: 'accuracy',
    nameKey: 'ach_accuracy_name',
    descKey: 'ach_accuracy_desc',
    check: (_save, ctx) => ctx.lastAccuracy >= 0.8,
  },
  {
    id: 'no_miss',
    nameKey: 'ach_no_miss_name',
    descKey: 'ach_no_miss_desc',
    check: (_save, ctx) => ctx.lastMisses === 0 && ctx.totalGamesAfter >= 1,
  },
  {
    id: 'ten_games',
    nameKey: 'ach_10_games_name',
    descKey: 'ach_10_games_desc',
    check: (_save, ctx) => ctx.totalGamesAfter >= 10,
  },
  {
    id: 'fifty_games',
    nameKey: 'ach_50_games_name',
    descKey: 'ach_50_games_desc',
    check: (_save, ctx) => ctx.totalGamesAfter >= 50,
  },
  {
    id: 'sss',
    nameKey: 'ach_sss_name',
    descKey: 'ach_sss_desc',
    check: (_save, ctx) => ctx.lastRank === 'SSS',
  },
];

/** Checks all achievements against the current save. Returns newly unlocked IDs. */
export function checkAchievements(
  save: SaveData,
  ctx: AchievementContext,
): string[] {
  const newly: string[] = [];
  for (const def of ACHIEVEMENTS) {
    if (save.unlockedAchievements.includes(def.id)) continue;
    if (def.check(save, ctx)) newly.push(def.id);
  }
  return newly;
}

/** Instant-achievements that don't need a round context. */
export function checkInstantAchievements(save: SaveData): string[] {
  const newly: string[] = [];
  if (save.totalGames >= 1 && !save.unlockedAchievements.includes('first_game')) {
    newly.push('first_game');
  }
  if (save.totalGames >= 10 && !save.unlockedAchievements.includes('ten_games')) {
    newly.push('ten_games');
  }
  if (save.totalGames >= 50 && !save.unlockedAchievements.includes('fifty_games')) {
    newly.push('fifty_games');
  }
  return newly;
}