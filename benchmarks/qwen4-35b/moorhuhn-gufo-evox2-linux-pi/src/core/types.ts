/** Central type definitions shared across the whole game. */

export type Language = 'de' | 'en';
export type Quality = 'low' | 'medium' | 'high';
export type ModeId = 'classic' | 'blitz' | 'precision' | 'endless' | 'daily' | 'zen';
export type MapId = 'moor' | 'cliffs' | 'moon';
export type SpeciesId =
  | 'flapper'
  | 'dartfeather'
  | 'corkscrew'
  | 'ironfur'
  | 'goldbeak'
  | 'mistwhisper'
  | 'deceiver'
  | 'swarmlet'
  | 'glider'
  | 'stormwing'
  | 'bossIronbeak'
  | 'bossAcrobat'
  | 'bossNightshade';

export type FlightStyleId =
  | 'linear'
  | 'bezier'
  | 'sine'
  | 'spiral'
  | 'dive'
  | 'zigzag'
  | 'hover'
  | 'flee'
  | 'formation'
  | 'depthShift'
  | 'windRide';

export type HitQuality = 'perfect' | 'good' | 'graze';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Settings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  ambienceVolume: number;
  fullscreen: boolean;
  quality: Quality;
  shakeIntensity: number; // 0..1.5
  particleDensity: number; // 0..1.5
  crosshairSize: number; // 0.6..1.8
  crosshairColor: string;
  crosshairSkin: string;
  hudTheme: string;
  weaponSkin: string;
  colorBlindMode: boolean;
  highContrastPopups: boolean;
  reducedMotion: boolean;
  reducedFlashes: boolean;
  showHitboxes: boolean;
  language: Language;
  reloadKey: string;
  pauseKey: string;
}

export interface RoundStats {
  mode: ModeId;
  mapId: MapId;
  seed: number;
  score: number;
  shotsFired: number;
  shotsHit: number;
  shotsMissed: number;
  perfectHits: number;
  bestCombo: number;
  bestPerfectStreak: number;
  noMissStreak: number;
  bestNoMissStreak: number;
  longestReactionMs: number;
  averageReactionMs: number;
  reactionSamples: number;
  reactionTotalMs: number;
  hitsBySpecies: Partial<Record<SpeciesId, number>>;
  eventBonuses: number;
  chainStations: number;
  bestChainStations: number;
  swarmKills: number;
  swarmFastKills: number;
  bossesDefeated: number;
  bossesNoMiss: number;
  goldDuringStorm: number;
  secretsFound: string[];
  hiddenObjectsFound: string[];
  feathersEarned: number;
  xpEarned: number;
  durationMs: number;
  rank: RankId;
  timestamp: number;
  isDaily: boolean;
  dailyKey?: string;
  bestHit: { species: SpeciesId; points: number } | null;
  trickshots: number;
  longshots: number;
}

export type RankId = 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

export interface HighscoreEntry {
  score: number;
  rank: RankId;
  accuracy: number;
  date: number;
  combo: number;
}

export interface GlobalStats {
  roundsPlayed: number;
  totalShots: number;
  totalHits: number;
  totalPerfect: number;
  totalScore: number;
  bestScore: number;
  totalFeathers: number;
  totalPlayMs: number;
  bossesDefeated: number;
  chainsCompleted: number;
  roundsWithAccuracy80: number;
  decoysHit: number;
  totalDistanceTraveledPx: number;
  secretsFound: string[];
}

export interface AchievementProgress {
  unlockedAt: number | null;
  progress: number;
}

export interface SaveData {
  version: number;
  settings: Settings;
  profile: {
    xp: number;
    level: number;
    feathers: number;
    createdAt: number;
    tutorialDone: boolean;
  };
  stats: GlobalStats;
  highscores: Record<string, HighscoreEntry[]>;
  dailyBests: Record<string, { score: number; rank: RankId; date: number }>;
  achievements: Record<string, AchievementProgress>;
  cosmetics: {
    unlockedCrosshairs: string[];
    unlockedHudThemes: string[];
    unlockedWeaponSkins: string[];
  };
  roundHistory: Array<Pick<RoundStats, 'mode' | 'mapId' | 'score' | 'rank' | 'timestamp'>>;
}
