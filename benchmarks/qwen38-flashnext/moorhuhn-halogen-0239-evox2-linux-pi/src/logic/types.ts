/**
 * Shared pure type definitions used by logic, config and the Phaser runtime.
 * This module must not import Phaser.
 */

export type Lang = 'de' | 'en';

export type TargetTypeId =
  | 'moorflatterer'
  | 'fastfeather'
  | 'corkscrew'
  | 'panzerpelz'
  | 'goldschnabel'
  | 'nebelfluisterer'
  | 'taeuscher'
  | 'swarm'
  | 'kurvensegler'
  | 'sturmvogel'
  | 'bossPatriarch'
  | 'bossAcrobat'
  | 'bossNight';

export type PathKind =
  | 'line'
  | 'bezier'
  | 'sine'
  | 'spiral'
  | 'dive'
  | 'zigzag'
  | 'hoverstop'
  | 'formation'
  | 'depth'
  | 'climb';

export interface PathPoint {
  x: number; // normalized 0..1 across playfield
  y: number; // normalized 0..1
  z: number; // depth: 0 = far background, 1 = foreground
}

export interface PathSpec {
  kind: PathKind;
  /** Pre-computed deterministic parameters (from the seeded RNG). */
  params: number[];
  /** Start/end anchors in normalized coordinates. */
  from: PathPoint;
  to: PathPoint;
  /** Base duration in seconds before difficulty scaling. */
  duration: number;
  /** Formation slot offset (normalized) for swarm members. */
  slot?: { x: number; y: number };
}

export interface SpawnEvent {
  /** Time in seconds from round start. */
  t: number;
  typeId: TargetTypeId;
  path: PathSpec;
  /** Group id for formations; -1 for solo spawns. */
  groupId: number;
  /** Deterministic jitter so identical seeds reproduce identical rounds. */
  rngSalt: number;
}

export type RoundPhaseId = 'calm' | 'build' | 'midEvent' | 'breather' | 'intense' | 'finale';

export interface PhasePlan {
  phase: RoundPhaseId;
  /** Start time (fraction of round duration, 0..1). */
  at: number;
  /** Difficulty weight for this phase (base spawn intensity). */
  intensity: number;
  eventId?: string;
}

export interface ModeConfig {
  id: string;
  nameKey: string;
  durationSec: number;
  /** 0 = no time limit (endless handles its own clock). */
  endless: boolean;
  baseSpawnInterval: number;
  comboWindowSec: number;
  comboWindowShrink: number;
  comboBreakFactor: number;
  multiplierRamp: number;
  autoReload: boolean;
  magazineSize: number;
  /** Total reserve ammo for precision-style modes; null = unlimited. */
  totalAmmo: number | null;
  strikeLimit: number | null;
  difficultyMin: number;
  difficultyMax: number;
  seedOverride?: 'daily';
  musicMood: string;
  phases: PhasePlan[];
  usesMapOverrides: boolean;
}

export interface DiffDirectorInput {
  hitRate: number; // 0..1 rolling
  comboLevel: number; // current multiplier tier (0-based)
  avgReactionMs: number; // time from spawn-visible to hit; defaults when unknown
  timeLeftFrac: number; // 0..1
  misses: number;
  score: number;
  baseline: number; // expected score for this time (mode baseline)
}

export interface ShotScoreInput {
  base: number;
  speedNorm: number; // 0..1 target speed factor
  depth: number; // 0 far .. 1 near
  sizeNorm: number; // 0 small .. 1 large
  precisionNorm: number; // 0 center .. 1 edge of hitbox
  isPerfect: boolean;
  comboMultiplier: number;
  eventMultiplier: number;
  timeLeftFrac: number;
  bonuses: {
    longshot: boolean;
    trickshot: boolean;
    swarm: boolean;
    multikill: number; // number of kills in the same window (>=2 triggers)
    streakBonus: number; // flat bonus passed in from combo machine
  };
}

export interface ScoreBreakdown {
  base: number;
  speedFactor: number;
  depthFactor: number;
  sizeFactor: number;
  precisionFactor: number;
  comboFactor: number;
  eventFactor: number;
  timeFactor: number;
  bonusLongshot: number;
  bonusTrickshot: number;
  bonusSwarm: number;
  bonusMultikill: number;
  bonusStreak: number;
  total: number;
}

export interface ComboSnapshot {
  combo: number;
  multiplier: number;
  /** Remaining window 0..1 (decays). */
  windowFrac: number;
  bestCombo: number;
  streakNoMiss: number;
  perfectStreak: number;
  multikillMax: number;
  totalHits: number;
  totalMisses: number;
  perfectHits: number;
}

export interface RoundStats {
  score: number;
  hits: number;
  misses: number;
  shots: number;
  accuracy: number; // 0..1
  perfectHits: number;
  bestCombo: number;
  bestShot: { typeId: TargetTypeId; score: number };
  avgReactionMs: number;
  hitsPerType: Partial<Record<TargetTypeId, number>>;
  eventBonuses: number;
  chainsCompleted: number;
  bossesDefeated: number;
  trickshots: number;
  multikills: number;
  timeInPhaseSec: Partial<Record<RoundPhaseId, number>>;
}

export interface RoundSummary extends RoundStats {
  rank: 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';
  xpGained: number;
  feathersGained: number;
  personalBest: boolean;
  previousBest: number;
  newBest: number;
}

export interface RankThresholds {
  rank: RoundSummary['rank'];
  minScore: number;
  minAccuracy: number;
}

export type AchievementConditionType =
  | 'hitsWithoutMiss'
  | 'perfectStreak'
  | 'swarmInWindow'
  | 'bossWithoutMiss'
  | 'findHiddenObjects'
  | 'roundAccuracy'
  | 'chainStations'
  | 'goldDuringEvent'
  | 'totalScore'
  | 'totalKills'
  | 'multikill';

export interface AchievementCondition {
  type: AchievementConditionType;
  value: number;
  /** Extra parameter, e.g. event id for goldDuringEvent. */
  arg?: string;
}
