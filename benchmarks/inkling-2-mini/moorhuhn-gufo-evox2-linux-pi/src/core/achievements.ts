/**
 * Achievement + challenge progress tracking — pure logic.
 */
import { ACHIEVEMENTS, CHALLENGES, type AchievementDef, type ChallengeDef } from './config';
import type { RunStats } from './types';
import type { MapId, ModeId } from './types';

export interface AchvContext {
  bestScore: number;
  totalKills: number;
  totalPerfectHits: number;
  bestPerfectStreak: number;
  bestCombo: number;
  chainsFired: number;
  collectiblesFound: number;
  bossesKilled: number;
  goldStormHits: number;
  perfectRuns: number;
  noMissRuns: number;
  accuracy: number; // 0..100
  eventBonuses: number;
  multikills: number;
  warmsCompleted: number;
  level: number;
  dailyPlayed: number;
}

export const ACHIEVEMENTS_BY_ID = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));

export function achievementProgress(def: AchievementDef, ctx: AchvContext): number {
  switch (def.metric) {
    case 'score': return ctx.bestScore;
    case 'kills': return ctx.totalKills;
    case 'perfectHits': return ctx.totalPerfectHits;
    case 'prevStreak': return ctx.bestPerfectStreak;
    case 'combo': return ctx.bestCombo;
    case 'chains': return ctx.chainsFired;
    case 'collectibles': return ctx.collectiblesFound;
    case 'bosses': return ctx.bossesKilled;
    case 'goldStorm': return ctx.goldStormHits;
    case 'perfectRun': return ctx.perfectRuns;
    case 'noMissRun': return ctx.noMissRuns;
    case 'accuracy': return ctx.accuracy;
    case 'eventBonuses': return ctx.eventBonuses;
    case 'multikill': return ctx.multikills;
    case 'warms': return ctx.warmsCompleted;
    case 'level': return ctx.level;
    case 'daily': return ctx.dailyPlayed;
    default: return 0;
  }
}

export function isAchievementDone(def: AchievementDef, ctx: AchvContext): boolean {
  return achievementProgress(def, ctx) >= def.target;
}

/** A live challenge tracker for the running round. */
export class ChallengeTracker {
  readonly def: ChallengeDef;
  progress = 0;
  done = false;
  /** best recorded value (the challenge resets on new best? no — it holds the best so far this run) */
  best = 0;

  constructor(def: ChallengeDef) {
    this.def = def;
  }

  update(event: ChallengeEvent): void {
    switch (this.def.metric) {
      case 'streak':
        if (event.type === 'hit') this.progress = event.streak;
        if (event.type === 'miss') this.progress = 0;
        break;
      case 'perfectStreak':
        if (event.type === 'perfect') this.progress = event.streak;
        else if (event.type === 'hit') this.progress = 0;
        else if (event.type === 'miss') this.progress = 0;
        break;
      case 'swarm':
        if (event.type === 'swarmCompleted') this.progress = Math.max(this.progress, 1);
        break;
      case 'bossNoMiss':
        if (event.type === 'bossKilled' && !event.bossHadMiss) this.progress = 1;
        break;
      case 'collectibles':
        if (event.type === 'collect') this.progress = event.total;
        break;
      case 'accuracy':
        if (event.type === 'endRun') this.progress = event.accuracy;
        break;
      case 'chainStations':
        if (event.type === 'chainStation') this.progress = event.total;
        break;
      case 'stormGold':
        if (event.type === 'stormGoldHit') this.progress = 1;
        break;
    }
    this.best = Math.max(this.best, this.progress);
    if (this.progress >= this.def.target) this.done = true;
  }
}

export type ChallengeEvent =
  | { type: 'hit'; streak: number }
  | { type: 'perfect'; streak: number }
  | { type: 'miss'; streak: number }
  | { type: 'swarmCompleted' }
  | { type: 'bossKilled'; bossHadMiss: boolean }
  | { type: 'collect'; total: number }
  | { type: 'endRun'; accuracy: number }
  | { type: 'chainStation'; total: number }
  | { type: 'stormGoldHit' };

export { CHALLENGES, ACHIEVEMENTS };

export const CHALLENGES_BY_ID = Object.fromEntries(CHALLENGES.map((c) => [c.id, c]));

export function mergeAchievementProgress(
  current: number,
  ctx: AchvContext,
  def: AchievementDef,
): number {
  return Math.max(current, achievementProgress(def, ctx));
}

export function collectKey(mode: ModeId, map: MapId): string {
  return `${mode}:${map}`;
}

export function localAccuracy(stats: RunStats): number {
  if (stats.shots === 0) return 0;
  return Math.round((stats.hits / stats.shots) * 100);
}
