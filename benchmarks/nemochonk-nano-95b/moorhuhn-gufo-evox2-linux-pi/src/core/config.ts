import type { EventKind, LocationId, ModeId, PathKind, Settings, TargetKind } from './types';

export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;
export const FIXED_STEP = 1000 / 60;

export interface ModeConfig {
  id: ModeId;
  duration: number;
  spawnInterval: number;
  comboWindow: number;
  reloadTime: number;
  magazine: number;
  reserve: number;
  autoReload: boolean;
  scoreFactor: number;
  unlockLevel: number;
}

export const MODES: Record<ModeId, ModeConfig> = {
  classic: {
    id: 'classic',
    duration: 120,
    spawnInterval: 1050,
    comboWindow: 2600,
    reloadTime: 1150,
    magazine: 6,
    reserve: Infinity,
    autoReload: true,
    scoreFactor: 1,
    unlockLevel: 1,
  },
  blitz: {
    id: 'blitz',
    duration: 60,
    spawnInterval: 480,
    comboWindow: 1050,
    reloadTime: 850,
    magazine: 6,
    reserve: Infinity,
    autoReload: true,
    scoreFactor: 1.15,
    unlockLevel: 1,
  },
  precision: {
    id: 'precision',
    duration: 100,
    spawnInterval: 1200,
    comboWindow: 3100,
    reloadTime: 1450,
    magazine: 6,
    reserve: 30,
    autoReload: false,
    scoreFactor: 1.25,
    unlockLevel: 1,
  },
  endless: {
    id: 'endless',
    duration: Infinity,
    spawnInterval: 900,
    comboWindow: 2300,
    reloadTime: 1100,
    magazine: 6,
    reserve: Infinity,
    autoReload: true,
    scoreFactor: 1.1,
    unlockLevel: 1,
  },
  daily: {
    id: 'daily',
    duration: 120,
    spawnInterval: 900,
    comboWindow: 2400,
    reloadTime: 1100,
    magazine: 6,
    reserve: Infinity,
    autoReload: true,
    scoreFactor: 1.2,
    unlockLevel: 1,
  },
  zen: {
    id: 'zen',
    duration: Infinity,
    spawnInterval: 1450,
    comboWindow: 4200,
    reloadTime: 900,
    magazine: 6,
    reserve: Infinity,
    autoReload: true,
    scoreFactor: 0.85,
    unlockLevel: 1,
  },
};

export interface LocationConfig {
  id: LocationId;
  accent: string;
  sky: [string, string];
  ambient: 'bog' | 'coast' | 'night';
  unlockLevel: number;
}

export const LOCATIONS: Record<LocationId, LocationConfig> = {
  fen: {
    id: 'fen',
    accent: '#f2bd67',
    sky: ['#273f4b', '#e79a62'],
    ambient: 'bog',
    unlockLevel: 1,
  },
  cliffs: {
    id: 'cliffs',
    accent: '#78d9d0',
    sky: ['#172b3c', '#58788a'],
    ambient: 'coast',
    unlockLevel: 1,
  },
  moon: {
    id: 'moon',
    accent: '#b9a4ff',
    sky: ['#11152f', '#343460'],
    ambient: 'night',
    unlockLevel: 1,
  },
};

export interface TargetConfig {
  kind: TargetKind;
  nameKey: string;
  base: number;
  speed: number;
  size: number;
  hitRadius: number;
  innerRadius: number;
  weight: number;
  minPhase: number;
  maxActive?: number;
  hitsRequired: number;
  paths: PathKind[];
  color: string;
  rare: boolean;
}

const paths = {
  moor: ['linear', 'sine', 'stop'],
  swift: ['linear', 'dive', 'stop'],
  corkscrew: ['spiral', 'bezier'],
  armored: ['linear', 'sine'],
  gold: ['bezier', 'depth'],
  fog: ['sine', 'linear'],
  decoy: ['bezier', 'stop'],
  flock: ['formation', 'sine'],
  glider: ['depth', 'bezier'],
  storm: ['linear', 'dive'],
  bossArmor: ['linear', 'sine'],
  bossAcrobat: ['spiral', 'stop', 'dive'],
  bossNight: ['bezier', 'depth'],
} as const satisfies Record<TargetKind, readonly PathKind[]>;

export const TARGETS: Record<TargetKind, TargetConfig> = {
  moor: {
    kind: 'moor',
    nameKey: 'target.moor',
    base: 100,
    speed: 115,
    size: 1,
    hitRadius: 36,
    innerRadius: 15,
    weight: 30,
    minPhase: 0,
    hitsRequired: 1,
    paths: [...paths.moor],
    color: '#82c9a5',
    rare: false,
  },
  swift: {
    kind: 'swift',
    nameKey: 'target.swift',
    base: 180,
    speed: 300,
    size: 0.72,
    hitRadius: 27,
    innerRadius: 11,
    weight: 18,
    minPhase: 0.12,
    hitsRequired: 1,
    paths: [...paths.swift],
    color: '#f4cf67',
    rare: false,
  },
  corkscrew: {
    kind: 'corkscrew',
    nameKey: 'target.corkscrew',
    base: 220,
    speed: 170,
    size: 0.9,
    hitRadius: 32,
    innerRadius: 13,
    weight: 14,
    minPhase: 0.08,
    hitsRequired: 1,
    paths: [...paths.corkscrew],
    color: '#c2a0ef',
    rare: false,
  },
  armored: {
    kind: 'armored',
    nameKey: 'target.armored',
    base: 320,
    speed: 95,
    size: 1.12,
    hitRadius: 40,
    innerRadius: 16,
    weight: 10,
    minPhase: 0.18,
    hitsRequired: 3,
    paths: [...paths.armored],
    color: '#b78362',
    rare: false,
  },
  gold: {
    kind: 'gold',
    nameKey: 'target.gold',
    base: 1000,
    speed: 145,
    size: 0.9,
    hitRadius: 31,
    innerRadius: 12,
    weight: 3,
    minPhase: 0.1,
    hitsRequired: 1,
    paths: [...paths.gold],
    color: '#ffd76a',
    rare: true,
  },
  fog: {
    kind: 'fog',
    nameKey: 'target.fog',
    base: 260,
    speed: 105,
    size: 1,
    hitRadius: 35,
    innerRadius: 14,
    weight: 8,
    minPhase: 0.15,
    hitsRequired: 1,
    paths: [...paths.fog],
    color: '#a6e1dc',
    rare: false,
  },
  decoy: {
    kind: 'decoy',
    nameKey: 'target.decoy',
    base: 750,
    speed: 130,
    size: 0.95,
    hitRadius: 34,
    innerRadius: 13,
    weight: 5,
    minPhase: 0.22,
    hitsRequired: 1,
    paths: [...paths.decoy],
    color: '#ef8fa5',
    rare: true,
  },
  flock: {
    kind: 'flock',
    nameKey: 'target.flock',
    base: 120,
    speed: 210,
    size: 0.58,
    hitRadius: 25,
    innerRadius: 10,
    weight: 9,
    minPhase: 0.1,
    hitsRequired: 1,
    paths: [...paths.flock],
    color: '#8fc7df',
    rare: false,
  },
  glider: {
    kind: 'glider',
    nameKey: 'target.glider',
    base: 190,
    speed: 155,
    size: 1.15,
    hitRadius: 43,
    innerRadius: 17,
    weight: 9,
    minPhase: 0.08,
    hitsRequired: 1,
    paths: [...paths.glider],
    color: '#e99b72',
    rare: false,
  },
  storm: {
    kind: 'storm',
    nameKey: 'target.storm',
    base: 420,
    speed: 260,
    size: 0.95,
    hitRadius: 34,
    innerRadius: 13,
    weight: 0,
    minPhase: 0,
    hitsRequired: 1,
    paths: [...paths.storm],
    color: '#75a9d8',
    rare: true,
  },
  bossArmor: {
    kind: 'bossArmor',
    nameKey: 'boss.armor',
    base: 2500,
    speed: 65,
    size: 2.05,
    hitRadius: 72,
    innerRadius: 28,
    weight: 0,
    minPhase: 0,
    hitsRequired: 10,
    paths: [...paths.bossArmor],
    color: '#c58b62',
    rare: true,
  },
  bossAcrobat: {
    kind: 'bossAcrobat',
    nameKey: 'boss.acrobat',
    base: 3000,
    speed: 330,
    size: 1.65,
    hitRadius: 58,
    innerRadius: 23,
    weight: 0,
    minPhase: 0,
    hitsRequired: 8,
    paths: [...paths.bossAcrobat],
    color: '#f1c75b',
    rare: true,
  },
  bossNight: {
    kind: 'bossNight',
    nameKey: 'boss.night',
    base: 3500,
    speed: 120,
    size: 1.9,
    hitRadius: 65,
    innerRadius: 24,
    weight: 0,
    minPhase: 0,
    hitsRequired: 12,
    paths: [...paths.bossNight],
    color: '#b8a4f4',
    rare: true,
  },
};

export interface EventConfig {
  kind: EventKind;
  duration: number;
  multiplier: number;
  announcementKey: string;
}

export const EVENTS: Record<EventKind, EventConfig> = {
  fog: { kind: 'fog', duration: 12000, multiplier: 1.25, announcementKey: 'event.fog' },
  wind: { kind: 'wind', duration: 12000, multiplier: 1.2, announcementKey: 'event.wind' },
  storm: { kind: 'storm', duration: 14000, multiplier: 1.5, announcementKey: 'event.storm' },
  goldenFlock: {
    kind: 'goldenFlock',
    duration: 10000,
    multiplier: 2,
    announcementKey: 'event.golden',
  },
  moon: { kind: 'moon', duration: 14000, multiplier: 1.5, announcementKey: 'event.moon' },
  massStart: { kind: 'massStart', duration: 10000, multiplier: 1.4, announcementKey: 'event.mass' },
  balloons: {
    kind: 'balloons',
    duration: 10000,
    multiplier: 1.75,
    announcementKey: 'event.balloons',
  },
  fireflies: {
    kind: 'fireflies',
    duration: 14000,
    multiplier: 1.35,
    announcementKey: 'event.fireflies',
  },
  timeRift: { kind: 'timeRift', duration: 5000, multiplier: 2, announcementKey: 'event.time' },
  frogConcert: {
    kind: 'frogConcert',
    duration: 10000,
    multiplier: 1.3,
    announcementKey: 'event.frogs',
  },
  featherstorm: {
    kind: 'featherstorm',
    duration: 12000,
    multiplier: 2,
    announcementKey: 'event.featherstorm',
  },
};

export const DEFAULT_SETTINGS: Settings = {
  masterVolume: 0.8,
  musicVolume: 0.45,
  sfxVolume: 0.75,
  ambientVolume: 0.4,
  quality: 'high',
  screenShake: 0.65,
  particleDensity: 0.75,
  crosshairSize: 1,
  crosshairColor: 'mint',
  colorBlindSafe: false,
  highContrastHits: false,
  reducedMotion: false,
  reducedFlashes: false,
  language: 'de',
  reloadKey: 'r',
  fullscreen: false,
};

export const CROSSHAIRS: Record<string, { nameKey: string; color: string; unlockLevel: number }> = {
  mint: { nameKey: 'crosshair.mint', color: '#9fffd8', unlockLevel: 1 },
  gold: { nameKey: 'crosshair.gold', color: '#ffd36a', unlockLevel: 2 },
  coral: { nameKey: 'crosshair.coral', color: '#ff8f7a', unlockLevel: 3 },
  ice: { nameKey: 'crosshair.ice', color: '#a9ddff', unlockLevel: 4 },
  violet: { nameKey: 'crosshair.violet', color: '#d4b5ff', unlockLevel: 5 },
};

export const HUD_SKINS: Record<string, { nameKey: string; unlockLevel: number }> = {
  field: { nameKey: 'hud.field', unlockLevel: 1 },
  midnight: { nameKey: 'hud.midnight', unlockLevel: 3 },
  parchment: { nameKey: 'hud.parchment', unlockLevel: 5 },
};

export const GUN_SKINS: Record<string, { nameKey: string; color: string; unlockLevel: number }> = {
  reed: { nameKey: 'skin.reed', color: '#9a6748', unlockLevel: 1 },
  brass: { nameKey: 'skin.brass', color: '#d6a84f', unlockLevel: 2 },
  moon: { nameKey: 'skin.moon', color: '#8f83c9', unlockLevel: 4 },
};

export const CHALLENGES = [
  { id: 'clean20', target: 20, key: 'challenge.clean20' },
  { id: 'perfect5', target: 5, key: 'challenge.perfect5' },
  { id: 'accuracy80', target: 80, key: 'challenge.accuracy80' },
  { id: 'chain5', target: 5, key: 'challenge.chain5' },
  { id: 'goldStorm', target: 1, key: 'challenge.goldStorm' },
  { id: 'bossClean', target: 1, key: 'challenge.bossClean' },
] as const;
