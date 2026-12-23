/** Dynamic round events. */
import type { MapId, SpeciesId } from '../core/types';

export interface EventConfig {
  id: string;
  announceKey: string;
  durationMs: number;
  weight: number;
  /** only on specific maps */
  maps?: MapId[];
  fog?: number;
  wind?: number;
  rain?: number;
  darkness?: number;
  lightning?: boolean;
  spawnBonus?: Partial<Record<SpeciesId, number>>;
  slowmo?: boolean;
  goldenSwarm?: boolean;
  scoreMult?: number;
  balloons?: boolean;
  frogs?: boolean;
  fireflies?: boolean;
  massStart?: boolean;
  colorTint?: string;
  /** spawn storm birds regardless of species availability */
  forceStormWings?: boolean;
}

export const EVENTS: Record<string, EventConfig> = {
  fogBank: {
    id: 'fogBank',
    announceKey: 'event.fogBank',
    durationMs: 14_000,
    weight: 10,
    fog: 1.8,
    spawnBonus: { mistwhisper: 3, glider: 1.5 },
    colorTint: '#c9d6de',
  },
  sideWind: {
    id: 'sideWind',
    announceKey: 'event.sideWind',
    durationMs: 12_000,
    weight: 9,
    wind: 1,
    spawnBonus: { glider: 2, dartfeather: 1.5 },
  },
  storm: {
    id: 'storm',
    announceKey: 'event.storm',
    durationMs: 16_000,
    weight: 8,
    rain: 1,
    wind: 0.7,
    lightning: true,
    darkness: 0.35,
    forceStormWings: true,
    spawnBonus: { stormwing: 8 },
    colorTint: '#5a6a7e',
  },
  goldenSwarm: {
    id: 'goldenSwarm',
    announceKey: 'event.goldenSwarm',
    durationMs: 10_000,
    weight: 6,
    goldenSwarm: true,
    spawnBonus: { goldbeak: 6 },
    scoreMult: 1.25,
  },
  moonlight: {
    id: 'moonlight',
    announceKey: 'event.moonlight',
    durationMs: 18_000,
    weight: 8,
    maps: ['moon'],
    darkness: 0.55,
    spawnBonus: { mistwhisper: 3, bossNightshade: 0 },
    colorTint: '#8fa8e8',
  },
  reedMassStart: {
    id: 'reedMassStart',
    announceKey: 'event.reedMassStart',
    durationMs: 8_000,
    weight: 8,
    maps: ['moor'],
    massStart: true,
    spawnBonus: { flapper: 2.5, swarmlet: 4 },
  },
  balloonBash: {
    id: 'balloonBash',
    announceKey: 'event.balloonBash',
    durationMs: 12_000,
    weight: 7,
    balloons: true,
    scoreMult: 1.1,
  },
  rainFront: {
    id: 'rainFront',
    announceKey: 'event.rainFront',
    durationMs: 14_000,
    weight: 8,
    maps: ['cliffs'],
    rain: 1.4,
    wind: 0.8,
    lightning: false,
    colorTint: '#6e8296',
    spawnBonus: { stormwing: 5, dartfeather: 1.4 },
  },
  frogConcert: {
    id: 'frogConcert',
    announceKey: 'event.frogConcert',
    durationMs: 12_000,
    weight: 7,
    maps: ['moor', 'moon'],
    frogs: true,
    scoreMult: 1.05,
  },
  fireflyNight: {
    id: 'fireflyNight',
    announceKey: 'event.fireflyNight',
    durationMs: 15_000,
    weight: 8,
    maps: ['moon'],
    fireflies: true,
    darkness: 0.6,
    colorTint: '#3d4a7e',
    spawnBonus: { mistwhisper: 2 },
  },
  timeRift: {
    id: 'timeRift',
    announceKey: 'event.timeRift',
    durationMs: 6_000,
    weight: 5,
    slowmo: true,
    scoreMult: 1.4,
  },
  featherstorm: {
    id: 'featherstorm',
    announceKey: 'event.featherstorm',
    durationMs: 12_000,
    weight: 10,
    wind: 1.3,
    rain: 0.5,
    lightning: true,
    massStart: true,
    spawnBonus: { flapper: 2, dartfeather: 2.5, corkscrew: 2, glider: 2, swarmlet: 3 },
    scoreMult: 1.5,
    colorTint: '#7e6a8e',
  },
};

export const EVENT_LIST: EventConfig[] = Object.values(EVENTS);

/** Events allowed on a given map (plus generic ones). */
export function eventsForMap(mapId: MapId): EventConfig[] {
  return EVENT_LIST.filter((e) => !e.maps || e.maps.includes(mapId));
}
