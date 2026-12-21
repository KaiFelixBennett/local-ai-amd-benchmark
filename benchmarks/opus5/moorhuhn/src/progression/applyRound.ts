/**
 * Books a finished round into the savegame: statistics, highscores, daily record,
 * experience, currency, challenges and achievements. Returns everything the
 * results screen needs to celebrate.
 */
import { MAPS } from '../game/config/maps';
import type { RoundSummary } from '../game/systems/summary';
import type { MapId, ModeId } from '../game/types';
import { highscoreKey, type Profile, type SaveData } from '../save/schema';
import { evaluateAchievements, type AchievementDef } from './achievements';
import { applyRoundToChallenges, rollChallenges, type ChallengeDef } from './challenges';
import { computeRoundRewards, levelFromXp, unlocksBetween, type RoundRewards } from './levels';

export interface RoundOutcome {
  rewards: RoundRewards;
  bonusXp: number;
  bonusQuills: number;
  levelBefore: number;
  levelAfter: number;
  unlockedMaps: MapId[];
  unlockedModes: ModeId[];
  newAchievements: AchievementDef[];
  completedChallenges: ChallengeDef[];
  previousBest: number | null;
  isRecord: boolean;
  highscorePosition: number | null;
  dailyPreviousBest: number | null;
  dailyRecord: boolean;
  newBadges: string[];
}

export function ensureChallenges(profile: Profile): void {
  if (profile.challenges.active.length === 0) {
    profile.challenges.active = rollChallenges(profile.challenges.rotation);
  }
}

export function applyRoundResult(
  save: SaveData,
  summary: RoundSummary,
  now: Date = new Date(),
): RoundOutcome {
  const { stats, profile } = save;

  // ---- highscores
  const key = highscoreKey(summary.mode, summary.map);
  const list = save.highscores[key] ?? [];
  const previousBest = list.length > 0 ? list[0]!.score : null;
  const entry = {
    score: summary.score,
    rank: summary.rank,
    accuracy: summary.accuracy,
    bestCombo: summary.bestCombo,
    date: now.toISOString(),
    map: summary.map,
    mode: summary.mode,
  };
  const updated = [...list, entry].sort((a, b) => b.score - a.score).slice(0, 10);
  save.highscores[key] = updated;
  const position = updated.indexOf(entry);
  const highscorePosition = position >= 0 && summary.score > 0 ? position + 1 : null;
  const isRecord = summary.score > 0 && summary.score > (previousBest ?? 0);

  // ---- daily
  let dailyPreviousBest: number | null = null;
  let dailyRecord = false;
  if (summary.dailyKey) {
    const rec = save.daily[summary.dailyKey];
    dailyPreviousBest = rec?.best ?? null;
    dailyRecord = summary.score > (dailyPreviousBest ?? 0);
    save.daily[summary.dailyKey] = {
      best: Math.max(summary.score, rec?.best ?? 0),
      rank: dailyRecord || !rec ? summary.rank : rec.rank,
      attempts: (rec?.attempts ?? 0) + 1,
      map: summary.map,
      modifier: summary.dailyModifier ?? 'none',
    };
    // Keep the daily table small.
    const keys = Object.keys(save.daily).sort();
    while (keys.length > 60) delete save.daily[keys.shift()!];
  }

  // ---- statistics
  stats.roundsPlayed += 1;
  stats.totalScore += summary.score;
  stats.shots += summary.shots;
  stats.hits += summary.hits;
  stats.misses += summary.misses;
  stats.perfects += summary.perfects;
  stats.bestCombo = Math.max(stats.bestCombo, summary.bestCombo);
  stats.bestStreak = Math.max(stats.bestStreak, summary.bestStreak);
  stats.playTimeSec += summary.durationSec;
  for (const [type, n] of Object.entries(summary.typesHit)) {
    stats.targetsByType[type] = (stats.targetsByType[type] ?? 0) + (n ?? 0);
  }
  for (const boss of summary.bossesDefeated)
    stats.bossesDefeated[boss] = (stats.bossesDefeated[boss] ?? 0) + 1;
  for (const chain of summary.chains) {
    const def = MAPS[summary.map].chains.find((c) => c.id === chain.id);
    if (def && chain.stations >= def.stations)
      stats.chainsCompleted[chain.id] = (stats.chainsCompleted[chain.id] ?? 0) + 1;
  }
  for (const ev of summary.eventsSeen) stats.eventsSeen[ev] = (stats.eventsSeen[ev] ?? 0) + 1;
  stats.envHits += summary.envHits;
  stats.goldHits += summary.typesHit.goldschnabel ?? 0;
  if (summary.flags.tricksterHit) stats.pranks += 1;
  if (summary.fastestReactionMs !== null) {
    stats.fastestReactionMs =
      stats.fastestReactionMs === null
        ? summary.fastestReactionMs
        : Math.min(stats.fastestReactionMs, summary.fastestReactionMs);
  }
  if (summary.shots >= 20) stats.bestAccuracy = Math.max(stats.bestAccuracy, summary.accuracy);
  stats.ranks[summary.rank] = (stats.ranks[summary.rank] ?? 0) + 1;
  stats.roundsByMode[summary.mode] = (stats.roundsByMode[summary.mode] ?? 0) + 1;
  stats.roundsByMap[summary.map] = (stats.roundsByMap[summary.map] ?? 0) + 1;

  // ---- discoveries
  const found = new Set([...profile.hiddenFound[summary.map], ...summary.hiddenFound]);
  profile.hiddenFound[summary.map] = [...found];
  profile.secrets = [...new Set([...profile.secrets, ...summary.secretsFound])];

  // ---- rewards
  const levelBefore = levelFromXp(profile.xp).level;
  const rewards = computeRoundRewards(summary);
  profile.xp += rewards.xp;
  profile.quills += rewards.quills;
  let bonusXp = 0;
  let bonusQuills = 0;

  // ---- challenges
  ensureChallenges(profile);
  const chal = applyRoundToChallenges(profile.challenges.active, summary);
  profile.challenges.active = chal.active;
  for (const c of chal.completed) {
    bonusXp += c.reward.xp;
    bonusQuills += c.reward.quills;
  }
  if (profile.challenges.active.every((c) => c.done)) {
    profile.challenges.completedTotal += profile.challenges.active.length;
    profile.challenges.rotation += 1;
    profile.challenges.active = rollChallenges(
      profile.challenges.rotation,
      3,
      profile.challenges.active.map((c) => c.id),
    );
  }
  profile.xp += bonusXp;
  profile.quills += bonusQuills;

  // ---- achievements
  const newAchievements = evaluateAchievements({ summary, stats, profile });
  const newBadges: string[] = [];
  for (const def of newAchievements) {
    profile.achievements[def.id] = now.getTime();
    profile.quills += def.quills;
    bonusQuills += def.quills;
    if (def.badge) newBadges.push(def.badge);
  }
  if (!profile.equipped.badge && newBadges.length > 0) profile.equipped.badge = newBadges[0]!;

  const levelAfter = levelFromXp(profile.xp).level;
  const unlocks = unlocksBetween(levelBefore, levelAfter);

  return {
    rewards,
    bonusXp,
    bonusQuills,
    levelBefore,
    levelAfter,
    unlockedMaps: unlocks.maps,
    unlockedModes: unlocks.modes,
    newAchievements,
    completedChallenges: chal.completed,
    previousBest,
    isRecord,
    highscorePosition,
    dailyPreviousBest,
    dailyRecord,
    newBadges,
  };
}

/** All badge ids that can be earned. */
export function badgeIdsFromAchievements(defs: readonly AchievementDef[]): string[] {
  return defs.filter((d) => d.badge).map((d) => d.badge!);
}
