import Phaser from 'phaser';
import { TARGET_DEFS } from '../config/targetTypes';
import { BOSS_DEFS } from '../config/bosses';
import { MAP_DEFS } from '../config/maps';
import type { MapId } from '../types';
import { drawBird, drawArmor } from './birds';
import { drawProp, drawWindmillBlades, drawGun } from './props';
import { drawParticleTexture, drawMuzzle, type ParticleKind } from './particles';
import { drawCrosshair } from './crosshair';
import {
  WORLD_W,
  WORLD_H,
  drawSky,
  drawFarLayer,
  drawNearLayer,
  drawGround,
  drawForeground,
} from './backgrounds';

/** Canvas-Textur-Fabrik: alle Assets entstehen zur Laufzeit, keine externen Dateien. */

type DrawFn = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

export function canvasTexture(
  tex: Phaser.Textures.TextureManager,
  key: string,
  w: number,
  h: number,
  draw: DrawFn,
): void {
  if (tex.exists(key)) return;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(2, Math.round(w));
  canvas.height = Math.max(2, Math.round(h));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  draw(ctx, canvas.width, canvas.height);
  tex.addCanvas(key, canvas);
}

export function birdKey(id: keyof typeof TARGET_DEFS | keyof typeof BOSS_DEFS, frame: number | 'hurt'): string {
  return `bird_${id}_${frame}`;
}

export const BIRD_FRAMES = 3;

export function buildBirdTextures(tex: Phaser.Textures.TextureManager): void {
  for (const def of Object.values(TARGET_DEFS)) {
    const w = def.hitRadius * 2.8;
    const h = w * 0.78;
    for (let f = 0; f < BIRD_FRAMES; f++) {
      canvasTexture(tex, birdKey(def.id, f), w, h, (ctx) => drawBird(ctx, def.id, w, h, f, BIRD_FRAMES));
    }
    canvasTexture(tex, birdKey(def.id, 'hurt'), w, h, (ctx) => drawBird(ctx, def.id, w, h, -1, BIRD_FRAMES));
  }
  for (const boss of Object.values(BOSS_DEFS)) {
    const w = boss.hitRadius * 2.7;
    const h = w * 0.8;
    for (let f = 0; f < BIRD_FRAMES; f++) {
      canvasTexture(tex, birdKey(boss.id, f), w, h, (ctx) => drawBird(ctx, boss.id, w, h, f, BIRD_FRAMES));
    }
    canvasTexture(tex, birdKey(boss.id, 'hurt'), w, h, (ctx) => drawBird(ctx, boss.id, w, h, -1, BIRD_FRAMES));
  }
  // Rüstungsstufen (über der Bird-Textur gezeichnet)
  for (let lvl = 1; lvl <= 2; lvl++) {
    const w = TARGET_DEFS.armored.hitRadius * 2.8;
    canvasTexture(tex, `armor_${lvl}`, w, w * 0.78, (ctx) => drawArmor(ctx, w, w * 0.78, lvl as 1 | 2));
  }
}

const PARTICLE_KINDS: ParticleKind[] = [
  'feather',
  'puff',
  'smoke',
  'sparkle',
  'rain',
  'drop',
  'confetti',
  'leaf',
  'ring',
  'star',
  'firefly',
  'wisp',
  'gear',
  'flash',
];

export function buildFxTextures(tex: Phaser.Textures.TextureManager): void {
  for (const kind of PARTICLE_KINDS) {
    const size = kind === 'rain' ? 36 : 32;
    canvasTexture(tex, `fx_${kind}`, size, size, (ctx) => drawParticleTexture(ctx, kind, size));
  }
  canvasTexture(tex, 'fx_muzzle', 72, 72, (ctx) => drawMuzzle(ctx, 72));
}

const PROP_SIZES: Partial<Record<string, [number, number]>> = {
  lighthouse: [120, 300],
  windmill: [110, 200],
  scarecrow: [110, 150],
  wagon: [130, 90],
  boat: [130, 90],
  treehollow: [90, 140],
};

export function buildPropTextures(tex: Phaser.Textures.TextureManager): void {
  for (const map of Object.values(MAP_DEFS)) {
    for (const it of map.interactables) {
      const [w, h] = PROP_SIZES[it.kind] ?? [it.kind === 'water' ? 130 : 110, 110];
      canvasTexture(tex, `prop_${it.kind}_${it.id}`, w, h, (ctx) => drawProp(ctx, it.kind, w, h));
    }
  }
  canvasTexture(tex, 'prop_windmill_blades', 160, 160, (ctx) => drawWindmillBlades(ctx, 160, 160));
}

export function buildGunTextures(tex: Phaser.Textures.TextureManager): void {
  for (const tone of ['wood', 'brass', 'rune'] as const) {
    canvasTexture(tex, `gun_${tone}`, 480, 300, (ctx) => drawGun(ctx, 480, 300, tone));
  }
}

export function crosshairKeyFor(style: string, color: string, size: number, hc: boolean): string {
  return `cross_${style}_${color}_${Math.round(size * 100)}_${hc ? 'hc' : 'n'}`;
}

export function buildCrosshairTexture(
  tex: Phaser.Textures.TextureManager,
  style: 'default' | 'ring' | 'cross' | 'dot' | 'ornate',
  color: string,
  size: number,
  highContrast: boolean,
): string {
  const key = crosshairKeyFor(style, color, size, highContrast);
  const px = Math.round(72 * size);
  canvasTexture(tex, key, px, px, (ctx) => drawCrosshair(ctx, px, style, color, highContrast));
  return key;
}

export function buildMapTextures(tex: Phaser.Textures.TextureManager, mapId: MapId): void {
  const map = MAP_DEFS[mapId];
  canvasTexture(tex, `map_${mapId}_sky`, WORLD_W, WORLD_H, (ctx) => drawSky(ctx, map));
  canvasTexture(tex, `map_${mapId}_far`, WORLD_W, 420, (ctx) => drawFarLayer(ctx, map));
  canvasTexture(tex, `map_${mapId}_near`, WORLD_W, 380, (ctx) => drawNearLayer(ctx, map));
  canvasTexture(tex, `map_${mapId}_ground`, WORLD_W, 220, (ctx) => drawGround(ctx, map));
  canvasTexture(tex, `map_${mapId}_fg`, WORLD_W, 300, (ctx) => drawForeground(ctx, map));
}

export function buildAllSharedTextures(tex: Phaser.Textures.TextureManager): void {
  buildBirdTextures(tex);
  buildFxTextures(tex);
  buildPropTextures(tex);
  buildGunTextures(tex);
  buildMapTextures(tex, 'moor');
  buildMapTextures(tex, 'cliffs');
  buildMapTextures(tex, 'moonmire');
}
