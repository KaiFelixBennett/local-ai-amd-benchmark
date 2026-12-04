import type { HighscoreEntry, MapId, ModeId, RoundSummary } from '../types';
import {
  emptyLifetime,
  mergeLifetime,
  type LifetimeStats,
} from './stats';
import { defaultSettings, normalizeSettings, type Settings } from './settings';

/**
 * Versioniertes Savegame-Schema mit Migration und Storage-Abstraktion.
 * currentSchema = 3. Alte Stände (v1, v2) werden automatisch migriert.
 */

export const SAVE_KEY = 'moorland-mayhem-save';
export const SAVE_VERSION = 3;

export interface Profile {
  xp: number;
  level: number;
  coins: number; // rein spielinterne Währung
  unlockedMaps: MapId[];
  unlockedModes: ModeId[];
  unlockedCosmetics: string[];
  activeCrosshair: string;
  activeHud: string;
  activeWeaponSkin: string;
  tutorialDone: boolean;
}

export interface SaveData {
  version: number;
  settings: Settings;
  profile: Profile;
  lifetime: LifetimeStats;
  highscores: HighscoreEntry[];
  daily: Record<string, number>;
  achievements: string[];
  challenges: Record<string, { progress: number; done: boolean }>;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function defaultProfile(): Profile {
  return {
    xp: 0,
    level: 1,
    coins: 0,
    unlockedMaps: ['moor'],
    unlockedModes: ['classic', 'zen', 'tutorial'],
    unlockedCosmetics: ['cross_default', 'hud_default', 'gun_default'],
    activeCrosshair: 'cross_default',
    activeHud: 'hud_default',
    activeWeaponSkin: 'gun_default',
    tutorialDone: false,
  };
}

export function defaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    settings: defaultSettings(),
    profile: defaultProfile(),
    lifetime: emptyLifetime(),
    highscores: [],
    daily: {},
    achievements: [],
    challenges: {},
  };
}

type UnknownRecord = Record<string, unknown>;

function isRecord(v: unknown): v is UnknownRecord {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** migriert beliebig alte/beschädigte Stände in die aktuelle Version. */
export function migrate(raw: unknown): SaveData {
  const base = defaultSave();
  if (!isRecord(raw) || typeof raw.version !== 'number') return base;
  const version = raw.version;

  if (version > SAVE_VERSION) return base; // unbekannte Zukunftsversion → neu

  let data: UnknownRecord = raw;

  // v1 → v2: hochscores {score,date} → Einträge; settings.volume → master
  if (version === 1) {
    const oldScores = Array.isArray(data.highscores) ? data.highscores : [];
    const migrated: HighscoreEntry[] = oldScores
      .filter(isRecord)
      .filter((h) => typeof h.score === 'number')
      .map((h) => ({
        modeId: 'classic',
        mapId: 'moor',
        score: h.score as number,
        rank: 'D',
        finishedAt: typeof h.date === 'number' ? h.date : 0,
      }));
    const oldSettings = isRecord(data.settings) ? data.settings : {};
    data = {
      version: 2,
      settings: {
        master: typeof oldSettings.volume === 'number' ? oldSettings.volume : 0.8,
        sfx: typeof oldSettings.sfx === 'number' ? oldSettings.sfx : 0.9,
        lang: oldSettings.lang === 'en' ? 'en' : 'de',
      },
      profile: defaultProfile(),
      lifetime: emptyLifetime(),
      highscores: migrated,
      daily: {},
      achievements: Array.isArray(data.achievements)
        ? data.achievements.filter((a): a is string => typeof a === 'string')
        : [],
      challenges: {},
    };
  }

  // v2 → v3: Profil (Level/XP/Kosmetik) + Challenges + Tagesrekorde ergänzt
  if ((data.version as number) === 2) {
    data = {
      ...data,
      version: 3,
      profile: isRecord(data.profile) ? data.profile : defaultProfile(),
      daily: isRecord(data.daily) ? data.daily : {},
      challenges: isRecord(data.challenges) ? data.challenges : {},
    };
  }

  const profile = isRecord(data.profile) ? data.profile : {};
  const prof = defaultProfile();
  const mergedProfile: Profile = {
    xp: num(profile.xp, prof.xp),
    level: num(profile.level, prof.level),
    coins: num(profile.coins, prof.coins),
    unlockedMaps: strArr<MapId>(profile.unlockedMaps, prof.unlockedMaps),
    unlockedModes: strArr<ModeId>(profile.unlockedModes, prof.unlockedModes),
    unlockedCosmetics: strArr(profile.unlockedCosmetics, prof.unlockedCosmetics),
    activeCrosshair: str(profile.activeCrosshair, prof.activeCrosshair),
    activeHud: str(profile.activeHud, prof.activeHud),
    activeWeaponSkin: str(profile.activeWeaponSkin, prof.activeWeaponSkin),
    tutorialDone: typeof profile.tutorialDone === 'boolean' ? profile.tutorialDone : false,
  };

  const highscores = Array.isArray(data.highscores)
    ? data.highscores
        .filter(isRecord)
        .filter((h) => typeof h.score === 'number')
        .map((h) => ({
          modeId: str(h.modeId, 'classic') as ModeId,
          mapId: str(h.mapId, 'moor') as MapId,
          score: h.score as number,
          rank: str(h.rank, 'D') as HighscoreEntry['rank'],
          finishedAt: num(h.finishedAt, 0),
          dailyKey: typeof h.dailyKey === 'string' ? h.dailyKey : undefined,
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 50)
    : [];

  const daily: Record<string, number> = {};
  if (isRecord(data.daily)) {
    for (const [k, v] of Object.entries(data.daily)) {
      if (typeof v === 'number') daily[k] = v;
    }
  }

  const challenges: SaveData['challenges'] = {};
  if (isRecord(data.challenges)) {
    for (const [k, v] of Object.entries(data.challenges)) {
      if (isRecord(v)) challenges[k] = { progress: num(v.progress, 0), done: v.done === true };
    }
  }

  const lifetimeRaw = isRecord(data.lifetime) ? data.lifetime : undefined;
  const lifetime: LifetimeStats = lifetimeRaw
    ? {
        ...emptyLifetime(),
        rounds: num(lifetimeRaw.rounds, 0),
        playtimeMs: num(lifetimeRaw.playtimeMs, 0),
        shots: num(lifetimeRaw.shots, 0),
        hits: num(lifetimeRaw.hits, 0),
        misses: num(lifetimeRaw.misses, 0),
        perfectHits: num(lifetimeRaw.perfectHits, 0),
        totalScore: num(lifetimeRaw.totalScore, 0),
        bossesDefeated: num(lifetimeRaw.bossesDefeated, 0),
        chainsCompleted: num(lifetimeRaw.chainsCompleted, 0),
        longshots: num(lifetimeRaw.longshots, 0),
        trickshots: num(lifetimeRaw.trickshots, 0),
        roundsPerMode: lifetimeRaw.roundsPerMode as LifetimeStats['roundsPerMode'],
        scorePerMode: lifetimeRaw.scorePerMode as LifetimeStats['scorePerMode'],
        hitsPerType: lifetimeRaw.hitsPerType as LifetimeStats['hitsPerType'],
        hiddenFound: lifetimeRaw.hiddenFound as LifetimeStats['hiddenFound'],
      }
    : emptyLifetime();

  return {
    version: SAVE_VERSION,
    settings: normalizeSettings(data.settings),
    profile: mergedProfile,
    lifetime,
    highscores,
    daily,
    achievements: Array.isArray(data.achievements)
      ? data.achievements.filter((a): a is string => typeof a === 'string')
      : [],
    challenges,
  };
}

function num(v: unknown, d: number): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : d;
}
function str(v: unknown, d: string): string {
  return typeof v === 'string' && v.length > 0 ? v : d;
}
function strArr<T>(v: unknown, d: T[]): T[] {
  return Array.isArray(v) ? (v.filter((x): x is T => typeof x === 'string') as T[]) : d;
}

export class SaveManager {
  private data: SaveData;

  constructor(private storage: StorageLike) {
    this.data = this.load();
  }

  load(): SaveData {
    try {
      const raw = this.storage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      return migrate(JSON.parse(raw));
    } catch {
      return defaultSave();
    }
  }

  get data_(): SaveData {
    return this.data;
  }

  mutate(fn: (s: SaveData) => void): void {
    fn(this.data);
    this.flush();
  }

  /** Rundenzusammenfassung in Lifetime + Highscores + Daily einpflegen. */
  registerRound(s: RoundSummary, dailyKey?: string): {
    newBest: boolean;
    newDailyBest: boolean;
    xp: number;
    coins: number;
    levelUp: boolean;
  } {
    let newBest = false;
    let newDailyBest = false;
    let levelUp = false;
    this.mutate((d) => {
      d.lifetime = mergeLifetime(d.lifetime, s);
      const best = d.highscores
        .filter((h) => h.modeId === s.modeId && h.mapId === s.mapId)
        .reduce((m, h) => Math.max(m, h.score), 0);
      newBest = s.score > best;
      d.highscores = [...d.highscores, {
        modeId: s.modeId,
        mapId: s.mapId,
        score: s.score,
        rank: s.rank,
        finishedAt: s.finishedAt,
        ...(dailyKey ? { dailyKey } : {}),
      } as HighscoreEntry]
        .sort((a, b) => b.score - a.score)
        .slice(0, 50);
      if (dailyKey) {
        const prev = d.daily[dailyKey] ?? 0;
        newDailyBest = s.score > prev;
        d.daily[dailyKey] = Math.max(prev, s.score);
      }
      const beforeLevel = d.profile.level;
      d.profile.xp += s.xpEarned;
      d.profile.coins += Math.max(0, Math.floor(s.score / 250));
      levelUp = levelForXp(d.profile.xp) > beforeLevel;
      d.profile.level = levelForXp(d.profile.xp);
    });
    return { newBest, newDailyBest, xp: s.xpEarned, coins: Math.floor(s.score / 250), levelUp };
  }

  flush(): void {
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      /* Speicher voll o.ä. – Spiel läuft weiter */
    }
  }
}

/** Levelkurve: XP für Level n (n>=1). */
export function xpForLevel(n: number): number {
  return Math.round(80 * (n - 1) + 20 * (n - 1) * (n - 1));
}
export function levelForXp(xp: number): number {
  let lvl = 1;
  while (xpForLevel(lvl + 1) <= xp) lvl++;
  return lvl;
}
