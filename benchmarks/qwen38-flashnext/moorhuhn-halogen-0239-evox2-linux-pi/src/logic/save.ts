/**
 * Versioned savegame schema + migrations.
 * The runtime wraps this with localStorage; the pure migration logic is testable.
 */

export const SAVE_VERSION = 3;
export const SAVE_KEY = 'mmfeatherstorm.save.v3';

export interface SettingsV3 {
  masterVolume: number; // 0..1
  musicVolume: number;
  sfxVolume: number;
  ambientVolume: number;
  fullscreen: boolean;
  quality: 'low' | 'medium' | 'high';
  shakeIntensity: number; // 0..1
  particleDensity: number; // 0..1
  crosshairSize: number; // 0.7..2
  crosshairColor: string; // hex
  crosshairStyle: string; // cosmetic id
  hudTheme: string;
  weaponSkin: string;
  colorblindMode: boolean;
  highContrastHits: boolean;
  reducedMotion: boolean;
  reducedFlashes: boolean;
  language: 'auto' | 'de' | 'en';
  keys: { reload: string; pause: string; swapMouseButton: boolean };
}

export interface HighscoreEntry {
  score: number;
  date: string; // ISO
  mode: string;
  map: string;
  rank: string;
  accuracy: number;
}

export interface ProgressV3 {
  xp: number;
  feathers: number;
  unlockedMaps: string[];
  unlockedModes: string[];
  unlockedCrosshairs: string[];
  unlockedHudThemes: string[];
  unlockedWeaponSkins: string[];
  badges: string[];
  completedChallenges: string[];
  challengeProgress: Record<string, number>;
  hiddenObjectsFound: Record<string, string[]>; // mapId -> objectIds
  totals: {
    rounds: number;
    score: number;
    kills: number;
    perfectHits: number;
    bestCombo: number;
    accuracySum: number;
    accuracyRounds: number;
    chainsCompleted: number;
    bossesDefeated: number;
    dailyBest: Record<string, number>; // seedKey -> score
  };
}

export interface SaveV3 {
  version: number;
  settings: SettingsV3;
  progress: ProgressV3;
  highscores: Record<string, HighscoreEntry[]>; // modeId -> top list
}

export const DEFAULT_SETTINGS: SettingsV3 = {
  masterVolume: 0.8,
  musicVolume: 0.6,
  sfxVolume: 0.85,
  ambientVolume: 0.5,
  fullscreen: false,
  quality: 'high',
  shakeIntensity: 0.7,
  particleDensity: 0.85,
  crosshairSize: 1,
  crosshairColor: '#ffd34e',
  crosshairStyle: 'classic',
  hudTheme: 'moor',
  weaponSkin: 'standard',
  colorblindMode: false,
  highContrastHits: false,
  reducedMotion: false,
  reducedFlashes: false,
  language: 'auto',
  keys: { reload: 'KeyR', pause: 'Escape', swapMouseButton: false },
};

export const DEFAULT_PROGRESS: ProgressV3 = {
  xp: 0,
  feathers: 0,
  unlockedMaps: ['nebelfenn'],
  unlockedModes: ['classic', 'tutorial', 'zen'],
  unlockedCrosshairs: ['classic'],
  unlockedHudThemes: ['moor'],
  unlockedWeaponSkins: ['standard'],
  badges: [],
  completedChallenges: [],
  challengeProgress: {},
  hiddenObjectsFound: {},
  totals: {
    rounds: 0,
    score: 0,
    kills: 0,
    perfectHits: 0,
    bestCombo: 0,
    accuracySum: 0,
    accuracyRounds: 0,
    chainsCompleted: 0,
    bossesDefeated: 0,
    dailyBest: {},
  },
};

/** Migration chain: v0/v1/v2 -> v3. Each step is pure and additive. */
export function migrateSave(raw: unknown): SaveV3 {
  const base: SaveV3 = {
    version: SAVE_VERSION,
    settings: structuredClone(DEFAULT_SETTINGS),
    progress: structuredClone(DEFAULT_PROGRESS),
    highscores: {},
  };
  if (!raw || typeof raw !== 'object') return base;
  const data = raw as Record<string, unknown>;
  const version = typeof data['version'] === 'number' ? data['version'] : 1;

  // v1: { version, settings: { volume, language }, highscores: number[] }
  const legacyScores = Array.isArray(data['highscores']) ? (data['highscores'] as number[]) : null;
  if (legacyScores) {
    base.highscores['classic'] = legacyScores
      .filter((n) => typeof n === 'number')
      .slice(0, 10)
      .map((score) => ({
        score,
        date: '',
        mode: 'classic',
        map: 'nebelfenn',
        rank: '—',
        accuracy: 0,
      }));
  }

  // v1/v2 share the legacy flat 'volume' field.
  {
    const s = data['settings'] as Record<string, unknown> | undefined;
    if (s && typeof s['volume'] === 'number') {
      base.settings.masterVolume = s['volume'] as number;
      base.settings.sfxVolume = (s['volume'] as number) * 0.9;
    }
    const p = data['progress'] as Record<string, unknown> | undefined;
    if (p && typeof p['xp'] === 'number') base.progress.xp = p['xp'] as number;
  }

  // v3 (current): merge whatever exists.
  if (data['settings'] && typeof data['settings'] === 'object' && version >= 3) {
    Object.assign(base.settings, data['settings']);
  }
  if (data['progress'] && typeof data['progress'] === 'object' && version >= 3) {
    deepMerge(
      base.progress as unknown as Record<string, unknown>,
      data['progress'] as Record<string, unknown>,
    );
  }
  if (
    data['highscores'] &&
    typeof data['highscores'] === 'object' &&
    version >= 3 &&
    !legacyScores
  ) {
    const hs = data['highscores'] as Record<string, unknown>;
    for (const [k, v] of Object.entries(hs)) {
      if (Array.isArray(v)) base.highscores[k] = v as HighscoreEntry[];
    }
  }
  base.version = SAVE_VERSION;
  return base;
}

function deepMerge(target: Record<string, unknown>, src: Record<string, unknown>): void {
  for (const [k, v] of Object.entries(src)) {
    if (v === null || v === undefined) continue;
    const t = target as Record<string, unknown>;
    if (Array.isArray(v)) t[k] = v;
    else if (typeof v === 'object') {
      if (typeof t[k] !== 'object' || t[k] === null) t[k] = {};
      deepMerge(t[k] as Record<string, unknown>, v as Record<string, unknown>);
    } else t[k] = v;
  }
}
