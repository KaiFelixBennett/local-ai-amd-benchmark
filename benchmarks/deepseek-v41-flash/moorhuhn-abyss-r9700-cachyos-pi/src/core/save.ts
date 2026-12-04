import { MODES, SAVE, type ModeId } from './config';
import {
  evaluateAchievements,
  evaluateChallenges,
  emptyChallengeStates,
  type ChallengeState,
  type RunMetrics,
} from './achievements';
import {
  BADGES,
  CROSSHAIRS,
  HUD_THEMES,
  WEAPON_SKINS,
  levelForXp,
  nextLevelXp,
  unlockedCosmetics,
  xpForLevel,
} from './progression';
import type { Locale } from './i18n';
import { summarizeRun } from './scoring';

export interface Settings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  ambientVolume: number;
  fullscreen: boolean;
  quality: 'low' | 'medium' | 'high';
  shake: number;
  particles: number;
  crosshairSize: number;
  crosshairColor: string;
  colorblind: boolean;
  highContrast: boolean;
  reduceMotion: boolean;
  reduceFlashes: boolean;
  language: Locale | 'auto';
  hudTheme: string;
  weaponSkin: string;
  sensitivity: number;
}

export interface Equipped {
  crosshair: string;
  hudTheme: string;
  weaponSkin: string;
  badge: string | null;
}

export interface Progress {
  xp: number;
  level: number;
  currency: number;
  challenges: Record<string, ChallengeState>;
  achievements: Record<string, string>;
  unlocked: string[];
  equipped: Equipped;
}

export interface Stats {
  rounds: number;
  shots: number;
  hits: number;
  misses: number;
  perfects: number;
  bestCombo: number;
  bestScore: number;
  bestHit: number;
  timePlayedMs: number;
  targets: Record<string, number>;
  goldenHits: number;
  bosses: number;
  chains: number;
  feathers: number;
  dailyStreak: number;
  bestDaily: number;
  playedDays: string[];
  dailyDays: string[];
}

export interface ScoreEntry {
  score: number;
  hits: number;
  shots: number;
  perfects: number;
  bestCombo: number;
  rank: string;
  mode: string;
  map: string;
  date: string;
  accuracy: number;
  seed?: number;
}

export interface DailyRecord {
  date: string;
  seed: number;
  bestScore: number;
  plays: number;
  streak: number;
}

export interface SaveData {
  version: number;
  createdAt: string;
  updatedAt: string;
  settings: Settings;
  progress: Progress;
  stats: Stats;
  scores: ScoreEntry[];
  daily: DailyRecord;
  tutorialDone: boolean;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const DEFAULT_SETTINGS: Settings = {
  masterVolume: 0.8,
  musicVolume: 0.55,
  sfxVolume: 0.85,
  ambientVolume: 0.5,
  fullscreen: false,
  quality: 'high',
  shake: 1,
  particles: 1,
  crosshairSize: 1,
  crosshairColor: 'verdant',
  colorblind: false,
  highContrast: false,
  reduceMotion: false,
  reduceFlashes: false,
  language: 'auto',
  hudTheme: 'moss',
  weaponSkin: 'hickory',
  sensitivity: 1,
};

const DEFAULT_EQUIPPED: Equipped = {
  crosshair: 'verdant',
  hudTheme: 'moss',
  weaponSkin: 'hickory',
  badge: null,
};

export function defaultStats(): Stats {
  return {
    rounds: 0,
    shots: 0,
    hits: 0,
    misses: 0,
    perfects: 0,
    bestCombo: 0,
    bestScore: 0,
    bestHit: 0,
    timePlayedMs: 0,
    targets: {},
    goldenHits: 0,
    bosses: 0,
    chains: 0,
    feathers: 0,
    dailyStreak: 0,
    bestDaily: 0,
    playedDays: [],
    dailyDays: [],
  };
}

export function createDefaultSave(now = new Date()): SaveData {
  const iso = now.toISOString();
  return {
    version: SAVE.version,
    createdAt: iso,
    updatedAt: iso,
    settings: { ...DEFAULT_SETTINGS },
    progress: {
      xp: 0,
      level: 1,
      currency: 0,
      challenges: emptyChallengeStates(),
      achievements: {},
      unlocked: unlockedCosmetics(1),
      equipped: { ...DEFAULT_EQUIPPED },
    },
    stats: defaultStats(),
    scores: [],
    daily: { date: '', seed: 0, bestScore: 0, plays: 0, streak: 0 },
    tutorialDone: false,
  };
}

// ---------------------------------------------------------------- migration

const num = (value: unknown, fallback: number, min = -Infinity, max = Infinity): number => {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.min(max, Math.max(min, n));
};

const bool = (value: unknown, fallback: boolean): boolean =>
  typeof value === 'boolean' ? value : fallback;

const str = (value: unknown, fallback: string): string =>
  typeof value === 'string' && value.length > 0 ? value : fallback;

const object = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' ? (value as Record<string, unknown>) : {};

interface LegacyV1 {
  version?: number;
  sound?: boolean;
  music?: boolean;
  scores?: number[];
  best?: number;
}

interface LegacyV2 {
  version?: number;
  settings?: { volume?: number; music?: number };
  scores?: { score?: number; mode?: string; date?: string }[];
  stats?: { shots?: number; hits?: number; rounds?: number };
}

/**
 * Versioned migration. v1 was a tiny score list with two booleans, v2 added a stats blob.
 * Unknown fields are dropped, known fields are coerced into the current schema.
 */
export function migrateSave(raw: unknown, now = new Date()): SaveData {
  const base = createDefaultSave(now);
  const source = object(raw);
  const version = num(source['version'], 0, 0, 99);

  if (version >= 3) {
    return mergeCurrent(base, source);
  }

  if (version === 2) {
    const legacy = source as unknown as LegacyV2;
    const settings = object(source['settings']);
    base.settings.masterVolume = num(settings['volume'], base.settings.masterVolume, 0, 1);
    base.settings.musicVolume = num(settings['music'], base.settings.musicVolume, 0, 1);
    const stats = object(source['stats']);
    base.stats.shots = num(stats['shots'], 0, 0, 1e9);
    base.stats.hits = num(stats['hits'], 0, 0, 1e9);
    base.stats.rounds = num(stats['rounds'], 0, 0, 1e9);
    base.scores = normalizeScores(legacy.scores);
    base.stats.bestScore = base.scores[0]?.score ?? 0;
    return base;
  }

  if (version === 1) {
    const legacy = source as unknown as LegacyV1;
    base.settings.masterVolume = bool(legacy.sound, true) ? 0.8 : 0;
    base.settings.musicVolume = bool(legacy.music, true) ? 0.55 : 0;
    const scores = Array.isArray(legacy.scores) ? legacy.scores : [];
    base.scores = scores.map((score, index) => ({
      score: num(score, 0, 0, 1e9),
      hits: 0,
      shots: 0,
      perfects: 0,
      bestCombo: 0,
      rank: 'D',
      mode: 'classic',
      map: 'nebelfog',
      date: `legacy-${index}`,
      accuracy: 0,
    }));
    base.scores.sort((a, b) => b.score - a.score);
    base.stats.bestScore = num(legacy.best, base.scores[0]?.score ?? 0, 0, 1e9);
    return base;
  }

  // unknown / broken payload: merge whatever looks sane into a fresh save
  return mergeCurrent(base, source);
}

function mergeCurrent(base: SaveData, source: Record<string, unknown>): SaveData {
  const settings = object(source['settings']);
  base.settings = {
    ...base.settings,
    masterVolume: num(settings['masterVolume'], base.settings.masterVolume, 0, 1),
    musicVolume: num(settings['musicVolume'], base.settings.musicVolume, 0, 1),
    sfxVolume: num(settings['sfxVolume'], base.settings.sfxVolume, 0, 1),
    ambientVolume: num(settings['ambientVolume'], base.settings.ambientVolume, 0, 1),
    fullscreen: bool(settings['fullscreen'], false),
    quality: normalizeQuality(settings['quality']),
    shake: num(settings['shake'], 1, 0, 1.5),
    particles: num(settings['particles'], 1, 0, 1),
    crosshairSize: num(settings['crosshairSize'], 1, 0.5, 2),
    crosshairColor: str(settings['crosshairColor'], base.settings.crosshairColor),
    colorblind: bool(settings['colorblind'], false),
    highContrast: bool(settings['highContrast'], false),
    reduceMotion: bool(settings['reduceMotion'], false),
    reduceFlashes: bool(settings['reduceFlashes'], false),
    language: settings['language'] === 'en' || settings['language'] === 'de' ? settings['language'] : 'auto',
    hudTheme: str(settings['hudTheme'], base.settings.hudTheme),
    weaponSkin: str(settings['weaponSkin'], base.settings.weaponSkin),
    sensitivity: num(settings['sensitivity'], 1, 0.4, 2.5),
  };

  const progress = object(source['progress']);
  base.progress.xp = num(progress['xp'], 0, 0, 1e9);
  base.progress.currency = num(progress['currency'], 0, 0, 1e9);
  base.progress.level = levelForXp(base.progress.xp);
  base.progress.achievements = normalizeStringRecord(progress['achievements']);
  const challenges = object(progress['challenges']);
  for (const id of Object.keys(base.progress.challenges)) {
    const entry = object(challenges[id]);
    base.progress.challenges[id] = {
      progress: num(entry['progress'], 0, 0, 1e9),
      done: bool(entry['done'], false),
      best: num(entry['best'], 0, 0, 1e9),
    };
  }
  const equipped = object(progress['equipped']);
  base.progress.equipped = {
    crosshair: str(equipped['crosshair'], DEFAULT_EQUIPPED.crosshair),
    hudTheme: str(equipped['hudTheme'], DEFAULT_EQUIPPED.hudTheme),
    weaponSkin: str(equipped['weaponSkin'], DEFAULT_EQUIPPED.weaponSkin),
    badge: typeof equipped['badge'] === 'string' ? equipped['badge'] : null,
  };
  base.progress.unlocked = unlockedCosmetics(base.progress.level);

  const stats = object(source['stats']);
  base.stats = {
    ...base.stats,
    rounds: num(stats['rounds'], 0, 0, 1e9),
    shots: num(stats['shots'], 0, 0, 1e9),
    hits: num(stats['hits'], 0, 0, 1e9),
    misses: num(stats['misses'], 0, 0, 1e9),
    perfects: num(stats['perfects'], 0, 0, 1e9),
    bestCombo: num(stats['bestCombo'], 0, 0, 1e9),
    bestScore: num(stats['bestScore'], 0, 0, 1e9),
    bestHit: num(stats['bestHit'], 0, 0, 1e9),
    timePlayedMs: num(stats['timePlayedMs'], 0, 0, 1e12),
    targets: normalizeRecord(stats['targets']),
    goldenHits: num(stats['goldenHits'], 0, 0, 1e9),
    bosses: num(stats['bosses'], 0, 0, 1e9),
    chains: num(stats['chains'], 0, 0, 1e9),
    feathers: num(stats['feathers'], 0, 0, 1e9),
    dailyStreak: num(stats['dailyStreak'], 0, 0, 1e9),
    bestDaily: num(stats['bestDaily'], 0, 0, 1e9),
    playedDays: normalizeStringArray(stats['playedDays']),
    dailyDays: normalizeStringArray(stats['dailyDays']),
  };

  base.scores = normalizeScores(source['scores']);
  const daily = object(source['daily']);
  base.daily = {
    date: str(daily['date'], ''),
    seed: num(daily['seed'], 0, 0, 2 ** 32),
    bestScore: num(daily['bestScore'], 0, 0, 1e9),
    plays: num(daily['plays'], 0, 0, 1e6),
    streak: num(daily['streak'], 0, 0, 1e5),
  };
  base.tutorialDone = bool(source['tutorialDone'], false);
  base.createdAt = str(source['createdAt'], base.createdAt);
  base.updatedAt = new Date().toISOString();
  base.version = SAVE.version;
  return base;
}

function normalizeQuality(value: unknown): 'low' | 'medium' | 'high' {
  return value === 'low' || value === 'medium' || value === 'high' ? value : 'high';
}

function normalizeRecord(value: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [key, raw] of Object.entries(object(value))) {
    out[key] = num(raw, 0, 0, 1e9);
  }
  return out;
}

function normalizeStringRecord(value: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, raw] of Object.entries(object(value))) {
    if (typeof raw === 'string' && raw.length > 0) out[key] = raw;
  }
  return out;
}

function normalizeStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];
}

function normalizeScores(value: unknown): ScoreEntry[] {
  if (!Array.isArray(value)) return [];
  const out: ScoreEntry[] = [];
  for (const raw of value) {
    const entry = object(raw);
    const score = num(entry['score'], 0, 0, 1e9);
    if (score <= 0) continue;
    out.push({
      score,
      hits: num(entry['hits'], 0, 0, 1e6),
      shots: num(entry['shots'], 0, 0, 1e6),
      perfects: num(entry['perfects'], 0, 0, 1e6),
      bestCombo: num(entry['bestCombo'], 0, 0, 1e6),
      rank: str(entry['rank'], 'D'),
      mode: str(entry['mode'], 'classic'),
      map: str(entry['map'], 'nebelfog'),
      date: str(entry['date'], 'unknown'),
      accuracy: num(entry['accuracy'], 0, 0, 1),
      seed: typeof entry['seed'] === 'number' ? entry['seed'] : undefined,
    });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, SAVE.maxEntries);
}

// ---------------------------------------------------------------- IO

export interface LoadResult {
  save: SaveData;
  recovered: boolean;
  migrated: boolean;
}

export function loadSave(storage: StorageLike | null, now = new Date()): LoadResult {
  if (!storage) return { save: createDefaultSave(now), recovered: false, migrated: false };
  for (const key of [SAVE.key, ...SAVE.legacyKeys]) {
    let raw: string | null = null;
    try {
      raw = storage.getItem(key);
    } catch {
      continue;
    }
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as unknown;
      const migrated = num(object(parsed)['version'], 0, 0, 99) < SAVE.version;
      return { save: migrateSave(parsed, now), recovered: false, migrated };
    } catch {
      continue;
    }
  }
  return { save: createDefaultSave(now), recovered: false, migrated: false };
}

export function persistSave(storage: StorageLike | null, save: SaveData): boolean {
  if (!storage) return false;
  try {
    save.updatedAt = new Date().toISOString();
    storage.setItem(SAVE.key, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------- run application

export interface RunApplication {
  metrics: RunMetrics;
  mode: ModeId;
  map: string;
  seed: number;
  date: string;
}

export interface RunNotifications {
  levelUps: number[];
  newAchievements: string[];
  newChallenges: string[];
  newUnlocks: string[];
  newBest: boolean;
  bestDelta: number;
}

export interface AppliedRun {
  save: SaveData;
  notifications: RunNotifications;
  summary: ReturnType<typeof summarizeRun>;
}

export function applyRun(save: SaveData, run: RunApplication): AppliedRun {
  const metrics = run.metrics;
  const par = parForMode(run.mode);
  const summary = summarizeRun({
    score: metrics.score,
    hits: metrics.hits,
    shots: metrics.shots,
    perfects: metrics.perfects,
    bestCombo: metrics.bestCombo,
    bestHit: metrics.bestHit,
    par,
  });

  const previousBest = save.stats.bestScore;
  const previousLevel = save.progress.level;
  const previousUnlocks = new Set(save.progress.unlocked);

  save.stats.rounds += 1;
  save.stats.shots += metrics.shots;
  save.stats.hits += metrics.hits;
  save.stats.misses += metrics.misses;
  save.stats.perfects += metrics.perfects;
  save.stats.bestCombo = Math.max(save.stats.bestCombo, metrics.bestCombo);
  save.stats.bestScore = Math.max(save.stats.bestScore, metrics.score);
  save.stats.bestHit = Math.max(save.stats.bestHit, metrics.bestHit);
  save.stats.timePlayedMs += Math.max(0, metrics.durationMs);
  save.stats.bosses += metrics.bosses;
  save.stats.chains += metrics.chains;
  save.stats.feathers += metrics.hits;
  save.stats.goldenHits += metrics.hitsByKind['golden'] ?? 0;
  for (const [kind, count] of Object.entries(metrics.hitsByKind)) {
    save.stats.targets[kind] = (save.stats.targets[kind] ?? 0) + count;
  }
  if (!save.stats.playedDays.includes(run.date)) save.stats.playedDays.push(run.date);

  if (run.mode === 'daily') {
    const yesterday = new Date(new Date(`${run.date}T12:00:00`).getTime() - 86400000);
    const yyyy = `${yesterday.getFullYear()}-${`${yesterday.getMonth() + 1}`.padStart(2, '0')}-${`${yesterday.getDate()}`.padStart(2, '0')}`;
    if (!save.stats.dailyDays.includes(run.date)) save.stats.dailyDays.push(run.date);
    save.stats.dailyStreak = save.stats.dailyDays.includes(yyyy) ? Math.max(1, save.stats.dailyStreak) + 1 : 1;
    save.stats.bestDaily = Math.max(save.stats.bestDaily, metrics.score);
    if (save.daily.date !== run.date) {
      save.daily = { date: run.date, seed: run.seed, bestScore: 0, plays: 0, streak: save.stats.dailyStreak };
    }
    save.daily.plays += 1;
    save.daily.bestScore = Math.max(save.daily.bestScore, metrics.score);
    save.daily.streak = save.stats.dailyStreak;
  }

  save.progress.xp += summary.xp;
  save.progress.currency += summary.currency;
  save.progress.level = levelForXp(save.progress.xp);

  const challengeResult = evaluateChallenges(metrics, save.progress.challenges);
  save.progress.challenges = challengeResult.states;

  const achievementResult = evaluateAchievements({
    metrics,
    totals: {
      hits: save.stats.hits,
      goldenHits: save.stats.targets['golden'] ?? 0,
      feathers: save.stats.feathers,
      bosses: save.stats.bosses,
      chains: save.stats.chains,
      level: save.progress.level,
      playedDays: save.stats.dailyDays.length,
    },
    alreadyUnlocked: Object.keys(save.progress.achievements),
    challengeStates: save.progress.challenges,
  });
  for (const id of achievementResult) save.progress.achievements[id] = run.date;

  const unlocked = unlockedCosmetics(save.progress.level);
  const newUnlocks = unlocked.filter((id) => !previousUnlocks.has(id));
  save.progress.unlocked = unlocked;
  save.progress.equipped = sanitizeEquipped(save.progress.equipped, save.progress.level);

  save.scores.push({
    score: metrics.score,
    hits: metrics.hits,
    shots: metrics.shots,
    perfects: metrics.perfects,
    bestCombo: metrics.bestCombo,
    rank: summary.rank,
    mode: run.mode,
    map: run.map,
    date: run.date,
    accuracy: summary.accuracy,
    seed: run.seed,
  });
  save.scores = save.scores.sort((a, b) => b.score - a.score).slice(0, SAVE.maxEntries);

  const levelUps: number[] = [];
  for (let level = previousLevel + 1; level <= save.progress.level; level++) levelUps.push(level);

  save.updatedAt = new Date().toISOString();

  return {
    save,
    summary,
    notifications: {
      levelUps,
      newAchievements: achievementResult,
      newChallenges: challengeResult.newlyDone,
      newUnlocks,
      newBest: metrics.score > previousBest && previousBest > 0,
      bestDelta: metrics.score - previousBest,
    },
  };
}

function sanitizeEquipped(equipped: Equipped, level: number): Equipped {
  const has = (list: { id: string; unlockLevel: number }[], id: string): boolean => {
    const item = list.find((entry) => entry.id === id);
    return !!item && level >= item.unlockLevel;
  };
  const badgeOk = BADGES.some((badge) => badge.id === equipped.badge && level >= badge.unlockLevel);
  return {
    crosshair: has(CROSSHAIRS, equipped.crosshair) ? equipped.crosshair : 'verdant',
    hudTheme: has(HUD_THEMES, equipped.hudTheme) ? equipped.hudTheme : 'moss',
    weaponSkin: has(WEAPON_SKINS, equipped.weaponSkin) ? equipped.weaponSkin : 'hickory',
    badge: badgeOk ? equipped.badge : null,
  };
}

function parForMode(mode: ModeId): number {
  return MODES[mode]?.par ?? 48000;
}

export function xpToNext(save: SaveData): { current: number; needed: number | null } {
  const base = xpForLevel(save.progress.level);
  const next = nextLevelXp(save.progress.level);
  return { current: Math.max(0, save.progress.xp - base), needed: next === null ? null : next - base };
}

export function resetStats(save: SaveData): SaveData {
  save.stats = defaultStats();
  return save;
}

export function unlockEverything(save: SaveData): SaveData {
  save.progress.level = Math.max(save.progress.level, 10);
  save.progress.xp = Math.max(save.progress.xp, xpForLevel(10));
  save.progress.unlocked = unlockedCosmetics(save.progress.level);
  return save;
}
