export type ModeId = 'classic' | 'blitz' | 'precision' | 'endless' | 'daily' | 'zen';
export type MapId = 'moor' | 'cliffs' | 'moon';
export type Language = 'de' | 'en';
export type Quality = 'low' | 'medium' | 'high';

export type RankId = 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

export type TargetKind =
  | 'flatterer'
  | 'schnellfeder'
  | 'korkenzieher'
  | 'panzerpelz'
  | 'goldschnabel'
  | 'nebelfluesterer'
  | 'taeuuscher'
  | 'schwarm'
  | 'kurvensegler'
  | 'sturmvogel'
  | 'boss_panzer'
  | 'boss_akrobatik'
  | 'boss_nacht';

export interface TargetStats {
  kind: TargetKind;
  /** persistent id for this spawn */
  id: number;
  /** 0 = entering from screen edge, 1 = fully in play */
  phase: 'enter' | 'fly' | 'flee' | 'dead';
  /** progress 0..1 through the path (used for timing) */
  t: number;
  x: number;
  y: number;
  /** current 1/s velocity for flee direction */
  vx: number;
  vy: number;
  /** 1 = background, 2 = mid, 3 = foreground depth */
  depth: 1 | 2 | 3;
  radius: number;
  size: number;
  /** speed in px/s */
  speed: number;
  hp: number;
  maxHp: number;
  armor: number;
  hitThisPhase: number;
  createdAt: number;
  reactedAt: number;
}

export interface RunStats {
  shots: number;
  hits: number;
  perfectHits: number;
  misses: number;
  kills: number;
  targetsHit: Record<TargetKind, number>;
  bossesKilled: number;
  chainsFired: number;
  chainStations: number;
  collectiblesFound: number;
  collectiblesTotal: number;
  eventBonuses: number;
  longshots: number;
  trickshots: number;
  warmsHits: number;
  warmsCompleted: number;
  bestCombo: number;
  bestComboMult: number;
  maxPerfectStreak: number;
  multikills: number;
  goldHits: number;
  stormGoldHits: number;
  bossNoMiss: boolean | null;
  startAt: number;
  endAt: number;
}

export function emptyRunStats(): RunStats {
  return {
    shots: 0,
    hits: 0,
    perfectHits: 0,
    misses: 0,
    kills: 0,
    targetsHit: {} as Record<TargetKind, number>,
    bossesKilled: 0,
    chainsFired: 0,
    chainStations: 0,
    collectiblesFound: 0,
    collectiblesTotal: 0,
    eventBonuses: 0,
    longshots: 0,
    trickshots: 0,
    warmsHits: 0,
    warmsCompleted: 0,
    bestCombo: 0,
    bestComboMult: 1,
    maxPerfectStreak: 0,
    multikills: 0,
    goldHits: 0,
    stormGoldHits: 0,
    bossNoMiss: null,
    startAt: Date.now(),
    endAt: 0,
  };
}

export interface ResultsSummary {
  mode: ModeId;
  map: MapId;
  score: number;
  rank: RankId;
  isNewRecord: boolean;
  previousBest: number;
  stats: RunStats;
  accuracy: number;
  reactionMs: number | null;
  perfectRatio: number;
  xpEarned: number;
  level: number;
  xpInCurrentLevel: number;
  xpToNextLevel: number;
  bestComboAtRank: number;
  timeBonus: number;
  eventCount: number;
  swarmCount: number;
}
