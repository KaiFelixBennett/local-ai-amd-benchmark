/**
 * Versioned savegame schema. Bump SAVE_VERSION and add a migration step in
 * migrations.ts whenever the persisted shape changes.
 */
import type { VolumeSettings } from '../audio/ids';
import type { BossId, Lang, MapId, ModeId, Rank } from '../game/types';

export const SAVE_VERSION = 3;

export type QualityLevel = 'low' | 'medium' | 'high';
export type ColorVisionMode = 'off' | 'deuteranopia' | 'protanopia' | 'tritanopia';
export type ActionId = 'fire' | 'reload' | 'pause' | 'panLeft' | 'panRight' | 'fullscreen' | 'debug';

export interface Settings {
  language: Lang | 'auto';
  volumes: VolumeSettings;
  quality: QualityLevel;
  screenshake: number;
  particles: number;
  crosshairSize: number;
  crosshairColor: string;
  colorVision: ColorVisionMode;
  highContrastHits: boolean;
  reducedMotion: boolean;
  reducedFlashes: boolean;
  keybinds: Record<ActionId, string[]>;
  edgePan: boolean;
  showGun: boolean;
  autoPause: boolean;
  gamepadSensitivity: number;
  /** Unlock every map and mode immediately (cosmetics still progress). */
  freePlay: boolean;
}

export interface ChallengeProgress {
  id: string;
  progress: number;
  done: boolean;
}

export interface Profile {
  xp: number;
  quills: number;
  ownedCosmetics: string[];
  equipped: { crosshair: string; hud: string; skin: string; badge: string | null };
  achievements: Record<string, number>;
  challenges: { active: ChallengeProgress[]; completedTotal: number; rotation: number };
  secrets: string[];
  hiddenFound: Record<MapId, string[]>;
  tutorialDone: boolean;
  seenIntro: boolean;
}

export interface Stats {
  roundsPlayed: number;
  totalScore: number;
  shots: number;
  hits: number;
  misses: number;
  perfects: number;
  bestCombo: number;
  bestStreak: number;
  playTimeSec: number;
  targetsByType: Record<string, number>;
  bossesDefeated: Partial<Record<BossId, number>>;
  chainsCompleted: Record<string, number>;
  eventsSeen: Record<string, number>;
  envHits: number;
  goldHits: number;
  pranks: number;
  fastestReactionMs: number | null;
  bestAccuracy: number;
  ranks: Partial<Record<Rank, number>>;
  roundsByMode: Partial<Record<ModeId, number>>;
  roundsByMap: Partial<Record<MapId, number>>;
}

export interface HighscoreEntry {
  score: number;
  rank: Rank;
  accuracy: number;
  bestCombo: number;
  date: string;
  map: MapId;
  mode: ModeId;
}

export interface DailyRecord {
  best: number;
  rank: Rank;
  attempts: number;
  map: MapId;
  modifier: string;
}

export interface SaveData {
  version: typeof SAVE_VERSION;
  createdAt: string;
  updatedAt: string;
  settings: Settings;
  profile: Profile;
  stats: Stats;
  /** Key: `${mode}:${map}` */
  highscores: Record<string, HighscoreEntry[]>;
  daily: Record<string, DailyRecord>;
}

export const DEFAULT_KEYBINDS: Record<ActionId, string[]> = {
  fire: ['Space'],
  reload: ['KeyR'],
  pause: ['Escape', 'KeyP'],
  panLeft: ['KeyA', 'ArrowLeft'],
  panRight: ['KeyD', 'ArrowRight'],
  fullscreen: ['KeyF'],
  debug: ['F3'],
};

export function defaultSettings(language: Lang | 'auto' = 'auto'): Settings {
  return {
    language,
    volumes: { master: 0.8, music: 0.6, sfx: 0.85, ambience: 0.6 },
    quality: 'high',
    screenshake: 0.7,
    particles: 1,
    crosshairSize: 1,
    crosshairColor: 'white',
    colorVision: 'off',
    highContrastHits: false,
    reducedMotion: false,
    reducedFlashes: false,
    keybinds: structuredCloneKeybinds(DEFAULT_KEYBINDS),
    edgePan: true,
    showGun: true,
    autoPause: true,
    gamepadSensitivity: 1,
    freePlay: false,
  };
}

export function structuredCloneKeybinds(src: Record<ActionId, string[]>): Record<ActionId, string[]> {
  const out = {} as Record<ActionId, string[]>;
  for (const key of Object.keys(src) as ActionId[]) out[key] = [...src[key]];
  return out;
}

export function defaultProfile(): Profile {
  return {
    xp: 0,
    quills: 0,
    ownedCosmetics: ['crosshair:classic', 'hud:moorwood', 'skin:oak'],
    equipped: { crosshair: 'classic', hud: 'moorwood', skin: 'oak', badge: null },
    achievements: {},
    challenges: { active: [], completedTotal: 0, rotation: 0 },
    secrets: [],
    hiddenFound: { nebelmoor: [], sturmklippen: [], mondbruch: [] },
    tutorialDone: false,
    seenIntro: false,
  };
}

export function defaultStats(): Stats {
  return {
    roundsPlayed: 0,
    totalScore: 0,
    shots: 0,
    hits: 0,
    misses: 0,
    perfects: 0,
    bestCombo: 0,
    bestStreak: 0,
    playTimeSec: 0,
    targetsByType: {},
    bossesDefeated: {},
    chainsCompleted: {},
    eventsSeen: {},
    envHits: 0,
    goldHits: 0,
    pranks: 0,
    fastestReactionMs: null,
    bestAccuracy: 0,
    ranks: {},
    roundsByMode: {},
    roundsByMap: {},
  };
}

export function defaultSave(now: Date = new Date()): SaveData {
  const iso = now.toISOString();
  return {
    version: SAVE_VERSION,
    createdAt: iso,
    updatedAt: iso,
    settings: defaultSettings(),
    profile: defaultProfile(),
    stats: defaultStats(),
    highscores: {},
    daily: {},
  };
}

export const highscoreKey = (mode: ModeId, map: MapId): string => `${mode}:${map}`;
