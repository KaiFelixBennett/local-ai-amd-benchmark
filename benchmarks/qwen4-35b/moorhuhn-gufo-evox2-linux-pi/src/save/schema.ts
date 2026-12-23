/** Versioned savegame schema and defaults. */
import type { SaveData, Settings } from '../core/types';

export const SAVE_KEY = 'moorland-mayhem-save';
export const SAVE_VERSION = 2;

export function defaultSettings(): Settings {
  let language: Settings['language'] = 'de';
  try {
    if (typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('en')) {
      language = 'en';
    }
  } catch {
    // no navigator (tests / SSR) → German fallback
  }
  return {
    masterVolume: 0.8,
    musicVolume: 0.55,
    sfxVolume: 0.9,
    ambienceVolume: 0.65,
    fullscreen: false,
    quality: 'high',
    shakeIntensity: 1,
    particleDensity: 1,
    crosshairSize: 1,
    crosshairColor: '#ffd75e',
    crosshairSkin: 'dot',
    hudTheme: 'classic',
    weaponSkin: 'walnut',
    colorBlindMode: false,
    highContrastPopups: false,
    reducedMotion: false,
    reducedFlashes: false,
    showHitboxes: false,
    language,
    reloadKey: 'KeyR',
    pauseKey: 'Escape',
  };
}

export function defaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    settings: defaultSettings(),
    profile: {
      xp: 0,
      level: 1,
      feathers: 0,
      createdAt: Date.now(),
      tutorialDone: false,
    },
    stats: {
      roundsPlayed: 0,
      totalShots: 0,
      totalHits: 0,
      totalPerfect: 0,
      totalScore: 0,
      bestScore: 0,
      totalFeathers: 0,
      totalPlayMs: 0,
      bossesDefeated: 0,
      chainsCompleted: 0,
      roundsWithAccuracy80: 0,
      decoysHit: 0,
      totalDistanceTraveledPx: 0,
      secretsFound: [],
    },
    highscores: {},
    dailyBests: {},
    achievements: {},
    cosmetics: {
      unlockedCrosshairs: ['dot'],
      unlockedHudThemes: ['classic'],
      unlockedWeaponSkins: ['walnut'],
    },
    roundHistory: [],
  };
}

/** Migrate an arbitrary stored payload to the current version. */
export function migrateSave(raw: unknown): SaveData | null {
  if (raw === null || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  const version = typeof data.version === 'number' ? data.version : 1;

  const base = defaultSave();

  if (version < 1) return null; // unrecoverable

  const save: SaveData = {
    ...base,
    ...(data as Partial<SaveData>),
    version: SAVE_VERSION,
  };

  // stats: always merge with defaults and guarantee required fields
  const stats = { ...base.stats, ...((data.stats as object) ?? {}) };
  if (!Array.isArray(stats.secretsFound)) stats.secretsFound = [];
  save.stats = stats;

  // sanitize: merge defaults for missing/nested fields
  save.settings = { ...defaultSettings(), ...((data.settings as object) ?? {}) };
  if (save.settings.language !== 'de' && save.settings.language !== 'en') {
    save.settings.language = defaultSettings().language;
  }
  save.profile = { ...base.profile, ...((data.profile as object) ?? {}) };
  const isObjectRecord = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v);
  save.highscores = isObjectRecord(data.highscores)
    ? (data.highscores as SaveData['highscores'])
    : {};
  save.dailyBests = isObjectRecord(data.dailyBests)
    ? (data.dailyBests as SaveData['dailyBests'])
    : {};
  save.achievements = isObjectRecord(data.achievements)
    ? (data.achievements as SaveData['achievements'])
    : {};
  save.cosmetics = { ...base.cosmetics, ...((data.cosmetics as object) ?? {}) };
  save.roundHistory = Array.isArray(data.roundHistory)
    ? (data.roundHistory as SaveData['roundHistory']).slice(-50)
    : [];

  // numeric guards
  const num = (v: unknown, fallback: number): number =>
    typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  save.profile.xp = Math.max(0, num(save.profile.xp, 0));
  save.profile.feathers = Math.max(0, num(save.profile.feathers, 0));
  save.settings.masterVolume = clamp01f(num(save.settings.masterVolume, 0.8));
  save.settings.musicVolume = clamp01f(num(save.settings.musicVolume, 0.55));
  save.settings.sfxVolume = clamp01f(num(save.settings.sfxVolume, 0.9));
  save.settings.ambienceVolume = clamp01f(num(save.settings.ambienceVolume, 0.65));

  return save;
}

function clamp01f(v: number): number {
  return Math.min(1, Math.max(0, v));
}
