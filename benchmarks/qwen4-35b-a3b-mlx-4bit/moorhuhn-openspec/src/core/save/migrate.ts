import { normalizeKeyBindings } from '../input/keybindings';
import {
  defaultSave,
  type Language,
  type Progress,
  type Quality,
  type SaveGame,
  type Settings,
  type Stats,
} from './schema';

export const CURRENT_SAVE_VERSION = 2;

type RawSave = Record<string, unknown>;

function isRecord(value: unknown): value is RawSave {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const isNumber = (v: unknown): v is number => typeof v === 'number';
const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean';
const isString = (v: unknown): v is string => typeof v === 'string';
const isLanguage = (v: unknown): v is Language => v === 'de' || v === 'en';
const isQuality = (v: unknown): v is Quality => v === 'low' || v === 'medium' || v === 'high';

function assign<K extends keyof Settings>(
  out: Settings,
  key: K,
  value: unknown,
  guard: (v: unknown) => v is Settings[K],
): void {
  if (guard(value)) out[key] = value;
}

function mergeSettings(base: Settings, patch: unknown): Settings {
  if (!isRecord(patch)) return base;
  const out: Settings = { ...base };
  assign(out, 'language', patch['language'], isLanguage);
  assign(out, 'masterVolume', patch['masterVolume'], isNumber);
  assign(out, 'musicVolume', patch['musicVolume'], isNumber);
  assign(out, 'sfxVolume', patch['sfxVolume'], isNumber);
  assign(out, 'ambientVolume', patch['ambientVolume'], isNumber);
  assign(out, 'quality', patch['quality'], isQuality);
  assign(out, 'screenShake', patch['screenShake'], isNumber);
  assign(out, 'particleDensity', patch['particleDensity'], isNumber);
  assign(out, 'crosshairSize', patch['crosshairSize'], isNumber);
  assign(out, 'crosshairColor', patch['crosshairColor'], isString);
  assign(out, 'colorblindMode', patch['colorblindMode'], isBoolean);
  assign(out, 'reducedMotion', patch['reducedMotion'], isBoolean);
  assign(out, 'reducedFlashes', patch['reducedFlashes'], isBoolean);
  assign(out, 'highContrastHits', patch['highContrastHits'], isBoolean);
  // Per-field validation inside normalizeKeyBindings; never rejects the save.
  out.keyBindings = normalizeKeyBindings(patch['keyBindings']);
  return out;
}

const statNumberKeys = [
  'roundsPlayed',
  'shotsFired',
  'hits',
  'perfectHits',
  'misses',
  'bestScore',
  'totalScore',
  'playtimeSeconds',
] as const;

const progressNumberKeys = ['xp', 'level', 'feathers'] as const;
const progressListKeys = [
  'unlockedMaps',
  'unlockedModes',
  'unlockedCrosshairs',
  'badges',
  'achievements',
  'challengesCompleted',
  'purchasedCosmetics',
] as const;

function mergeStats(base: Stats, patch: unknown): Stats {
  const out: Stats = { ...base, targetHits: { ...base.targetHits }, mapsPlayed: [...base.mapsPlayed] };
  if (!isRecord(patch)) return out;
  for (const key of statNumberKeys) {
    const value = patch[key];
    if (isNumber(value)) out[key] = value;
  }
  if (isRecord(patch['targetHits'])) {
    for (const [id, value] of Object.entries(patch['targetHits'])) {
      if (isNumber(value)) out.targetHits[id] = value;
    }
  }
  if (Array.isArray(patch['mapsPlayed'])) {
    out.mapsPlayed = patch['mapsPlayed'].filter(isString);
  }
  return out;
}

function mergeProgress(base: Progress, patch: unknown): Progress {
  const out: Progress = {
    ...base,
    unlockedMaps: [...base.unlockedMaps],
    unlockedModes: [...base.unlockedModes],
    unlockedCrosshairs: [...base.unlockedCrosshairs],
    badges: [...base.badges],
    achievements: [...base.achievements],
    challengesCompleted: [...base.challengesCompleted],
    purchasedCosmetics: [...base.purchasedCosmetics],
    equipped: { ...base.equipped },
  };
  if (!isRecord(patch)) return out;
  for (const key of progressNumberKeys) {
    const value = patch[key];
    if (isNumber(value)) out[key] = value;
  }
  for (const key of progressListKeys) {
    const value = patch[key];
    if (Array.isArray(value)) out[key] = value.filter(isString);
  }
  if (isRecord(patch['equipped'])) {
    const equipped = patch['equipped'];
    if (isString(equipped['crosshair'])) out.equipped.crosshair = equipped['crosshair'];
    if (isString(equipped['hud'])) out.equipped.hud = equipped['hud'];
    if (isString(equipped['weaponSkin'])) out.equipped.weaponSkin = equipped['weaponSkin'];
  }
  return out;
}

/** v0 had no version field and a flat `{ volume }`-style settings blob. */
function migrateV0ToV1(raw: RawSave): SaveGame {
  const base = defaultSave();
  const legacy = isRecord(raw['settings']) ? raw['settings'] : {};
  const volume = isNumber(legacy['volume']) ? legacy['volume'] : base.settings.masterVolume;
  const settings = mergeSettings(base.settings, {
    ...legacy,
    masterVolume: volume,
    language: legacy['lang'] === 'en' ? 'en' : 'de',
  });
  // Transient v1 marker; the forward-migration loop then runs v1 -> v2.
  return { ...base, version: 1, settings };
}

/** v1 lacked feathers, purchasedCosmetics, equipped, and mapsPlayed. */
function migrateV1ToV2(raw: RawSave): SaveGame {
  const base = defaultSave();
  return {
    ...base,
    version: 2,
    settings: mergeSettings(base.settings, raw['settings']),
    stats: mergeStats(base.stats, raw['stats']),
    progress: mergeProgress(base.progress, raw['progress']),
    highscores: isRecord(raw['highscores']) ? (raw['highscores'] as SaveGame['highscores']) : {},
    daily: isRecord(raw['daily']) ? (raw['daily'] as SaveGame['daily']) : {},
  };
}

const migrations: Record<number, (raw: RawSave) => SaveGame> = {
  0: migrateV0ToV1,
  1: migrateV1ToV2,
};

/**
 * Migrate a raw parsed save to the current version.
 * Returns null when the input is unusable or from a future version.
 */
export function migrate(raw: unknown): SaveGame | null {
  if (!isRecord(raw)) return null;

  const version = isNumber(raw['version']) ? raw['version'] : 0;
  if (version > CURRENT_SAVE_VERSION) return null;

  let save: SaveGame;
  if (version === CURRENT_SAVE_VERSION) {
    const base = defaultSave();
    save = {
      ...base,
      settings: mergeSettings(base.settings, raw['settings']),
      stats: mergeStats(base.stats, raw['stats']),
      progress: mergeProgress(base.progress, raw['progress']),
      highscores: isRecord(raw['highscores']) ? (raw['highscores'] as SaveGame['highscores']) : {},
      daily: isRecord(raw['daily']) ? (raw['daily'] as SaveGame['daily']) : {},
    };
  } else {
    const migrateStep = migrations[version];
    if (!migrateStep) return null;
    save = migrateStep(raw);
  }

  // Forward-migrate through the chain (future schema versions add steps).
  while (save.version < CURRENT_SAVE_VERSION) {
    const step = migrations[save.version];
    if (!step) return null;
    save = step(save as unknown as RawSave);
  }
  return save;
}