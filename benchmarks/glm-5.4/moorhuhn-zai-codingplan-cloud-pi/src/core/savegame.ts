/**
 * Versioniertes Savegame mit Migration. Alle Daten des Spielers (Einstellungen,
 * Statistiken, Highscores, Fortschritt, Erfolge, Herausforderungen) liegen hier.
 */
import type { MapId, ModeId, RankId, RoundResult, Settings } from './types';
import type { StorageLike } from './storage';
import { hashString } from './rng';
import { todayKey } from './daily';

export const SAVE_VERSION = 2;
export const SAVE_KEY = 'moorland-mayhem-featherstorm.save';

export type PlayerStats = {
  totalHits: number;
  totalShots: number;
  totalMisses: number;
  perfectHits: number;
  roundsPlayed: number;
  bossesDefeated: number;
  bossKinds: string[];
  longestChain: number;
  goldbeaks: number;
  goldInStorm: number;
  hiddenObjectsFound: number;
  swarmClears: number;
  cleanRounds: number;
  bestScore: number;
  bestCombo: number;
  bestPerfectStreak: number;
  totalScore: number;
  playTimeSec: number;
  mapsPlayed: string[];
  modesPlayed: string[];
  targetsHit: Record<string, number>;
  envHits: number;
  trickstersHit: number;
};

export type HighscoreEntry = {
  score: number;
  rank: RankId;
  date: string;
  mode: ModeId;
  map: MapId;
  hits: number;
  accuracy: number;
  combo: number;
};

export type DailyRecord = {
  date: string;
  best: number;
  seed: number;
  attempts: number;
};

export type ProgressData = {
  xp: number;
  level: number;
  coins: number;
  /** Dauerhaft freigeschaltete IDs (Level oder Kauf). */
  unlocked: string[];
  /** Aktuell ausgewählte Kosmetik. */
  selected: { crosshair: string; hud: string; weapon: string };
  badges: string[];
};

export type ChallengeState = {
  date: string;
  ids: string[];
  progress: Record<string, number>;
  completed: string[];
};

export type SaveData = {
  version: number;
  settings: Settings;
  stats: PlayerStats;
  highscores: Record<string, HighscoreEntry[]>;
  daily: DailyRecord;
  progress: ProgressData;
  achievements: Record<string, string>;
  challenges: ChallengeState;
  seenIntro: boolean;
  tutorialDone: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  masterVolume: 0.8,
  musicVolume: 0.6,
  sfxVolume: 0.9,
  ambientVolume: 0.55,
  quality: 'high',
  screenshake: 1,
  particleDensity: 1,
  crosshairSize: 1,
  crosshairStyle: 'cross_classic',
  crosshairColor: 'amber',
  hudTheme: 'hud_amber',
  weaponSkin: 'skin_oak',
  colorblindMode: false,
  highContrastHits: false,
  reducedMotion: false,
  reducedFlashes: false,
  locale: 'auto',
  showFps: false,
  bindings: { reload: ['KeyR'], pause: ['Escape', 'KeyP'], crosshairToggle: ['KeyC'] },
};

export function defaultStats(): PlayerStats {
  return {
    totalHits: 0,
    totalShots: 0,
    totalMisses: 0,
    perfectHits: 0,
    roundsPlayed: 0,
    bossesDefeated: 0,
    bossKinds: [],
    longestChain: 0,
    goldbeaks: 0,
    goldInStorm: 0,
    hiddenObjectsFound: 0,
    swarmClears: 0,
    cleanRounds: 0,
    bestScore: 0,
    bestCombo: 0,
    bestPerfectStreak: 0,
    totalScore: 0,
    playTimeSec: 0,
    mapsPlayed: [],
    modesPlayed: [],
    targetsHit: {},
    envHits: 0,
    trickstersHit: 0,
  };
}

export function defaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    settings: structuredClone(DEFAULT_SETTINGS),
    stats: defaultStats(),
    highscores: {},
    daily: { date: '', best: 0, seed: 0, attempts: 0 },
    progress: {
      xp: 0,
      level: 1,
      coins: 0,
      unlocked: ['cross_classic', 'cross_dot', 'hud_amber', 'skin_oak'],
      selected: { crosshair: 'cross_classic', hud: 'hud_amber', weapon: 'skin_oak' },
      badges: [],
    },
    achievements: {},
    challenges: { date: '', ids: [], progress: {}, completed: [] },
    seenIntro: false,
    tutorialDone: false,
  };
}

export function highscoreKey(mode: ModeId, map: MapId): string {
  return `${mode}:${map}`;
}

/** Liefert den bisherigen Bestwert für Modus+Karte (0 wenn keiner). */
export function bestFor(save: SaveData, mode: ModeId, map: MapId): number {
  const list = save.highscores[highscoreKey(mode, map)];
  if (!list || list.length === 0) return 0;
  return list.reduce((m, e) => Math.max(m, e.score), 0);
}

/** Trägt einen Score ein. Gibt true zurück, wenn es ein neuer Rekord ist. */
export function submitScore(save: SaveData, result: RoundResult): boolean {
  const key = highscoreKey(result.mode, result.map);
  const list = save.highscores[key] ?? [];
  const prev = list.reduce((m, e) => Math.max(m, e.score), 0);
  const accuracy = result.shots > 0 ? result.hits / result.shots : 0;
  list.push({
    score: result.score,
    rank: result.rank,
    date: result.date,
    mode: result.mode,
    map: result.map,
    hits: result.hits,
    accuracy: Math.round(accuracy * 1000) / 1000,
    combo: result.bestCombo,
  });
  list.sort((a, b) => b.score - a.score);
  save.highscores[key] = list.slice(0, 10);
  if (result.mode === 'daily') {
    if (save.daily.date !== result.date) {
      save.daily = { date: result.date, best: result.score, seed: save.daily.seed, attempts: 1 };
    } else {
      save.daily.best = Math.max(save.daily.best, result.score);
      save.daily.attempts++;
    }
  }
  save.stats.bestScore = Math.max(save.stats.bestScore, result.score);
  return result.score > prev;
}

export function loadSave(storage: StorageLike): SaveData {
  const raw = storage.getItem(SAVE_KEY);
  if (!raw) return defaultSave();
  try {
    const parsed: unknown = JSON.parse(raw);
    return migrate(parsed);
  } catch {
    return defaultSave();
  }
}

export function saveGame(storage: StorageLike, data: SaveData): void {
  storage.setItem(SAVE_KEY, JSON.stringify(data));
}

export function resetSave(storage: StorageLike): SaveData {
  storage.removeItem(SAVE_KEY);
  return defaultSave();
}

// ------------------------------------------------------------------ Migration

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function num(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function str(v: unknown, fallback: string): string {
  return typeof v === 'string' ? v : fallback;
}

function strArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}

function clamp01(v: unknown, fallback: number): number {
  const n = num(v, fallback);
  return Math.min(1, Math.max(0, n));
}

function migrateSettings(raw: unknown): Settings {
  const d = structuredClone(DEFAULT_SETTINGS);
  if (!isRecord(raw)) return d;
  return {
    masterVolume: clamp01(raw.masterVolume, d.masterVolume),
    musicVolume: clamp01(raw.musicVolume, d.musicVolume),
    sfxVolume: clamp01(raw.sfxVolume, d.sfxVolume),
    ambientVolume: clamp01(raw.ambientVolume, d.ambientVolume),
    quality:
      raw.quality === 'low' || raw.quality === 'medium' || raw.quality === 'high'
        ? raw.quality
        : d.quality,
    screenshake: clamp01(raw.screenshake, d.screenshake),
    particleDensity: clamp01(raw.particleDensity, d.particleDensity),
    crosshairSize: Math.min(2, Math.max(0.5, num(raw.crosshairSize, d.crosshairSize))),
    crosshairStyle: str(raw.crosshairStyle, d.crosshairStyle),
    crosshairColor: str(raw.crosshairColor, d.crosshairColor),
    hudTheme: str(raw.hudTheme, d.hudTheme),
    weaponSkin: str(raw.weaponSkin, d.weaponSkin),
    colorblindMode: raw.colorblindMode === true,
    highContrastHits: raw.highContrastHits === true,
    reducedMotion: raw.reducedMotion === true,
    reducedFlashes: raw.reducedFlashes === true,
    locale:
      raw.locale === 'de' || raw.locale === 'en' || raw.locale === 'auto' ? raw.locale : d.locale,
    showFps: raw.showFps === true,
    bindings: isRecord(raw.bindings)
      ? {
          reload: strArray(raw.bindings.reload).length
            ? strArray(raw.bindings.reload)
            : d.bindings.reload,
          pause: strArray(raw.bindings.pause).length
            ? strArray(raw.bindings.pause)
            : d.bindings.pause,
          crosshairToggle: strArray(raw.bindings.crosshairToggle).length
            ? strArray(raw.bindings.crosshairToggle)
            : d.bindings.crosshairToggle,
        }
      : d.bindings,
  };
}

function migrateStats(raw: unknown): PlayerStats {
  const d = defaultStats();
  if (!isRecord(raw)) return d;
  const out: PlayerStats = { ...d };
  for (const key of Object.keys(d) as (keyof PlayerStats)[]) {
    const v = raw[key];
    if (v === undefined) continue;
    const current = d[key];
    if (typeof current === 'number') {
      (out as unknown as Record<string, unknown>)[key] = num(v, current);
    } else if (Array.isArray(current)) {
      (out as unknown as Record<string, unknown>)[key] = strArray(v);
    } else if (isRecord(current)) {
      const r: Record<string, number> = {};
      if (isRecord(v)) {
        for (const [k, val] of Object.entries(v)) r[k] = num(val, 0);
      }
      (out as unknown as Record<string, unknown>)[key] = r;
    }
  }
  return out;
}

function migrateHighscores(raw: unknown): Record<string, HighscoreEntry[]> {
  const out: Record<string, HighscoreEntry[]> = {};
  if (!isRecord(raw)) return out;
  for (const [key, list] of Object.entries(raw)) {
    if (!Array.isArray(list)) continue;
    const entries: HighscoreEntry[] = [];
    for (const e of list) {
      if (!isRecord(e)) continue;
      entries.push({
        score: num(e.score, 0),
        rank: str(e.rank, 'D') as RankId,
        date: str(e.date, ''),
        mode: str(e.mode, 'classic') as ModeId,
        map: str(e.map, 'mistmoor') as MapId,
        hits: num(e.hits, 0),
        accuracy: num(e.accuracy, 0),
        combo: num(e.combo, 0),
      });
    }
    out[key] = entries.sort((a, b) => b.score - a.score).slice(0, 10);
  }
  return out;
}

/**
 * Spielstand als JSON exportieren (für Download/Backup).
 */
export function exportSave(save: SaveData): string {
  return JSON.stringify(save, null, 2);
}

/**
 * Importiert einen Spielstand aus JSON. Liefert `null`, wenn es sich erkennbar nicht um
 * einen Spielstand handelt; andernfalls einen migrierten, vollständigen SaveData.
 */
export function importSave(json: string): SaveData | null {
  try {
    const raw: unknown = JSON.parse(json);
    if (!isRecord(raw) || typeof raw.version !== 'number' || !isRecord(raw.progress)) return null;
    if (!isRecord(raw.settings) || !isRecord(raw.stats)) return null;
    return migrate(raw);
  } catch {
    return null;
  }
}

/**
 * Migriert ein beliebiges gespeichertes Objekt auf das aktuelle Schema.
 * Unbekannte/fehlende Felder werden mit Defaults aufgefüllt; das Ergebnis ist
 * immer ein vollständiges SaveData.
 */
export function migrate(raw: unknown): SaveData {
  const d = defaultSave();
  if (!isRecord(raw)) return d;
  const version = num(raw.version, 0);

  // v0: unversionierte Frühversion – nur Statistiken und Einstellungen, flache Struktur.
  if (version === 0) {
    d.settings = migrateSettings(raw.settings);
    d.stats = migrateStats(raw.stats);
    if (isRecord(raw.highscores)) d.highscores = migrateHighscores(raw.highscores);
    if (isRecord(raw.progress)) {
      d.progress.xp = num(raw.progress.xp, 0);
      d.progress.level = Math.max(1, num(raw.progress.level, 1));
    }
    d.version = SAVE_VERSION;
    return d;
  }

  // v1: XP/Level ohne Münzen; Herausforderungen ohne Datum.
  d.settings = migrateSettings(raw.settings);
  d.stats = migrateStats(raw.stats);
  d.highscores = migrateHighscores(raw.highscores);
  if (isRecord(raw.daily)) {
    d.daily = {
      date: str(raw.daily.date, ''),
      best: num(raw.daily.best, 0),
      seed: num(
        raw.daily.seed,
        hashString(`moorland-mayhem-featherstorm-v1:${str(raw.daily.date, todayKey())}`),
      ),
      attempts: num(raw.daily.attempts, 0),
    };
  }
  if (isRecord(raw.progress)) {
    d.progress.xp = num(raw.progress.xp, 0);
    d.progress.level = Math.max(1, num(raw.progress.level, 1));
    d.progress.coins = num(raw.progress.coins, 0);
    d.progress.unlocked = strArray(raw.progress.unlocked);
    for (const required of ['cross_classic', 'cross_dot', 'hud_amber', 'skin_oak']) {
      if (!d.progress.unlocked.includes(required)) d.progress.unlocked.push(required);
    }
    d.progress.badges = strArray(raw.progress.badges);
    if (isRecord(raw.progress.selected)) {
      d.progress.selected = {
        crosshair: str(raw.progress.selected.crosshair, 'cross_classic'),
        hud: str(raw.progress.selected.hud, 'hud_amber'),
        weapon: str(raw.progress.selected.weapon, 'skin_oak'),
      };
    }
    // v1 speicherte Level nur bis 10 und ohne Münzen: Startkapital als Geschenk.
    if (version < 2 && d.progress.coins === 0 && d.progress.xp > 0) {
      d.progress.coins = 50 * (d.progress.level - 1);
    }
  }
  if (isRecord(raw.achievements)) {
    for (const [k, v] of Object.entries(raw.achievements)) d.achievements[k] = str(v, '');
  }
  if (isRecord(raw.challenges)) {
    d.challenges = {
      date: str(raw.challenges.date, ''),
      ids: strArray(raw.challenges.ids),
      progress: isRecord(raw.challenges.progress)
        ? Object.fromEntries(
            Object.entries(raw.challenges.progress).map(([k, v]) => [k, num(v, 0)]),
          )
        : {},
      completed: strArray(raw.challenges.completed),
    };
  }
  d.seenIntro = raw.seenIntro === true;
  d.tutorialDone = raw.tutorialDone === true;
  d.version = SAVE_VERSION;
  return d;
}
