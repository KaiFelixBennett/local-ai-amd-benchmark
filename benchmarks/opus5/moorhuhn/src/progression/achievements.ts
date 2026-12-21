/**
 * Achievements (permanent) with declarative conditions evaluated against the
 * round summary, lifetime stats and profile. Badges are rewarded by some of them.
 */
import type { RoundFlags, RoundSummary } from '../game/systems/summary';
import type { Profile, Stats } from '../save/schema';
import { levelFromXp } from './levels';

export type RoundMetric =
  | 'score'
  | 'bestCombo'
  | 'bestStreak'
  | 'bestPerfectStreak'
  | 'accuracy'
  | 'perfects'
  | 'maxChainStations'
  | 'hits';

export type LifetimeStat =
  'roundsPlayed' | 'totalScore' | 'hits' | 'perfects' | 'envHits' | 'goldHits' | 'pranks';

export type AchievementCondition =
  | { kind: 'round'; metric: RoundMetric; gte: number; minShots?: number }
  | { kind: 'flag'; flag: keyof RoundFlags }
  | { kind: 'stat'; stat: LifetimeStat; gte: number }
  | { kind: 'level'; gte: number }
  | { kind: 'rank'; rank: 'S' | 'SS' | 'SSS' }
  | { kind: 'bosses'; distinct: number }
  | { kind: 'secrets'; gte: number }
  | { kind: 'species'; distinct: number }
  | { kind: 'hiddenAllMaps' }
  | { kind: 'chain'; id: string };

export interface AchievementDef {
  id: string;
  condition: AchievementCondition;
  /** Hidden until unlocked. */
  secret: boolean;
  badge?: string;
  quills: number;
}

const a = (
  id: string,
  condition: AchievementCondition,
  quills = 20,
  secret = false,
  badge?: string,
): AchievementDef => ({
  id,
  condition,
  quills,
  secret,
  badge,
});

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  a('firstHunt', { kind: 'stat', stat: 'roundsPlayed', gte: 1 }, 10),
  a('sharpEye', { kind: 'round', metric: 'bestStreak', gte: 20 }, 30, false, 'eagleEye'),
  a('perfectFive', { kind: 'round', metric: 'bestPerfectStreak', gte: 5 }, 30),
  a('comboKing', { kind: 'round', metric: 'bestCombo', gte: 40 }, 40, false, 'comboCrown'),
  a('accuracy80', { kind: 'round', metric: 'accuracy', gte: 0.8, minShots: 30 }, 40),
  a('score10k', { kind: 'round', metric: 'score', gte: 10000 }, 30),
  a('score25k', { kind: 'round', metric: 'score', gte: 25000 }, 60, false, 'goldFeather'),
  a('swarmSweeper', { kind: 'flag', flag: 'swarmCleared' }, 30),
  a('bossNoMiss', { kind: 'flag', flag: 'bossNoMiss' }, 60, false, 'ironNerves'),
  a('stormGold', { kind: 'flag', flag: 'goldInStorm' }, 50),
  a('pranked', { kind: 'flag', flag: 'tricksterHit' }, 10, true),
  a('flawless', { kind: 'flag', flag: 'flawless' }, 80, false, 'flawlessWing'),
  a('trickster', { kind: 'flag', flag: 'trickshot' }, 25),
  a('chainFive', { kind: 'round', metric: 'maxChainStations', gte: 5 }, 40, false, 'chainLink'),
  a('bellRinger', { kind: 'chain', id: 'bellChain' }, 30),
  a('cartChaos', { kind: 'chain', id: 'cartChain' }, 40, true),
  a('stormSignal', { kind: 'chain', id: 'stormChain' }, 40, true),
  a('eclipse', { kind: 'flag', flag: 'eclipseBoss' }, 100, true, 'moonMask'),
  a('bottleCollector', { kind: 'hiddenAllMaps' }, 80, true, 'bottleCap'),
  a('bottleMap', { kind: 'flag', flag: 'allHiddenFound' }, 40),
  a('bossHunter', { kind: 'bosses', distinct: 3 }, 100, false, 'bossTrophy'),
  a('naturalist', { kind: 'species', distinct: 13 }, 60, false, 'fieldGuide'),
  a('rankS', { kind: 'rank', rank: 'S' }, 30),
  a('rankSSS', { kind: 'rank', rank: 'SSS' }, 120, false, 'tripleS'),
  a('level5', { kind: 'level', gte: 5 }, 20),
  a('level15', { kind: 'level', gte: 15 }, 60),
  a('veteran', { kind: 'stat', stat: 'roundsPlayed', gte: 25 }, 50),
  a('thousandHits', { kind: 'stat', stat: 'hits', gte: 1000 }, 60),
  a('environmentalist', { kind: 'stat', stat: 'envHits', gte: 150 }, 40),
  a('goldDigger', { kind: 'stat', stat: 'goldHits', gte: 25 }, 50),
  a('lastShell', { kind: 'flag', flag: 'lastShellBalloon' }, 20, true),
  a('secretKeeper', { kind: 'secrets', gte: 3 }, 60, true),
];

export interface AchievementContext {
  summary: RoundSummary | null;
  stats: Stats;
  profile: Profile;
}

const RANK_ORDER = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];

export function isConditionMet(cond: AchievementCondition, ctx: AchievementContext): boolean {
  const s = ctx.summary;
  switch (cond.kind) {
    case 'round': {
      if (!s) return false;
      if (cond.minShots !== undefined && s.shots < cond.minShots) return false;
      return s[cond.metric] >= cond.gte;
    }
    case 'flag':
      return !!s && s.flags[cond.flag];
    case 'stat':
      return ctx.stats[cond.stat] >= cond.gte;
    case 'level':
      return levelFromXp(ctx.profile.xp).level >= cond.gte;
    case 'rank':
      return !!s && RANK_ORDER.indexOf(s.rank) >= RANK_ORDER.indexOf(cond.rank);
    case 'bosses':
      return Object.values(ctx.stats.bossesDefeated).filter((n) => (n ?? 0) > 0).length >= cond.distinct;
    case 'secrets':
      return ctx.profile.secrets.length >= cond.gte;
    case 'species':
      return Object.keys(ctx.stats.targetsByType).filter((k) => k !== 'bonusballon').length >= cond.distinct;
    case 'hiddenAllMaps':
      return Object.values(ctx.profile.hiddenFound).every((list) => list.length >= 3);
    case 'chain':
      return (ctx.stats.chainsCompleted[cond.id] ?? 0) > 0;
  }
}

/** Returns achievements that are newly met (not yet in profile.achievements). */
export function evaluateAchievements(ctx: AchievementContext): AchievementDef[] {
  return ACHIEVEMENTS.filter(
    (def) => ctx.profile.achievements[def.id] === undefined && isConditionMet(def.condition, ctx),
  );
}
