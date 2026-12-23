/**
 * Central, data-driven balancing configuration.
 * All numbers are tunable here; no balancing value lives inside scenes/systems.
 */
import type { Language, MapId, ModeId, RankId, TargetKind } from './types';

// ---------------------------------------------------------------------------
// Maps
// ---------------------------------------------------------------------------
export interface MapConfig {
  id: MapId;
  nameKey: string;
  descKey: string;
  unlockLevel: number;
  ambient: 'wind' | 'water' | 'moon';
  musicMood: 'moor' | 'cliffs' | 'moon';
  /** target kinds exclusive to this map (variant-worthy) */
  exclusive: TargetKind[];
  palette: {
    skyTop: string;
    skyBottom: string;
    haze: string;
    farHills: string;
    midHills: string;
    ground: string;
    groundDark: string;
    water: string;
    waterDeep: string;
    fog: string;
    accent: string;
    accentDark: string;
    fireflies: string;
    sun: string;
  };
  /** 0 = calm, 1 = stormy */
  baseWind: number;
}

export const MAPS: Record<MapId, MapConfig> = {
  moor: {
    id: 'moor',
    nameKey: 'map.moor.name',
    descKey: 'map.moor.desc',
    unlockLevel: 1,
    ambient: 'wind',
    musicMood: 'moor',
    exclusive: ['korkenzieher'],
    baseWind: 0.18,
    palette: {
      skyTop: '#2e5164',
      skyBottom: '#e8a95c',
      haze: '#e9c08a',
      farHills: '#3d5b4a',
      midHills: '#2b4a38',
      ground: '#243d2c',
      groundDark: '#16281c',
      water: '#4d7a6e',
      waterDeep: '#2c4a42',
      fog: '#d9cba8',
      accent: '#f6c453',
      accentDark: '#8a5a1e',
      fireflies: '#ffe27a',
      sun: '#ffd98a',
    },
  },
  cliffs: {
    id: 'cliffs',
    nameKey: 'map.cliffs.name',
    descKey: 'map.cliffs.desc',
    unlockLevel: 3,
    ambient: 'water',
    musicMood: 'cliffs',
    exclusive: ['sturmvogel'],
    baseWind: 0.62,
    palette: {
      skyTop: '#1e3550',
      skyBottom: '#7fa3b5',
      haze: '#b9cdd5',
      farHills: '#37464e',
      midHills: '#27333b',
      ground: '#2a3238',
      groundDark: '#1a2024',
      water: '#1f4a5e',
      waterDeep: '#12313f',
      fog: '#c3d4da',
      accent: '#ffcf5e',
      accentDark: '#a33b1e',
      fireflies: '#ffffff',
      sun: '#fff3d0',
    },
  },
  moon: {
    id: 'moon',
    nameKey: 'map.moon.name',
    descKey: 'map.moon.desc',
    unlockLevel: 5,
    ambient: 'moon',
    musicMood: 'moon',
    exclusive: ['nebelfluesterer'],
    baseWind: 0.3,
    palette: {
      skyTop: '#0b0e2a',
      skyBottom: '#3a2b5e',
      haze: '#6d5a8e',
      farHills: '#221d3a',
      midHills: '#181430',
      ground: '#171326',
      groundDark: '#0f0c1d',
      water: '#2c2350',
      waterDeep: '#1a1430',
      fog: '#8d7ab5',
      accent: '#8ef0d2',
      accentDark: '#2e6f5f',
      fireflies: '#b7ffd0',
      sun: '#f7f0d8',
    },
  },
};

// ---------------------------------------------------------------------------
// Modes
// ---------------------------------------------------------------------------
export interface ModeConfig {
  id: ModeId;
  nameKey: string;
  descKey: string;
  unlockLevel: number;
  /** seconds; null = endless (player ends manually) */
  durationSec: number | null;
  timeLimitMs: number | null;
  spawnIntervalMs: [number, number];
  baseSpeedFactor: number;
  ammoMag: number;
  /** total ammo for precision; undefined = unlimited reserves */
  ammoTotal: number | null;
  autoReload: boolean;
  comboWindowMs: number;
  comboDrainPerSec: number;
  blitzRamp: boolean;
  blitzRampPerSec: number;
  precisionFocused: boolean;
  zenMode: boolean;
  rankScale: number;
  xpScale: number;
  difficultyCap: number;
}

export const MODES: Record<ModeId, ModeConfig> = {
  classic: {
    id: 'classic',
    nameKey: 'mode.classic.name',
    descKey: 'mode.classic.desc',
    unlockLevel: 1,
    durationSec: 120,
    timeLimitMs: 120_000,
    spawnIntervalMs: [650, 1050],
    baseSpeedFactor: 1,
    ammoMag: 6,
    ammoTotal: null,
    autoReload: true,
    comboWindowMs: 1900,
    comboDrainPerSec: 1,
    blitzRamp: false,
    blitzRampPerSec: 0,
    precisionFocused: false,
    zenMode: false,
    rankScale: 1,
    xpScale: 1,
    difficultyCap: 1.7,
  },
  blitz: {
    id: 'blitz',
    nameKey: 'mode.blitz.name',
    descKey: 'mode.blitz.desc',
    unlockLevel: 2,
    durationSec: 60,
    timeLimitMs: 60_000,
    spawnIntervalMs: [400, 650],
    baseSpeedFactor: 1.25,
    ammoMag: 6,
    ammoTotal: null,
    autoReload: true,
    comboWindowMs: 800,
    comboDrainPerSec: 1.4,
    blitzRamp: true,
    blitzRampPerSec: 0.045,
    precisionFocused: false,
    zenMode: false,
    rankScale: 2.2,
    xpScale: 1.35,
    difficultyCap: 2.1,
  },
  precision: {
    id: 'precision',
    nameKey: 'mode.precision.name',
    descKey: 'mode.precision.desc',
    unlockLevel: 2,
    durationSec: 120,
    timeLimitMs: 120_000,
    spawnIntervalMs: [820, 1250],
    baseSpeedFactor: 0.85,
    ammoMag: 6,
    ammoTotal: 84,
    autoReload: false,
    comboWindowMs: 1500,
    comboDrainPerSec: 1,
    blitzRamp: false,
    blitzRampPerSec: 0,
    precisionFocused: true,
    zenMode: false,
    rankScale: 1.4,
    xpScale: 1.2,
    difficultyCap: 1.5,
  },
  endless: {
    id: 'endless',
    nameKey: 'mode.endless.name',
    descKey: 'mode.endless.desc',
    unlockLevel: 4,
    durationSec: null,
    timeLimitMs: null,
    spawnIntervalMs: [700, 1000],
    baseSpeedFactor: 1,
    ammoMag: 6,
    ammoTotal: null,
    autoReload: true,
    comboWindowMs: 1650,
    comboDrainPerSec: 1,
    blitzRamp: false,
    blitzRampPerSec: 0,
    precisionFocused: false,
    zenMode: false,
    rankScale: 1.5,
    xpScale: 1.5,
    difficultyCap: 2.4,
  },
  daily: {
    id: 'daily',
    nameKey: 'mode.daily.name',
    descKey: 'mode.daily.desc',
    unlockLevel: 1,
    durationSec: 120,
    timeLimitMs: 120_000,
    spawnIntervalMs: [630, 1000],
    baseSpeedFactor: 1,
    ammoMag: 6,
    ammoTotal: null,
    autoReload: true,
    comboWindowMs: 1700,
    comboDrainPerSec: 1,
    blitzRamp: false,
    blitzRampPerSec: 0,
    precisionFocused: true,
    zenMode: false,
    rankScale: 1.35,
    xpScale: 1.2,
    difficultyCap: 1.8,
  },
  zen: {
    id: 'zen',
    nameKey: 'mode.zen.name',
    descKey: 'mode.zen.desc',
    unlockLevel: 2,
    durationSec: null,
    timeLimitMs: null,
    spawnIntervalMs: [1100, 1700],
    baseSpeedFactor: 0.75,
    ammoMag: 8,
    ammoTotal: null,
    autoReload: true,
    comboWindowMs: 3600,
    comboDrainPerSec: 0.6,
    blitzRamp: false,
    blitzRampPerSec: 0,
    precisionFocused: false,
    zenMode: true,
    rankScale: 0.55,
    xpScale: 0.8,
    difficultyCap: 1.2,
  },
};

// ---------------------------------------------------------------------------
// Ranks
// ---------------------------------------------------------------------------
export const RANKS: RankId[] = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
export const RANK_THRESHOLDS: Record<ModeId, number> = {} as Record<ModeId, number>;
// Base thresholds (classic), scaled by mode.rankScale:
export const BASE_RANK_THRESHOLDS: { rank: RankId; points: number }[] = [
  { rank: 'C', points: 1500 },
  { rank: 'B', points: 3200 },
  { rank: 'A', points: 5800 },
  { rank: 'S', points: 9000 },
  { rank: 'SS', points: 14000 },
  { rank: 'SSS', points: 21000 },
];

// ---------------------------------------------------------------------------
// Targets
// ---------------------------------------------------------------------------
export interface TargetKindConfig {
  kind: TargetKind;
  nameKey: string;
  basePoints: number;
  /** inner radius in px at scale 1 (foreground) */
  radius: number;
  size: number;
  speed: [number, number]; // px/s at scale 1
  weight: number; // spawn weight
  armor: number; // hits to kill
  depthBias: [number, number]; // [min, max] multiplier on radius for depth 3..1
  rarity: 'common' | 'uncommon' | 'rare' | 'boss';
  ttlMs: number; // auto-despawn after this long
  /** small points per armor break */
  armorBreakPoints: number;
}

export const TARGETS: Record<TargetKind, TargetKindConfig> = {
  flatterer: {
    kind: 'flatterer', nameKey: 'target.flatterer.name', basePoints: 100,
    radius: 30, size: 1, speed: [95, 160], weight: 34, armor: 1,
    depthBias: [0.8, 1.25], rarity: 'common', ttlMs: 24000, armorBreakPoints: 0,
  },
  schnellfeder: {
    kind: 'schnellfeder', nameKey: 'target.schnellfeder.name', basePoints: 150,
    radius: 17, size: 0.62, speed: [430, 620], weight: 14, armor: 1,
    depthBias: [0.8, 1.1], rarity: 'uncommon', ttlMs: 9000, armorBreakPoints: 0,
  },
  korkenzieher: {
    kind: 'korkenzieher', nameKey: 'target.korkenzieher.name', basePoints: 130,
    radius: 24, size: 0.85, speed: [150, 230], weight: 12, armor: 1,
    depthBias: [0.8, 1.15], rarity: 'uncommon', ttlMs: 14000, armorBreakPoints: 0,
  },
  panzerpelz: {
    kind: 'panzerpelz', nameKey: 'target.panzerpelz.name', basePoints: 230,
    radius: 38, size: 1.25, speed: [80, 130], weight: 6, armor: 3,
    depthBias: [0.75, 1.1], rarity: 'uncommon', ttlMs: 30000, armorBreakPoints: 60,
  },
  goldschnabel: {
    kind: 'goldschnabel', nameKey: 'target.goldschnabel.name', basePoints: 350,
    radius: 23, size: 0.8, speed: [230, 340], weight: 2.4, armor: 1,
    depthBias: [0.85, 1.1], rarity: 'rare', ttlMs: 8000, armorBreakPoints: 0,
  },
  nebelfluesterer: {
    kind: 'nebelfluesterer', nameKey: 'target.nebelfluesterer.name', basePoints: 180,
    radius: 27, size: 0.95, speed: [110, 190], weight: 6.5, armor: 1,
    depthBias: [0.8, 1.2], rarity: 'uncommon', ttlMs: 11000, armorBreakPoints: 0,
  },
  taeuuscher: {
    kind: 'taeuuscher', nameKey: 'target.taeuuscher.name', basePoints: 0,
    radius: 26, size: 0.85, speed: [160, 240], weight: 4.2, armor: 1,
    depthBias: [0.8, 1.1], rarity: 'uncommon', ttlMs: 9500, armorBreakPoints: 0,
  },
  schwarm: {
    kind: 'schwarm', nameKey: 'target.schwarm.name', basePoints: 70,
    radius: 18, size: 0.5, speed: [260, 360], weight: 9, armor: 1,
    depthBias: [0.8, 1.1], rarity: 'uncommon', ttlMs: 14000, armorBreakPoints: 0,
  },
  kurvensegler: {
    kind: 'kurvensegler', nameKey: 'target.kurvensegler.name', basePoints: 125,
    radius: 24, size: 0.85, speed: [120, 260], weight: 9, armor: 1,
    depthBias: [0.6, 1.4], rarity: 'uncommon', ttlMs: 17000, armorBreakPoints: 0,
  },
  sturmvogel: {
    kind: 'sturmvogel', nameKey: 'target.sturmvogel.name', basePoints: 260,
    radius: 28, size: 1.05, speed: [320, 470], weight: 6, armor: 1,
    depthBias: [0.8, 1.2], rarity: 'uncommon', ttlMs: 10000, armorBreakPoints: 0,
  },
  boss_panzer: {
    kind: 'boss_panzer', nameKey: 'target.boss.panzer.name', basePoints: 1400,
    radius: 74, size: 2.0, speed: [55, 90], weight: 0, armor: 9,
    depthBias: [1, 1], rarity: 'boss', ttlMs: 60000, armorBreakPoints: 80,
  },
  boss_akrobatik: {
    kind: 'boss_akrobatik', nameKey: 'target.boss.akrobatik.name', basePoints: 1750,
    radius: 48, size: 1.3, speed: [330, 520], weight: 0, armor: 7,
    depthBias: [0.9, 1.1], rarity: 'boss', ttlMs: 45000, armorBreakPoints: 95,
  },
  boss_nacht: {
    kind: 'boss_nacht', nameKey: 'target.boss.nacht.name', basePoints: 2100,
    radius: 58, size: 1.5, speed: [170, 260], weight: 0, armor: 8,
    depthBias: [0.9, 1.15], rarity: 'boss', ttlMs: 60000, armorBreakPoints: 110,
  },
};

export const SWARM_UNITS = 5;
export const SWARM_FULL_BONUS = 150;
export const SWARM_WINDOW_MS = 3000;

export const BOSS_SPAWN_FRACTIONS = [0.22, 0.62] as const;

// ---------------------------------------------------------------------------
// Scoring & combo
// ---------------------------------------------------------------------------
export const SCORE_RULES = {
  perfectMultiplier: 1.5,
  speedFactorPerPxPerSec: 1 / 520, // speed 520px/s → +100%
  depthFactorBase: 1.15, // background targets (depth 1) pay more
  sizeFactorBase: 1.12, // bigger targets pay more? inverse: smaller pay more
  smallTargetBonus: 1.6, // small (<0.7) targets
  longshotBonus: 1.3,
  trickshotBonus: 1.5,
  multikillBonus: 1.75,
  warmsBonus: 1.4,
  perfectStreakBonus: 1.25,
  noiseWindowMs: 600, // multikill window
  longshotMinDist: 380, // px from screen center
  maxMultiplier: 8,
} as const;

export const COMBO = {
  multiplierPerTier: 0.5, // each tier of 5 combo adds 50%
  tierSize: 5,
  maxMult: 6,
  milestones: [10, 20, 30, 50, 80],
} as const;

export const PERFECT = {
  innerFraction: 0.36, // perfect hit within 36% of hitbox radius
} as const;

// ---------------------------------------------------------------------------
// Ammo
// ---------------------------------------------------------------------------
export const AMMO = {
  reloadMs: 900,
  reloadPrecisionMs: 1150,
  autoReloadDelayMs: 300, // empty → start reload after this
  dryFireMs: 180,
} as const;

// ---------------------------------------------------------------------------
// Hitstop / shake
// ---------------------------------------------------------------------------
export const HIT_STOP = {
  ms: 55,
  perfectMs: 90,
  bossMs: 110,
} as const;

export const SHAKE = {
  shoot: 0.0035,
  hit: 0.0022,
  perfect: 0.003,
  bossHit: 0.004,
  bigKill: 0.006,
  event: 0.008,
} as const;

// ---------------------------------------------------------------------------
// Difficulty
// ---------------------------------------------------------------------------
export const DIFFICULTY = {
  min: 0.8,
  max: 1.7, // clamped by mode cap
  base: 1.0,
  adjustRate: 0.9, // how fast we converge to target/s
  hitRateLow: 0.5,
  hitRateHigh: 0.85,
  reactionFastMs: 650,
  reactionSlowMs: 1400,
  scoreGateRatio: 0.75, // fraction of previous best
} as const;

// ---------------------------------------------------------------------------
// Spawn director
// ---------------------------------------------------------------------------
export const SPAWN_RULES = {
  initialDelayMs: 0,
  initialBurst: 2,
  maxConcurrent: 9,
  maxArmorUnits: 1,
  goldEvery: 4, // at least every 4th-ish time, goldweight boost
  warmsChanceOnSwam: 0.5, // chance a swarm spawn fires a warm? no — keep readable: 0 disables
} as const;

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------
export interface EventDef {
  id: string;
  nameKey: string;
  durationMs: number;
  cooldownMs: number;
  minTimeMs: number; // earliest possible trigger
  effects: {
    wind?: number; // extra wind force (-1..1) adds to base wind
    fog?: number; // fog alpha 0..1
    tint?: string; // sky/fog tint
    spawnBoost?: number; // multiplier on spawn interval divisor
    goldBoost?: number; // extra gold weight
    timeScale?: number;
    mushrooms?: boolean;
    scoreMult?: number; // scoring multiplier during event
  };
}

export const EVENTS: EventDef[] = [
  {
    id: 'fog', nameKey: 'event.fog.name', durationMs: 14000, cooldownMs: 26000, minTimeMs: 12000,
    effects: { fog: 0.62, wind: 0.02, tint: '#e9dcc0', scoreMult: 1.1 },
  },
  {
    id: 'wind', nameKey: 'event.wind.name', durationMs: 12000, cooldownMs: 22000, minTimeMs: 10000,
    effects: { wind: 0.62, tint: undefined, scoreMult: 1.2 },
  },
  {
    id: 'storm', nameKey: 'event.storm.name', durationMs: 9000, cooldownMs: 42000, minTimeMs: 20000,
    effects: { tint: '#3a3054', wind: 0.35, spawnBoost: 1.15, scoreMult: 1.35 },
  },
  {
    id: 'goldenSwarm', nameKey: 'event.goldenSwarm.name', durationMs: 12000, cooldownMs: 38000, minTimeMs: 30000,
    effects: { goldBoost: 3.2, spawnBoost: 1.25, scoreMult: 1.4 },
  },
  {
    id: 'fullmoon', nameKey: 'event.fullmoon.name', durationMs: 16000, cooldownMs: 46000, minTimeMs: 25000,
    effects: { tint: '#241a3e', wind: -0.08, scoreMult: 1.15 },
  },
  {
    id: 'reedMass', nameKey: 'event.reedMass.name', durationMs: 5000, cooldownMs: 34000, minTimeMs: 18000,
    effects: { spawnBoost: 2.1, scoreMult: 1.15 },
  },
  {
    id: 'balloon', nameKey: 'event.balloon.name', durationMs: 12000, cooldownMs: 38000, minTimeMs: 22000,
    effects: { goldBoost: 2.2, spawnBoost: 1.1, scoreMult: 1.3 },
  },
  {
    id: 'rainfront', nameKey: 'event.rainfront.name', durationMs: 13000, cooldownMs: 32000, minTimeMs: 16000,
    effects: { fog: 0.35, wind: 0.28, tint: '#33453f', scoreMult: 1.25 },
  },
  {
    id: 'frogConcert', nameKey: 'event.frogConcert.name', durationMs: 9000, cooldownMs: 40000, minTimeMs: 26000,
    effects: { spawnBoost: 1.05, tint: '#2f4a3c', scoreMult: 1.2 },
  },
  {
    id: 'fireflyNight', nameKey: 'event.fireflyNight.name', durationMs: 15000, cooldownMs: 42000, minTimeMs: 24000,
    effects: { tint: '#1b1b3a', wind: 0.05, scoreMult: 1.2 },
  },
  {
    id: 'timeRift', nameKey: 'event.timeRift.name', durationMs: 5000, cooldownMs: 48000, minTimeMs: 30000,
    effects: { timeScale: 0.55, tint: '#16324a', scoreMult: 1.6 },
  },
  {
    id: 'featherstorm', nameKey: 'event.featherstorm.name', durationMs: 8000, cooldownMs: 52000, minTimeMs: 40000,
    effects: { wind: 0.55, fog: 0.3, spawnBoost: 1.5, tint: '#4a3058', scoreMult: 1.5 },
  },
];

// ---------------------------------------------------------------------------
// Environment interactive objects
// ---------------------------------------------------------------------------
export type EnvKind =
  | 'windmill' | 'lanterns' | 'fenceCan' | 'sign' | 'bell' | 'scarecrow'
  | 'pumpkins' | 'mushrooms' | 'water' | 'bucket' | 'hollow' | 'reeds'
  | 'cart' | 'weathervane' | 'bottle' | 'fireflies' | 'ghostlights';

export interface EnvConfig {
  id: string;
  kind: EnvKind;
  x: number; // 0..1 relative
  y: number; // 0..1 relative
  r: number; // hit radius px (logical)
  points: number;
  chainId?: string;
  exclusiveMaps?: MapId[];
}

export const ENV_OBJECTS: EnvConfig[] = [
  { id: 'windmill', kind: 'windmill', x: 0.13, y: 0.62, r: 62, points: 120, chainId: 'chain_windmill', exclusiveMaps: ['moor', 'cliffs'] },
  { id: 'lanterns', kind: 'lanterns', x: 0.83, y: 0.5, r: 60, points: 90, chainId: 'chain_lanterns', exclusiveMaps: ['moor'] },
  { id: 'fence', kind: 'fenceCan', x: 0.28, y: 0.79, r: 46, points: 80, chainId: 'chain_fence', exclusiveMaps: ['moor'] },
  { id: 'sign', kind: 'sign', x: 0.62, y: 0.72, r: 44, points: 70 },
  { id: 'bell', kind: 'bell', x: 0.78, y: 0.42, r: 40, points: 140, chainId: 'chain_bell' },
  { id: 'scarecrow', kind: 'scarecrow', x: 0.45, y: 0.74, r: 52, points: 100, chainId: 'chain_scarecrow' },
  { id: 'pumpkins', kind: 'pumpkins', x: 0.93, y: 0.8, r: 46, points: 90, chainId: 'chain_pumpkins', exclusiveMaps: ['moor', 'moon'] },
  { id: 'mushrooms', kind: 'mushrooms', x: 0.06, y: 0.86, r: 46, points: 90, chainId: 'chain_mushrooms' },
  { id: 'water', kind: 'water', x: 0.5, y: 0.88, r: 110, points: 100, chainId: 'chain_water' },
  { id: 'bucket', kind: 'bucket', x: 0.34, y: 0.24, r: 36, points: 90, chainId: 'chain_bucket' },
  { id: 'hollow', kind: 'hollow', x: 0.9, y: 0.3, r: 42, points: 160, chainId: 'chain_hollow', exclusiveMaps: ['moor', 'moon'] },
  { id: 'reeds', kind: 'reeds', x: 0.18, y: 0.86, r: 56, points: 100, chainId: 'chain_reeds', exclusiveMaps: ['moor', 'moon'] },
  { id: 'cart', kind: 'cart', x: 0.68, y: 0.78, r: 56, points: 110, chainId: 'chain_cart' },
  { id: 'weathervane', kind: 'weathervane', x: 0.42, y: 0.34, r: 40, points: 120, exclusiveMaps: ['cliffs', 'moor'] },
  { id: 'bottle', kind: 'bottle', x: 0.52, y: 0.6, r: 32, points: 200, chainId: 'chain_bottle' },
  { id: 'fireflies', kind: 'fireflies', x: 0.24, y: 0.42, r: 64, points: 130, exclusiveMaps: ['moon', 'moor'] },
  { id: 'ghostlights', kind: 'ghostlights', x: 0.66, y: 0.44, r: 64, points: 160, exclusiveMaps: ['moon'] },
];

// ---------------------------------------------------------------------------
// Chains (each: sequence of steps with delay, action & payload)
// ---------------------------------------------------------------------------
export interface ChainStep {
  delayMs: number;
  action: 'spawn' | 'points' | 'timeScale' | 'event' | 'shake' | 'sound' | 'chain_start';
  payload?: string | number;
}

/**
 * Stations = steps whose action is NOT 'shake'.
 * Every chain guarantees >= 5 stations so the chain_5 challenge is always reachable.
 */
export const CHAINS: Record<string, { nameKey: string; steps: ChainStep[] }> = {
  chain_bucket: {
    nameKey: 'chain.bucket.name',
    steps: [
      { delayMs: 0, action: 'shake', payload: 1 },
      { delayMs: 200, action: 'sound', payload: 'bucket' },
      { delayMs: 600, action: 'spawn', payload: 'goldschnabel' },
      { delayMs: 1000, action: 'points', payload: 250 },
      { delayMs: 1500, action: 'sound', payload: 'bell' },
      { delayMs: 1900, action: 'spawn', payload: 'schwarm' },
    ],
  },
  chain_bell: {
    nameKey: 'chain.bell.name',
    steps: [
      { delayMs: 0, action: 'sound', payload: 'bell' },
      { delayMs: 350, action: 'spawn', payload: 'schwarm' },
      { delayMs: 700, action: 'points', payload: 200 },
      { delayMs: 1100, action: 'sound', payload: 'swarm' },
      { delayMs: 1500, action: 'spawn', payload: 'flatterer' },
    ],
  },
  chain_scarecrow: {
    nameKey: 'chain.scarecrow.name',
    steps: [
      { delayMs: 0, action: 'shake', payload: 1 },
      { delayMs: 200, action: 'sound', payload: 'scarecrow' },
      { delayMs: 500, action: 'spawn', payload: 'schnellfeder' },
      { delayMs: 800, action: 'spawn', payload: 'schnellfeder' },
      { delayMs: 1300, action: 'points', payload: 150 },
      { delayMs: 1700, action: 'sound', payload: 'scarecrow' },
    ],
  },
  chain_pumpkins: {
    nameKey: 'chain.pumpkins.name',
    steps: [
      { delayMs: 0, action: 'shake', payload: 0.6 },
      { delayMs: 200, action: 'sound', payload: 'pumpkin' },
      { delayMs: 320, action: 'spawn', payload: 'flatterer' },
      { delayMs: 520, action: 'points', payload: 120 },
      { delayMs: 720, action: 'spawn', payload: 'flatterer' },
      { delayMs: 950, action: 'sound', payload: 'pumpkin' },
    ],
  },
  chain_mushrooms: {
    nameKey: 'chain.mushrooms.name',
    steps: [
      { delayMs: 0, action: 'sound', payload: 'mushroom' },
      { delayMs: 300, action: 'event', payload: 'fog' },
      { delayMs: 800, action: 'spawn', payload: 'nebelfluesterer' },
      { delayMs: 1300, action: 'points', payload: 120 },
      { delayMs: 1700, action: 'spawn', payload: 'nebelfluesterer' },
    ],
  },
  chain_water: {
    nameKey: 'chain.water.name',
    steps: [
      { delayMs: 0, action: 'sound', payload: 'splash' },
      { delayMs: 250, action: 'spawn', payload: 'flatterer' },
      { delayMs: 500, action: 'points', payload: 180 },
      { delayMs: 800, action: 'sound', payload: 'splash' },
      { delayMs: 1100, action: 'spawn', payload: 'schnellfeder' },
    ],
  },
  chain_reeds: {
    nameKey: 'chain.reeds.name',
    steps: [
      { delayMs: 0, action: 'sound', payload: 'reed' },
      { delayMs: 250, action: 'event', payload: 'reedMass' },
      { delayMs: 700, action: 'points', payload: 180 },
      { delayMs: 1000, action: 'spawn', payload: 'flatterer' },
      { delayMs: 1300, action: 'sound', payload: 'swarm' },
    ],
  },
  chain_hollow: {
    nameKey: 'chain.hollow.name',
    steps: [
      { delayMs: 0, action: 'sound', payload: 'hollow' },
      { delayMs: 300, action: 'spawn', payload: 'schwarm' },
      { delayMs: 700, action: 'points', payload: 150 },
      { delayMs: 1000, action: 'sound', payload: 'hollow' },
      { delayMs: 1300, action: 'spawn', payload: 'kurvensegler' },
    ],
  },
  chain_windmill: {
    nameKey: 'chain.windmill.name',
    steps: [
      { delayMs: 0, action: 'sound', payload: 'windmill' },
      { delayMs: 200, action: 'event', payload: 'wind' },
      { delayMs: 600, action: 'spawn', payload: 'sturmvogel' },
      { delayMs: 900, action: 'points', payload: 120 },
      { delayMs: 1300, action: 'spawn', payload: 'sturmvogel' },
    ],
  },
  chain_lanterns: {
    nameKey: 'chain.lanterns.name',
    steps: [
      { delayMs: 0, action: 'sound', payload: 'lantern' },
      { delayMs: 250, action: 'points', payload: 160 },
      { delayMs: 600, action: 'spawn', payload: 'goldschnabel' },
      { delayMs: 1000, action: 'points', payload: 160 },
      { delayMs: 1400, action: 'spawn', payload: 'goldschnabel' },
    ],
  },
  chain_fence: {
    nameKey: 'chain.fence.name',
    steps: [
      { delayMs: 0, action: 'sound', payload: 'fence' },
      { delayMs: 200, action: 'spawn', payload: 'flatterer' },
      { delayMs: 450, action: 'points', payload: 100 },
      { delayMs: 700, action: 'spawn', payload: 'flatterer' },
      { delayMs: 1000, action: 'sound', payload: 'fence' },
    ],
  },
  chain_cart: {
    nameKey: 'chain.cart.name',
    steps: [
      { delayMs: 0, action: 'sound', payload: 'cart' },
      { delayMs: 300, action: 'shake', payload: 0.8 },
      { delayMs: 500, action: 'spawn', payload: 'korkenzieher' },
      { delayMs: 800, action: 'points', payload: 130 },
      { delayMs: 1100, action: 'spawn', payload: 'flatterer' },
      { delayMs: 1400, action: 'sound', payload: 'cart' },
    ],
  },
  chain_bottle: {
    nameKey: 'chain.bottle.name',
    steps: [
      { delayMs: 0, action: 'sound', payload: 'bottle' },
      { delayMs: 200, action: 'points', payload: 250 },
      { delayMs: 500, action: 'spawn', payload: 'goldschnabel' },
      { delayMs: 800, action: 'sound', payload: 'bottle' },
      { delayMs: 1100, action: 'spawn', payload: 'goldschnabel' },
    ],
  },
};

/**
 * Stations (for the 5-station challenge) = steps that are not 'shake'.
 * All chains above have >= 5 stations.
 */
export const CHAIN_STATIONS_MIN = 5;

// ---------------------------------------------------------------------------
// Achievements
// ---------------------------------------------------------------------------
export interface AchievementDef {
  id: string;
  nameKey: string;
  descKey: string;
  metric: 'score' | 'kills' | 'perfectHits' | 'prevStreak' | 'combo' | 'chains' | 'collectibles' | 'bosses' | 'goldStorm' | 'perfectRun' | 'noMissRun' | 'level' | 'daily' | 'accuracy' | 'eventBonuses' | 'warms' | 'multikill';
  target: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_hit', nameKey: 'ach.first_hit.name', descKey: 'ach.first_hit.desc', metric: 'kills', target: 1 },
  { id: 'hundred_score', nameKey: 'ach.hundred_score.name', descKey: 'ach.hundred_score.desc', metric: 'score', target: 1000 },
  { id: 'perfect_streak_5', nameKey: 'ach.perfect_streak_5.name', descKey: 'ach.perfect_streak_5.desc', metric: 'prevStreak', target: 5 },
  { id: 'perfect_10', nameKey: 'ach.perfect_10.name', descKey: 'ach.perfect_10.desc', metric: 'perfectHits', target: 10 },
  { id: 'combo_20', nameKey: 'ach.combo_20.name', descKey: 'ach.combo_20.desc', metric: 'combo', target: 20 },
  { id: 'chain_5', nameKey: 'ach.chain_5.name', descKey: 'ach.chain_5.desc', metric: 'chains', target: 1 },
  { id: 'collectibles_10', nameKey: 'ach.collectibles_10.name', descKey: 'ach.collectibles_10.desc', metric: 'collectibles', target: 10 },
  { id: 'boss_kill', nameKey: 'ach.boss_kill.name', descKey: 'ach.boss_kill.desc', metric: 'bosses', target: 1 },
  { id: 'storm_gold', nameKey: 'ach.storm_gold.name', descKey: 'ach.storm_gold.desc', metric: 'goldStorm', target: 1 },
  { id: 'perfect_run', nameKey: 'ach.perfect_run.name', descKey: 'ach.perfect_run.desc', metric: 'perfectRun', target: 1 },
  { id: 'no_miss_run', nameKey: 'ach.no_miss_run.name', descKey: 'ach.no_miss_run.desc', metric: 'noMissRun', target: 1 },
  { id: 'accuracy_80', nameKey: 'ach.accuracy_80.name', descKey: 'ach.accuracy_80.desc', metric: 'accuracy', target: 80 },
  { id: 'event_master', nameKey: 'ach.event_master.name', descKey: 'ach.event_master.desc', metric: 'eventBonuses', target: 5 },
  { id: 'multikill_2', nameKey: 'ach.multikill_2.name', descKey: 'ach.multikill_2.desc', metric: 'multikill', target: 2 },
  { id: 'warms_1', nameKey: 'ach.warms_1.name', descKey: 'ach.warms_1.desc', metric: 'warms', target: 1 },
  { id: 'level_3', nameKey: 'ach.level_3.name', descKey: 'ach.level_3.desc', metric: 'level', target: 3 },
  { id: 'level_5', nameKey: 'ach.level_5.name', descKey: 'ach.level_5.desc', metric: 'level', target: 5 },
  { id: 'daily_3', nameKey: 'ach.daily_3.name', descKey: 'ach.daily_3.desc', metric: 'daily', target: 3 },
];

// ---------------------------------------------------------------------------
// Challenges (in-run)
// ---------------------------------------------------------------------------
export interface ChallengeDef {
  id: string;
  nameKey: string;
  descKey: string;
  metric: 'streak' | 'perfectStreak' | 'swarm' | 'bossNoMiss' | 'collectibles' | 'accuracy' | 'chainStations' | 'stormGold';
  target: number;
}

export const CHALLENGES: ChallengeDef[] = [
  { id: 'ch_streak_20', nameKey: 'challenge.streak_20.name', descKey: 'challenge.streak_20.desc', metric: 'streak', target: 20 },
  { id: 'ch_perfect_5', nameKey: 'challenge.perfect_5.name', descKey: 'challenge.perfect_5.desc', metric: 'perfectStreak', target: 5 },
  { id: 'ch_swarm_3', nameKey: 'challenge.swarm_3.name', descKey: 'challenge.swarm_3.desc', metric: 'swarm', target: 3 },
  { id: 'ch_boss_no_miss', nameKey: 'challenge.boss_no_miss.name', descKey: 'challenge.boss_no_miss.desc', metric: 'bossNoMiss', target: 1 },
  { id: 'ch_collect_8', nameKey: 'challenge.collect_8.name', descKey: 'challenge.collect_8.desc', metric: 'collectibles', target: 8 },
  { id: 'ch_accuracy_80', nameKey: 'challenge.accuracy_80.name', descKey: 'challenge.accuracy_80.desc', metric: 'accuracy', target: 80 },
  { id: 'ch_chain_5', nameKey: 'challenge.chain_5.name', descKey: 'challenge.chain_5.desc', metric: 'chainStations', target: 5 },
  { id: 'ch_gold_storm', nameKey: 'challenge.gold_storm.name', descKey: 'challenge.gold_storm.desc', metric: 'stormGold', target: 1 },
];

// ---------------------------------------------------------------------------
// Progression
// ---------------------------------------------------------------------------
export const PROGRESSION = {
  xpPerScore: 1,
  levelCurve: (level: number) => 400 + (level - 1) * 650, // xp needed for level
} as const;

export const CLIMB = {
  tierPerLevel: 8, // XP needed increases by 650 per level (see PROGRESSION)
} as const;

// ---------------------------------------------------------------------------
// Weapon cosmetics
// ---------------------------------------------------------------------------
export const WEAPON_SKINS = [
  { id: 'standard', nameKey: 'skin.standard.name', unlockLevel: 1, barrelLen: 66, body: '#3b2f2a', accent: '#f6c453' },
  { id: 'moormoss', nameKey: 'skin.moormoss.name', unlockLevel: 2, barrelLen: 62, body: '#3d5240', accent: '#9fdc8b' },
  { id: 'goldschnabel', nameKey: 'skin.gold.name', unlockLevel: 4, barrelLen: 70, body: '#6b5b2a', accent: '#ffdf6b' },
  { id: 'nachtlicht', nameKey: 'skin.nacht.name', unlockLevel: 6, barrelLen: 64, body: '#26203a', accent: '#8ef0d2' },
] as const;

export const CROSSHAIRS = [
  { id: 'classic', nameKey: 'crosshair.classic.name', unlockLevel: 1 },
  { id: 'dot', nameKey: 'crosshair.dot.name', unlockLevel: 2 },
  { id: 'ring', nameKey: 'crosshair.ring.name', unlockLevel: 3 },
  { id: 'feather', nameKey: 'crosshair.feather.name', unlockLevel: 5 },
] as const;

export const HUD_SKINS = [
  { id: 'classic', nameKey: 'hud.classic.name', unlockLevel: 1 },
  { id: 'neon', nameKey: 'hud.neon.name', unlockLevel: 3 },
  { id: 'parchment', nameKey: 'hud.parchment.name', unlockLevel: 4 },
  { id: 'moon', nameKey: 'hud.moon.name', unlockLevel: 6 },
] as const;

// ---------------------------------------------------------------------------
// Time attack & misc
// ---------------------------------------------------------------------------
export const TIMING = {
  eventBannerMs: 2600,
  bannerMinGapMs: 5000,
  hudUpdateIntervalMs: 125,
  resultsDelayMs: 900,
  tutorialDurationMs: 9000,
} as const;

/** languages */
export const LANGUAGES: Language[] = ['de', 'en'];

/** sensible defaults (overridden by savegame) */
export const DEFAULT_SETTINGS = {
  defaultMode: 'classic' as 'classic' | 'blitz' | 'precision' | 'endless' | 'daily' | 'zen',
  defaultMap: 'moor' as 'moor' | 'cliffs' | 'moon',
  muted: false,
  masterVolume: 0.8,
  musicVolume: 0.72,
  sfxVolume: 0.9,
  ambienceVolume: 0.7,
  quality: 'high' as 'low' | 'medium' | 'high',
  screenShake: 1,
  particleDensity: 1,
  crosshairSize: 1,
  crosshairColor: '#f6c453',
  colorblind: false,
  highContrastHits: false,
  reducedMotion: false,
  reduceFlash: false,
  language: 'auto' as 'auto' | 'de' | 'en',
  weaponSkin: 'standard',
  crosshairSkin: 'classic',
  hudSkin: 'classic',
  showFPS: false,
  keys: { reload: 'KeyR', pause: 'KeyP', endRound: 'Escape' },
};

export type Settings = typeof DEFAULT_SETTINGS;
