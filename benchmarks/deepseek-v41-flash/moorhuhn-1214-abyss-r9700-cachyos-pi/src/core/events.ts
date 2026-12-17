import type {
  EventId,
  MapId,
  ModeId,
  RoundSummary,
  ScoreBreakdown,
  TargetKind,
} from '../config/types';

export interface BannerEvent {
  textKey: string;
  descKey?: string;
  icon?: string;
  tone?: string;
  durationMs?: number;
}

export interface BossHud {
  nameKey: string;
  hp: number;
  maxHp: number;
  phase: number;
  phases: number;
  intro: boolean;
}

export interface ChallengeHud {
  id: string;
  nameKey: string;
  progress: number;
  target: number;
}

export interface HudSnapshot {
  modeId: ModeId;
  mapId: MapId;
  score: number;
  timeRemaining: number;
  duration: number;
  elapsed: number;
  comboCount: number;
  comboMult: number;
  comboProgress: number;
  ammo: number;
  magSize: number;
  weaponState: 'ready' | 'empty' | 'reloading';
  reloadProgress: number;
  reserveAmmo: number | null;
  phaseKey: string;
  eventId: EventId | null;
  eventNameKey: string | null;
  eventDescKey: string | null;
  eventIcon: string | null;
  eventRemaining: number;
  eventColor: string | null;
  boostMult: number;
  boostRemaining: number;
  boss: BossHud | null;
  bossDefeated: boolean;
  chainActive: boolean;
  perfectStreak: number;
  hitsWithoutMiss: number;
  challenge: ChallengeHud | null;
  seedHex: string;
  isTutorial: boolean;
  tutorialStep: number;
  tutorialTotal: number;
  isDaily: boolean;
  dailyKey: string;
  bestScore: number;
  slowmo: boolean;
  paused: boolean;
}

export interface TutorialEvent {
  step: number;
  total: number;
  titleKey: string;
  descKey: string;
  instructionKey: string;
  complete?: boolean;
}

export interface QuipEvent {
  key: string;
}

export interface RoundDraft {
  mode: ModeId;
  map: MapId;
  score: number;
  shots: number;
  hits: number;
  misses: number;
  accuracy: number;
  perfectHits: number;
  maxCombo: number;
  bestHit: number;
  bestHitKind: TargetKind | null;
  reactionMs: number;
  targetKindsHit: TargetKind[];
  eventBonusScore: number;
  eventNames: EventId[];
  bossesKilled: number;
  bossNoMissKills: number;
  chainsCompleted: number;
  maxChainStations: number;
  swarmsCleared: number;
  maxMultikill: number;
  goldInStorm: boolean;
  hiddenObjectsFound: number;
  perfectStreak: number;
  hitsWithoutMiss: number;
  durationPlayed: number;
  seed: number;
  rank: string;
  breakdown: ScoreBreakdown;
  isDaily: boolean;
  dailyKey: string;
}

export interface DebugSnapshot {
  fps: number;
  activeTargets: number;
  activeParticles: number;
  particleCapacity: number;
  targetPoolUsed: number;
  targetPoolSize: number;
  spawnPhase: string;
  difficulty: number;
  seedHex: string;
  activeEvent: string | null;
  bossActive: boolean;
  poolInfo: string;
}

export interface AppEvents {
  hud: HudSnapshot;
  banner: BannerEvent;
  roundEnd: RoundDraft;
  tutorial: TutorialEvent;
  tutorialComplete: undefined;
  debug: DebugSnapshot;
  quip: QuipEvent;
  requestPause: undefined;
  requestFullscreen: undefined;
  audioUnlocked: undefined;
}

export type FinalSummary = RoundSummary;
