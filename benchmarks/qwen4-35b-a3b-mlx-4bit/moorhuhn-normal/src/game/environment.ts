import type Phaser from 'phaser';
import type { MapId, PropId, TargetId } from '../core/types';
import { propsForMap, SECRET_REWARDS, SECRET_SEQUENCES, type PropEffect } from '../config/props';
import { PropEntity } from '../entities/propEntity';
import type { Rng } from '../core/rng';
import type { SfxName } from '../audio/audio';
import type { GameContext } from './context';

export interface EnvironmentHooks {
  onPropPoints(points: number, x: number, y: number, propId: PropId): void;
  onSpawnTarget(targetId: TargetId, count: number, x: number, y: number): void;
  onTimeSlow(ms: number): void;
  onBonusTime(ms: number): void;
  onMultiplier(value: number, ms: number): void;
  onStartle(radiusPx: number, x: number, y: number): void;
  onReveal(propId: PropId): void;
  onSecretComplete(points: number, achievementId: string): void;
  onChainStage(stage: number): void;
  onAchievement(id: string): void;
  onParticles(
    kind: 'spores' | 'splash' | 'sparks' | 'feathers' | 'wisps' | 'glow',
    x: number,
    y: number,
  ): void;
  onHumor(propId: PropId): void;
}

/** Props that gently sway (vegetation-like). */
const SWAY_PATTERN = /reed|kelp|willow|grass|mushroom_ring|firefly_jar/;

/** Max chain recursion depth — guards against cyclic chain configs. */
const MAX_CHAIN_DEPTH = 6;

/**
 * The interactive environment: builds all shootable props for a map,
 * resolves prop hits into their data-driven effects, runs chain reactions
 * (with delays and a recursion guard) and tracks per-map secret sequences.
 *
 * Prop hits are neutral for the combo system (no miss, no combo damage) —
 * they only ever add points/bonuses through the hooks.
 */
export class Environment {
  readonly props: PropEntity[] = [];
  chainsTriggered = 0;
  chainStagesMax = 0;
  secretChains = 0;
  hiddenFound = 0;

  private scene: Phaser.Scene;
  private ctx: GameContext;
  private mapId: MapId;
  private rng: Rng;
  private hooks: EnvironmentHooks;
  private byId = new Map<PropId, PropEntity>();

  private secretProgress = 0;
  private secretDeadlineMs = 0;
  private destroyed = false;

  constructor(
    scene: Phaser.Scene,
    ctx: GameContext,
    mapId: MapId,
    rng: Rng,
    hooks: EnvironmentHooks,
  ) {
    this.scene = scene;
    this.ctx = ctx;
    this.mapId = mapId;
    this.rng = rng;
    this.hooks = hooks;
  }

  /** Instantiate all props for the map. Call once at round start. */
  build(): void {
    for (const def of propsForMap(this.mapId)) {
      const prop = new PropEntity(this.scene, def);
      this.props.push(prop);
      this.byId.set(def.id, prop);
      if (SWAY_PATTERN.test(def.id)) {
        prop.sway(this.scene, this.rng.range(1.5, 4), this.rng.range(1800, 3200));
      }
    }
  }

  /**
   * Resolve a shot that hit a prop. Returns true when the prop reacted
   * (false when hidden or still on cooldown — the shot then counts as a
   * normal miss for scoring purposes).
   */
  tryHit(prop: PropEntity, nowMs: number): boolean {
    const res = prop.tryHit(nowMs);
    if (res !== 'hit') return false;
    prop.react(this.scene);
    this.applyDef(prop, nowMs, 0);
    return true;
  }

  /** 0..n progress through the current map's secret sequence. */
  getSecretProgress(): number {
    return this.secretProgress;
  }

  // ------------------------------------------------------------- internals

  private applyDef(prop: PropEntity, nowMs: number, depth: number): void {
    if (this.destroyed || depth > MAX_CHAIN_DEPTH) return;
    const def = prop.def;

    if (def.points > 0) {
      this.hooks.onPropPoints(def.points, prop.x, prop.y, def.id);
    }
    for (const effect of def.effects) {
      this.applyEffect(effect, prop, nowMs, depth);
    }
    // Immediate reactions declared on the source prop.
    for (const toId of def.reactsTo ?? []) {
      this.triggerChain(toId, depth, 0);
    }
    this.trackSecret(def.id, nowMs);
  }

  private applyEffect(effect: PropEffect, prop: PropEntity, _nowMs: number, depth: number): void {
    switch (effect.type) {
      case 'points':
        this.hooks.onPropPoints(effect.value, prop.x, prop.y, prop.def.id);
        break;
      case 'chain':
        this.triggerChain(effect.to, depth, effect.delayMs ?? 260);
        break;
      case 'spawn':
        this.hooks.onSpawnTarget(effect.targetId, effect.count, prop.x, prop.y);
        break;
      case 'timeSlow':
        this.hooks.onTimeSlow(effect.ms);
        break;
      case 'bonusTime':
        this.hooks.onBonusTime(effect.ms);
        break;
      case 'multiplier':
        this.hooks.onMultiplier(effect.value, effect.ms);
        break;
      case 'startle':
        this.hooks.onStartle(effect.radiusPx, prop.x, prop.y);
        break;
      case 'reveal': {
        const target = this.byId.get(effect.propId);
        if (target && !target.revealed) {
          target.reveal(this.scene);
          this.hiddenFound += 1;
          this.hooks.onReveal(effect.propId);
        }
        break;
      }
      case 'humor':
        this.hooks.onHumor(prop.def.id);
        break;
      case 'achievement':
        this.hooks.onAchievement(effect.id);
        break;
      case 'secret':
        // Completion is handled by trackSecret(); this marker is decorative.
        break;
      case 'particles':
        this.hooks.onParticles(effect.kind, prop.x, prop.y);
        break;
      case 'sfx':
        this.ctx.playSfx(effect.id as SfxName);
        break;
    }
  }

  /** Fire a chain step on another prop, optionally delayed. */
  private triggerChain(toId: PropId, depth: number, delayMs: number): void {
    const target = this.byId.get(toId);
    if (!target || !target.revealed) return;
    this.chainsTriggered += 1;

    const fire = (): void => {
      if (this.destroyed || !target.revealed) return;
      target.react(this.scene);
      this.applyDef(target, this.scene.time.now, depth + 1);
      if (target.def.chainStage !== undefined) {
        this.chainStagesMax = Math.max(this.chainStagesMax, target.def.chainStage);
        this.hooks.onChainStage(target.def.chainStage);
      }
    };

    if (delayMs <= 0) {
      fire();
    } else {
      this.scene.time.delayedCall(delayMs, fire);
    }
  }

  /** Track the per-map secret sequence (exact order within a time window). */
  private trackSecret(propId: PropId, nowMs: number): void {
    const seq = SECRET_SEQUENCES[this.mapId];
    if (!seq) return;

    if (this.secretProgress > 0 && nowMs > this.secretDeadlineMs) {
      // Window expired — start over.
      this.secretProgress = 0;
      this.secretDeadlineMs = 0;
    }

    const expected = seq.sequence[this.secretProgress];
    if (propId === expected) {
      this.secretProgress += 1;
      this.secretDeadlineMs = nowMs + seq.windowMs;
      if (this.secretProgress >= seq.sequence.length) {
        this.secretProgress = 0;
        this.secretDeadlineMs = 0;
        this.secretChains += 1;
        const reward = SECRET_REWARDS[this.mapId];
        if (reward) this.hooks.onSecretComplete(reward.points, reward.achievementId);
      }
    } else {
      // Wrong prop: restart from the beginning of the sequence if this hit
      // was the first step, otherwise reset entirely.
      if (propId === seq.sequence[0]) {
        this.secretProgress = 1;
        this.secretDeadlineMs = nowMs + seq.windowMs;
      } else {
        this.secretProgress = 0;
        this.secretDeadlineMs = 0;
      }
    }
  }

  /** Clean up between rounds. */
  destroy(): void {
    this.destroyed = true;
    for (const prop of this.props) prop.destroy();
    this.props.length = 0;
    this.byId.clear();
    this.secretProgress = 0;
    this.secretDeadlineMs = 0;
  }
}
