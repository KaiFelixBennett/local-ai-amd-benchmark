/**
 * Procedural prop / background / weather / crosshair texture atlas.
 * Uses the Canvas2D factory in assets.ts.
 */

import Phaser from 'phaser';
import { genPropTexture, texCss } from './assets';

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, v));
}
import type { MapConfig } from '../config/maps';

export function genAllPropTextures(scene: Phaser.Scene): void {
  const dark = '#20242a';
  genPropTexture(scene, 'prop_windmill_tower', 70, 170, (ctx, w, h) => {
    ctx.fillStyle = texCss(0x5a4a38);
    ctx.beginPath();
    ctx.moveTo(w / 2 - 16, h);
    ctx.lineTo(w / 2 + 16, h);
    ctx.lineTo(w / 2 + 9, 26);
    ctx.lineTo(w / 2 - 9, 26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = texCss(0x463a2c);
    ctx.fillRect(w / 2 - 12, h - 40, 24, 8);
    ctx.beginPath();
    ctx.arc(w / 2, 26, 8, 0, Math.PI * 2);
    ctx.fillStyle = dark;
    ctx.fill();
  });
  genPropTexture(scene, 'prop_windmill_blades', 150, 150, (ctx, w, h) => {
    ctx.translate(w / 2, h / 2);
    ctx.fillStyle = texCss(0xd8d2c4);
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i / 4) * Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-9, -62);
      ctx.lineTo(10, -58);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
  });
  genPropTexture(scene, 'prop_lantern', 44, 70, (ctx, w) => {
    ctx.strokeStyle = dark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, 12);
    ctx.stroke();
    ctx.fillStyle = texCss(0x3a3f46);
    roundRect(ctx, w / 2 - 12, 12, 24, 34, 5);
    ctx.fill();
    ctx.fillStyle = texCss(0xffc978, 0.95);
    roundRect(ctx, w / 2 - 8, 17, 16, 24, 4);
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.fillRect(w / 2 - 13, 46, 26, 6);
  });
  genPropTexture(scene, 'prop_lantern_lit', 44, 70, (ctx, w, h) => {
    ctx.save();
    ctx.shadowColor = 'rgba(255,201,120,0.9)';
    ctx.shadowBlur = 18;
    ctx.drawImage(
      singleCtxCanvas('prop_lantern_lit_src', () => {}),
      0,
      0,
    );
    ctx.restore();
    void h;
    const g = ctx.createRadialGradient(w / 2, 34, 2, w / 2, 34, 26);
    g.addColorStop(0, 'rgba(255,236,170,1)');
    g.addColorStop(1, 'rgba(255,201,120,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 8, w, 60);
    ctx.strokeStyle = dark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, 12);
    ctx.stroke();
    ctx.fillStyle = texCss(0x3a3f46);
    roundRect(ctx, w / 2 - 12, 12, 24, 34, 5);
    ctx.globalAlpha = 0.5;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffdf9e';
    roundRect(ctx, w / 2 - 8, 17, 16, 24, 4);
    ctx.fill();
  });
  genPropTexture(scene, 'prop_cans', 60, 56, (ctx) => {
    const colors = ['#b0413e', '#c9c9c9', '#b0413e'];
    colors.forEach((c, i) => {
      const x = 8 + i * 18;
      ctx.fillStyle = c;
      roundRect(ctx, x, 34 - (i === 1 ? 8 : 0), 14, 22, 3);
      ctx.fill();
      ctx.strokeStyle = dark;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });
    ctx.fillStyle = texCss(0x6b5a44);
    ctx.fillRect(0, 50, 60, 6);
  });
  genPropTexture(scene, 'prop_sign', 64, 74, (ctx, w, h) => {
    ctx.fillStyle = texCss(0x7a6248);
    ctx.fillRect(w / 2 - 4, 20, 8, h - 20);
    ctx.save();
    ctx.translate(w / 2, 30);
    ctx.rotate(-0.12);
    ctx.fillStyle = '#957752';
    roundRect(ctx, 8, 10, 48, 30, 4);
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(30,26,20,0.7)';
    ctx.font = '14px serif';
    ctx.fillText('!', w / 2 - 3, 32);
  });
  genPropTexture(scene, 'prop_bell', 48, 60, (ctx, w) => {
    ctx.strokeStyle = dark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, 10);
    ctx.stroke();
    ctx.fillStyle = texCss(0xb98a3c);
    ctx.beginPath();
    ctx.moveTo(w / 2 - 16, 44);
    ctx.quadraticCurveTo(w / 2 - 14, 12, w / 2, 10);
    ctx.quadraticCurveTo(w / 2 + 14, 12, w / 2 + 16, 44);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(w / 2, 48, 4, 0, Math.PI * 2);
    ctx.fill();
  });
  genPropTexture(scene, 'prop_scarecrow', 90, 150, (ctx, w, h) => {
    ctx.strokeStyle = texCss(0x5c4a32);
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(w / 2, h);
    ctx.lineTo(w / 2, 40);
    ctx.moveTo(w / 2 - 34, 62);
    ctx.lineTo(w / 2 + 34, 58);
    ctx.stroke();
    ctx.fillStyle = texCss(0xb98a3c);
    ctx.beginPath();
    ctx.arc(w / 2, 32, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a2f22';
    ctx.beginPath();
    ctx.arc(w / 2 - 5, 30, 2.5, 0, Math.PI * 2);
    ctx.arc(w / 2 + 5, 30, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = texCss(0x7a5b3c);
    roundRect(ctx, w / 2 - 20, 44, 40, 10, 3);
    ctx.fill();
    // straw
    ctx.strokeStyle = '#d8bd6a';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(w / 2 - 34 + i * 13, 60);
      ctx.lineTo(w / 2 - 38 + i * 13, 74);
      ctx.stroke();
    }
    ctx.fillStyle = '#c94f3d';
    roundRect(ctx, w / 2 - 10, 8, 20, 14, 3);
    ctx.fill();
  });
  genPropTexture(scene, 'prop_pumpkin', 54, 48, (ctx, w, h) => {
    ctx.fillStyle = '#d97a2b';
    for (const off of [-12, 0, 12]) {
      ctx.beginPath();
      ctx.ellipse(w / 2 + off * 0.9, h / 2 + 4, 12, 17, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#3f7a33';
    ctx.fillRect(w / 2 - 2, 2, 5, 10);
    ctx.fillStyle = '#20242a';
    ctx.beginPath();
    ctx.moveTo(w / 2 - 10, h / 2);
    ctx.lineTo(w / 2 - 4, h / 2 + 4);
    ctx.lineTo(w / 2 - 10, h / 2 + 6);
    ctx.closePath();
    ctx.moveTo(w / 2 + 10, h / 2);
    ctx.lineTo(w / 2 + 4, h / 2 + 4);
    ctx.lineTo(w / 2 + 10, h / 2 + 6);
    ctx.closePath();
    ctx.fill();
  });
  genPropTexture(scene, 'prop_mushroom', 44, 44, (ctx, w, h) => {
    ctx.fillStyle = '#e8e2d0';
    ctx.fillRect(w / 2 - 5, h / 2, 10, h / 2 - 4);
    ctx.fillStyle = '#c94f4f';
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, 20, 13, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#f4efe0';
    for (const [dx, dy] of [
      [-8, -6],
      [6, -8],
      [0, -3],
    ] as const) {
      ctx.beginPath();
      ctx.arc(w / 2 + dx, h / 2 + dy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  genPropTexture(scene, 'prop_mushroom_glow', 44, 44, (ctx, w, h) => {
    ctx.fillStyle = '#cfe9d8';
    ctx.fillRect(w / 2 - 5, h / 2, 10, h / 2 - 4);
    ctx.fillStyle = '#63e6b8';
    ctx.shadowColor = 'rgba(99,230,184,0.9)';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, 20, 13, 0, Math.PI, 0);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#eafff6';
    for (const [dx, dy] of [
      [-8, -6],
      [6, -8],
      [0, -3],
    ] as const) {
      ctx.beginPath();
      ctx.arc(w / 2 + dx, h / 2 + dy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  genPropTexture(scene, 'prop_bucket', 40, 56, (ctx, w, h) => {
    ctx.strokeStyle = '#6a5a44';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, 14);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w / 2, 20, 10, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#7d6b52';
    ctx.beginPath();
    ctx.moveTo(w / 2 - 14, 24);
    ctx.lineTo(w / 2 + 14, 24);
    ctx.lineTo(w / 2 + 11, h - 6);
    ctx.lineTo(w / 2 - 11, h - 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.stroke();
  });
  genPropTexture(scene, 'prop_treehollow', 90, 130, (ctx, w, h) => {
    ctx.fillStyle = texCss(0x3f3628);
    ctx.beginPath();
    ctx.moveTo(12, h);
    ctx.quadraticCurveTo(6, 30, 30, 6);
    ctx.quadraticCurveTo(60, 0, 78, 22);
    ctx.quadraticCurveTo(88, 60, 76, h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#100d08';
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2 + 8, 16, 24, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  genPropTexture(scene, 'prop_reeds', 90, 120, (ctx, _w, h) => {
    ctx.strokeStyle = texCss(0x4a5d43);
    ctx.lineWidth = 4;
    for (let i = 0; i < 7; i++) {
      const x = 10 + i * 12;
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.quadraticCurveTo(x + (i % 2 ? 8 : -8), h * 0.4, x + (i % 2 ? 14 : -12), 8 + (i % 3) * 10);
      ctx.stroke();
      ctx.fillStyle = '#6b5a34';
      ctx.beginPath();
      ctx.ellipse(x + (i % 2 ? 14 : -12), 8 + (i % 3) * 10, 3.5, 9, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  genPropTexture(scene, 'prop_cart', 130, 90, (ctx) => {
    ctx.fillStyle = texCss(0x5a4a38);
    roundRect(ctx, 18, 30, 94, 30, 6);
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = texCss(0x3f3628);
    ctx.beginPath();
    ctx.arc(40, 68, 16, 0, Math.PI * 2);
    ctx.arc(92, 68, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a6f9c';
    roundRect(ctx, 58, 14, 10, 20, 3);
    ctx.fill();
  });
  genPropTexture(scene, 'prop_weathervane', 70, 90, (ctx, w, h) => {
    ctx.strokeStyle = dark;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w / 2, h);
    ctx.lineTo(w / 2, 24);
    ctx.stroke();
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 26, 22);
    ctx.lineTo(w / 2 + 22, 22);
    ctx.lineTo(w / 2 + 10, 14);
    ctx.lineTo(w / 2 + 10, 30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b0413e';
    ctx.beginPath();
    ctx.ellipse(w / 2 - 12, 20, 10, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  genPropTexture(scene, 'prop_bottle', 26, 44, (ctx, w, h) => {
    ctx.fillStyle = 'rgba(110,160,120,0.9)';
    roundRect(ctx, w / 2 - 8, 16, 16, h - 18, 4);
    ctx.fill();
    ctx.fillRect(w / 2 - 4, 4, 8, 14);
    ctx.strokeStyle = 'rgba(230,240,230,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 3, 20);
    ctx.lineTo(w / 2 - 3, h - 10);
    ctx.stroke();
  });
  genPropTexture(scene, 'glow_orb', 48, 48, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, 22);
    g.addColorStop(0, 'rgba(190,255,220,0.95)');
    g.addColorStop(0.4, 'rgba(120,230,190,0.5)');
    g.addColorStop(1, 'rgba(120,230,190,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  genPropTexture(scene, 'glow_orb_warm', 48, 48, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, 22);
    g.addColorStop(0, 'rgba(255,244,200,0.95)');
    g.addColorStop(0.4, 'rgba(255,201,120,0.5)');
    g.addColorStop(1, 'rgba(255,201,120,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  genPropTexture(scene, 'puff', 64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, 26);
    g.addColorStop(0, 'rgba(230,230,220,0.8)');
    g.addColorStop(1, 'rgba(230,230,220,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 26, 0, Math.PI * 2);
    ctx.fill();
  });
  genPropTexture(scene, 'puff_spore', 64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, 26);
    g.addColorStop(0, 'rgba(180,230,200,0.75)');
    g.addColorStop(1, 'rgba(150,220,170,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 26, 0, Math.PI * 2);
    ctx.fill();
  });
  genPropTexture(scene, 'feather', 24, 40, (ctx, w, h) => {
    ctx.fillStyle = 'rgba(235,235,225,0.95)';
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2 - 4, 7, 16, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,120,110,0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 2, h - 4);
    ctx.lineTo(w / 2 + 3, 6);
    ctx.stroke();
  });
  genPropTexture(scene, 'splash', 60, 40, (ctx, w, h) => {
    ctx.fillStyle = 'rgba(190,220,235,0.85)';
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.35;
      const r = 10 + (i % 3) * 6;
      ctx.beginPath();
      ctx.ellipse(w / 2 + Math.cos(a) * r, h - 8 + Math.sin(a) * r * 0.7, 3, 5, a, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  genPropTexture(scene, 'balloon', 56, 80, (ctx, w) => {
    ctx.fillStyle = '#c94f4f';
    ctx.beginPath();
    ctx.ellipse(w / 2, 30, 22, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,40,40,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(w / 2, 56);
    ctx.lineTo(w / 2 - 6, 70);
    ctx.moveTo(w / 2, 56);
    ctx.lineTo(w / 2 + 6, 70);
    ctx.stroke();
    ctx.fillStyle = '#7a5b3c';
    roundRect(ctx, w / 2 - 8, 68, 16, 10, 3);
    ctx.fill();
  });
  genPropTexture(scene, 'muzzle_flash', 120, 120, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, 40);
    g.addColorStop(0, 'rgba(255,250,220,1)');
    g.addColorStop(0.35, 'rgba(255,210,120,0.9)');
    g.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,240,200,0.9)';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(w / 2 + Math.cos(a) * 22, h / 2 + Math.sin(a) * 22, 10, 4, a, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  genPropTexture(scene, 'hitmarker', 40, 40, (ctx, w, h) => {
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(w / 2 + Math.cos(a) * 8, h / 2 + Math.sin(a) * 8);
      ctx.lineTo(w / 2 + Math.cos(a) * 17, h / 2 + Math.sin(a) * 17);
      ctx.stroke();
    }
  });
  genPropTexture(scene, 'crosshair_classic', 80, 80, (ctx, w, h) =>
    drawCrosshair(ctx, w, h, 'classic'),
  );
  genPropTexture(scene, 'crosshair_ring', 80, 80, (ctx, w, h) => drawCrosshair(ctx, w, h, 'ring'));
  genPropTexture(scene, 'crosshair_dots', 80, 80, (ctx, w, h) => drawCrosshair(ctx, w, h, 'dots'));
  genPropTexture(scene, 'crosshair_notch', 80, 80, (ctx, w, h) =>
    drawCrosshair(ctx, w, h, 'notch'),
  );
  genPropTexture(scene, 'crosshair_feather', 80, 80, (ctx, w, h) =>
    drawCrosshair(ctx, w, h, 'feather'),
  );
}

function drawCrosshair(
  ctx: CanvasRenderingContext2D,
  w: number,
  _h: number,
  style: 'classic' | 'ring' | 'dots' | 'notch' | 'feather',
): void {
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  const c = w / 2;
  switch (style) {
    case 'classic':
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(c + Math.cos(a) * 8, c + Math.sin(a) * 8);
        ctx.lineTo(c + Math.cos(a) * 24, c + Math.sin(a) * 24);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(c, c, 2.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'ring':
      ctx.beginPath();
      ctx.arc(c, c, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(c, c, 2.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'dots':
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(c + Math.cos(a) * 20, c + Math.sin(a) * 20, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(c, c, 2, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'notch':
      ctx.beginPath();
      ctx.arc(c, c, 22, 0.2, Math.PI / 2 - 0.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(c, c, 22, Math.PI / 2 + 0.2, Math.PI - 0.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(c, c, 22, Math.PI + 0.2, Math.PI * 1.5 - 0.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(c, c, 22, Math.PI * 1.5 + 0.2, Math.PI * 2 - 0.2);
      ctx.stroke();
      break;
    case 'feather':
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(c, c - 26);
      ctx.quadraticCurveTo(c + 10, c, c, c + 26);
      ctx.quadraticCurveTo(c - 10, c, c, c - 26);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(c, c, 2, 0, Math.PI * 2);
      ctx.fill();
      break;
  }
}

/** Background gradient layers for a map (sky handled separately in scene). */
export function genBackgroundTextures(scene: Phaser.Scene, map: MapConfig): void {
  const base = `bg_${map.id}`;
  // Layer 0: sky + sun/moon
  genPropTexture(scene, `${base}_sky`, 1280, 720, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, texCss(map.skyTop));
    g.addColorStop(1, texCss(map.skyBottom));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const sunX = w * 0.72;
    const sunY = h * 0.28;
    const sg = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 130);
    sg.addColorStop(0, texCss(map.sun, 0.95));
    sg.addColorStop(0.25, texCss(map.sun, 0.35));
    sg.addColorStop(1, texCss(map.sun, 0));
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = texCss(map.sun, 0.9);
    ctx.beginPath();
    ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
    ctx.fill();
  });
  // Layer 1: far hills/trees
  genPropTexture(scene, `${base}_far`, 1280, 720, (ctx, w, h) => {
    ctx.fillStyle = texCss(shadeNum(map.vegetation, -30), 0.55);
    hills(ctx, w, h * 0.72, 60, 24);
    ctx.fillStyle = texCss(map.vegetation, 0.7);
    for (let x = -20; x < w + 40; x += 90) {
      tree(
        ctx,
        x + Math.sin(x) * 30,
        h * 0.78 + Math.sin(x * 1.7) * 14,
        0.6 + Math.sin(x) * 0.1,
        map.vegetation,
        0.75,
      );
    }
  });
  // Layer 2: mid reeds/trees
  genPropTexture(scene, `${base}_mid`, 1280, 720, (ctx, w, h) => {
    for (let x = -30; x < w + 60; x += 60) {
      tree(
        ctx,
        x + ((x * 7) % 40),
        h * 0.94 + Math.sin(x * 0.9) * 10,
        0.9 + Math.sin(x * 0.4) * 0.15,
        shadeNum(map.vegetation, -10),
        0.92,
      );
    }
    ctx.fillStyle = texCss(map.water, 0.9);
    ctx.fillRect(0, h - 60, w, 60);
  });
  // Layer 3: foreground grass silhouette
  genPropTexture(scene, `${base}_fg`, 1280, 720, (ctx, w, h) => {
    ctx.fillStyle = texCss(shadeNum(map.vegetation, -18));
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h - 40);
    for (let x = 0; x <= w; x += 20) {
      ctx.lineTo(x, h - 40 - Math.abs(Math.sin(x * 0.05)) * 26 - (x % 40 === 0 ? 10 : 0));
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    // reed strokes
    ctx.strokeStyle = texCss(shadeNum(map.vegetation, 6));
    ctx.lineWidth = 3;
    for (let x = 10; x < w; x += 34) {
      ctx.beginPath();
      ctx.moveTo(x, h - 30);
      ctx.quadraticCurveTo(x + 6, h - 70, x + 12, h - 92);
      ctx.stroke();
    }
  });
}

function hills(
  ctx: CanvasRenderingContext2D,
  w: number,
  y: number,
  amp: number,
  base: number,
): void {
  ctx.beginPath();
  ctx.moveTo(0, y);
  for (let x = 0; x <= w; x += 40) {
    ctx.lineTo(x, y - Math.sin(x * 0.006) * amp - Math.sin(x * 0.013) * amp * 0.4);
  }
  ctx.lineTo(w, 900);
  ctx.lineTo(0, 900);
  ctx.closePath();
  ctx.fill();
  void base;
}

function tree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  color: number,
  alpha: number,
): void {
  ctx.fillStyle = texCss(color, alpha);
  ctx.beginPath();
  ctx.moveTo(x - 14 * s, y);
  ctx.quadraticCurveTo(x - 20 * s, y - 40 * s, x - 4 * s, y - 46 * s);
  ctx.quadraticCurveTo(x - 14 * s, y - 74 * s, x + 4 * s, y - 84 * s);
  ctx.quadraticCurveTo(x + 16 * s, y - 70 * s, x + 10 * s, y - 44 * s);
  ctx.quadraticCurveTo(x + 22 * s, y - 34 * s, x + 14 * s, y);
  ctx.closePath();
  ctx.fill();
}

function shadeNum(hex: number, amt: number): number {
  const r = clampByte(((hex >> 16) & 255) + amt);
  const g = clampByte(((hex >> 8) & 255) + amt);
  const b = clampByte((hex & 255) + amt);
  return (r << 16) | (g << 8) | b;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// singleCtxCanvas helper kept minimal (used by lantern_lit for compat)
function singleCtxCanvas(_key: string, _fn: () => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 1;
  c.height = 1;
  return c;
}
