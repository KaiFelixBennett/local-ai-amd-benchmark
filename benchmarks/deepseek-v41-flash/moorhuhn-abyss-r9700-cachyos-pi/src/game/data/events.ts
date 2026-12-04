export interface EventModifiers {
  /** horizontal drift in px/s applied to targets */
  wind: number;
  /** 0..1 fog opacity */
  fog: number;
  /** 0..1 rain intensity */
  rain: number;
  /** 0..1 lightning brightness pulse */
  thunder: number;
  /** global slow motion factor, 1 = normal */
  slowmo: number;
  /** extra spawn of these kinds */
  spawnKinds?: string[];
  /** how many of the spawn kinds */
  spawnCount?: number;
  /** multiplier for all event scoring */
  scoreMultiplier: number;
  /** duration in seconds */
  duration: number;
  /** visual tint of the sky/overlay */
  tint?: string;
  /** music intensity 0..1 */
  intensity: number;
}

export interface EventDef {
  id: string;
  nameKey: string;
  descKey: string;
  maps: string[];
  modifiers: EventModifiers;
  /** event can only trigger once per round */
  once?: boolean;
}

export const EVENTS: Record<string, EventDef> = {
  fogbank: {
    id: 'fogbank',
    nameKey: 'event.fogbank',
    descKey: 'event.fogbank.desc',
    maps: ['nebelfog', 'mondbruch', 'sturmklippen'],
    modifiers: { wind: 0, fog: 0.75, rain: 0, thunder: 0, slowmo: 1, scoreMultiplier: 1.15, duration: 14, tint: '#d8d4c8', intensity: 0.4 },
  },
  sidewind: {
    id: 'sidewind',
    nameKey: 'event.sidewind',
    descKey: 'event.sidewind.desc',
    maps: ['nebelfog', 'sturmklippen'],
    modifiers: { wind: 180, fog: 0, rain: 0, thunder: 0, slowmo: 1, scoreMultiplier: 1.2, duration: 15, intensity: 0.65 },
  },
  rainfront: {
    id: 'rainfront',
    nameKey: 'event.rainfront',
    descKey: 'event.rainfront.desc',
    maps: ['sturmklippen', 'nebelfog'],
    modifiers: { wind: 60, fog: 0.15, rain: 0.9, thunder: 0.2, slowmo: 1, scoreMultiplier: 1.1, duration: 16, tint: '#7d94a4', intensity: 0.5 },
  },
  thunder: {
    id: 'thunder',
    nameKey: 'event.thunder',
    descKey: 'event.thunder.desc',
    maps: ['sturmklippen'],
    modifiers: { wind: 90, fog: 0.1, rain: 0.5, thunder: 1, slowmo: 1, scoreMultiplier: 1.3, duration: 15, spawnKinds: ['storm'], spawnCount: 2, intensity: 0.85 },
  },
  goldenswarm: {
    id: 'goldenswarm',
    nameKey: 'event.goldenswarm',
    descKey: 'event.goldenswarm.desc',
    maps: ['nebelfog', 'sturmklippen', 'mondbruch'],
    modifiers: { wind: 0, fog: 0, rain: 0, thunder: 0, slowmo: 1, scoreMultiplier: 1.4, duration: 12, spawnKinds: ['golden'], spawnCount: 4, tint: '#ffe9a0', intensity: 0.8 },
  },
  fullmoon: {
    id: 'fullmoon',
    nameKey: 'event.fullmoon',
    descKey: 'event.fullmoon.desc',
    maps: ['mondbruch'],
    modifiers: { wind: 0, fog: 0.25, rain: 0, thunder: 0, slowmo: 1, scoreMultiplier: 1.25, duration: 18, spawnKinds: ['mist', 'deceiver'], spawnCount: 3, tint: '#cfd6ff', intensity: 0.5 },
  },
  reedburst: {
    id: 'reedburst',
    nameKey: 'event.reedburst',
    descKey: 'event.reedburst.desc',
    maps: ['nebelfog'],
    modifiers: { wind: 40, fog: 0, rain: 0, thunder: 0, slowmo: 1, scoreMultiplier: 1.2, duration: 12, spawnKinds: ['swarm'], spawnCount: 10, intensity: 0.7 },
  },
  balloons: {
    id: 'balloons',
    nameKey: 'event.balloons',
    descKey: 'event.balloons.desc',
    maps: ['nebelfog', 'sturmklippen', 'mondbruch'],
    modifiers: { wind: 0, fog: 0, rain: 0, thunder: 0, slowmo: 1, scoreMultiplier: 1.1, duration: 14, spawnKinds: ['balloon'], spawnCount: 4, tint: '#ffd0e0', intensity: 0.4 },
  },
  frogchorus: {
    id: 'frogchorus',
    nameKey: 'event.frogchorus',
    descKey: 'event.frogchorus.desc',
    maps: ['nebelfog', 'mondbruch'],
    modifiers: { wind: 0, fog: 0.1, rain: 0, thunder: 0, slowmo: 1, scoreMultiplier: 1.1, duration: 15, intensity: 0.3 },
  },
  fireflies: {
    id: 'fireflies',
    nameKey: 'event.fireflies',
    descKey: 'event.fireflies.desc',
    maps: ['mondbruch', 'nebelfog'],
    modifiers: { wind: 0, fog: 0.2, rain: 0, thunder: 0, slowmo: 1, scoreMultiplier: 1.2, duration: 16, spawnKinds: ['golden'], spawnCount: 2, tint: '#c8ffb0', intensity: 0.4 },
  },
  timefissure: {
    id: 'timefissure',
    nameKey: 'event.timefissure',
    descKey: 'event.timefissure.desc',
    maps: ['nebelfog', 'sturmklippen', 'mondbruch'],
    modifiers: { wind: 0, fog: 0, rain: 0, thunder: 0, slowmo: 0.62, scoreMultiplier: 1.5, duration: 6, tint: '#b8c8ff', intensity: 0.5 },
  },
  miniboss: {
    id: 'miniboss',
    nameKey: 'event.miniboss',
    descKey: 'event.miniboss.desc',
    maps: ['nebelfog', 'sturmklippen', 'mondbruch'],
    modifiers: { wind: 0, fog: 0.1, rain: 0, thunder: 0, slowmo: 1, scoreMultiplier: 1.6, duration: 22, intensity: 1 },
  },
  featherstorm: {
    id: 'featherstorm',
    nameKey: 'event.featherstorm',
    descKey: 'event.featherstorm.desc',
    maps: ['nebelfog', 'sturmklippen', 'mondbruch'],
    modifiers: { wind: 120, fog: 0.05, rain: 0, thunder: 0, slowmo: 1, scoreMultiplier: 1.5, duration: 20, spawnKinds: ['flatterer', 'swift', 'swarm'], spawnCount: 14, tint: '#ffd8a0', intensity: 1 },
  },
  ghostlights: {
    id: 'ghostlights',
    nameKey: 'event.ghostlights',
    descKey: 'event.ghostlights.desc',
    maps: ['mondbruch'],
    modifiers: { wind: 0, fog: 0.35, rain: 0, thunder: 0, slowmo: 1, scoreMultiplier: 1.2, duration: 15, spawnKinds: ['deceiver'], spawnCount: 4, tint: '#b8a8ff', intensity: 0.45 },
  },
};

export function eventById(id: string): EventDef | undefined {
  return EVENTS[id];
}

export function eventsForMap(mapId: string): string[] {
  return Object.values(EVENTS)
    .filter((event) => event.maps.includes(mapId))
    .map((event) => event.id);
}
