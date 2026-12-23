/**
 * Boot- und Menü-Szene. Die Menü-Szene zeigt einen lebendigen Hintergrund mit
 * dekorativen Vögeln, Nebel und Parallax hinter den HTML-Menüs.
 */
import Phaser from 'phaser';
import { registerTextures, birdTexture } from '../render/textures';
import { Backdrop } from '../render/background';
import { MAPS } from '../render/maps';
import { Rng } from '../core/rng';
import { TARGETS } from '../core/config';
import type { TargetId } from '../core/types';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  create(): void {
    registerTextures(this);
    this.scene.start('menu');
  }
}

type DecoBird = {
  sprite: Phaser.GameObjects.Sprite;
  speed: number;
  baseY: number;
  amp: number;
  phase: number;
  hz: number;
};

const DECO_KINDS: TargetId[] = [
  'moorflatter',
  'swiftfeather',
  'corkscrew',
  'flockling',
  'goldbeak',
  'curvesailer',
];

export class MenuScene extends Phaser.Scene {
  private backdrop: Backdrop | null = null;
  private birds: DecoBird[] = [];
  private rng = new Rng(4242);
  private quality: 'low' | 'medium' | 'high' = 'high';

  constructor() {
    super('menu');
  }

  init(data: { quality?: 'low' | 'medium' | 'high' }): void {
    this.quality = data.quality ?? 'high';
  }

  create(): void {
    const map = MAPS.mistmoor;
    this.backdrop = new Backdrop(this, map, this.quality);
    this.backdrop.setFog(0.35);
    for (let i = 0; i < 7; i++) this.spawnBird(true);
    this.time.addEvent({
      delay: 2200,
      loop: true,
      callback: () => {
        this.maintainBirds();
      },
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.cleanup();
    });
  }

  private spawnBird(anywhere: boolean): void {
    const kind = this.rng.pick(DECO_KINDS);
    const def = TARGETS[kind];
    const depth = this.rng.range(0.55, 1.1);
    const dir = this.rng.chance(0.5) ? 1 : -1;
    const x = anywhere ? this.rng.range(-100, 2020) : dir > 0 ? -150 : 2070;
    const y = this.rng.range(120, 620);
    const sprite = this.add
      .sprite(x, y, birdTexture(kind))
      .setDepth(100 + Math.round(depth * 60))
      .setScale(1.15 * def.size * depth);
    sprite.flipX = dir < 0;
    this.birds.push({
      sprite,
      speed: this.rng.range(90, 220) * dir * depth,
      baseY: y,
      amp: this.rng.range(20, 70),
      phase: this.rng.range(0, Math.PI * 2),
      hz: def.wingHz,
    });
  }

  private maintainBirds(): void {
    if (this.birds.length < 9) this.spawnBird(false);
  }

  override update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    const p = this.input.activePointer;
    if (this.backdrop) this.backdrop.update(delta, p.worldX, p.worldY);
    for (let i = this.birds.length - 1; i >= 0; i--) {
      const b = this.birds[i];
      if (!b) continue;
      b.phase += dt * b.hz * 4;
      b.sprite.x += b.speed * dt;
      b.sprite.y = b.baseY + Math.sin(b.phase * 0.5) * b.amp;
      b.sprite.setFrame(Math.floor(b.phase) % 4);
      b.sprite.setRotation(Math.cos(b.phase * 0.5) * 0.12);
      if (b.sprite.x < -260 || b.sprite.x > 2180) {
        b.sprite.destroy();
        this.birds.splice(i, 1);
      }
    }
  }

  private cleanup(): void {
    for (const b of this.birds) b.sprite.destroy();
    this.birds = [];
    this.backdrop?.destroy();
    this.backdrop = null;
  }
}
