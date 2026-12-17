import type { AchievementContext, ChallengeState, RoundSummary } from '../config/types';
import { ACHIEVEMENTS, CHALLENGES, type AchievementDef } from '../config/progression';
import { applyChallenges, calculateFeatherGain, calculateXpGain, levelFromXp } from './progression';
import { translate } from './i18n';

export interface AchievementResult {
  newlyEarned: string[];
  newBadges: string[];
  rewardFeathers: number;
}

/** Evaluate all achievements; returns only ones not already in ctx.achievements. */
export function evaluateAchievements(ctx: AchievementContext): AchievementResult {
  const newlyEarned: string[] = [];
  const newBadges: string[] = [];
  let rewardFeathers = 0;
  for (const def of ACHIEVEMENTS) {
    if (ctx.achievements.includes(def.id)) continue;
    if (def.check(ctx)) {
      newlyEarned.push(def.id);
      rewardFeathers += def.rewardFeathers;
      if (def.badge) newBadges.push(def.badge);
    }
  }
  return { newlyEarned, newBadges, rewardFeathers };
}

export function achievementCompletion(def: AchievementDef, ctx: AchievementContext): number {
  if (ctx.achievements.includes(def.id)) return 1;
  return Math.max(0, Math.min(1, def.progress ? def.progress(ctx) : def.check(ctx) ? 1 : 0));
}

/**
 * Full round-to-save pipeline (pure): XP, currency, achievements, challenges, rank summary enrich.
 * Presentation uses the returned summary and mutates the save separately.
 */
export interface RoundProgressionResult {
  summary: RoundSummary;
  xpGain: number;
  featherGain: number;
  newAchievements: string[];
  newBadges: string[];
  achievementFeatherReward: number;
  challengeFeatherReward: number;
  challengeXpReward: number;
  updatedChallenges: Record<string, ChallengeState>;
  challengeChanges: Array<{ id: string; progress: number; target: number; completed: boolean }>;
  newLevel: number;
}

export function finalizeProgression(
  baseSummary: Omit<
    RoundSummary,
    | 'xpGain'
    | 'featherGain'
    | 'newAchievements'
    | 'newBadges'
    | 'completedChallenges'
    | 'updatedChallenges'
  >,
  ctx: {
    statsBefore: AchievementContext['stats'];
    achievements: string[];
    challenges: Record<string, ChallengeState>;
    xpBefore: number;
  }
): RoundProgressionResult {
  const xpGain = calculateXpGain(
    baseSummary.score,
    baseSummary.perfectHits,
    baseSummary.maxCombo,
    baseSummary.bossesKilled
  );
  const featherGain = calculateFeatherGain(baseSummary.score, baseSummary.bossesKilled);
  const challengeResult = applyChallenges(ctx.challenges, {
    ...baseSummary,
    xpGain,
    featherGain,
  } as RoundSummary);

  // Build the post-round context for achievements (statsBefore + this round).
  const round = { ...baseSummary, xpGain, featherGain } as RoundSummary;
  const postStats = { ...ctx.statsBefore };
  postStats.rounds += 1;
  postStats.shots += round.shots;
  postStats.hits += round.hits;
  postStats.misses += round.misses;
  postStats.perfectHits += round.perfectHits;
  postStats.totalScore += round.score;
  postStats.playSeconds += round.durationPlayed;
  postStats.bestScore = Math.max(postStats.bestScore, round.score);
  postStats.bestCombo = Math.max(postStats.bestCombo, round.maxCombo);
  postStats.bestAccuracy = Math.max(postStats.bestAccuracy, round.accuracy);
  postStats.bestPerfectStreak = Math.max(postStats.bestPerfectStreak, round.perfectStreak);
  postStats.bossKills += round.bossesKilled;
  postStats.chainCompletions += round.chainsCompleted;
  postStats.maxChainStations = Math.max(postStats.maxChainStations, round.maxChainStations);
  postStats.swarmBonuses += round.swarmsCleared;
  postStats.maxMultikill = Math.max(postStats.maxMultikill, round.maxMultikill);
  postStats.goldInStorm += round.goldInStorm ? 1 : 0;
  if (round.isDaily) postStats.dailyRounds += 1;
  if (!postStats.mapsPlayed.includes(round.map)) postStats.mapsPlayed.push(round.map);
  if (!postStats.modesPlayed.includes(round.mode)) postStats.modesPlayed.push(round.mode);

  const ach = evaluateAchievements({ stats: postStats, round, achievements: ctx.achievements });
  const totalXpGain = xpGain + challengeResult.rewardXp;
  const totalFeatherGain = featherGain + ach.rewardFeathers + challengeResult.rewardFeathers;
  const newLevel = levelFromXp(ctx.xpBefore + totalXpGain);

  const summary: RoundSummary = {
    ...round,
    xpGain: totalXpGain,
    featherGain: totalFeatherGain,
    newAchievements: ach.newlyEarned,
    newBadges: ach.newBadges,
    completedChallenges: challengeResult.newlyCompleted,
    updatedChallenges: challengeResult.changed,
  };

  return {
    summary,
    xpGain: totalXpGain,
    featherGain: totalFeatherGain,
    newAchievements: ach.newlyEarned,
    newBadges: ach.newBadges,
    achievementFeatherReward: ach.rewardFeathers,
    challengeFeatherReward: challengeResult.rewardFeathers,
    challengeXpReward: challengeResult.rewardXp,
    updatedChallenges: challengeResult.updated,
    challengeChanges: challengeResult.changed,
    newLevel,
  };
}

/** For tests: verify localization fallback is wired for achievement names. */
export function localizedAchievementCount(
  dictionaries: Parameters<typeof translate>[0],
  lang: 'de' | 'en'
): number {
  return ACHIEVEMENTS.filter((a) => translate(dictionaries, lang, a.nameKey) !== a.nameKey).length;
}

export { CHALLENGES };
