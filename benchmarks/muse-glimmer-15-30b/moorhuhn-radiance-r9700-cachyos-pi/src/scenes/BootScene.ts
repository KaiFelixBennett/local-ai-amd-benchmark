import Phaser from 'phaser';
import { generateAllTextures } from '../textures';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  create(): void {
    try {
      generateAllTextures(this);
    } catch {
      // Texture generation failure must not block the game.
    }
    this.scene.start('MenuScene');
  }
}