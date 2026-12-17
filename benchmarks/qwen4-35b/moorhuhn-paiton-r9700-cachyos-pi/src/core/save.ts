/**
 * Versioned save game with migrations. Everything lives in LocalStorage.
 * Loading is defensive: unknown/corrupt data falls back to defaults,
 * old versions are migrated step by step.
 */

import type { Rank } from "../logic/rank";
import { localDateKey } from "../logic/rng";

export const SAVE_KEY = "moorland-mayhem-save";
export const SAVE_VERSION = 3;

export type Quality = "low" | "medium" | "high";
export type LangPref = "auto" | "de" | "en";

export interface SettingsData {
  language: LangPref;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  ambientVolume: number;
  fullscreen: boolean;
  quality: Quality;
  screenshake: number;
  particles: number;
  crosshairSize: number;
  crosshairColor: string;
  colorblind: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  reducedFlashes: boolean;
  showDebug: boolean;
  reloadKey: string;
}

export interface ProgressData {
  xp: number;
  feathers: number;
  unlockedMaps: string[];
  unlockedModes: string[];
  unlockedCrosshairs: string[];
  unlockedSkins: string[];
  unlockedHudStyles: string[];
  equippedCrosshair: string;
  equippedSkin: string;
  equippedHud: string;
  achievements: Record<string, { progress: number; unlocked: boolean }>;
  tutorialDone: boolean;
  hiddenFound: Record<string, string[]>;
}

export interface StatsData {
  roundsPlayed: number;
  shots: number;
  hits: number;
  misses: number;
  perfect: number;
  bestCombo: number;
  bestScore: number;
  bestRank: Rank | null;
  playTimeSeconds: number;
  birdsHit: Record<string, number>;
  bossKills: number;
  chains: number;
  modeBest: Record<string, number>;
  dailyBest: Record<string, number>;
}

export interface SaveGame {
  version: number;
  settings: SettingsData;
  progress: ProgressData;
  stats: StatsData;
  /** Last tutorial seed used (daily determinism helper). */
  lastDaily: string;
}

export function defaultSettings(): SettingsData {
  return {
    language: "auto",
    masterVolume: 0.8,
    musicVolume: 0.6,
    sfxVolume: 0.9,
    ambientVolume: 0.5,
    fullscreen: false,
    quality: "high",
    screenshake: 1,
    particles: 1,
    crosshairSize: 1,
    crosshairColor: "amber",
    colorblind: false,
    highContrast: false,
    reducedMotion: false,
    reducedFlashes: false,
    showDebug: false,
    reloadKey: "KeyR",
  };
}

export function defaultProgress(): ProgressData {
  return {
    xp: 0,
    feathers: 0,
    unlockedMaps: ["nebelmoor"],
    unlockedModes: ["classic", "daily"],
    unlockedCrosshairs: ["amber"],
    unlockedSkins: ["walnut"],
    unlockedHudStyles: ["classic"],
    equippedCrosshair: "amber",
    equippedSkin: "walnut",
    equippedHud: "classic",
    achievements: {},
    tutorialDone: false,
    hiddenFound: {},
  };
}

export function defaultStats(): StatsData {
  return {
    roundsPlayed: 0,
    shots: 0,
    hits: 0,
    misses: 0,
    perfect: 0,
    bestCombo: 0,
    bestScore: 0,
    bestRank: null,
    playTimeSeconds: 0,
    birdsHit: {},
    bossKills: 0,
    chains: 0,
    modeBest: {},
    dailyBest: {},
  };
}

export function defaultSave(): SaveGame {
  return {
    version: SAVE_VERSION,
    settings: defaultSettings(),
    progress: defaultProgress(),
    stats: defaultStats(),
    lastDaily: "",
  };
}

/* ------------------------------------------------------------------ */
/* Migrations                                                          */
/* ------------------------------------------------------------------ */

type RawSave = Record<string, unknown>;

function isObj(v: unknown): v is RawSave {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** v1 -> v2: add stats block and achievements map. */
function migrateV1ToV2(raw: RawSave): RawSave {
  return {
    ...raw,
    version: 2,
    stats: defaultStats(),
    progress: { ...(isObj(raw.progress) ? raw.progress : {}), achievements: {} },
  };
}

/** v2 -> v3: daily records, feathers/cosmetics, tutorial flag, hidden finds. */
function migrateV2ToV3(raw: RawSave): RawSave {
  const progress = { ...defaultProgress(), ...(isObj(raw.progress) ? raw.progress : {}) };
  return {
    ...raw,
    version: 3,
    progress: {
      ...progress,
      feathers: typeof progress.feathers === "number" ? progress.feathers : 0,
      unlockedCrosshairs: progress.unlockedCrosshairs ?? ["amber"],
      unlockedSkins: progress.unlockedSkins ?? ["walnut"],
      unlockedHudStyles: progress.unlockedHudStyles ?? ["classic"],
      tutorialDone: Boolean(progress.tutorialDone),
      hiddenFound: progress.hiddenFound ?? {},
    },
    stats: { ...defaultStats(), ...(isObj(raw.stats) ? raw.stats : {}) },
  };
}

const MIGRATIONS: Record<number, (raw: RawSave) => RawSave> = {
  1: migrateV1ToV2,
  2: migrateV2ToV3,
};

/** Migrate any raw object up to SAVE_VERSION. Returns null if unusable. */
export function migrate(raw: unknown): SaveGame | null {
  if (!isObj(raw)) return null;
  const version = typeof raw.version === "number" ? raw.version : 1;
  if (version > SAVE_VERSION) return null; // newer than we know — refuse
  let current: RawSave = raw;
  for (let v = version; v < SAVE_VERSION; v++) {
    const step = MIGRATIONS[v];
    if (!step) return null;
    current = step(current);
  }
  const save = defaultSave();
  save.settings = { ...save.settings, ...(isObj(current.settings) ? current.settings : {}) };
  save.progress = { ...save.progress, ...(isObj(current.progress) ? current.progress : {}) };
  save.stats = { ...save.stats, ...(isObj(current.stats) ? current.stats : {}) };
  save.version = SAVE_VERSION;
  return save;
}

/* ------------------------------------------------------------------ */
/* Persistence                                                         */
/* ------------------------------------------------------------------ */

export function loadSave(): SaveGame {
  try {
    const rawStr = localStorage.getItem(SAVE_KEY);
    if (!rawStr) return defaultSave();
    const migrated = migrate(JSON.parse(rawStr));
    return migrated ?? defaultSave();
  } catch {
    return defaultSave();
  }
}

export function persistSave(save: SaveGame): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Storage full/blocked — the game keeps running in-memory.
  }
}

export function resetSave(): SaveGame {
  const fresh = defaultSave();
  persistSave(fresh);
  return fresh;
}

/* ------------------------------------------------------------------ */
/* Progression helpers                                                 */
/* ------------------------------------------------------------------ */

/** XP needed to reach level n+1 from level n. Quadratic curve. */
export function xpForLevel(level: number): number {
  return Math.round(100 * level * (1 + 0.35 * (level - 1)));
}

export function levelFromXp(xp: number): number {
  let level = 1;
  let remaining = xp;
  while (remaining >= xpForLevel(level) && level < 99) {
    remaining -= xpForLevel(level);
    level += 1;
  }
  return level;
}

export function xpIntoLevel(xp: number): { level: number; into: number; need: number } {
  let level = 1;
  let remaining = xp;
  while (remaining >= xpForLevel(level) && level < 99) {
    remaining -= xpForLevel(level);
    level += 1;
  }
  return { level, into: remaining, need: xpForLevel(level) };
}

/** Today's daily challenge seed key. */
export function todayKey(): string {
  return localDateKey();
}