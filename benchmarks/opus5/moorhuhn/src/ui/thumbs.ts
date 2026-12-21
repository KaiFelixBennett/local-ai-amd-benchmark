/**
 * Small canvas previews rendered with the same procedural painters as the game:
 * creature portraits, crosshairs, gun skins and painted map postcards.
 */
import { BOSSES } from '../game/config/bosses';
import { MAPS } from '../game/config/maps';
import { TARGETS } from '../game/config/targets';
import { LAYER_IDS, LAYER_SCROLL, layerWidth, VIEW_H, VIEW_W, WORLD_W } from '../game/config/world';
import { makeRng } from '../game/core/rng';
import { paintBoss } from '../game/render/art/bosses';
import type { GunSkinId } from '../game/render/art/contracts';
import { paintCreature } from '../game/render/art/creatures';
import { CROSSHAIR_SIZE, paintCrosshair } from '../game/render/art/crosshairs';
import { GUN_ART, paintGunBody, paintGunPump } from '../game/render/art/gun';
import { paintLayer } from '../game/render/art/world/layers';
import type { BossId, MapId, TargetTypeId } from '../game/types';
import type { CrosshairStyle } from '../progression/cosmetics';

const cache = new Map<string, string>();

function toDataUrl(
  key: string,
  w: number,
  h: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
): string {
  const cached = cache.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  try {
    paint(ctx);
  } catch (err) {
    console.warn('[thumbs] paint failed', key, err);
  }
  const url = canvas.toDataURL('image/png');
  cache.set(key, url);
  return url;
}

function img(src: string, cls: string, alt = ''): HTMLImageElement {
  const el = document.createElement('img');
  el.src = src;
  el.className = cls;
  el.alt = alt;
  el.draggable = false;
  return el;
}

export function creatureThumb(
  id: TargetTypeId,
  size = 96,
  pose: 'fly' | 'hit' = 'fly',
  variant = 0,
): HTMLImageElement {
  const art = TARGETS[id].art;
  const scale = Math.min(size / art.frameW, size / art.frameH) * 0.98;
  const url = toDataUrl(`creature:${id}:${pose}:${variant}:${size}`, size, size, (ctx) => {
    ctx.translate(size / 2, size / 2);
    ctx.scale(scale, scale);
    paintCreature(ctx, {
      id,
      pose,
      frame: pose === 'fly' ? Math.floor(art.flyFrames * 0.25) : 1,
      frames: pose === 'fly' ? art.flyFrames : art.hitFrames,
      variant,
    });
  });
  return img(url, 'thumb thumb-creature', id);
}

export function bossThumb(id: BossId, size = 160): HTMLImageElement {
  const art = BOSSES[id].art;
  const scale = Math.min(size / art.frameW, size / art.frameH) * 0.98;
  const url = toDataUrl(`boss:${id}:${size}`, size, size, (ctx) => {
    ctx.translate(size / 2, size / 2);
    ctx.scale(scale, scale);
    paintBoss(ctx, { id, pose: 'fly', frame: 2, frames: art.flyFrames, variant: 0 });
  });
  return img(url, 'thumb thumb-boss', id);
}

export function crosshairThumb(style: CrosshairStyle, size = 64): HTMLImageElement {
  const url = toDataUrl(`crosshair:${style}:${size}`, size, size, (ctx) => {
    ctx.translate(size / 2, size / 2);
    ctx.scale(size / CROSSHAIR_SIZE, size / CROSSHAIR_SIZE);
    paintCrosshair(ctx, style);
  });
  return img(url, 'thumb thumb-crosshair', style);
}

export function gunThumb(skin: GunSkinId, width = 220): HTMLImageElement {
  const b = GUN_ART.body;
  const scale = width / b.w;
  const height = Math.round(b.h * scale);
  const url = toDataUrl(`gun:${skin}:${width}`, width, height, (ctx) => {
    ctx.scale(scale, scale);
    paintGunBody(ctx, { skin, w: b.w, h: b.h });
    ctx.save();
    ctx.translate(b.pumpRest.x, b.pumpRest.y);
    paintGunPump(ctx, { skin, w: GUN_ART.pump.w, h: GUN_ART.pump.h });
    ctx.restore();
  });
  return img(url, 'thumb thumb-gun', skin);
}

/**
 * Painted postcard of a map: all parallax layers composited at a reduced scale.
 * Expensive – rendered asynchronously and cached per session.
 */
export async function mapThumb(map: MapId, width = 480): Promise<string> {
  const key = `map:${map}:${width}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const height = Math.round((width * VIEW_H) / VIEW_W);
  const scale = width / VIEW_W;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const pan = 0.5 * (WORLD_W - VIEW_W);
  for (const layer of LAYER_IDS) {
    const layerCanvas = document.createElement('canvas');
    const lw = layerWidth(layer);
    const ls = scale * 1.25;
    layerCanvas.width = Math.ceil(lw * ls);
    layerCanvas.height = Math.ceil(VIEW_H * ls);
    const lctx = layerCanvas.getContext('2d');
    if (!lctx) continue;
    lctx.scale(ls, ls);
    const rng = makeRng(`${map}:${layer}`);
    try {
      paintLayer(lctx, { map, layer, width: lw, height: VIEW_H, rand: () => rng.next() });
    } catch (err) {
      console.warn('[thumbs] layer failed', err);
    }
    const offset = pan * LAYER_SCROLL[layer];
    ctx.drawImage(layerCanvas, -offset * scale, 0, lw * scale, VIEW_H * scale);
    await new Promise((r) => setTimeout(r, 0));
  }
  // Warm vignette to make it feel like a postcard.
  const grad = ctx.createRadialGradient(
    width / 2,
    height / 2,
    height * 0.3,
    width / 2,
    height / 2,
    width * 0.7,
  );
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(10,8,4,0.45)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  const url = canvas.toDataURL('image/jpeg', 0.86);
  cache.set(key, url);
  return url;
}

export function mapAccent(map: MapId): string {
  return MAPS[map].palette.uiAccent;
}
