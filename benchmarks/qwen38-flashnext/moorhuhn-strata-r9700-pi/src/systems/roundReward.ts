/** XP / coin rewards for a finished round. Pure, uses the balance tables. */

import { UNLOCKS, XP_RULES } from '../config/balance';
import type { RankId } from '../core/types';
import type { RoundMetrics } from './metrics';

export interface RewardInput {
  metrics: RoundMetrics;
  rank: RankId;
  modeXpScale: number;
  chainsCompleted: number;
  chainRewards: number;
  miniBosses: number;
  eventsSurvived: number;
}

export interface RewardResult {
  xp: number;
  coins: number;
  breakdown: { key: string; value: number }[];
}

export function computeRewards(input: RewardInput): RewardResult {
  const { metrics, rank } = input;
  const multiplier = XP_RULES.rankMultiplier[rank] ?? 1;

  const hitXp = metrics.hits * XP_RULES.perHit;
  const perfectXp = metrics.perfectHits * XP_RULES.perPerfect;
  const multikillXp = metrics.multikillMax > 1 ? XP_RULES.perMultikill : 0;
  const chainXp = input.chainsCompleted * XP_RULES.perChain;
  const bossXp = input.miniBosses * XP_RULES.perMiniBoss;
  const eventXp = input.eventsSurvived * XP_RULES.perEventSurvived;

  const rawXp =
    (hitXp + perfectXp + multikillXp + chainXp + bossXp + eventXp) * multiplier * input.modeXpScale;

  const coins =
    Math.round(metrics.score * XP_RULES.coinsPerScore) +
    input.chainsCompleted * XP_RULES.coinsPerChain +
    input.miniBosses * XP_RULES.coinsPerMiniBoss +
    Math.round(input.chainRewards * 0.02);

  return {
    xp: Math.max(0, Math.round(rawXp)),
    coins: Math.max(0, coins),
    breakdown: [
      { key: 'results.hits', value: hitXp },
      { key: 'results.perfect', value: perfectXp },
      { key: 'results.eventBonus', value: eventXp },
      { key: 'results.chainBonus', value: chainXp },
      { key: 'results.bossesDefeated', value: bossXp },
    ],
  };
}

/** Helper for menus: xp needed from the current level to the next. */
export function xpToNextLevel(xp: number): { current: number; needed: number; ratio: number; level: number } {
  const table = UNLOCKS.xpPerLevel;
  let level = 1;
  for (let i = 1; i < table.length; i++) {
    if (xp >= (table[i] ?? Infinity)) level = i + 1;
  }
  const current = table[level - 1] ?? 0;
  const next = table[level];
  if (next === undefined) return { current: xp - current, needed: 0, ratio: 1, level };
  const needed = next - current;
  return { current: xp - current, needed, ratio: Math.min(1, (xp - current) / Math.max(1, needed)), level };
}
