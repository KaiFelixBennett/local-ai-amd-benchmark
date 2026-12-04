/** Interactive scenery props: shot reactions, rewards, secrets and chain triggers. */

import Phaser from 'phaser';
import { ENV_OBJECTS, type EnvObjectDef } from '../../config/envObjects';
import { VIEW } from '../../config/balance';
import { Rng } from '../../core/rng';
import { clamp } from '../../core/math';
import { depthToScale } from '../../paths/flightPaths';
import { envTextureKey } from '../../art/envFactory';
import type { Effects } from './Effects';

export interface EnvPlacement {
  id: string;
  x: number;
  y: number;
  depth: number;
  flip?: boolean;
}

/** props that hang from above get a rope drawn up out of frame */
/** grounded props never sink into the water band at the very bottom */
const MAX_GROUNDED_Y = 0.8;
const HANGING_ART = new Set(['bucket', 'ghostlights', 'fireflies', 'rope']);

export interface EnvHitInfo {
  prop: EnvProp;
  def: EnvObjectDef;
  triggered: boolean;
  point: { x: number; y: number };
  distanceRatio: number;
}

export class EnvProp {
  readonly def: EnvObjectDef;
  readonly placement: EnvPlacement;
  private scene: Phaser.Scene;
  private sprite: Phaser.GameObjects.Image;
  private part: Phaser.GameObjects.Image | null = null;
  private fx: Effects;
  private rng: Rng;
  private triggers = 0;
  private cooldownMs = 0;
  private idleTime = 0;
  private hidden: boolean;
  private shadow: Phaser.GameObjects.Graphics | null = null;
  private rope: Phaser.GameObjects.Graphics | null = null;
  private revealed = false;
  private scaleValue = 1;
  private baseAngle = 0;
  private baseY = 0;
  private swingPhase = 0;
  private rotorSpeed = 0;
  private swayOffset = 0;
  private destroyed = false;

  constructor(scene: Phaser.Scene, placement: EnvPlacement, fx: Effects, seed: number) {
    this.scene = scene;
    this.placement = placement;
    this.def = ENV_OBJECTS[placement.id] as EnvObjectDef;
    this.fx = fx;
    this.rng = new Rng(seed + Math.round(placement.x * 1000) + Math.round(placement.y * 100));
    this.hidden = this.def.hidden === true;
    this.swayOffset = this.rng.float(0, Math.PI * 2);
    this.scaleValue = depthToScale(placement.depth, 1.05, 0.62);

    const px = placement.x * VIEW.width;
    // Grounded scenery must stand on the ground band that belongs to its depth;
    // otherwise props float in the sky. A few props hang instead — those get a rope.
    const depth = Math.max(0, Math.min(1, placement.depth));
    const groundY = (0.655 + 0.245 * depth) * VIEW.height;
    const hanging = HANGING_ART.has(this.def.art);
    const authoredY = placement.y * VIEW.height;
    const py = hanging
      ? authoredY
      : Math.max(groundY, Math.min(authoredY, MAX_GROUNDED_Y * VIEW.height));
    this.baseY = py;
    this.sprite = scene.add.image(px, py, envTextureKey(this.def.art));
    this.sprite.setOrigin(0.5, 1);
    this.sprite.setScale(this.scaleValue * (placement.flip ? -1 : 1), this.scaleValue);
    this.sprite.setDepth(Math.round(4 + depth * 10));
    if (this.hidden) this.sprite.setAlpha(0);

    if (!hanging) {
      // contact shadow grounds the prop on the meadow
      const sw = this.def.size[0] * this.scaleValue * 0.46;
      const sh = Math.max(4, this.def.size[1] * this.scaleValue * 0.05);
      this.shadow = scene.add.graphics();
      this.shadow.fillStyle(0x101a12, 0.3);
      this.shadow.fillEllipse(px, py - sh * 0.4, sw * 2, sh * 2);
      this.shadow.setDepth(Math.max(1, Math.round(4 + depth * 10) - 1));
    }

    if (hanging) {
      const topY = py - this.def.size[1] * this.scaleValue;
      this.rope = scene.add.graphics();
      this.rope.lineStyle(Math.max(2, 3 * this.scaleValue), 0x2c2f33, 0.8);
      this.rope.beginPath();
      this.rope.moveTo(px, Math.max(-8, topY - VIEW.height * 0.4));
      this.rope.lineTo(px, topY + 6);
      this.rope.strokePath();
      this.rope.setDepth(Math.max(1, Math.round(4 + depth * 10) - 1));
    }

    if (this.def.art === 'windmill' && scene.textures.exists('tex.env.windmill.blades')) {
      this.part = scene.add.image(px, py - this.def.size[1] * 0.72 * this.scaleValue, 'tex.env.windmill.blades');
      this.part.setScale(this.scaleValue * 0.72);
      this.part.setDepth(this.sprite.depth + 1);
    }
  }

  get x(): number {
    return this.sprite.x;
  }
  get y(): number {
    return this.sprite.y - this.def.size[1] * this.scaleValue * 0.5;
  }
  get worldRadius(): number {
    return this.def.hitRadius * this.scaleValue;
  }
  get triggersUsed(): number {
    return this.triggers;
  }
  get isHidden(): boolean {
    return this.hidden && !this.revealed;
  }
  get available(): boolean {
    return this.cooldownMs <= 0 && this.triggers < this.def.maxTriggers;
  }

  testHit(worldX: number, worldY: number): EnvHitInfo | null {
    if (this.isHidden) return null;
    const dx = worldX - this.x;
    const dy = worldY - this.y;
    const radius = this.worldRadius;
    const dist = Math.hypot(dx, dy);
    if (dist > radius) return null;
    return {
      prop: this,
      def: this.def,
      triggered: this.available,
      point: { x: worldX, y: worldY },
      distanceRatio: clamp(dist / radius, 0, 1),
    };
  }

  reveal(): void {
    if (!this.isHidden) return;
    this.revealed = true;
    this.scene.tweens.add({ targets: this.sprite, alpha: 1, duration: 520, ease: 'Sine.Out' });
    this.fx.ring(this.x, this.y, '#ffe9a8', 0.8, 500);
  }

  /** registers a shot on this prop and plays its reaction */
  hit(): EnvHitInfo {
    const triggered = this.available;
    if (triggered) {
      this.triggers += 1;
      this.cooldownMs = this.def.resetMs;
      this.playReaction();
    } else {
      this.wobble(0.35);
    }
    return {
      prop: this,
      def: this.def,
      triggered,
      point: { x: this.x, y: this.y },
      distanceRatio: 0.5,
    };
  }

  private playReaction(): void {
    switch (this.def.reaction) {
      case 'spinup':
        this.rotorSpeed = 7.5;
        break;
      case 'swing':
        this.swingPhase = 1;
        break;
      case 'fall':
        this.scene.tweens.add({
          targets: this.sprite,
          angle: this.baseAngle + (this.placement.flip ? -78 : 78),
          y: this.baseY + 26,
          duration: 620,
          ease: 'Bounce.Out',
        });
        break;
      case 'shatter': {
        this.fx.shards(this.x, this.y, 10);
        this.fx.puff(this.x, this.y, 'dust', 1.1);
        this.scene.tweens.add({
          targets: this.sprite,
          alpha: 0,
          duration: 220,
          onComplete: () => {
            this.scene.time.delayedCall(this.def.resetMs, () => {
              if (!this.destroyed) this.sprite.setAlpha(1);
            });
          },
        });
        break;
      }
      case 'splash':
        this.fx.puff(this.x, this.y, 'splash', 1.2);
        this.fx.sparks(this.x, this.y, 6, '#bfe6f5');
        break;
      case 'puff':
        this.fx.puff(this.x, this.y, 'dust', 1);
        break;
      case 'ring':
        this.fx.ring(this.x, this.y, this.def.art === 'bell' ? '#ffd76b' : '#ffffff', 1, 420);
        break;
      case 'flash':
        this.fx.puff(this.x, this.y, 'fire', 1.1);
        this.fx.sparks(this.x, this.y, 10, '#ffe9a8');
        break;
      case 'glowburst':
        this.fx.ring(this.x, this.y, '#9fffb0', 1.2, 620);
        this.fx.sparks(this.x, this.y, 8, '#9fffb0');
        break;
      case 'wobble':
        this.wobble(1);
        break;
      case 'pop':
        this.fx.puff(this.x, this.y, 'smoke', 0.9);
        break;
    }
    if (this.def.art === 'bell') this.wobble(1.2);
    if (this.def.art === 'lantern' || this.def.art === 'ghostlights') this.fx.sparks(this.x, this.y, 6, '#ffdd8c');
  }

  private wobble(strength: number): void {
    this.swingPhase = Math.max(this.swingPhase, strength);
  }

  update(dtMs: number, windX: number): void {
    if (this.destroyed) return;
    const dt = dtMs / 1000;
    this.idleTime += dt;
    if (this.cooldownMs > 0) this.cooldownMs = Math.max(0, this.cooldownMs - dtMs);

    // idle life: the world always breathes a little
    switch (this.def.animate) {
      case 'rotor':
        if (this.part) {
          this.rotorSpeed = Phaser.Math.Linear(this.rotorSpeed, 0.7, 1 - Math.exp(-dt * 0.8));
          this.part.rotation += this.rotorSpeed * dt;
        }
        break;
      case 'swing':
      case 'flicker': {
        const sway =
          Math.sin(this.idleTime * 1.1 + this.swayOffset + this.swingPhase * 2) * (0.03 + 0.12 * this.swingPhase);
        this.sprite.angle = this.baseAngle + Phaser.Math.RadToDeg(sway) + windX * 0.004;
        this.swingPhase = Math.max(0, this.swingPhase - dt * 0.6);
        if (this.def.animate === 'flicker') this.sprite.setAlpha(0.82 + 0.18 * Math.sin(this.idleTime * 7.3));
        break;
      }
      case 'sway':
        this.sprite.angle =
          this.baseAngle + Math.sin(this.idleTime * 1.6 + this.swayOffset) * 2.2 + windX * 0.006;
        break;
      case 'pulse':
        this.sprite.setAlpha(0.72 + 0.28 * Math.sin(this.idleTime * 2.1));
        break;
      case 'bubble':
      case 'drift':
        this.sprite.y = this.baseY + Math.sin(this.idleTime * 1.3 + this.swayOffset) * 4;
        break;
      default:
        break;
    }

    if (this.part) {
      this.part.x = this.sprite.x;
      this.part.y = this.baseY - this.def.size[1] * this.scaleValue * 0.66;
    }
  }

  flashHighlight(color: string): void {
    this.scene.tweens.add({ targets: this.sprite, alpha: 0.35, duration: 90, yoyo: true, repeat: 1 });
    this.fx.ring(this.x, this.y, color, 0.9, 380);
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.part?.destroy();
    this.rope?.destroy();
    this.rope = null;
    this.shadow?.destroy();
    this.shadow = null;
    this.sprite.destroy();
  }
}
