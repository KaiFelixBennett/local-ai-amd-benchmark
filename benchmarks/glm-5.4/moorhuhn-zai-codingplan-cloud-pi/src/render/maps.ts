/**
 * Kartendaten: Paletten, Objektplatzierungen, Kettenreaktionen und Ereignis-Gewichte.
 */
import type { EnvironmentKind, EventId, MapId } from '../core/types';

export type Palette = {
  skyTop: string;
  skyBottom: string;
  sun: string;
  sunGlow: string;
  farHill: string;
  midHill: string;
  nearHill: string;
  ground: string;
  groundDark: string;
  water: string;
  waterDeep: string;
  fog: string;
  foliage: string;
  foliageDark: string;
  trunk: string;
  accent: string;
  windowLight: string;
  night: boolean;
};

export type EnvPlacement = {
  id: string;
  kind: EnvironmentKind;
  x: number;
  y: number;
  scale?: number;
  variant?: number;
  /** Zunächst unsichtbar ( erscheint durch Kettenreaktion). */
  hidden?: boolean;
  radius?: number;
  points?: number;
};

export type ChainDef = {
  id: string;
  nameKey: string;
  /** Objekt-IDs in Reihenfolge. */
  steps: string[];
  windowSec: number;
  bonus: number;
};

export type MapDef = {
  id: MapId;
  nameKey: string;
  descKey: string;
  palette: Palette;
  horizonY: number;
  waterTop: number;
  env: EnvPlacement[];
  chains: ChainDef[];
  exclusiveEvent: EventId;
  eventBias: Partial<Record<EventId, number>>;
  weather: 'none' | 'rain' | 'fog';
  /** Niederschlagsart für Regen-Events (Schnee in Frostmoor). */
  precipitation: 'rain' | 'snow';
  fogBase: number;
  windBase: number;
  musicTheme: MapId;
};

const mistmoor: MapDef = {
  id: 'mistmoor',
  nameKey: 'map.mistmoor',
  descKey: 'map.mistmoor.desc',
  palette: {
    skyTop: '#2c3a6e',
    skyBottom: '#f2a25c',
    sun: '#ffd98a',
    sunGlow: 'rgba(255,190,110,0.55)',
    farHill: '#5b4d7e',
    midHill: '#3d5a3a',
    nearHill: '#2a3f2a',
    ground: '#3b2e1c',
    groundDark: '#241a0f',
    water: '#2b4a6b',
    waterDeep: '#152a44',
    fog: '#ead9c6',
    foliage: '#3f7a3a',
    foliageDark: '#244a24',
    trunk: '#4a2c10',
    accent: '#ffc23d',
    windowLight: '#ffd98a',
    night: false,
  },
  horizonY: 660,
  waterTop: 830,
  weather: 'fog',
  precipitation: 'rain',
  fogBase: 0.25,
  windBase: 0,
  musicTheme: 'mistmoor',
  exclusiveEvent: 'reedRush',
  eventBias: { fog: 1.6, frogConcert: 1.5, reedRush: 2 },
  env: [
    { id: 'windmill', kind: 'windmill', x: 330, y: 700, radius: 110 },
    { id: 'weathervane', kind: 'weathervane', x: 330, y: 180, radius: 60, points: 40 },
    { id: 'lantern1', kind: 'lantern', x: 700, y: 740, radius: 40, points: 30 },
    { id: 'lantern2', kind: 'lantern', x: 1250, y: 745, radius: 40, points: 30 },
    { id: 'fence', kind: 'cans', x: 1660, y: 735, radius: 0 },
    { id: 'can1', kind: 'cans', x: 1500, y: 668, radius: 30, points: 25 },
    { id: 'can2', kind: 'cans', x: 1566, y: 668, radius: 30, points: 25 },
    { id: 'can3', kind: 'cans', x: 1632, y: 668, radius: 30, points: 25 },
    { id: 'can4', kind: 'cans', x: 1698, y: 668, radius: 30, points: 25 },
    { id: 'can5', kind: 'cans', x: 1764, y: 668, radius: 30, points: 25 },
    { id: 'can6', kind: 'cans', x: 1830, y: 668, radius: 30, points: 25 },
    { id: 'sign', kind: 'sign', x: 905, y: 740, radius: 70, points: 20 },
    { id: 'bottle_sign', kind: 'bottle', x: 960, y: 740, radius: 24, points: 100, hidden: true },
    { id: 'bell', kind: 'bell', x: 1480, y: 540, radius: 56, points: 40 },
    { id: 'rope', kind: 'bucketRope', x: 1480, y: 300, radius: 50, points: 20 },
    { id: 'bucket', kind: 'bucketRope', x: 1480, y: 370, radius: 40, points: 60 },
    { id: 'scarecrow', kind: 'scarecrow', x: 1110, y: 745, radius: 90, points: 50 },
    { id: 'pumpkin1', kind: 'pumpkin', x: 520, y: 770, radius: 60, points: 30 },
    { id: 'pumpkin2', kind: 'pumpkin', x: 560, y: 800, radius: 60, points: 30 },
    { id: 'pumpkin3', kind: 'pumpkin', x: 1700, y: 810, radius: 60, points: 30 },
    { id: 'mushroom1', kind: 'mushroom', x: 830, y: 775, radius: 52, points: 20 },
    { id: 'mushroom2', kind: 'mushroom', x: 1300, y: 765, radius: 52, points: 20 },
    { id: 'water', kind: 'water', x: 960, y: 960, radius: 0 },
    { id: 'treeHole', kind: 'treeHole', x: 1830, y: 380, radius: 54, points: 200 },
    { id: 'reeds1', kind: 'reeds', x: 120, y: 820, radius: 0 },
    { id: 'reeds2', kind: 'reeds', x: 430, y: 840, radius: 0 },
    { id: 'reeds3', kind: 'reeds', x: 1760, y: 840, radius: 0 },
    { id: 'cart', kind: 'cart', x: 1340, y: 780, radius: 100, points: 20 },
    { id: 'bottle_cart', kind: 'bottle', x: 1370, y: 720, radius: 24, points: 100, hidden: true },
    { id: 'firefly1', kind: 'firefly', x: 250, y: 640, radius: 22, points: 35 },
    { id: 'firefly2', kind: 'firefly', x: 640, y: 580, radius: 22, points: 35 },
    { id: 'firefly3', kind: 'firefly', x: 1180, y: 600, radius: 22, points: 35 },
    { id: 'firefly4', kind: 'firefly', x: 1580, y: 650, radius: 22, points: 35 },
    { id: 'firefly5', kind: 'firefly', x: 880, y: 520, radius: 22, points: 35 },
    { id: 'ghost_sign', kind: 'ghostlight', x: 960, y: 560, radius: 40, points: 150, hidden: true },
  ],
  chains: [
    {
      id: 'bucket',
      nameKey: 'chain.bucket',
      steps: ['rope', 'bucket', 'bell'],
      windowSec: 8,
      bonus: 250,
    },
    { id: 'cart', nameKey: 'chain.cart', steps: ['cart', 'fence'], windowSec: 6, bonus: 200 },
    {
      id: 'lanterns',
      nameKey: 'chain.lanterns',
      steps: ['lantern1', 'lantern2', 'bottle_sign'],
      windowSec: 14,
      bonus: 150,
    },
    {
      id: 'sign',
      nameKey: 'chain.sign',
      steps: ['sign', 'bottle_sign', 'ghost_sign'],
      windowSec: 12,
      bonus: 300,
    },
    {
      id: 'windmill',
      nameKey: 'chain.weathervane',
      steps: ['weathervane', 'windmill'],
      windowSec: 10,
      bonus: 120,
    },
    {
      id: 'scare',
      nameKey: 'chain.scarecrow',
      steps: ['mushroom1', 'scarecrow'],
      windowSec: 6,
      bonus: 120,
    },
  ],
};

const stormcliffs: MapDef = {
  id: 'stormcliffs',
  nameKey: 'map.stormcliffs',
  descKey: 'map.stormcliffs.desc',
  palette: {
    skyTop: '#1c2636',
    skyBottom: '#7d8c9a',
    sun: '#c8d0d8',
    sunGlow: 'rgba(200,215,225,0.35)',
    farHill: '#3c4c5c',
    midHill: '#2a3a46',
    nearHill: '#1b252d',
    ground: '#4a4f55',
    groundDark: '#2b2f34',
    water: '#2a4a5c',
    waterDeep: '#12303c',
    fog: '#b9c6cf',
    foliage: '#3a5a4a',
    foliageDark: '#1f3a30',
    trunk: '#3a2a1a',
    accent: '#ff6b6b',
    windowLight: '#ffe08a',
    night: false,
  },
  horizonY: 540,
  waterTop: 560,
  weather: 'rain',
  precipitation: 'rain',
  fogBase: 0.12,
  windBase: 70,
  musicTheme: 'stormcliffs',
  exclusiveEvent: 'storm',
  eventBias: { storm: 2.2, wind: 2, rainFront: 2, miniBoss: 1.3 },
  env: [
    { id: 'lighthouse', kind: 'lighthouse', x: 1660, y: 800, radius: 100, points: 60 },
    { id: 'foghorn', kind: 'foghorn', x: 1440, y: 800, radius: 60, points: 40 },
    { id: 'buoy', kind: 'buoy', x: 300, y: 740, radius: 56, points: 35 },
    { id: 'crates', kind: 'crates', x: 640, y: 800, radius: 90, points: 20 },
    { id: 'bottle_crates', kind: 'bottle', x: 690, y: 740, radius: 24, points: 100, hidden: true },
    { id: 'hut', kind: 'crates', x: 1100, y: 800, radius: 0 },
    { id: 'weathervane', kind: 'weathervane', x: 1100, y: 420, radius: 60, points: 40 },
    { id: 'lantern1', kind: 'lantern', x: 900, y: 760, radius: 40, points: 30 },
    { id: 'can1', kind: 'cans', x: 600, y: 640, radius: 30, points: 25 },
    { id: 'can2', kind: 'cans', x: 650, y: 640, radius: 30, points: 25 },
    { id: 'can3', kind: 'cans', x: 700, y: 640, radius: 30, points: 25 },
    { id: 'can4', kind: 'cans', x: 640, y: 580, radius: 30, points: 25 },
    { id: 'sign', kind: 'sign', x: 1300, y: 790, radius: 70, points: 20 },
    { id: 'bell', kind: 'bell', x: 1220, y: 440, radius: 56, points: 40 },
    { id: 'nestBox', kind: 'nestBox', x: 1300, y: 500, radius: 50, points: 120 },
    { id: 'water', kind: 'water', x: 960, y: 640, radius: 0 },
    { id: 'scarecrow', kind: 'scarecrow', x: 980, y: 760, radius: 90, points: 50 },
    { id: 'reeds1', kind: 'reeds', x: 180, y: 760, radius: 0 },
    { id: 'reeds2', kind: 'reeds', x: 1450, y: 790, radius: 0 },
    { id: 'rock1', kind: 'crates', x: 480, y: 800, radius: 0 },
    { id: 'rock2', kind: 'crates', x: 1820, y: 800, radius: 0 },
    { id: 'pumpkin1', kind: 'pumpkin', x: 820, y: 800, radius: 60, points: 30 },
    { id: 'mushroom1', kind: 'mushroom', x: 1180, y: 800, radius: 52, points: 20 },
    {
      id: 'ghost_horn',
      kind: 'ghostlight',
      x: 1500,
      y: 560,
      radius: 40,
      points: 150,
      hidden: true,
    },
    { id: 'treeHole', kind: 'treeHole', x: 60, y: 520, radius: 54, points: 200 },
    { id: 'firefly1', kind: 'firefly', x: 400, y: 500, radius: 22, points: 35 },
    { id: 'firefly2', kind: 'firefly', x: 1050, y: 520, radius: 22, points: 35 },
  ],
  chains: [
    {
      id: 'lighthouse',
      nameKey: 'chain.lighthouse',
      steps: ['lighthouse', 'foghorn', 'buoy'],
      windowSec: 10,
      bonus: 300,
    },
    {
      id: 'crates',
      nameKey: 'chain.crates',
      steps: ['crates', 'can1', 'can2', 'can3', 'can4', 'bell', 'nestBox'],
      windowSec: 12,
      bonus: 350,
    },
    {
      id: 'sign',
      nameKey: 'chain.sign',
      steps: ['sign', 'bottle_crates', 'ghost_horn'],
      windowSec: 12,
      bonus: 300,
    },
    {
      id: 'wind',
      nameKey: 'chain.weathervane',
      steps: ['weathervane', 'scarecrow'],
      windowSec: 8,
      bonus: 150,
    },
  ],
};

const moonmarsh: MapDef = {
  id: 'moonmarsh',
  nameKey: 'map.moonmarsh',
  descKey: 'map.moonmarsh.desc',
  palette: {
    skyTop: '#0a0e24',
    skyBottom: '#2b2a5e',
    sun: '#f4f4ff',
    sunGlow: 'rgba(200,210,255,0.45)',
    farHill: '#1a1a3c',
    midHill: '#131331',
    nearHill: '#0d0d24',
    ground: '#1b1b30',
    groundDark: '#0d0d18',
    water: '#1a2a5e',
    waterDeep: '#0a1034',
    fog: '#8f9bd9',
    foliage: '#1f3a4a',
    foliageDark: '#0f1f2a',
    trunk: '#1a1024',
    accent: '#9df5ff',
    windowLight: '#ffd98a',
    night: true,
  },
  horizonY: 680,
  waterTop: 840,
  weather: 'fog',
  precipitation: 'rain',
  fogBase: 0.18,
  windBase: 10,
  musicTheme: 'moonmarsh',
  exclusiveEvent: 'fullMoon',
  eventBias: { fullMoon: 2.5, fireflyNight: 2.5, timeRift: 1.5, miniBoss: 1.2 },
  env: [
    { id: 'stone1', kind: 'stoneCircle', x: 360, y: 760, radius: 56, points: 30 },
    { id: 'stone2', kind: 'stoneCircle', x: 460, y: 775, radius: 56, points: 30 },
    { id: 'stone3', kind: 'stoneCircle', x: 560, y: 760, radius: 56, points: 30 },
    { id: 'stone4', kind: 'stoneCircle', x: 300, y: 790, radius: 56, points: 30 },
    { id: 'stone5', kind: 'stoneCircle', x: 620, y: 790, radius: 56, points: 30 },
    { id: 'glow1', kind: 'glowShroom', x: 760, y: 780, radius: 52, points: 20 },
    { id: 'glow2', kind: 'glowShroom', x: 1020, y: 800, radius: 52, points: 20 },
    { id: 'glow3', kind: 'glowShroom', x: 1340, y: 780, radius: 52, points: 20 },
    { id: 'glow4', kind: 'glowShroom', x: 1620, y: 810, radius: 52, points: 20 },
    { id: 'well', kind: 'well', x: 1420, y: 790, radius: 100, points: 40 },
    { id: 'bottle_well', kind: 'bottle', x: 1420, y: 720, radius: 24, points: 100, hidden: true },
    { id: 'ghost1', kind: 'ghostlight', x: 500, y: 420, radius: 40, points: 150 },
    { id: 'ghost2', kind: 'ghostlight', x: 900, y: 320, radius: 40, points: 150 },
    { id: 'ghost3', kind: 'ghostlight', x: 1300, y: 460, radius: 40, points: 150 },
    { id: 'ghost4', kind: 'ghostlight', x: 1700, y: 360, radius: 40, points: 150 },
    { id: 'lantern1', kind: 'lantern', x: 640, y: 760, radius: 40, points: 30 },
    { id: 'lantern2', kind: 'lantern', x: 1540, y: 760, radius: 40, points: 30 },
    { id: 'treeHole', kind: 'treeHole', x: 220, y: 400, radius: 54, points: 200 },
    { id: 'reeds1', kind: 'reeds', x: 900, y: 840, radius: 0 },
    { id: 'reeds2', kind: 'reeds', x: 1760, y: 850, radius: 0 },
    { id: 'gate', kind: 'fenceGate', x: 1100, y: 790, radius: 0 },
    { id: 'can1', kind: 'cans', x: 1010, y: 690, radius: 30, points: 25 },
    { id: 'can2', kind: 'cans', x: 1075, y: 690, radius: 30, points: 25 },
    { id: 'can3', kind: 'cans', x: 1140, y: 690, radius: 30, points: 25 },
    { id: 'can4', kind: 'cans', x: 1205, y: 690, radius: 30, points: 25 },
    { id: 'bell', kind: 'bell', x: 300, y: 240, radius: 56, points: 40 },
    { id: 'cart', kind: 'cart', x: 1700, y: 800, radius: 100, points: 20 },
    { id: 'bottle_cart', kind: 'bottle', x: 1730, y: 740, radius: 24, points: 100, hidden: true },
    { id: 'pumpkin1', kind: 'pumpkin', x: 820, y: 810, radius: 60, points: 30 },
    { id: 'water', kind: 'water', x: 960, y: 960, radius: 0 },
    { id: 'firefly1', kind: 'firefly', x: 420, y: 600, radius: 22, points: 35 },
    { id: 'firefly2', kind: 'firefly', x: 880, y: 560, radius: 22, points: 35 },
    { id: 'firefly3', kind: 'firefly', x: 1240, y: 620, radius: 22, points: 35 },
    { id: 'firefly4', kind: 'firefly', x: 1600, y: 580, radius: 22, points: 35 },
    { id: 'firefly5', kind: 'firefly', x: 680, y: 500, radius: 22, points: 35 },
    { id: 'firefly6', kind: 'firefly', x: 1500, y: 500, radius: 22, points: 35 },
    { id: 'weathervane', kind: 'weathervane', x: 220, y: 60, radius: 60, points: 40 },
    { id: 'scarecrow', kind: 'scarecrow', x: 1000, y: 790, radius: 90, points: 50 },
  ],
  chains: [
    {
      id: 'stones',
      nameKey: 'chain.stone',
      steps: ['stone1', 'stone2', 'stone3'],
      windowSec: 10,
      bonus: 200,
    },
    {
      id: 'well',
      nameKey: 'chain.well',
      steps: ['well', 'bottle_well', 'ghost3'],
      windowSec: 12,
      bonus: 300,
    },
    { id: 'cart', nameKey: 'chain.cart', steps: ['cart', 'gate'], windowSec: 6, bonus: 200 },
    {
      id: 'lanterns',
      nameKey: 'chain.lanterns',
      steps: ['lantern1', 'lantern2', 'bottle_cart'],
      windowSec: 14,
      bonus: 150,
    },
    {
      id: 'bell',
      nameKey: 'chain.ghost',
      steps: ['bell', 'ghost1', 'ghost2'],
      windowSec: 10,
      bonus: 250,
    },
  ],
};

const frostmoor: MapDef = {
  id: 'frostmoor',
  nameKey: 'map.frostmoor',
  descKey: 'map.frostmoor.desc',
  palette: {
    skyTop: '#4f74a0',
    skyBottom: '#e2edf7',
    sun: '#fff8e8',
    sunGlow: 'rgba(255,245,220,0.5)',
    farHill: '#8ea6c2',
    midHill: '#6b86a4',
    nearHill: '#4b6381',
    ground: '#edf3f8',
    groundDark: '#b7c8d8',
    water: '#aad2ea',
    waterDeep: '#6f9fc7',
    fog: '#ffffff',
    foliage: '#2f5f4a',
    foliageDark: '#1d3d30',
    trunk: '#3a2a1a',
    accent: '#7fe3ff',
    windowLight: '#ffd98a',
    night: false,
  },
  horizonY: 660,
  waterTop: 840,
  weather: 'fog',
  precipitation: 'snow',
  fogBase: 0.15,
  windBase: 30,
  musicTheme: 'frostmoor',
  exclusiveEvent: 'snowStorm',
  eventBias: { snowStorm: 2.6, wind: 1.6, timeRift: 1.3 },
  env: [
    { id: 'windmill', kind: 'windmill', x: 300, y: 700, radius: 110 },
    { id: 'weathervane', kind: 'weathervane', x: 300, y: 180, radius: 60, points: 40 },
    { id: 'lantern1', kind: 'lantern', x: 850, y: 755, radius: 40, points: 30 },
    { id: 'lantern2', kind: 'lantern', x: 1450, y: 755, radius: 40, points: 30 },
    { id: 'fence', kind: 'cans', x: 1740, y: 735, radius: 0 },
    { id: 'can1', kind: 'cans', x: 1600, y: 668, radius: 30, points: 25 },
    { id: 'can2', kind: 'cans', x: 1666, y: 668, radius: 30, points: 25 },
    { id: 'can3', kind: 'cans', x: 1732, y: 668, radius: 30, points: 25 },
    { id: 'can4', kind: 'cans', x: 1798, y: 668, radius: 30, points: 25 },
    { id: 'can5', kind: 'cans', x: 1864, y: 668, radius: 30, points: 25 },
    { id: 'sign', kind: 'sign', x: 700, y: 760, radius: 70, points: 20 },
    { id: 'bottle_sign', kind: 'bottle', x: 755, y: 760, radius: 24, points: 100, hidden: true },
    { id: 'bell', kind: 'bell', x: 1200, y: 440, radius: 56, points: 40 },
    { id: 'scarecrow', kind: 'scarecrow', x: 960, y: 760, radius: 90, points: 50 },
    { id: 'pumpkin1', kind: 'pumpkin', x: 520, y: 790, radius: 60, points: 30 },
    { id: 'pumpkin2', kind: 'pumpkin', x: 565, y: 810, radius: 60, points: 30 },
    { id: 'mushroom1', kind: 'mushroom', x: 1060, y: 780, radius: 52, points: 20 },
    { id: 'water', kind: 'water', x: 960, y: 960, radius: 0 },
    { id: 'treeHole', kind: 'treeHole', x: 1830, y: 400, radius: 54, points: 200 },
    { id: 'reeds1', kind: 'reeds', x: 110, y: 820, radius: 0 },
    { id: 'reeds2', kind: 'reeds', x: 1720, y: 830, radius: 0 },
    { id: 'crates', kind: 'crates', x: 400, y: 790, radius: 90, points: 20 },
    { id: 'bottle_crates', kind: 'bottle', x: 450, y: 730, radius: 24, points: 100, hidden: true },
    { id: 'well', kind: 'well', x: 1320, y: 790, radius: 100, points: 40 },
    { id: 'cart', kind: 'cart', x: 1500, y: 790, radius: 100, points: 20 },
    { id: 'ghost1', kind: 'ghostlight', x: 620, y: 420, radius: 40, points: 150 },
    { id: 'ghost2', kind: 'ghostlight', x: 1100, y: 340, radius: 40, points: 150 },
    { id: 'glow1', kind: 'glowShroom', x: 1200, y: 790, radius: 52, points: 20 },
    { id: 'glow2', kind: 'glowShroom', x: 1260, y: 810, radius: 52, points: 20 },
  ],
  chains: [
    { id: 'cart', nameKey: 'chain.cart', steps: ['cart', 'fence'], windowSec: 6, bonus: 200 },
    {
      id: 'well',
      nameKey: 'chain.well',
      steps: ['well', 'bottle_crates', 'ghost1'],
      windowSec: 12,
      bonus: 300,
    },
    {
      id: 'sign',
      nameKey: 'chain.sign',
      steps: ['sign', 'bottle_sign', 'ghost2'],
      windowSec: 12,
      bonus: 300,
    },
    {
      id: 'lanterns',
      nameKey: 'chain.lanterns',
      steps: ['lantern1', 'lantern2', 'bell'],
      windowSec: 12,
      bonus: 200,
    },
    {
      id: 'weathervane',
      nameKey: 'chain.weathervane',
      steps: ['weathervane', 'windmill'],
      windowSec: 10,
      bonus: 120,
    },
    {
      id: 'scare',
      nameKey: 'chain.scarecrow',
      steps: ['pumpkin1', 'scarecrow'],
      windowSec: 6,
      bonus: 120,
    },
  ],
};

export const MAPS: Record<MapId, MapDef> = { mistmoor, stormcliffs, moonmarsh, frostmoor };
