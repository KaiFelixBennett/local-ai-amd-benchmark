import type { AchievementContext, ModeId, MapId, RoundSummary } from './types';

export interface AchievementDef {
  id: string;
  nameKey: string;
  descKey: string;
  icon: string;
  badge?: string;
  rewardFeathers: number;
  check: (ctx: AchievementContext) => boolean;
  progress?: (ctx: AchievementContext) => number; // 0..1
}

export interface ChallengeDef {
  id: string;
  nameKey: string;
  descKey: string;
  icon: string;
  target: number;
  rewardFeathers: number;
  rewardXp: number;
  /** Returns either a new absolute best (max mode) or a delta count. */
  metric: 'max' | 'add';
  progress: (round: RoundSummary) => number;
}

export interface BadgeDef {
  id: string;
  nameKey: string;
  descKey: string;
  icon: string;
}

export interface CosmeticDef {
  id: string;
  nameKey: string;
  descKey: string;
  icon: string;
  cost: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_round',
    nameKey: 'ach.first_round.name',
    descKey: 'ach.first_round.desc',
    icon: '🪶',
    badge: 'badge.first_feather',
    rewardFeathers: 50,
    check: (c) => c.stats.rounds >= 1,
    progress: (c) => Math.min(1, c.stats.rounds / 1),
  },
  {
    id: 'score_5k',
    nameKey: 'ach.score_5k.name',
    descKey: 'ach.score_5k.desc',
    icon: '⭐',
    badge: 'badge.sharp_eye',
    rewardFeathers: 80,
    check: (c) => c.stats.bestScore >= 5000,
    progress: (c) => Math.min(1, c.stats.bestScore / 5000),
  },
  {
    id: 'score_15k',
    nameKey: 'ach.score_15k.name',
    descKey: 'ach.score_15k.desc',
    icon: '🌟',
    badge: 'badge.moor_legend',
    rewardFeathers: 150,
    check: (c) => c.stats.bestScore >= 15000,
    progress: (c) => Math.min(1, c.stats.bestScore / 15000),
  },
  {
    id: 'combo_25',
    nameKey: 'ach.combo_25.name',
    descKey: 'ach.combo_25.desc',
    icon: '🔥',
    badge: 'badge.combo_king',
    rewardFeathers: 100,
    check: (c) => c.stats.bestCombo >= 25,
    progress: (c) => Math.min(1, c.stats.bestCombo / 25),
  },
  {
    id: 'perfect_5',
    nameKey: 'ach.perfect_5.name',
    descKey: 'ach.perfect_5.desc',
    icon: '🎯',
    badge: 'badge.perfect_eye',
    rewardFeathers: 100,
    check: (c) => c.stats.bestPerfectStreak >= 5,
    progress: (c) => Math.min(1, c.stats.bestPerfectStreak / 5),
  },
  {
    id: 'accuracy_80',
    nameKey: 'ach.accuracy_80.name',
    descKey: 'ach.accuracy_80.desc',
    icon: '📈',
    badge: 'badge.sniper',
    rewardFeathers: 100,
    check: (c) => c.stats.bestAccuracy >= 0.8 && c.stats.shots >= 15,
    progress: (c) => Math.min(1, c.stats.bestAccuracy / 0.8) * Math.min(1, c.stats.shots / 15),
  },
  {
    id: 'boss_slayer',
    nameKey: 'ach.boss_slayer.name',
    descKey: 'ach.boss_slayer.desc',
    icon: '👑',
    badge: 'badge.boss_slayer',
    rewardFeathers: 150,
    check: (c) => c.stats.bossKills >= 1,
    progress: (c) => Math.min(1, c.stats.bossKills / 1),
  },
  {
    id: 'chain_runner',
    nameKey: 'ach.chain_runner.name',
    descKey: 'ach.chain_runner.desc',
    icon: '🔗',
    badge: 'badge.chain_breaker',
    rewardFeathers: 120,
    check: (c) => c.stats.chainCompletions >= 1,
    progress: (c) => Math.min(1, c.stats.chainCompletions / 1),
  },
  {
    id: 'swarm_clear',
    nameKey: 'ach.swarm_clear.name',
    descKey: 'ach.swarm_clear.desc',
    icon: '🐦',
    badge: 'badge.swarm_whisperer',
    rewardFeathers: 80,
    check: (c) => c.stats.swarmBonuses >= 1,
    progress: (c) => Math.min(1, c.stats.swarmBonuses / 1),
  },
  {
    id: 'gold_in_storm',
    nameKey: 'ach.gold_in_storm.name',
    descKey: 'ach.gold_in_storm.desc',
    icon: '⚡',
    badge: 'badge.storm_gold',
    rewardFeathers: 150,
    check: (c) => c.stats.goldInStorm >= 1,
    progress: (c) => Math.min(1, c.stats.goldInStorm / 1),
  },
  {
    id: 'explorer',
    nameKey: 'ach.explorer.name',
    descKey: 'ach.explorer.desc',
    icon: '🗺️',
    badge: 'badge.explorer',
    rewardFeathers: 120,
    check: (c) => c.stats.mapsPlayed.length >= 3,
    progress: (c) => Math.min(1, c.stats.mapsPlayed.length / 3),
  },
  {
    id: 'daily_devotee',
    nameKey: 'ach.daily_devotee.name',
    descKey: 'ach.daily_devotee.desc',
    icon: '📅',
    rewardFeathers: 80,
    check: (c) => c.stats.dailyRounds >= 1,
    progress: (c) => Math.min(1, c.stats.dailyRounds / 1),
  },
  {
    id: 'all_modes',
    nameKey: 'ach.all_modes.name',
    descKey: 'ach.all_modes.desc',
    icon: '🎮',
    rewardFeathers: 150,
    check: (c) => c.stats.modesPlayed.length >= 6,
    progress: (c) => Math.min(1, c.stats.modesPlayed.length / 6),
  },
];

export const CHALLENGES: ChallengeDef[] = [
  {
    id: 'hits_no_miss_20',
    nameKey: 'challenge.hits_no_miss_20.name',
    descKey: 'challenge.hits_no_miss_20.desc',
    icon: '🧵',
    target: 20,
    rewardFeathers: 150,
    rewardXp: 100,
    metric: 'max',
    progress: (round) => round.hitsWithoutMiss,
  },
  {
    id: 'perfect_streak_5',
    nameKey: 'challenge.perfect_streak_5.name',
    descKey: 'challenge.perfect_streak_5.desc',
    icon: '💎',
    target: 5,
    rewardFeathers: 150,
    rewardXp: 100,
    metric: 'max',
    progress: (round) => round.perfectStreak,
  },
  {
    id: 'swarm_3s',
    nameKey: 'challenge.swarm_3s.name',
    descKey: 'challenge.swarm_3s.desc',
    icon: '🐦',
    target: 1,
    rewardFeathers: 120,
    rewardXp: 80,
    metric: 'add',
    progress: (round) => round.swarmsCleared,
  },
  {
    id: 'boss_no_miss',
    nameKey: 'challenge.boss_no_miss.name',
    descKey: 'challenge.boss_no_miss.desc',
    icon: '👑',
    target: 1,
    rewardFeathers: 180,
    rewardXp: 120,
    metric: 'add',
    progress: (round) => round.bossNoMissKills,
  },
  {
    id: 'hidden_objects',
    nameKey: 'challenge.hidden_objects.name',
    descKey: 'challenge.hidden_objects.desc',
    icon: '🔎',
    target: 2,
    rewardFeathers: 120,
    rewardXp: 80,
    metric: 'max',
    progress: (round) => round.hiddenObjectsFound,
  },
  {
    id: 'accuracy_80',
    nameKey: 'challenge.accuracy_80.name',
    descKey: 'challenge.accuracy_80.desc',
    icon: '🎯',
    target: 1,
    rewardFeathers: 140,
    rewardXp: 100,
    metric: 'add',
    progress: (round) => (round.shots >= 10 && round.accuracy >= 0.8 ? 1 : 0),
  },
  {
    id: 'chain_5_stations',
    nameKey: 'challenge.chain_5_stations.name',
    descKey: 'challenge.chain_5_stations.desc',
    icon: '🔗',
    target: 5,
    rewardFeathers: 200,
    rewardXp: 150,
    metric: 'max',
    progress: (round) => round.maxChainStations,
  },
  {
    id: 'gold_in_storm',
    nameKey: 'challenge.gold_in_storm.name',
    descKey: 'challenge.gold_in_storm.desc',
    icon: '⚡',
    target: 1,
    rewardFeathers: 200,
    rewardXp: 150,
    metric: 'add',
    progress: (round) => (round.goldInStorm ? 1 : 0),
  },
];

export const BADGES: BadgeDef[] = [
  {
    id: 'badge.first_feather',
    nameKey: 'badge.first_feather.name',
    descKey: 'badge.first_feather.desc',
    icon: '🪶',
  },
  {
    id: 'badge.sharp_eye',
    nameKey: 'badge.sharp_eye.name',
    descKey: 'badge.sharp_eye.desc',
    icon: '⭐',
  },
  {
    id: 'badge.moor_legend',
    nameKey: 'badge.moor_legend.name',
    descKey: 'badge.moor_legend.desc',
    icon: '🌟',
  },
  {
    id: 'badge.combo_king',
    nameKey: 'badge.combo_king.name',
    descKey: 'badge.combo_king.desc',
    icon: '🔥',
  },
  {
    id: 'badge.perfect_eye',
    nameKey: 'badge.perfect_eye.name',
    descKey: 'badge.perfect_eye.desc',
    icon: '🎯',
  },
  { id: 'badge.sniper', nameKey: 'badge.sniper.name', descKey: 'badge.sniper.desc', icon: '📈' },
  {
    id: 'badge.boss_slayer',
    nameKey: 'badge.boss_slayer.name',
    descKey: 'badge.boss_slayer.desc',
    icon: '👑',
  },
  {
    id: 'badge.chain_breaker',
    nameKey: 'badge.chain_breaker.name',
    descKey: 'badge.chain_breaker.desc',
    icon: '🔗',
  },
  {
    id: 'badge.swarm_whisperer',
    nameKey: 'badge.swarm_whisperer.name',
    descKey: 'badge.swarm_whisperer.desc',
    icon: '🐦',
  },
  {
    id: 'badge.storm_gold',
    nameKey: 'badge.storm_gold.name',
    descKey: 'badge.storm_gold.desc',
    icon: '⚡',
  },
  {
    id: 'badge.explorer',
    nameKey: 'badge.explorer.name',
    descKey: 'badge.explorer.desc',
    icon: '🗺️',
  },
];

export const CROSSHAIRS: CosmeticDef[] = [
  {
    id: 'classic',
    nameKey: 'cosmetic.crosshair.classic.name',
    descKey: 'cosmetic.crosshair.classic.desc',
    icon: '✥',
    cost: 0,
  },
  {
    id: 'dot',
    nameKey: 'cosmetic.crosshair.dot.name',
    descKey: 'cosmetic.crosshair.dot.desc',
    icon: '•',
    cost: 200,
  },
  {
    id: 'ring',
    nameKey: 'cosmetic.crosshair.ring.name',
    descKey: 'cosmetic.crosshair.ring.desc',
    icon: '◎',
    cost: 250,
  },
  {
    id: 'bloom',
    nameKey: 'cosmetic.crosshair.bloom.name',
    descKey: 'cosmetic.crosshair.bloom.desc',
    icon: '❋',
    cost: 350,
  },
  {
    id: 'chevron',
    nameKey: 'cosmetic.crosshair.chevron.name',
    descKey: 'cosmetic.crosshair.chevron.desc',
    icon: '∧',
    cost: 450,
  },
];

export const HUD_THEMES: CosmeticDef[] = [
  {
    id: 'moor',
    nameKey: 'cosmetic.hud.moor.name',
    descKey: 'cosmetic.hud.moor.desc',
    icon: '🪵',
    cost: 0,
  },
  {
    id: 'lighthouse',
    nameKey: 'cosmetic.hud.lighthouse.name',
    descKey: 'cosmetic.hud.lighthouse.desc',
    icon: '🗼',
    cost: 400,
  },
  {
    id: 'moon',
    nameKey: 'cosmetic.hud.moon.name',
    descKey: 'cosmetic.hud.moon.desc',
    icon: '🌙',
    cost: 700,
  },
  {
    id: 'frost',
    nameKey: 'cosmetic.hud.frost.name',
    descKey: 'cosmetic.hud.frost.desc',
    icon: '❄️',
    cost: 500,
  },
];

export const WEAPON_SKINS: CosmeticDef[] = [
  {
    id: 'oak',
    nameKey: 'cosmetic.weapon.oak.name',
    descKey: 'cosmetic.weapon.oak.desc',
    icon: '🪵',
    cost: 0,
  },
  {
    id: 'brass',
    nameKey: 'cosmetic.weapon.brass.name',
    descKey: 'cosmetic.weapon.brass.desc',
    icon: '🔔',
    cost: 250,
  },
  {
    id: 'moonlight',
    nameKey: 'cosmetic.weapon.moonlight.name',
    descKey: 'cosmetic.weapon.moonlight.desc',
    icon: '🌙',
    cost: 450,
  },
  {
    id: 'storm',
    nameKey: 'cosmetic.weapon.storm.name',
    descKey: 'cosmetic.weapon.storm.desc',
    icon: '⛈️',
    cost: 600,
  },
  {
    id: 'frost',
    nameKey: 'cosmetic.weapon.frost.name',
    descKey: 'cosmetic.weapon.frost.desc',
    icon: '❄️',
    cost: 500,
  },
];

export interface UnlockDef {
  id: string;
  kind: 'map' | 'mode';
  nameKey: string;
  descKey: string;
  level: number;
  cost: number;
  icon: string;
}

export const EXTRA_UNLOCKS: UnlockDef[] = [
  {
    id: 'daemmerwald',
    kind: 'map',
    nameKey: 'map.daemmerwald.name',
    descKey: 'map.daemmerwald.desc',
    level: 3,
    cost: 900,
    icon: '🌲',
  },
  {
    id: 'featherstorm',
    kind: 'mode',
    nameKey: 'mode.featherstorm.name',
    descKey: 'mode.featherstorm.desc',
    level: 2,
    cost: 600,
    icon: '🌪️',
  },
];

export function getAchievement(id: string): AchievementDef | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id);
}

export function getChallenge(id: string): ChallengeDef | undefined {
  return CHALLENGES.find((c) => c.id === id);
}

export function getBadge(id: string): BadgeDef | undefined {
  return BADGES.find((b) => b.id === id);
}

export function getCosmeticDef(id: string): CosmeticDef | undefined {
  return [...CROSSHAIRS, ...HUD_THEMES, ...WEAPON_SKINS].find((c) => c.id === id);
}

export function isMapUnlockable(mapId: MapId): boolean {
  return EXTRA_UNLOCKS.some((u) => u.kind === 'map' && u.id === mapId);
}

export function isModeUnlockable(modeId: ModeId): boolean {
  return EXTRA_UNLOCKS.some((u) => u.kind === 'mode' && u.id === modeId);
}
