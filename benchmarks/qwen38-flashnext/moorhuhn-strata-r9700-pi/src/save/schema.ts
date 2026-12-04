/** Savegame schema (versioned) plus sane defaults. */

import type { GameModeId, Lang, MapId, QualityTier } from '../core/types';
import { detectLang } from '../i18n';

export const SAVE_VERSION = 3;
export const STORAGE_KEY = 'mmf_save_v3';

export type ColorblindMode = 'off' | 'deuteranopia' | 'protanopia' | 'tritanopia';

export interface SettingsSave {
  lang: Lang;
  master: number;
  music: number;
  sfx: number;
  ambient: number;
  quality: QualityTier;
  /** 0 = off, 1 = full */
  screenShake: number;
  particleDensity: number;
  crosshairSize: number;
  crosshairColor: string;
  crosshairStyle: string;
  hudSkin: string;
  weaponSkin: string;
  colorblind: ColorblindMode;
  highContrast: boolean;
  reducedMotion: boolean;
  reducedFlash: boolean;
  showFps: boolean;
  gamepadEnabled: boolean;
}

export interface ProgressSave {
  xp: number;
  level: number;
  coins: number;
  ownedCosmetics: string[];
  equippedCrosshair: string;
  equippedHudSkin: string;
  equippedWeaponSkin: string;
  tutorialSeen: boolean;
  seenTargets: string[];
}

export interface ModeStat {
  rounds: number;
  bestScore: number;
  totalScore: number;
}

export interface StatsSave {
  roundsPlayed: number;
  totalShots: number;
  totalHits: number;
  totalMisses: number;
  totalScore: number;
  totalPerfect: number;
  bestScore: number;
  bestCombo: number;
  bestMultiplier: number;
  timePlayedSec: number;
  bossKills: number;
  chainsCompleted: number;
  secretChainsFound: string[];
  envHits: number;
  eventsSeen: number;
  secretsFoundByMap: Record<string, string[]>;
  targetsHitById: Record<string, number>;
  perMode: Record<string, ModeStat>;
  perMap: Record<string, ModeStat>;
  noMissRounds: number;
  multikillBest: number;
  longestStreak: number;
  dailyCompletions: number;
}

export interface HighscoreEntry {
  id: string;
  score: number;
  mode: GameModeId;
  map: MapId;
  rank: string;
  dateISO: string;
  seed: number;
  accuracy: number;
  maxCombo: number;
}

export interface DailyRecord {
  dateKey: string;
  seed: number;
  bestScore: number;
  rank: string;
  attempts: number;
  completedISO: string | null;
}

export interface GoalsSave {
  challengesCompleted: Record<string, string>;
  achievementsUnlocked: string[];
  seenIntro: boolean;
}

export interface SaveGame {
  version: number;
  settings: SettingsSave;
  progress: ProgressSave;
  stats: StatsSave;
  highscores: HighscoreEntry[];
  daily: DailyRecord;
  goals: GoalsSave;
  updatedAt: string;
}

export function defaultSettings(): SettingsSave {
  return {
    lang: detectLang(null),
    master: 0.8,
    music: 0.7,
    sfx: 0.9,
    ambient: 0.55,
    quality: 'high',
    screenShake: 0.75,
    particleDensity: 1,
    crosshairSize: 1,
    crosshairColor: 'bone',
    crosshairStyle: 'crosshair.ring',
    hudSkin: 'hud.classic',
    weaponSkin: 'weapon.moorland',
    colorblind: 'off',
    highContrast: false,
    reducedMotion: false,
    reducedFlash: false,
    showFps: false,
    gamepadEnabled: true,
  };
}

export function defaultProgress(): ProgressSave {
  return {
    xp: 0,
    level: 1,
    coins: 0,
    ownedCosmetics: ['crosshair.ring', 'hud.classic', 'weapon.moorland'],
    equippedCrosshair: 'crosshair.ring',
    equippedHudSkin: 'hud.classic',
    equippedWeaponSkin: 'weapon.moorland',
    tutorialSeen: false,
    seenTargets: [],
  };
}

export function defaultStats(): StatsSave {
  return {
    roundsPlayed: 0,
    totalShots: 0,
    totalHits: 0,
    totalMisses: 0,
    totalScore: 0,
    totalPerfect: 0,
    bestScore: 0,
    bestCombo: 0,
    bestMultiplier: 1,
    timePlayedSec: 0,
    bossKills: 0,
    chainsCompleted: 0,
    secretChainsFound: [],
    envHits: 0,
    eventsSeen: 0,
    secretsFoundByMap: {},
    targetsHitById: {},
    perMode: {},
    perMap: {},
    noMissRounds: 0,
    multikillBest: 0,
    longestStreak: 0,
    dailyCompletions: 0,
  };
}

export function defaultDaily(dateKey: string, seed: number): DailyRecord {
  return {
    dateKey,
    seed,
    bestScore: 0,
    rank: 'D',
    attempts: 0,
    completedISO: null,
  };
}

export function defaultGoals(): GoalsSave {
  return { challengesCompleted: {}, achievementsUnlocked: [], seenIntro: false };
}

export function defaultSave(dateKey: string, seed: number): SaveGame {
  return {
    version: SAVE_VERSION,
    settings: defaultSettings(),
    progress: defaultProgress(),
    stats: defaultStats(),
    highscores: [],
    daily: defaultDaily(dateKey, seed),
    goals: defaultGoals(),
    updatedAt: new Date().toISOString(),
  };
}
