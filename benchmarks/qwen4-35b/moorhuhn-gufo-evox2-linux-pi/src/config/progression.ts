/** Player progression: XP/levels, achievements, cosmetics. Pure & testable. */
import type { GlobalStats, RoundStats, SaveData } from '../core/types';

export interface LevelInfo {
  level: number;
  xpIntoLevel: number;
  xpForNext: number;
  progress: number; // 0..1
}

/** XP required to advance FROM `level` to level+1. */
export function xpForLevel(level: number): number {
  return Math.round(300 * Math.pow(level, 1.35));
}

export function levelFromXp(xp: number): LevelInfo {
  let level = 1;
  let remaining = Math.max(0, xp);
  while (remaining >= xpForLevel(level) && level < 99) {
    remaining -= xpForLevel(level);
    level++;
  }
  const need = xpForLevel(level);
  return {
    level,
    xpIntoLevel: remaining,
    xpForNext: need,
    progress: Math.min(1, remaining / need),
  };
}

/** Unlocks granted when reaching `level`. */
export function unlocksAtLevel(level: number): string[] {
  const result: string[] = [];
  if (level >= 2) result.push('mode:blitz');
  if (level >= 3) result.push('map:cliffs');
  if (level >= 5) result.push('mode:precision');
  if (level >= 7) result.push('map:moon');
  if (level >= 9) result.push('mode:endless');
  if (level >= 4) result.push('crosshair:cross');
  if (level >= 6) result.push('crosshair:ring');
  if (level >= 8) result.push('hud:ember');
  if (level >= 10) result.push('skin:midnight');
  if (level >= 12) result.push('crosshair:feather');
  return result;
}

export interface AchievementContext {
  /** final stats of the just finished round (zeros while a round runs) */
  round: RoundStats | null;
  stats: GlobalStats;
  save: SaveData;
  /** live progress of the current round, e.g. current no-miss streak */
  live?: {
    noMissStreak: number;
    perfectStreak: number;
    chainStations: number;
    bossesDefeated: number;
    swarmFastKills: number;
    accuracy: number;
    hits: number;
  };
}

export interface AchievementDef {
  id: string;
  nameKey: string;
  descKey: string;
  icon: string;
  featherReward: number;
  /** progress target for the progress bar (1 = boolean) */
  target: number;
  /** evaluate against a finished round */
  checkRound?: (r: RoundStats) => number;
  /** evaluate against live round state */
  checkLive?: (ctx: AchievementContext) => number;
  /** evaluate against persisted global stats */
  checkStats?: (s: GlobalStats, save: SaveData) => number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'firstHunt',
    nameKey: 'ach.firstHunt.name',
    descKey: 'ach.firstHunt.desc',
    icon: '🪶',
    featherReward: 10,
    target: 1,
    checkStats: (s) => Math.min(1, s.roundsPlayed),
  },
  {
    id: 'tenRounds',
    nameKey: 'ach.tenRounds.name',
    descKey: 'ach.tenRounds.desc',
    icon: '🔟',
    featherReward: 25,
    target: 10,
    checkStats: (s) => Math.min(10, s.roundsPlayed),
  },
  {
    id: 'score10k',
    nameKey: 'ach.score10k.name',
    descKey: 'ach.score10k.desc',
    icon: '💰',
    featherReward: 40,
    target: 1,
    checkStats: (s) => (s.bestScore >= 10_000 ? 1 : 0),
  },
  {
    id: 'noMiss20',
    nameKey: 'ach.noMiss20.name',
    descKey: 'ach.noMiss20.desc',
    icon: '🎯',
    featherReward: 60,
    target: 20,
    checkRound: (r) => Math.min(20, r.bestNoMissStreak),
    checkLive: (ctx) => (ctx.live ? Math.min(20, ctx.live.noMissStreak) : 0),
  },
  {
    id: 'perfect5',
    nameKey: 'ach.perfect5.name',
    descKey: 'ach.perfect5.desc',
    icon: '✨',
    featherReward: 50,
    target: 5,
    checkRound: (r) => Math.min(5, r.bestPerfectStreak),
    checkLive: (ctx) => (ctx.live ? Math.min(5, ctx.live.perfectStreak) : 0),
  },
  {
    id: 'swarm3s',
    nameKey: 'ach.swarm3s.name',
    descKey: 'ach.swarm3s.desc',
    icon: '🐦',
    featherReward: 50,
    target: 1,
    checkRound: (r) => Math.min(1, r.swarmFastKills),
  },
  {
    id: 'bossSlayer',
    nameKey: 'ach.bossSlayer.name',
    descKey: 'ach.bossSlayer.desc',
    icon: '👑',
    featherReward: 60,
    target: 1,
    checkStats: (s) => Math.min(1, s.bossesDefeated),
  },
  {
    id: 'bossClean',
    nameKey: 'ach.bossClean.name',
    descKey: 'ach.bossClean.desc',
    icon: '🛡️',
    featherReward: 80,
    target: 1,
    checkRound: (r) => Math.min(1, r.bossesNoMiss),
  },
  {
    id: 'chain5',
    nameKey: 'ach.chain5.name',
    descKey: 'ach.chain5.desc',
    icon: '⛓️',
    featherReward: 60,
    target: 5,
    checkRound: (r) => Math.min(5, r.bestChainStations),
  },
  {
    id: 'goldStorm',
    nameKey: 'ach.goldStorm.name',
    descKey: 'ach.goldStorm.desc',
    icon: '⚡',
    featherReward: 70,
    target: 1,
    checkRound: (r) => Math.min(1, r.goldDuringStorm),
  },
  {
    id: 'accuracy80',
    nameKey: 'ach.accuracy80.name',
    descKey: 'ach.accuracy80.desc',
    icon: '🏹',
    featherReward: 50,
    target: 1,
    checkRound: (r) =>
      r.shotsFired >= 15 && r.shotsHit / Math.max(1, r.shotsFired) >= 0.8 ? 1 : 0,
  },
  {
    id: 'secretsSwept',
    nameKey: 'ach.secrets.name',
    descKey: 'ach.secrets.desc',
    icon: '🗝️',
    featherReward: 60,
    target: 3,
    checkStats: (s) => Math.min(3, s.secretsFound.length),
  },
  {
    id: 'level10',
    nameKey: 'ach.level10.name',
    descKey: 'ach.level10.desc',
    icon: '🌟',
    featherReward: 80,
    target: 10,
    checkStats: (_s, save) => Math.min(10, levelFromXp(save.profile.xp).level),
  },
  {
    id: 'dailyDone',
    nameKey: 'ach.dailyDone.name',
    descKey: 'ach.dailyDone.desc',
    icon: '📅',
    featherReward: 30,
    target: 1,
    checkStats: (_s, save) => Math.min(1, Object.keys(save.dailyBests).length),
  },
  {
    id: 'deceiverBaited',
    nameKey: 'ach.deceiver.name',
    descKey: 'ach.deceiver.desc',
    icon: '🎩',
    featherReward: 20,
    target: 3,
    checkStats: (s) => Math.min(3, s.decoysHit),
  },
  {
    id: 'zenCalm',
    nameKey: 'ach.zen.name',
    descKey: 'ach.zen.desc',
    icon: '🍃',
    featherReward: 30,
    target: 1,
    checkRound: (r) => (r.mode === 'zen' && r.durationMs >= 170_000 ? 1 : 0),
  },
  {
    id: 'feather500',
    nameKey: 'ach.feathers500.name',
    descKey: 'ach.feathers500.desc',
    icon: '🪙',
    featherReward: 0,
    target: 500,
    checkStats: (s) => Math.min(500, s.totalFeathers),
  },
];

export function evaluateAchievements(def: AchievementDef, ctx: AchievementContext): number {
  let value = 0;
  if (def.checkRound && ctx.round) value = Math.max(value, def.checkRound(ctx.round));
  if (def.checkLive && ctx.live) value = Math.max(value, def.checkLive(ctx));
  if (def.checkStats) value = Math.max(value, def.checkStats(ctx.stats, ctx.save));
  return Math.min(value, def.target);
}

/** Cosmetic definitions. Prices are in feathers (in-game currency only). */
export interface CosmeticDef {
  id: string;
  kind: 'crosshair' | 'hud' | 'skin';
  nameKey: string;
  price: number; // feathers, 0 = default/unlocked
  unlockLevel?: number;
  preview?: string;
}

export const CROSSHAIRS: CosmeticDef[] = [
  { id: 'dot', kind: 'crosshair', nameKey: 'crosshair.dot', price: 0 },
  { id: 'cross', kind: 'crosshair', nameKey: 'crosshair.cross', price: 0, unlockLevel: 4 },
  { id: 'ring', kind: 'crosshair', nameKey: 'crosshair.ring', price: 120, unlockLevel: 6 },
  { id: 'feather', kind: 'crosshair', nameKey: 'crosshair.feather', price: 250, unlockLevel: 12 },
];

export const HUD_THEMES: CosmeticDef[] = [
  { id: 'classic', kind: 'hud', nameKey: 'hud.classic', price: 0 },
  { id: 'ember', kind: 'hud', nameKey: 'hud.ember', price: 0, unlockLevel: 8 },
  { id: 'frost', kind: 'hud', nameKey: 'hud.frost', price: 200 },
];

export const WEAPON_SKINS: CosmeticDef[] = [
  { id: 'walnut', kind: 'skin', nameKey: 'skin.walnut', price: 0 },
  { id: 'midnight', kind: 'skin', nameKey: 'skin.midnight', price: 0, unlockLevel: 10 },
  { id: 'gilded', kind: 'skin', nameKey: 'skin.gilded', price: 300 },
  { id: 'leaf', kind: 'skin', nameKey: 'skin.leaf', price: 180 },
];

export const ALL_COSMETICS: CosmeticDef[] = [...CROSSHAIRS, ...HUD_THEMES, ...WEAPON_SKINS];
