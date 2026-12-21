/**
 * Boot: bakes all shared procedural textures with visible progress, then hands
 * over to the GameScene.
 */
import Phaser from 'phaser';
import type { GameServices } from '../services';
import { TextureFactory } from '../render/TextureFactory';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  create(): void {
    const services = this.registry.get('services') as GameServices;
    const factory = new TextureFactory(this, services.settings().quality);
    services.ui.emit('loadingProgress', { fraction: 0.02, label: 'loading.creatures' });
    void factory
      .buildCommon((p) =>
        services.ui.emit('loadingProgress', { fraction: 0.02 + p * 0.6, label: 'loading.creatures' }),
      )
      .then(() => {
        this.scene.start('game');
      })
      .catch((err: unknown) => {
        console.error('[boot] texture generation failed', err);
        this.scene.start('game');
      });
  }
}
