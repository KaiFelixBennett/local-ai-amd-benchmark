/**
 * Achievement definitions. Conditions are evaluated by the pure progression
 * system against the save data and round summaries — no side effects here.
 */

import type { BossTargetId, MapId, ModeId, Rank } from '../core/types';

export interface AchievementContext {
  /** Cumulative stats from the save (after applying the round). */
  stats: {
    roundsPlayed: number;
    totalScore: number;
    bestScore: number;
    totalShots: number;
    totalHits: number;
    totalPerfect: number;
    maxComboEver: number;
    playtimeMs: number;
    dailyPlayed: number;
    dailyStreak: number;
    bossesDefeated: Partial<Record<BossTargetId, number>>;
    mapsPlayed: MapId[];
    modesPlayed: ModeId[];
    secretsFound: MapId[];
    decoyHits: number;
    chainsTriggered: number;
    maxChainStages: number;
    goldHitsEver: number;
    stormGoldHits: number;
    swarmFullKills: number;
    zenRounds: number;
    endlessBestMs: number;
    blitzBest: number;
    precisionBestAccuracy: number;
    featherstormSurvived: number;
  };
  /** The round that just finished (null for cumulative-only checks). */
  lastRound: {
    score: number;
    rank: Rank;
    accuracy: number;
    shots: number;
    maxCombo: number;
    perfectHits: number;
    modeId: ModeId;
    mapId: MapId;
    durationMs: number;
    bossesDefeated: BossTargetId[];
    goldHits: number;
    decoyHits: number;
    swarmBonuses: number;
    chainStagesMax: number;
    secretChains: string[];
    eventActiveAtEnd?: string;
  } | null;
}

export interface AchievementDef {
  id: string;
  nameKey: string;
  descKey: string;
  iconKey: string;
  xp: number;
  check(ctx: AchievementContext): boolean;
}

const hasRank = (ranks: Rank[], rank: Rank): boolean => ranks.indexOf(rank) >= 0;

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  {
    id: 'first_hunt',
    nameKey: 'achievements.first_hunt.name',
    descKey: 'achievements.first_hunt.desc',
    iconKey: '🪶',
    xp: 50,
    check: (c) => c.stats.roundsPlayed >= 1,
  },
  {
    id: 'score_10k',
    nameKey: 'achievements.score_10k.name',
    descKey: 'achievements.score_10k.desc',
    iconKey: '✨',
    xp: 100,
    check: (c) => c.stats.bestScore >= 10_000,
  },
  {
    id: 'score_25k',
    nameKey: 'achievements.score_25k.name',
    descKey: 'achievements.score_25k.desc',
    iconKey: '🌟',
    xp: 250,
    check: (c) => c.stats.bestScore >= 25_000,
  },
  {
    id: 'rank_s',
    nameKey: 'achievements.rank_s.name',
    descKey: 'achievements.rank_s.desc',
    iconKey: '🅂',
    xp: 150,
    check: (c) => !!c.lastRound && hasRank(['S', 'SS', 'SSS'], c.lastRound.rank),
  },
  {
    id: 'rank_sss',
    nameKey: 'achievements.rank_sss.name',
    descKey: 'achievements.rank_sss.desc',
    iconKey: '🆂🆂🆂',
    xp: 400,
    check: (c) => !!c.lastRound && c.lastRound.rank === 'SSS',
  },
  {
    id: 'combo_25',
    nameKey: 'achievements.combo_25.name',
    descKey: 'achievements.combo_25.desc',
    iconKey: '🔥',
    xp: 120,
    check: (c) => c.stats.maxComboEver >= 25,
  },
  {
    id: 'combo_50',
    nameKey: 'achievements.combo_50.name',
    descKey: 'achievements.combo_50.desc',
    iconKey: '🎆',
    xp: 300,
    check: (c) => c.stats.maxComboEver >= 50,
  },
  {
    id: 'perfect_10',
    nameKey: 'achievements.perfect_10.name',
    descKey: 'achievements.perfect_10.desc',
    iconKey: '🎯',
    xp: 150,
    check: (c) => !!c.lastRound && c.lastRound.perfectHits >= 10,
  },
  {
    id: 'all_maps',
    nameKey: 'achievements.all_maps.name',
    descKey: 'achievements.all_maps.desc',
    iconKey: '🗺️',
    xp: 200,
    check: (c) => c.stats.mapsPlayed.length >= 3,
  },
  {
    id: 'all_modes',
    nameKey: 'achievements.all_modes.name',
    descKey: 'achievements.all_modes.desc',
    iconKey: '🎮',
    xp: 200,
    check: (c) => c.stats.modesPlayed.length >= 6,
  },
  {
    id: 'daily_7',
    nameKey: 'achievements.daily_7.name',
    descKey: 'achievements.daily_7.desc',
    iconKey: '📅',
    xp: 250,
    check: (c) => c.stats.dailyPlayed >= 7,
  },
  {
    id: 'gold_rain',
    nameKey: 'achievements.gold_rain.name',
    descKey: 'achievements.gold_rain.desc',
    iconKey: '🐤',
    xp: 200,
    check: (c) => !!c.lastRound && c.lastRound.goldHits >= 5,
  },
  {
    id: 'boss_panzerhorst',
    nameKey: 'achievements.boss_panzerhorst.name',
    descKey: 'achievements.boss_panzerhorst.desc',
    iconKey: '🛡️',
    xp: 200,
    check: (c) => (c.stats.bossesDefeated['panzerhorst'] ?? 0) >= 1,
  },
  {
    id: 'boss_akrobat',
    nameKey: 'achievements.boss_akrobat.name',
    descKey: 'achievements.boss_akrobat.desc',
    iconKey: '🤸',
    xp: 200,
    check: (c) => (c.stats.bossesDefeated['akrobat'] ?? 0) >= 1,
  },
  {
    id: 'boss_nachtschatten',
    nameKey: 'achievements.boss_nachtschatten.name',
    descKey: 'achievements.boss_nachtschatten.desc',
    iconKey: '🌙',
    xp: 250,
    check: (c) => (c.stats.bossesDefeated['nachtschatten'] ?? 0) >= 1,
  },
  {
    id: 'chain_master',
    nameKey: 'achievements.chain_master.name',
    descKey: 'achievements.chain_master.desc',
    iconKey: '⛓️',
    xp: 250,
    check: (c) => c.stats.maxChainStages >= 5,
  },
  {
    id: 'secret_moor',
    nameKey: 'achievements.secret_moor.name',
    descKey: 'achievements.secret_moor.desc',
    iconKey: '🌾',
    xp: 200,
    check: (c) => c.stats.secretsFound.includes('nebelmoor'),
  },
  {
    id: 'secret_cliffs',
    nameKey: 'achievements.secret_cliffs.name',
    descKey: 'achievements.secret_cliffs.desc',
    iconKey: '⚓',
    xp: 200,
    check: (c) => c.stats.secretsFound.includes('sturmklippen'),
  },
  {
    id: 'secret_moon',
    nameKey: 'achievements.secret_moon.name',
    descKey: 'achievements.secret_moon.desc',
    iconKey: '🔮',
    xp: 200,
    check: (c) => c.stats.secretsFound.includes('mondbruch'),
  },
  {
    id: 'eagle_eye',
    nameKey: 'achievements.eagle_eye.name',
    descKey: 'achievements.eagle_eye.desc',
    iconKey: '🦅',
    xp: 200,
    check: (c) => !!c.lastRound && c.lastRound.shots >= 20 && c.lastRound.accuracy >= 0.9,
  },
  {
    id: 'zen_master',
    nameKey: 'achievements.zen_master.name',
    descKey: 'achievements.zen_master.desc',
    iconKey: '🧘',
    xp: 100,
    check: (c) => c.stats.zenRounds >= 1,
  },
  {
    id: 'endless_2min',
    nameKey: 'achievements.endless_2min.name',
    descKey: 'achievements.endless_2min.desc',
    iconKey: '♾️',
    xp: 250,
    check: (c) => c.stats.endlessBestMs >= 120_000,
  },
  {
    id: 'blitz_15k',
    nameKey: 'achievements.blitz_15k.name',
    descKey: 'achievements.blitz_15k.desc',
    iconKey: '⚡',
    xp: 200,
    check: (c) => c.stats.blitzBest >= 15_000,
  },
  {
    id: 'precision_95',
    nameKey: 'achievements.precision_95.name',
    descKey: 'achievements.precision_95.desc',
    iconKey: '💎',
    xp: 300,
    check: (c) => c.stats.precisionBestAccuracy >= 0.95,
  },
  {
    id: 'featherstorm',
    nameKey: 'achievements.featherstorm.name',
    descKey: 'achievements.featherstorm.desc',
    iconKey: '🌪️',
    xp: 150,
    check: (c) => c.stats.featherstormSurvived >= 1,
  },
  {
    id: 'decoy_trick',
    nameKey: 'achievements.decoy_trick.name',
    descKey: 'achievements.decoy_trick.desc',
    iconKey: '🃏',
    xp: 75,
    check: (c) => c.stats.decoyHits >= 5,
  },
  {
    id: 'storm_rider',
    nameKey: 'achievements.storm_rider.name',
    descKey: 'achievements.storm_rider.desc',
    iconKey: '🌩️',
    xp: 200,
    check: (c) => c.stats.stormGoldHits >= 1,
  },
  {
    id: 'swarm_full',
    nameKey: 'achievements.swarm_full.name',
    descKey: 'achievements.swarm_full.desc',
    iconKey: '🐦',
    xp: 150,
    check: (c) => c.stats.swarmFullKills >= 1,
  },
];

const achMap = new Map<string, AchievementDef>();
for (const a of ACHIEVEMENTS) achMap.set(a.id, a);

export function getAchievement(id: string): AchievementDef | undefined {
  return achMap.get(id);
}