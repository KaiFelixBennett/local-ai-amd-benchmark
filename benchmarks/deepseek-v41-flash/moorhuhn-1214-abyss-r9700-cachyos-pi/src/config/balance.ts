import type { DifficultyBounds, Language, Settings, TargetKind } from './types';

export const WORLD = {
  width: 1280,
  height: 720,
  centerX: 640,
  centerY: 360,
  /** Logical aim origin / gun position. */
  gunX: 640,
  gunY: 742,
} as const;

export const WEAPON = {
  magSize: 6,
  reloadTime: 0.72,
  autoReload: true,
  reserveAmmo: null,
  recoil: 14,
  shake: 5,
  hitStopMs: 35,
} as const;

export const COMBO = {
  tierSize: 5,
  tierBonus: 0.25,
  cap: 5,
  milestoneEvery: 5,
  perfectStreakBonusAt: 5,
  multiKillWindow: 1.6,
  trickWindow: 5,
} as const;

export const SPAWN = {
  minEdgeMargin: 40,
  maxActiveHardCap: 22,
  minSpawnInterval: 0.28,
  formationGap: 0.16,
  bossCooldown: 22,
  introCalmSeconds: 12,
} as const;

export const DIFFICULTY_BOUNDS: DifficultyBounds = {
  min: 0.88,
  max: 1.55,
  accuracyWeight: 0.34,
  comboWeight: 0.22,
  scoreWeight: 0.16,
  missWeight: 0.3,
  reactionWeight: 0.16,
  timeWeight: 0.18,
  smoothing: 0.55,
};

export const SCORE = {
  expectedPerSecond: 70,
  rankThresholds: [1200, 3200, 6200, 10000, 15500, 23000],
  perfectStreakEvery: 5,
  perfectStreakPoints: 150,
  noMissStreakEvery: 10,
  noMissStreakPoints: 200,
  longshotDistance: 520,
  longshotPoints: 120,
  bossPhasePoints: 250,
  bossKillBonus: 500,
} as const;

export const ROUND_PHASES = [
  { id: 'intro', startFrac: 0, endFrac: 0.14, labelKey: 'phase.intro' },
  { id: 'build', startFrac: 0.14, endFrac: 0.34, labelKey: 'phase.build' },
  { id: 'feature', startFrac: 0.34, endFrac: 0.52, labelKey: 'phase.feature' },
  { id: 'recovery', startFrac: 0.52, endFrac: 0.64, labelKey: 'phase.recovery' },
  { id: 'surge', startFrac: 0.64, endFrac: 0.88, labelKey: 'phase.surge' },
  { id: 'finale', startFrac: 0.88, endFrac: 1, labelKey: 'phase.finale' },
] as const;

export const XP = {
  perScore: 0.12,
  roundBonus: 40,
  bossBonus: 120,
  perfectBonus: 2,
  comboBonus: 4,
  levelBase: 100,
  levelExponent: 1.5,
} as const;

export const CURRENCY = {
  perScore: 0.025,
  roundBonus: 20,
  bossBonus: 60,
  challengeBonus: 150,
  achievementBonus: 80,
} as const;

export const DEFAULT_SETTINGS: Settings = {
  masterVolume: 0.8,
  musicVolume: 0.6,
  sfxVolume: 0.85,
  ambientVolume: 0.55,
  quality: 'high',
  screenshake: 0.65,
  particleDensity: 0.75,
  crosshairSize: 1,
  crosshairColor: '#ffd166',
  colorblindMode: false,
  highContrast: false,
  reducedMotion: false,
  reducedFlashes: false,
  language: 'auto',
  keyReload: 'r',
  keyPause: 'escape',
  keyFullscreen: 'f',
  fullscreenHint: true,
};

export const CROSSHAIR_COLORS: Array<{ id: string; hex: string; nameKey: string }> = [
  { id: 'amber', hex: '#ffd166', nameKey: 'color.amber' },
  { id: 'crimson', hex: '#ff5d5d', nameKey: 'color.crimson' },
  { id: 'mint', hex: '#6ef2b0', nameKey: 'color.mint' },
  { id: 'sky', hex: '#6bc8ff', nameKey: 'color.sky' },
  { id: 'violet', hex: '#c79bff', nameKey: 'color.violet' },
  { id: 'white', hex: '#ffffff', nameKey: 'color.white' },
];

export const TARGET_SIZE_BASELINE = 54;
export const SUPPORTED_LANGUAGES: Language[] = ['de', 'en'];

/** Minimum score to unlock each cosmetic/level gate is handled in progression.ts. */
export const TARGET_ORDER: TargetKind[] = [
  'moorflatterer',
  'schnellfeder',
  'korkenzieher',
  'panzerpelz',
  'goldschnabel',
  'nebelfluesterer',
  'taeuscher',
  'schwarm',
  'kurvensegler',
  'sturmvogel',
  'schilfgeist',
  'klippenstuerzer',
  'mondfalter',
  'frostfeder',
  'balloon',
];
