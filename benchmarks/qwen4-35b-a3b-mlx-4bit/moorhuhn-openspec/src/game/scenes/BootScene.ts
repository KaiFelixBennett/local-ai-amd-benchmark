import Phaser from 'phaser';
import { generateTargetTextures } from '../targets/target-textures';
import { generateMiniBossTextures } from '../miniboss/miniboss-textures';
import { SceneKey } from './SceneKey';

const CROSSHAIR_SIZE = 48;

/**
 * Generates all procedural textures (no external assets) and starts the menu
 * flow. Runs exactly once per game load.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: SceneKey.Boot });
  }

  create(): void {
    this.generateCrosshairTexture();
    this.generateCosmeticCrosshairs();
    this.generateMuzzleFlashTexture();
    this.generateSmokeTexture();
    generateTargetTextures(this);
    generateMiniBossTextures(this);
    this.scene.start(SceneKey.Menu);
  }

  /**
   * Cosmetic crosshair skins as near-white textures so the settings tint
   * (`crosshairColor`) multiplies cleanly onto them.
   */
  private generateCosmeticCrosshairs(): void {
    const size = CROSSHAIR_SIZE;
    const c = size / 2;

    // Ring: plain outline with a center dot.
    let g = this.make.graphics({ x: 0, y: 0 });
    g.lineStyle(3, 0xffffff, 1);
    g.strokeCircle(c, c, c - 4);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(c, c, 2.5);
    g.generateTexture('crosshair-ring', size, size);
    g.destroy();

    // Dot: single filled circle.
    g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xffffff, 1);
    g.fillCircle(c, c, c * 0.35);
    g.generateTexture('crosshair-dot', size, size);
    g.destroy();

    // Feather: shaft with a simple vane silhouette.
    g = this.make.graphics({ x: 0, y: 0 });
    g.lineStyle(3, 0xffffff, 1);
    g.lineBetween(c, c - 20, c, c + 20);
    g.fillStyle(0xffffff, 0.9);
    g.fillEllipse(c - 6, c - 6, 10, 22);
    g.fillEllipse(c + 6, c + 2, 10, 22);
    g.generateTexture('crosshair-feather', size, size);
    g.destroy();
  }

  private generateMuzzleFlashTexture(): void {
    const c = 32;
    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xffe9a8, 1);
    g.fillCircle(c, c, 9);
    // Four spikes
    g.fillTriangle(c, c - 30, c - 6, c - 6, c + 6, c - 6);
    g.fillTriangle(c, c + 30, c - 6, c + 6, c + 6, c + 6);
    g.fillTriangle(c - 30, c, c - 6, c - 6, c - 6, c + 6);
    g.fillTriangle(c + 30, c, c + 6, c - 6, c + 6, c + 6);
    g.fillStyle(0xfff8e0, 1);
    g.fillCircle(c, c, 5);
    g.generateTexture('muzzle-flash', 64, 64);
    g.destroy();
  }

  private generateSmokeTexture(): void {
    const g = this.make.graphics({ x: 0, y: 0 });
    for (let r = 16; r > 0; r -= 4) {
      g.fillStyle(0xd8d8d8, 0.1);
      g.fillCircle(16, 16, r);
    }
    g.generateTexture('smoke', 32, 32);
    g.destroy();
  }

  private generateCrosshairTexture(): void {
    const c = CROSSHAIR_SIZE / 2;
    // `make` does not add the graphics object to the display list.
    const g = this.make.graphics({ x: 0, y: 0 });

    // Outer ring
    g.lineStyle(3, 0xf5e9c8, 1);
    g.strokeCircle(c, c, c - 4);

    // Cross lines with a gap in the middle
    const gap = 7;
    const arm = 9;
    g.lineStyle(3, 0xf5e9c8, 1);
    g.lineBetween(c, c - gap - arm, c, c - gap);
    g.lineBetween(c, c + gap, c, c + gap + arm);
    g.lineBetween(c - gap - arm, c, c - gap, c);
    g.lineBetween(c + gap, c, c + gap + arm, c);

    // Center dot
    g.fillStyle(0xe4572e, 1);
    g.fillCircle(c, c, 2.5);

    g.generateTexture('crosshair', CROSSHAIR_SIZE, CROSSHAIR_SIZE);
    g.destroy();
  }
}