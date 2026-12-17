/**
 * Shared backdrop builder: sky + parallax layer tiles + foreground strip.
 * Used by the menu backdrop and the game scene so both look identical.
 */

import { MAPS, type MapId } from "../config/maps";

export interface BackdropHandle {
  layers: Phaser.GameObjects.TileSprite[];
  foreground: Phaser.GameObjects.TileSprite | null;
  update(dt: number, windSpeed: number): void;
  setTint(tint: number | null): void;
  destroy(): void;
}

const LAYER_Y: Record<string, number> = {
  hills: 330,
  trees: 360,
  reeds: 560,
  water: 590,
  cliffs: 400,
  lighthouse: 400,
  ruins: 430,
  glowplants: 600,
  moon: 150,
};

const LAYER_DEPTH: Record<string, number> = {
  moon: -5,
  hills: -4,
  cliffs: -3,
  lighthouse: -3,
  ruins: -2,
  trees: -1,
  reeds: 1,
  water: 0,
  glowplants: 2,
};

export function buildBackdrop(scene: Phaser.Scene, mapId: MapId): BackdropHandle {
  const map = MAPS[mapId];
  const W = scene.scale.width;
  const H = scene.scale.height;

  const sky = scene.add.image(W / 2, H / 2, `sky_${mapId}`).setDepth(-10);
  sky.setDisplaySize(W, H);

  const layers: Phaser.GameObjects.TileSprite[] = [];
  for (const layer of map.layers) {
    if (layer.kind === "moon") {
      const moon = scene.add.image(W * 0.72, 150, "layer_moon").setDepth(-5);
      moon.setScale(0.9);
      continue;
    }
    const key = `layer_${mapId}_${layer.kind}`;
    const h = scene.textures.get(key).getSourceImage().height;
    const y = (LAYER_Y[layer.kind] ?? 400) + h / 2 - 40;
    const tile = scene.add
      .tileSprite(W / 2, y, W + 40, h, key)
      .setDepth(LAYER_DEPTH[layer.kind] ?? 0);
    layers.push(tile);
  }

  // Foreground strip: dark reed silhouettes along the bottom.
  let foreground: Phaser.GameObjects.TileSprite | null = null;
  if (scene.textures.exists(`layer_${mapId}_reeds`)) {
    foreground = scene.add
      .tileSprite(W / 2, H - 30, W + 40, 120, `layer_${mapId}_reeds`)
      .setDepth(30)
      .setAlpha(0.9);
    foreground.setTint(0x1a1410);
  } else {
    const g = scene.add.graphics().setDepth(30);
    g.fillStyle(0x14100c, 0.9);
    g.fillEllipse(W * 0.12, H + 10, 340, 130);
    g.fillEllipse(W * 0.9, H + 16, 380, 150);
    foreground = null;
  }

  // Vignette for focus + depth.
  const vignette = scene.add.graphics().setDepth(35);
  vignette.fillStyle(0x000000, 0.22);
  vignette.fillRect(0, 0, W, 26);
  vignette.fillRect(0, H - 20, W, 20);

  return {
    layers,
    foreground,
    update(dt: number, windSpeed: number): void {
      for (const layer of layers) {
        if (!layer.active || layer.width === 0) continue;
        const speed = 6 + windSpeed * 10;
        layer.tilePositionX += speed * dt * (0.3 + Math.abs(layer.depth) * 0.2);
      }
      if (foreground) {
        foreground.tilePositionX += (14 + windSpeed * 26) * dt;
      }
    },
    setTint(tint: number | null): void {
      if (tint === null) {
        sky.clearTint();
        for (const l of layers) l.clearTint();
      } else {
        sky.setTint(tint);
        for (const l of layers) l.setTint(tint);
      }
    },
    destroy(): void {
      sky.destroy();
      for (const l of layers) if (l.active) l.destroy();
      foreground?.destroy();
      vignette.destroy();
    },
  };
}