/** A single flying target: path sampling, hitboxes, armour, death and escapes. */

import Phaser from 'phaser';
import type { TargetDef } from '../../config/targets';
import type { TargetKindId } from '../../core/types';
import type { PathSpec } from '../../paths/flightPaths';
import { depthToScale, samplePath } from '../../paths/flightPaths';
import { makeFleePath } from '../../paths/pathGenerator';
import { VIEW } from '../../config/balance';
import { clamp, lerp } from '../../core/math';
import { Rng } from '../../core/rng';
import { birdAnimKey, birdTextureKey, DEAD_FRAME } from '../../art/birdFactory';
import type { Effects } from './Effects';

export interface TargetInit {
  def: TargetDef;
  spec: PathSpec;
  formationIndex?: number;
  formationOffset?: { dx: number; dy: number };
  seed: number;
}

export interface TargetHit {
  target: Target;
  kind: TargetKindId;
  point: { x: number; y: number };
  distanceRatio: number;
  perfect: boolean;
  damage: number;
  killed: boolean;
  armourBroken: boolean;
  decoy: boolean;
  hiddenInFog: boolean;
  speed: number;
  depth: number;
  scale: number;
  hovering: boolean;
}

export interface TargetUpdateContext {
  windX: number;
  fogDensity: number;
  timeSec: number;
}

export type TargetState = 'flying' | 'dying' | 'escaped' | 'gone';

export class Target {
  readonly def: TargetDef;
  readonly id: number;
  private scene: Phaser.Scene;
  private sprite: Phaser.GameObjects.Sprite;
  private spec: PathSpec;
  private rng: Rng;
  private t: number;
  private elapsedMs = 0;
  private hp: number;
  private armourStage: number;

  private stateValue: TargetState = 'flying';
  private flinch = 0;
  private fleeTriggered = false;
  private illusionPhase = 0;
  private depth = 0.5;
  private scaleValue = 1;
  private speed = 0;
  private hovering = false;
  private fallVy = 0;
  private fallVx = 0;
  private spin = 0;
  private fx: Effects;
  private lastNarration = 0;

  constructor(scene: Phaser.Scene, init: TargetInit, fx: Effects, id: number) {
    this.scene = scene;
    this.fx = fx;
    this.def = init.def;
    this.id = id;
    this.spec = init.spec;
    this.rng = new Rng(init.seed);
    this.t = 0;
    this.hp = init.def.hp;
    this.armourStage = init.def.armour ? init.def.hp - 1 : 0;

    const key = birdTextureKey(init.def, this.armourStage);
    this.sprite = scene.add.sprite(VIEW.width / 2, VIEW.height / 2, key, 0);
    this.sprite.setDepth(20);
    const anim = birdAnimKey(init.def, this.armourStage === 0 ? 'fly' : `fly${this.armourStage}`);
    if (scene.anims.exists(anim)) this.sprite.play(anim);
    if (init.formationOffset) {
      this.formationDx = init.formationOffset.dx;
      this.formationDy = init.formationOffset.dy;
    }
    this.applyPose(samplePath(this.spec, 0, { time: 0, windX: 0 }));
  }

  private formationDx = 0;
  private formationDy = 0;

  get state(): TargetState {
    return this.stateValue;
  }
  get alive(): boolean {
    return this.stateValue === 'flying';
  }
  get x(): number {
    return this.sprite.x;
  }
  get y(): number {
    return this.sprite.y;
  }
  get scale(): number {
    return this.scaleValue;
  }
  get currentDepth(): number {
    return this.depth;
  }
  get currentSpeed(): number {
    return this.speed;
  }
  get isHovering(): boolean {
    return this.hovering;
  }
  get worldRadius(): number {
    return this.def.hitboxRadius * this.scaleValue;
  }
  get remainingHp(): number {
    return this.hp;
  }

  private applyPose(sample: { x: number; y: number; angle: number; depth: number; speed: number; hovering: boolean }): void {
    this.depth = sample.depth;
    this.speed = sample.speed;
    this.hovering = sample.hovering;
    this.scaleValue = depthToScale(sample.depth, this.def.scaleRange[0], this.def.scaleRange[1]);
    const facingLeft = Math.cos(sample.angle) < 0;
    this.sprite.setPosition(sample.x + this.formationDx, sample.y + this.formationDy);
    this.sprite.setScale(this.scaleValue * (facingLeft ? -1 : 1), this.scaleValue);
    this.sprite.setDepth(Math.round(10 + (1 - sample.depth) * 20));
    if (this.stateValue === 'dying') return;
    this.sprite.rotation = facingLeft ? -sample.angle * 0.35 : sample.angle * 0.35;
  }

  update(dtMs: number, ctx: TargetUpdateContext): void {
    if (this.stateValue === 'gone') return;
    const dt = dtMs / 1000;

    if (this.stateValue === 'dying') {
      this.fallVy += 1500 * dt;
      this.sprite.y += this.fallVy * dt;
      this.sprite.x += this.fallVx * dt;
      this.spin += dt * 240 * (this.rng.chance(0.5) ? 1 : -1);
      this.sprite.rotation = Phaser.Math.DegToRad(this.spin);
      if (this.sprite.y > VIEW.bottom + 90) {
        this.sprite.setActive(false);
        this.sprite.setVisible(false);
        this.stateValue = 'gone';
        this.sprite.destroy();
      }
      return;
    }

    if (this.stateValue !== 'flying') return;

    this.elapsedMs += dtMs;
    const pathT = this.spec.duration > 0 ? this.elapsedMs / (this.spec.duration * 1000) : 1;
    this.t = clamp(pathT, 0, 1);
    const sample = samplePath(this.spec, this.t, { time: ctx.timeSec, windX: ctx.windX });
    this.applyPose(sample);

    // flinch eases back out
    if (this.flinch > 0) {
      this.flinch = Math.max(0, this.flinch - dt * 4);
      this.sprite.setScale(this.sprite.scaleX * (1 + this.flinch * 0.12), this.sprite.scaleY * (1 - this.flinch * 0.08));
    }

    // fog phases the ghost species in and out
    if (this.def.behaviour.phasesInFog) {
      const base = lerp(0.92, 0.34, clamp01(ctx.fogDensity));
      const pulse = 0.5 + 0.5 * Math.sin(ctx.timeSec * 1.6 + this.id);
      this.sprite.setAlpha(clamp(base + pulse * 0.18 * ctx.fogDensity, 0.22, 1));
    } else if (this.def.behaviour.illusion) {
      this.illusionPhase += dt;
      const blink = Math.sin(this.illusionPhase * 2.4 + this.id) > 0.75 ? 0.45 : 1;
      this.sprite.setAlpha(blink);
    }

    // lifespan escape
    if (this.def.lifespan > 0 && this.elapsedMs > this.def.lifespan * 1000) {
      this.escape();
      return;
    }
    if (this.t >= 1) this.escape();
  }

  /** hit test against the visible hitbox; returns null on a miss */
  testHit(worldX: number, worldY: number): Omit<TargetHit, 'damage' | 'killed' | 'armourBroken'> | null {
    if (this.stateValue !== 'flying') return null;
    const dx = worldX - this.sprite.x;
    const dy = worldY - this.sprite.y;
    const radius = this.worldRadius;
    const dist = Math.hypot(dx, dy);
    if (dist > radius) return null;
    const distanceRatio = clamp(dist / radius, 0, 1);
    return {
      target: this,
      kind: this.def.id,
      point: { x: worldX, y: worldY },
      distanceRatio,
      perfect: distanceRatio <= this.def.perfectRadiusRatio,
      decoy: this.def.behaviour.decoy === true,
      hiddenInFog: this.def.behaviour.phasesInFog === true && this.sprite.alpha < 0.62,
      speed: this.speed,
      depth: this.depth,
      scale: this.scaleValue,
      hovering: this.hovering,
    };
  }

  /** applies damage and returns the full hit description */
  applyDamage(hit: Omit<TargetHit, 'damage' | 'killed' | 'armourBroken'>, damage = 1): TargetHit {
    this.hp -= damage;
    this.flinch = 1;
    const hadArmour = this.armourStage > 0;
    if (hadArmour) this.armourStage = Math.max(0, this.armourStage - 1);
    const killed = this.hp <= 0;

    if (hadArmour) {
      const key = birdTextureKey(this.def, this.armourStage);
      if (this.scene.textures.exists(key)) {
        this.sprite.setTexture(key, this.sprite.frame.name);
        const anim = birdAnimKey(this.def, this.armourStage === 0 ? 'fly' : `fly${this.armourStage}`);
        if (this.scene.anims.exists(anim)) this.sprite.anims.play(anim, true);
      }
    }

    if (this.def.behaviour.decoy) {
      // a painted decoy tips over instead of being killed
      this.die({ silentFall: true, killed: false });
    } else if (killed) {
      this.die({ silentFall: false, killed: true });
    }

    return {
      ...hit,
      damage,
      killed: killed && !this.def.behaviour.decoy,
      armourBroken: hadArmour && this.armourStage === 0,
    };
  }

  private die(opts: { silentFall: boolean; killed: boolean }): void {
    this.stateValue = 'dying';
    this.fallVy = opts.killed ? this.rng.float(-120, -40) : 40;
    this.fallVx = this.rng.float(-70, 70);
    this.spin = 0;
    const key = this.sprite.texture.key;
    this.sprite.setTexture(key, String(DEAD_FRAME));
    this.fx.feathers(this.sprite.x, this.sprite.y, opts.killed ? 8 : 4, this.def.palette.wing);
    if (opts.killed) this.fx.ring(this.sprite.x, this.sprite.y, this.def.palette.accent, 0.5, 260);
    if (this.def.behaviour.decoy) {
      this.fx.puff(this.sprite.x, this.sprite.y, 'dust', 0.7);
    }
    this.sprite.setAlpha(1);
  }

  escape(): void {
    if (this.stateValue !== 'flying') return;
    this.stateValue = 'escaped';
    this.scene.tweens.add({
      targets: this.sprite,
      alpha: 0,
      scale: this.sprite.scaleX * 0.5,
      duration: 380,
      ease: 'Quad.In',
      onComplete: () => {
        this.stateValue = 'gone';
        this.sprite.destroy();
      },
    });
  }

  /** a near miss scares the target into a burst away from the shot */
  flee(fromX: number, fromY: number): void {
    if (this.def.behaviour.fleesOnMiss !== true || this.fleeTriggered || this.stateValue !== 'flying') return;
    this.fleeTriggered = true;
    const heading = Math.atan2(this.sprite.y - fromY, this.sprite.x - fromX);
    const speed = Math.max(this.def.speedRange[0], this.def.speedRange[1] * 1.15);
    this.spec = makeFleePath(this.sprite.x, this.sprite.y, heading, this.rng, speed);
    this.elapsedMs = 0;
    this.fx.puff(this.sprite.x, this.sprite.y + 8, 'dust', 0.5);
  }

  /** depth narration ("high"/"low") shown at most once per second per target */
  narrationKey(nowMs: number): string | null {
    if (this.def.behaviour.depthNarration !== true) return null;
    if (nowMs - this.lastNarration < 1400) return null;
    this.lastNarration = nowMs;
    return this.depth > 0.72 ? 'hud.depthFar' : this.depth < 0.28 ? 'hud.depthNear' : null;
  }

  setFlinch(value: number): void {
    this.flinch = clamp(value, 0, 1);
  }

  playDeathFrame(): void {
    const key = this.sprite.texture.key;
    this.sprite.setTexture(key, String(DEAD_FRAME));
  }

  position(): { x: number; y: number } {
    return { x: this.sprite.x, y: this.sprite.y };
  }

  distanceFrom(x: number, y: number): number {
    return Math.hypot(this.sprite.x - x, this.sprite.y - y);
  }

  private destroyed = false;

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.stateValue = 'gone';
    this.sprite.destroy();
  }
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
