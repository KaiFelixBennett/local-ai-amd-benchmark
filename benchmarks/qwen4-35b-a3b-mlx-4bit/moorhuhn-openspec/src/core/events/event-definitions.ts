import type { TargetTypeId } from '../targets/definitions';
import type { MapId } from '../maps/map-definitions';

/**
 * Data-driven dynamic round events. Every event is announced before it acts
 * and applies bounded effects while active (see event-director.ts).
 */
export type EventTypeId =
  | 'fog'
  | 'side-wind'
  | 'thunderstorm'
  | 'golden-swarm'
  | 'mass-start'
  | 'time-rift'
  | 'nebelueberfall'
  | 'sturmfront'
  | 'geisterstunde';

/** Bounded effect descriptors applied while an event is active. */
export type EventEffect =
  | { kind: 'fog'; maxAlpha: number }
  | { kind: 'wind'; maxSpeed: number }
  | { kind: 'storm'; speedScale: number }
  | { kind: 'spawn'; targetId: TargetTypeId; count: number }
  | { kind: 'timeSlow'; factor: number; durationMs: number };

export interface EventDefinition {
  id: EventTypeId;
  /** i18n key for the visible announcement, e.g. `event.fog`. */
  labelKey: string;
  minDurationMs: number;
  maxDurationMs: number;
  /** Visible announcement lead before effects start (>= 2000 ms). */
  announceLeadMs: number;
  weight: number;
  effects: readonly EventEffect[];
  /** Maps this event belongs to; omitted means available everywhere. */
  maps?: readonly MapId[];
}

export const MIN_EVENT_COUNT = 6;
export const MIN_ANNOUNCE_LEAD_MS = 2000;

export const EVENT_EFFECT_BOUNDS = {
  fogMaxAlpha: 0.55,
  windMaxSpeed: 120,
  stormMaxSpeedScale: 1.35,
  spawnMaxCount: 8,
  timeSlowMinFactor: 0.4,
  timeSlowMaxFactor: 0.8,
  timeSlowMaxDurationMs: 4000,
} as const;

export const EVENT_DEFINITIONS: readonly EventDefinition[] = [
  {
    id: 'fog',
    labelKey: 'event.fog',
    minDurationMs: 8000,
    maxDurationMs: 12000,
    announceLeadMs: 2500,
    weight: 3,
    effects: [{ kind: 'fog', maxAlpha: 0.45 }],
  },
  {
    id: 'side-wind',
    labelKey: 'event.side-wind',
    minDurationMs: 8000,
    maxDurationMs: 12000,
    announceLeadMs: 2500,
    weight: 3,
    effects: [{ kind: 'wind', maxSpeed: 90 }],
  },
  {
    id: 'thunderstorm',
    labelKey: 'event.thunderstorm',
    minDurationMs: 8000,
    maxDurationMs: 12000,
    announceLeadMs: 2500,
    weight: 2,
    effects: [{ kind: 'storm', speedScale: 1.25 }],
  },
  {
    id: 'golden-swarm',
    labelKey: 'event.golden-swarm',
    minDurationMs: 6000,
    maxDurationMs: 9000,
    announceLeadMs: 2500,
    weight: 2,
    effects: [{ kind: 'spawn', targetId: 'goldschnabel', count: 5 }],
  },
  {
    id: 'mass-start',
    labelKey: 'event.mass-start',
    minDurationMs: 6000,
    maxDurationMs: 9000,
    announceLeadMs: 2500,
    weight: 2,
    effects: [{ kind: 'spawn', targetId: 'moorflatterer', count: 6 }],
  },
  {
    id: 'time-rift',
    labelKey: 'event.time-rift',
    minDurationMs: 6000,
    maxDurationMs: 9000,
    announceLeadMs: 2500,
    weight: 2,
    effects: [{ kind: 'timeSlow', factor: 0.5, durationMs: 2500 }],
  },
  // Nebelmoor exclusive: fog rolls in while reed stalks hide ambushers.
  {
    id: 'nebelueberfall',
    labelKey: 'event.nebelueberfall',
    minDurationMs: 8000,
    maxDurationMs: 12000,
    announceLeadMs: 2500,
    weight: 2,
    effects: [
      { kind: 'fog', maxAlpha: 0.5 },
      { kind: 'spawn', targetId: 'schilfschleicher', count: 3 },
    ],
    maps: ['nebelmoor'],
  },
  // Sturmklippen exclusive: a gale front speeds every target up.
  {
    id: 'sturmfront',
    labelKey: 'event.sturmfront',
    minDurationMs: 8000,
    maxDurationMs: 12000,
    announceLeadMs: 2500,
    weight: 2,
    effects: [
      { kind: 'wind', maxSpeed: 120 },
      { kind: 'storm', speedScale: 1.3 },
    ],
    maps: ['sturmklippen'],
  },
  // Mondbruch exclusive: the witching hour slows time and lures wisps.
  {
    id: 'geisterstunde',
    labelKey: 'event.geisterstunde',
    minDurationMs: 6000,
    maxDurationMs: 9000,
    announceLeadMs: 2500,
    weight: 2,
    effects: [
      { kind: 'timeSlow', factor: 0.5, durationMs: 3000 },
      { kind: 'spawn', targetId: 'irlewicht', count: 2 },
    ],
    maps: ['mondbruch'],
  },
];

export const EVENT_IDS: readonly EventTypeId[] = EVENT_DEFINITIONS.map((d) => d.id);

export function eventDefinition(id: EventTypeId): EventDefinition {
  const definition = EVENT_DEFINITIONS.find((d) => d.id === id);
  if (!definition) throw new Error(`Unknown event id: ${id}`);
  return definition;
}

/** Returns a human-readable bounds error, or null when the effect is sane. */
export function eventEffectError(effect: EventEffect): string | null {
  const b = EVENT_EFFECT_BOUNDS;
  switch (effect.kind) {
    case 'fog':
      if (!(effect.maxAlpha > 0 && effect.maxAlpha <= b.fogMaxAlpha)) {
        return `fog alpha ${effect.maxAlpha} outside (0, ${b.fogMaxAlpha}]`;
      }
      return null;
    case 'wind':
      if (!(Math.abs(effect.maxSpeed) > 0 && Math.abs(effect.maxSpeed) <= b.windMaxSpeed)) {
        return `wind speed ${effect.maxSpeed} outside (0, ${b.windMaxSpeed}]`;
      }
      return null;
    case 'storm':
      if (!(effect.speedScale >= 1 && effect.speedScale <= b.stormMaxSpeedScale)) {
        return `storm speedScale ${effect.speedScale} outside [1, ${b.stormMaxSpeedScale}]`;
      }
      return null;
    case 'spawn':
      if (!Number.isInteger(effect.count) || effect.count < 1 || effect.count > b.spawnMaxCount) {
        return `spawn count ${effect.count} outside [1, ${b.spawnMaxCount}]`;
      }
      return null;
    case 'timeSlow':
      if (!(effect.factor >= b.timeSlowMinFactor && effect.factor <= b.timeSlowMaxFactor)) {
        return `timeSlow factor ${effect.factor} outside [${b.timeSlowMinFactor}, ${b.timeSlowMaxFactor}]`;
      }
      if (!(effect.durationMs > 0 && effect.durationMs <= b.timeSlowMaxDurationMs)) {
        return `timeSlow duration ${effect.durationMs} outside (0, ${b.timeSlowMaxDurationMs}]`;
      }
      return null;
  }
}

/** Validates the whole registry; returns a list of problems (empty = clean). */
export function validateEventDefinitions(): string[] {
  const problems: string[] = [];
  if (EVENT_DEFINITIONS.length < MIN_EVENT_COUNT) {
    problems.push(`only ${EVENT_DEFINITIONS.length} events, need >= ${MIN_EVENT_COUNT}`);
  }
  const seen = new Set<string>();
  for (const definition of EVENT_DEFINITIONS) {
    if (seen.has(definition.id)) problems.push(`duplicate event id ${definition.id}`);
    seen.add(definition.id);
    if (!definition.labelKey.startsWith('event.')) {
      problems.push(`${definition.id}: labelKey ${definition.labelKey} not under event.*`);
    }
    if (definition.announceLeadMs < MIN_ANNOUNCE_LEAD_MS) {
      problems.push(`${definition.id}: announce lead ${definition.announceLeadMs} < ${MIN_ANNOUNCE_LEAD_MS}`);
    }
    if (!(definition.minDurationMs > 0 && definition.minDurationMs <= definition.maxDurationMs)) {
      problems.push(`${definition.id}: bad duration range`);
    }
    if (definition.effects.length === 0) problems.push(`${definition.id}: no effects`);
    for (const effect of definition.effects) {
      const error = eventEffectError(effect);
      if (error) problems.push(`${definition.id}: ${error}`);
    }
  }
  return problems;
}