import type Phaser from 'phaser';
import type { MapId } from '../core/types';
import { getMap, type MapDef } from '../config/maps';
import { WORLD } from '../config/balance';

export interface WorldLayers {
  map: MapDef;
  parallax: Phaser.GameObjects.TileSprite[];
  ground: Phaser.GameObjects.Rectangle;
  foregrounds: Phaser.GameObjects.TileSprite[];
  /** Full-screen overlay whose alpha is driven by fog events. */
  fogOverlay: Phaser.GameObjects.Rectangle;
  /** Full-screen overlay whose color/alpha is driven by event tints. */
  tintOverlay: Phaser.GameObjects.Rectangle;
}

/**
 * Builds the parallax world for a map: sky + drifting layer strips + ground
 * + foreground occluders + fog/tint overlays. Shared by the menu backdrop
 * and the hunt scene so both look identical.
 */
export function buildWorld(scene: Phaser.Scene, mapId: MapId): WorldLayers {
  const map = getMap(mapId);
  const parallax: Phaser.GameObjects.TileSprite[] = [];

  map.parallax.forEach((layer, index) => {
    const tex = scene.textures.get(layer.texture);
    const src = tex.getSourceImage();
    const w = src.width || WORLD.width;
    const h = src.height || WORLD.height;
    const ts = scene.add.tileSprite(0, layer.yFrac * WORLD.height, w, h, layer.texture);
    ts.setOrigin(0, 0);
    ts.setDepth(index);
    if (layer.alpha !== undefined) ts.setAlpha(layer.alpha);
    if (layer.tint !== undefined) ts.setTint(layer.tint);
    parallax.push(ts);
  });

  const ground = scene.add.rectangle(0, WORLD.groundY, WORLD.width, WORLD.height - WORLD.groundY, map.palette.ground);
  ground.setOrigin(0, 0);
  ground.setDepth(4);

  const foregrounds: Phaser.GameObjects.TileSprite[] = [];
  map.foreground.forEach((texKey, index) => {
    const src = scene.textures.get(texKey).getSourceImage();
    const w = src.width || WORLD.width;
    const h = src.height || 220;
    const fg = scene.add.tileSprite(0, WORLD.height + 24, w, h, texKey);
    fg.setOrigin(0, 1);
    fg.setDepth(90 + index);
    foregrounds.push(fg);
  });

  const fogOverlay = scene.add.rectangle(0, 0, WORLD.width, WORLD.height, map.palette.fog);
  fogOverlay.setOrigin(0, 0);
  fogOverlay.setDepth(88);
  fogOverlay.setAlpha(0);

  const tintOverlay = scene.add.rectangle(0, 0, WORLD.width, WORLD.height, 0x000000);
  tintOverlay.setOrigin(0, 0);
  tintOverlay.setDepth(89);
  tintOverlay.setAlpha(0);

  return { map, parallax, ground, foregrounds, fogOverlay, tintOverlay };
}

/** Scroll parallax + foreground strips. `dtMs` is real frame time. */
export function driftWorld(world: WorldLayers, dtMs: number): void {
  const dt = dtMs / 1000;
  world.map.parallax.forEach((layer, i) => {
    const ts = world.parallax[i];
    if (ts && layer.speed !== 0) ts.tilePositionX -= layer.speed * dt;
  });
  for (const fg of world.foregrounds) {
    fg.tilePositionX -= 6 * dt; // foregrounds always drift a touch (wind)
  }
}

/** Apply fog density (0..1) and tint color (0 = off) from the event system. */
export function applyAtmosphere(world: WorldLayers, fog: number, tint: number): void {
  world.fogOverlay.setAlpha(Math.min(0.65, fog * 0.6));
  if (tint !== 0) {
    // Shapes have no tint — swap the fill color directly.
    world.tintOverlay.fillColor = tint;
    world.tintOverlay.setAlpha(0.22);
  } else {
    world.tintOverlay.setAlpha(0);
  }
}