import type Phaser from 'phaser';
import type { MapConfig, MapId } from '../config/types';
import { MAPS } from '../config/maps';
import { createRng, hashString } from '../core/rng';
import { hex, makeCanvasTexture, mix, rgba, shade } from './artCore';

const LAYER_W = 1440;
const LAYER_H = 810;

function drawCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  color: string,
  alpha: number
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.55, w * 0.12, 0, 0, Math.PI * 2);
  ctx.ellipse(x - w * 0.22, y - w * 0.06, w * 0.28, w * 0.14, 0, 0, Math.PI * 2);
  ctx.ellipse(x + w * 0.18, y - w * 0.08, w * 0.34, w * 0.17, 0, 0, Math.PI * 2);
  ctx.ellipse(x + w * 0.38, y + w * 0.02, w * 0.22, w * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSky(ctx: CanvasRenderingContext2D, map: MapConfig): void {
  const p = map.palette;
  const grad = ctx.createLinearGradient(0, 0, 0, LAYER_H);
  grad.addColorStop(0, hex(p.skyTop));
  grad.addColorStop(0.62, hex(p.skyBottom));
  grad.addColorStop(1, hex(mix(p.skyBottom, p.fog, 0.35)));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, LAYER_W, LAYER_H);

  const rng = createRng(hashString(`sky-${map.id}`));
  // Stars for night / dusk maps.
  if (map.ambient === 'night' || map.ambient === 'dusk') {
    const count = map.ambient === 'night' ? 110 : 35;
    for (let i = 0; i < count; i++) {
      const x = rng.range(0, LAYER_W);
      const y = rng.range(0, 380);
      const r = rng.range(0.8, 2.4);
      ctx.fillStyle = `rgba(255,246,214,${rng.range(0.25, 0.85)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Sun / moon.
  const isMoon = map.id === 'mondbruch';
  const sunX =
    map.id === 'sturmklippen'
      ? 260
      : map.id === 'mondbruch'
        ? 1010
        : map.id === 'daemmerwald'
          ? 880
          : 980;
  const sunY = map.id === 'mondbruch' ? 210 : map.id === 'daemmerwald' ? 310 : 250;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 250);
  halo.addColorStop(0, rgba(p.sun, 0.5));
  halo.addColorStop(0.35, rgba(p.sun, 0.2));
  halo.addColorStop(1, rgba(p.sun, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 260, sunY - 260, 520, 520);
  ctx.fillStyle = rgba(p.sun, 0.92);
  ctx.beginPath();
  ctx.arc(sunX, sunY, isMoon ? 96 : map.id === 'daemmerwald' ? 78 : 72, 0, Math.PI * 2);
  ctx.fill();
  if (isMoon) {
    ctx.fillStyle = rgba(shade(p.sun, -0.16), 0.45);
    for (const [dx, dy, dr] of [
      [-32, -22, 18],
      [24, 28, 12],
      [-8, 44, 9],
      [38, -38, 7],
      [-48, 20, 6],
    ] as const) {
      ctx.beginPath();
      ctx.arc(sunX + dx, sunY + dy, dr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = rgba(p.accent, 0.35);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 135, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Clouds.
  const cloudColor =
    map.ambient === 'night'
      ? '#4d4a78'
      : map.ambient === 'wind'
        ? '#4e6274'
        : map.id === 'nebelmoor'
          ? '#f0a07a'
          : '#c98a8e';
  const cloudCount = map.ambient === 'wind' ? 10 : 7;
  for (let i = 0; i < cloudCount; i++) {
    drawCloud(
      ctx,
      rng.range(100, LAYER_W - 100),
      rng.range(60, 330),
      rng.range(180, 420),
      cloudColor,
      rng.range(0.12, 0.42)
    );
  }
  // Horizon haze.
  const haze = ctx.createLinearGradient(0, 360, 0, 620);
  haze.addColorStop(0, rgba(p.fog, 0));
  haze.addColorStop(0.7, rgba(p.fog, 0.34));
  haze.addColorStop(1, rgba(p.fog, 0));
  ctx.fillStyle = haze;
  ctx.fillRect(0, 360, LAYER_W, 260);
}

function drawFar(ctx: CanvasRenderingContext2D, map: MapConfig): void {
  const p = map.palette;
  const rng = createRng(hashString(`far-${map.id}`));
  // distant ridge
  ctx.fillStyle = rgba(p.far, 0.92);
  ctx.beginPath();
  ctx.moveTo(0, 520);
  const step = 120;
  for (let x = 0; x <= LAYER_W; x += step) {
    ctx.lineTo(x, 470 + Math.sin((x + rng.range(0, 40)) / 190) * 34 + rng.range(-10, 10));
  }
  ctx.lineTo(LAYER_W, LAYER_H);
  ctx.lineTo(0, LAYER_H);
  ctx.closePath();
  ctx.fill();

  // second ridge
  ctx.fillStyle = rgba(mix(p.far, p.mid, 0.45), 0.95);
  ctx.beginPath();
  ctx.moveTo(0, 580);
  for (let x = 0; x <= LAYER_W; x += 140) {
    ctx.lineTo(x, 535 + Math.cos((x + 80) / 150) * 28);
  }
  ctx.lineTo(LAYER_W, LAYER_H);
  ctx.lineTo(0, LAYER_H);
  ctx.closePath();
  ctx.fill();

  if (map.id === 'sturmklippen') {
    // jagged cliffs
    ctx.fillStyle = rgba(shade(p.far, -0.18), 0.96);
    for (const [cx, cw, ch] of [
      [130, 190, 150],
      [360, 140, 105],
      [1180, 220, 175],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(cx - cw / 2, 610);
      ctx.lineTo(cx - cw * 0.28, 610 - ch * 0.72);
      ctx.lineTo(cx - cw * 0.12, 610 - ch);
      ctx.lineTo(cx + cw * 0.08, 610 - ch * 0.82);
      ctx.lineTo(cx + cw * 0.24, 610 - ch * 0.62);
      ctx.lineTo(cx + cw / 2, 610);
      ctx.closePath();
      ctx.fill();
    }
  } else if (map.id === 'mondbruch') {
    // dead trees and ruin silhouettes
    ctx.fillStyle = rgba(shade(p.far, -0.2), 0.95);
    for (let i = 0; i < 12; i++) {
      const x = rng.range(0, LAYER_W);
      const h = rng.range(60, 140);
      ctx.fillRect(x - 3, 610 - h, 6, h);
      ctx.beginPath();
      ctx.moveTo(x, 610 - h);
      ctx.lineTo(x - rng.range(20, 45), 610 - h - rng.range(18, 36));
      ctx.lineTo(x + rng.range(16, 40), 610 - h - rng.range(10, 28));
      ctx.closePath();
      ctx.fill();
    }
    // distant ruin tower
    ctx.beginPath();
    ctx.moveTo(520, 610);
    ctx.lineTo(520, 430);
    ctx.lineTo(560, 460);
    ctx.lineTo(590, 420);
    ctx.lineTo(620, 610);
    ctx.closePath();
    ctx.fill();
  } else {
    // treeline silhouettes
    for (let i = 0; i < 26; i++) {
      const x = rng.range(0, LAYER_W);
      const h = rng.range(40, 110);
      const w = rng.range(28, 62);
      ctx.fillStyle = rgba(shade(p.far, -0.12), rng.range(0.7, 0.95));
      ctx.beginPath();
      ctx.ellipse(x, 610 - h * 0.6, w * 0.6, h * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x - 2.5, 610 - h * 0.5, 5, h * 0.55);
    }
  }

  // low mist strips
  for (let i = 0; i < 4; i++) {
    const y = 500 + i * 34;
    const g = ctx.createLinearGradient(0, y, 0, y + 40);
    g.addColorStop(0, rgba(p.fog, 0));
    g.addColorStop(0.5, rgba(p.fog, 0.18));
    g.addColorStop(1, rgba(p.fog, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, y, LAYER_W, 40);
  }
}

function drawMid(ctx: CanvasRenderingContext2D, map: MapConfig): void {
  const p = map.palette;
  const rng = createRng(hashString(`mid-${map.id}`));
  const isNight = map.ambient === 'night';

  // water band
  const waterGrad = ctx.createLinearGradient(0, 610, 0, LAYER_H);
  waterGrad.addColorStop(
    0,
    rgba(
      map.id === 'sturmklippen'
        ? 0x3f6e82
        : map.id === 'mondbruch'
          ? 0x1d2748
          : map.id === 'nebelmoor'
            ? 0x4e6d6a
            : 0x3a4a52,
      0.92
    )
  );
  waterGrad.addColorStop(
    0.55,
    rgba(
      map.id === 'sturmklippen'
        ? 0x2b5065
        : map.id === 'mondbruch'
          ? 0x141c38
          : map.id === 'nebelmoor'
            ? 0x344e4e
            : 0x2c3a42,
      0.95
    )
  );
  waterGrad.addColorStop(1, rgba(shade(p.near, -0.15), 0.98));
  ctx.fillStyle = waterGrad;
  ctx.beginPath();
  ctx.moveTo(0, 640);
  for (let x = 0; x <= LAYER_W; x += 160) {
    ctx.lineTo(x, 610 + Math.sin(x / 240) * 16);
  }
  ctx.lineTo(LAYER_W, LAYER_H);
  ctx.lineTo(0, LAYER_H);
  ctx.closePath();
  ctx.fill();

  // shimmer lines
  ctx.strokeStyle = rgba(isNight ? 0xb9c6ff : p.fog, 0.22);
  ctx.lineWidth = 2;
  for (let i = 0; i < 16; i++) {
    const y = rng.range(620, 760);
    const x = rng.range(0, LAYER_W - 100);
    const w = rng.range(50, 190);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + w / 2, y - 4, x + w, y);
    ctx.stroke();
  }
  if (isNight) {
    // moon reflection column
    const g = ctx.createLinearGradient(1000, 600, 1000, 810);
    g.addColorStop(0, rgba(p.sun, 0.22));
    g.addColorStop(1, rgba(p.sun, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(950, 610);
    ctx.lineTo(1070, 610);
    ctx.lineTo(1120, 810);
    ctx.lineTo(900, 810);
    ctx.closePath();
    ctx.fill();
  }

  // land patches / islands
  ctx.fillStyle = rgba(p.mid, 0.96);
  const patches: Array<[number, number, number, number]> =
    map.id === 'sturmklippen'
      ? [
          [0, 640, 520, 110],
          [1050, 630, 390, 140],
        ]
      : [
          [0, 650, 380, 100],
          [980, 640, 460, 110],
          [520, 700, 260, 70],
        ];
  for (const [px, py, pw, ph] of patches) {
    ctx.beginPath();
    ctx.ellipse(px + pw / 2, py + ph / 2, pw / 2, ph / 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // mid trees / structures
  const treeCount = map.id === 'daemmerwald' ? 18 : 9;
  for (let i = 0; i < treeCount; i++) {
    const x = rng.range(0, LAYER_W);
    const baseY = 650 + rng.range(-15, 25);
    const h = rng.range(60, 145);
    ctx.fillStyle = rgba(shade(p.near, -0.08), rng.range(0.75, 0.98));
    ctx.beginPath();
    ctx.ellipse(x, baseY - h, rng.range(18, 38), h * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 3, baseY - h * 0.7, 6, h * 0.7);
  }
  if (map.id === 'sturmklippen') {
    // distant breakwater / ship shape
    ctx.fillStyle = rgba(shade(p.near, -0.2), 0.95);
    ctx.beginPath();
    ctx.moveTo(560, 660);
    ctx.lineTo(690, 660);
    ctx.lineTo(660, 682);
    ctx.lineTo(575, 682);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(620, 610, 5, 50);
    ctx.beginPath();
    ctx.moveTo(625, 615);
    ctx.lineTo(665, 645);
    ctx.lineTo(625, 645);
    ctx.closePath();
    ctx.fill();
  }
  if (isNight) {
    // glowing plants dots
    ctx.fillStyle = rgba(p.accent, 0.5);
    for (let i = 0; i < 26; i++) {
      const x = rng.range(0, LAYER_W);
      const y = rng.range(600, 740);
      ctx.beginPath();
      ctx.arc(x, y, rng.range(1.5, 4), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawNear(ctx: CanvasRenderingContext2D, map: MapConfig): void {
  const p = map.palette;
  const rng = createRng(hashString(`near-${map.id}`));
  // shore / ground
  const g = ctx.createLinearGradient(0, 660, 0, LAYER_H);
  g.addColorStop(0, rgba(p.ground, 0.7));
  g.addColorStop(0.4, rgba(shade(p.ground, -0.12), 0.96));
  g.addColorStop(1, rgba(shade(p.near, -0.25), 1));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 690);
  ctx.bezierCurveTo(200, 650, 420, 700, 640, 680);
  ctx.bezierCurveTo(900, 650, 1120, 690, LAYER_W, 660);
  ctx.lineTo(LAYER_W, LAYER_H);
  ctx.lineTo(0, LAYER_H);
  ctx.closePath();
  ctx.fill();

  // grass tufts & rocks along shore
  for (let i = 0; i < 46; i++) {
    const x = rng.range(0, LAYER_W);
    const y = rng.range(700, 800);
    ctx.strokeStyle = rgba(shade(p.near, -0.15 + rng.range(0, 0.2)), 0.85);
    ctx.lineWidth = 2.2;
    for (let b = 0; b < 4; b++) {
      ctx.beginPath();
      ctx.moveTo(x + b * 3, y);
      ctx.quadraticCurveTo(
        x + b * 3 + rng.range(-8, 8),
        y - rng.range(12, 30),
        x + b * 3 + rng.range(-10, 10),
        y - rng.range(22, 46)
      );
      ctx.stroke();
    }
  }
  // rocks
  for (let i = 0; i < 10; i++) {
    const x = rng.range(0, LAYER_W);
    const y = rng.range(730, 800);
    ctx.fillStyle = rgba(shade(p.near, -0.2), 0.85);
    ctx.beginPath();
    ctx.ellipse(x, y, rng.range(12, 34), rng.range(7, 15), rng.range(-0.2, 0.2), 0, Math.PI * 2);
    ctx.fill();
  }
  // lilies / water plants in patches
  for (let i = 0; i < 8; i++) {
    const x = rng.range(80, LAYER_W - 80);
    const y = rng.range(660, 700);
    ctx.fillStyle = rgba(map.id === 'mondbruch' ? 0x3b5c6e : 0x6f8a58, 0.65);
    ctx.beginPath();
    ctx.ellipse(x, y, rng.range(12, 22), rng.range(4, 7), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (map.id === 'nebelmoor' || map.id === 'mondbruch') {
    // lily flowers
    for (let i = 0; i < 4; i++) {
      const x = rng.range(100, LAYER_W - 100);
      const y = rng.range(662, 700);
      ctx.fillStyle = map.id === 'mondbruch' ? rgba(p.accent, 0.6) : rgba(0xf2c6d4, 0.65);
      ctx.beginPath();
      ctx.arc(x, y - 4, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawForeground(ctx: CanvasRenderingContext2D, map: MapConfig): void {
  const p = map.palette;
  const rng = createRng(hashString(`fg-${map.id}`));
  const dark = shade(mix(p.near, 0x0a1410, 0.55), -0.25);
  const scaleX = LAYER_W / 1280;
  const scaleY = LAYER_H / 720;

  for (const occ of map.occluders) {
    const x = occ.x * scaleX;
    const y = occ.y * scaleY;
    const w = occ.w * scaleX;
    const h = occ.h * scaleY;
    ctx.save();
    // base silhouette mass
    ctx.fillStyle = rgba(dark, 0.9);
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.quadraticCurveTo(x + w * 0.15, y + h * 0.42, x + w * 0.32, y + h * 0.55);
    ctx.quadraticCurveTo(x + w * 0.5, y + h * 0.3, x + w * 0.7, y + h * 0.62);
    ctx.quadraticCurveTo(x + w * 0.88, y + h * 0.48, x + w, y + h * 0.72);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();

    // reeds / cattails / branches
    const isRight = x > LAYER_W / 2;
    for (let i = 0; i < 14; i++) {
      const bx = x + rng.range(w * 0.05, w * 0.95);
      const by = y + h - rng.range(0, h * 0.2);
      const lean = rng.range(-0.12, 0.12) * w + (isRight ? 20 : -20);
      const top = by - rng.range(h * 0.35, h * 0.92);
      ctx.strokeStyle = rgba(shade(dark, rng.range(-0.05, 0.18)), 0.96);
      ctx.lineWidth = rng.range(3, 6);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + lean * 0.3, (by + top) / 2, bx + lean, top);
      ctx.stroke();
      if (rng.chance(0.45)) {
        ctx.fillStyle = rgba(shade(dark, -0.12), 0.96);
        ctx.beginPath();
        ctx.ellipse(bx + lean, top + 10, 4.5, 15, lean * 0.002, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // branches at top for tall side occluders
    if (h > 180) {
      ctx.strokeStyle = rgba(dark, 0.9);
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(x + (isRight ? w : 0), y + h * 0.35);
      ctx.bezierCurveTo(
        x + w * 0.5,
        y + h * 0.15,
        x + w * (isRight ? 0.1 : 0.9),
        y - h * 0.2,
        x + w * (isRight ? 0.2 : 0.8),
        y - h * 0.5
      );
      ctx.stroke();
      ctx.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(x + w * (isRight ? 0.5 : 0.5), y + h * 0.1);
        ctx.lineTo(x + w * rng.range(0.1, 0.9), y - rng.range(h * 0.2, h * 0.5));
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  // subtle top framing branches on far corners
  ctx.fillStyle = rgba(dark, 0.75);
  for (const cx of [0, LAYER_W]) {
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx + (cx === 0 ? 190 : -190), 0);
    ctx.quadraticCurveTo(cx + (cx === 0 ? 80 : -80), 50, cx, 90);
    ctx.closePath();
    ctx.fill();
  }
}

export function mapTextureKeys(mapId: MapId): string[] {
  return [
    `map_${mapId}_sky`,
    `map_${mapId}_far`,
    `map_${mapId}_mid`,
    `map_${mapId}_near`,
    `map_${mapId}_fg`,
    `veg_reed_${mapId}`,
    `veg_grass_${mapId}`,
    `veg_glow_${mapId}`,
  ];
}

function drawVeg(
  ctx: CanvasRenderingContext2D,
  map: MapConfig,
  type: 'reed' | 'grass' | 'glow'
): void {
  const p = map.palette;
  ctx.translate(ctx.canvas.width / 2, ctx.canvas.height);
  if (type === 'reed') {
    const rng = createRng(hashString(`veg-reed-${map.id}`));
    for (let i = 0; i < 8; i++) {
      const x = rng.range(-30, 30);
      const h = rng.range(150, 235);
      ctx.strokeStyle = rgba(shade(p.mid, rng.range(-0.1, 0.35)), 0.96);
      ctx.lineWidth = rng.range(2.5, 4);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x + rng.range(-10, 10), -h * 0.5, x + rng.range(-18, 18), -h);
      ctx.stroke();
      if (i % 2 === 0) {
        ctx.fillStyle = rgba(shade(p.accent, -0.42), 0.95);
        ctx.beginPath();
        ctx.ellipse(x + rng.range(-16, 16), -h + 12, 5, 16, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (type === 'grass') {
    const rng = createRng(hashString(`veg-grass-${map.id}`));
    for (let i = 0; i < 12; i++) {
      const x = rng.range(-46, 46);
      ctx.strokeStyle = rgba(shade(p.mid, rng.range(-0.05, 0.3)), 0.94);
      ctx.lineWidth = rng.range(2, 3.5);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(
        x + rng.range(-14, 14),
        -rng.range(25, 50),
        x + rng.range(-24, 24),
        -rng.range(45, 82)
      );
      ctx.stroke();
    }
  } else {
    // glowing plant
    const glow = ctx.createRadialGradient(0, -110, 4, 0, -110, 80);
    glow.addColorStop(0, rgba(p.accent, 0.32));
    glow.addColorStop(1, rgba(p.accent, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -110, 80, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = rgba(shade(p.mid, 0.25), 0.95);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo((i - 1.5) * 12, -60, (i - 1.5) * 26, -130);
      ctx.stroke();
    }
    ctx.fillStyle = rgba(p.accent, 0.9);
    for (const [dx, dy, r] of [
      [0, -128, 8],
      [-22, -108, 5],
      [24, -102, 4],
    ] as const) {
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function createMapTextures(scene: Phaser.Scene, mapId: MapId): void {
  const map = MAPS[mapId];
  const defs: Array<[string, (ctx: CanvasRenderingContext2D) => void]> = [
    [`map_${mapId}_sky`, (ctx) => drawSky(ctx, map)],
    [`map_${mapId}_far`, (ctx) => drawFar(ctx, map)],
    [`map_${mapId}_mid`, (ctx) => drawMid(ctx, map)],
    [`map_${mapId}_near`, (ctx) => drawNear(ctx, map)],
    [`map_${mapId}_fg`, (ctx) => drawForeground(ctx, map)],
  ];
  for (const [key, draw] of defs) {
    makeCanvasTexture(scene, key, LAYER_W, LAYER_H, draw);
  }
  makeCanvasTexture(scene, `veg_reed_${mapId}`, 90, 240, (ctx) => drawVeg(ctx, map, 'reed'));
  makeCanvasTexture(scene, `veg_grass_${mapId}`, 110, 90, (ctx) => drawVeg(ctx, map, 'grass'));
  makeCanvasTexture(scene, `veg_glow_${mapId}`, 100, 190, (ctx) => drawVeg(ctx, map, 'glow'));
}

export function removeMapTextures(scene: Phaser.Scene, mapId: MapId): void {
  for (const key of mapTextureKeys(mapId)) {
    if (scene.textures.exists(key)) scene.textures.remove(key);
  }
}

/** Small data-URL thumbnail for the map selection UI (composited from same layers). */
export function renderMapPreview(mapId: MapId): string {
  const map = MAPS[mapId];
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 216;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.save();
  ctx.scale(384 / LAYER_W, 216 / LAYER_H);
  drawSky(ctx, map);
  drawFar(ctx, map);
  drawMid(ctx, map);
  drawNear(ctx, map);
  drawForeground(ctx, map);
  ctx.restore();
  try {
    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}
