import { createRng, type Rng } from '../rng/seeded-rng';
import type { DifficultyModifiers } from '../round/difficulty-director';
import {
  TARGET_DEFINITIONS,
  TARGET_IDS,
  type PathKind,
  type SpawnPhase,
  type TargetTypeId,
} from './definitions';
import { ENTRY_EDGES, formationOffsets, type EntryEdge } from './flight-path';
import { targetsForMap } from '../maps/map-content';
import type { MapId } from '../maps/map-definitions';

export interface SpawnDecision {
  definitionId: TargetTypeId;
  pathKind: PathKind;
  entryEdge: EntryEdge;
  /** Seed for the entity's path/depth randomness (deterministic replay). */
  pathSeed: number;
  depth: number;
  formationSize: number;
  offsets: { dx: number; dy: number }[];
}

/** Bounded spawn intervals per round phase (ms). */
const PHASE_INTERVALS: Record<SpawnPhase, { min: number; max: number }> = {
  intro: { min: 1400, max: 2200 },
  buildup: { min: 900, max: 1500 },
  event: { min: 700, max: 1200 },
  recovery: { min: 1200, max: 1800 },
  finale: { min: 500, max: 900 },
};

export class SpawnDirector {
  private rng: Rng;
  private phase: SpawnPhase = 'intro';
  private weatherActive = false;
  private modifiers: DifficultyModifiers = {
    spawnIntervalScale: 1,
    speedScale: 1,
    rareWeightScale: 1,
  };
  private timerMs = 0;
  private nextIntervalMs: number;
  /** Map-scoped spawn pool; undefined means every target is eligible. */
  private readonly mapId: MapId | undefined;

  constructor(seed: number, mapId?: MapId) {
    this.rng = createRng(seed);
    this.mapId = mapId;
    this.nextIntervalMs = this.rollInterval();
  }

  setPhase(phase: SpawnPhase): void {
    this.phase = phase;
  }

  setWeatherActive(active: boolean): void {
    this.weatherActive = active;
  }

  /** Applies difficulty modifiers (interval and rare-weight scaling). */
  setModifiers(modifiers: DifficultyModifiers): void {
    this.modifiers = modifiers;
  }

  /** Advances the director; calls `onSpawn` for every decision due. */
  update(dtMs: number, onSpawn: (decision: SpawnDecision) => void): void {
    this.timerMs += dtMs;
    while (this.timerMs >= this.nextIntervalMs) {
      this.timerMs -= this.nextIntervalMs;
      this.nextIntervalMs = this.rollInterval();
      onSpawn(this.decide());
    }
  }

  private rollInterval(): number {
    const { min, max } = PHASE_INTERVALS[this.phase];
    return this.rng.range(min, max) * this.modifiers.spawnIntervalScale;
  }

  private eligible(): TargetTypeId[] {
    // Map filtering happens before the weighted pick so seeded sequences
    // stay deterministic per map.
    const pool = this.mapId ? targetsForMap(this.mapId) : TARGET_IDS;
    return pool.filter((id) => {
      const def = TARGET_DEFINITIONS[id];
      if (def.spawn.requiresWeather && !this.weatherActive) return false;
      if (def.spawn.phases && !def.spawn.phases.includes(this.phase)) return false;
      return true;
    });
  }

  private decide(): SpawnDecision {
    const pool = this.eligible();
    const definitionId = this.pickWeighted(pool);
    const def = TARGET_DEFINITIONS[definitionId];
    const pathSeed = this.rng.int(1, 0x7fffffff);
    const pathRng = createRng(pathSeed);
    const formation = def.spawn.formation;
    const formationSize = formation ? pathRng.int(formation.min, formation.max) : 1;
    return {
      definitionId,
      pathKind: pathRng.pick(def.pathKinds),
      entryEdge: pathRng.pick(ENTRY_EDGES),
      pathSeed,
      depth: pathRng.range(def.depth.min, def.depth.max),
      formationSize,
      offsets: formationOffsets(pathRng, formationSize),
    };
  }

  private weightOf(id: TargetTypeId): number {
    const spawn = TARGET_DEFINITIONS[id].spawn;
    return spawn.rare ? spawn.weight * this.modifiers.rareWeightScale : spawn.weight;
  }

  private pickWeighted(pool: readonly TargetTypeId[]): TargetTypeId {
    const total = pool.reduce((sum, id) => sum + this.weightOf(id), 0);
    let roll = this.rng.next() * total;
    for (const id of pool) {
      roll -= this.weightOf(id);
      if (roll <= 0) return id;
    }
    return pool[pool.length - 1] as TargetTypeId;
  }
}