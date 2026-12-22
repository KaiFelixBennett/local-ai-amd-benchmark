import { ACHIEVEMENTS_BY_ID, evaluateAchievements } from '../config/achievements';
import { CROSSHAIR_COLORS, CURRENT_SAVE_VERSION, HUD_THEME_IDS, QUALITY_LEVELS, RETICLE_IDS, WEAPON_SKIN_IDS, type CrosshairColorId, type HudThemeId, type QualityLevel, type ReticleId, type WeaponSkinId } from '../config/constants';
import { STARTER_COSMETICS } from '../config/cosmetics';
import { MAP_CONFIGS, MAP_IDS, type MapId } from '../config/maps';
import { MODE_CONFIGS, PUBLIC_MODE_IDS, type ModeId, type PublicModeId } from '../config/modes';
import { TARGET_IDS } from '../config/targets';
import { bestScoreFor, featherRewardForRound, levelFromXp, newlyUnlockedAtLevel, xpRewardForRound } from './progression';
import type {
  DailyRecord,
  HighscoreEntry,
  LanguageCode,
  LifetimeStats,
  PlayerProfile,
  Rank,
  RoundResultPackage,
  RoundSummary,
  SaveData,
  Settings,
  TargetHits,
  VolumeSettings,
} from './types';

export const VALID_RANKS: readonly Rank[] = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];

export function createEmptyTargetHits(): TargetHits {
  return Object.fromEntries(TARGET_IDS.map((id) => [id, 0])) as unknown as TargetHits;
}

export function createDefaultVolumes(): VolumeSettings {
  return { master: 0.8, music: 0.58, sfx: 0.86, ambient: 0.55 };
}

export function createDefaultSettings(language: LanguageCode = 'de'): Settings {
  return {
    volumes: createDefaultVolumes(),
    language,
    fullscreen: false,
    quality: 'high',
    screenShake: 0.75,
    particleDensity: 1,
    reticleSize: 1,
    reticleColor: 'cream',
    colorblindMode: false,
    highContrastHits: false,
    reducedMotion: false,
    reducedFlashes: false,
    hudTheme: 'classic',
    weaponSkin: 'walnut',
    reticle: 'cross',
    keyBindings: { reload: 'R', pause: 'Escape', fullscreen: 'F' },
  };
}

export function createDefaultStats(): LifetimeStats {
  return {
    totalShots: 0,
    totalHits: 0,
    totalMisses: 0,
    totalPerfectHits: 0,
    totalScore: 0,
    bestCombo: 0,
    bestScore: 0,
    roundsPlayed: 0,
    playTimeMs: 0,
    roundsByMode: {},
    roundsByMap: {},
    hitsByTarget: createEmptyTargetHits(),
    bestAccuracy: 0,
    envObjectsHit: 0,
    hiddenFound: 0,
    chainsTriggered: 0,
    bestChain: 0,
    bossesDefeated: 0,
    swarmsCleared: 0,
    quickSwarms: 0,
    goldDuringStorm: 0,
    flawlessRounds: 0,
    dailyRounds: 0,
    balloonsPopped: 0,
    bestReactionMs: null,
    maxMultiplier: 1,
  };
}

export function createDefaultProfile(): PlayerProfile {
  return {
    xp: 0,
    feathers: 0,
    achievements: [],
    achievementBest: {},
    discoveredObjects: {},
    highscores: [],
    dailyRecords: {},
    stats: createDefaultStats(),
    tutorialDone: false,
    seenIntro: false,
    cosmetics: [...STARTER_COSMETICS],
  };
}

export function createDefaultSave(language: LanguageCode = 'de'): SaveData {
  return {
    version: CURRENT_SAVE_VERSION,
    updatedAt: new Date().toISOString(),
    settings: createDefaultSettings(language),
    profile: createDefaultProfile(),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asNonNegative(value: unknown, fallback = 0): number {
  return Math.max(0, asNumber(value, fallback));
}

function asString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.length > 0 ? value : fallback;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item): item is string => typeof item === 'string'))];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function mergeUnknown(base: unknown, extra: unknown): unknown {
  if (Array.isArray(base)) return Array.isArray(extra) ? extra : base;
  if (isRecord(base)) {
    if (!isRecord(extra)) return base;
    const result: Record<string, unknown> = { ...base };
    for (const [key, value] of Object.entries(extra)) {
      if (key in base) result[key] = mergeUnknown(base[key], value);
      else if (isRecord(value)) result[key] = mergeUnknown({}, value);
      else result[key] = value;
    }
    return result;
  }
  if (typeof base === 'number') return asNumber(extra, base);
  if (typeof base === 'boolean') return typeof extra === 'boolean' ? extra : base;
  if (typeof base === 'string') return typeof extra === 'string' ? extra : base;
  return extra;
}

function migrateV1toV2(doc: Record<string, unknown>): Record<string, unknown> {
  const next: Record<string, unknown> = { ...doc };
  const rawSettings = isRecord(doc.settings) ? doc.settings : {};
  const volumes = isRecord(rawSettings.volumes)
    ? rawSettings.volumes
    : {
        master: clamp(asNumber(rawSettings.volume ?? rawSettings.master, 0.8), 0, 1),
        music: 0.58,
        sfx: 0.86,
        ambient: 0.55,
      };
  next.settings = { ...rawSettings, volumes };
  delete (next.settings as Record<string, unknown>).volume;

  const progress = isRecord(doc.progress) ? doc.progress : {};
  const profile = isRecord(doc.profile) ? doc.profile : {};
  const stats = isRecord(doc.stats) ? doc.stats : isRecord(progress.stats) ? progress.stats : {};
  const rawScores = Array.isArray(doc.highscores) ? doc.highscores : [];
  const highscores = rawScores
    .filter(isRecord)
    .map((entry) => ({
      score: asNonNegative(entry.score),
      accuracy: clamp(asNumber(entry.accuracy, 0), 0, 1),
      maxCombo: asNonNegative(entry.maxCombo),
      rank: VALID_RANKS.includes(entry.rank as Rank) ? entry.rank : 'D',
      date: asString(entry.date, new Date().toISOString()),
      seed: asNonNegative(entry.seed),
      modeId: asString(entry.modeId ?? entry.mode, 'classic'),
      mapId: asString(entry.mapId ?? entry.map, 'nebelmoor'),
      hits: asNonNegative(entry.hits),
      perfectHits: asNonNegative(entry.perfectHits),
      dailyKey: typeof entry.dailyKey === 'string' ? entry.dailyKey : undefined,
    }));
  next.profile = {
    ...profile,
    xp: asNonNegative(progress.xp ?? profile.xp),
    feathers: asNonNegative(progress.coins ?? progress.feathers ?? profile.feathers),
    highscores,
    stats,
    tutorialDone: Boolean(progress.tutorialDone ?? profile.tutorialDone),
  };
  delete next.progress;
  delete next.stats;
  delete next.highscores;
  next.version = 2;
  return next;
}

function migrateV2toV3(doc: Record<string, unknown>): Record<string, unknown> {
  return { ...doc, version: 3 };
}

function normalizeHitsByTarget(value: unknown): TargetHits {
  const base = createEmptyTargetHits();
  if (!isRecord(value)) return base;
  for (const id of TARGET_IDS) base[id] = asNonNegative(value[id]);
  return base;
}

function normalizeMapId(value: unknown): MapId {
  return typeof value === 'string' && MAP_IDS.includes(value as MapId) ? (value as MapId) : 'nebelmoor';
}

function normalizeHighscores(value: unknown): HighscoreEntry[] {
  if (!Array.isArray(value)) return [];
  const result: HighscoreEntry[] = [];
  for (const entry of value) {
    if (!isRecord(entry)) continue;
    const modeId = asString(entry.modeId, 'classic');
    const mapId = asString(entry.mapId, 'nebelmoor');
    if (!PUBLIC_MODE_IDS.includes(modeId as PublicModeId) || !MAP_IDS.includes(mapId as MapId)) continue;
    result.push({
      score: Math.round(asNonNegative(entry.score)),
      accuracy: clamp(asNumber(entry.accuracy, 0), 0, 1),
      maxCombo: Math.round(asNonNegative(entry.maxCombo)),
      rank: VALID_RANKS.includes(entry.rank as Rank) ? (entry.rank as Rank) : 'D',
      date: asString(entry.date, new Date().toISOString()),
      seed: asNonNegative(entry.seed),
      modeId: modeId as PublicModeId,
      mapId: mapId as MapId,
      hits: Math.round(asNonNegative(entry.hits)),
      perfectHits: Math.round(asNonNegative(entry.perfectHits)),
      dailyKey: typeof entry.dailyKey === 'string' ? entry.dailyKey : undefined,
    });
  }
  return result.slice(0, 100);
}

function normalizeDailyRecords(value: unknown): Record<string, DailyRecord> {
  if (!isRecord(value)) return {};
  const result: Record<string, DailyRecord> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (!isRecord(entry)) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
    result[key] = {
      dateKey: key,
      score: Math.round(asNonNegative(entry.score)),
      rank: VALID_RANKS.includes(entry.rank as Rank) ? (entry.rank as Rank) : 'D',
      accuracy: clamp(asNumber(entry.accuracy, 0), 0, 1),
      seed: asNonNegative(entry.seed),
      mapId: normalizeMapId(entry.mapId),
    };
  }
  return result;
}

function normalizeSettings(value: unknown, fallbackLanguage: LanguageCode): Settings {
  const base = createDefaultSettings(fallbackLanguage);
  const raw = isRecord(value) ? value : {};
  const volumesRaw = isRecord(raw.volumes) ? raw.volumes : {};
  const keysRaw = isRecord(raw.keyBindings) ? raw.keyBindings : {};
  const quality = QUALITY_LEVELS.includes(raw.quality as QualityLevel) ? (raw.quality as QualityLevel) : base.quality;
  const hudTheme = HUD_THEME_IDS.includes(raw.hudTheme as HudThemeId) ? (raw.hudTheme as HudThemeId) : base.hudTheme;
  const reticle = RETICLE_IDS.includes(raw.reticle as ReticleId) ? (raw.reticle as ReticleId) : base.reticle;
  const weaponSkin = WEAPON_SKIN_IDS.includes(raw.weaponSkin as WeaponSkinId) ? (raw.weaponSkin as WeaponSkinId) : base.weaponSkin;
  const reticleColor = CROSSHAIR_COLORS.includes(raw.reticleColor as CrosshairColorId)
    ? (raw.reticleColor as CrosshairColorId)
    : base.reticleColor;
  const language: LanguageCode = raw.language === 'en' || raw.language === 'de' ? raw.language : fallbackLanguage;
  return {
    volumes: {
      master: clamp(asNumber(volumesRaw.master, base.volumes.master), 0, 1),
      music: clamp(asNumber(volumesRaw.music, base.volumes.music), 0, 1),
      sfx: clamp(asNumber(volumesRaw.sfx, base.volumes.sfx), 0, 1),
      ambient: clamp(asNumber(volumesRaw.ambient, base.volumes.ambient), 0, 1),
    },
    language,
    fullscreen: typeof raw.fullscreen === 'boolean' ? raw.fullscreen : base.fullscreen,
    quality,
    screenShake: clamp(asNumber(raw.screenShake, base.screenShake), 0, 1),
    particleDensity: clamp(asNumber(raw.particleDensity, base.particleDensity), 0.2, 1),
    reticleSize: clamp(asNumber(raw.reticleSize, base.reticleSize), 0.75, 1.5),
    reticleColor,
    colorblindMode: typeof raw.colorblindMode === 'boolean' ? raw.colorblindMode : base.colorblindMode,
    highContrastHits: typeof raw.highContrastHits === 'boolean' ? raw.highContrastHits : base.highContrastHits,
    reducedMotion: typeof raw.reducedMotion === 'boolean' ? raw.reducedMotion : base.reducedMotion,
    reducedFlashes: typeof raw.reducedFlashes === 'boolean' ? raw.reducedFlashes : base.reducedFlashes,
    hudTheme,
    weaponSkin,
    reticle,
    keyBindings: {
      reload: asString(keysRaw.reload, base.keyBindings.reload).slice(0, 20),
      pause: asString(keysRaw.pause, base.keyBindings.pause).slice(0, 20),
      fullscreen: asString(keysRaw.fullscreen, base.keyBindings.fullscreen).slice(0, 20),
    },
  };
}

function normalizeStats(value: unknown): LifetimeStats {
  const base = createDefaultStats();
  const raw = isRecord(value) ? value : {};
  const stats: LifetimeStats = {
    totalShots: Math.round(asNonNegative(raw.totalShots, base.totalShots)),
    totalHits: Math.round(asNonNegative(raw.totalHits, base.totalHits)),
    totalMisses: Math.round(asNonNegative(raw.totalMisses, base.totalMisses)),
    totalPerfectHits: Math.round(asNonNegative(raw.totalPerfectHits, base.totalPerfectHits)),
    totalScore: Math.round(asNonNegative(raw.totalScore, base.totalScore)),
    bestCombo: Math.round(asNonNegative(raw.bestCombo, base.bestCombo)),
    bestScore: Math.round(asNonNegative(raw.bestScore, base.bestScore)),
    roundsPlayed: Math.round(asNonNegative(raw.roundsPlayed, base.roundsPlayed)),
    playTimeMs: Math.round(asNonNegative(raw.playTimeMs, base.playTimeMs)),
    roundsByMode: {},
    roundsByMap: {},
    hitsByTarget: normalizeHitsByTarget(raw.hitsByTarget),
    bestAccuracy: clamp(asNumber(raw.bestAccuracy, base.bestAccuracy), 0, 1),
    envObjectsHit: Math.round(asNonNegative(raw.envObjectsHit)),
    hiddenFound: Math.round(asNonNegative(raw.hiddenFound)),
    chainsTriggered: Math.round(asNonNegative(raw.chainsTriggered)),
    bestChain: Math.round(asNonNegative(raw.bestChain)),
    bossesDefeated: Math.round(asNonNegative(raw.bossesDefeated)),
    swarmsCleared: Math.round(asNonNegative(raw.swarmsCleared)),
    quickSwarms: Math.round(asNonNegative(raw.quickSwarms)),
    goldDuringStorm: Math.round(asNonNegative(raw.goldDuringStorm)),
    flawlessRounds: Math.round(asNonNegative(raw.flawlessRounds)),
    dailyRounds: Math.round(asNonNegative(raw.dailyRounds)),
    balloonsPopped: Math.round(asNonNegative(raw.balloonsPopped)),
    bestReactionMs: raw.bestReactionMs === null || raw.bestReactionMs === undefined ? null : asNonNegative(raw.bestReactionMs),
    maxMultiplier: Math.max(1, asNumber(raw.maxMultiplier, base.maxMultiplier)),
  };
  if (isRecord(raw.roundsByMode)) {
    for (const mode of Object.keys(MODE_CONFIGS)) {
      const count = raw.roundsByMode[mode];
      if (typeof count === 'number') stats.roundsByMode[mode as ModeId] = Math.round(Math.max(0, count));
    }
  }
  if (isRecord(raw.roundsByMap)) {
    for (const map of MAP_IDS) {
      const count = raw.roundsByMap[map];
      if (typeof count === 'number') stats.roundsByMap[map] = Math.round(Math.max(0, count));
    }
  }
  return stats;
}

function normalizeCosmetics(value: unknown): string[] {
  const allowed = new Set<string>(STARTER_COSMETICS);
  for (const id of asStringArray(value)) allowed.add(id);
  return [...allowed];
}

function normalizeProfile(value: unknown): PlayerProfile {
  const raw = isRecord(value) ? value : {};
  const discoveredRaw = isRecord(raw.discoveredObjects) ? raw.discoveredObjects : {};
  const discoveredObjects: Partial<Record<MapId, string[]>> = {};
  for (const mapId of MAP_IDS) {
    const ids = asStringArray(discoveredRaw[mapId]).filter((id) => MAP_CONFIGS[mapId].objects.some((o) => o.id === id));
    if (ids.length > 0) discoveredObjects[mapId] = ids;
  }
  const bestRaw = isRecord(raw.achievementBest) ? raw.achievementBest : {};
  const achievementBest: Record<string, number> = {};
  for (const [key, entry] of Object.entries(bestRaw)) {
    if (key in ACHIEVEMENTS_BY_ID) achievementBest[key] = asNonNegative(entry);
  }
  const achievements = asStringArray(raw.achievements).filter((id) => id in ACHIEVEMENTS_BY_ID);
  const profile: PlayerProfile = {
    xp: Math.round(asNonNegative(raw.xp)),
    feathers: Math.round(asNonNegative(raw.feathers)),
    achievements,
    achievementBest,
    discoveredObjects,
    highscores: normalizeHighscores(raw.highscores),
    dailyRecords: normalizeDailyRecords(raw.dailyRecords),
    stats: normalizeStats(raw.stats),
    tutorialDone: Boolean(raw.tutorialDone),
    seenIntro: Boolean(raw.seenIntro),
    cosmetics: normalizeCosmetics(raw.cosmetics),
  };
  return profile;
}

function sanitizeSave(doc: Record<string, unknown>, fallbackLanguage: LanguageCode): SaveData {
  const base = createDefaultSave(fallbackLanguage);
  const merged = mergeUnknown(base, doc);
  const record = isRecord(merged) ? merged : {};
  return {
    version: CURRENT_SAVE_VERSION,
    updatedAt: new Date().toISOString(),
    settings: normalizeSettings(record.settings, fallbackLanguage),
    profile: normalizeProfile(record.profile),
  };
}

/**
 * Migriert beliebige ältere oder beschädigte Save-Daten auf das aktuelle Schema.
 * - v0 (ohne Version) / v1: flache Struktur (progress, stats, highscores, settings.volume)
 * - v2: verschachteltes Profil, aber ohne Daily-Records und neuere Einstellungen
 * - v3: aktuelles Schema
 */
export function migrateSave(raw: unknown, fallbackLanguage: LanguageCode = 'de'): SaveData {
  if (!isRecord(raw)) return createDefaultSave(fallbackLanguage);
  let doc: Record<string, unknown> = { ...raw };
  const version = typeof doc.version === 'number' ? doc.version : 0;
  if (version < 2) doc = migrateV1toV2(doc);
  if (version < 3) doc = migrateV2toV3(doc);
  return sanitizeSave(doc, fallbackLanguage);
}

export function applySettingsPatch(save: SaveData, patch: Partial<Settings>): SaveData {
  const merged = { ...save.settings, ...patch, volumes: patch.volumes ?? save.settings.volumes };
  return {
    ...save,
    updatedAt: new Date().toISOString(),
    settings: normalizeSettings(merged, save.settings.language),
  };
}

function addCount<T extends string>(map: Partial<Record<T, number>>, key: T, amount = 1): void {
  map[key] = (map[key] ?? 0) + amount;
}

export interface HighscoreOutcome {
  entries: HighscoreEntry[];
  highscore: HighscoreEntry | null;
  previousBest: number | null;
  isNewRecord: boolean;
  newRankPosition: number | null;
}

export function insertHighscore(entries: HighscoreEntry[], entry: HighscoreEntry): HighscoreOutcome {
  const applicable = entries
    .filter((item) => item.modeId === entry.modeId && item.mapId === entry.mapId)
    .sort((a, b) => b.score - a.score);
  const previousBest = applicable.length > 0 ? (applicable[0]?.score ?? 0) : null;
  const isNewRecord = previousBest === null ? entry.score > 0 : entry.score > previousBest;
  if (entry.score <= 0) {
    return { entries, highscore: null, previousBest, isNewRecord: false, newRankPosition: null };
  }
  const nextEntries = sortAndLimitHighscores([...entries, entry]);
  const rankList = nextEntries
    .filter((item) => item.modeId === entry.modeId && item.mapId === entry.mapId)
    .sort((a, b) => b.score - a.score);
  const position = rankList.findIndex(
    (item) => item.score === entry.score && item.date === entry.date && item.seed === entry.seed,
  );
  const saved = position >= 0;
  return {
    entries: nextEntries,
    highscore: saved ? entry : null,
    previousBest,
    isNewRecord,
    newRankPosition: saved ? position + 1 : null,
  };
}

function sortAndLimitHighscores(entryList: HighscoreEntry[]): HighscoreEntry[] {
  const sorted = [...entryList].sort((a, b) => b.score - a.score);
  const counts = new Map<string, number>();
  const result: HighscoreEntry[] = [];
  for (const entry of sorted) {
    const key = `${entry.modeId}|${entry.mapId}`;
    const count = counts.get(key) ?? 0;
    if (count >= 10) continue;
    counts.set(key, count + 1);
    result.push(entry);
  }
  return result;
}

/**
 * Verarbeitet eine abgeschlossene Runde: Highscores, Daily-Record, Statistiken,
 * XP, Währung, Levelaufstiege, Achievements und Entdeckungen.
 */
export function finalizeRound(save: SaveData, summary: RoundSummary): { save: SaveData; result: RoundResultPackage } {
  const mode = MODE_CONFIGS[summary.modeId];
  const tutorial = mode.tutorial;
  const profile: PlayerProfile = {
    ...save.profile,
    stats: { ...save.profile.stats },
    dailyRecords: { ...save.profile.dailyRecords },
    discoveredObjects: { ...save.profile.discoveredObjects },
    highscores: [...save.profile.highscores],
  };
  const stats = profile.stats;
  const modeForStats: ModeId = summary.modeId;
  stats.roundsPlayed += 1;
  stats.totalShots += summary.shots;
  stats.totalHits += summary.hits;
  stats.totalMisses += summary.misses;
  stats.totalPerfectHits += summary.perfectHits;
  stats.totalScore += Math.max(0, summary.score);
  stats.bestCombo = Math.max(stats.bestCombo, summary.maxCombo);
  stats.bestScore = Math.max(stats.bestScore, summary.score);
  stats.playTimeMs += summary.elapsedMs;
  addCount(stats.roundsByMode, modeForStats);
  addCount(stats.roundsByMap, summary.mapId);
  for (const id of TARGET_IDS) {
    const hits = summary.targetsHit[id] ?? 0;
    if (hits > 0) stats.hitsByTarget[id] += hits;
  }
  stats.bestAccuracy = Math.max(stats.bestAccuracy, summary.accuracy);
  stats.envObjectsHit += summary.flags.envObjectsHit;
  stats.hiddenFound += summary.flags.hiddenFound;
  stats.chainsTriggered += summary.flags.chainsTriggered;
  stats.bestChain = Math.max(stats.bestChain, summary.flags.chainBest);
  stats.bossesDefeated += summary.flags.bossesDefeated;
  stats.swarmsCleared += summary.flags.swarmsCleared;
  stats.quickSwarms += summary.flags.quickSwarms;
  stats.goldDuringStorm += summary.flags.goldDuringStorm ? 1 : 0;
  stats.dailyRounds += summary.modeId === 'daily' ? 1 : 0;
  stats.balloonsPopped += summary.flags.balloonsPopped;
  if (summary.averageReactionMs > 0) {
    stats.bestReactionMs =
      stats.bestReactionMs === null
        ? summary.averageReactionMs
        : Math.min(stats.bestReactionMs, summary.averageReactionMs);
  }
  if (summary.shots > 0 && summary.misses === 0 && summary.hits > 0) stats.flawlessRounds += 1;
  stats.maxMultiplier = Math.max(
    stats.maxMultiplier,
    Math.min(mode.maxMultiplier, 1 + summary.maxCombo * mode.comboStep),
  );

  const discovered = new Set(profile.discoveredObjects[summary.mapId] ?? []);
  for (const id of summary.flags.discoveredObjectIds) discovered.add(id);
  profile.discoveredObjects[summary.mapId] = [...discovered];

  const previousBest = tutorial ? null : bestScoreFor(profile.highscores, summary.modeId, summary.mapId);
  let highscoreInserted = false;
  if (!tutorial && summary.modeId !== 'tutorial') {
    const publicMode = summary.modeId as PublicModeId;
    const entry: HighscoreEntry = {
      score: summary.score,
      accuracy: summary.accuracy,
      maxCombo: summary.maxCombo,
      rank: summary.rank,
      date: new Date().toISOString(),
      seed: summary.seed,
      modeId: publicMode,
      mapId: summary.mapId,
      hits: summary.hits,
      perfectHits: summary.perfectHits,
      dailyKey: summary.dailyKey,
    };
    const existing = profile.highscores;
    const applicable = existing.filter((item) => item.modeId === publicMode && item.mapId === summary.mapId);
    const wouldEnter = summary.score > 0 && (applicable.length < 10 || summary.score > Math.min(...applicable.map((e) => e.score)));
    if (wouldEnter) {
      profile.highscores = sortAndLimitHighscores([...existing, entry]);
      highscoreInserted = true;
    }
  }

  let dailyBest: number | null = null;
  if (summary.modeId === 'daily' && summary.dailyKey) {
    const prior = profile.dailyRecords[summary.dailyKey];
    dailyBest = prior?.score ?? null;
    if (!prior || summary.score > prior.score) {
      profile.dailyRecords[summary.dailyKey] = {
        dateKey: summary.dailyKey,
        score: summary.score,
        rank: summary.rank,
        accuracy: summary.accuracy,
        seed: summary.seed,
        mapId: summary.mapId,
      };
    }
  }

  const levelBefore = levelFromXp(profile.xp);
  const xpGained = tutorial ? 0 : xpRewardForRound(summary);
  let feathersGained = tutorial ? 0 : featherRewardForRound(summary);
  profile.xp += xpGained;
  const levelAfter = levelFromXp(profile.xp);

  const evaluation = evaluateAchievements(profile.achievements, {
    round: summary,
    lifetime: stats,
    profile,
    level: levelAfter,
  });
  for (const [id, value] of Object.entries(evaluation.progress)) {
    profile.achievementBest[id] = Math.max(profile.achievementBest[id] ?? 0, value);
  }
  for (const id of evaluation.newlyUnlocked) {
    profile.achievements.push(id);
    feathersGained += ACHIEVEMENTS_BY_ID[id]?.rewardFeathers ?? 0;
  }
  profile.feathers += feathersGained;

  const unlockedByLevel = newlyUnlockedAtLevel(levelBefore, levelAfter);
  const isNewRecord = !tutorial && summary.score > 0 && (previousBest === null || summary.score > previousBest);

  const nextSave: SaveData = {
    ...save,
    updatedAt: new Date().toISOString(),
    profile,
  };
  summary.xpGained = xpGained;
  summary.feathersGained = feathersGained;
  summary.newAchievements = evaluation.newlyUnlocked;
  summary.bestScoreBefore = previousBest;

  const result: RoundResultPackage = {
    summary,
    newHighscore: highscoreInserted && isNewRecord,
    previousBest,
    dailyBest,
    xpGained,
    feathersGained,
    levelBefore,
    levelAfter,
    newAchievements: evaluation.newlyUnlocked,
    unlockedByLevel,
    confetti: ['S', 'SS', 'SSS'].includes(summary.rank) || isNewRecord,
  };
  return { save: nextSave, result };
}

export function completeTutorial(save: SaveData): SaveData {
  const profile = { ...save.profile, stats: { ...save.profile.stats } };
  if (!profile.tutorialDone) {
    profile.tutorialDone = true;
    profile.xp += 60;
    profile.feathers += 25;
  }
  const stats = profile.stats;
  stats.roundsByMode.tutorial = (stats.roundsByMode.tutorial ?? 0) + 1;
  const evalResult = evaluateAchievements(profile.achievements, {
    lifetime: stats,
    profile,
    level: levelFromXp(profile.xp),
    round: {
      ...createEmptyRoundSummary(),
      flags: { ...createEmptyRoundSummary().flags, tutorialCompleted: true },
    },
  });
  for (const [id, value] of Object.entries(evalResult.progress)) {
    profile.achievementBest[id] = Math.max(profile.achievementBest[id] ?? 0, value);
  }
  for (const id of evalResult.newlyUnlocked) {
    profile.achievements.push(id);
    profile.feathers += ACHIEVEMENTS_BY_ID[id]?.rewardFeathers ?? 0;
  }
  return { ...save, updatedAt: new Date().toISOString(), profile };
}

export function createEmptyRoundSummary(): RoundSummary {
  return {
    modeId: 'tutorial',
    mapId: 'nebelmoor',
    seed: 0,
    score: 0,
    shots: 0,
    hits: 0,
    misses: 0,
    accuracy: 0,
    perfectHits: 0,
    maxCombo: 0,
    bestHit: null,
    bestHitTargetNameKey: null,
    averageReactionMs: 0,
    targetsHit: {},
    eventBonus: 0,
    rank: 'D',
    durationMs: null,
    elapsedMs: 0,
    bestScoreBefore: null,
    isNewRecord: false,
    targetCount: 0,
    eventMultiplierPeak: 1,
    flags: {
      longestFlawless: 0,
      bestPerfectStreak: 0,
      quickSwarms: 0,
      swarmsCleared: 0,
      swarmBonusPoints: 0,
      multiKills: 0,
      multikillBonusPoints: 0,
      longshots: 0,
      trickshots: 0,
      trickBonusPoints: 0,
      streakBonusPoints: 0,
      perfectBonusPoints: 0,
      flawlessBonusPoints: 0,
      bossFights: 0,
      bossesDefeated: 0,
      bossFlawlessDefeats: 0,
      missesDuringBoss: 0,
      goldDuringStorm: false,
      chainBest: 0,
      chainsTriggered: 0,
      chainBonusPoints: 0,
      envObjectsHit: 0,
      envObjectsTotal: 0,
      hiddenFound: 0,
      hiddenTotal: 0,
      discoveredObjectIds: [],
      goldHits: 0,
      eventsSeen: [],
      balloonsPopped: 0,
      maxReactionMs: 0,
      minReactionMs: 0,
      reactiveHits: 0,
      reactionMsSum: 0,
      timeSlowBonusMs: 0,
      bonusTimeMs: 0,
      tutorialCompleted: false,
      bulletsFired: 0,
    },
  };
}

export function purchaseCosmetic(save: SaveData, cosmeticId: string, cost: number): SaveData | null {
  if (save.profile.cosmetics.includes(cosmeticId)) return save;
  if (save.profile.feathers < cost) return null;
  return {
    ...save,
    updatedAt: new Date().toISOString(),
    profile: {
      ...save.profile,
      feathers: save.profile.feathers - cost,
      cosmetics: [...save.profile.cosmetics, cosmeticId],
    },
  };
}

export function dailyRecordFor(save: SaveData, dateKey: string): DailyRecord | null {
  return save.profile.dailyRecords[dateKey] ?? null;
}

export function bestDailyScore(save: SaveData): number {
  return Object.values(save.profile.dailyRecords).reduce((max, entry) => Math.max(max, entry.score), 0);
}

export function mapIds(): readonly MapId[] {
  return MAP_IDS;
}

export function getModeConfig(modeId: ModeId) {
  return MODE_CONFIGS[modeId];
}
