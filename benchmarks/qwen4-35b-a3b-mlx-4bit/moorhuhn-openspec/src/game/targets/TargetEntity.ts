import Phaser from 'phaser';
import { particleCount } from '../../core/accessibility/particles';
import type { SettingsStore } from '../../core/save/settings-store';
import { createRng, type Rng } from '../../core/rng/seeded-rng';
import type { TargetDefinition, TargetTypeId } from '../../core/targets/definitions';
import type { Path } from '../../core/targets/flight-path';
import { TargetEvents } from '../scenes/SceneKey';
import { ARMOR_PLATE_KEY, targetTextureKey, wingTextureKey } from './target-textures';

export interface TargetHitInfo {
  definitionId: TargetTypeId;
  destroyed: boolean;
  /** Armor plates remaining after this hit. */
  armorStage: number;
  x: number;
  y: number;
}

export interface TargetEntityOptions {
  scene: Phaser.Scene;
  definition: TargetDefinition;
  path: Path;
  depth: number;
  speed: number;
  depthTrack: (progress: number) => number;
  /** Seed for visual-only randomness (stumbles, jitter). */
  visualSeed: number;
  offset: { dx: number; dy: number };
  /** Horizontal event wind in px/s, applied on top of the flight path. */
  windX: number;
  /** Shared id of the formation group this entity spawned with. */
  spawnGroupId: number;
  onFinished: (entity: TargetEntity) => void;
}

const FLAP_BASE = 6;

/**
 * A flying target: follows its path, flaps, scales with depth, shows armor
 * stages, fog occlusion and humor reactions, and flees when told to.
 */
export class TargetEntity {
  readonly definition: TargetDefinition;
  readonly container: Phaser.GameObjects.Container;

  private readonly scene: Phaser.Scene;
  private readonly body: Phaser.GameObjects.Image;
  private readonly wing: Phaser.GameObjects.Image;
  private readonly plates: Phaser.GameObjects.Image[] = [];
  private readonly path: Path;
  private readonly depthTrack: (progress: number) => number;
  private readonly offset: { dx: number; dy: number };
  private readonly onFinished: (entity: TargetEntity) => void;
  private readonly speedValue: number;
  private readonly flapRate: number;
  private readonly visualRng: Rng;
  private readonly windX: number;

  /** Scene clock at spawn; used for reaction-time statistics. */
  readonly spawnedAtMs: number;
  /** Shared id of the formation group this entity spawned with. */
  readonly spawnGroupId: number;

  private progress = 0;
  private timeS = 0;
  private hits = 0;
  private escaping = false;
  private destroyed = false;
  private fleeVel = { x: 0, y: 0 };

  constructor(options: TargetEntityOptions) {
    const {
      scene,
      definition,
      path,
      depth,
      speed,
      depthTrack,
      visualSeed,
      offset,
      windX,
      spawnGroupId,
      onFinished,
    } = options;
    this.windX = windX;
    this.spawnGroupId = spawnGroupId;
    this.scene = scene;
    this.definition = definition;
    this.path = path;
    this.offset = offset;
    this.onFinished = onFinished;
    this.depthTrack = depthTrack;
    this.speedValue = speed;
    this.visualRng = createRng(visualSeed);
    this.spawnedAtMs = scene.time.now;
    this.flapRate = FLAP_BASE + speed / 60;

    this.wing = scene.add.image(0, 0, wingTextureKey(definition.id)).setOrigin(0, 0.5);
    this.body = scene.add.image(0, 0, targetTextureKey(definition.id));
    this.container = scene.add.container(path.sample(0).x, path.sample(0).y, [this.wing, this.body]);
    this.container.setDepth(50);

    const plateCount = Math.max(definition.maxHits - 1, 0);
    for (let i = 0; i < plateCount; i += 1) {
      const plate = scene.add.image(0, -6, ARMOR_PLATE_KEY).setScale(0.55 - i * 0.08);
      this.plates.push(plate);
      this.container.addAt(plate, this.container.length);
    }
    this.container.setScale(definition.size * depth);
    this.container.setAlpha(definition.id === 'nebelfluesterer' ? 0.4 : 1);
  }

  get isDestroyed(): boolean {
    return this.destroyed;
  }

  /** World-space hitbox radius: definition radius times current depth scale. */
  get hitRadius(): number {
    return this.definition.hitboxRadius * this.container.scale;
  }

  /** Current apparent depth scale (smaller = farther away). */
  get depthScale(): number {
    return this.container.scale / this.definition.size;
  }

  /** Current flight speed in px/s. */
  get speed(): number {
    return this.speedValue;
  }

  update(dtMs: number): void {
    if (this.destroyed) return;
    const dt = dtMs / 1000;
    this.timeS += dt;

    if (this.escaping) {
      this.container.x += this.fleeVel.x * dt;
      this.container.y += this.fleeVel.y * dt;
      this.container.rotation += dt * 2;
      const { width, height } = this.scene.scale;
      if (
        this.container.x < -120 ||
        this.container.x > width + 120 ||
        this.container.y < -120 ||
        this.container.y > height + 120
      ) {
        this.onFinished(this);
      }
      return;
    }

    this.progress += (this.speedValue * dt) / this.path.length;
    if (this.progress >= 1) {
      this.onFinished(this);
      return;
    }

    const z = this.depthTrack(this.progress);
    const p = this.path.sample(this.progress);
    const ahead = this.path.sample(Math.min(this.progress + 0.01, 1));
    const angle = Math.atan2(ahead.y - p.y, ahead.x - p.x);
    const facingLeft = Math.cos(angle) < 0;
    const scale = this.definition.size * z;

    this.container.setPosition(
      p.x + this.offset.dx * z + this.windX * this.timeS,
      p.y + this.offset.dy * z,
    );
    this.container.setScale(scale, scale);
    this.container.setRotation(facingLeft ? Math.PI - angle : angle);
    this.body.setFlipY(facingLeft);
    this.wing.setScale(1, 0.55 + 0.45 * Math.sin(this.timeS * this.flapRate));

    if (this.definition.id === 'nebelfluesterer') {
      const clear = Math.pow(Math.max(0, Math.sin(this.timeS * 2.6)), 2);
      this.container.setAlpha(0.3 + 0.7 * clear);
    }
  }

  /** Applies a hit; returns hit info, or null when already destroyed. */
  registerHit(): TargetHitInfo | null {
    if (this.destroyed) return null;
    this.hits += 1;
    const destroyed = this.hits >= this.definition.maxHits;
    const armorStage = Math.max(this.definition.maxHits - this.hits, 0);

    if (this.plates.length > 0) {
      const plate = this.plates.pop();
      plate?.destroy();
      this.body.setTint(0xffffff);
      this.scene.time.delayedCall(70, () => this.body.clearTint());
    }
    this.playHumor(this.definition.humor, destroyed);

    const info: TargetHitInfo = {
      definitionId: this.definition.id,
      destroyed,
      armorStage,
      x: this.container.x,
      y: this.container.y,
    };
    this.scene.events.emit(TargetEvents.Hit, info);

    if (destroyed) {
      this.destroyed = true;
      this.scene.events.emit(TargetEvents.Destroyed, {
        definitionId: this.definition.id,
        x: this.container.x,
        y: this.container.y,
      });
      this.scene.tweens.add({
        targets: this.container,
        alpha: 0,
        scale: this.container.scale * 0.6,
        duration: 180,
        onComplete: () => this.onFinished(this),
      });
    }
    return info;
  }

  /** Escape flight after a miss: leaves the path along a flee vector. */
  startEscape(): void {
    if (this.destroyed || this.escaping) return;
    const { width, height } = this.scene.scale;
    const awayX = this.container.x - width / 2;
    const awayY = this.container.y - height / 2;
    const len = Math.hypot(awayX, awayY) || 1;
    const boost = this.speedValue * 1.6;
    this.fleeVel = {
      x: (awayX / len) * boost,
      y: (awayY / len) * boost - this.speedValue * 0.5,
    };
    this.escaping = true;
  }

  destroy(): void {
    this.container.destroy();
  }

  private playHumor(humor: TargetDefinition['humor'], destroyed: boolean): void {
    const { body, wing, accent } = this.definition.palette;
    const burst = (tint: number, count: number): void => {
      const density = (this.scene.registry.get('settings') as SettingsStore)
        .settings.particleDensity;
      const n = particleCount(count, density);
      if (n === 0) return;
      const emitter = this.scene.add.particles(this.container.x, this.container.y, 'smoke', {
        speed: { min: 40, max: 140 },
        lifespan: 500,
        quantity: n,
        tint,
        scale: { start: 0.5, end: 0.1 },
        emitting: false,
      });
      emitter.setDepth(60);
      emitter.explode(n);
      this.scene.time.delayedCall(700, () => emitter.destroy());
    };
    switch (humor) {
      case 'feather-burst':
        burst(body, 8);
        break;
      case 'spin-out':
        this.scene.tweens.add({ targets: this.container, rotation: this.container.rotation + Math.PI * 4, duration: 400 });
        break;
      case 'loop-de-loop':
        this.scene.tweens.add({ targets: this.container, rotation: this.container.rotation + Math.PI * 2, duration: 500 });
        break;
      case 'armor-shatter':
        burst(accent, 12);
        break;
      case 'sparkle-burst':
        burst(accent, 14);
        this.body.setTint(0xfff3b0);
        break;
      case 'fog-vanish':
        this.scene.tweens.add({ targets: this.container, alpha: 0, duration: 250 });
        break;
      case 'honk-wobble':
        this.scene.tweens.add({
          targets: this.container,
          scaleX: this.container.scaleX * 1.35,
          scaleY: this.container.scaleY * 0.75,
          duration: 90,
          yoyo: true,
          repeat: 3,
        });
        break;
      case 'swarm-scatter':
        this.startEscape();
        break;
      case 'depth-dive':
        this.scene.tweens.add({
          targets: this.container,
          scale: this.container.scale * 0.4,
          y: this.container.y + 160,
          duration: 350,
          onComplete: () => this.startEscape(),
        });
        break;
      case 'wind-stumble':
        this.scene.tweens.add({
          targets: this.container,
          rotation: this.container.rotation + this.visualRng.range(-0.8, 0.8),
          duration: 220,
        });
        break;
      default:
        burst(wing, destroyed ? 10 : 6);
        break;
    }
  }
}