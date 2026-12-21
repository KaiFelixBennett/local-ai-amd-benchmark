import type { BossId, MapId, ModeId, TargetType } from './types';

export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;

export const SAVE_KEY = 'moorland-mayhem-featherstorm-save';
export const SAVE_VERSION = 2;

export interface ModeConfig {
  id: ModeId;
  durationSec: number | null; // null = endless / no timer (zen, endless)
  hasTimer: boolean;
  autoReload: boolean;
  isDaily: boolean;
  descriptionKey: string;
  isLockedByDefault: boolean;
  unlockHintKey: string;
}

export const MODES: ModeConfig[] = [
  {
    id: 'classic',
    durationSec: 120,
    hasTimer: true,
    autoReload: true,
    isDaily: false,
    descriptionKey: 'mode_classic_desc',
    isLockedByDefault: false,
    unlockHintKey: 'mode_classic_hint',
  },
  {
    id: 'blitz',
    durationSec: 60,
    hasTimer: true,
    autoReload: true,
    isDaily: false,
    descriptionKey: 'mode_blitz_desc',
    isLockedByDefault: false,
    unlockHintKey: 'mode_blitz_hint',
  },
  {
    id: 'precision',
    durationSec: 120,
    hasTimer: true,
    autoReload: false,
    isDaily: false,
    descriptionKey: 'mode_precision_desc',
    isLockedByDefault: false,
    unlockHintKey: 'mode_precision_hint',
  },
  {
    id: 'endless',
    durationSec: null,
    hasTimer: false,
    autoReload: true,
    isDaily: false,
    descriptionKey: 'mode_endless_desc',
    isLockedByDefault: false,
    unlockHintKey: 'mode_endless_hint',
  },
  {
    id: 'daily',
    durationSec: 120,
    hasTimer: true,
    autoReload: true,
    isDaily: true,
    descriptionKey: 'mode_daily_desc',
    isLockedByDefault: false,
    unlockHintKey: 'mode_daily_hint',
  },
  {
    id: 'zen',
    durationSec: null,
    hasTimer: false,
    autoReload: true,
    isDaily: false,
    descriptionKey: 'mode_zen_desc',
    isLockedByDefault: false,
    unlockHintKey: 'mode_zen_hint',
  },
];

export interface MapConfig {
  id: MapId;
  isLockedByDefault: boolean;
  unlockScoreRequired: number; // 0 = unlocked by playing 1 game
  lockReasonKey: string;
  hasWind: boolean;
  hasStorm: boolean;
  isNight: boolean;
  exclusiveTargetTypes: TargetType[];
  eventIds: string[];
}

export const MAPS: MapConfig[] = [
  {
    id: 'nebelmoor',
    isLockedByDefault: false,
    unlockScoreRequired: 0,
    lockReasonKey: 'map_nebelmoor_lock',
    hasWind: false,
    hasStorm: false,
    isNight: false,
    exclusiveTargetTypes: [],
    eventIds: ['fog', 'frog_concert', 'golden_swarm', 'featherstorm'],
  },
  {
    id: 'sturmklippen',
    isLockedByDefault: true,
    unlockScoreRequired: 0,
    lockReasonKey: 'map_sturmklippen_lock',
    hasWind: true,
    hasStorm: true,
    isNight: false,
    exclusiveTargetTypes: ['sturmvogel'],
    eventIds: ['wind_gust', 'rain', 'storm', 'golden_swarm', 'featherstorm'],
  },
  {
    id: 'mondbruch',
    isLockedByDefault: true,
    unlockScoreRequired: 800,
    lockReasonKey: 'map_mondbruch_lock',
    hasWind: false,
    hasStorm: false,
    isNight: true,
    exclusiveTargetTypes: [],
    eventIds: ['fog', 'firefly_night', 'full_moon', 'golden_swarm', 'featherstorm'],
  },
];

export interface TargetDef {
  id: TargetType;
  basePoints: number;
  /** minimum seconds into a round before this type can spawn */
  minElapsedSec: number;
  /** only during events */
  requiresEvent?: 'wind' | 'storm' | 'golden' | null;
  hitRadius: number;
  /** base speed in px/sec (before difficulty scaling) */
  baseSpeed: number;
  speedVariance: number; // fraction, e.g. 0.3 = +/-30%
  minScale: number;
  maxScale: number;
  hp: number;
  /** weight per game phase: 0 calm, 1 accel, 2 event, 3 recovery, 4 final */
  phaseWeights: [number, number, number, number, number];
  canPerfect: boolean;
  isFormation: boolean;
  descriptionKey: string;
  isSwarmMember: boolean;
}

export const TARGET_DEFS: TargetDef[] = [
  {
    id: 'moorflatterer',
    basePoints: 50,
    minElapsedSec: 0,
    hitRadius: 34,
    baseSpeed: 230,
    speedVariance: 0.2,
    minScale: 0.9,
    maxScale: 1.1,
    hp: 1,
    phaseWeights: [10, 8, 6, 7, 4],
    canPerfect: true,
    isFormation: false,
    descriptionKey: 'target_moorflatterer_desc',
    isSwarmMember: false,
  },
  {
    id: 'schnellfeder',
    basePoints: 80,
    minElapsedSec: 12,
    hitRadius: 26,
    baseSpeed: 430,
    speedVariance: 0.25,
    minScale: 0.75,
    maxScale: 0.95,
    hp: 1,
    phaseWeights: [0, 6, 7, 5, 6],
    canPerfect: true,
    isFormation: false,
    descriptionKey: 'target_schnellfeder_desc',
    isSwarmMember: false,
  },
  {
    id: 'korkenzieher',
    basePoints: 90,
    minElapsedSec: 8,
    hitRadius: 30,
    baseSpeed: 290,
    speedVariance: 0.2,
    minScale: 0.85,
    maxScale: 1.05,
    hp: 1,
    phaseWeights: [0, 5, 6, 5, 5],
    canPerfect: true,
    isFormation: false,
    descriptionKey: 'target_korkenzieher_desc',
    isSwarmMember: false,
  },
  {
    id: 'panzerpelz',
    basePoints: 120,
    minElapsedSec: 15,
    hitRadius: 36,
    baseSpeed: 200,
    speedVariance: 0.15,
    minScale: 1.0,
    maxScale: 1.2,
    hp: 2,
    phaseWeights: [0, 4, 5, 4, 4],
    canPerfect: false,
    isFormation: false,
    descriptionKey: 'target_panzerpelz_desc',
    isSwarmMember: false,
  },
  {
    id: 'goldschnabel',
    basePoints: 300,
    minElapsedSec: 12,
    requiresEvent: 'golden',
    hitRadius: 30,
    baseSpeed: 270,
    speedVariance: 0.15,
    minScale: 1.0,
    maxScale: 1.15,
    hp: 1,
    phaseWeights: [0, 2, 3, 2, 3],
    canPerfect: true,
    isFormation: false,
    descriptionKey: 'target_goldschnabel_desc',
    isSwarmMember: false,
  },
  {
    id: 'nebelfluesterer',
    basePoints: 140,
    minElapsedSec: 20,
    hitRadius: 30,
    baseSpeed: 210,
    speedVariance: 0.15,
    minScale: 0.9,
    maxScale: 1.0,
    hp: 1,
    phaseWeights: [0, 0, 4, 3, 3],
    canPerfect: false,
    isFormation: false,
    descriptionKey: 'target_nebelfluesterer_desc',
    isSwarmMember: false,
  },
  {
    id: 'taeuscher',
    basePoints: 40,
    minElapsedSec: 25,
    hitRadius: 30,
    baseSpeed: 250,
    speedVariance: 0.15,
    minScale: 0.95,
    maxScale: 1.05,
    hp: 1,
    phaseWeights: [0, 0, 3, 3, 3],
    canPerfect: true,
    isFormation: false,
    descriptionKey: 'target_taeuscher_desc',
    isSwarmMember: false,
  },
  {
    id: 'schwarmvogel',
    basePoints: 35,
    minElapsedSec: 10,
    hitRadius: 24,
    baseSpeed: 360,
    speedVariance: 0.15,
    minScale: 0.7,
    maxScale: 0.85,
    hp: 1,
    phaseWeights: [0, 3, 4, 3, 3],
    canPerfect: true,
    isFormation: true,
    descriptionKey: 'target_schwarmvogel_desc',
    isSwarmMember: true,
  },
  {
    id: 'kurvensegler',
    basePoints: 110,
    minElapsedSec: 18,
    hitRadius: 30,
    baseSpeed: 300,
    speedVariance: 0.2,
    minScale: 0.7,
    maxScale: 1.25,
    hp: 1,
    phaseWeights: [0, 3, 4, 4, 4],
    canPerfect: true,
    isFormation: false,
    descriptionKey: 'target_kurvensegler_desc',
    isSwarmMember: false,
  },
  {
    id: 'sturmvogel',
    basePoints: 130,
    minElapsedSec: 15,
    requiresEvent: 'wind',
    hitRadius: 30,
    baseSpeed: 380,
    speedVariance: 0.2,
    minScale: 0.9,
    maxScale: 1.1,
    hp: 1,
    phaseWeights: [0, 2, 3, 2, 2],
    canPerfect: true,
    isFormation: false,
    descriptionKey: 'target_sturmvogel_desc',
    isSwarmMember: false,
  },
];

export function getTargetDef(id: TargetType): TargetDef {
  const def = TARGET_DEFS.find((d) => d.id === id);
  if (!def) throw new Error(`Unknown target type: ${id}`);
  return def;
}

export interface BossDef {
  id: BossId;
  nameKey: string;
  hp: number;
  basePoints: number;
  minElapsedSec: number;
  speedMultiplier: number;
  canAppearOnMaps: MapId[];
}

export const BOSSES: BossDef[] = [
  {
    id: 'armored',
    nameKey: 'boss_armored_name',
    hp: 5,
    basePoints: 400,
    minElapsedSec: 20,
    speedMultiplier: 0.7,
    canAppearOnMaps: ['nebelmoor', 'sturmklippen', 'mondbruch'],
  },
  {
    id: 'acrobat',
    nameKey: 'boss_acrobat_name',
    hp: 4,
    basePoints: 350,
    minElapsedSec: 30,
    speedMultiplier: 1.35,
    canAppearOnMaps: ['nebelmoor', 'sturmklippen', 'mondbruch'],
  },
  {
    id: 'night',
    nameKey: 'boss_night_name',
    hp: 4,
    basePoints: 450,
    minElapsedSec: 35,
    speedMultiplier: 0.9,
    canAppearOnMaps: ['mondbruch'],
  },
];

export function getBossDef(id: BossId): BossDef {
  const def = BOSSES.find((b) => b.id === id);
  if (!def) throw new Error(`Unknown boss: ${id}`);
  return def;
}