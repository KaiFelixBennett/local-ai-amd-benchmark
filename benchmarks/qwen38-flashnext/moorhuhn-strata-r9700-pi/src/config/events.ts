/** Dynamic round events: visible announcements that change mechanics + mood. */

import type { GameModeId, MapId, TargetKindId } from '../core/types';

export interface EventEffects {
  windX?: number;
  windGust?: number;
  fogDelta?: number;
  tint?: { color: string; alpha: number };
  timeScale?: number;
  spawnIntervalScale?: number;
  scoreMult?: number;
  forceKinds?: TargetKindId[];
  extraSpawnKinds?: TargetKindId[];
  spawnKinds?: TargetKindId[];
  burstOnStart?: { kind: TargetKindId; count: number; formation?: boolean };
  timeBonusSec?: number;
  musicLayer?: string;
  sfxBed?: string;
  rainOverride?: 'none' | 'light' | 'heavy';
  lightning?: boolean;
  fireflies?: number;
  sparkleColor?: string;
  ambientGain?: number;
  /** event grants a multiplier stack the player can keep alive by hitting */
  comboGift?: number;
}

export interface RoundEventDef {
  id: string;
  nameKey: string;
  blurbKey: string;
  durationSec: number;
  announceSec: number;
  weight: number;
  /** round progress window in which the event may trigger */
  progressRange: [number, number];
  maps?: MapId[];
  modes?: GameModeId[];
  requiresPhase?: string;
  minDifficulty?: number;
  effects: EventEffects;
  icon: string;
  accent: string;
  oncePerRound?: boolean;
}

export const ROUND_EVENTS: RoundEventDef[] = [
  {
    id: 'event.mistbank',
    nameKey: 'event.mistbank',
    blurbKey: 'event.mistbank.blurb',
    durationSec: 16,
    announceSec: 2.2,
    weight: 12,
    progressRange: [0.1, 0.9],
    maps: ['nebelmoor', 'mondbruch'],
    effects: {
      fogDelta: 0.42,
      tint: { color: '#e8dcc6', alpha: 0.22 },
      spawnIntervalScale: 1.15,
      extraSpawnKinds: ['nebelfluesterer'],
      musicLayer: 'mist',
      sfxBed: 'mist',
    },
    icon: '🌫️',
    accent: '#e8dcc6',
  },
  {
    id: 'event.stormwind',
    nameKey: 'event.stormwind',
    blurbKey: 'event.stormwind.blurb',
    durationSec: 18,
    announceSec: 2.2,
    weight: 13,
    progressRange: [0.18, 0.95],
    effects: {
      windX: 210,
      windGust: 120,
      spawnIntervalScale: 0.85,
      extraSpawnKinds: ['sturmvogel'],
      musicLayer: 'wind',
      sfxBed: 'windgust',
      sparkleColor: '#dff0f5',
    },
    icon: '💨',
    accent: '#9fd8e8',
  },
  {
    id: 'event.thunderstorm',
    nameKey: 'event.thunderstorm',
    blurbKey: 'event.thunderstorm.blurb',
    durationSec: 20,
    announceSec: 2.4,
    weight: 10,
    progressRange: [0.3, 0.95],
    minDifficulty: 0.95,
    effects: {
      rainOverride: 'heavy',
      lightning: true,
      tint: { color: '#33455f', alpha: 0.26 },
      windX: 90,
      spawnIntervalScale: 0.9,
      scoreMult: 1.25,
      musicLayer: 'storm',
      sfxBed: 'rain',
    },
    icon: '⛈️',
    accent: '#7fa8d8',
  },
  {
    id: 'event.goldenswarm',
    nameKey: 'event.goldenswarm',
    blurbKey: 'event.goldenswarm.blurb',
    durationSec: 12,
    announceSec: 1.9,
    weight: 8,
    progressRange: [0.2, 0.9],
    minDifficulty: 0.9,
    effects: {
      burstOnStart: { kind: 'goldschwarm', count: 8, formation: true },
      tint: { color: '#ffd97a', alpha: 0.16 },
      scoreMult: 1.35,
      sparkleColor: '#ffe27a',
      musicLayer: 'gold',
      sfxBed: 'goldshimmer',
    },
    icon: '✨',
    accent: '#ffd97a',
  },
  {
    id: 'event.fullmoon',
    nameKey: 'event.fullmoon',
    blurbKey: 'event.fullmoon.blurb',
    durationSec: 15,
    announceSec: 2,
    weight: 9,
    progressRange: [0.25, 0.9],
    maps: ['mondbruch', 'nebelmoor'],
    effects: {
      tint: { color: '#cfe0ff', alpha: 0.2 },
      fogDelta: 0.12,
      fireflies: 26,
      extraSpawnKinds: ['nebelfluesterer', 'goldschnabel'],
      musicLayer: 'moon',
      sfxBed: 'owls',
    },
    icon: '🌕',
    accent: '#cfe0ff',
  },
  {
    id: 'event.reedburst',
    nameKey: 'event.reedburst',
    blurbKey: 'event.reedburst.blurb',
    durationSec: 11,
    announceSec: 1.8,
    weight: 12,
    progressRange: [0.15, 0.95],
    effects: {
      burstOnStart: { kind: 'schwarm', count: 9, formation: true },
      spawnIntervalScale: 0.8,
      musicLayer: 'burst',
      sfxBed: 'reedrustle',
    },
    icon: '🌾',
    accent: '#b7e08a',
  },
  {
    id: 'event.bonusballoons',
    nameKey: 'event.bonusballoons',
    blurbKey: 'event.bonusballoons.blurb',
    durationSec: 13,
    announceSec: 1.8,
    weight: 9,
    progressRange: [0.2, 0.85],
    effects: {
      burstOnStart: { kind: 'bonusballon', count: 4 },
      spawnIntervalScale: 1.05,
      musicLayer: 'fair',
      sfxBed: 'fairground',
    },
    icon: '🎈',
    accent: '#ff9a8a',
  },
  {
    id: 'event.rainfront',
    nameKey: 'event.rainfront',
    blurbKey: 'event.rainfront.blurb',
    durationSec: 17,
    announceSec: 2.1,
    weight: 11,
    progressRange: [0.15, 0.95],
    maps: ['sturmklippen', 'nebelmoor'],
    effects: {
      rainOverride: 'light',
      windX: 140,
      tint: { color: '#5c7c92', alpha: 0.2 },
      scoreMult: 1.15,
      musicLayer: 'rain',
      sfxBed: 'rain',
    },
    icon: '🌧️',
    accent: '#8fc0d8',
  },
  {
    id: 'event.frogconcert',
    nameKey: 'event.frogconcert',
    blurbKey: 'event.frogconcert.blurb',
    durationSec: 12,
    announceSec: 1.9,
    weight: 8,
    progressRange: [0.2, 0.9],
    maps: ['nebelmoor', 'mondbruch'],
    effects: {
      burstOnStart: { kind: 'froschkonzert', count: 6 },
      musicLayer: 'frog',
      sfxBed: 'frogs',
      tint: { color: '#9fe08a', alpha: 0.1 },
    },
    icon: '🐸',
    accent: '#9fe08a',
  },
  {
    id: 'event.fireflynight',
    nameKey: 'event.fireflynight',
    blurbKey: 'event.fireflynight.blurb',
    durationSec: 14,
    announceSec: 2,
    weight: 9,
    progressRange: [0.2, 0.95],
    maps: ['mondbruch'],
    effects: {
      burstOnStart: { kind: 'gluehwuermchen', count: 10 },
      fireflies: 40,
      tint: { color: '#d8ffb0', alpha: 0.09 },
      sparkleColor: '#d8ffb0',
      musicLayer: 'firefly',
      sfxBed: 'insects',
    },
    icon: '🪲',
    accent: '#d8ffb0',
  },
  {
    id: 'event.timetear',
    nameKey: 'event.timetear',
    blurbKey: 'event.timetear.blurb',
    durationSec: 9,
    announceSec: 2.2,
    weight: 6,
    progressRange: [0.35, 0.95],
    maps: ['mondbruch'],
    minDifficulty: 1.05,
    oncePerRound: true,
    effects: {
      timeScale: 0.62,
      tint: { color: '#b78cff', alpha: 0.2 },
      scoreMult: 1.6,
      sparkleColor: '#d8c4ff',
      musicLayer: 'time',
      sfxBed: 'timetear',
      timeBonusSec: 3,
    },
    icon: '🌀',
    accent: '#c4a4ff',
  },
  {
    id: 'event.featherstorm',
    nameKey: 'event.featherstorm',
    blurbKey: 'event.featherstorm.blurb',
    durationSec: 15,
    announceSec: 2.6,
    weight: 14,
    progressRange: [0.86, 1],
    minDifficulty: 0.85,
    oncePerRound: true,
    effects: {
      spawnIntervalScale: 0.45,
      windGust: 160,
      scoreMult: 1.5,
      tint: { color: '#ffe9a8', alpha: 0.12 },
      musicLayer: 'finale',
      sfxBed: 'featherstorm',
      sparkleColor: '#fff0c0',
      comboGift: 2,
    },
    icon: '🌪️',
    accent: '#ffe9a8',
  },
  {
    id: 'event.miniboss',
    nameKey: 'event.miniboss',
    blurbKey: 'event.miniboss.blurb',
    durationSec: 24,
    announceSec: 3,
    weight: 0,
    progressRange: [0.42, 0.95],
    minDifficulty: 1.02,
    oncePerRound: true,
    effects: {
      spawnIntervalScale: 0.75,
      musicLayer: 'boss',
      sfxBed: 'boss',
      scoreMult: 1.2,
    },
    icon: '👑',
    accent: '#ff8a6a',
  },
];

export const EVENT_BY_ID = new Map(ROUND_EVENTS.map((e) => [e.id, e]));

export function getEventDef(id: string): RoundEventDef | undefined {
  return EVENT_BY_ID.get(id);
}
