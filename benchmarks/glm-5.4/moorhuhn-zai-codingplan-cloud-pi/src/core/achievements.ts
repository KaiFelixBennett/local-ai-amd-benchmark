/**
 * Erfolge: Bedingungen werden gegen Spielerstatistiken und (optional) die
 * gerade beendete Runde ausgewertet. Rein deterministisch.
 */
import { ACHIEVEMENTS, type AchievementDef } from './config';
import type { PlayerStats } from './savegame';

export type RoundAchievementFacts = {
  rankIndex: number;
  bestCombo: number;
  bestPerfectStreak: number;
  accuracy: number;
  misses: number;
};

export type AchievementContext = {
  stats: PlayerStats;
  round?: RoundAchievementFacts;
  level: number;
};

export type AchievementProgress = {
  current: number;
  target: number;
  done: boolean;
};

function metricValue(def: AchievementDef, ctx: AchievementContext): number {
  const s = ctx.stats;
  switch (def.metric) {
    case 'totalHits':
      return s.totalHits;
    case 'maxPerfectStreak':
      return Math.max(s.bestPerfectStreak, ctx.round?.bestPerfectStreak ?? 0);
    case 'bestCombo':
      return Math.max(s.bestCombo, ctx.round?.bestCombo ?? 0);
    case 'rankValue':
      return ctx.round?.rankIndex ?? 0;
    case 'bossesDefeated':
      return s.bossesDefeated;
    case 'bossKinds':
      return s.bossKinds.length;
    case 'longestChain':
      return s.longestChain;
    case 'goldbeaks':
      return s.goldbeaks;
    case 'goldInStorm':
      return s.goldInStorm;
    case 'hiddenObjectsFound':
      return s.hiddenObjectsFound;
    case 'swarmClears':
      return s.swarmClears;
    case 'roundsPlayed':
      return s.roundsPlayed;
    case 'mapsPlayed':
      return s.mapsPlayed.length;
    case 'modesPlayed':
      return s.modesPlayed.length;
    case 'accuracy':
      return ctx.round?.accuracy ?? 0;
    case 'cleanRounds':
      return s.cleanRounds;
    case 'bestScore':
      return s.bestScore;
    case 'level':
      return ctx.level;
  }
}

export function achievementProgress(
  def: AchievementDef,
  ctx: AchievementContext,
): AchievementProgress {
  const current = metricValue(def, ctx);
  const target = def.target;
  return { current: Math.min(current, target), target, done: current >= target };
}

/** Gibt alle IDs zurück, deren Bedingung erfüllt ist. */
export function satisfiedAchievements(ctx: AchievementContext): string[] {
  const out: string[] = [];
  for (const def of ACHIEVEMENTS) {
    if (achievementProgress(def, ctx).done) out.push(def.id);
  }
  return out;
}

/** Gibt nur die neu freigeschalteten IDs zurück (noch nicht gespeichert). */
export function evaluateNewAchievements(
  ctx: AchievementContext,
  unlocked: Record<string, string>,
): string[] {
  return satisfiedAchievements(ctx).filter((id) => !(id in unlocked));
}

export function findAchievement(id: string): AchievementDef | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id);
}
