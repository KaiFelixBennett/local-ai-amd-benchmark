/** Zentrale, typsichere IDs und geteilte Interfaces des Spiels. */

export type TargetTypeId =
  | 'flatterer'
  | 'quickfeather'
  | 'corkscrew'
  | 'armored'
  | 'goldbill'
  | 'fogwhisper'
  | 'decoy'
  | 'swarm'
  | 'glider'
  | 'stormbird'
  // Karten-exklusive Varianten:
  | 'reedpiper' // Nebelmoor
  | 'cliffdasher' // Sturmklippen
  | 'moonwing'; // Mondbruch

export type BossId = 'bossArmored' | 'bossAcrobat' | 'bossNight';

export type ModeId =
  | 'classic'
  | 'blitz'
  | 'precision'
  | 'endless'
  | 'daily'
  | 'zen'
  | 'tutorial';

export type MapId = 'moor' | 'cliffs' | 'moonmire';

export type EventId =
  | 'fog'
  | 'wind'
  | 'storm'
  | 'goldswarm'
  | 'fullmoon'
  | 'reedburst'
  | 'balloons'
  | 'rainfront'
  | 'frogconcert'
  | 'fireflynight'
  | 'timerift'
  | 'featherstorm'
  | 'bossTime'
  // Karten-Spezialereignisse:
  | 'lighthousebeam'
  | 'ghostflock'
  | 'tidesurge';

export type RankGrade = 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

export const RANK_ORDER: RankGrade[] = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];

export type QualityTier = 'low' | 'medium' | 'high';
export type Lang = 'de' | 'en';

export interface HitBonusParts {
  perfect: number;
  longshot: number;
  multikill: number;
  swarm: number;
  trickshot: number;
  noMiss: number;
}

export interface HitScoreResult {
  points: number;
  perfect: boolean;
  parts: Partial<HitBonusParts>;
  core: number;
}

export interface RoundSummary {
  modeId: ModeId;
  mapId: MapId;
  seed: number;
  score: number;
  shots: number;
  hits: number;
  misses: number;
  accuracy: number; // 0..1
  perfectHits: number;
  maxCombo: number;
  bestHit: number;
  avgReactionMs: number | null;
  targetsByType: Partial<Record<TargetTypeId, number>>;
  bossesDefeated: number;
  eventBonus: number;
  chainsCompleted: number;
  longestChain: number;
  durationMs: number;
  finishedAt: number;
  rank: RankGrade;
  xpEarned: number;
}

export interface HighscoreEntry {
  modeId: ModeId;
  mapId: MapId;
  score: number;
  rank: RankGrade;
  finishedAt: number;
  dailyKey?: string;
}
