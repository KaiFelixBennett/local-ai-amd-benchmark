import { CHALLENGES, DEFAULT_SETTINGS, LOCATIONS, MODES } from './config';
import type { HighscoreEntry, SaveData, Settings } from './types';

export const SAVE_KEY = 'moorland-mayhem-save';
export const SAVE_VERSION = 2 as const;

function browserLanguage(): SaveData['settings']['language'] {
  if (typeof navigator === 'undefined') return 'de';
  return navigator.language.toLowerCase().startsWith('en') ? 'en' : 'de';
}

export function defaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    settings: { ...DEFAULT_SETTINGS, language: browserLanguage() },
    xp: 0,
    coins: 0,
    level: 1,
    selectedCrosshair: 'mint',
    selectedHud: 'field',
    selectedSkin: 'reed',
    unlockedCrosshairs: ['mint'],
    unlockedHuds: ['field'],
    unlockedSkins: ['reed'],
    unlockedLocations: Object.keys(LOCATIONS) as SaveData['unlockedLocations'],
    unlockedModes: Object.keys(MODES) as SaveData['unlockedModes'],
    stats: {
      rounds: 0,
      shots: 0,
      hits: 0,
      misses: 0,
      perfectHits: 0,
      bestScore: 0,
      bestCombo: 0,
      playSeconds: 0,
      bosses: 0,
      chains: 0,
    },
    highscores: {},
    dailyBests: {},
    achievements: [],
    challenges: CHALLENGES.map((challenge) => ({ id: challenge.id, value: 0 })),
    tutorialCompleted: false,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function migrateSave(raw: unknown): SaveData {
  const fallback = defaultSave();
  if (!isRecord(raw)) return fallback;
  if (raw.version === 2) return mergeV2(raw, fallback);
  // Version 1 stored settings at the root and used a single highscore array.
  const settings = isRecord(raw.settings) ? raw.settings : raw;
  const migrated: SaveData = {
    ...fallback,
    settings: { ...fallback.settings, ...settings },
    xp: typeof raw.xp === 'number' ? raw.xp : 0,
    coins: typeof raw.coins === 'number' ? raw.coins : 0,
    highscores: isRecord(raw.highscores) ? (raw.highscores as SaveData['highscores']) : {},
    tutorialCompleted: raw.tutorialCompleted === true,
  };
  if (Array.isArray(raw.achievements)) {
    migrated.achievements = raw.achievements.filter(
      (item): item is SaveData['achievements'][number] =>
        isRecord(item) && typeof item.id === 'string' && typeof item.unlockedAt === 'string',
    );
  }
  return migrated;
}

function mergeV2(raw: Record<string, unknown>, fallback: SaveData): SaveData {
  const settings = isRecord(raw.settings) ? raw.settings : {};
  const stats = isRecord(raw.stats) ? raw.stats : {};
  return {
    ...fallback,
    ...raw,
    version: SAVE_VERSION,
    settings: { ...fallback.settings, ...settings },
    stats: { ...fallback.stats, ...stats },
    unlockedCrosshairs: Array.isArray(raw.unlockedCrosshairs)
      ? (raw.unlockedCrosshairs as string[])
      : fallback.unlockedCrosshairs,
    unlockedHuds: Array.isArray(raw.unlockedHuds)
      ? (raw.unlockedHuds as string[])
      : fallback.unlockedHuds,
    unlockedSkins: Array.isArray(raw.unlockedSkins)
      ? (raw.unlockedSkins as string[])
      : fallback.unlockedSkins,
    unlockedLocations: Array.isArray(raw.unlockedLocations)
      ? (raw.unlockedLocations as SaveData['unlockedLocations'])
      : fallback.unlockedLocations,
    unlockedModes: Array.isArray(raw.unlockedModes)
      ? (raw.unlockedModes as SaveData['unlockedModes'])
      : fallback.unlockedModes,
    highscores: isRecord(raw.highscores) ? (raw.highscores as SaveData['highscores']) : {},
    dailyBests: isRecord(raw.dailyBests) ? (raw.dailyBests as SaveData['dailyBests']) : {},
    achievements: Array.isArray(raw.achievements)
      ? (raw.achievements as SaveData['achievements'])
      : [],
    challenges: Array.isArray(raw.challenges)
      ? (raw.challenges as SaveData['challenges'])
      : fallback.challenges,
  } as SaveData;
}

export class SaveManager {
  private data: SaveData;
  private storage: Storage | null;

  constructor(storage: Storage | null = typeof localStorage === 'undefined' ? null : localStorage) {
    this.storage = storage;
    this.data = this.load();
  }

  private load(): SaveData {
    if (!this.storage) return defaultSave();
    try {
      const raw = this.storage.getItem(SAVE_KEY);
      const migrated = raw ? migrateSave(JSON.parse(raw) as unknown) : defaultSave();
      migrated.settings = normalizeSettings(migrated.settings);
      return migrated;
    } catch {
      return defaultSave();
    }
  }

  get(): SaveData {
    return this.data;
  }

  update(mutator: (data: SaveData) => void): SaveData {
    mutator(this.data);
    this.refreshUnlocks();
    this.persist();
    return this.data;
  }

  private refreshUnlocks(): void {
    const level = this.data.level;
    for (const [id, config] of Object.entries(MODES)) {
      if (
        level >= config.unlockLevel &&
        !this.data.unlockedModes.includes(id as SaveData['unlockedModes'][number])
      ) {
        this.data.unlockedModes.push(id as SaveData['unlockedModes'][number]);
      }
    }
    for (const [id, config] of Object.entries(LOCATIONS)) {
      if (
        level >= config.unlockLevel &&
        !this.data.unlockedLocations.includes(id as SaveData['unlockedLocations'][number])
      ) {
        this.data.unlockedLocations.push(id as SaveData['unlockedLocations'][number]);
      }
    }
  }

  private persist(): void {
    try {
      this.storage?.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      // Private browsing or a full quota must not interrupt a round.
    }
  }

  addHighscore(key: string, entry: HighscoreEntry): number {
    this.update((data) => {
      const scores = data.highscores[key] ?? [];
      scores.push(entry);
      scores.sort((a, b) => b.score - a.score);
      data.highscores[key] = scores.slice(0, 8);
    });
    return this.best(key);
  }

  best(key: string): number {
    return this.data.highscores[key]?.[0]?.score ?? 0;
  }

  reset(): void {
    this.data = defaultSave();
    this.persist();
  }
}

export function normalizeSettings(settings: Settings): Settings {
  const source = settings && typeof settings === 'object' ? settings : DEFAULT_SETTINGS;
  const unit = (value: unknown, fallback: number): number =>
    typeof value === 'number' && Number.isFinite(value)
      ? Math.max(0, Math.min(1, value))
      : fallback;
  const positive = (value: unknown, fallback: number): number =>
    typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
  return {
    masterVolume: unit(source.masterVolume, DEFAULT_SETTINGS.masterVolume),
    musicVolume: unit(source.musicVolume, DEFAULT_SETTINGS.musicVolume),
    sfxVolume: unit(source.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
    ambientVolume: unit(source.ambientVolume, DEFAULT_SETTINGS.ambientVolume),
    quality: ['low', 'medium', 'high'].includes(source.quality)
      ? source.quality
      : DEFAULT_SETTINGS.quality,
    screenShake: unit(source.screenShake, DEFAULT_SETTINGS.screenShake),
    particleDensity: unit(source.particleDensity, DEFAULT_SETTINGS.particleDensity),
    crosshairSize: positive(source.crosshairSize, DEFAULT_SETTINGS.crosshairSize),
    crosshairColor: ['mint', 'gold', 'coral', 'ice', 'violet'].includes(source.crosshairColor)
      ? source.crosshairColor
      : DEFAULT_SETTINGS.crosshairColor,
    colorBlindSafe: source.colorBlindSafe === true,
    highContrastHits: source.highContrastHits === true,
    reducedMotion: source.reducedMotion === true,
    reducedFlashes: source.reducedFlashes === true,
    language: source.language === 'en' ? 'en' : 'de',
    reloadKey: source.reloadKey === 'f' ? 'f' : 'r',
    fullscreen: source.fullscreen === true,
  };
}
