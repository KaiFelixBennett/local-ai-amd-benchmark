/** Generates every procedural texture once, then hands over to the attract scene. */

import Phaser from 'phaser';
import { MAPS, MAP_IDS } from '../../config/maps';
import type { MapId } from '../../core/types';
import { createArtPalette } from '../../art/palette';
import { buildUiTextures } from '../../art/uiFactory';
import { buildBirdTextures } from '../../art/birdFactory';
import { buildBossTextures } from '../../art/birdFactory';
import { buildBackdropTextures, buildEnvTextures, propColorsFor } from '../../art/envFactory';
import { buildMapTextures, buildWeatherTextures } from '../../art/mapFactory';
import { buildCrosshair } from '../../art/uiFactory';
import { CROSSHAIRS } from '../../config/cosmetics';
import type { GameContext } from '../gameContext';

export interface AssetReport {
  textures: number;
  animations: number;
  ms: number;
}

export class BootScene extends Phaser.Scene {
  static lastReport: AssetReport = { textures: 0, animations: 0, ms: 0 };

  constructor(private ctx: GameContext) {
    super('boot');
  }

  create(): void {
    const started = performance.now();
    const stats = { textures: 0, animations: 0 };
    const palette = createArtPalette(this.ctx.settings.colorblind);

    buildUiTextures(this, palette, stats);
    buildWeatherTextures(this, stats);
    buildBirdTextures(this, palette, stats);
    buildBossTextures(this, palette, stats);

    for (const mapId of MAP_IDS) {
      buildMapTextures(this, MAPS[mapId], palette, stats);
      buildBackdropTextures(this, mapId, palette, stats);
      buildEnvTextures(this, palette, propColorsFor(mapId), stats);
    }

    // pre-build the equipped crosshair so the first frame of a round is clean
    const shape = CROSSHAIRS.find((c) => c.id === this.ctx.settings.crosshairStyle)?.shape ?? 'ring';
    buildCrosshair(this, shape, this.ctx.settings.crosshairColor, this.ctx.settings.crosshairSize, palette);

    BootScene.lastReport = { textures: stats.textures, animations: stats.animations, ms: performance.now() - started };
    this.scene.start('attract');
  }

  attractMap(): MapId {
    return this.ctx.session.map;
  }
}
