/**
 * Target entity: pooled Phaser sprite driven entirely by its TargetConfig +
 * a pre-computed PathSpec. Behavior (flap, armor breaks, flee, reactions) is
 * data-driven — no per-type subclasses.
 */

import Phaser from 'phaser';
import type { TargetConfig } from '../config/targets';
import type { PathSpec } from '../logic/types';

export interface TargetHooks {
  onSpawn: (t: TargetEntity) => void;
  onDespawn: (t: TargetEntity) => void;
  onArmorBreak: (t: TargetEntity, remaining: number) => void;
  onKill: (t: TargetEntity, perfect: boolean) => void;
  onFlee: (t: TargetEntity) => void;
}

export class TargetEntity {
  sprite: Phaser.GameObjects.Sprite;
  cfg: TargetConfig;
  spec!: PathSpec;
  active = false;
  hp = 1;
  armorState = 0;
  t = 0; // path time 0..1
  speedScale = 1; // difficulty/director multiplier
  windX = 0;
  windY = 0;
  fleeing = false;
  spawnGameTime = 0; // for reaction time
  visibleTime = 0; // when first rendered on screen
  groupId = -1;
  private hooks: TargetHooks;
  private flapTimer = 0;
  private frameCount = 4;
  private dead = false;

  constructor(scene: Phaser.Scene, cfg: TargetConfig, hooks: TargetHooks) {
    this.cfg = cfg;
    this.hooks = hooks;
    this.sprite = scene.add.sprite(0, 0, cfg.textureKey + '_f0');
    this.sprite.setDepth(10);
    this.sprite.setActive(false);
    this.sprite.setVisible(false);
    this.frameCount = cfg.silhouette === 'ghost' ? 6 : 4;
  }

  spawn(spec: PathSpec, gameTime: number): void {
    this.spec = spec;
    this.active = true;
    this.dead = false;
    this.hp = this.cfg.hp;
    this.armorState = 0;
    this.t = 0;
    this.fleeing = false;
    this.speedScale = 1;
    this.spawnGameTime = gameTime;
    this.visibleTime = gameTime;
    this.sprite.setActive(true);
    this.sprite.setVisible(true);
    this.sprite.setScale(this.depthScale(spec.from.z) * this.cfg.size);
    this.sprite.setAlpha(1);
    this.sprite.setFlipX(spec.from.x > spec.to.x);
    this.applyFrame(0);
    this.hooks.onSpawn(this);
  }

  private applyFrame(f: number): void {
    const key = this.cfg.textureKey + `_f${f % this.frameCount}`;
    if (this.sprite.texture.key !== key && this.scene().textures.exists(key)) {
      this.sprite.setTexture(key);
    }
  }

  private _scene: Phaser.Scene | null = null;
  bindScene(scene: Phaser.Scene): void {
    this._scene = scene;
  }
  private scene(): Phaser.Scene {
    return this._scene!;
  }

  /** Update by dt seconds (already scaled by time-scale/difficulty). */
  update(dt: number, _gameTime: number): boolean {
    if (!this.active) return false;
    const eff = this.fleeing ? this.speedScale * 1.45 : this.speedScale;
    this.t += (dt / this.spec.duration) * eff;
    if (this.t >= 1) {
      this.despawn();
      return false;
    }
    return true;
  }

  /** Position with wind + flee offsets applied (used for hit tests too). */
  position(): { x: number; y: number; z: number } {
    return this.posAt(this.t);
  }

  posAt(t: number): { x: number; y: number; z: number } {
    const base = pathPointLocal(this.spec, Math.min(1, t));
    // wind drift accumulates visually via position offset per frame (set in scene)
    return base;
  }

  /** Called by the scene each frame after positioning. */
  animate(dt: number): void {
    if (!this.active) return;
    this.flapTimer += dt * this.cfg.flapsPerSec;
    const frame = Math.floor(this.flapTimer) % this.frameCount;
    this.applyFrame(frame);
    // banking in curves: approximate by path curvature
    const p0 = this.posAt(Math.max(0, this.t - 0.06));
    const p1 = this.posAt(Math.min(1, this.t + 0.06));
    const dy = p1.y - p0.y;
    const dx = p1.x - p0.x;
    const angle = Math.atan2(dy, Math.abs(dx) < 0.0001 ? 0.0001 : dx);
    this.sprite.rotation = Phaser.Math.Clamp(angle, -0.7, 0.7) * (dx >= 0 ? 1 : -1);
    this.sprite.setFlipX(dx < 0);
    this.sprite.setScale(this.depthScale(this.position().z) * this.cfg.size);
    // ghost flicker
    if (this.cfg.silhouette === 'ghost') {
      this.sprite.setAlpha(0.45 + 0.45 * (0.5 + 0.5 * Math.sin(this.t * 14)));
    }
  }

  /** Armor visual + hp reduce; returns true if killed. */
  damage(): boolean {
    if (this.dead) return true;
    this.hp -= 1;
    if (this.cfg.silhouette === 'armored' || this.cfg.silhouette === 'large') {
      this.armorState = Math.min(3, this.cfg.hp - this.hp);
      if (this.hp > 0) {
        this.hooks.onArmorBreak(this, this.hp);
        this.punch();
        return false;
      }
    }
    this.dead = true;
    return true;
  }

  private punch(): void {
    const s = this.sprite.scale * 1.25;
    this.sprite.setScale(s);
    this.scene().tweens.add({
      targets: this.sprite,
      scaleX: s * 0.8,
      scaleY: s * 0.8,
      duration: 90,
      yoyo: false,
    });
  }

  flee(): void {
    if (this.fleeing) return;
    this.fleeing = true;
    this.hooks.onFlee(this);
  }

  despawn(): void {
    this.active = false;
    this.sprite.setActive(false);
    this.sprite.setVisible(false);
    this.hooks.onDespawn(this);
  }

  depthScale(z: number): number {
    return 0.55 + z * 0.65;
  }

  /** Radius at current depth (world px). */
  currentHitRadius(): number {
    return this.cfg.hitRadius * (0.55 + this.position().z * 0.65);
  }
}

// Local path evaluation copy (avoids importing logic/paths to keep entity thin;
// this mirrors logic/paths.ts exactly for runtime speed).
import { pathPoint } from '../logic/paths';

function pathPointLocal(spec: PathSpec, t: number): { x: number; y: number; z: number } {
  return pathPoint(spec, t);
}
