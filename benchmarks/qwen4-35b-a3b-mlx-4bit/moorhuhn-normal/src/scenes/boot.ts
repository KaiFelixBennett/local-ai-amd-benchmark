import Phaser from 'phaser';
import { buildAllTextures } from '../textures';

/**
 * Boot scene: generates every procedural texture (birds, props, backgrounds,
 * FX, gun) once, then hands over to the menu backdrop. Runs before any
 * other scene so no texture is ever missing.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  create(): void {
    buildAllTextures(this);
    this.scene.start('backdrop');
  }
}