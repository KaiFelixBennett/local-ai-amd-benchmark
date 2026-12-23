export const MODE_IDS = ['classic', 'blitz', 'precision', 'endless', 'daily', 'zen'] as const;
export const LOCATION_IDS = ['fen', 'cliffs', 'moon'] as const;

export type ModeId = (typeof MODE_IDS)[number];
export type LocationId = (typeof LOCATION_IDS)[number];
export type Language = 'de' | 'en';

export type TargetKind =
  | 'moor'
  | 'swift'
  | 'corkscrew'
  | 'armored'
  | 'gold'
  | 'fog'
  | 'decoy'
  | 'flock'
  | 'glider'
  | 'storm'
  | 'bossArmor'
  | 'bossAcrobat'
  | 'bossNight';

export type PropKind =
  | 'windmill'
  | 'lantern'
  | 'cans'
  | 'sign'
  | 'bell'
  | 'scarecrow'
  | 'pumpkin'
  | 'mushroom'
  | 'water'
  | 'bucket'
  | 'treeHole'
  | 'reeds'
  | 'wagon'
  | 'weatherVane'
  | 'bottle'
  | 'firefly'
  | 'ghostLight'
  | 'lighthouse'
  | 'moonwell'
  | 'driftwood';

export type EventKind =
  | 'fog'
  | 'wind'
  | 'storm'
  | 'goldenFlock'
  | 'moon'
  | 'massStart'
  | 'balloons'
  | 'fireflies'
  | 'timeRift'
  | 'frogConcert'
  | 'featherstorm';

export type PathKind =
  'linear' | 'bezier' | 'sine' | 'spiral' | 'dive' | 'stop' | 'formation' | 'depth';

export interface Settings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  ambientVolume: number;
  quality: 'low' | 'medium' | 'high';
  screenShake: number;
  particleDensity: number;
  crosshairSize: number;
  crosshairColor: 'mint' | 'gold' | 'coral' | 'ice' | 'violet';
  colorBlindSafe: boolean;
  highContrastHits: boolean;
  reducedMotion: boolean;
  reducedFlashes: boolean;
  language: Language;
  reloadKey: 'r' | 'f';
  fullscreen: boolean;
}

export interface RoundStats {
  score: number;
  hits: number;
  misses: number;
  shots: number;
  perfectHits: number;
  highestCombo: number;
  bestHit: number;
  reactionTime: number;
  hitTypes: TargetKind[];
  eventBonuses: number;
  chainBonus: number;
  bossesDefeated: number;
  chainsTriggered: number;
  longestChain: number;
  goldInStorm: number;
}

export interface RoundResult extends RoundStats {
  mode: ModeId;
  location: LocationId;
  accuracy: number;
  rank: 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';
  previousBest: number;
  newRecord: boolean;
  xpEarned: number;
  coinsEarned: number;
  levelBefore: number;
  levelAfter: number;
  duration: number;
  seed: number;
  bestHitBreakdown: ScoreBreakdown | null;
}

export interface HighscoreEntry {
  score: number;
  rank: RoundResult['rank'];
  accuracy: number;
  date: string;
  seed: number;
}

export interface AchievementState {
  id: string;
  unlockedAt: string;
}

export interface ChallengeProgress {
  id: string;
  value: number;
  completedAt?: string;
}

export interface SaveData {
  version: 2;
  settings: Settings;
  xp: number;
  coins: number;
  level: number;
  selectedCrosshair: string;
  selectedHud: string;
  selectedSkin: string;
  unlockedCrosshairs: string[];
  unlockedHuds: string[];
  unlockedSkins: string[];
  unlockedLocations: LocationId[];
  unlockedModes: ModeId[];
  stats: {
    rounds: number;
    shots: number;
    hits: number;
    misses: number;
    perfectHits: number;
    bestScore: number;
    bestCombo: number;
    playSeconds: number;
    bosses: number;
    chains: number;
  };
  highscores: Record<string, HighscoreEntry[]>;
  dailyBests: Record<string, number>;
  achievements: AchievementState[];
  challenges: ChallengeProgress[];
  tutorialCompleted: boolean;
}

export interface HudState {
  visible: boolean;
  score: number;
  time: number;
  combo: number;
  multiplier: number;
  comboProgress: number;
  ammo: number;
  magazine: number;
  reserve: number;
  reloading: boolean;
  reloadProgress: number;
  eventName: string;
  eventTime: number;
  eventMultiplier: number;
  bossName: string;
  bossHealth: number;
  bossMaxHealth: number;
  challengeText: string;
  challengeProgress: number;
  tutorialStep: number;
  mode: ModeId;
  location: LocationId;
}

export interface RoundConfig {
  mode: ModeId;
  location: LocationId;
  seed: number;
  tutorial?: boolean;
}

export interface SpawnSpec {
  kind: TargetKind;
  path: PathKind;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  controlX: number;
  controlY: number;
  speed: number;
  scale: number;
  depth: number;
  duration: number;
  groupId: number;
  phase: number;
  eventBoost: boolean;
}

export interface ScoreInput {
  base: number;
  speed: number;
  depth: number;
  size: number;
  referenceSize: number;
  precision: number;
  perfect: boolean;
  combo: number;
  remainingRatio: number;
  eventMultiplier: number;
  flatBonus: number;
}

export interface ScoreBreakdown {
  base: number;
  speed: number;
  depth: number;
  size: number;
  precision: number;
  combo: number;
  time: number;
  event: number;
  bonus: number;
  total: number;
}
