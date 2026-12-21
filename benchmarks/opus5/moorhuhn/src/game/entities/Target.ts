/**
 * A pooled flying target. Pure path sampling drives the position; this class adds
 * wind, fleeing, depth scaling, occlusion depth, hit testing and cartoon reactions.
 */
import type Phaser from 'phaser';
import { TARGETS, type TargetConfig } from '../config/targets';
import { DEPTH, VIEW_H, WORLD_W } from '../config/world';
import { clamp, ellipseDistance, lerp } from '../core/math';
import { createSamplePoint, samplePath, type PathSpec } from '../paths/trajectory';
import type { SpawnOrder } from '../systems/spawnDirector';
import type { TargetTypeId } from '../types';
import { animKey, frameName, texKey } from '../render/TextureFactory';

export type TargetState = 'inactive' | 'alive' | 'fleeing' | 'reacting' | 'falling';

export interface TargetHitTest {
  /** Normalised distance inside the enlarged hitbox (<=1 is a hit). */
  distance: number;
  /** Precision 0 (centre) .. 1 (edge) of the real hitbox. */
  precision: number;
  perfect: boolean;
}

let uidCounter = 1;

export class Target {
  readonly sprite: Phaser.GameObjects.Sprite;
  uid = 0;
  type: TargetTypeId = 'moorflatterer';
  cfg: TargetConfig = TARGETS.moorflatterer;
  state: TargetState = 'inactive';
  variant = 0;
  hp = 1;
  groupId = 0;
  groupSize = 1;
  scripted = false;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  depthValue = 0.3;
  scale = 1;
  alphaFactor = 1;
  speed = 0;
  /** Seconds since spawn (world time). */
  age = 0;
  /** Round time when the target first became visible on screen (for reaction time). */
  firstSeenAt: number | null = null;
  /** Speed multiplier from spores / dizzy effects. */
  slow = 1;
  slowTimer = 0;
  revealTimer = 0;
  private path: PathSpec | null = null;
  private readonly sample = createSamplePoint();
  private windOffset = 0;
  private fleeTimer = 0;
  private reactTimer = 0;
  private spin = 0;
  private flip = false;
  private grounded = false;
  private lastVoiceAt = -10;

  constructor(scene: Phaser.Scene) {
    this.sprite = scene.add.sprite(-500, -500, texKey.creature('moorflatterer'), frameName('fly', 0, 0));
    this.sprite.setVisible(false).setActive(false);
  }

  get alive(): boolean {
    return this.state === 'alive' || this.state === 'fleeing';
  }

  get hittable(): boolean {
    return this.alive && this.alphaFactor >= 0.3;
  }

  spawn(order: SpawnOrder): void {
    this.uid = uidCounter++;
    this.type = order.type;
    this.cfg = TARGETS[order.type];
    this.variant = order.variant;
    this.hp = this.cfg.hp;
    this.groupId = order.groupId;
    this.groupSize = order.groupSize;
    this.scripted = order.scripted;
    this.path = order.path;
    this.speed = order.speed;
    this.age = 0;
    this.windOffset = 0;
    this.fleeTimer = 0;
    this.reactTimer = 0;
    this.spin = 0;
    this.slow = 1;
    this.slowTimer = 0;
    this.revealTimer = 0;
    this.firstSeenAt = null;
    this.alphaFactor = 1;
    this.state = 'alive';
    this.grounded = false;
    samplePath(order.path, 0, this.sample);
    this.x = this.sample.x;
    this.y = this.sample.y;
    this.vx = order.path.x1 >= order.path.x0 ? order.speed : -order.speed;
    this.vy = 0;
    this.depthValue = this.sample.depth;
    this.flip = this.vx < 0;
    const key = texKey.creature(this.type);
    this.sprite
      .setTexture(key, frameName('fly', this.variant, 0))
      .setVisible(true)
      .setActive(true)
      .setAlpha(1)
      .setRotation(0)
      .clearTint();
    this.sprite.play({
      key: animKey(key, 'fly', this.variant),
      startFrame: Math.floor(Math.random() * this.cfg.art.flyFrames),
    });
    this.applyTransform();
  }

  deactivate(): void {
    this.state = 'inactive';
    this.path = null;
    this.sprite.stop();
    this.sprite.setVisible(false).setActive(false).setPosition(-500, -500);
  }

  private applyTransform(): void {
    this.scale = lerp(1.12, 0.42, clamp(this.depthValue, 0, 1));
    this.sprite.setPosition(this.x, this.y);
    this.sprite.setScale(this.flip ? -this.scale : this.scale, this.scale);
    const d = this.depthValue;
    this.sprite.setDepth(
      (d > 0.62 ? DEPTH.targetsFar : d > 0.32 ? DEPTH.targetsMid : DEPTH.targetsNear) + (1 - d),
    );
  }

  /** Voice throttle helper. */
  canVoice(time: number, gap = 1.2): boolean {
    if (time - this.lastVoiceAt < gap) return false;
    this.lastVoiceAt = time;
    return true;
  }

  /**
   * Advance the target. Returns false when it left the world and can be recycled.
   */
  update(dt: number, wind: number): boolean {
    if (this.state === 'inactive' || !this.path) return false;
    this.age += dt;
    const prevX = this.x;
    const prevY = this.y;

    if (this.slowTimer > 0) {
      this.slowTimer -= dt;
      if (this.slowTimer <= 0) this.slow = 1;
    }
    if (this.revealTimer > 0) this.revealTimer -= dt;

    switch (this.state) {
      case 'alive': {
        // Slow effects stretch the path clock.
        const pathDt = dt * this.slow;
        this.pathClock += pathDt;
        const running = samplePath(this.path, this.pathClock, this.sample);
        this.windOffset += wind * this.cfg.windFactor * dt * (this.grounded ? 0 : 1);
        this.x = this.sample.x + this.windOffset;
        this.y = this.sample.y;
        this.depthValue = this.sample.depth;
        this.grounded = this.sample.grounded;
        let alpha = this.sample.alpha;
        const vis = this.cfg.visibilityCycle;
        if (vis && this.revealTimer <= 0) {
          const phase = (((this.age / vis.periodSec) % 1) + 1) % 1;
          const visible = phase < vis.visibleFraction;
          const edge = Math.min(phase / 0.12, (vis.visibleFraction - phase) / 0.12, 1);
          alpha *= visible ? Math.max(vis.minAlpha, edge) : vis.minAlpha + 0.12 * Math.sin(this.age * 5) ** 2;
        }
        this.alphaFactor = clamp(alpha, 0, 1);
        this.sprite.setAlpha(this.alphaFactor);
        if (!running) return false;
        break;
      }
      case 'fleeing': {
        this.fleeTimer -= dt;
        this.vy -= 380 * dt;
        this.x += this.vx * dt + wind * this.cfg.windFactor * dt;
        this.y += this.vy * dt;
        this.alphaFactor = 1;
        this.sprite.setAlpha(1);
        if (this.y < -220 || this.x < -300 || this.x > WORLD_W + 300) return false;
        break;
      }
      case 'reacting': {
        this.reactTimer -= dt;
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.vx *= 1 - 2.5 * dt;
        this.vy *= 1 - 2.5 * dt;
        this.sprite.rotation += this.spin * dt;
        if (this.reactTimer <= 0) return false;
        this.sprite.setPosition(this.x, this.y);
        return true;
      }
      case 'falling': {
        this.vy += 1500 * dt;
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.sprite.rotation += this.spin * dt;
        this.sprite.setPosition(this.x, this.y);
        if (this.y > VIEW_H + 200) return false;
        return true;
      }
    }

    if (dt > 0) {
      const nvx = (this.x - prevX) / dt;
      const nvy = (this.y - prevY) / dt;
      this.vx = lerp(this.vx, nvx, 0.35);
      this.vy = lerp(this.vy, nvy, 0.35);
    }
    if (Math.abs(this.vx) > 12) this.flip = this.vx < 0;
    // Bank into curves.
    const bank = clamp(this.vy / Math.max(120, Math.abs(this.vx) + 120), -0.6, 0.6) * 0.5;
    this.sprite.rotation = this.flip ? -bank : bank;
    if (this.type === 'kurvensegler' || this.type === 'bonusballon') this.sprite.rotation *= 0.4;
    this.applyTransform();
    if (this.grounded !== this.sprite.anims.currentAnim?.key.includes(':perch:')) {
      const key = texKey.creature(this.type);
      if (this.cfg.art.perchFrames > 0) {
        this.sprite.play(animKey(key, this.grounded ? 'perch' : 'fly', this.variant), true);
      }
    }
    return true;
  }

  private pathClock = 0;

  /** Reset path clock on spawn (kept separate for readability). */
  resetClock(): void {
    this.pathClock = 0;
  }

  hitTest(wx: number, wy: number, shotRadius: number, out: TargetHitTest): boolean {
    if (!this.hittable) return false;
    const hb = this.cfg.hitbox;
    const s = this.scale;
    const cx = this.x + hb.offsetX * s * (this.flip ? -1 : 1);
    const cy = this.y + hb.offsetY * s;
    const rx = hb.rx * s;
    const ry = hb.ry * s;
    // Cheap AABB reject first.
    if (Math.abs(wx - cx) > rx + shotRadius || Math.abs(wy - cy) > ry + shotRadius) return false;
    const enlarged = ellipseDistance(wx, wy, cx, cy, rx + shotRadius, ry + shotRadius);
    if (enlarged > 1) return false;
    const raw = ellipseDistance(wx, wy, cx, cy, rx, ry);
    out.distance = enlarged;
    out.precision = clamp(raw, 0, 1);
    out.perfect = raw <= hb.perfectRatio;
    return true;
  }

  /** Average on-screen hitbox radius. */
  get size(): number {
    return ((this.cfg.hitbox.rx + this.cfg.hitbox.ry) / 2) * this.scale;
  }

  get currentSpeed(): number {
    return Math.sqrt(this.vx * this.vx + this.vy * this.vy);
  }

  /** Hitbox centre in world coordinates. */
  get centerX(): number {
    return this.x + this.cfg.hitbox.offsetX * this.scale * (this.flip ? -1 : 1);
  }

  get centerY(): number {
    return this.y + this.cfg.hitbox.offsetY * this.scale;
  }

  /** Apply one point of damage; returns whether it died and whether armour broke. */
  damage(): { killed: boolean; armorHit: boolean } {
    this.hp -= 1;
    if (this.hp <= 0) return { killed: true, armorHit: false };
    // Armour stage: switch to the next variant.
    const stage = this.cfg.hp - this.hp;
    this.variant = Math.min(this.cfg.art.variants - 1, stage);
    const key = texKey.creature(this.type);
    this.sprite.play(animKey(key, 'fly', this.variant), true);
    return { killed: false, armorHit: true };
  }

  startFlee(fromX: number): void {
    if (this.state !== 'alive') return;
    this.state = 'fleeing';
    const dir = this.x >= fromX ? 1 : -1;
    this.vx = dir * Math.max(260, this.speed) * this.cfg.fleeSpeedMultiplier;
    this.vy = -260 - Math.random() * 180;
    this.flip = dir < 0;
    this.fleeTimer = 3;
    this.sprite.anims.timeScale = 1.8;
  }

  /** Cartoon knock-out: spin and fall out of the sky. */
  fall(pushX: number, spin: number): void {
    this.state = 'falling';
    this.vx = pushX;
    this.vy = -320 - Math.random() * 120;
    this.spin = spin;
    this.sprite.anims.timeScale = 1;
    const key = texKey.creature(this.type);
    this.sprite.play(animKey(key, 'hit', Math.min(this.variant, this.cfg.art.variants - 1)));
    this.sprite.setAlpha(1);
  }

  /** Reaction without falling (mist puff, blink, balloon pop, prank). */
  react(seconds: number, vx: number, vy: number, spin: number, pose: 'hit' | 'fly' = 'hit'): void {
    this.state = 'reacting';
    this.reactTimer = seconds;
    this.vx = vx;
    this.vy = vy;
    this.spin = spin;
    const key = texKey.creature(this.type);
    this.sprite.play(animKey(key, pose, Math.min(this.variant, this.cfg.art.variants - 1)), true);
  }

  applySlow(factor: number, seconds: number): void {
    this.slow = Math.min(this.slow, factor);
    this.slowTimer = Math.max(this.slowTimer, seconds);
  }

  reveal(seconds: number): void {
    this.revealTimer = Math.max(this.revealTimer, seconds);
  }

  get facingLeft(): boolean {
    return this.flip;
  }
}
