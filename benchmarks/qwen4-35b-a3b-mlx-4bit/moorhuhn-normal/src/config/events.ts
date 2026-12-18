/**
 * Dynamic round events. Every event is announced, changes mechanics/looks/
 * soundscape and is fully data-driven.
 */

import type { EventId, MapId, PhaseTag, TargetId } from '../core/types';

export type ParticleKind =
  | 'rain'
  | 'leaves'
  | 'fireflies'
  | 'feathers'
  | 'sparks'
  | 'balloons'
  | 'mist'
  | 'spores';

export interface EventEffects {
  /** Constant horizontal wind drift in px/s applied to flying targets. */
  windX?: number;
  /** Fog overlay density 0..1. */
  fog?: number;
  /** Color tint applied to the world (0 = none). */
  tint?: number;
  /** Global time scale (0.5 = slow motion). */
  timeScale?: number;
  spawnMul?: number;
  speedMul?: number;
  /** Extra targets enabled only during this event. */
  allowTargets?: TargetId[];
  particles?: ParticleKind;
  /** Lightning flashes during the event. */
  lightning?: boolean;
  /** Push music intensity toward this value (0..1). */
  musicIntensity?: number;
  /** Spawn a burst of targets from the ground/reeds (mass flush). */
  groundFlush?: number;
  /** Spawn bonus balloons. */
  balloons?: number;
  /** Startle nearby birds periodically (frog concert etc.). */
  startlePulse?: number;
}

export interface EventDef {
  id: EventId;
  nameKey: string;
  descKey: string;
  durationMs: number;
  weight: number;
  maps?: MapId[];
  phases?: PhaseTag[];
  effects: EventEffects;
  /** Only one instance of this event at a time; finale events override. */
  unique?: boolean;
}

export const EVENTS: readonly EventDef[] = [
  {
    id: 'fog',
    nameKey: 'events.fog.name',
    descKey: 'events.fog.desc',
    durationMs: 13_000,
    weight: 10,
    phases: ['buildup', 'midevent', 'recovery', 'intense'],
    effects: {
      fog: 0.72,
      spawnMul: 0.92,
      allowTargets: ['nebelfluesterer'],
      particles: 'mist',
      musicIntensity: 0.3,
    },
  },
  {
    id: 'side_wind',
    nameKey: 'events.side_wind.name',
    descKey: 'events.side_wind.desc',
    durationMs: 14_000,
    weight: 9,
    phases: ['buildup', 'midevent', 'intense', 'finale'],
    effects: {
      windX: 150,
      speedMul: 1.12,
      particles: 'leaves',
      musicIntensity: 0.55,
    },
  },
  {
    id: 'thunderstorm',
    nameKey: 'events.thunderstorm.name',
    descKey: 'events.thunderstorm.desc',
    durationMs: 16_000,
    weight: 8,
    phases: ['midevent', 'recovery', 'intense', 'finale'],
    effects: {
      fog: 0.3,
      tint: 0x3a4a5e,
      windX: 90,
      particles: 'rain',
      lightning: true,
      allowTargets: ['sturmvogel'],
      musicIntensity: 0.85,
    },
  },
  {
    id: 'golden_swarm',
    nameKey: 'events.golden_swarm.name',
    descKey: 'events.golden_swarm.desc',
    durationMs: 10_000,
    weight: 6,
    phases: ['midevent', 'intense', 'finale'],
    effects: {
      spawnMul: 1.5,
      allowTargets: ['goldschnabel'],
      particles: 'sparks',
      musicIntensity: 0.7,
    },
  },
  {
    id: 'full_moon',
    nameKey: 'events.full_moon.name',
    descKey: 'events.full_moon.desc',
    durationMs: 18_000,
    weight: 12,
    maps: ['mondbruch'],
    phases: ['buildup', 'midevent', 'recovery', 'intense'],
    effects: {
      tint: 0x2a3560,
      allowTargets: ['schwarmvoegel', 'goldschnabel'],
      particles: 'fireflies',
      spawnMul: 1.15,
      musicIntensity: 0.45,
    },
  },
  {
    id: 'mass_flush',
    nameKey: 'events.mass_flush.name',
    descKey: 'events.mass_flush.desc',
    durationMs: 7_000,
    weight: 7,
    phases: ['buildup', 'midevent', 'intense'],
    effects: {
      groundFlush: 6,
      spawnMul: 1.4,
      musicIntensity: 0.75,
    },
  },
  {
    id: 'bonus_balloon',
    nameKey: 'events.bonus_balloon.name',
    descKey: 'events.bonus_balloon.desc',
    durationMs: 12_000,
    weight: 6,
    phases: ['intro', 'buildup', 'recovery', 'midevent'],
    effects: {
      balloons: 5,
      musicIntensity: 0.5,
    },
  },
  {
    id: 'rain_front',
    nameKey: 'events.rain_front.name',
    descKey: 'events.rain_front.desc',
    durationMs: 12_000,
    weight: 9,
    maps: ['sturmklippen'],
    phases: ['buildup', 'midevent', 'intense', 'finale'],
    effects: {
      particles: 'rain',
      fog: 0.35,
      windX: 70,
      speedMul: 1.05,
      musicIntensity: 0.6,
    },
  },
  {
    id: 'frog_concert',
    nameKey: 'events.frog_concert.name',
    descKey: 'events.frog_concert.desc',
    durationMs: 11_000,
    weight: 6,
    maps: ['nebelmoor', 'mondbruch'],
    phases: ['intro', 'buildup', 'recovery'],
    effects: {
      startlePulse: 3200,
      groundFlush: 3,
      particles: 'mist',
      musicIntensity: 0.4,
    },
  },
  {
    id: 'firefly_night',
    nameKey: 'events.firefly_night.name',
    descKey: 'events.firefly_night.desc',
    durationMs: 15_000,
    weight: 8,
    maps: ['mondbruch'],
    phases: ['buildup', 'midevent', 'recovery', 'intense'],
    effects: {
      tint: 0x1c2c46,
      particles: 'fireflies',
      musicIntensity: 0.35,
    },
  },
  {
    id: 'time_rift',
    nameKey: 'events.time_rift.name',
    descKey: 'events.time_rift.desc',
    durationMs: 6_000,
    weight: 5,
    phases: ['midevent', 'intense', 'finale'],
    effects: {
      timeScale: 0.45,
      tint: 0x5e3a7e,
      particles: 'sparks',
      musicIntensity: 0.8,
    },
    unique: true,
  },
  {
    id: 'boss_appearance',
    nameKey: 'events.boss_appearance.name',
    descKey: 'events.boss_appearance.desc',
    durationMs: 45_000,
    weight: 0,
    phases: ['midevent', 'intense', 'finale'],
    effects: {
      musicIntensity: 1,
    },
    unique: true,
  },
  {
    id: 'featherstorm',
    nameKey: 'events.featherstorm.name',
    descKey: 'events.featherstorm.desc',
    durationMs: 14_000,
    weight: 0,
    phases: ['finale'],
    effects: {
      spawnMul: 2.4,
      windX: 120,
      speedMul: 1.25,
      particles: 'feathers',
      musicIntensity: 1,
    },
    unique: true,
  },
];

const eventMap = new Map<EventId, EventDef>();
for (const e of EVENTS) eventMap.set(e.id, e);

export function getEvent(id: EventId): EventDef {
  const def = eventMap.get(id);
  if (!def) throw new Error(`Unknown event: ${id}`);
  return def;
}