/**
 * Savegame: versioned schema + migration. All persistence is local-only.
 */
import { DEFAULT_SETTINGS } from './config';
import type { Language } from './types';
import { clampSettings, type Settings } from './settings';
import type { ModeId, MapId, RankId } from './types';

export const SAVE_KEY = 'moorland-mayhem-featherstorm:v1';
export const SAVE_VERSION = 2;

export interface DailyRecord {
  score: number;
  rank: RankId;
  perfectHits: number;
  accuracy: number;
  seed: number;
}

export interface ModeBest {
  score: number;
  rank: RankId;
  map: MapId;
  date: string;
}

export interface StatsTotals {
  runs: number;
  shots: number;
  hits: number;
  perfectHits: number;
  misses: number;
  kills: number;
  chainsFired: number;
  chainStations: number;
  collectiblesFound: number;
  bossesKilled: number;
  multikills: number;
  perfectStreaks: number;
  warmsCompleted: number;
  goldHits: number;
  stormGoldHits: number;
  level: number;
  bestCombo: number;
  bestStreak: number;
  totalXp: number;
  perfectRuns: number;
  noMissRuns: number;
  highAccuracyRuns: number;
  eventBonuses: number;
  dailyPlayed: number;
}

export interface SaveData {
  version: number;
  settings: Settings;
  totalXp: number;
  stats: StatsTotals;
  achievements: Record<string, boolean>; // id -> unlocked
  challenges: Record<string, number>; // id -> best progress (completed=1)
  modeBest: Partial<Record<ModeId, ModeBest>>;
  daily: Record<string, DailyRecord>; // key: YYYY-MM-DD
  tutorialDone: boolean;
  lastRunAt: string | null;
}

export function emptyStats(): StatsTotals {
  return {
    runs: 0,
    shots: 0,
    hits: 0,
    perfectHits: 0,
    misses: 0,
    kills: 0,
    chainsFired: 0,
    chainStations: 0,
    collectiblesFound: 0,
    bossesKilled: 0,
    multikills: 0,
    perfectStreaks: 0,
    warmsCompleted: 0,
    goldHits: 0,
    stormGoldHits: 0,
    level: 1,
    bestCombo: 0,
    bestStreak: 0,
    totalXp: 0,
    perfectRuns: 0,
    noMissRuns: 0,
    highAccuracyRuns: 0,
    eventBonuses: 0,
    dailyPlayed: 0,
  };
}

export function emptySave(): SaveData {
  return {
    version: SAVE_VERSION,
    settings: { ...DEFAULT_SETTINGS },
    totalXp: 0,
    stats: emptyStats(),
    achievements: {},
    challenges: {},
    modeBest: {},
    daily: {},
    tutorialDone: false,
    lastRunAt: null,
  };
}

/** Migrate any older shape into the current schema. */
export function migrateSave(raw: Record<string, unknown>): SaveData {
  const version = typeof raw['version'] === 'number' ? (raw['version'] as number) : 1;
  const base = emptySave();

  // v1 -> v2: settings were partially flat; clamp & keep. Others identical.
  if (version < 2) {
    // old v1 might have had settings nested or flat; clamp handles both
    const flat = (raw['settings'] ?? raw) as Record<string, unknown>;
    base.settings = clampSettings(flat);
  }
  if (version >= 2 && raw['settings']) {
    base.settings = clampSettings(raw['settings']);
  }

  if (typeof raw['totalXp'] === 'number') base.totalXp = raw['totalXp'] as number;
  if (typeof raw['tutorialDone'] === 'boolean') base.tutorialDone = raw['tutorialDone'] as boolean;
  if (typeof raw['lastRunAt'] === 'string') base.lastRunAt = raw['lastRunAt'] as string;

  if (raw['stats'] && typeof raw['stats'] === 'object') {
    base.stats = { ...emptyStats(), ...(raw['stats'] as Partial<StatsTotals>) };
  }
  if (raw['achievements'] && typeof raw['achievements'] === 'object') {
    base.achievements = { ...(raw['achievements'] as Record<string, boolean>) };
  }
  if (raw['challenges'] && typeof raw['challenges'] === 'object') {
    base.challenges = { ...(raw['challenges'] as Record<string, number>) };
  }
  if (raw['modeBest'] && typeof raw['modeBest'] === 'object') {
    base.modeBest = { ...(raw['modeBest'] as Partial<Record<ModeId, ModeBest>>) };
  }
  if (raw['daily'] && typeof raw['daily'] === 'object') {
    base.daily = { ...(raw['daily'] as Record<string, DailyRecord>) };
  }

  base.version = SAVE_VERSION;
  return base;
}

export function loadSave(rawText: string | null): SaveData {
  if (!rawText) return emptySave();
  try {
    const raw = JSON.parse(rawText) as Record<string, unknown>;
    if (!raw || typeof raw !== 'object') return emptySave();
    return migrateSave(raw);
  } catch {
    return emptySave();
  }
}

export function serializeSave(save: SaveData): string {
  return JSON.stringify({ ...save, version: SAVE_VERSION });
}

export function languageFromBrowser(navLang: string): Language {
  const l = navLang.toLowerCase();
  if (l.startsWith('en')) return 'en';
  return 'de'; // default: German fallback
}

export function resolveLanguage(setting: 'auto' | Language, navLang: string): Language {
  if (setting === 'auto') return languageFromBrowser(navLang);
  return setting;
}
