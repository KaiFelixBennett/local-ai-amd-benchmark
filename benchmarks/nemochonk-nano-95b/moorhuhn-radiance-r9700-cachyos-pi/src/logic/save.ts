import { CROSSHAIRS, SAVE_VERSION } from '../config';
import type { Language, SaveData, Settings } from '../types';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function defaultSettings(language: Language = 'de'): Settings {
  return {
    masterVolume: 0.8,
    musicVolume: 0.45,
    sfxVolume: 0.8,
    ambientVolume: 0.45,
    quality: 'high',
    screenshake: 0.65,
    particles: 0.75,
    crosshairSize: 1,
    crosshairColor: '#fff3c4',
    colorBlind: false,
    highContrast: false,
    reducedMotion: false,
    reducedFlashes: false,
    language,
    showFps: false,
    keyReload: 'R',
    keyPause: 'Escape',
  };
}

export function defaultStats(): SaveData['stats'] {
  return { rounds: 0, shots: 0, hits: 0, misses: 0, perfectHits: 0, bestCombo: 0, bestScore: 0, playTime: 0, chainReactions: 0, bossesDefeated: 0, goldHits: 0, hiddenObjects: 0 };
}

export function createDefaultSave(language: Language = 'de'): SaveData {
  return {
    version: SAVE_VERSION,
    xp: 0,
    level: 1,
    feathers: 0,
    settings: defaultSettings(language),
    stats: defaultStats(),
    highscores: {},
    achievements: [],
    challenges: {},
    unlockedCrosshairs: CROSSHAIRS.filter((item) => item.unlockLevel === 1).map((item) => item.id),
    selectedCrosshair: 'classic',
    selectedHud: 'classic',
    selectedWeapon: 'classic',
    tutorialSeen: false,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function stringOr(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

/** Migrates old, partial saves instead of discarding player progress. */
export function migrateSave(input: unknown, language: Language = 'de'): SaveData {
  const fallback = createDefaultSave(language);
  if (!isRecord(input)) return fallback;
  const oldSettings = isRecord(input.settings) ? input.settings : {};
  const oldStats = isRecord(input.stats) ? input.stats : {};
  const settings: Settings = {
    ...fallback.settings,
    masterVolume: numberOr(oldSettings.masterVolume, fallback.settings.masterVolume),
    musicVolume: numberOr(oldSettings.musicVolume, fallback.settings.musicVolume),
    sfxVolume: numberOr(oldSettings.sfxVolume, fallback.settings.sfxVolume),
    ambientVolume: numberOr(oldSettings.ambientVolume, fallback.settings.ambientVolume),
    quality: oldSettings.quality === 'low' || oldSettings.quality === 'medium' || oldSettings.quality === 'high' ? oldSettings.quality : 'high',
    screenshake: numberOr(oldSettings.screenshake, fallback.settings.screenshake),
    particles: numberOr(oldSettings.particles, fallback.settings.particles),
    crosshairSize: numberOr(oldSettings.crosshairSize, fallback.settings.crosshairSize),
    crosshairColor: stringOr(oldSettings.crosshairColor, fallback.settings.crosshairColor),
    colorBlind: oldSettings.colorBlind === true,
    highContrast: oldSettings.highContrast === true,
    reducedMotion: oldSettings.reducedMotion === true,
    reducedFlashes: oldSettings.reducedFlashes === true,
    language: oldSettings.language === 'en' || oldSettings.language === 'de' ? oldSettings.language : language,
    showFps: oldSettings.showFps === true,
    keyReload: stringOr(oldSettings.keyReload, 'R'),
    keyPause: stringOr(oldSettings.keyPause, 'Escape'),
  };
  const stats = { ...fallback.stats };
  for (const key of Object.keys(stats) as (keyof SaveData['stats'])[]) {
    stats[key] = numberOr(oldStats[key], 0);
  }
  const highscores = isRecord(input.highscores) ? input.highscores : {};
  const challenges = isRecord(input.challenges) ? input.challenges : {};
  const cleanChallenges: SaveData['challenges'] = {};
  for (const [key, value] of Object.entries(challenges)) cleanChallenges[key] = numberOr(value, 0);
  const unlocked = Array.isArray(input.unlockedCrosshairs) ? input.unlockedCrosshairs.filter((item): item is string => typeof item === 'string') : fallback.unlockedCrosshairs;
  return {
    ...fallback,
    version: SAVE_VERSION,
    xp: numberOr(input.xp, 0),
    level: Math.max(1, Math.floor(numberOr(input.level, 1))),
    feathers: Math.max(0, Math.floor(numberOr(input.feathers, 0))),
    settings,
    stats,
    highscores: highscores as SaveData['highscores'],
    achievements: Array.isArray(input.achievements) ? input.achievements.filter((item): item is string => typeof item === 'string') : [],
    challenges: cleanChallenges,
    unlockedCrosshairs: Array.from(new Set([...fallback.unlockedCrosshairs, ...unlocked])),
    selectedCrosshair: stringOr(input.selectedCrosshair, 'classic'),
    selectedHud: stringOr(input.selectedHud, 'classic'),
    selectedWeapon: stringOr(input.selectedWeapon, 'classic'),
    tutorialSeen: input.tutorialSeen === true,
  };
}

export function loadSave(storage: StorageLike | null, language: Language = 'de', key: string): SaveData {
  if (!storage) return createDefaultSave(language);
  try {
    const raw = storage.getItem(key);
    return raw ? migrateSave(JSON.parse(raw) as unknown, language) : createDefaultSave(language);
  } catch {
    return createDefaultSave(language);
  }
}

export function persistSave(storage: StorageLike | null, save: SaveData, key: string): void {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(save));
  } catch {
    // A private browser can disable storage; the running game remains playable.
  }
}
