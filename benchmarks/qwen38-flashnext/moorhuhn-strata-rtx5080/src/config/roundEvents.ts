import type { EventId, TargetTypeId } from '../types';

/**
 * Dynamische Rundenereignisse – kündigen Mechanik-/Stimmungswechsel an
 * und modifizieren Spawn, Physik, Farbe und Soundlandschaft.
 */

export interface RoundEventDef {
  id: EventId;
  durationMs: number;
  /** Windbeschleunigung in px/s (Seitenwind, beeinflusst fast alle Bahnen) */
  windX?: number;
  /** Nebel-Alpha 0..1 (zieht als Schicht durchs Bild) */
  fogAlpha?: number;
  /** globaler Punkte-Multiplikator während des Events */
  scoreMult?: number;
  /** Spawn-Intervall-Vervielfacher (<1 = mehr Spawn) */
  rateMul?: number;
  /** zusätzliche Spawn-Gewichte für bestimmte Typen */
  spawnBias?: Partial<Record<TargetTypeId, number>>;
  /** nur diese Typen spawnbar (hart) */
  exclusive?: TargetTypeId[];
  /** Zeitdehnung (1 = normal) */
  timeScale?: number;
  /** Regen-/Funken-/Partikelstimmung */
  weather?: 'rain' | 'sparkle' | 'firefly' | 'ghost';
  /** Ambience-Overlay */
  ambience?: 'rain' | 'thunder' | 'nightbirds' | 'frogs' | 'wind';
  /** Hintergrund-Tönung */
  tint?: string;
  /** Bonuszeit am Ende des Events */
  bonusTimeMs?: number;
  /** Auslöser für Sturmvogel-Spawns */
  stormBirds?: boolean;
  mapExclusive?: 'moor' | 'cliffs' | 'moonmire';
}

export const EVENT_DEFS: Record<EventId, RoundEventDef> = {
  fog: {
    id: 'fog',
    durationMs: 16_000,
    fogAlpha: 0.5,
    spawnBias: { fogwhisper: 26 },
    rateMul: 1.1,
    ambience: 'wind',
  },
  wind: {
    id: 'wind',
    durationMs: 15_000,
    windX: 140,
    rateMul: 0.9,
    stormBirds: true,
    ambience: 'wind',
  },
  storm: {
    id: 'storm',
    durationMs: 18_000,
    windX: 190,
    weather: 'rain',
    stormBirds: true,
    spawnBias: { stormbird: 30, quickfeather: 8 },
    scoreMult: 1.5,
    ambience: 'thunder',
    tint: '#31435c',
    rateMul: 0.85,
  },
  goldswarm: {
    id: 'goldswarm',
    durationMs: 12_000,
    spawnBias: { goldbill: 22, swarm: 26 },
    scoreMult: 2,
    weather: 'sparkle',
    rateMul: 0.8,
  },
  fullmoon: {
    id: 'fullmoon',
    durationMs: 18_000,
    fogAlpha: 0.28,
    spawnBias: { fogwhisper: 16, moonwing: 18 },
    ambience: 'nightbirds',
    tint: '#2a3b5f',
    scoreMult: 1.3,
  },
  reedburst: {
    id: 'reedburst',
    durationMs: 10_000,
    exclusive: ['swarm', 'flatterer', 'reedpiper'],
    rateMul: 0.45,
    weather: 'sparkle',
  },
  balloons: {
    id: 'balloons',
    durationMs: 14_000,
    spawnBias: { glider: 22 },
    scoreMult: 1.4,
    rateMul: 1,
  },
  rainfront: {
    id: 'rainfront',
    durationMs: 14_000,
    weather: 'rain',
    windX: 90,
    stormBirds: true,
    tint: '#46586e',
    ambience: 'rain',
  },
  frogconcert: {
    id: 'frogconcert',
    durationMs: 16_000,
    ambience: 'frogs',
    spawnBias: { reedpiper: 18, fogwhisper: 10 },
    fogAlpha: 0.18,
    scoreMult: 1.2,
  },
  fireflynight: {
    id: 'fireflynight',
    durationMs: 16_000,
    weather: 'firefly',
    ambience: 'nightbirds',
    tint: '#1c2742',
    spawnBias: { moonwing: 20, goldbill: 6 },
    scoreMult: 1.4,
  },
  timerift: {
    id: 'timerift',
    durationMs: 10_000,
    timeScale: 0.6,
    scoreMult: 1.8,
    weather: 'sparkle',
    bonusTimeMs: 4000,
  },
  featherstorm: {
    id: 'featherstorm',
    durationMs: 14_000,
    rateMul: 0.35,
    scoreMult: 1.6,
    spawnBias: { swarm: 40, quickfeather: 14, flatterer: 20 },
    weather: 'sparkle',
    stormBirds: true,
    windX: 120,
  },
  bossTime: {
    id: 'bossTime',
    durationMs: 30_000,
    scoreMult: 2,
    rateMul: 1.4,
  },
  lighthousebeam: {
    id: 'lighthousebeam',
    durationMs: 12_000,
    mapExclusive: 'cliffs',
    weather: 'sparkle',
    spawnBias: { cliffdasher: 20, goldbill: 8 },
    scoreMult: 1.6,
    tint: '#33506b',
  },
  ghostflock: {
    id: 'ghostflock',
    durationMs: 15_000,
    mapExclusive: 'moonmire',
    weather: 'ghost',
    exclusive: ['moonwing', 'fogwhisper'],
    fogAlpha: 0.4,
    scoreMult: 2,
    ambience: 'nightbirds',
  },
  tidesurge: {
    id: 'tidesurge',
    durationMs: 12_000,
    mapExclusive: 'moor',
    windX: 60,
    weather: 'rain',
    spawnBias: { reedpiper: 24, glider: 10 },
    rateMul: 0.8,
    scoreMult: 1.5,
  },
};

export const ALL_ROUND_EVENT_IDS = Object.keys(EVENT_DEFS) as EventId[];
