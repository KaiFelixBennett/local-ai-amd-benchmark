import Phaser from 'phaser';
import type { TargetTypeDef } from '../config/targetTypes';
import { BIRD_FRAMES, birdKey } from '../art/textures';
import { FlightPath } from './flight';
import { WORLD_H, WORLD_W } from '../art/backgrounds';

export interface TargetHitResult {
  offsetNorm: number;
  center: { x: number; y: number };
}

/** Ein fliegendes Ziel: Sprite + Flugbahn + Trefferlogik + Panzerung. */
export class Target {
  readonly sprite: Phaser.GameObjects.Sprite;
  private armorSprite: Phaser.GameObjects.Sprite | null = null;
  flight!: FlightPath;
  def!: TargetTypeDef;
  hp: number;
  armorLeft: number;
  alive = true;
  fleeing = false;
  spawnedAt: number;
  private animClock = 0;
  private hurtUntil = 0;
  active = false;
  /** Tiefenebene: 0 hinten … 3 vorne (beeinflusst Verdeckung + Punkte) */
  depthBand: number;

  constructor(container: Phaser.GameObjects.Container | Phaser.Scene) {
    const scene = container as Phaser.Scene;
    this.sprite = scene.add.sprite(0, 0, 'bird_flatterer_0');
    this.sprite.setVisible(false);
    this.hp = 1;
    this.armorLeft = 0;
    this.spawnedAt = 0;
    this.depthBand = 1;
  }

  spawn(
    scene: Phaser.Scene,
    def: TargetTypeDef,
    flight: FlightPath,
    worldNow: number,
    depthBand: number,
  ): void {
    this.def = def;
    this.flight = flight;
    this.hp = 1 + def.armor;
    this.armorLeft = def.armor;
    this.alive = true;
    this.active = true;
    this.fleeing = false;
    this.spawnedAt = worldNow;
    this.depthBand = depthBand;
    this.hurtUntil = 0;
    this.sprite.setTexture(birdKey(def.id, 0));
    this.sprite.setVisible(true);
    this.sprite.setAlpha(1);
    this.sprite.setScale(1);
    this.sprite.setTint(0xffffff);
    this.ensureArmor(scene);
  }

  private ensureArmor(scene: Phaser.Scene): void {
    if (this.armorLeft <= 0) {
      this.armorSprite?.setVisible(false);
      return;
    }
    if (!this.armorSprite) {
      this.armorSprite = scene.add.sprite(0, 0, `armor_${Math.min(2, this.armorLeft)}`);
    }
    this.armorSprite.setVisible(true);
    this.armorSprite.setTexture(`armor_${Math.min(2, this.armorLeft)}`);
  }

  /** Kreisförmige Hitbox; liefert Trefferinformation oder null. */
  hitTest(x: number, y: number): TargetHitResult | null {
    if (!this.alive || !this.active) return null;
    const r = this.currentHitRadius();
    const cx = this.sprite.x;
    const cy = this.sprite.y;
    const d = Math.hypot(x - cx, y - cy);
    if (d > r) return null;
    return { offsetNorm: r > 0 ? d / r : 0, center: { x: cx, y: cy } };
  }

  currentHitRadius(): number {
    return this.def.hitRadius * this.sprite.scaleX;
  }

  /**
   * Treffer verarbeiten. Gibt true zurück, wenn das Ziel dadurch stirbt.
   */
  takeHit(worldNow: number): boolean {
    if (this.armorLeft > 0) {
      this.armorLeft--;
      this.ensureArmorHit();
      this.hurtUntil = worldNow + 160;
      return false;
    }
    this.hp--;
    if (this.hp > 0) {
      this.hurtUntil = worldNow + 200;
      return false;
    }
    return true;
  }

  private ensureArmorHit(): void {
    if (this.armorSprite) {
      if (this.armorLeft > 0) {
        this.armorSprite.setTexture(`armor_${Math.min(2, this.armorLeft)}`);
      } else {
        this.armorSprite.setVisible(false);
      }
    }
  }

  flee(): void {
    this.flight.fleeBoost = 1.2;
    this.fleeing = true;
  }

  update(dtMs: number, windX: number, worldNow: number): void {
    if (!this.active) return;
    const st = this.flight.advance(dtMs, windX);
    this.sprite.setPosition(st.x, st.y);
    this.sprite.setScale(st.scale);
    this.sprite.angle = st.angle * (180 / Math.PI);
    this.sprite.setFlipX(this.flight.facing < 0);

    // Flügelschlag-Animation
    this.animClock += dtMs;
    const flapMs = 90 + (1 / Math.max(0.2, this.def.speed / 240)) * 40;
    const frame = this.hurtUntil > worldNow
      ? 'hurt'
      : Math.floor(this.animClock / flapMs) % BIRD_FRAMES;
    const key = frame === 'hurt' ? birdKey(this.def.id, 'hurt') : birdKey(this.def.id, frame as number);
    if (this.sprite.texture.key !== key) this.sprite.setTexture(key);

    if (this.hurtUntil > worldNow) {
      this.sprite.setTint(0xffd0d0);
    }

    // Nebelflüsterer & Mondflügel pulsieren in der Sichtbarkeit
    if (this.def.id === 'fogwhisper' || this.def.id === 'moonwing') {
      const a = 0.35 + 0.6 * Math.max(0, Math.sin(this.animClock / 900));
      this.sprite.setAlpha(Math.min(1, a));
    }
    if (this.def.id === 'goldbill') {
      this.sprite.setTint(0xffffff);
      this.sprite.setScale(st.scale * (1 + 0.03 * Math.sin(this.animClock / 160)));
    }

    if (this.armorSprite && this.armorSprite.visible) {
      this.armorSprite.setPosition(this.sprite.x, this.sprite.y);
      this.armorSprite.setScale(this.sprite.scaleX);
      this.armorSprite.setFlipX(this.sprite.flipX);
      this.armorSprite.angle = this.sprite.angle;
    }

    if (this.flight.done) this.despawn();
  }

  /** Zufälliger Abtrieb nach Fehlschuss in der Nähe */
  evadeIfNear(x: number, y: number, radius: number): void {
    if (!this.alive) return;
    const d = Math.hypot(this.sprite.x - x, this.sprite.y - y);
    if (d < radius && !this.fleeing) this.flee();
  }

  despawn(): void {
    if (!this.active) return;
    this.active = false;
    this.alive = false;
    this.sprite.setVisible(false);
    this.armorSprite?.setVisible(false);
  }

  /** für Verdeckung: Ziel hinter Vordergrund */
  applyLayering(fgDepth: number): void {
    this.sprite.setDepth(this.depthBand === 3 ? fgDepth + 1 : fgDepth - (4 - this.depthBand));
    if (this.armorSprite) this.armorSprite.setDepth(this.sprite.depth + 0.5);
  }

  outOfBounds(margin = 120): boolean {
    const { x, y } = this.sprite;
    return x < -margin || x > WORLD_W + margin || y < -margin || y > WORLD_H + margin;
  }

  /** Gibt alle Phaser-Objekte dieses Targets frei (für Pool-Abbau). */
  releaseSprites(): void {
    this.armorSprite?.destroy();
    this.armorSprite = null;
    this.sprite.destroy();
  }
}

/** Object-Pool für Targets – vermeidet GC-Druck über viele Runden. */
export class TargetPool {
  private pool: Target[] = [];
  constructor(private scene: Phaser.Scene, initial = 24) {
    for (let i = 0; i < initial; i++) this.pool.push(new Target(scene));
  }

  acquire(): Target {
    const t = this.pool.find((x) => !x.active);
    if (t) return t;
    const created = new Target(this.scene);
    this.pool.push(created);
    return created;
  }

  activeCount(): number {
    return this.pool.reduce((s, t) => s + (t.active ? 1 : 0), 0);
  }

  size(): number {
    return this.pool.length;
  }

  destroyAll(): void {
    for (const t of this.pool) t.releaseSprites();
    this.pool = [];
  }
}
