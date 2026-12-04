import type { RoundSummary } from '../types';
import type { LifetimeStats } from './stats';

/**
 * Achievements (einmalig) und Challenges (wiederholbar, Münzen) –
 * reine, testbare Prüflogik gegen Runden- und Lifetime-Kontext.
 */

export interface AchievementCtx {
  round: RoundSummary & {
    flags: Set<string>;
    hiddenFound: Set<string>;
    perfectStreakMax: number;
    hitStreakMax: number;
  };
  lifetime: LifetimeStats;
  allHiddenFoundThisMap: boolean;
}

export interface AchievementDef {
  id: string;
  icon: string;
  test: (ctx: AchievementCtx) => boolean;
}

export function evaluateAchievements(
  defs: readonly AchievementDef[],
  unlocked: readonly string[],
  ctx: AchievementCtx,
): string[] {
  const have = new Set(unlocked);
  const gained: string[] = [];
  for (const def of defs) {
    if (have.has(def.id)) continue;
    try {
      if (def.test(ctx)) gained.push(def.id);
    } catch {
      /* kaputte Definition soll Runde nicht crashen */
    }
  }
  return gained;
}

/** Challenge-Fortschreibung: gibt neuen Fortschritt (>=0) zurück. */
export interface ChallengeDef {
  id: string;
  goal: number;
  coins: number;
  /** Fortschrittsbeitrag einer Runde */
  progress: (round: AchievementCtx['round']) => number;
}

export function progressChallenge(
  def: ChallengeDef,
  prev: { progress: number; done: boolean },
  round: AchievementCtx['round'],
): { progress: number; done: boolean; justCompleted: boolean } {
  if (prev.done) return { ...prev, justCompleted: false };
  const add = Math.max(0, def.progress(round));
  const next = Math.min(def.goal, prev.progress + add);
  const done = next >= def.goal;
  return { progress: next, done, justCompleted: done && !prev.done };
}

export const ACHIEVEMENT_DEFS: AchievementDef[] = [
  { id: 'first_round', icon: '🥾', test: (c) => c.lifetime.rounds >= 1 },
  {
    id: 'sharpshooter',
    icon: '🎯',
    test: (c) => c.round.shots >= 15 && c.round.accuracy >= 0.8,
  },
  { id: 'combo_30', icon: '🔥', test: (c) => c.round.maxCombo >= 30 },
  {
    id: 'perfect_5',
    icon: '💎',
    test: (c) => c.round.perfectStreakMax >= 5,
  },
  {
    id: 'swarm_master',
    icon: '🐦',
    test: (c) => c.round.flags.has('swarmBonus'),
  },
  {
    id: 'no_miss_20',
    icon: '🧵',
    test: (c) => c.round.hitStreakMax >= 20,
  },
  {
    id: 'chain_master',
    icon: '⛓️',
    test: (c) => c.round.longestChain >= 5,
  },
  {
    id: 'gold_storm',
    icon: '⚡',
    test: (c) => c.round.flags.has('goldInStorm'),
  },
  { id: 'boss_hunter', icon: '🛡️', test: (c) => c.round.bossesDefeated >= 1 },
  {
    id: 'boss_flawless',
    icon: '👑',
    test: (c) => c.round.flags.has('bossFlawless'),
  },
  {
    id: 'map_explorer',
    icon: '🗺️',
    test: (c) => c.allHiddenFoundThisMap,
  },
  {
    id: 'rank_ss',
    icon: '🏆',
    test: (c) => c.round.rank === 'SS' || c.round.rank === 'SSS',
  },
  {
    id: 'daily_done',
    icon: '📅',
    test: (c) => c.round.modeId === 'daily',
  },
  {
    id: 'zen_complete',
    icon: '🧘',
    test: (c) => c.round.modeId === 'zen',
  },
  {
    id: 'trickshot',
    icon: '🤹',
    test: (c) => c.round.flags.has('trickshot'),
  },
  {
    id: 'longshot_10',
    icon: '🔭',
    test: (c) => c.lifetime.longshots >= 10,
  },
];

export const CHALLENGE_DEFS: ChallengeDef[] = [
  {
    id: 'hits_100',
    goal: 100,
    coins: 60,
    progress: (r) => r.hits,
  },
  {
    id: 'acc_80',
    goal: 1,
    coins: 80,
    progress: (r) => (r.shots >= 15 && r.accuracy >= 0.8 ? 1 : 0),
  },
  {
    id: 'score_15k',
    goal: 1,
    coins: 100,
    progress: (r) => (r.score >= 15000 ? 1 : 0),
  },
  {
    id: 'perfect_15',
    goal: 15,
    coins: 70,
    progress: (r) => r.perfectHits,
  },
  {
    id: 'swarm_3s',
    goal: 1,
    coins: 60,
    progress: (r) => (r.flags.has('swarmBonus') ? 1 : 0),
  },
  {
    id: 'boss_nofl',
    goal: 1,
    coins: 120,
    progress: (r) => (r.flags.has('bossFlawless') ? 1 : 0),
  },
  {
    id: 'hidden_all',
    goal: 1,
    coins: 90,
    progress: (r) => (r.flags.has('allHiddenFound') ? 1 : 0),
  },
  {
    id: 'chain5',
    goal: 1,
    coins: 80,
    progress: (r) => (r.longestChain >= 5 ? 1 : 0),
  },
  {
    id: 'gold_storm_ch',
    goal: 1,
    coins: 90,
    progress: (r) => (r.flags.has('goldInStorm') ? 1 : 0),
  },
  {
    id: 'no_miss_20_ch',
    goal: 1,
    coins: 100,
    progress: (r) => (r.hitStreakMax >= 20 ? 1 : 0),
  },
];
