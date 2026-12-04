/** Crosshair shapes, impact particles and HUD sprites. */

import Phaser from 'phaser';
import type { CrosshairDef } from '../config/cosmetics';
import { crosshairColorById } from '../config/cosmetics';
import { glowDisc, makeCanvas, registerTexture, roundedRect, strokePath } from './canvasKit';
import { withAlpha, type ArtPalette } from './palette';
import { Rng } from '../core/rng';

export type CrosshairShape = CrosshairDef['shape'];
export const CROSSHAIR_KEY = 'tex.crosshair.active';

/** Settings store a cosmetic id ('bone'); art needs a hex colour. */
function resolveCrosshairColor(color: string): string {
  if (color.startsWith('#')) return color;
  return crosshairColorById(color).hex;
}

function drawShape(
  ctx: CanvasRenderingContext2D,
  shape: CrosshairShape,
  size: number,
  color: string,
  accent: string,
): void {
  const c = size / 2;
  ctx.translate(c, c);
  const r = size * 0.34;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';

  const line = (x1: number, y1: number, x2: number, y2: number, w: number) => {
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };

  switch (shape) {
    case 'ring':
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        line(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15, 2);
      }
      break;
    case 'dots':
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r, Math.sin(a) * r, size * 0.035, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.022, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'feather':
      // four feather strokes pointing at the centre
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i / 4) * Math.PI * 2);
        ctx.beginPath();
        ctx.moveTo(-r * 0.3, -r * 1.05);
        ctx.quadraticCurveTo(0, -r * 0.72, r * 0.3, -r * 1.05);
        ctx.stroke();
        ctx.restore();
      }
      break;
    case 'scope': {
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      line(-r * 1.35, 0, -r * 0.15, 0, 1.2);
      line(r * 0.15, 0, r * 1.35, 0, 1.2);
      line(0, -r * 1.35, 0, -r * 0.15, 1.2);
      line(0, r * 0.15, 0, r * 1.35, 1.2);
      ctx.fillStyle = withAlpha('#ff5c5c', 0.85);
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.02, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = withAlpha(accent, 0.45);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.32, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'cross':
      line(-r, 0, -r * 0.28, 0, 2);
      line(r * 0.28, 0, r, 0, 2);
      line(0, -r, 0, -r * 0.28, 2);
      line(0, r * 0.28, 0, r, 2);
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.018, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'reticle': {
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        line(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82, Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1, 1.6);
      }
      line(-r * 1.25, 0, -r * 0.35, 0, 1.6);
      line(r * 0.35, 0, r * 1.25, 0, 1.6);
      line(0, -r * 1.25, 0, -r * 0.35, 1.6);
      line(0, r * 0.35, 0, r * 1.25, 1.6);
      break;
    }
    case 'trident':
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.9);
      ctx.lineTo(0, -r * 0.2);
      ctx.stroke();
      for (const dx of [-r * 0.55, 0, r * 0.55]) {
        ctx.beginPath();
        ctx.moveTo(dx, -r * 0.2);
        ctx.lineTo(dx, -r * 0.95);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, -r * 1.05, size * 0.03, 0, Math.PI * 2);
      ctx.fill();
      break;
  }
}

export function buildCrosshair(
  scene: Phaser.Scene,
  shape: CrosshairShape,
  color: string,
  scale: number,
  palette: ArtPalette,
): void {
  const key = CROSSHAIR_KEY;
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const size = Math.round(84 * scale);
  const surface = makeCanvas(size, size);
  const ctx = surface.ctx;
  const col = palette.color(resolveCrosshairColor(color));
  // dark halo keeps the reticle readable against bright sky
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 4;
  drawShape(ctx, shape, size, col, palette.color('#ffffff'));
  ctx.restore();
  registerTexture(scene, key, surface);
}

export function buildUiTextures(scene: Phaser.Scene, palette: ArtPalette, stats: { textures: number }): void {
  const add = (key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): void => {
    if (scene.textures.exists(key)) return;
    const surface = makeCanvas(w, h);
    draw(surface.ctx);
    registerTexture(scene, key, surface);
    stats.textures += 1;
  };

  add('tex.hitmark', 34, 34, (ctx) => {
    ctx.translate(17, 17);
    ctx.strokeStyle = palette.color('#ffffff');
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i / 4) * Math.PI * 2 + Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(0, 5);
      ctx.lineTo(0, 12);
      ctx.stroke();
      ctx.restore();
    }
  });

  add('tex.hitmark.perfect', 56, 56, (ctx) => {
    ctx.translate(28, 28);
    glowDisc(ctx, 0, 0, 26, '#ffe066', 0.5);
    ctx.strokeStyle = palette.color('#fff3c4');
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 3.2;
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i / 4) * Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(0, -15);
      ctx.stroke();
      ctx.restore();
    }
  });

  add('tex.ring', 128, 128, (ctx) => {
    ctx.translate(64, 64);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 14;
    ctx.stroke();
  });

  add('tex.shockwave', 200, 60, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 200, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0.55)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(100, 30, 100, 30, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  add('tex.muzzle', 200, 200, (ctx) => {
    ctx.translate(100, 100);
    glowDisc(ctx, 0, 0, 96, '#ffd27a', 0.65);
    ctx.fillStyle = 'rgba(255,240,200,0.9)';
    for (let i = 0; i < 7; i++) {
      ctx.save();
      ctx.rotate((i / 7) * Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(10, -58);
      ctx.lineTo(-10, -58);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#fff8e0';
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
  });

  add('tex.feather', 40, 22, (ctx) => {
    ctx.translate(4, 11);
    ctx.fillStyle = palette.color('#f4efe6');
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(10, -9, 24, -8, 32, 0);
    ctx.bezierCurveTo(24, 8, 10, 9, 0, 0);
    ctx.closePath();
    ctx.fill();
    strokePath(ctx, palette.color('#9d968a'), 1.2);
    ctx.strokeStyle = palette.color('#b3aca0');
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(1, 0);
    ctx.lineTo(31, 0);
    ctx.stroke();
  });

  add('tex.spark', 22, 22, (ctx) => {
    ctx.translate(11, 11);
    ctx.fillStyle = 'rgba(255,236,170,0.95)';
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i / 4) * Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(-1.6, 0);
      ctx.lineTo(0, -10);
      ctx.lineTo(1.6, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  });

  add('tex.goldspark', 26, 26, (ctx) => {
    ctx.translate(13, 13);
    glowDisc(ctx, 0, 0, 13, '#ffd76b', 0.85);
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
  });

  add('tex.drop', 14, 20, (ctx) => {
    ctx.fillStyle = 'rgba(190,228,250,0.9)';
    ctx.beginPath();
    ctx.moveTo(7, 1);
    ctx.quadraticCurveTo(13, 11, 7, 19);
    ctx.quadraticCurveTo(1, 11, 7, 1);
    ctx.closePath();
    ctx.fill();
  });

  add('tex.coin', 26, 26, (ctx) => {
    ctx.translate(13, 13);
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    strokePath(ctx, '#8a6212', 2);
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(-3, -3, 4, 0, Math.PI * 2);
    ctx.fill();
  });

  add('tex.vignette', 256, 144, (ctx) => {
    const grad = ctx.createRadialGradient(128, 72, 40, 128, 72, 170);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 144);
  });

  add('tex.paper', 120, 90, (ctx) => {
    ctx.fillStyle = 'rgba(246,238,220,0.96)';
    roundedRect(ctx, 2, 2, 116, 86, 6);
    ctx.fill();
    strokePath(ctx, 'rgba(90,70,40,0.7)', 2);
    const rng = new Rng(11);
    ctx.strokeStyle = 'rgba(120,100,70,0.25)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const y = 12 + i * 9 + rng.float(-1, 1);
      ctx.beginPath();
      ctx.moveTo(8, y);
      ctx.lineTo(112, y);
      ctx.stroke();
    }
  });

  add('tex.silhouette', 200, 160, (ctx) => {
    ctx.fillStyle = 'rgba(10,12,16,0.85)';
    ctx.beginPath();
    ctx.ellipse(100, 100, 70, 46, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(150, 62, 32, 28, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}
