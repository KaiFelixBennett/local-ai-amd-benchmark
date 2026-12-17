import type {
  CareerStats,
  ChallengeState,
  DailyRecord,
  HighScoreEntry,
  MapId,
  ModeId,
  ProfileData,
  SaveData,
  Settings,
} from '../config/types';
import { DEFAULT_SETTINGS, SUPPORTED_LANGUAGES } from '../config/balance';
import { MAPS, MAP_ORDER } from '../config/maps';
import { MODE_ORDER } from '../config/modes';
import { CHALLENGES, EXTRA_UNLOCKS } from '../config/progression';
import { levelFromXp } from './progression';

export const CURRENT_SAVE_VERSION = 3;
export const SAVE_STORAGE_KEY = 'moorland-mayhem-featherstorm-save';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function strings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

export function defaultStats(): CareerStats {
  return {
    rounds: 0,
    shots: 0,
    hits: 0,
    misses: 0,
    perfectHits: 0,
    totalScore: 0,
    playSeconds: 0,
    bestScore: 0,
    bestCombo: 0,
    bestAccuracy: 0,
    bestPerfectStreak: 0,
    bossKills: 0,
    chainCompletions: 0,
    maxChainStations: 0,
    swarmBonuses: 0,
    maxMultikill: 0,
    goldInStorm: 0,
    dailyRounds: 0,
    hiddenFoundByMap: {},
    mapsPlayed: [],
    modesPlayed: [],
  };
}

export function defaultProfile(): ProfileData {
  const defaultMaps = MAP_ORDER.filter((id) => MAPS[id].unlockedByDefault);
  const defaultModes = MODE_ORDER.filter(
    (id) => !EXTRA_UNLOCKS.some((u) => u.kind === 'mode' && u.id === id)
  );
  return {
    xp: 0,
    level: 1,
    feathers: 0,
    tutorialDone: false,
    selectedCrosshair: 'classic',
    selectedHud: 'moor',
    selectedWeapon: 'oak',
    ownedCrosshairs: ['classic'],
    ownedHudThemes: ['moor'],
    ownedWeaponSkins: ['oak'],
    unlockedMaps: defaultMaps,
    unlockedModes: defaultModes,
    badges: [],
    selectedMode: 'classic',
    selectedMap: 'nebelmoor',
  };
}

export function createDefaultChallenges(): Record<string, ChallengeState> {
  const out: Record<string, ChallengeState> = {};
  for (const def of CHALLENGES) out[def.id] = { progress: 0, completed: false };
  return out;
}

export function createDefaultSave(): SaveData {
  return {
    version: CURRENT_SAVE_VERSION,
    settings: { ...DEFAULT_SETTINGS },
    profile: defaultProfile(),
    achievements: [],
    challenges: createDefaultChallenges(),
    stats: defaultStats(),
    highScores: [],
    daily: {},
  };
}

function sanitizeSettings(raw: Record<string, unknown>, base: Settings): Settings {
  const quality = raw.quality;
  const language = raw.language;
  return {
    masterVolume: clamp(numberOr(raw.masterVolume, base.masterVolume), 0, 1),
    musicVolume: clamp(numberOr(raw.musicVolume, base.musicVolume), 0, 1),
    sfxVolume: clamp(numberOr(raw.sfxVolume, base.sfxVolume), 0, 1),
    ambientVolume: clamp(numberOr(raw.ambientVolume, base.ambientVolume), 0, 1),
    quality:
      quality === 'low' || quality === 'medium' || quality === 'high' ? quality : base.quality,
    screenshake: clamp(numberOr(raw.screenshake, base.screenshake), 0, 1),
    particleDensity: clamp(numberOr(raw.particleDensity, base.particleDensity), 0, 1),
    crosshairSize: clamp(numberOr(raw.crosshairSize, base.crosshairSize), 0.7, 1.6),
    crosshairColor:
      typeof raw.crosshairColor === 'string' ? raw.crosshairColor : base.crosshairColor,
    colorblindMode:
      typeof raw.colorblindMode === 'boolean' ? raw.colorblindMode : base.colorblindMode,
    highContrast: typeof raw.highContrast === 'boolean' ? raw.highContrast : base.highContrast,
    reducedMotion: typeof raw.reducedMotion === 'boolean' ? raw.reducedMotion : base.reducedMotion,
    reducedFlashes:
      typeof raw.reducedFlashes === 'boolean' ? raw.reducedFlashes : base.reducedFlashes,
    language:
      language === 'auto' ||
      (typeof language === 'string' && SUPPORTED_LANGUAGES.includes(language as 'de' | 'en'))
        ? (language as Settings['language'])
        : base.language,
    keyReload:
      typeof raw.keyReload === 'string' && raw.keyReload.length > 0
        ? raw.keyReload
        : base.keyReload,
    keyPause:
      typeof raw.keyPause === 'string' && raw.keyPause.length > 0 ? raw.keyPause : base.keyPause,
    keyFullscreen:
      typeof raw.keyFullscreen === 'string' && raw.keyFullscreen.length > 0
        ? raw.keyFullscreen
        : base.keyFullscreen,
    fullscreenHint:
      typeof raw.fullscreenHint === 'boolean' ? raw.fullscreenHint : base.fullscreenHint,
  };
}

function parseHighScores(raw: unknown): HighScoreEntry[] {
  if (!Array.isArray(raw)) return [];
  const validModes = new Set<string>(MODE_ORDER);
  const validMaps = new Set<string>(MAP_ORDER);
  const out: HighScoreEntry[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!isRecord(item)) continue;
    const mode = item.mode;
    const map = item.map;
    if (typeof mode !== 'string' || !validModes.has(mode)) continue;
    if (typeof map !== 'string' || !validMaps.has(map)) continue;
    const score = numberOr(item.score, 0);
    if (score <= 0) continue;
    out.push({
      id: typeof item.id === 'string' ? item.id : `legacy-${i}`,
      score: Math.round(score),
      rank: typeof item.rank === 'string' ? item.rank : 'D',
      mode: mode as ModeId,
      map: map as MapId,
      accuracy: clamp(numberOr(item.accuracy, 0), 0, 1),
      maxCombo: Math.round(numberOr(item.maxCombo, 0)),
      perfectHits: Math.round(numberOr(item.perfectHits, 0)),
      dateIso: typeof item.dateIso === 'string' ? item.dateIso : new Date().toISOString(),
      seed: Math.round(numberOr(item.seed, 0)),
    });
  }
  return out.slice(0, 100);
}

function parseDaily(raw: unknown): Record<string, DailyRecord> {
  if (!isRecord(raw)) return {};
  const out: Record<string, DailyRecord> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!isRecord(value)) continue;
    const score = numberOr(value.score, 0);
    if (score <= 0) continue;
    out[key] = {
      score: Math.round(score),
      rank: typeof value.rank === 'string' ? value.rank : 'D',
      date: typeof value.date === 'string' ? value.date : key,
    };
  }
  return out;
}

/**
 * Versioned migration. Unknown/corrupt payloads become a clean default save; legacy v0-v2
 * fields are merged forward without losing highscores, XP or settings.
 */
export function migrateSave(raw: unknown): SaveData {
  const out = createDefaultSave();
  if (!isRecord(raw)) return out;
  const version = numberOr(raw.version, 0);

  // Settings exist in every known version; merge and sanitize.
  if (isRecord(raw.settings)) out.settings = sanitizeSettings(raw.settings, DEFAULT_SETTINGS);
  if (isRecord(raw.profile)) {
    const p = raw.profile;
    out.profile.xp = Math.max(0, numberOr(p.xp, out.profile.xp));
    out.profile.feathers = Math.max(0, numberOr(p.feathers, out.profile.feathers));
    out.profile.tutorialDone =
      typeof p.tutorialDone === 'boolean' ? p.tutorialDone : out.profile.tutorialDone;
    out.profile.ownedCrosshairs = Array.from(new Set(['classic', ...strings(p.ownedCrosshairs)]));
    out.profile.ownedHudThemes = Array.from(new Set(['moor', ...strings(p.ownedHudThemes)]));
    out.profile.ownedWeaponSkins = Array.from(new Set(['oak', ...strings(p.ownedWeaponSkins)]));
    out.profile.unlockedMaps = Array.from(
      new Set([
        ...out.profile.unlockedMaps,
        ...strings(p.unlockedMaps).filter((m): m is MapId => MAP_ORDER.includes(m as MapId)),
      ])
    );
    out.profile.unlockedModes = Array.from(
      new Set([
        ...out.profile.unlockedModes,
        ...strings(p.unlockedModes).filter((m): m is ModeId => MODE_ORDER.includes(m as ModeId)),
      ])
    );
    out.profile.badges = Array.from(new Set(strings(p.badges)));
    if (typeof p.selectedCrosshair === 'string')
      out.profile.selectedCrosshair = p.selectedCrosshair;
    if (typeof p.selectedHud === 'string') out.profile.selectedHud = p.selectedHud;
    if (typeof p.selectedWeapon === 'string') out.profile.selectedWeapon = p.selectedWeapon;
    if (typeof p.selectedMode === 'string' && MODE_ORDER.includes(p.selectedMode as ModeId)) {
      out.profile.selectedMode = p.selectedMode as ModeId;
    }
    if (typeof p.selectedMap === 'string' && MAP_ORDER.includes(p.selectedMap as MapId)) {
      out.profile.selectedMap = p.selectedMap as MapId;
    }
  }

  // Legacy flat fields (v0/v1).
  const legacyXp = numberOr(raw.xp, 0);
  if (legacyXp > 0 && !isRecord(raw.profile)) out.profile.xp = legacyXp;
  const legacyFeathers = numberOr(raw.feathers, 0);
  if (legacyFeathers > 0 && !isRecord(raw.profile)) out.profile.feathers = legacyFeathers;
  const legacyBest = numberOr(raw.bestScore, numberOr(raw.highscore, 0));
  if (legacyBest > 0) out.stats.bestScore = Math.max(out.stats.bestScore, legacyBest);
  const legacyHighscores = raw.highscores;
  if (out.highScores.length === 0 && Array.isArray(legacyHighscores)) {
    // v0 legacy scores were plain numbers.
    const legacy = legacyHighscores.filter((v): v is number => typeof v === 'number' && v > 0);
    out.highScores = legacy.slice(0, 20).map((score, index) => ({
      id: `v0-${index}`,
      score: Math.round(score),
      rank: 'D',
      mode: 'classic',
      map: 'nebelmoor',
      accuracy: 0,
      maxCombo: 0,
      perfectHits: 0,
      dateIso: new Date(0).toISOString(),
      seed: 0,
    }));
  }

  if (isRecord(raw.stats)) {
    const s = raw.stats;
    out.stats.rounds = Math.max(0, Math.round(numberOr(s.rounds, out.stats.rounds)));
    out.stats.shots = Math.max(0, Math.round(numberOr(s.shots, out.stats.shots)));
    out.stats.hits = Math.max(0, Math.round(numberOr(s.hits, out.stats.hits)));
    out.stats.misses = Math.max(0, Math.round(numberOr(s.misses, out.stats.misses)));
    out.stats.perfectHits = Math.max(0, Math.round(numberOr(s.perfectHits, out.stats.perfectHits)));
    out.stats.totalScore = Math.max(0, Math.round(numberOr(s.totalScore, out.stats.totalScore)));
    out.stats.playSeconds = Math.max(0, numberOr(s.playSeconds, out.stats.playSeconds));
    out.stats.bestScore = Math.max(out.stats.bestScore, numberOr(s.bestScore, 0));
    out.stats.bestCombo = Math.max(0, Math.round(numberOr(s.bestCombo, out.stats.bestCombo)));
    out.stats.bestAccuracy = clamp(numberOr(s.bestAccuracy, out.stats.bestAccuracy), 0, 1);
    out.stats.bestPerfectStreak = Math.max(0, Math.round(numberOr(s.bestPerfectStreak, 0)));
    out.stats.bossKills = Math.max(0, Math.round(numberOr(s.bossKills, 0)));
    out.stats.chainCompletions = Math.max(0, Math.round(numberOr(s.chainCompletions, 0)));
    out.stats.maxChainStations = Math.max(0, Math.round(numberOr(s.maxChainStations, 0)));
    out.stats.swarmBonuses = Math.max(0, Math.round(numberOr(s.swarmBonuses, 0)));
    out.stats.maxMultikill = Math.max(0, Math.round(numberOr(s.maxMultikill, 0)));
    out.stats.goldInStorm = Math.max(0, Math.round(numberOr(s.goldInStorm, 0)));
    out.stats.dailyRounds = Math.max(0, Math.round(numberOr(s.dailyRounds, 0)));
    out.stats.mapsPlayed = strings(s.mapsPlayed).filter((m): m is MapId =>
      MAP_ORDER.includes(m as MapId)
    );
    out.stats.modesPlayed = strings(s.modesPlayed).filter((m): m is ModeId =>
      MODE_ORDER.includes(m as ModeId)
    );
    if (isRecord(s.hiddenFoundByMap)) {
      for (const mapId of MAP_ORDER) {
        const value = s.hiddenFoundByMap[mapId];
        if (typeof value === 'number')
          out.stats.hiddenFoundByMap[mapId] = Math.max(0, Math.round(value));
      }
    }
  }

  if (Array.isArray(raw.achievements))
    out.achievements = Array.from(new Set(strings(raw.achievements)));
  if (isRecord(raw.challenges)) {
    for (const def of CHALLENGES) {
      const item = raw.challenges[def.id];
      if (!isRecord(item)) continue;
      out.challenges[def.id] = {
        progress: clamp(numberOr(item.progress, 0), 0, def.target),
        completed: typeof item.completed === 'boolean' ? item.completed : false,
      };
    }
  }
  if (Array.isArray(raw.highScores)) out.highScores = parseHighScores(raw.highScores);
  if (isRecord(raw.daily)) out.daily = parseDaily(raw.daily);

  out.profile.level = levelFromXp(out.profile.xp);
  // Owned/selected consistency.
  if (!out.profile.ownedCrosshairs.includes(out.profile.selectedCrosshair)) {
    out.profile.selectedCrosshair = 'classic';
  }
  if (!out.profile.ownedHudThemes.includes(out.profile.selectedHud))
    out.profile.selectedHud = 'moor';
  if (!out.profile.ownedWeaponSkins.includes(out.profile.selectedWeapon))
    out.profile.selectedWeapon = 'oak';
  if (!out.profile.unlockedMaps.includes(out.profile.selectedMap))
    out.profile.selectedMap = 'nebelmoor';
  if (!out.profile.unlockedModes.includes(out.profile.selectedMode))
    out.profile.selectedMode = 'classic';

  out.version = CURRENT_SAVE_VERSION;
  void version;
  return out;
}

export function loadSave(storage: StorageLike | null): SaveData {
  if (!storage) return createDefaultSave();
  try {
    const raw = storage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return createDefaultSave();
    return migrateSave(JSON.parse(raw) as unknown);
  } catch {
    return createDefaultSave();
  }
}

export function persistSave(storage: StorageLike | null, save: SaveData): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

/** LocalStorage adapter that tolerates privacy-mode exceptions. */
export function browserStorage(): StorageLike | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function migrateRawJson(json: string): SaveData {
  try {
    return migrateSave(JSON.parse(json) as unknown);
  } catch {
    return createDefaultSave();
  }
}
