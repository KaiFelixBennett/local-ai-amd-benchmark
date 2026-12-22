import type Phaser from 'phaser';
import { BOSS_IDS } from '../../config/bosses';
import { WEAPON_SKIN_IDS } from '../../config/constants';
import { MAP_IDS, type EnvObjectKind } from '../../config/maps';
import { TARGET_IDS } from '../../config/targets';
import { ART_HEIGHT, ART_WIDTH } from './common';
import { paintMapLayer, type BackgroundLayerKind } from './backgroundPainter';
import { paintTarget, TARGET_TEXTURE_SIZE } from './targetPainter';
import { paintBoss, BOSS_TEXTURE_SIZE } from './bossPainter';
import { ENV_TEXTURE_SIZES, envFrameCount, paintEnvObject } from './objectPainter';
import {
  paintConfetti,
  paintDot,
  paintDrop,
  paintFeather,
  paintHitBurst,
  paintMote,
  paintMuzzleFlash,
  paintRain,
  paintShell,
  paintSmoke,
  paintSpark,
  paintWeapon,
  WEAPON_TEXTURE_HEIGHT,
  WEAPON_TEXTURE_WIDTH,
} from './fxPainter';
import {
  bossTextureKey,
  envTextureKey,
  mapLayerKey,
  targetFrameCount,
  targetTextureKey,
  targetVariantCount,
  weaponTextureKey,
} from './dimensions';

export const FX_TEXTURE_KEYS = {
  feather: 'fx_feather',
  spark: 'fx_spark',
  smoke: 'fx_smoke',
  dot: 'fx_dot',
  confetti: 'fx_confetti',
  drop: 'fx_drop',
  rain: 'fx_rain',
  mote: 'fx_mote',
  shell: 'fx_shell',
  muzzle: 'fx_muzzle',
  hitburst: 'fx_hitburst',
} as const;

const FOG_LAYERS: readonly BackgroundLayerKind[] = ['sky', 'mid', 'fore', 'fog'];

type DrawFn = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

function addTexture(scene: Phaser.Scene, key: string, width: number, height: number, draw: DrawFn): void {
  if (scene.textures.exists(key)) return;
  const canvasTexture = scene.textures.createCanvas(key, width, height);
  if (!canvasTexture) return;
  draw(canvasTexture.context, width, height);
  canvasTexture.refresh();
}

let generatedOnce = false;

/**
 * Erzeugt alle Grafiken prozedural als Phaser-Canvas-Texturen.
 * Wird nur einmal pro Spielinstanz ausgeführt und benötigt keine externen Dateien.
 */
export function ensureArtTextures(scene: Phaser.Scene): void {
  if (generatedOnce) return;
  generatedOnce = true;

  for (const mapId of MAP_IDS) {
    for (const layer of FOG_LAYERS) {
      addTexture(scene, mapLayerKey(mapId, layer), ART_WIDTH, ART_HEIGHT, (ctx, w, h) => {
        paintMapLayer(ctx, mapId, layer, w, h);
      });
    }
  }

  for (const type of TARGET_IDS) {
    const variants = targetVariantCount(type);
    const frames = targetFrameCount();
    for (let variant = 0; variant < variants; variant++) {
      for (let frame = 0; frame < frames; frame++) {
        addTexture(scene, targetTextureKey(type, variant, frame), TARGET_TEXTURE_SIZE, TARGET_TEXTURE_SIZE, (ctx, w, h) => {
          paintTarget(ctx, type, variant, frame);
          void w;
          void h;
        });
      }
    }
  }

  for (const bossId of BOSS_IDS) {
    for (let phase = 1; phase <= 3; phase++) {
      for (let frame = 0; frame < 3; frame++) {
        addTexture(scene, bossTextureKey(bossId, phase, frame), BOSS_TEXTURE_SIZE, BOSS_TEXTURE_SIZE, (ctx) => {
          paintBoss(ctx, bossId, phase, frame);
        });
      }
    }
  }

  for (const mapId of MAP_IDS) {
    for (const kind of Object.keys(ENV_TEXTURE_SIZES) as EnvObjectKind[]) {
      const size = ENV_TEXTURE_SIZES[kind];
      const frames = envFrameCount(kind);
      for (let frame = 0; frame < frames; frame++) {
        addTexture(scene, envTextureKey(mapId, kind, frame), size.w, size.h, (ctx, w, h) => {
          paintEnvObject(ctx, mapId, kind, w, h, frame);
        });
      }
    }
  }

  for (const skin of WEAPON_SKIN_IDS) {
    addTexture(scene, weaponTextureKey(skin), WEAPON_TEXTURE_WIDTH, WEAPON_TEXTURE_HEIGHT, (ctx, w, h) => {
      paintWeapon(ctx, skin, w, h);
    });
  }

  addTexture(scene, FX_TEXTURE_KEYS.feather, 44, 44, (ctx, w, h) => paintFeather(ctx, w, h));
  addTexture(scene, FX_TEXTURE_KEYS.spark, 36, 36, (ctx, w, h) => paintSpark(ctx, w, h));
  addTexture(scene, FX_TEXTURE_KEYS.smoke, 64, 64, (ctx, w, h) => paintSmoke(ctx, w, h));
  addTexture(scene, FX_TEXTURE_KEYS.dot, 16, 16, (ctx, w, h) => paintDot(ctx, w, h));
  addTexture(scene, FX_TEXTURE_KEYS.confetti, 18, 26, (ctx, w, h) => paintConfetti(ctx, w, h));
  addTexture(scene, FX_TEXTURE_KEYS.drop, 16, 24, (ctx, w, h) => paintDrop(ctx, w, h));
  addTexture(scene, FX_TEXTURE_KEYS.rain, 8, 48, (ctx, w, h) => paintRain(ctx, w, h));
  addTexture(scene, FX_TEXTURE_KEYS.mote, 24, 24, (ctx, w, h) => paintMote(ctx, w, h));
  addTexture(scene, FX_TEXTURE_KEYS.shell, 14, 20, (ctx, w, h) => paintShell(ctx, w, h));
  addTexture(scene, FX_TEXTURE_KEYS.muzzle, 160, 160, (ctx, w, h) => paintMuzzleFlash(ctx, w, h));
  addTexture(scene, FX_TEXTURE_KEYS.hitburst, 84, 84, (ctx, w, h) => paintHitBurst(ctx, w, h));
}

export function resetArtTextureFlagForTests(): void {
  generatedOnce = false;
}
