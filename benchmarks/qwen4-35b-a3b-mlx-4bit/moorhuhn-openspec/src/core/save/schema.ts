import { DEFAULT_KEY_BINDINGS, type KeyBindings } from '../input/keybindings';

export type Language = 'de' | 'en';
export type Quality = 'low' | 'medium' | 'high';

export interface Settings {
  language: Language;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  ambientVolume: number;
  quality: Quality;
  screenShake: number;
  particleDensity: number;
  crosshairSize: number;
  crosshairColor: string;
  colorblindMode: boolean;
  reducedMotion: boolean;
  reducedFlashes: boolean;
  /** High-contrast impact markers and outlined score popups. */
  highContrastHits: boolean;
  /** Rebindable gameplay keys as DOM `event.code` values. */
  keyBindings: KeyBindings;
}

export interface Stats {
  roundsPlayed: number;
  shotsFired: number;
  hits: number;
  perfectHits: number;
  misses: number;
  bestScore: number;
  totalScore: number;
  playtimeSeconds: number;
  targetHits: Record<string, number>;
  /** Maps played at least once; drives the map-tour badge. */
  mapsPlayed: string[];
}

/** Currently equipped cosmetic items (slice 17 renders them). */
export interface EquippedCosmetics {
  crosshair: string;
  hud: string;
  weaponSkin: string;
}

export interface Progress {
  xp: number;
  level: number;
  unlockedMaps: string[];
  unlockedModes: string[];
  unlockedCrosshairs: string[];
  badges: string[];
  achievements: string[];
  challengesCompleted: string[];
  /** In-game currency earned from play only; no real-money purchases. */
  feathers: number;
  /** Feather-purchased cosmetic ids (level unlocks are implicit). */
  purchasedCosmetics: string[];
  equipped: EquippedCosmetics;
}

export interface HighscoreEntry {
  score: number;
  date: string;
  accuracy: number;
}

export type Highscores = Record<string, HighscoreEntry[]>;
export type DailyRecords = Record<string, number>;

export interface SaveGame {
  version: number;
  settings: Settings;
  stats: Stats;
  progress: Progress;
  highscores: Highscores;
  daily: DailyRecords;
}

export function defaultSettings(): Settings {
  return {
    language: 'de',
    masterVolume: 0.8,
    musicVolume: 0.6,
    sfxVolume: 0.9,
    ambientVolume: 0.5,
    quality: 'high',
    screenShake: 0.7,
    particleDensity: 1,
    crosshairSize: 1,
    crosshairColor: '#f5e9c8',
    colorblindMode: false,
    reducedMotion: false,
    reducedFlashes: false,
    highContrastHits: true,
    keyBindings: { ...DEFAULT_KEY_BINDINGS },
  };
}

export const DEFAULT_SAVE_VERSION = 2;

export function defaultSave(): SaveGame {
  return {
    version: DEFAULT_SAVE_VERSION,
    settings: defaultSettings(),
    stats: {
      roundsPlayed: 0,
      shotsFired: 0,
      hits: 0,
      perfectHits: 0,
      misses: 0,
      bestScore: 0,
      totalScore: 0,
      playtimeSeconds: 0,
      targetHits: {},
      mapsPlayed: [],
    },
    progress: {
      xp: 0,
      level: 1,
      unlockedMaps: ['nebelmoor'],
      unlockedModes: ['classic'],
      unlockedCrosshairs: ['default'],
      badges: [],
      achievements: [],
      challengesCompleted: [],
      feathers: 0,
      purchasedCosmetics: [],
      equipped: { crosshair: 'default', hud: 'classic', weaponSkin: 'standard' },
    },
    highscores: {},
    daily: {},
  };
}