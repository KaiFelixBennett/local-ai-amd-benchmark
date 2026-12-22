/**
 * Global application state: savegame persistence, settings access, pending
 * round configuration (mode/map/seed). The only place that touches localStorage.
 */

import {
  migrateSave,
  SAVE_KEY,
  DEFAULT_SETTINGS,
  DEFAULT_PROGRESS,
  type SaveV3,
  type HighscoreEntry,
} from '../logic/save';
import { resolveLanguage, translate, type Lang } from '../logic/i18n';
import type { SettingsV3 } from '../logic/save';

export interface AppState {
  save: SaveV3;
  lang: Lang;
  t: (key: string, params?: Record<string, string | number>) => string;
}

const listeners = new Set<() => void>();

export function loadSave(): SaveV3 {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : null;
    return migrateSave(parsed);
  } catch {
    return {
      version: 3,
      settings: structuredClone(DEFAULT_SETTINGS),
      progress: structuredClone(DEFAULT_PROGRESS),
      highscores: {},
    };
  }
}

export function persistSave(save: SaveV3): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    /* storage full/blocked — keep in memory */
  }
  listeners.forEach((l) => l());
}

export function refreshLang(save: SaveV3): Lang {
  const browser = typeof navigator !== 'undefined' ? [navigator.language ?? 'de'] : ['de'];
  return resolveLanguage(save.settings.language, browser);
}

export function changeSetting<K extends keyof SettingsV3>(key: K, value: SettingsV3[K]): void {
  STATE.save.settings[key] = value;
  persistSave(STATE.save);
}

export const STATE: AppState = {
  save: loadSave(),
  lang: 'de',
  t: (key, params) => translate(STATE.lang, key, params),
};

STATE.lang = refreshLang(STATE.save);

export function onStateChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function recordHighscore(entry: HighscoreEntry): void {
  const list = (STATE.save.highscores[entry.mode] ??= []);
  list.push(entry);
  list.sort((a, b) => b.score - a.score);
  STATE.save.highscores[entry.mode] = list.slice(0, 10);
  persistSave(STATE.save);
}

/** Pending round config chosen via the menus. */
export interface PendingRound {
  mode: string;
  map: string;
  seed: string | null; // null = random
}

export const pendingRound: PendingRound = { mode: 'classic', map: 'nebelfenn', seed: null };
