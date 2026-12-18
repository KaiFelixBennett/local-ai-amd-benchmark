/**
 * Spawn Planner — pure, data-driven spawn decisions.
 *
 * Given the current phase, the director's output and the active events, the
 * planner decides WHAT spawns (target type, weights), HOW it flies (path
 * kind, speed, depth, edges) and in WHAT grouping (single or formation).
 * All randomness comes from the seeded Rng → fully deterministic rounds.
 */

import { SPAWN } from '../config/balance';
import type { EventId, MapId, PathKind, PhaseTag, TargetId } from '../core/types';
import type { Edge } from '../core/paths';
import type { Rng, WeightedEntry } from '../core/rng';
import { getMap } from '../config/maps';
import { getTarget, targetsForMap } from '../config/targets';
import type { DirectorOutput } from './director';

export interface SpawnDecision {
  targetId: TargetId;
  pathKind: PathKind;
  /** Number of birds (formations spawn `count` birds with staggered delays). */
  count: number;
  formation: boolean;
  depth: number;
  speed: number;
  scale: number;
  edgeIn: Edge;
  edgeOut: Edge;
  /** Stagger between formation members in ms. */
  delayMs: number;
}

const EDGE_POOL: Edge[] = ['left', 'right', 'left', 'right', 'top', 'bottom'];

function oppositeEdge(edge: Edge): Edge {
  switch (edge) {
    case 'left':
      return 'right';
    case 'right':
      return 'left';
    case 'top':
      return 'bottom';
    case 'bottom':
    default:
      return 'top';
  }
}

export class SpawnPlanner {
  private readonly mapId: MapId;

  constructor(mapId: MapId, private readonly rng: Rng) {
    this.mapId = mapId;
  }

  /**
   * Plan one spawn wave. Returns null when nothing may spawn right now
   * (e.g. all candidates are phase- or event-gated out).
   */
  plan(
    phase: PhaseTag,
    director: DirectorOutput,
    activeEvents: readonly EventId[],
  ): SpawnDecision | null {
    const map = getMap(this.mapId);
    const candidates = targetsForMap(this.mapId).filter((t) => {
      if (!t.phases.includes(phase)) return false;
      // Event-gated targets (e.g. Sturmvogel) only during their events.
      if (t.events && t.events.length > 0) {
        const allowed = t.events.some((e) => activeEvents.includes(e));
        if (!allowed) return false;
      }
      // Map-exclusive targets are already filtered by targetsForMap.
      return t.spawnWeight > 0;
    });

    if (candidates.length === 0) return null;

    const entries: WeightedEntry<(typeof candidates)[number]>[] = candidates.map((t) => {
      const bias = director.weightBias[t.id] ?? 1;
      let weight = t.spawnWeight * bias;
      // Exclusive targets get a small popularity boost on their home map.
      if (map.exclusiveTargets.includes(t.id)) weight *= 1.15;
      return { item: t, weight: Math.max(0.01, weight) };
    });

    const target = this.rng.weighted(entries);
    const pathKind = this.pickPath(target.pathWeights);
    const isSwarm = target.special === 'swarm';
    const count = isSwarm ? this.rng.int(SPAWN.swarmMin, SPAWN.swarmMax) : 1;
    const edgeIn = this.rng.pick(EDGE_POOL);
    const edgeOut = this.rng.chance(0.8) ? oppositeEdge(edgeIn) : this.rng.pick(EDGE_POOL);

    const speed = this.rng.range(target.speedRange[0], target.speedRange[1]) * map.speedMul;
    const scale = this.rng.range(target.scaleRange[0], target.scaleRange[1]);
    const depth = this.rng.range(target.depthRange[0], target.depthRange[1]);

    return {
      targetId: target.id,
      pathKind,
      count,
      formation: isSwarm && count > 1,
      depth,
      speed,
      scale,
      edgeIn,
      edgeOut,
      delayMs: SPAWN.formationDelayMs,
    };
  }

  private pickPath(weights: Partial<Record<PathKind, number>>): PathKind {
    const entries: WeightedEntry<PathKind>[] = Object.entries(weights).map(([kind, w]) => ({
      item: kind as PathKind,
      weight: w ?? 1,
    }));
    if (entries.length === 0) return 'line';
    return this.rng.weighted(entries);
  }

  /** Force-spawn a specific target (used by events, chains and bosses). */
  planForced(
    targetId: TargetId,
    _phase: PhaseTag,
    opts?: { count?: number; edgeIn?: Edge },
  ): SpawnDecision | null {
    const target = getTarget(targetId);
    const map = getMap(this.mapId);
    const pathKind = this.pickPath(target.pathWeights);
    const count = opts?.count ?? 1;
    const edgeIn = opts?.edgeIn ?? this.rng.pick(EDGE_POOL);
    const edgeOut = this.rng.chance(0.8) ? oppositeEdge(edgeIn) : this.rng.pick(EDGE_POOL);
    const speed = this.rng.range(target.speedRange[0], target.speedRange[1]) * map.speedMul;
    const scale = this.rng.range(target.scaleRange[0], target.scaleRange[1]);
    const depth = this.rng.range(target.depthRange[0], target.depthRange[1]);
    return {
      targetId,
      pathKind,
      count,
      formation: count > 1,
      depth,
      speed,
      scale,
      edgeIn,
      edgeOut,
      delayMs: SPAWN.formationDelayMs,
    };
  }
}