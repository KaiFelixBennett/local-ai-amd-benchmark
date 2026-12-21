export type Language = 'de' | 'en';

export type ModeId = 'classic' | 'blitz' | 'precision' | 'endless' | 'daily' | 'zen';

export type MapId = 'nebelmoor' | 'sturmklippen' | 'mondbruch';

export type TargetType =
  | 'moorflatterer'
  | 'schnellfeder'
  | 'korkenzieher'
  | 'panzerpelz'
  | 'goldschnabel'
  | 'nebelfluesterer'
  | 'taeuscher'
  | 'schwarmvogel'
  | 'kurvensegler'
  | 'sturmvogel';

export type BossId = 'armored' | 'acrobat' | 'night';

export type Quality = 'low' | 'medium' | 'high';

export type CrosshairStyle = 'standard' | 'gold' | 'red' | 'teal' | 'violet';

export interface GameSettings {
  language: Language;
  masterVolume: number; // 0..1
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  ambientVolume: number; // 0..1
  quality: Quality;
  shakeIntensity: number; // 0..2 multiplier
  particleDensity: number; // 0..2 multiplier
  crosshairSize: number; // px radius 12..40
  crosshairColor: string; // hex like #ffcc00
  crosshairStyle: CrosshairStyle;
  colorblind: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  reducedFlashes: boolean;
  fullscreen: boolean;
}

export interface RoundStats {
  mode: ModeId;
  map: MapId;
  score: number;
  shots: number;
  hits: number;
  misses: number;
  perfectHits: number;
  maxCombo: number;
  maxComboStreak: number;
  mostValuableHit: number;
  avgReactionMs: number;
  totalReactionMs: number;
  hitTargetTypes: TargetType[];
  hitGolden: boolean;
  hitDuringStorm: boolean;
  chainCount: number;
  maxChainLength: number;
  bossesDefeated: number;
  durationSec: number;
  endlessSurvivedSec: number;
  date: string; // ISO date
  seed: number;
  accuracy: number; // 0..1
}

export interface SaveData {
  version: number;
  settings: GameSettings;
  totalGames: number;
  totalShots: number;
  totalHits: number;
  totalMisses: number;
  totalPerfectHits: number;
  totalScore: number;
  bestScore: number;
  bestScoreMode: ModeId | null;
  xp: number;
  feathers: number;
  unlockedMaps: MapId[];
  unlockedAchievements: string[];
  statsByMode: Partial<Record<ModeId, { games: number; bestScore: number }>>;
  statsByMap: Partial<Record<MapId, { games: number; bestScore: number }>>;
  highscores: Array<{ score: number; mode: ModeId; map: MapId; date: string }>;
  dailyRecords: Record<string, number>; // YYYY-MM-DD -> best score
  dailyPlayed: Record<string, boolean>;
  lastPlayedDate: string | null;
  playedTutorial: boolean;
  hitGoldenTotal: number;
  bossesDefeatedTotal: number;
  chainReactionsTotal: number;
  maxChainLengthTotal: number;
  gamesWithoutMiss: number;
}