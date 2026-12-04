/**
 * Savegame migration chain. Each step upgrades one major version and is
 * independently unit tested. Unknown/garbage input degrades to defaults.
 */

import type { GameModeId, Lang, MapId, QualityTier } from '../core/types';
import { LANGS } from '../i18n';
import {
  SAVE_VERSION,
  defaultDaily,
  defaultGoals,
  defaultProgress,
  defaultSave,
  defaultSettings,
  defaultStats,
  type SaveGame,
} from './schema';

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function num(value: unknown, fallback: number, min = -Infinity, max = Infinity): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.min(max, Math.max(min, value));
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return Math.min(max, Math.max(min, parsed));
  }
  return fallback;
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function str(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.length > 0 ? value : fallback;
}

function strArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === 'string' && v.length > 0);
}

const QUALITIES: QualityTier[] = ['low', 'medium', 'high'];

function quality(value: unknown, fallback: QualityTier): QualityTier {
  return QUALITIES.includes(value as QualityTier) ? (value as QualityTier) : fallback;
}

function lang(value: unknown, fallback: Lang): Lang {
  return LANGS.includes(value as Lang) ? (value as Lang) : fallback;
}

/** v1 -> v2: adds stats + goals, renames progress fields, normalises highscores. */
export function migrateV1toV2(data: UnknownRecord): UnknownRecord {
  const progress = isRecord(data.progress) ? data.progress : {};
  const highscores = Array.isArray(data.highscores) ? data.highscores : [];
  return {
    ...data,
    version: 2,
    progress: {
      xp: num(progress.xpPoints, num(progress.xp, 0, 0)),
      level: num(progress.level, 1, 1),
      coins: num(progress.coins, 0, 0),
      ownedCosmetics: strArray(progress.ownedCosmetics),
      equippedCrosshair: str(progress.equippedCrosshair, 'crosshair.ring'),
      equippedHudSkin: str(progress.equippedHudSkin, 'hud.classic'),
      equippedWeaponSkin: str(progress.equippedWeaponSkin, 'weapon.moorland'),
      tutorialSeen: progress.tutorialSeen === true,
      seenTargets: strArray(progress.seenTargets),
    },
    stats: isRecord(data.stats) ? data.stats : defaultStats(),
    goals: isRecord(data.goals) ? data.goals : defaultGoals(),
    highscores: highscores.map((entry) => {
      if (!isRecord(entry)) return entry;
      return {
        ...entry,
        id: str(entry.id, `hs-${String(entry.when ?? Date.now())}-${String(entry.score ?? 0)}`),
        score: num(entry.score, 0, 0),
        mode: str(entry.mode, 'classic'),
        map: str(entry.map, 'nebelmoor'),
        rank: str(entry.rank, 'D'),
        dateISO: str(entry.dateISO, str(entry.when, new Date(0).toISOString())),
        seed: num(entry.seed, 0, 0),
        accuracy: num(entry.accuracy, 0, 0, 1),
        maxCombo: num(entry.maxCombo, 0, 0),
      };
    }),
  };
}

/** v2 -> v3: settings expansion (ambient, accessibility, cosmetics), daily record. */
export function migrateV2toV3(data: UnknownRecord): UnknownRecord {
  const settings = isRecord(data.settings) ? data.settings : {};
  const stats = isRecord(data.stats) ? data.stats : {};
  const daily = isRecord(data.daily) ? data.daily : {};
  const statsDefaults = defaultStats();
  return {
    ...data,
    version: 3,
    settings: {
      lang: lang(settings.language, lang(settings.lang, defaultSettings().lang)),
      master: num(settings.master, 0.8, 0, 1),
      music: num(settings.musicVol, num(settings.music, 0.7, 0, 1), 0, 1),
      sfx: num(settings.sfx, 0.9, 0, 1),
      ambient: num(settings.ambient, 0.55, 0, 1),
      quality: quality(settings.quality, 'high'),
      screenShake: num(settings.shake, num(settings.screenShake, 0.75, 0, 1), 0, 1),
      particleDensity: num(settings.particles, num(settings.particleDensity, 1, 0, 1), 0, 1),
      crosshairSize: num(settings.crosshairSize, 1, 0.6, 1.8),
      crosshairColor: str(settings.crosshairColor, 'bone'),
      crosshairStyle: str(settings.crosshairStyle, 'ring'),
      hudSkin: str(settings.hudSkin, 'classic'),
      weaponSkin: str(settings.weaponSkin, 'moorland'),
      colorblind: ['off', 'deuteranopia', 'protanopia', 'tritanopia'].includes(
        settings.colorblind as string,
      )
        ? (settings.colorblind as SaveGame['settings']['colorblind'])
        : 'off',
      highContrast: settings.highContrast === true,
      reducedMotion: settings.reducedMotion === true,
      reducedFlash: settings.reducedFlash === true,
      showFps: settings.showFps === true,
      gamepadEnabled: settings.gamepadEnabled !== false,
    },
    stats: {
      ...statsDefaults,
      ...stats,
      // v2 stored secrets as a plain counter; v3 stores discovered ids per map
      secretsFoundByMap: isRecord(stats.secretsFoundByMap)
        ? sanitizeSecrets(stats.secretsFoundByMap)
        : {},
      secretChainsFound: strArray(stats.secretChainsFound),
      targetsHitById: isRecord(stats.targetsHitById) ? sanitizeCounts(stats.targetsHitById) : {},
      perMode: isRecord(stats.perMode) ? sanitizeBuckets(stats.perMode) : {},
      perMap: isRecord(stats.perMap) ? sanitizeBuckets(stats.perMap) : {},
    },
    daily: {
      dateKey: str(daily.dateKey, ''),
      seed: num(daily.seed, 0, 0),
      bestScore: num(daily.bestScore, 0, 0),
      rank: str(daily.rank, 'D'),
      attempts: num(daily.attempts, 0, 0),
      completedISO: typeof daily.completedISO === 'string' ? daily.completedISO : null,
    },
    goals: isRecord(data.goals)
      ? {
          challengesCompleted: isRecord(data.goals.challengesCompleted)
            ? sanitizeDates(data.goals.challengesCompleted)
            : {},
          achievementsUnlocked: strArray(data.goals.achievementsUnlocked),
          seenIntro: data.goals.seenIntro === true,
        }
      : defaultGoals(),
  };
}

function sanitizeCounts(record: UnknownRecord): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [key, value] of Object.entries(record)) {
    const n = num(value, 0, 0);
    if (n > 0) out[key] = n;
  }
  return out;
}

function sanitizeBuckets(record: UnknownRecord): Record<string, { rounds: number; bestScore: number; totalScore: number }> {
  const out: Record<string, { rounds: number; bestScore: number; totalScore: number }> = {};
  for (const [key, value] of Object.entries(record)) {
    if (!isRecord(value)) continue;
    out[key] = {
      rounds: num(value.rounds, 0, 0),
      bestScore: num(value.bestScore, 0, 0),
      totalScore: num(value.totalScore, 0, 0),
    };
  }
  return out;
}

function sanitizeSecrets(record: UnknownRecord): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(record)) {
    const list = strArray(value);
    if (list.length > 0) out[key] = list;
  }
  return out;
}

function sanitizeDates(record: UnknownRecord): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(record)) {
    if (typeof value === 'string') out[key] = value;
  }
  return out;
}

/** Final pass: guarantee every field exists and is inside its legal range. */
export function sanitizeSave(input: unknown, dateKey: string, seed: number): SaveGame {
  const base = defaultSave(dateKey, seed);
  if (!isRecord(input)) return base;

  const settings = isRecord(input.settings) ? input.settings : {};
  const progress = isRecord(input.progress) ? input.progress : {};
  const stats = isRecord(input.stats) ? input.stats : {};
  const goals = isRecord(input.goals) ? input.goals : {};
  const daily = isRecord(input.daily) ? input.daily : {};
  const d = defaultSettings();
  const p = defaultProgress();
  const s = defaultStats();

  const highscoresRaw = Array.isArray(input.highscores) ? input.highscores : [];
  const highscores = highscoresRaw
    .filter(isRecord)
    .map((entry, i) => ({
      id: str(entry.id, `hs-${i}-${String(entry.score ?? 0)}`),
      score: num(entry.score, 0, 0),
      mode: str(entry.mode, 'classic') as GameModeId,
      map: str(entry.map, 'nebelmoor') as MapId,
      rank: str(entry.rank, 'D'),
      dateISO: str(entry.dateISO, new Date().toISOString()),
      seed: num(entry.seed, 0, 0),
      accuracy: num(entry.accuracy, 0, 0, 1),
      maxCombo: num(entry.maxCombo, 0, 0),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 60);

  return {
    version: SAVE_VERSION,
    settings: {
      lang: lang(settings.lang, d.lang),
      master: num(settings.master, d.master, 0, 1),
      music: num(settings.music, d.music, 0, 1),
      sfx: num(settings.sfx, d.sfx, 0, 1),
      ambient: num(settings.ambient, d.ambient, 0, 1),
      quality: quality(settings.quality, d.quality),
      screenShake: num(settings.screenShake, d.screenShake, 0, 1),
      particleDensity: num(settings.particleDensity, d.particleDensity, 0, 1),
      crosshairSize: num(settings.crosshairSize, d.crosshairSize, 0.6, 1.8),
      crosshairColor: str(settings.crosshairColor, d.crosshairColor),
      crosshairStyle: str(settings.crosshairStyle, d.crosshairStyle),
      hudSkin: str(settings.hudSkin, d.hudSkin),
      weaponSkin: str(settings.weaponSkin, d.weaponSkin),
      colorblind: settings.colorblind as SaveGame['settings']['colorblind'],
      highContrast: bool(settings.highContrast, d.highContrast),
      reducedMotion: bool(settings.reducedMotion, d.reducedMotion),
      reducedFlash: bool(settings.reducedFlash, d.reducedFlash),
      showFps: bool(settings.showFps, d.showFps),
      gamepadEnabled: bool(settings.gamepadEnabled, d.gamepadEnabled),
    },
    progress: {
      xp: num(progress.xp, p.xp, 0),
      level: num(progress.level, p.level, 1),
      coins: num(progress.coins, p.coins, 0),
      ownedCosmetics: Array.from(new Set([...p.ownedCosmetics, ...strArray(progress.ownedCosmetics)])),
      equippedCrosshair: str(progress.equippedCrosshair, p.equippedCrosshair),
      equippedHudSkin: str(progress.equippedHudSkin, p.equippedHudSkin),
      equippedWeaponSkin: str(progress.equippedWeaponSkin, p.equippedWeaponSkin),
      tutorialSeen: bool(progress.tutorialSeen, p.tutorialSeen),
      seenTargets: strArray(progress.seenTargets),
    },
    stats: {
      ...s,
      ...(isRecord(stats) ? stats : {}),
      roundsPlayed: num(stats.roundsPlayed, s.roundsPlayed, 0),
      totalShots: num(stats.totalShots, s.totalShots, 0),
      totalHits: num(stats.totalHits, s.totalHits, 0),
      totalMisses: num(stats.totalMisses, s.totalMisses, 0),
      totalScore: num(stats.totalScore, s.totalScore, 0),
      totalPerfect: num(stats.totalPerfect, s.totalPerfect, 0),
      bestScore: num(stats.bestScore, s.bestScore, 0),
      bestCombo: num(stats.bestCombo, s.bestCombo, 0),
      bestMultiplier: num(stats.bestMultiplier, s.bestMultiplier, 1),
      timePlayedSec: num(stats.timePlayedSec, s.timePlayedSec, 0),
      bossKills: num(stats.bossKills, s.bossKills, 0),
      chainsCompleted: num(stats.chainsCompleted, s.chainsCompleted, 0),
      secretChainsFound: strArray(stats.secretChainsFound),
      envHits: num(stats.envHits, s.envHits, 0),
      eventsSeen: num(stats.eventsSeen, s.eventsSeen, 0),
      secretsFoundByMap: sanitizeSecrets(isRecord(stats.secretsFoundByMap) ? stats.secretsFoundByMap : {}),
      targetsHitById: sanitizeCounts(isRecord(stats.targetsHitById) ? stats.targetsHitById : {}),
      perMode: sanitizeBuckets(isRecord(stats.perMode) ? stats.perMode : {}),
      perMap: sanitizeBuckets(isRecord(stats.perMap) ? stats.perMap : {}),
      noMissRounds: num(stats.noMissRounds, s.noMissRounds, 0),
      multikillBest: num(stats.multikillBest, s.multikillBest, 0),
      longestStreak: num(stats.longestStreak, s.longestStreak, 0),
      dailyCompletions: num(stats.dailyCompletions, s.dailyCompletions, 0),
    },
    highscores,
    daily: {
      dateKey: str(daily.dateKey, ''),
      seed: num(daily.seed, 0, 0),
      bestScore: num(daily.bestScore, 0, 0),
      rank: str(daily.rank, 'D'),
      attempts: num(daily.attempts, 0, 0),
      completedISO: typeof daily.completedISO === 'string' ? daily.completedISO : null,
    },
    goals: {
      challengesCompleted: sanitizeDates(isRecord(goals.challengesCompleted) ? goals.challengesCompleted : {}),
      achievementsUnlocked: strArray(goals.achievementsUnlocked),
      seenIntro: bool(goals.seenIntro, false),
    },
    updatedAt: str(input.updatedAt, new Date().toISOString()),
  };
}

type Migration = (data: UnknownRecord) => UnknownRecord;

const MIGRATIONS: Record<number, Migration> = {
  1: migrateV1toV2,
  2: migrateV2toV3,
};

/** Runs the whole chain, then sanitizes. Safe for any input. */
export function migrateSave(raw: unknown, dateKey: string, seed: number): SaveGame {
  if (!isRecord(raw)) {
    return defaultSave(dateKey, seed);
  }
  let data: UnknownRecord = { ...raw };
  let version = num(data.version, 0, 0);
  if (version <= 0) version = 1; // legacy saves had no version field
  let guard = 0;
  while (version < SAVE_VERSION && guard < 16) {
    const step = MIGRATIONS[version];
    if (!step) break;
    data = step(data);
    const next = num(data.version, version + 1, 0);
    version = next > version ? next : version + 1;
    guard++;
  }
  if (version > SAVE_VERSION) {
    // future save from a newer build: keep it but clamp to current known shape
    return sanitizeSave(data, dateKey, seed);
  }
  const sanitized = sanitizeSave(data, dateKey, seed);
  if (!sanitized.daily.dateKey) {
    sanitized.daily = defaultDaily(dateKey, seed);
  }
  return sanitized;
}
