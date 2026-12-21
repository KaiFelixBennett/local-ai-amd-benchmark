import { SAVE_KEY, SAVE_VERSION } from './config';
import { detectLanguage } from './i18n';
import type { GameSettings, ModeId, SaveData } from './types';
import { levelFromXp } from './scoring';

export function defaultSettings(): GameSettings {
  return {
    language: detectLanguage(typeof navigator !== 'undefined' ? navigator.language : undefined),
    masterVolume: 0.8,
    musicVolume: 0.6,
    sfxVolume: 0.9,
    ambientVolume: 0.5,
    quality: 'high',
    shakeIntensity: 1,
    particleDensity: 1,
    crosshairSize: 22,
    crosshairColor: '#ffcc00',
    crosshairStyle: 'standard',
    colorblind: false,
    highContrast: false,
    reducedMotion: false,
    reducedFlashes: false,
    fullscreen: false,
  };
}

export function defaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    settings: defaultSettings(),
    totalGames: 0,
    totalShots: 0,
    totalHits: 0,
    totalMisses: 0,
    totalPerfectHits: 0,
    totalScore: 0,
    bestScore: 0,
    bestScoreMode: null,
    xp: 0,
    feathers: 0,
    unlockedMaps: ['nebelmoor'],
    unlockedAchievements: [],
    statsByMode: {},
    statsByMap: {},
    highscores: [],
    dailyRecords: {},
    dailyPlayed: {},
    lastPlayedDate: null,
    playedTutorial: false,
    hitGoldenTotal: 0,
    bossesDefeatedTotal: 0,
    chainReactionsTotal: 0,
    maxChainLengthTotal: 0,
    gamesWithoutMiss: 0,
  };
}

type RawSave = Partial<SaveData> & { version?: number };

export function migrateSave(raw: unknown): SaveData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as RawSave;
  const version = typeof obj.version === 'number' ? obj.version : 1;

  const base = defaultSave();
  if (version === SAVE_VERSION) {
    // Still merge defensively so missing fields don't crash.
    return { ...base, ...(obj as Partial<SaveData>), version: SAVE_VERSION } as SaveData;
  }
  if (version === 1) {
    // v1 -> v2: older saves lacked statsByMap, totalPerfectHits, gamesWithoutMiss etc.
    const migrated: SaveData = {
      ...base,
      ...(obj as Partial<SaveData>),
      version: SAVE_VERSION,
      statsByMap: (obj as { statsByMap?: SaveData['statsByMap'] }).statsByMap ?? {},
      totalPerfectHits: (obj as { totalPerfectHits?: number }).totalPerfectHits ?? 0,
      gamesWithoutMiss: (obj as { gamesWithoutMiss?: number }).gamesWithoutMiss ?? 0,
      hitGoldenTotal: (obj as { hitGoldenTotal?: number }).hitGoldenTotal ?? 0,
      bossesDefeatedTotal: (obj as { bossesDefeatedTotal?: number }).bossesDefeatedTotal ?? 0,
      chainReactionsTotal: (obj as { chainReactionsTotal?: number }).chainReactionsTotal ?? 0,
      maxChainLengthTotal: (obj as { maxChainLengthTotal?: number }).maxChainLengthTotal ?? 0,
      settings: {
        ...base.settings,
        ...(obj.settings ?? {}),
      },
    };
    return migrated;
  }
  // Unknown future version – keep defaults rather than losing the save entirely.
  return base;
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    const parsed: unknown = JSON.parse(raw);
    const migrated = migrateSave(parsed);
    return migrated ?? defaultSave();
  } catch {
    return defaultSave();
  }
}

export function saveSave(data: SaveData): boolean {
  try {
    data.version = SAVE_VERSION;
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function isMapUnlocked(data: SaveData, mapId: SaveData['unlockedMaps'][number]): boolean {
  return data.unlockedMaps.includes(mapId);
}

export function unlockMap(data: SaveData, mapId: SaveData['unlockedMaps'][number]): boolean {
  if (data.unlockedMaps.includes(mapId)) return false;
  data.unlockedMaps.push(mapId);
  return true;
}

export function getPlayerLevel(data: SaveData): number {
  return levelFromXp(data.xp);
}

export function recordScore(
  data: SaveData,
  mode: ModeId,
  score: number,
  date: string,
): void {
  data.highscores.push({ score, mode, map: 'nebelmoor', date });
  data.highscores.sort((a, b) => b.score - a.score);
  data.highscores = data.highscores.slice(0, 20);
  if (score > data.bestScore) {
    data.bestScore = score;
    data.bestScoreMode = mode;
  }
  const modeStats = data.statsByMode[mode] ?? { games: 0, bestScore: 0 };
  modeStats.games += 1;
  if (score > modeStats.bestScore) modeStats.bestScore = score;
  data.statsByMode[mode] = modeStats;
}