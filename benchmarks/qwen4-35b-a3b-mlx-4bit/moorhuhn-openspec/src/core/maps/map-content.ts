import {
  TARGET_DEFINITIONS,
  type TargetDefinition,
  type TargetTypeId,
} from '../targets/definitions';
import {
  ENVIRONMENT_DEFINITIONS,
  type EnvironmentDefinition,
  type EnvironmentTypeId,
} from '../environment/environment-definitions';
import {
  EVENT_DEFINITIONS,
  type EventDefinition,
} from '../events/event-definitions';
import {
  CHAIN_DEFINITIONS,
  type ChainDefinition,
} from '../environment/chain-registry';
import { MAP_IDS, type MapId } from './map-definitions';

/**
 * Pure map-scoping helpers. Every registry definition carries an optional
 * `maps` scope; unscoped definitions are available on all maps. Filtering
 * happens before any weighted pick so seeded sequences stay deterministic.
 */

interface Scoped {
  maps?: readonly MapId[];
}

function inMap(def: Scoped, mapId: MapId): boolean {
  return def.maps === undefined || def.maps.includes(mapId);
}

function exclusiveTo(def: Scoped, mapId: MapId): boolean {
  return def.maps !== undefined && def.maps.length === 1 && def.maps[0] === mapId;
}

/** Target ids available on the map: global definitions plus map-scoped ones. */
export function targetsForMap(mapId: MapId): TargetTypeId[] {
  return Object.values(TARGET_DEFINITIONS)
    .filter((def) => inMap(def, mapId))
    .map((def) => def.id);
}

/** Environment object ids available on the map. */
export function environmentsForMap(mapId: MapId): EnvironmentTypeId[] {
  return Object.values(ENVIRONMENT_DEFINITIONS)
    .filter((def) => inMap(def, mapId))
    .map((def) => def.id);
}

/** Event definitions available on the map. */
export function eventsForMap(mapId: MapId): EventDefinition[] {
  return EVENT_DEFINITIONS.filter((def) => inMap(def, mapId));
}

/** Chain definitions available on the map. */
export function chainsForMap(mapId: MapId): ChainDefinition[] {
  return Object.values(CHAIN_DEFINITIONS).filter((chain) => inMap(chain, mapId));
}

/** Whether a chain may resolve on the map (scope check). */
export function chainAvailable(chain: ChainDefinition, mapId: MapId): boolean {
  return inMap(chain, mapId);
}

/**
 * Optional registry overrides so validation can run against modified
 * registries in tests; each category defaults to the shipped registry.
 */
export interface MapContentRegistries {
  targets: readonly TargetDefinition[];
  environments: readonly EnvironmentDefinition[];
  events: readonly EventDefinition[];
  chains: readonly ChainDefinition[];
}

function defaultRegistries(): MapContentRegistries {
  return {
    targets: Object.values(TARGET_DEFINITIONS),
    environments: Object.values(ENVIRONMENT_DEFINITIONS),
    events: EVENT_DEFINITIONS,
    chains: Object.values(CHAIN_DEFINITIONS),
  };
}

function isMapId(value: string): value is MapId {
  return (MAP_IDS as readonly string[]).includes(value);
}

/**
 * Validates map scoping across all registries; returns a list of problems
 * (empty = clean). Checks exclusivity per map, unknown scope ids, chain
 * trigger/activate availability on the chain's maps, and spawn-effect
 * target availability on the event's maps.
 */
export function validateMapContent(
  registries?: Partial<MapContentRegistries>,
): string[] {
  const reg = { ...defaultRegistries(), ...registries };
  const problems: string[] = [];

  const targetById = new Map<string, TargetDefinition>(
    reg.targets.map((def) => [def.id, def]),
  );
  const environmentById = new Map<string, EnvironmentDefinition>(
    reg.environments.map((def) => [def.id, def]),
  );

  // Unknown scope ids on any scoped definition.
  const scoped: Array<{ kind: string; id: string; def: Scoped }> = [
    ...reg.targets.map((def) => ({ kind: 'target', id: def.id, def })),
    ...reg.environments.map((def) => ({ kind: 'environment', id: def.id, def })),
    ...reg.events.map((def) => ({ kind: 'event', id: def.id, def })),
    ...reg.chains.map((def) => ({ kind: 'chain', id: def.id, def })),
  ];
  for (const entry of scoped) {
    if (entry.def.maps === undefined) continue;
    for (const mapId of entry.def.maps) {
      if (!isMapId(mapId)) {
        problems.push(`${entry.kind} ${entry.id}: unknown map id ${mapId}`);
      }
    }
  }

  // Each map needs at least one exclusive definition per category.
  for (const mapId of MAP_IDS) {
    if (!reg.targets.some((def) => exclusiveTo(def, mapId))) {
      problems.push(`${mapId}: no exclusive target`);
    }
    if (!reg.environments.some((def) => exclusiveTo(def, mapId))) {
      problems.push(`${mapId}: no exclusive environment`);
    }
    if (!reg.events.some((def) => exclusiveTo(def, mapId))) {
      problems.push(`${mapId}: no exclusive event`);
    }
    if (!reg.chains.some((def) => exclusiveTo(def, mapId))) {
      problems.push(`${mapId}: no exclusive chain`);
    }
  }

  // Chain triggers and activated objects must exist and be available on
  // every map the chain is scoped to.
  for (const chain of reg.chains) {
    const maps = chain.maps ?? MAP_IDS;
    for (const mapId of maps) {
      const trigger = environmentById.get(chain.trigger);
      if (!trigger) {
        problems.push(`chain ${chain.id}: unknown trigger ${chain.trigger}`);
      } else if (!inMap(trigger, mapId)) {
        problems.push(`chain ${chain.id}: trigger ${chain.trigger} not available on ${mapId}`);
      }
      for (const step of chain.steps) {
        if (!('activate' in step)) continue;
        const object = environmentById.get(step.activate);
        if (!object) {
          problems.push(`chain ${chain.id}: unknown activate ${step.activate}`);
        } else if (!inMap(object, mapId)) {
          problems.push(
            `chain ${chain.id}: activate ${step.activate} not available on ${mapId}`,
          );
        }
      }
    }
  }

  // Spawn effects must reference targets available on the event's maps.
  for (const event of reg.events) {
    const maps = event.maps ?? MAP_IDS;
    for (const effect of event.effects) {
      if (effect.kind !== 'spawn') continue;
      for (const mapId of maps) {
        const target = targetById.get(effect.targetId);
        if (!target) {
          problems.push(`event ${event.id}: unknown spawn target ${effect.targetId}`);
        } else if (!inMap(target, mapId)) {
          problems.push(
            `event ${event.id}: spawn target ${effect.targetId} not available on ${mapId}`,
          );
        }
      }
    }
  }

  return problems;
}