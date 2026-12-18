import { ACHIEVEMENTS } from '../config';
import type { RoundResult, SaveData } from '../types';

export interface AchievementContext {
  goldDuringStorm?: boolean;
  cleanBoss?: boolean;
  flockInThreeSeconds?: boolean;
}

export function evaluateAchievements(save: SaveData, result: RoundResult, context: AchievementContext = {}): string[] {
  const accuracy = result.shots > 0 ? (result.hits / result.shots) * 100 : 0;
  const conditions: Record<string, boolean> = {
    'first-blood': result.hits > 0,
    'perfect-five': result.perfectHits >= 5,
    'combo-twenty': result.maxCombo >= 20,
    'chain-five': result.maxChain >= 5,
    'boss-slayer': result.bossesDefeated > 0,
    'gold-storm': context.goldDuringStorm === true,
    'accuracy-eighty': result.shots >= 10 && accuracy >= 80,
    'daily-regular': result.mode === 'daily' && result.score > 0,
  };
  const unlocked: string[] = [];
  for (const achievement of ACHIEVEMENTS) {
    if (conditions[achievement.id] && !save.achievements.includes(achievement.id)) unlocked.push(achievement.id);
  }
  if (context.cleanBoss === true && !save.achievements.includes('boss-slayer')) unlocked.push('boss-slayer');
  if (context.flockInThreeSeconds === true && !save.achievements.includes('combo-twenty')) {
    // The flock challenge is tracked separately; this keeps the achievement list deterministic.
  }
  return unlocked;
}

export function challengeProgress(save: SaveData, id: string, value: number): number {
  return Math.max(save.challenges[id] ?? 0, value);
}
