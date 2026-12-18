import Phaser from 'phaser';
import {
  ENVIRONMENT_DEFINITIONS,
  ENVIRONMENT_IDS,
  type EnvironmentTypeId,
} from '../../core/environment/environment-definitions';
import { chainsFor, type ChainStep } from '../../core/environment/chain-registry';
import { chainAvailable, environmentsForMap } from '../../core/maps/map-content';
import type { MapId } from '../../core/maps/map-definitions';
import type { TargetTypeId } from '../../core/targets/definitions';
import { WeaponSfx } from '../weapon/WeaponSystem';
import { EnvironmentObject } from './EnvironmentObject';
import { generateEnvironmentTextures } from './environment-textures';

/** Effect dispatch callbacks supplied by the scene. */
export interface EnvironmentEffects {
  onTimeSlow(factor: number, durationMs: number): void;
  onBonusTime(seconds: number): void;
  onMultiplier(factor: number, durationMs: number): void;
  onHiddenSpawn(targetId: TargetTypeId, count: number): void;
  onStartle(radius: number): void;
  onScore(points: number, x: number, y: number): void;
  /** Called when the player directly hits an object (not chain steps). */
  onObjectTriggered?(id: EnvironmentTypeId): void;
  /** Called once per chain reaction started by a direct object hit. */
  onChain?(chainId: string, stations: number): void;
}

export interface EnvironmentSystemOptions {
  scene: Phaser.Scene;
  getAimPoint: () => { x: number; y: number };
  effects: EnvironmentEffects;
  /** Instantiates only this map's objects; omitted means every object. */
  map?: MapId;
}

/**
 * Places the interactive environment props, resolves shots against them and
 * runs chain reactions on the scene timer.
 */
export class EnvironmentSystem {
  private readonly scene: Phaser.Scene;
  private readonly effects: EnvironmentEffects;
  private readonly getAimPoint: () => { x: number; y: number };
  private readonly objects = new Map<EnvironmentTypeId, EnvironmentObject>();
  private readonly timers: Phaser.Time.TimerEvent[] = [];
  private readonly onShot: () => void;
  private readonly mapId: MapId | undefined;

  constructor(options: EnvironmentSystemOptions) {
    this.scene = options.scene;
    this.effects = options.effects;
    this.getAimPoint = options.getAimPoint;
    this.mapId = options.map;

    generateEnvironmentTextures(this.scene);
    const ids = this.mapId ? environmentsForMap(this.mapId) : ENVIRONMENT_IDS;
    for (const id of ids) {
      const def = ENVIRONMENT_DEFINITIONS[id];
      this.objects.set(
        id,
        new EnvironmentObject(
          this.scene,
          def,
          def.anchor.x * this.scene.scale.width,
          def.anchor.y * this.scene.scale.height,
        ),
      );
    }

    this.onShot = () => this.handleShot();
    this.scene.events.on(WeaponSfx.Shot, this.onShot);
  }

  /** Object at the given id, for verification and debugging. */
  getObject(id: EnvironmentTypeId): EnvironmentObject | undefined {
    return this.objects.get(id);
  }

  private handleShot(): void {
    const aim = this.getAimPoint();
    let best: EnvironmentObject | null = null;
    let bestDist = Infinity;
    for (const object of this.objects.values()) {
      const distance = Math.hypot(aim.x - object.x, aim.y - object.y);
      if (distance <= object.hitRadius && distance < bestDist) {
        best = object;
        bestDist = distance;
      }
    }
    if (!best) return;
    this.effects.onScore(best.definition.baseScore, best.x, best.y - best.hitRadius);
    this.trigger(best.definition.id);
  }

  /** Plays the object reaction and schedules all chains it triggers. */
  trigger(id: EnvironmentTypeId): void {
    this.objects.get(id)?.hit();
    this.effects.onObjectTriggered?.(id);
    for (const chain of chainsFor(id)) {
      // Chains only resolve on maps within their scope.
      if (this.mapId && !chainAvailable(chain, this.mapId)) continue;
      this.effects.onChain?.(chain.id, chain.steps.length);
      for (const step of chain.steps) {
        this.timers.push(this.scene.time.delayedCall(step.delayMs, () => this.applyStep(step)));
      }
    }
  }

  private applyStep(step: ChainStep): void {
    if ('activate' in step) {
      this.objects.get(step.activate)?.hit();
      return;
    }
    const effect = step.effect;
    switch (effect.kind) {
      case 'timeSlow':
        this.effects.onTimeSlow(effect.factor, effect.durationMs);
        break;
      case 'bonusTime':
        this.effects.onBonusTime(effect.seconds);
        break;
      case 'multiplier':
        this.effects.onMultiplier(effect.factor, effect.durationMs);
        break;
      case 'hiddenSpawn':
        this.effects.onHiddenSpawn(effect.targetId, effect.count);
        break;
      case 'startle':
        this.effects.onStartle(effect.radius);
        break;
    }
  }

  dispose(): void {
    this.scene.events.off(WeaponSfx.Shot, this.onShot);
    for (const timer of this.timers) timer.remove(false);
    this.timers.length = 0;
    for (const object of this.objects.values()) object.destroy();
    this.objects.clear();
  }
}