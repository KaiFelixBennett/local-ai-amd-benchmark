import Phaser from 'phaser';
import { genBirdTexture } from '../core/assets';
import { genAllPropTextures, genBackgroundTextures } from '../core/atlas';
import { TARGETS } from '../config/targets';
import { MAPS } from '../config/maps';
import { STATE } from '../core/state';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    this.registry.destroy();
    this.registry.merge({});
    // generate bird textures for all target types
    for (const cfg of Object.values(TARGETS)) {
      const params = {
        key: cfg.textureKey,
        w: Math.round(96 * Math.max(1, cfg.size)),
        h: Math.round(96 * Math.max(1, cfg.size)),
        body: cfg.color,
        belly: cfg.accent,
        wing: cfg.color,
        beak: cfg.id === 'goldschnabel' ? 0xffd75e : 0xe0a24a,
        silhouette: cfg.silhouette,
        armor: cfg.silhouette === 'armored' || cfg.silhouette === 'large',
        shimmer: cfg.id === 'goldschnabel' || cfg.silhouette === 'large',
        ghostAlpha: cfg.silhouette === 'ghost' ? 0.75 : 1,
        eyeColor: 0x101014,
        extraFrames: cfg.silhouette === 'ghost' ? 2 : 0,
      };
      genBirdTexture(this, params);
    }
    genAllPropTextures(this);
    for (const map of Object.values(MAPS)) genBackgroundTextures(this, map);

    // hand off to menu
    this.scene.start('Menu');
    void STATE;
  }
}
