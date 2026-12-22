import type { LifetimeStats, PlayerProfile, RoundSummary } from '../core/types';
import { MAP_CONFIGS, type MapId } from './maps';

export type AchievementCategory = 'challenge' | 'achievement';

export interface AchievementContext {
  round?: RoundSummary;
  lifetime: LifetimeStats;
  profile?: Pick<PlayerProfile, 'discoveredObjects' | 'stats'>;
  level?: number;
}

export interface AchievementDef {
  id: string;
  category: AchievementCategory;
  icon: string;
  nameKey: string;
  descKey: string;
  goal: number;
  rewardFeathers: number;
  progress: (ctx: AchievementContext) => number;
}

export interface AchievementEvaluation {
  newlyUnlocked: string[];
  progress: Record<string, number>;
  completed: string[];
}

function roundOr<T>(ctx: AchievementContext, fallback: T, getter: (round: RoundSummary) => T): T {
  return ctx.round ? getter(ctx.round) : fallback;
}

function discoveredAllOnAnyMap(ctx: AchievementContext): number {
  if (!ctx.profile) return 0;
  for (const map of Object.values(MAP_CONFIGS)) {
    const hiddenIds = map.objects.filter((object) => object.hidden).map((object) => object.id);
    if (hiddenIds.length === 0) continue;
    const found = ctx.profile.discoveredObjects[map.id as MapId] ?? [];
    if (hiddenIds.every((id) => found.includes(id))) return 1;
  }
  return 0;
}

function discoveredTotal(ctx: AchievementContext): number {
  if (!ctx.profile) return 0;
  return Object.values(ctx.profile.discoveredObjects).reduce((sum, ids) => sum + (ids?.length ?? 0), 0);
}

function hiddenTotal(): number {
  return Object.values(MAP_CONFIGS).reduce(
    (sum, map) => sum + map.objects.filter((object) => object.hidden).length,
    0,
  );
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  {
    id: 'flawless20',
    category: 'challenge',
    icon: '✦',
    nameKey: 'ach.flawless20',
    descKey: 'ach.flawless20.desc',
    goal: 20,
    rewardFeathers: 80,
    progress: (ctx) => roundOr(ctx, 0, (r) => Math.min(r.flags.longestFlawless, 20)),
  },
  {
    id: 'perfect5',
    category: 'challenge',
    icon: '◎',
    nameKey: 'ach.perfect5',
    descKey: 'ach.perfect5.desc',
    goal: 5,
    rewardFeathers: 80,
    progress: (ctx) => roundOr(ctx, 0, (r) => Math.min(r.flags.bestPerfectStreak, 5)),
  },
  {
    id: 'swarm3',
    category: 'challenge',
    icon: '➤',
    nameKey: 'ach.swarm3',
    descKey: 'ach.swarm3.desc',
    goal: 1,
    rewardFeathers: 90,
    progress: (ctx) => roundOr(ctx, 0, (r) => Math.min(r.flags.quickSwarms, 1)),
  },
  {
    id: 'bossFlawless',
    category: 'challenge',
    icon: '♜',
    nameKey: 'ach.bossFlawless',
    descKey: 'ach.bossFlawless.desc',
    goal: 1,
    rewardFeathers: 120,
    progress: (ctx) => roundOr(ctx, 0, (r) => Math.min(r.flags.bossFlawlessDefeats, 1)),
  },
  {
    id: 'allHidden',
    category: 'challenge',
    icon: '⌕',
    nameKey: 'ach.allHidden',
    descKey: 'ach.allHidden.desc',
    goal: 1,
    rewardFeathers: 130,
    progress: (ctx) => discoveredAllOnAnyMap(ctx),
  },
  {
    id: 'accuracy80',
    category: 'challenge',
    icon: '◈',
    nameKey: 'ach.accuracy80',
    descKey: 'ach.accuracy80.desc',
    goal: 1,
    rewardFeathers: 80,
    progress: (ctx) =>
      roundOr(ctx, 0, (r) => (r.shots >= 20 && r.accuracy >= 0.8 && r.hits > 0 ? 1 : 0)),
  },
  {
    id: 'chain5',
    category: 'challenge',
    icon: '⛓',
    nameKey: 'ach.chain5',
    descKey: 'ach.chain5.desc',
    goal: 5,
    rewardFeathers: 120,
    progress: (ctx) => Math.max(ctx.lifetime.bestChain, roundOr(ctx, 0, (r) => r.flags.chainBest)),
  },
  {
    id: 'goldStorm',
    category: 'challenge',
    icon: '⚡',
    nameKey: 'ach.goldStorm',
    descKey: 'ach.goldStorm.desc',
    goal: 1,
    rewardFeathers: 90,
    progress: (ctx) =>
      ctx.lifetime.goldDuringStorm + (ctx.round?.flags.goldDuringStorm ? 1 : 0) > 0 ? 1 : 0,
  },
  {
    id: 'firstHunt',
    category: 'achievement',
    icon: '★',
    nameKey: 'ach.firstHunt',
    descKey: 'ach.firstHunt.desc',
    goal: 1,
    rewardFeathers: 30,
    progress: (ctx) => Math.min(ctx.lifetime.roundsPlayed, 1),
  },
  {
    id: 'level5',
    category: 'achievement',
    icon: '⇧',
    nameKey: 'ach.level5',
    descKey: 'ach.level5.desc',
    goal: 5,
    rewardFeathers: 70,
    progress: (ctx) => Math.min(ctx.level ?? 1, 5),
  },
  {
    id: 'allMaps',
    category: 'achievement',
    icon: '🗺',
    nameKey: 'ach.allMaps',
    descKey: 'ach.allMaps.desc',
    goal: 3,
    rewardFeathers: 80,
    progress: (ctx) => Object.keys(ctx.lifetime.roundsByMap).length,
  },
  {
    id: 'perfect50',
    category: 'achievement',
    icon: '✹',
    nameKey: 'ach.perfect50',
    descKey: 'ach.perfect50.desc',
    goal: 50,
    rewardFeathers: 70,
    progress: (ctx) => Math.min(ctx.lifetime.totalPerfectHits, 50),
  },
  {
    id: 'combo30',
    category: 'achievement',
    icon: '×',
    nameKey: 'ach.combo30',
    descKey: 'ach.combo30.desc',
    goal: 30,
    rewardFeathers: 90,
    progress: (ctx) => Math.min(ctx.lifetime.bestCombo, 30),
  },
  {
    id: 'bossSlayer',
    category: 'achievement',
    icon: '♛',
    nameKey: 'ach.bossSlayer',
    descKey: 'ach.bossSlayer.desc',
    goal: 3,
    rewardFeathers: 100,
    progress: (ctx) => Math.min(ctx.lifetime.bossesDefeated, 3),
  },
  {
    id: 'swarmHunter',
    category: 'achievement',
    icon: '✦',
    nameKey: 'ach.swarmHunter',
    descKey: 'ach.swarmHunter.desc',
    goal: 10,
    rewardFeathers: 80,
    progress: (ctx) => Math.min(ctx.lifetime.swarmsCleared, 10),
  },
  {
    id: 'dailyPlayer',
    category: 'achievement',
    icon: '◈',
    nameKey: 'ach.dailyPlayer',
    descKey: 'ach.dailyPlayer.desc',
    goal: 1,
    rewardFeathers: 50,
    progress: (ctx) => Math.min(ctx.lifetime.dailyRounds + roundOr(ctx, 0, (r) => (r.modeId === 'daily' ? 1 : 0)), 1),
  },
  {
    id: 'score100k',
    category: 'achievement',
    icon: '◉',
    nameKey: 'ach.score100k',
    descKey: 'ach.score100k.desc',
    goal: 100000,
    rewardFeathers: 120,
    progress: (ctx) => Math.min(ctx.lifetime.totalScore, 100000),
  },
  {
    id: 'environmentAll',
    category: 'achievement',
    icon: '✿',
    nameKey: 'ach.environmentAll',
    descKey: 'ach.environmentAll.desc',
    goal: 5,
    rewardFeathers: 80,
    progress: (ctx) =>
      Math.min(ctx.lifetime.chainsTriggered + roundOr(ctx, 0, (r) => r.flags.chainsTriggered), 5),
  },
  {
    id: 'tutorialDone',
    category: 'achievement',
    icon: '✎',
    nameKey: 'ach.tutorialDone',
    descKey: 'ach.tutorialDone.desc',
    goal: 1,
    rewardFeathers: 40,
    progress: (ctx) => roundOr(ctx, 0, (r) => (r.flags.tutorialCompleted ? 1 : 0)),
  },
  {
    id: 'hiddenCollector',
    category: 'achievement',
    icon: '⌕',
    nameKey: 'ach.hiddenCollector',
    descKey: 'ach.hiddenCollector.desc',
    goal: hiddenTotal(),
    rewardFeathers: 130,
    progress: (ctx) => Math.min(discoveredTotal(ctx), hiddenTotal()),
  },
];

export const ACHIEVEMENTS_BY_ID: Record<string, AchievementDef> = Object.fromEntries(
  ACHIEVEMENTS.map((achievement) => [achievement.id, achievement]),
);

export function evaluateAchievements(
  unlocked: readonly string[],
  ctx: AchievementContext,
): AchievementEvaluation {
  const unlockedSet = new Set(unlocked);
  const progress: Record<string, number> = {};
  const newlyUnlocked: string[] = [];
  for (const achievement of ACHIEVEMENTS) {
    const value = Math.max(0, Math.min(achievement.goal, achievement.progress(ctx)));
    progress[achievement.id] = value;
    if (value >= achievement.goal && !unlockedSet.has(achievement.id)) {
      newlyUnlocked.push(achievement.id);
    }
  }
  const completed = ACHIEVEMENTS.filter(
    (achievement) => unlockedSet.has(achievement.id) || newlyUnlocked.includes(achievement.id),
  ).map((achievement) => achievement.id);
  return { newlyUnlocked, progress, completed };
}

export function categoriesOfAchievements(): {
  challenges: readonly AchievementDef[];
  achievements: readonly AchievementDef[];
} {
  return {
    challenges: ACHIEVEMENTS.filter((achievement) => achievement.category === 'challenge'),
    achievements: ACHIEVEMENTS.filter((achievement) => achievement.category === 'achievement'),
  };
}
