/**
 * Spielerfortschritt: XP, Level, Münzen, Freischaltungen und Anwendung eines
 * Rundenergebnisses auf den Spielstand.
 */
import { PROGRESS, RANKS, UNLOCKS, type RankDef, type UnlockDef } from './config';
import { rankIndex } from './rank';
import { bestFor, submitScore, type PlayerStats, type SaveData } from './savegame';
import type { MapId, ModeId, RoundResult, TargetId } from './types';
import { evaluateNewAchievements } from './achievements';
import { ensureDailyChallenges, updateChallengeProgress } from './challenges';
import { at } from './safe';

export function levelFromXp(xp: number): number {
  let level = 1;
  for (let l = 1; l <= PROGRESS.maxLevel; l++) {
    if (xp >= PROGRESS.xpForLevel(l)) level = l;
  }
  return level;
}

export function xpForNextLevel(level: number): number | null {
  if (level >= PROGRESS.maxLevel) return null;
  return PROGRESS.xpForLevel(level + 1);
}

export function xpProgressInLevel(xp: number, level: number): { current: number; needed: number } {
  const start = PROGRESS.xpForLevel(level);
  const next = PROGRESS.xpForLevel(level + 1);
  return { current: xp - start, needed: Math.max(1, next - start) };
}

export function findUnlock(id: string): UnlockDef | undefined {
  return UNLOCKS.find((u) => u.id === id);
}

/** Freigeschaltet, wenn Level-Bedingung erfüllt oder explizit gekauft. */
export function isUnlocked(save: SaveData, id: string): boolean {
  if (save.progress.unlocked.includes(id)) return true;
  const def = findUnlock(id);
  if (!def) return false;
  return def.cost === 0 && save.progress.level >= def.level;
}

export function unlockAvailableByLevel(save: SaveData, id: string): boolean {
  const def = findUnlock(id);
  return !!def && save.progress.level >= def.level;
}

export function purchase(
  save: SaveData,
  id: string,
): { ok: boolean; reason: 'notFound' | 'level' | 'coins' | 'owned' | null } {
  const def = findUnlock(id);
  if (!def) return { ok: false, reason: 'notFound' };
  if (isUnlocked(save, id)) return { ok: false, reason: 'owned' };
  if (save.progress.level < def.level) return { ok: false, reason: 'level' };
  if (save.progress.coins < def.cost) return { ok: false, reason: 'coins' };
  save.progress.coins -= def.cost;
  save.progress.unlocked.push(id);
  return { ok: true, reason: null };
}

/** Level-basierte Freischaltungen automatisch anwenden; gibt neue IDs zurück. */
export function applyLevelUnlocks(save: SaveData): string[] {
  const out: string[] = [];
  for (const def of UNLOCKS) {
    if (
      def.cost === 0 &&
      save.progress.level >= def.level &&
      !save.progress.unlocked.includes(def.id)
    ) {
      save.progress.unlocked.push(def.id);
      out.push(def.id);
    }
  }
  return out;
}

export function selectCosmetic(
  save: SaveData,
  type: 'crosshair' | 'hud' | 'weapon',
  id: string,
): boolean {
  if (!isUnlocked(save, id)) return false;
  const def = findUnlock(id);
  if (def?.type !== type) return false;
  save.progress.selected[type] = id;
  return true;
}

export type RoundRewards = {
  xpGained: number;
  coinsGained: number;
  rankBonusCoins: number;
  newAchievements: string[];
  completedChallenges: string[];
  levelBefore: number;
  levelAfter: number;
  newUnlocks: string[];
  isRecord: boolean;
  previousBest: number;
};

export type RoundInput = {
  mode: ModeId;
  map: MapId;
  score: number;
  hits: number;
  misses: number;
  shots: number;
  perfectHits: number;
  bestCombo: number;
  bestPerfectStreak: number;
  bossesDefeated: number;
  bossKinds: TargetId[];
  longestChain: number;
  goldbeaks: number;
  goldInStorm: boolean;
  hiddenObjectsFound: number;
  swarmClears: number;
  targetsHit: Partial<Record<TargetId, number>>;
  envHits: number;
  trickstersHit: number;
  durationSec: number;
  date: string;
  /** Zusätzliche Rundmetriken für Herausforderungen (z. B. maxStreakNoMiss). */
  extraMetrics?: Record<string, number>;
};

export function rankForScore(score: number, par: number): RankDef {
  const ratio = score / Math.max(1, par);
  let r = at(RANKS, 0);
  for (const cand of RANKS) if (ratio >= cand.minRatio) r = cand;
  return r;
}

/**
 * Trägt eine beendete Runde in den Spielstand ein: Statistiken, Highscore,
 * XP, Münzen, Erfolge, Herausforderungen und Level-Freischaltungen.
 */
export function applyRound(save: SaveData, input: RoundInput, parScore: number): RoundRewards {
  const levelBefore = save.progress.level;
  const previousBest = Math.max(bestFor(save, input.mode, input.map), save.stats.bestScore);
  const rank = rankForScore(input.score, parScore);

  // Statistiken
  const s: PlayerStats = save.stats;
  s.roundsPlayed++;
  s.totalHits += input.hits;
  s.totalShots += input.shots;
  s.totalMisses += input.misses;
  s.perfectHits += input.perfectHits;
  s.bossesDefeated += input.bossesDefeated;
  for (const b of input.bossKinds) if (!s.bossKinds.includes(b)) s.bossKinds.push(b);
  s.longestChain = Math.max(s.longestChain, input.longestChain);
  s.goldbeaks += input.goldbeaks;
  s.goldInStorm += input.goldInStorm ? 1 : 0;
  s.hiddenObjectsFound += input.hiddenObjectsFound;
  s.swarmClears += input.swarmClears;
  if (input.misses === 0 && input.hits > 0) s.cleanRounds++;
  s.bestCombo = Math.max(s.bestCombo, input.bestCombo);
  s.bestPerfectStreak = Math.max(s.bestPerfectStreak, input.bestPerfectStreak);
  s.totalScore += input.score;
  s.playTimeSec += input.durationSec;
  if (!s.mapsPlayed.includes(input.map)) s.mapsPlayed.push(input.map);
  if (!s.modesPlayed.includes(input.mode)) s.modesPlayed.push(input.mode);
  for (const [k, v] of Object.entries(input.targetsHit)) {
    s.targetsHit[k] = (s.targetsHit[k] ?? 0) + v;
  }
  s.envHits += input.envHits;
  s.trickstersHit += input.trickstersHit;

  // Highscore
  const result: RoundResult = {
    mode: input.mode,
    map: input.map,
    score: input.score,
    hits: input.hits,
    misses: input.misses,
    shots: input.shots,
    perfectHits: input.perfectHits,
    bestCombo: input.bestCombo,
    bestHitValue: 0,
    bestHitTarget: null,
    avgReactionMs: 0,
    targetsHit: input.targetsHit,
    eventBonuses: 0,
    rank: rank.id,
    previousBest,
    isRecord: false,
    durationSec: input.durationSec,
    bossesDefeated: input.bossesDefeated,
    longestChain: input.longestChain,
    maxStreakNoMiss: 0,
    maxPerfectStreak: input.bestPerfectStreak,
    swarmClears: input.swarmClears,
    fastestSwarmClearSec: null,
    hiddenObjectsFound: input.hiddenObjectsFound,
    goldInStorm: input.goldInStorm,
    xpGained: 0,
    coinsGained: 0,
    date: input.date,
  };
  const isRecord = submitScore(save, result);

  // Erfolge (nach Statistik-Update)
  const accuracy = input.shots > 0 ? (input.hits + input.envHits) / input.shots : 0;
  const newAch = evaluateNewAchievements(
    {
      stats: s,
      round: {
        rankIndex: rankIndex(rank.id),
        bestCombo: input.bestCombo,
        bestPerfectStreak: input.bestPerfectStreak,
        accuracy,
        misses: input.misses,
      },
      level: save.progress.level,
    },
    save.achievements,
  );
  const now = new Date().toISOString();
  for (const id of newAch) save.achievements[id] = now;

  // Herausforderungen
  ensureDailyChallenges(save.challenges, input.date);
  const metrics: Record<string, number> = {
    maxStreakNoMiss: 0,
    maxPerfectStreak: input.bestPerfectStreak,
    swarmClears: input.swarmClears,
    bossNoMiss: 0,
    hiddenObjectsFound: input.hiddenObjectsFound,
    accuracy,
    longestChain: input.longestChain,
    goldInStorm: input.goldInStorm ? 1 : 0,
    bestCombo: input.bestCombo,
    score: input.score,
    bossesDefeated: input.bossesDefeated,
    perfectHits: input.perfectHits,
    ...(input.extraMetrics ?? {}),
  };
  const completed = updateChallengeProgress(save.challenges, metrics);

  // XP & Münzen
  const xp = Math.round(
    input.score * PROGRESS.xpPerScore +
      input.hits * 0.5 +
      input.bossesDefeated * PROGRESS.xpPerBoss +
      rank.xpBonus +
      completed.length * 30 +
      newAch.length * 25,
  );
  const achCoins = newAch.length * PROGRESS.coinsPerAchievement;
  const chCoins = completed.length * PROGRESS.coinsPerChallenge;
  const coins =
    Math.round(input.score * PROGRESS.coinsPerScore) + rank.coinBonus + achCoins + chCoins;
  save.progress.xp += xp;
  save.progress.level = levelFromXp(save.progress.xp);
  save.progress.coins += coins;
  const newUnlocks = applyLevelUnlocks(save);
  if (save.progress.level > levelBefore) {
    save.progress.badges.push(`level_${save.progress.level}`);
  }

  return {
    xpGained: xp,
    coinsGained: coins,
    rankBonusCoins: rank.coinBonus,
    newAchievements: newAch,
    completedChallenges: completed,
    levelBefore,
    levelAfter: save.progress.level,
    newUnlocks,
    isRecord,
    previousBest,
  };
}
