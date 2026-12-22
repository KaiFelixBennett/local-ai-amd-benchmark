import Phaser from 'phaser';
import { ensureArtTextures } from '../art/generate';
import { MAP_CONFIGS, type MapId } from '../../config/maps';

export interface BootSceneData {
  mapId?: MapId;
}

/**
 * Erzeugt einmalig alle prozeduralen Canvas-Texturen und startet danach
 * die Attract-Szene hinter dem Splash-Overlay.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  create(data?: BootSceneData): void {
    ensureArtTextures(this);
    const mapId = data?.mapId && MAP_CONFIGS[data.mapId] ? data.mapId : 'nebelmoor';
    this.scene.start('MenuScene', { mapId });
  }
}
