/**
 * Versioned savegame with migrations.
 *
 * The save lives in LocalStorage as JSON. Every load runs the raw payload
 * through `migrateSave()`, which (a) deep-fills missing fields from the
 * defaults and (b) applies the version migration chain. Corrupt or unknown
 * payloads fall back to a fresh save instead of crashing the game.
 *
 * The storage adapter is injected so the whole module is unit-testable with a
 * fake in-memory storage.
 */

import type {
  CrosshairId,
  HudSkinId,
  Lang,
  MapId,
  ModeId,
  QualityLevel,
  WeaponSkinId,
} from '../core/types';
import { SAVE_KEY, SAVE_VERSION } from '../config/balance';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

// ------------------------------------------------------------------ settings

export interface Settings {
  language: Lang;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  ambientVolume: number;
  fullscreen: boolean;
  quality: QualityLevel;
  /** 0..1.5 */
  screenshake: number;
  /** 0..1.5 */
  particleDensity: number;
  /** 0.6..1.8 */
  crosshairSize: number;
  crosshairColor: string;
  crosshairId: CrosshairId;
  hudSkin: HudSkinId;
  weaponSkin: WeaponSkinId;
  redGreenMode: boolean;
  highContrastHits: boolean;
  reducedMotion: boolean;
  reducedFlashes: boolean;
  keyReload: string;
  keyPause: string;
  keyFullscreen: string;
  keyDebug: string;
}

export function defaultSettings(language: Lang = 'de'): Settings {
  return {
    language,
    masterVolume: 0.8,
    musicVolume: 0.6,
    sfxVolume: 0.9,
    ambientVolume: 0.7,
    fullscreen: false,
    quality: 'high',
    screenshake: 1,
    particleDensity: 1,
    crosshairSize: 1,
    crosshairColor: '#ffdd55',
    crosshairId: 'classic',
    hudSkin: 'standard',
    weaponSkin: 'standard',
    redGreenMode: false,
    highContrastHits: false,
    reducedMotion: false,
    reducedFlashes: false,
    keyReload: 'KeyR',
    keyPause: 'Escape',
    keyFullscreen: 'KeyF',
    keyDebug: 'F3',
  };
}

// --------------------------------------------------------------------- stats

export interface Stats {
  roundsPlayed: number;
  totalShots: number;
  totalHits: number;
  totalMisses: number;
  totalPerfect: number;
  totalScore: number;
  bestScore: number;
  maxComboEver: number;
  playtimeMs: number;
  dailyPlayed: number;
  dailyStreak: number;
  lastDailyKey: string | null;
  bossesDefeated: Record<string, number>;
  mapsPlayed: MapId[];
  modesPlayed: ModeId[];
  secretsFound: MapId[];
  decoyHits: number;
  chainsTriggered: number;
  maxChainStages: number;
  goldHitsEver: number;
  stormGoldHits: number;
  swarmFullKills: number;
  zenRounds: number;
  endlessBestMs: number;
  blitzBest: number;
  precisionBestAccuracy: number;
  featherstormSurvived: number;
  targetsHit: Record<string, number>;
}

export function defaultStats(): Stats {
  return {
    roundsPlayed: 0,
    totalShots: 0,
    totalHits: 0,
    totalMisses: 0,
    totalPerfect: 0,
    totalScore: 0,
    bestScore: 0,
    maxComboEver: 0,
    playtimeMs: 0,
    dailyPlayed: 0,
    dailyStreak: 0,
    lastDailyKey: null,
    bossesDefeated: {},
    mapsPlayed: [],
    modesPlayed: [],
    secretsFound: [],
    decoyHits: 0,
    chainsTriggered: 0,
    maxChainStages: 0,
    goldHitsEver: 0,
    stormGoldHits: 0,
    swarmFullKills: 0,
    zenRounds: 0,
    endlessBestMs: 0,
    blitzBest: 0,
    precisionBestAccuracy: 0,
    featherstormSurvived: 0,
    targetsHit: {},
  };
}

// ----------------------------------------------------------------- progress

export interface Progress {
  /** Total XP ever earned (source of truth for the level). */
  xp: number;
  /** Cached derived level; recomputed from xp on every load. */
  level: number;
  badges: string[];
}

export function defaultProgress(): Progress {
  return { xp: 0, level: 1, badges: [] };
}

// --------------------------------------------------------------- highscores

export interface HighscoreEntry {
  modeId: ModeId;
  mapId: MapId;
  score: number;
  rank: string;
  accuracy: number;
  dateKey: string;
  seed: number;
}

export interface DailyRecord {
  key: string;
  seed: number;
  best: number;
  rank: string;
  played: number;
}

// ------------------------------------------------------------------- save

export interface Cosmetics {
  crosshair: CrosshairId;
  hud: HudSkinId;
  weaponSkin: WeaponSkinId;
}

export interface SaveData {
  version: number;
  settings: Settings;
  stats: Stats;
  progress: Progress;
  highscores: HighscoreEntry[];
  daily: DailyRecord | null;
  achievements: Record<string, { unlocked: boolean; unlockedAt: string | null }>;
  challenges: Record<string, { progress: number; completed: boolean }>;
  cosmetics: Cosmetics;
  tutorialDone: boolean;
}

export function defaultSave(language: Lang = 'de'): SaveData {
  return {
    version: SAVE_VERSION,
    settings: defaultSettings(language),
    stats: defaultStats(),
    progress: defaultProgress(),
    highscores: [],
    daily: null,
    achievements: {},
    challenges: {},
    cosmetics: { crosshair: 'classic', hud: 'standard', weaponSkin: 'standard' },
    tutorialDone: false,
  };
}

// -------------------------------------------------------------- migrations

interface Migration {
  from: number;
  to: number;
  migrate(data: Record<string, unknown>): Record<string, unknown>;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Deep-fill missing keys from `defaults`; existing values win. */
function fillDefaults<T>(raw: unknown, defaults: T): T {
  if (isRecord(defaults)) {
    const out: Record<string, unknown> = isRecord(raw) ? { ...raw } : {};
    for (const key of Object.keys(defaults)) {
      const def = (defaults as Record<string, unknown>)[key];
      out[key] = fillDefaults(out[key], def);
    }
    return out as T;
  }
  if (raw === undefined || raw === null) return defaults;
  if (typeof raw !== typeof defaults) return defaults;
  return raw as T;
}

export const MIGRATIONS: Migration[] = [
  {
    // v1 → v2: renamed stat fields, added achievements/challenges/cosmetics.
    from: 1,
    to: 2,
    migrate(data) {
      const stats = isRecord(data['stats']) ? { ...data['stats'] } : {};
      if (typeof stats['rounds'] === 'number' && stats['roundsPlayed'] === undefined) {
        stats['roundsPlayed'] = stats['rounds'];
      }
      if (typeof stats['score'] === 'number' && stats['totalScore'] === undefined) {
        stats['totalScore'] = stats['score'];
      }
      if (typeof stats['best'] === 'number' && stats['bestScore'] === undefined) {
        stats['bestScore'] = stats['best'];
      }
      delete stats['rounds'];
      delete stats['score'];
      delete stats['best'];
      data['stats'] = stats;
      if (data['achievements'] === undefined) data['achievements'] = {};
      if (data['challenges'] === undefined) data['challenges'] = {};
      if (data['cosmetics'] === undefined) {
        data['cosmetics'] = { crosshair: 'classic', hud: 'standard', weaponSkin: 'standard' };
      }
      data['version'] = 2;
      return data;
    },
  },
  {
    // v2 → v3: daily challenge record, tutorial flag, settings completeness.
    from: 2,
    to: 3,
    migrate(data) {
      if (data['daily'] === undefined) data['daily'] = null;
      if (data['tutorialDone'] === undefined) data['tutorialDone'] = false;
      data['version'] = 3;
      return data;
    },
  },
];

/**
 * Migrate an arbitrary raw payload (from LocalStorage) into a valid SaveData.
 * Unknown/corrupt input yields a fresh save.
 */
export function migrateSave(raw: unknown, language: Lang = 'de'): SaveData {
  if (!isRecord(raw)) return defaultSave(language);

  let data: Record<string, unknown> = { ...raw };
  const version = typeof data['version'] === 'number' ? (data['version'] as number) : 1;

  let current = version;
  let guard = 0;
  while (current < SAVE_VERSION && guard < 32) {
    const migration = MIGRATIONS.find((m) => m.from === current);
    if (!migration) break;
    data = migration.migrate(data);
    current = migration.to;
    guard += 1;
  }

  // Deep-fill everything that is still missing.
  const defaults = defaultSave(language);
  const filled = fillDefaults(data, defaults as unknown as Record<string, unknown>);
  const save = filled as unknown as SaveData;
  save.version = SAVE_VERSION;

  // Sanity clamps.
  const s = save.settings;
  s.masterVolume = clamp01(s.masterVolume);
  s.musicVolume = clamp01(s.musicVolume);
  s.sfxVolume = clamp01(s.sfxVolume);
  s.ambientVolume = clamp01(s.ambientVolume);
  s.screenshake = clampRange(s.screenshake, 0, 1.5);
  s.particleDensity = clampRange(s.particleDensity, 0, 1.5);
  s.crosshairSize = clampRange(s.crosshairSize, 0.6, 1.8);
  if (save.progress.xp < 0 || !Number.isFinite(save.progress.xp)) save.progress.xp = 0;

  return save;
}

function clamp01(v: number): number {
  return clampRange(v, 0, 1);
}

function clampRange(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return v < lo ? lo : v > hi ? hi : v;
}

export function serializeSave(data: SaveData): string {
  return JSON.stringify(data);
}

export class SaveSystem {
  constructor(
    private readonly storage: StorageLike,
    private readonly key: string = SAVE_KEY,
    private readonly language: Lang = 'de',
  ) {}

  load(): SaveData {
    let raw: unknown = null;
    try {
      const text = this.storage.getItem(this.key);
      if (text !== null && text !== '') raw = JSON.parse(text);
    } catch {
      raw = null;
    }
    return migrateSave(raw, this.language);
  }

  save(data: SaveData): void {
    try {
      this.storage.setItem(this.key, serializeSave(data));
    } catch {
      // Storage full or unavailable — the game keeps running in-memory.
    }
  }

  reset(): void {
    try {
      this.storage.removeItem(this.key);
    } catch {
      // ignore
    }
  }
}