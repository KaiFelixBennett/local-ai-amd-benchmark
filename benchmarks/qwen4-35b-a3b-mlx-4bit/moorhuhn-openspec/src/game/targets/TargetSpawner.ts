import Phaser from 'phaser';
import { createRng } from '../../core/rng/seeded-rng';
import {
  TARGET_DEFINITIONS,
  type SpawnPhase,
  type TargetTypeId,
} from '../../core/targets/definitions';
import {
  ENTRY_EDGES,
  buildDepthTrack,
  buildPath,
  formationOffsets,
  type Bounds,
} from '../../core/targets/flight-path';
import type { DifficultyModifiers } from '../../core/round/difficulty-director';
import { EVENT_EFFECT_BOUNDS } from '../../core/events/event-definitions';
import { SpawnDirector, type SpawnDecision } from '../../core/targets/spawn-director';
import type { MapId } from '../../core/maps/map-definitions';
import { TargetEntity } from './TargetEntity';

export interface TargetSpawnerOptions {
  scene: Phaser.Scene;
  bounds: Bounds;
  seed?: number;
  /** Restricts the spawn pool to this map's targets. */
  map?: MapId;
}

/**
 * Bridges the pure spawn director to Phaser: turns decisions into entities,
 * updates and recycles them each frame.
 */
export class TargetSpawner {
  private readonly scene: Phaser.Scene;
  private readonly bounds: Bounds;
  private readonly director: SpawnDirector;
  private entities: TargetEntity[] = [];
  private speedScale = 1;
  private windX = 0;
  private eventSpeedScale = 1;
  /** Deterministic rng for environment hidden spawns. */
  private readonly hiddenRng = createRng(0xc0ffee);
  /** Formation size per spawn group id (the group's shared path seed). */
  private readonly groupSizes = new Map<number, number>();

  constructor(options: TargetSpawnerOptions) {
    this.scene = options.scene;
    this.bounds = options.bounds;
    this.director = new SpawnDirector(options.seed ?? 20261217, options.map);
  }

  setPhase(phase: SpawnPhase): void {
    this.director.setPhase(phase);
  }

  setWeatherActive(active: boolean): void {
    this.director.setWeatherActive(active);
  }

  /** Pushes difficulty modifiers: speed scale here, interval/rare to director. */
  setDifficultyModifiers(modifiers: DifficultyModifiers): void {
    this.speedScale = modifiers.speedScale;
    this.director.setModifiers(modifiers);
  }

  /** Event wind: horizontal drift in px/s for newly spawned targets (±120). */
  setWind(windX: number): void {
    const max = EVENT_EFFECT_BOUNDS.windMaxSpeed;
    this.windX = Math.max(-max, Math.min(max, windX));
  }

  /** Event speed scale (thunderstorm), multiplied with difficulty speed. */
  setEventSpeedScale(scale: number): void {
    this.eventSpeedScale = scale;
  }

  get entityCount(): number {
    return this.entities.length;
  }

  /** Members of the formation group with this id; 0 when unknown. */
  groupSize(groupId: number): number {
    return this.groupSizes.get(groupId) ?? 0;
  }

  /** Read-only view of live entities for hit detection and HUD systems. */
  get liveEntities(): readonly TargetEntity[] {
    return this.entities;
  }

  /** Spawns `count` entities of one type (environment hidden spawns). */
  spawnSpecific(targetId: TargetTypeId, count: number): void {
    const definition = TARGET_DEFINITIONS[targetId];
    const pathSeed = this.hiddenRng.int(1, 0x7fffffff);
    const pathRng = createRng(pathSeed);
    this.spawnGroup({
      definitionId: targetId,
      pathKind: pathRng.pick(definition.pathKinds),
      entryEdge: pathRng.pick(ENTRY_EDGES),
      pathSeed,
      depth: pathRng.range(definition.depth.min, definition.depth.max),
      formationSize: count,
      offsets: formationOffsets(pathRng, count),
    });
  }

  /** Makes live targets within `radius` of the point flee. */
  startleNear(point: { x: number; y: number }, radius: number): void {
    for (const entity of this.entities) {
      if (entity.isDestroyed) continue;
      const distance = Math.hypot(point.x - entity.container.x, point.y - entity.container.y);
      if (distance <= radius) entity.startEscape();
    }
  }

  update(dtMs: number): void {
    this.director.update(dtMs, (decision) => this.spawnGroup(decision));
    // Copy: entities recycle themselves (splice) from inside update().
    for (const entity of [...this.entities]) {
      entity.update(dtMs);
    }
  }

  dispose(): void {
    for (const entity of this.entities) entity.destroy();
    this.entities = [];
  }

  private spawnGroup(decision: SpawnDecision): void {
    const definition = TARGET_DEFINITIONS[decision.definitionId];
    const rng = createRng(decision.pathSeed);
    this.groupSizes.set(decision.pathSeed, decision.offsets.length);
    const path = buildPath(decision.pathKind, rng, this.bounds, decision.entryEdge);
    const depthTrack = buildDepthTrack(rng, definition);
    const speed =
      rng.range(definition.speed.min, definition.speed.max) * this.speedScale * this.eventSpeedScale;

    for (const offset of decision.offsets) {
      const entity = new TargetEntity({
        scene: this.scene,
        definition,
        path,
        depth: decision.depth,
        speed,
        depthTrack,
        visualSeed: rng.int(1, 0x7fffffff),
        offset,
        windX: this.windX,
        spawnGroupId: decision.pathSeed,
        onFinished: (finished) => this.recycle(finished),
      });
      this.entities.push(entity);
    }
  }

  private recycle(entity: TargetEntity): void {
    const index = this.entities.indexOf(entity);
    if (index >= 0) this.entities.splice(index, 1);
    entity.destroy();
  }
}