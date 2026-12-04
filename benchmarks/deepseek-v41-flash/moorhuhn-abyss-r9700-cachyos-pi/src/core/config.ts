/** Central balancing and content configuration. Gameplay numbers live here, not in systems. */

export const DESIGN = {
  width: 1920,
  height: 1080,
  /** world is a little wider than the view so parallax has room to move */
  worldPad: 120,
} as const;

export interface ModeSpec {
  id: ModeId;
  nameKey: string;
  descKey: string;
  duration: number;
  spawnRate: number;
  comboWindow: number;
  magSize: number;
  autoReload: boolean;
  ammoLimited: number | null;
  reloadTime: number;
  difficultyRate: number;
  missPenalty: number;
  par: number;
  unlockLevel: number;
  endless?: boolean;
  zen?: boolean;
}

export type ModeId = 'classic' | 'blitz' | 'precision' | 'endless' | 'daily' | 'zen';

export const MODES: Record<ModeId, ModeSpec> = {
  classic: {
    id: 'classic',
    nameKey: 'mode.classic',
    descKey: 'mode.classic.desc',
    duration: 120,
    spawnRate: 1,
    comboWindow: 2400,
    magSize: 6,
    autoReload: true,
    ammoLimited: null,
    reloadTime: 1150,
    difficultyRate: 1,
    missPenalty: 1,
    par: 48000,
    unlockLevel: 1,
  },
  blitz: {
    id: 'blitz',
    nameKey: 'mode.blitz',
    descKey: 'mode.blitz.desc',
    duration: 60,
    spawnRate: 1.7,
    comboWindow: 1350,
    magSize: 6,
    autoReload: true,
    ammoLimited: null,
    reloadTime: 1000,
    difficultyRate: 1.35,
    missPenalty: 1,
    par: 34000,
    unlockLevel: 1,
  },
  precision: {
    id: 'precision',
    nameKey: 'mode.precision',
    descKey: 'mode.precision.desc',
    duration: 120,
    spawnRate: 0.82,
    comboWindow: 3200,
    magSize: 6,
    autoReload: false,
    ammoLimited: 72,
    reloadTime: 1350,
    difficultyRate: 0.85,
    missPenalty: 2,
    par: 30000,
    unlockLevel: 1,
  },
  endless: {
    id: 'endless',
    nameKey: 'mode.endless',
    descKey: 'mode.endless.desc',
    duration: 0,
    spawnRate: 1.05,
    comboWindow: 2400,
    magSize: 6,
    autoReload: true,
    ammoLimited: null,
    reloadTime: 1150,
    difficultyRate: 0.9,
    missPenalty: 1,
    par: 70000,
    unlockLevel: 2,
    endless: true,
  },
  daily: {
    id: 'daily',
    nameKey: 'mode.daily',
    descKey: 'mode.daily.desc',
    duration: 120,
    spawnRate: 1,
    comboWindow: 2400,
    magSize: 6,
    autoReload: true,
    ammoLimited: null,
    reloadTime: 1150,
    difficultyRate: 1,
    missPenalty: 1,
    par: 48000,
    unlockLevel: 1,
  },
  zen: {
    id: 'zen',
    nameKey: 'mode.zen',
    descKey: 'mode.zen.desc',
    duration: 180,
    spawnRate: 0.72,
    comboWindow: 3600,
    magSize: 6,
    autoReload: true,
    ammoLimited: null,
    reloadTime: 1150,
    difficultyRate: 0.45,
    missPenalty: 0.25,
    par: 26000,
    unlockLevel: 1,
    zen: true,
  },
};

export type MapId = 'nebelfog' | 'sturmklippen' | 'mondbruch';

export interface MapPalette {
  skyTop: string;
  skyBottom: string;
  sun: string;
  far: string;
  mid: string;
  near: string;
  water: string;
  waterDeep: string;
  reed: string;
  accent: string;
  fog: string;
  ground: string;
  ui: string;
}

export interface MapSpec {
  id: MapId;
  nameKey: string;
  descKey: string;
  unlockLevel: number;
  palette: MapPalette;
  weather: 'mist' | 'wind' | 'moon';
  ambient: 'moor' | 'coast' | 'night';
  /** target kinds that only appear on this map */
  exclusive: string[];
  /** event ids this map can roll */
  events: string[];
  /** chain reaction ids */
  chains: string[];
  musicRoot: number;
}

export const MAPS: MapSpec[] = [
  {
    id: 'nebelfog',
    nameKey: 'map.nebelfog',
    descKey: 'map.nebelfog.desc',
    unlockLevel: 1,
    palette: {
      skyTop: '#f6c27a',
      skyBottom: '#c4654a',
      sun: '#ffe3a3',
      far: '#6d5f52',
      mid: '#43392f',
      near: '#241f19',
      water: '#7d8f7a',
      waterDeep: '#3c4a44',
      reed: '#a3914e',
      accent: '#e8b64c',
      fog: '#d8cfc2',
      ground: '#30281f',
      ui: '#e8c877',
    },
    weather: 'mist',
    ambient: 'moor',
    exclusive: ['deceiver', 'mist'],
    events: ['fogbank', 'reedburst', 'frogchorus', 'goldenswarm', 'featherstorm'],
    chains: ['bucketbell', 'scarecrowpumpkin', 'lanternmushroom', 'wagonflask'],
    musicRoot: 174,
  },
  {
    id: 'sturmklippen',
    nameKey: 'map.sturmklippen',
    descKey: 'map.sturmklippen.desc',
    unlockLevel: 1,
    palette: {
      skyTop: '#5c7d8f',
      skyBottom: '#c7b7a0',
      sun: '#e7dcc6',
      far: '#4a5d63',
      mid: '#33434a',
      near: '#1b252b',
      water: '#4e7b80',
      waterDeep: '#243b40',
      reed: '#8c8a6a',
      accent: '#7fd4c1',
      fog: '#cfd8d6',
      ground: '#242c30',
      ui: '#9fe3cf',
    },
    weather: 'wind',
    ambient: 'coast',
    exclusive: ['storm', 'diver'],
    events: ['sidewind', 'rainfront', 'thunder', 'goldenswarm', 'timefissure'],
    chains: ['bellstorm', 'bucketbell', 'lanternmushroom', 'signwind'],
    musicRoot: 196,
  },
  {
    id: 'mondbruch',
    nameKey: 'map.mondbruch',
    descKey: 'map.mondbruch.desc',
    unlockLevel: 2,
    palette: {
      skyTop: '#1b2347',
      skyBottom: '#4a3a68',
      sun: '#f3f0d4',
      far: '#2c2b4a',
      mid: '#1e1b33',
      near: '#0f0d19',
      water: '#31456b',
      waterDeep: '#141c30',
      reed: '#5e6a8f',
      accent: '#b58cff',
      fog: '#9aa6c9',
      ground: '#141222',
      ui: '#c7b3ff',
    },
    weather: 'moon',
    ambient: 'night',
    exclusive: ['mist', 'deceiver'],
    events: ['fullmoon', 'fireflies', 'ghostlights', 'timefissure', 'featherstorm'],
    chains: ['wagonflask', 'scarecrowpumpkin', 'bellstorm', 'ghostchain'],
    musicRoot: 146,
  },
];

export const WEAPON = {
  magSize: 6,
  shotCooldownMs: 165,
  reloadTime: 1150,
  recoil: 26,
  shakeIntensity: 0.0035,
  shakeDuration: 85,
  muzzleFlashMs: 70,
  baseSpreadPx: 0,
} as const;

export const COMBO = {
  /** combo window is mode base * this factor, shrinks slightly with difficulty */
  minWindow: 900,
  windowShrink: 0.22,
  /** misses subtract this many combo points, floor zero */
  missCost: 1,
  /** combo multiplier grows every N combo hits */
  step: 5,
  stepBonus: 0.5,
  maxMultiplier: 6,
  perfectBonusTime: 260,
} as const;

export const DIFFICULTY = {
  min: 0.18,
  max: 1,
  /** approach speed per second */
  smoothing: 0.55,
  /** maximum change per second, keeps adaptation gentle */
  maxDelta: 0.055,
  weights: {
    accuracy: 0.3,
    combo: 0.24,
    reaction: 0.16,
    misses: 0.18,
    score: 0.12,
  },
} as const;

export const SCORE = {
  speedWeight: 0.5,
  depthWeight: 0.45,
  sizeWeight: 0.35,
  precisionInner: 1.6,
  precisionOuter: 1,
  comboWeight: 0.1,
  eventWeight: 0.25,
  timeRemainingWeight: 0.08,
  longshotMinPx: 620,
  longshotBonus: 250,
  multikillWindowMs: 1400,
  multikillBonus: 400,
  swarmBonus: 1200,
  swarmWindowMs: 3000,
  trickshotBonus: 900,
} as const;

export const FX = {
  maxParticles: 460,
  featherParticleCap: 140,
  maxActiveTargets: 34,
  maxSoundsPerSecond: 26,
  hitstopMs: 45,
  perfectSlowmoMs: 90,
  slowmoScale: 0.45,
} as const;

export const SAVE = {
  version: 3,
  key: 'moorland-mayhem.save.v3',
  legacyKeys: ['moorland-mayhem.save.v1', 'moorland-mayhem.save.v2'],
  maxEntries: 30,
} as const;

export const PROGRESSION = {
  xpPerPoint: 0.055,
  xpPerPerfect: 14,
  xpPerBoss: 260,
  xpRoundComplete: 120,
  levelThresholds: [0, 900, 2600, 5200, 9000, 14500, 22000, 32000, 46000, 64000],
  currencyPerPoint: 0.004,
  currencyPerRound: 25,
} as const;

export const EVENT_TIMING = {
  announceMs: 2600,
  bannerMs: 4200,
} as const;

export const PHASES = [
  { from: 0, to: 0.12, id: 'intro', spawnMul: 0.55, labelKey: 'phase.intro' },
  { from: 0.12, to: 0.38, id: 'ramp', spawnMul: 1, labelKey: 'phase.ramp' },
  { from: 0.38, to: 0.62, id: 'event', spawnMul: 1.15, labelKey: 'phase.event' },
  { from: 0.62, to: 0.78, id: 'relief', spawnMul: 0.8, labelKey: 'phase.relief' },
  { from: 0.78, to: 0.93, id: 'intense', spawnMul: 1.45, labelKey: 'phase.intense' },
  { from: 0.93, to: 1, id: 'finale', spawnMul: 1.9, labelKey: 'phase.finale' },
] as const;

export const CHALLENGE_IDS = [
  'flawless20',
  'perfect5',
  'swarm3s',
  'bossFlawless',
  'hiddenObjects',
  'accuracy80',
  'chain5',
  'goldenStorm',
  'nightOwl',
  'combo25',
] as const;

export type ChallengeId = (typeof CHALLENGE_IDS)[number];

export const ACHIEVEMENT_IDS = [
  'firstBlood',
  'hundredHits',
  'goldenTouch',
  'bossSlayer',
  'stormRider',
  'moonwalker',
  'featherCollector',
  'chainMaster',
  'dailyDevotee',
  'sssRank',
  'level10',
  'nightShift',
] as const;

export type AchievementId = (typeof ACHIEVEMENT_IDS)[number];
