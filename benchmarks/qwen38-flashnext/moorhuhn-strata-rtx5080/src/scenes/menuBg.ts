import Phaser from 'phaser';
import { WORLD_H, WORLD_W } from '../art/backgrounds';
import { buildAllSharedTextures, birdKey } from '../art/textures';
import { Rng } from '../core/rng';
import { getApp } from '../game/appContext';

export const SCENE_MENU_BG = 'menu-bg';

interface DriftLayer {
  img: Phaser.GameObjects.Image;
  baseX: number;
  factor: number;
}

const BIRD_IDS = ['flatterer', 'quickfeather', 'glider', 'reedpiper'] as const;

/**
 * Animierter Moor-Panorama-Hintergrund hinter dem DOM-Menü:
 * sanft driftende Ebenen, vereinzelt fliegende Vögel, Glühwürmchen.
 */
export class MenuBgScene extends Phaser.Scene {
  private layers: DriftLayer[] = [];
  private swayT = 0;
  private rng = new Rng(0x5eed1);
  private birdCount = 0;

  constructor() {
    super(SCENE_MENU_BG);
  }

  create(): void {
    buildAllSharedTextures(this.textures);

    const sky = this.add.image(0, 0, 'map_moor_sky').setOrigin(0).setDepth(0);
    sky.setDisplaySize(WORLD_W * 1.04, WORLD_H * 1.04);
    sky.setPosition(-WORLD_W * 0.02, -WORLD_H * 0.02);

    const far = this.add.image(0, WORLD_H - 420, 'map_moor_far').setOrigin(0).setDepth(0.4);
    far.setDisplaySize(WORLD_W * 1.03, 420);
    const near = this.add.image(0, WORLD_H - 380, 'map_moor_near').setOrigin(0).setDepth(1);
    near.setDisplaySize(WORLD_W * 1.05, 380);
    this.add.image(0, WORLD_H - 220, 'map_moor_ground').setOrigin(0).setDepth(1.8);
    const fg = this.add.image(0, WORLD_H - 300, 'map_moor_fg').setOrigin(0).setDepth(4.5);
    fg.setDisplaySize(WORLD_W * 1.06, 300);

    for (const img of [sky, far, near, fg]) {
      this.layers.push({ img, baseX: img.x, factor: 4 + (img.depth as number) * 6 });
    }

    // Glühwürmchen
    const flies = this.add.particles(0, 0, 'fx_firefly', {
      x: { min: 60, max: WORLD_W - 60 },
      y: { min: WORLD_H * 0.5, max: WORLD_H - 70 },
      speedX: { min: -8, max: 8 },
      speedY: { min: -12, max: 12 },
      lifespan: { min: 2600, max: 5400 },
      alpha: { start: 0.85, end: 0 },
      scale: { min: 0.35, max: 0.8 },
      frequency: 850,
      quantity: 2,
    });
    flies.setDepth(5.6);

    // vereinzelt ziehende Vögel
    this.time.addEvent({
      delay: 3200,
      loop: true,
      callback: () => this.spawnBird(),
    });
    this.spawnBird();

    this.events.once('shutdown', () => {
      this.layers = [];
    });
  }

  private spawnBird(): void {
    if (this.birdCount >= 4) return;
    const reduced = getApp().save.data_.settings.reducedMotion;
    if (reduced) return;
    const id = this.rng.pick([...BIRD_IDS]);
    const dir = this.rng.chance(0.5) ? 1 : -1;
    const x0 = dir === 1 ? -90 : WORLD_W + 90;
    const y0 = this.rng.range(WORLD_H * 0.12, WORLD_H * 0.42);
    const spr = this.add
      .image(x0, y0, birdKey(id, 0))
      .setDepth(2.2)
      .setFlipX(dir === -1);
    const dur = this.rng.range(9000, 16000);
    this.birdCount++;
    spr.setAlpha(0.9);
    this.tweens.add({
      targets: spr,
      x: dir === 1 ? WORLD_W + 90 : -90,
      duration: dur,
      ease: 'linear',
      onComplete: () => {
        spr.destroy();
        this.birdCount--;
      },
    });
    this.tweens.add({
      targets: spr,
      y: y0 + this.rng.range(-26, 26),
      duration: this.rng.range(1300, 2300),
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
    });
  }

  override update(_time: number, delta: number): void {
    const reduced = getApp().save.data_.settings.reducedMotion;
    if (!reduced) this.swayT += delta;
    const s = Math.sin(this.swayT * 0.00035);
    for (const l of this.layers) {
      l.img.x = l.baseX + s * l.factor;
    }
  }
}
