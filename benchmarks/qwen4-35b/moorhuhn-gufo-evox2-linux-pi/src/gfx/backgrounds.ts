/**
 * Background construction: hand-painted-looking parallax layers generated
 * procedurally per map. Layers are wider than the viewport so they can drift
 * for a parallax effect.
 */
import type * as Phaser from 'phaser';
import { MAPS, type MapConfig } from '../config/maps';
import type { MapId } from '../core/types';
import { makeCanvas, roundRectPath } from './textures';
import { TAU } from '../core/math';

type Ctx2D = CanvasRenderingContext2D;

const W = 1600;
const H = 720;

function ctxOf(_key: string, w = W, h = H): { canvas: HTMLCanvasElement; ctx: Ctx2D } {
  return makeCanvas(w, h);
}

function grad(
  ctx: Ctx2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  stops: Array<[number, string]>,
): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [pos, color] of stops) g.addColorStop(pos, color);
  return g;
}

function hillPath(ctx: Ctx2D, baseY: number, amp: number, segments: number, phase = 0): void {
  ctx.moveTo(-50, H);
  ctx.lineTo(-50, baseY);
  const step = (W + 100) / segments;
  for (let i = 0; i <= segments; i++) {
    const x = -50 + i * step;
    const y = baseY + Math.sin(i * 1.7 + phase) * amp + Math.sin(i * 0.6 + phase * 2) * amp * 0.5;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W + 50, H);
  ctx.closePath();
}

function treeSilhouette(ctx: Ctx2D, x: number, y: number, s: number, color: string): void {
  ctx.fillStyle = color;
  // trunk
  ctx.fillRect(x - 4 * s, y - 30 * s, 8 * s, 34 * s);
  // crown blobs
  ctx.beginPath();
  ctx.arc(x, y - 44 * s, 22 * s, 0, TAU);
  ctx.arc(x - 16 * s, y - 32 * s, 15 * s, 0, TAU);
  ctx.arc(x + 15 * s, y - 34 * s, 16 * s, 0, TAU);
  ctx.fill();
}

function reedCluster(ctx: Ctx2D, x: number, y: number, s: number, color: string, lean = 0): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 3 * s;
  ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    const hx = x + i * 7 * s;
    const hy = y - (46 + Math.abs(i) * -6) * s;
    ctx.beginPath();
    ctx.moveTo(hx, y);
    ctx.quadraticCurveTo(hx + lean * 10 * s, (y + hy) / 2, hx + lean * 22 * s + i * 2, hy);
    ctx.stroke();
    // cattail head
    if (i % 2 === 0) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(hx + lean * 22 * s + i * 2, hy - 6 * s, 3.4 * s, 9 * s, lean * 0.2, 0, TAU);
      ctx.fill();
    }
  }
}

// ------------------------------------------------------------------- sky ----

function buildSky(map: MapConfig): HTMLCanvasElement {
  const { canvas, ctx } = ctxOf('sky');
  const { sky } = map;
  ctx.fillStyle = grad(ctx, 0, 0, 0, H, [
    [0, sky.top],
    [0.55, sky.mid],
    [1, sky.bottom],
  ]);
  ctx.fillRect(0, 0, W, H);

  if (map.id === 'moon') {
    // stars
    for (let i = 0; i < 140; i++) {
      const x = (i * 137.5) % W;
      const y = ((i * 89.3) % (H * 0.6)) + 10;
      const r = 0.6 + ((i * 7) % 10) / 8;
      ctx.fillStyle = `rgba(255,255,240,${0.25 + ((i * 13) % 10) / 18})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
    // big moon
    const mx = W * 0.72;
    const my = 150;
    const glow = ctx.createRadialGradient(mx, my, 30, mx, my, 220);
    glow.addColorStop(0, 'rgba(242,240,216,0.5)');
    glow.addColorStop(1, 'rgba(242,240,216,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(mx - 240, my - 240, 480, 480);
    ctx.fillStyle = '#f2f0d8';
    ctx.beginPath();
    ctx.arc(mx, my, 74, 0, TAU);
    ctx.fill();
    // craters
    ctx.fillStyle = 'rgba(190,190,170,0.5)';
    for (const [cx, cy, r] of [
      [mx - 20, my - 14, 12],
      [mx + 24, my + 10, 9],
      [mx - 4, my + 30, 7],
      [mx + 10, my - 34, 6],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.fill();
    }
  } else {
    // sun with glow
    const sx = map.id === 'moor' ? W * 0.3 : W * 0.62;
    const sy = map.id === 'moor' ? 330 : 170;
    const glow = ctx.createRadialGradient(sx, sy, 20, sx, sy, 300);
    glow.addColorStop(0, `${sky.sunGlow}aa`);
    glow.addColorStop(1, `${sky.sunGlow}00`);
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 320, sy - 320, 640, 640);
    ctx.fillStyle = sky.sun;
    ctx.beginPath();
    ctx.arc(sx, sy, map.id === 'moor' ? 56 : 40, 0, TAU);
    ctx.fill();

    // clouds
    const cloudColor = map.id === 'moor' ? 'rgba(255,200,150,0.35)' : 'rgba(220,230,240,0.3)';
    for (let i = 0; i < 7; i++) {
      const cx = ((i * 263) % W) + 40;
      const cy = 60 + ((i * 97) % 200);
      const s = 0.7 + ((i * 31) % 10) / 12;
      ctx.fillStyle = cloudColor;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 90 * s, 22 * s, 0, 0, TAU);
      ctx.ellipse(cx + 50 * s, cy - 12 * s, 60 * s, 18 * s, 0, 0, TAU);
      ctx.ellipse(cx - 55 * s, cy - 8 * s, 55 * s, 16 * s, 0, 0, TAU);
      ctx.fill();
    }
  }
  return canvas;
}

// ------------------------------------------------------------------ far ----

function buildFar(map: MapConfig): HTMLCanvasElement {
  const { canvas, ctx } = ctxOf('far');
  const dark = map.id === 'moon' ? '#141833' : map.id === 'cliffs' ? '#31465c' : '#4a3350';

  if (map.id === 'cliffs') {
    // sea horizon + distant headland
    ctx.fillStyle = '#3d5a75';
    ctx.fillRect(0, 430, W, H - 430);
    ctx.fillStyle = dark;
    ctx.beginPath();
    hillPath(ctx, 430, 26, 9, 1.2);
    ctx.fill();
    // jagged cliff right
    ctx.beginPath();
    ctx.moveTo(W - 320, H);
    ctx.lineTo(W - 300, 300);
    ctx.lineTo(W - 240, 260);
    ctx.lineTo(W - 170, 320);
    ctx.lineTo(W - 120, 240);
    ctx.lineTo(W - 40, 300);
    ctx.lineTo(W, 260);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = '#2a3d52';
    ctx.fill();
  } else {
    // rolling hills
    ctx.fillStyle = dark;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    hillPath(ctx, 420, 40, 7, 0.4);
    ctx.fill();
    ctx.globalAlpha = 1;
    // sparse trees on the ridge
    const treeColor = map.id === 'moon' ? '#1a1f3d' : '#3d2a44';
    for (let i = 0; i < 9; i++) {
      const x = 80 + i * 180 + ((i * 53) % 60);
      const y = 430 + Math.sin(i * 1.7 + 0.4) * 40;
      treeSilhouette(ctx, x, y, 0.8 + ((i * 17) % 5) / 10, treeColor);
    }
    if (map.id === 'moon') {
      // twisted dead trees
      ctx.strokeStyle = '#10142c';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      for (const [tx, ty, s] of [
        [240, 470, 1],
        [1240, 450, 1.3],
      ]) {
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.quadraticCurveTo(tx + 10 * s, ty - 60 * s, tx - 8 * s, ty - 110 * s);
        ctx.moveTo(tx + 2 * s, ty - 60 * s);
        ctx.quadraticCurveTo(tx + 40 * s, ty - 80 * s, tx + 56 * s, ty - 120 * s);
        ctx.moveTo(tx - 2 * s, ty - 84 * s);
        ctx.quadraticCurveTo(tx - 36 * s, ty - 100 * s, tx - 44 * s, ty - 140 * s);
        ctx.stroke();
      }
    }
  }
  return canvas;
}

// ------------------------------------------------------------------ mid ----

function buildMid(map: MapConfig): HTMLCanvasElement {
  const { canvas, ctx } = ctxOf('mid');

  if (map.id === 'moor') {
    // ground band
    ctx.fillStyle = grad(ctx, 0, 470, 0, H, [
      [0, '#5d4a33'],
      [1, '#3d3222'],
    ]);
    ctx.beginPath();
    hillPath(ctx, 500, 18, 10, 2.1);
    ctx.fill();
    // fence
    ctx.strokeStyle = '#4a3826';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 560);
    ctx.lineTo(W, 545);
    ctx.moveTo(0, 585);
    ctx.lineTo(W, 572);
    ctx.stroke();
    ctx.fillStyle = '#4a3826';
    for (let x = 30; x < W; x += 130) {
      ctx.fillRect(x, 528, 10, 80);
    }
    // hut silhouette
    ctx.fillStyle = '#33271a';
    ctx.beginPath();
    ctx.moveTo(1180, 560);
    ctx.lineTo(1180, 470);
    ctx.lineTo(1250, 420);
    ctx.lineTo(1320, 470);
    ctx.lineTo(1320, 560);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffb84f';
    ctx.fillRect(1230, 480, 26, 22); // lit window
    // reeds
    for (let i = 0; i < 26; i++) {
      const x = (i * 67) % W;
      reedCluster(ctx, x, 600 + ((i * 29) % 40), 0.9 + ((i * 13) % 6) / 10, '#4d5c2e', 0.4);
    }
  } else if (map.id === 'cliffs') {
    // cliff plateau
    ctx.fillStyle = grad(ctx, 0, 480, 0, H, [
      [0, '#4a5a68'],
      [1, '#333f4a'],
    ]);
    ctx.beginPath();
    ctx.moveTo(0, 520);
    ctx.lineTo(140, 500);
    ctx.lineTo(420, 512);
    ctx.lineTo(760, 494);
    ctx.lineTo(1100, 510);
    ctx.lineTo(W, 498);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
    // rock details
    ctx.fillStyle = '#3d4c59';
    for (let i = 0; i < 14; i++) {
      const x = (i * 121) % W;
      const y = 540 + ((i * 47) % 120);
      ctx.beginPath();
      ctx.ellipse(x, y, 26 + ((i * 13) % 30), 12 + ((i * 7) % 12), 0.2, 0, TAU);
      ctx.fill();
    }
    // grass tufts on edge
    for (let i = 0; i < 20; i++) {
      const x = (i * 83) % W;
      reedCluster(ctx, x, 505 + ((i * 17) % 14), 0.5, '#5d7a4a', 0.8);
    }
    // mooring posts
    ctx.fillStyle = '#2e2620';
    for (const x of [180, 520, 900, 1300]) {
      ctx.fillRect(x, 470, 14, 60);
      ctx.beginPath();
      ctx.ellipse(x + 7, 470, 10, 5, 0, 0, TAU);
      ctx.fill();
    }
  } else {
    // moon map: glowing flora band
    ctx.fillStyle = grad(ctx, 0, 480, 0, H, [
      [0, '#232a4d'],
      [1, '#161a33'],
    ]);
    ctx.beginPath();
    hillPath(ctx, 510, 22, 9, 0.9);
    ctx.fill();
    // standing stones
    ctx.fillStyle = '#2c3357';
    for (const [x, w, h] of [
      [340, 34, 90],
      [700, 28, 70],
      [1080, 40, 100],
      [1420, 30, 76],
    ]) {
      ctx.save();
      ctx.translate(x, 540);
      ctx.rotate(((x * 13) % 10) / -60);
      ctx.beginPath();
      roundRectPath(ctx, -w / 2, -h, w, h, 8);
      ctx.fill();
      ctx.restore();
    }
    // glowing plants
    for (let i = 0; i < 22; i++) {
      const x = (i * 79) % W;
      const y = 560 + ((i * 41) % 90);
      const glow = ctx.createRadialGradient(x, y, 1, x, y, 26);
      glow.addColorStop(0, 'rgba(140,240,210,0.5)');
      glow.addColorStop(1, 'rgba(140,240,210,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 26, y - 26, 52, 52);
      ctx.strokeStyle = '#5fd9c9';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 4, y - 12, x - 2, y - 20);
      ctx.stroke();
      ctx.fillStyle = '#aef2e4';
      ctx.beginPath();
      ctx.arc(x - 2, y - 22, 3.4, 0, TAU);
      ctx.fill();
    }
  }
  return canvas;
}

// ---------------------------------------------------------------- water ----

function buildWater(map: MapConfig): HTMLCanvasElement {
  const { canvas, ctx } = ctxOf('water', W, 200);
  const base =
    map.id === 'moor'
      ? grad(ctx, 0, 0, 0, 200, [
          [0, '#7a5a48'],
          [1, '#4a3a34'],
        ])
      : map.id === 'cliffs'
        ? grad(ctx, 0, 0, 0, 200, [
            [0, '#41627e'],
            [1, '#2a4258'],
          ])
        : grad(ctx, 0, 0, 0, 200, [
            [0, '#2a3160'],
            [1, '#1a1f40'],
          ]);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, 200);
  // shimmer streaks
  const streak =
    map.id === 'moon'
      ? 'rgba(200,210,255,0.35)'
      : map.id === 'cliffs'
        ? 'rgba(220,235,245,0.4)'
        : 'rgba(255,190,120,0.35)';
  ctx.strokeStyle = streak;
  ctx.lineCap = 'round';
  for (let i = 0; i < 40; i++) {
    const y = 12 + ((i * 37) % 180);
    const x = (i * 97) % W;
    const len = 30 + ((i * 23) % 70);
    ctx.lineWidth = 2 + ((i * 11) % 3);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }
  return canvas;
}

// ----------------------------------------------------------- foreground ----

function buildForeground(map: MapConfig): HTMLCanvasElement {
  const { canvas, ctx } = ctxOf('fg', W, 360);

  if (map.id === 'moon') {
    // dark reeds + hanging branches from above
    for (let i = 0; i < 30; i++) {
      const x = (i * 57) % W;
      reedCluster(ctx, x, 350, 1.5 + ((i * 11) % 8) / 10, '#0d1024', 0.5);
    }
    ctx.strokeStyle = '#0d1024';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-20, 10);
    ctx.quadraticCurveTo(160, 60, 300, 30);
    ctx.moveTo(W + 20, 20);
    ctx.quadraticCurveTo(W - 180, 70, W - 320, 40);
    ctx.stroke();
  } else if (map.id === 'cliffs') {
    // rocky ledges + wind-bent grass
    ctx.fillStyle = '#22303c';
    ctx.beginPath();
    ctx.moveTo(0, 360);
    ctx.lineTo(0, 240);
    ctx.quadraticCurveTo(120, 200, 260, 250);
    ctx.quadraticCurveTo(360, 290, 300, 360);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(W, 360);
    ctx.lineTo(W, 210);
    ctx.quadraticCurveTo(W - 160, 180, W - 280, 240);
    ctx.quadraticCurveTo(W - 360, 290, W - 300, 360);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 24; i++) {
      const x = (i * 71) % W;
      reedCluster(ctx, x, 356, 1.2 + ((i * 7) % 6) / 8, '#31465c', 1.1);
    }
  } else {
    // dense reeds + lily pads
    for (let i = 0; i < 34; i++) {
      const x = (i * 49) % W;
      reedCluster(ctx, x, 352, 1.4 + ((i * 13) % 9) / 9, '#3d4a24', 0.6);
    }
    ctx.fillStyle = '#4d6b33';
    for (const [x, y, r] of [
      [180, 320, 40],
      [420, 340, 30],
      [900, 330, 44],
      [1250, 344, 34],
    ]) {
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.3, 0, 0.15, TAU - 0.15);
      ctx.fill();
    }
  }
  return canvas;
}

// ------------------------------------------------------------- assembly ----

export interface BackgroundLayers {
  sky: Phaser.GameObjects.Image;
  far: Phaser.GameObjects.Image;
  mid: Phaser.GameObjects.Image;
  water: Phaser.GameObjects.Image;
  fg: Phaser.GameObjects.Image;
}

export function ensureBackgroundTextures(
  textures: Phaser.Textures.TextureManager,
  mapId: MapId,
): void {
  const map = MAPS[mapId];
  const layers: Array<[string, () => HTMLCanvasElement]> = [
    [`bg_sky_${mapId}`, () => buildSky(map)],
    [`bg_far_${mapId}`, () => buildFar(map)],
    [`bg_mid_${mapId}`, () => buildMid(map)],
    [`bg_water_${mapId}`, () => buildWater(map)],
    [`bg_fg_${mapId}`, () => buildForeground(map)],
  ];
  for (const [key, build] of layers) {
    if (!textures.exists(key)) textures.addCanvas(key, build());
  }
}

export function buildBackgroundLayers(scene: Phaser.Scene, mapId: MapId): BackgroundLayers {
  ensureBackgroundTextures(scene.textures, mapId);
  const sky = scene.add.image(640, 360, `bg_sky_${mapId}`).setDepth(-100);
  const far = scene.add.image(640, 360, `bg_far_${mapId}`).setDepth(-90);
  const water = scene.add.image(640, 640, `bg_water_${mapId}`).setDepth(-80);
  const mid = scene.add.image(640, 360, `bg_mid_${mapId}`).setDepth(-70);
  const fg = scene.add.image(640, 560, `bg_fg_${mapId}`).setDepth(900);
  return { sky, far, mid, water, fg };
}

/** Soft fog blob texture used by fog banks & events. */
export function ensureFogTexture(textures: Phaser.Textures.TextureManager): void {
  if (textures.exists('fog_blob')) return;
  const { canvas, ctx } = makeCanvas(256, 128);
  const g = ctx.createRadialGradient(128, 64, 8, 128, 64, 120);
  g.addColorStop(0, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.25)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.save();
  ctx.scale(1, 0.5);
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, TAU);
  ctx.fill();
  ctx.restore();
  textures.addCanvas('fog_blob', canvas);
}
