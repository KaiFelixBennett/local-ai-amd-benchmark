import type { BossId } from '../config/bosses';
import type { HudThemeId, QualityLevel, ReticleId, WeaponSkinId, CrosshairColorId } from '../config/constants';
import type { MapId } from '../config/maps';
import type { ModeId, PublicModeId } from '../config/modes';
import type { TargetTypeId } from '../config/targets';
import type { EventId } from '../config/events';

export type LanguageCode = 'de' | 'en';

export interface VolumeSettings {
  master: number;
  music: number;
  sfx: number;
  ambient: number;
}

export interface KeyBindings {
  reload: string;
  pause: string;
  fullscreen: string;
}

export interface Settings {
  volumes: VolumeSettings;
  language: LanguageCode;
  fullscreen: boolean;
  quality: QualityLevel;
  screenShake: number;
  particleDensity: number;
  reticleSize: number;
  reticleColor: CrosshairColorId;
  colorblindMode: boolean;
  highContrastHits: boolean;
  reducedMotion: boolean;
  reducedFlashes: boolean;
  hudTheme: HudThemeId;
  weaponSkin: WeaponSkinId;
  reticle: ReticleId;
  keyBindings: KeyBindings;
}

export interface ScoreBreakdown {
  basePoints: number;
  speedFactor: number;
  depthFactor: number;
  sizeFactor: number;
  precisionFactor: number;
  comboMultiplier: number;
  timeFactor: number;
  eventMultiplier: number;
  modeFactor: number;
  core: number;
  bonuses: Array<{ key: string; labelKey: string; points: number }>;
  total: number;
  perfect: boolean;
  targetType?: TargetTypeId | 'boss' | 'env' | 'balloon';
  depth?: number;
  distance?: number;
  title?: string;
}

export interface TargetHits {
  moorflatterer: number;
  schnellfeder: number;
  korkenzieher: number;
  panzerpelz: number;
  goldschnabel: number;
  nebelfluesterer: number;
  taeuscher: number;
  schwarmvogel: number;
  kurvensegler: number;
  sturmvogel: number;
}

export interface RunFlags {
  longestFlawless: number;
  bestPerfectStreak: number;
  quickSwarms: number;
  swarmsCleared: number;
  swarmBonusPoints: number;
  multiKills: number;
  multikillBonusPoints: number;
  longshots: number;
  trickshots: number;
  trickBonusPoints: number;
  streakBonusPoints: number;
  perfectBonusPoints: number;
  flawlessBonusPoints: number;
  bossFights: number;
  bossesDefeated: number;
  bossFlawlessDefeats: number;
  missesDuringBoss: number;
  bossDamageTakenWhileBoss?: number;
  goldDuringStorm: boolean;
  chainBest: number;
  chainsTriggered: number;
  chainBonusPoints: number;
  envObjectsHit: number;
  envObjectsTotal: number;
  hiddenFound: number;
  hiddenTotal: number;
  discoveredObjectIds: string[];
  goldHits: number;
  eventsSeen: EventId[];
  balloonsPopped: number;
  maxReactionMs: number;
  minReactionMs: number;
  reactiveHits: number;
  reactionMsSum: number;
  timeSlowBonusMs: number;
  bonusTimeMs: number;
  tutorialCompleted: boolean;
  bulletsFired: number;
}

export interface RoundSummary {
  modeId: ModeId;
  mapId: MapId;
  seed: number;
  dailyKey?: string;
  score: number;
  shots: number;
  hits: number;
  misses: number;
  accuracy: number;
  perfectHits: number;
  maxCombo: number;
  bestHit: ScoreBreakdown | null;
  bestHitTargetNameKey: string | null;
  averageReactionMs: number;
  targetsHit: Partial<TargetHits>;
  eventBonus: number;
  rank: Rank;
  durationMs: number | null;
  elapsedMs: number;
  bestScoreBefore: number | null;
  isNewRecord: boolean;
  targetCount: number;
  flags: RunFlags;
  eventMultiplierPeak: number;
  xpGained?: number;
  feathersGained?: number;
  newAchievements?: string[];
}

export type Rank = 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

export interface HighscoreEntry {
  score: number;
  accuracy: number;
  maxCombo: number;
  rank: Rank;
  date: string;
  seed: number;
  modeId: PublicModeId;
  mapId: MapId;
  hits: number;
  perfectHits: number;
  dailyKey?: string;
}

export interface LifetimeStats {
  totalShots: number;
  totalHits: number;
  totalMisses: number;
  totalPerfectHits: number;
  totalScore: number;
  bestCombo: number;
  bestScore: number;
  roundsPlayed: number;
  playTimeMs: number;
  roundsByMode: Partial<Record<ModeId, number>>;
  roundsByMap: Partial<Record<MapId, number>>;
  hitsByTarget: TargetHits;
  bestAccuracy: number;
  envObjectsHit: number;
  hiddenFound: number;
  chainsTriggered: number;
  bestChain: number;
  bossesDefeated: number;
  swarmsCleared: number;
  quickSwarms: number;
  goldDuringStorm: number;
  flawlessRounds: number;
  dailyRounds: number;
  balloonsPopped: number;
  bestReactionMs: number | null;
  maxMultiplier: number;
}


export interface DailyRecord {
  dateKey: string;
  score: number;
  rank: Rank;
  accuracy: number;
  seed: number;
  mapId: MapId;
}

export interface PlayerProfile {
  xp: number;
  feathers: number;
  achievements: string[];
  achievementBest: Record<string, number>;
  discoveredObjects: Partial<Record<MapId, string[]>>;
  highscores: HighscoreEntry[];
  dailyRecords: Record<string, DailyRecord>;
  stats: LifetimeStats;
  tutorialDone: boolean;
  seenIntro: boolean;
  cosmetics: string[];
}

export interface SaveData {
  version: number;
  updatedAt: string;
  settings: Settings;
  profile: PlayerProfile;
}

export interface RoundResultPackage {
  summary: RoundSummary;
  newHighscore: boolean;
  previousBest: number | null;
  dailyBest: number | null;
  xpGained: number;
  feathersGained: number;
  levelBefore: number;
  levelAfter: number;
  newAchievements: string[];
  unlockedByLevel: string[];
  confetti: boolean;
}

export interface DifficultyInput {
  base: number;
  accuracy: number;
  combo: number;
  reactionMs: number;
  remainingRatio: number;
  recentMisses: number;
  score: number;
  elapsedSec: number;
  deterministic: boolean;
}

export interface DifficultyState {
  value: number;
  adaptive: number;
  spawnRateMult: number;
  speedMult: number;
  specialChance: number;
  maxTargetsBonus: number;
  reason: string[];
}

export interface RoundPhaseInfo {
  id: 'calm' | 'build' | 'event' | 'breather' | 'intense' | 'finale';
  labelKey: string;
  progress: number;
  spawnRate: number;
  baseDifficulty: number;
  bossWindow: boolean;
}

export interface RoundContext {
  modeId: ModeId;
  mapId: MapId;
  seed: number;
  tutorial?: boolean;
}

export type BossStatus = {
  id: BossId;
  hp: number;
  maxHp: number;
  phase: number;
  maxPhase: number;
  intro: boolean;
  nameKey: string;
  active: boolean;
};

export interface HudSnapshot {
  score: number;
  timeText: string;
  timeFraction: number;
  elapsedMs: number;
  combo: number;
  comboMultiplier: number;
  comboTimerFraction: number;
  magazine: number;
  magazineSize: number;
  reloading: boolean;
  reloadFraction: number;
  reserve: number | null;
  eventNameKey: string | null;
  eventDescKey: string | null;
  eventColor: string | null;
  eventRemainingMs: number;
  boss: BossStatus | null;
  challengeText: string;
  challengeProgress: number;
  multiplierBoostMs: number;
  tutorialStep: number;
  tutorialHits: number;
  tutorialReloads: number;
  empty: boolean;
}

export interface TutorialUiState {
  step: number;
  hits: number;
  reloads: number;
}

export interface GameToUiEvents {
  hud: HudSnapshot;
  banner: { titleKey: string; subtitleKey?: string; accent?: string; icon?: string };
  toast: { textKey?: string; text?: string; icon?: string; accent?: string };
  roundEnd: RoundResultPackage;
  tutorialDone: { hits: number; reloads: number };
  pauseChanged: { paused: boolean };
  bossIntro: BossStatus;
}

export interface UiToGameCommands {
  pause: undefined;
  resume: undefined;
  endRound: undefined;
}

export type SaveMigrationSource = Record<string, unknown>;
