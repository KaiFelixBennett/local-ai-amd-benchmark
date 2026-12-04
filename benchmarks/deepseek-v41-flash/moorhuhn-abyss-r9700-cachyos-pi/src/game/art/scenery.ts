import { MAPS, type MapId, type MapPalette } from '../../core/config';
import {
  circle,
  ellipse,
  hillPath,
  linearGradient,
  makeCanvas,
  polygon,
  radialGradient,
  reedClump,
  withAlpha,
} from './canvasUtils';

export type SceneryLayer = 'far' | 'mid' | 'near';

export function sceneryKey(mapId: MapId, layer: SceneryLayer): string {
  return `scenery-${mapId}-${layer}`;
}

export function paletteFor(mapId: MapId): MapPalette {
  return MAPS.find((entry) => entry.id === mapId)?.palette ?? MAPS[0]!.palette;
}

function skyGradient(ctx: CanvasRenderingContext2D, w: number, h: number, palette: MapPalette) {
  return linearGradient(ctx, 0, 0, 0, h * 0.72, [
    { at: 0, color: palette.skyTop },
    { at: 0.55, color: palette.skyBottom },
    { at: 1, color: withAlpha(palette.ground, 0.9) },
  ]);
}

function cloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  alpha = 0.55,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ellipse(ctx, x, y, w, h, color);
  ellipse(ctx, x - w * 0.4, y + h * 0.2, w * 0.55, h * 0.8, color);
  ellipse(ctx, x + w * 0.45, y + h * 0.1, w * 0.5, h * 0.9, color);
  ctx.restore();
}

function stars(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  let state = seed >>> 0;
  const rand = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < 160; i++) {
    const x = rand() * w;
    const y = rand() * h * 0.5;
    const radius = rand() * 1.8 + 0.4;
    ctx.globalAlpha = 0.25 + rand() * 0.6;
    circle(ctx, x, y, radius, '#f4f0e0');
  }
  ctx.globalAlpha = 1;
}

function waterBody(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  horizon: number,
  palette: MapPalette,
  rippleSeed: number,
): void {
  const grad = linearGradient(ctx, 0, horizon, 0, h, [
    { at: 0, color: palette.water },
    { at: 0.45, color: withAlpha(palette.water, 0.92) },
    { at: 1, color: palette.waterDeep },
  ]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, horizon, w, h - horizon);

  let state = rippleSeed >>> 0;
  const rand = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < 90; i++) {
    const y = horizon + rand() * (h - horizon);
    const depth = (y - horizon) / Math.max(1, h - horizon);
    const x = rand() * w;
    const len = 30 + rand() * 160 * (0.4 + depth);
    ctx.strokeStyle = withAlpha('#f8f4e8', 0.08 + rand() * 0.16 * (1 - depth * 0.5));
    ctx.lineWidth = 1.5 + rand() * 2;
    ctx.beginPath();
    ctx.moveTo(x - len / 2, y);
    ctx.quadraticCurveTo(x, y - 2 - rand() * 2, x + len / 2, y);
    ctx.stroke();
  }
}

function farNebelfog(ctx: CanvasRenderingContext2D, w: number, h: number, palette: MapPalette): void {
  ctx.fillStyle = skyGradient(ctx, w, h, palette);
  ctx.fillRect(0, 0, w, h);
  // sun
  ctx.globalAlpha = 0.9;
  circle(ctx, w * 0.63, h * 0.33, h * 0.13, radialGradient(ctx, w * 0.63, h * 0.33, h * 0.3, [
    { at: 0, color: '#fff6cc' },
    { at: 0.35, color: withAlpha(palette.sun, 0.85) },
    { at: 1, color: withAlpha(palette.sun, 0) },
  ]));
  circle(ctx, w * 0.63, h * 0.33, h * 0.06, '#fff2c8');
  ctx.globalAlpha = 1;
  // cloud bands
  for (let i = 0; i < 9; i++) {
    cloud(ctx, (i * 0.17 + 0.06) * w, h * (0.16 + (i % 4) * 0.06), w * 0.12, h * 0.018, '#f8e8c8', 0.28);
  }
  // distant hills
  ctx.fillStyle = withAlpha(palette.far, 0.85);
  hillPath(ctx, w, h * 0.63, h * 0.11, 11);
  ctx.fill();
  ctx.fillStyle = withAlpha(palette.mid, 0.6);
  hillPath(ctx, w, h * 0.68, h * 0.08, 29);
  ctx.fill();
  // tree line
  ctx.fillStyle = withAlpha(palette.mid, 0.95);
  for (let i = 0; i < 26; i++) {
    const x = (i / 26) * w + 12;
    const th = h * (0.05 + ((i * 37) % 11) * 0.006);
    polygon(ctx, [
      { x: x - 18, y: h * 0.66 },
      { x, y: h * 0.66 - th },
      { x: x + 18, y: h * 0.66 },
    ], withAlpha(palette.mid, 0.95));
  }
}

function midNebelfog(ctx: CanvasRenderingContext2D, w: number, h: number, palette: MapPalette): void {
  const horizon = h * 0.63;
  waterBody(ctx, w, h, horizon, palette, 5);
  // far reed bank
  ctx.fillStyle = withAlpha(palette.ground, 0.95);
  ctx.beginPath();
  ctx.moveTo(0, horizon + 12);
  ctx.quadraticCurveTo(w * 0.3, horizon - 18, w * 0.55, horizon + 2);
  ctx.quadraticCurveTo(w * 0.85, horizon + 22, w, horizon + 6);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  reedClump(ctx, w * 0.08, horizon + 12, h * 0.12, withAlpha(palette.reed, 0.8), 3, 12);
  reedClump(ctx, w * 0.92, horizon + 18, h * 0.1, withAlpha(palette.reed, 0.7), 8, 11);
  // dead tree
  ctx.strokeStyle = withAlpha(palette.near, 0.92);
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(w * 0.28, h);
  ctx.quadraticCurveTo(w * 0.3, h * 0.72, w * 0.27, h * 0.5);
  ctx.stroke();
  ctx.lineWidth = 7;
  for (const [dx, dy] of [[0.06, -0.1], [-0.05, -0.14], [0.03, -0.2], [-0.08, -0.06]] as const) {
    ctx.beginPath();
    ctx.moveTo(w * 0.27, h * 0.5);
    ctx.quadraticCurveTo(w * (0.27 + dx * 0.6), h * (0.5 + dy * 0.7), w * (0.27 + dx), h * (0.5 + dy));
    ctx.stroke();
  }
  // wooden walkway piles
  for (let i = 0; i < 5; i++) {
    const x = w * (0.42 + i * 0.05);
    ctx.fillStyle = withAlpha('#3a2a1c', 0.9);
    ctx.fillRect(x, h * 0.68, 8, h * 0.08);
    ctx.strokeStyle = withAlpha('#3a2a1c', 0.8);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 10, h * 0.7);
    ctx.lineTo(x + 40, h * 0.69);
    ctx.stroke();
  }
  // fog bands
  for (let i = 0; i < 6; i++) {
    ctx.globalAlpha = 0.18 + (i % 3) * 0.05;
    ellipse(ctx, w * (0.1 + i * 0.17), h * (0.62 + (i % 3) * 0.04), w * 0.22, h * 0.025, '#f4eadc');
  }
  ctx.globalAlpha = 1;
  // lily pads
  for (let i = 0; i < 18; i++) {
    const x = (i * 0.06 + 0.04) * w;
    const y = h * (0.76 + ((i * 13) % 9) * 0.02);
    ellipse(ctx, x, y, 16, 7, withAlpha('#4a6a3a', 0.7));
  }
}

function nearNebelfog(ctx: CanvasRenderingContext2D, w: number, h: number, palette: MapPalette): void {
  // dark bank
  ctx.fillStyle = withAlpha(palette.near, 0.96);
  ctx.beginPath();
  ctx.moveTo(0, h * 0.82);
  ctx.quadraticCurveTo(w * 0.25, h * 0.78, w * 0.5, h * 0.84);
  ctx.quadraticCurveTo(w * 0.8, h * 0.9, w, h * 0.86);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  // grass
  ctx.strokeStyle = withAlpha(palette.reed, 0.85);
  for (let i = 0; i < 70; i++) {
    const x = (i / 70) * w + 8;
    const bladeH = h * (0.03 + ((i * 17) % 7) * 0.007);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, h * 0.9);
    ctx.quadraticCurveTo(x + 8, h * 0.9 - bladeH * 0.6, x + ((i % 5) - 2) * 9, h * 0.9 - bladeH);
    ctx.stroke();
  }
  // foreground reeds
  reedClump(ctx, w * 0.03, h * 0.98, h * 0.3, withAlpha(palette.near, 0.98), 21, 14);
  reedClump(ctx, w * 0.97, h * 0.98, h * 0.28, withAlpha(palette.near, 0.98), 33, 13);
  reedClump(ctx, w * 0.1, h * 1.02, h * 0.22, withAlpha(palette.mid, 0.95), 45, 10);
  reedClump(ctx, w * 0.88, h * 1.02, h * 0.24, withAlpha(palette.mid, 0.95), 57, 11);
  // mushrooms at the edge
  for (const [x, y] of [[0.06, 0.94], [0.11, 0.96]] as const) {
    ctx.strokeStyle = '#e0d0b0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * x, h * y);
    ctx.lineTo(w * x + 4, h * (y - 0.035));
    ctx.stroke();
    ellipse(ctx, w * x + 4, h * (y - 0.04), 14, 8, withAlpha('#c84a5a', 0.95));
  }
}

function farSturmklippen(ctx: CanvasRenderingContext2D, w: number, h: number, palette: MapPalette): void {
  ctx.fillStyle = linearGradient(ctx, 0, 0, 0, h * 0.75, [
    { at: 0, color: '#3e5a6e' },
    { at: 0.4, color: palette.skyTop },
    { at: 0.72, color: palette.skyBottom },
    { at: 1, color: '#8a7a6a' },
  ]);
  ctx.fillRect(0, 0, w, h);
  // heavy clouds
  for (let i = 0; i < 11; i++) {
    const y = h * (0.1 + (i % 5) * 0.05);
    cloud(ctx, (i * 0.13 + 0.04) * w, y, w * (0.16 + (i % 3) * 0.03), h * (0.04 + (i % 3) * 0.012), i % 3 === 0 ? '#e8e0d4' : '#aab4b8', 0.45);
  }
  // light beam from lighthouse (drawn in mid)
  // cliffs far
  ctx.fillStyle = withAlpha(palette.far, 0.95);
  polygon(ctx, [
    { x: w * 0.55, y: h * 0.72 },
    { x: w * 0.63, y: h * 0.48 },
    { x: w * 0.7, y: h * 0.52 },
    { x: w * 0.78, y: h * 0.44 },
    { x: w * 0.88, y: h * 0.6 },
    { x: w, y: h * 0.68 },
    { x: w, y: h },
    { x: 0, y: h },
    { x: 0, y: h * 0.76 },
    { x: w * 0.18, y: h * 0.7 },
    { x: w * 0.32, y: h * 0.74 },
    { x: w * 0.42, y: h * 0.68 },
    { x: w * 0.5, y: h * 0.74 },
  ], withAlpha(palette.far, 0.95));
  // sea
  waterBody(ctx, w, h, h * 0.74, palette, 9);
}

function midSturmklippen(ctx: CanvasRenderingContext2D, w: number, h: number, palette: MapPalette): void {
  // lighthouse on the right
  const lx = w * 0.8;
  const baseY = h * 0.7;
  ctx.fillStyle = '#c8c0b0';
  polygon(ctx, [
    { x: lx - 26, y: baseY },
    { x: lx - 16, y: baseY - h * 0.24 },
    { x: lx + 16, y: baseY - h * 0.24 },
    { x: lx + 26, y: baseY },
  ], linearGradient(ctx, lx - 26, baseY, lx + 26, baseY - h * 0.24, [
    { at: 0, color: '#8a8a80' },
    { at: 0.5, color: '#e8e2d2' },
    { at: 1, color: '#c8c0b0' },
  ]), 'rgba(20,15,10,0.8)', 4);
  // stripes
  ctx.fillStyle = withAlpha('#b03a3a', 0.85);
  ctx.fillRect(lx - 24, baseY - h * 0.18, 48, 8);
  ctx.fillRect(lx - 21, baseY - h * 0.11, 42, 7);
  // lantern room
  ctx.fillStyle = '#3a4448';
  ctx.fillRect(lx - 18, baseY - h * 0.28, 36, h * 0.045);
  ctx.fillStyle = withAlpha('#ffe9a0', 0.95);
  ctx.fillRect(lx - 12, baseY - h * 0.272, 24, h * 0.03);
  // beam
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.18;
  const beam = linearGradient(ctx, lx, baseY - h * 0.25, lx - w * 0.6, baseY - h * 0.05, [
    { at: 0, color: '#ffe9a0' },
    { at: 1, color: withAlpha('#ffe9a0', 0) },
  ]);
  polygon(ctx, [
    { x: lx - 12, y: baseY - h * 0.26 },
    { x: lx - 12, y: baseY - h * 0.22 },
    { x: lx - w * 0.62, y: baseY + h * 0.05 },
    { x: lx - w * 0.5, y: baseY - h * 0.08 },
  ], beam);
  ctx.restore();
  // cliffs foreground mid
  ctx.fillStyle = withAlpha(palette.near, 0.92);
  polygon(ctx, [
    { x: 0, y: h * 0.86 },
    { x: w * 0.12, y: h * 0.8 },
    { x: w * 0.26, y: h * 0.83 },
    { x: w * 0.36, y: h * 0.9 },
    { x: w * 0.5, y: h * 0.88 },
    { x: w, y: h * 0.92 },
    { x: w, y: h },
    { x: 0, y: h },
  ], withAlpha(palette.near, 0.92));
  // waves
  for (let i = 0; i < 22; i++) {
    const x = (i * 0.07 + 0.02) * w;
    const y = h * (0.78 + (i % 6) * 0.02);
    ctx.strokeStyle = withAlpha('#f0f4f0', 0.3 + (i % 3) * 0.1);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 20, y - 8, x + 46, y);
    ctx.stroke();
  }
  // rain streaks
  ctx.strokeStyle = withAlpha('#d8e4e8', 0.22);
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 60; i++) {
    const x = (i * 0.017) * w;
    const y = h * (0.1 + ((i * 13) % 30) * 0.025);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 12, y + 40);
    ctx.stroke();
  }
}

function nearSturmklippen(ctx: CanvasRenderingContext2D, w: number, h: number, palette: MapPalette): void {
  ctx.fillStyle = withAlpha(palette.near, 0.97);
  ctx.beginPath();
  ctx.moveTo(0, h * 0.88);
  ctx.quadraticCurveTo(w * 0.2, h * 0.82, w * 0.4, h * 0.88);
  ctx.quadraticCurveTo(w * 0.6, h * 0.94, w * 0.85, h * 0.88);
  ctx.lineTo(w, h * 0.92);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  // rocks
  for (const [x, s] of [[0.08, 1], [0.2, 0.7], [0.92, 0.9]] as const) {
    ctx.fillStyle = withAlpha('#1a2024', 0.95);
    ellipse(ctx, w * x, h * 0.93, 90 * s, 30 * s, withAlpha('#1a2024', 0.95));
  }
  // foam
  ctx.strokeStyle = withAlpha('#f0f8f4', 0.5);
  ctx.lineWidth = 4;
  for (let i = 0; i < 12; i++) {
    const x = (i * 0.09) * w;
    ctx.beginPath();
    ctx.moveTo(x, h * 0.91);
    ctx.quadraticCurveTo(x + 40, h * 0.89, x + 80, h * 0.92);
    ctx.stroke();
  }
  // driftwood / reeds
  reedClump(ctx, w * 0.06, h * 0.98, h * 0.26, withAlpha(palette.reed, 0.9), 61, 12);
  reedClump(ctx, w * 0.96, h * 0.98, h * 0.24, withAlpha(palette.reed, 0.9), 71, 11);
  ctx.strokeStyle = withAlpha('#4a3a2a', 0.95);
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(w * 0.24, h * 0.97);
  ctx.quadraticCurveTo(w * 0.32, h * 0.94, w * 0.42, h * 0.96);
  ctx.stroke();
}

function farMondbruch(ctx: CanvasRenderingContext2D, w: number, h: number, palette: MapPalette): void {
  ctx.fillStyle = linearGradient(ctx, 0, 0, 0, h * 0.8, [
    { at: 0, color: '#0d1230' },
    { at: 0.45, color: palette.skyTop },
    { at: 0.8, color: palette.skyBottom },
    { at: 1, color: '#241a2e' },
  ]);
  ctx.fillRect(0, 0, w, h);
  stars(ctx, w, h, 1234);
  // moon
  const mx = w * 0.72;
  const my = h * 0.24;
  const mr = h * 0.13;
  circle(ctx, mx, my, mr * 2.4, radialGradient(ctx, mx, my, mr * 2.4, [
    { at: 0, color: withAlpha('#f4f0d8', 0.4) },
    { at: 0.4, color: withAlpha('#f4f0d8', 0.12) },
    { at: 1, color: withAlpha('#f4f0d8', 0) },
  ]));
  circle(ctx, mx, my, mr, '#f6f0d8');
  ellipse(ctx, mx - mr * 0.3, my - mr * 0.2, mr * 0.3, mr * 0.22, withAlpha('#c8c0a0', 0.5));
  ellipse(ctx, mx + mr * 0.25, my + mr * 0.3, mr * 0.24, mr * 0.18, withAlpha('#c8c0a0', 0.4));
  ellipse(ctx, mx + mr * 0.1, my - mr * 0.45, mr * 0.18, mr * 0.14, withAlpha('#c8c0a0', 0.4));
  // forest silhouette
  ctx.fillStyle = withAlpha('#0f0d1a', 0.95);
  hillPath(ctx, w, h * 0.7, h * 0.12, 77);
  ctx.fill();
  for (let i = 0; i < 34; i++) {
    const x = (i / 34) * w + 8;
    const th = h * (0.06 + ((i * 29) % 13) * 0.008);
    polygon(ctx, [
      { x: x - 16, y: h * 0.72 },
      { x, y: h * 0.72 - th },
      { x: x + 16, y: h * 0.72 },
    ], withAlpha('#0d0b16', 0.95));
  }
  // fog
  for (let i = 0; i < 5; i++) {
    ctx.globalAlpha = 0.12;
    ellipse(ctx, w * (0.15 + i * 0.2), h * (0.66 + (i % 3) * 0.03), w * 0.24, h * 0.03, '#9aa6c9');
  }
  ctx.globalAlpha = 1;
}

function midMondbruch(ctx: CanvasRenderingContext2D, w: number, h: number, palette: MapPalette): void {
  waterBody(ctx, w, h, h * 0.68, palette, 13);
  // moon reflection
  ctx.globalAlpha = 0.18;
  for (let i = 0; i < 10; i++) {
    const y = h * (0.69 + i * 0.025);
    ellipse(ctx, w * 0.72, y, w * (0.03 + i * 0.012), 4, '#f4f0d8');
  }
  ctx.globalAlpha = 1;
  // dead trees
  for (const [x, scale] of [[0.18, 1], [0.42, 0.8], [0.9, 0.9]] as const) {
    ctx.strokeStyle = withAlpha('#0d0b16', 0.95);
    ctx.lineWidth = 13 * scale;
    ctx.beginPath();
    ctx.moveTo(w * x, h * 0.86);
    ctx.quadraticCurveTo(w * x + 14, h * 0.7, w * x - 10, h * 0.5);
    ctx.stroke();
    ctx.lineWidth = 6 * scale;
    for (const [dx, dy] of [[0.05, -0.1], [-0.04, -0.14], [0.02, -0.19]] as const) {
      ctx.beginPath();
      ctx.moveTo(w * (x - 0.01), h * 0.5);
      ctx.quadraticCurveTo(w * (x + dx * 0.6), h * (0.5 + dy * 0.7), w * (x + dx), h * (0.5 + dy));
      ctx.stroke();
    }
  }
  // glowing plants
  for (let i = 0; i < 40; i++) {
    const x = (i * 0.027 + 0.01) * w;
    const y = h * (0.72 + ((i * 17) % 22) * 0.01);
    const glow = withAlpha(palette.accent, 0.25 + (i % 4) * 0.1);
    circle(ctx, x, y, 12, radialGradient(ctx, x, y, 12, [
      { at: 0, color: glow },
      { at: 1, color: withAlpha(palette.accent, 0) },
    ]));
    circle(ctx, x, y, 2.5, withAlpha('#d8c8ff', 0.9));
  }
  // reeds
  reedClump(ctx, w * 0.05, h * 0.8, h * 0.14, withAlpha(palette.reed, 0.75), 3, 13);
  reedClump(ctx, w * 0.95, h * 0.82, h * 0.13, withAlpha(palette.reed, 0.75), 5, 12);
}

function nearMondbruch(ctx: CanvasRenderingContext2D, w: number, h: number, palette: MapPalette): void {
  ctx.fillStyle = withAlpha('#0a0812', 0.97);
  ctx.beginPath();
  ctx.moveTo(0, h * 0.84);
  ctx.quadraticCurveTo(w * 0.3, h * 0.8, w * 0.5, h * 0.86);
  ctx.quadraticCurveTo(w * 0.8, h * 0.92, w, h * 0.87);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  // bioluminescent reeds
  for (const [x, seed, count] of [[0.04, 81, 15], [0.97, 91, 14], [0.16, 55, 9]] as const) {
    reedClump(ctx, w * x, h * 1.0, h * 0.28, withAlpha(palette.near, 0.98), seed, count);
    reedClump(ctx, w * x, h * 1.0, h * 0.24, withAlpha(palette.reed, 0.5), seed + 1, Math.floor(count / 2));
  }
  // glowing mushroom cluster
  for (const [x, y] of [[0.08, 0.93], [0.12, 0.95], [0.92, 0.94]] as const) {
    const gx = w * x;
    const gy = h * y;
    circle(ctx, gx, gy - 10, 26, radialGradient(ctx, gx, gy - 10, 26, [
      { at: 0, color: withAlpha(palette.accent, 0.35) },
      { at: 1, color: withAlpha(palette.accent, 0) },
    ]));
    ellipse(ctx, gx, gy - 10, 12, 7, withAlpha('#b58cff', 0.9));
    ctx.strokeStyle = '#d8c8f0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(gx, gy - 4);
    ctx.lineTo(gx + 1, gy + 8);
    ctx.stroke();
  }
  // fireflies
  for (let i = 0; i < 30; i++) {
    const x = (i * 0.033 + 0.01) * w;
    const y = h * (0.78 + ((i * 23) % 18) * 0.012);
    circle(ctx, x, y, 3, withAlpha('#c8ffb0', 0.9));
    circle(ctx, x, y, 12, withAlpha('#c8ffb0', 0.16));
  }
}

const FAR: Record<MapId, (ctx: CanvasRenderingContext2D, w: number, h: number, p: MapPalette) => void> = {
  nebelfog: farNebelfog,
  sturmklippen: farSturmklippen,
  mondbruch: farMondbruch,
};

const MID: Record<MapId, (ctx: CanvasRenderingContext2D, w: number, h: number, p: MapPalette) => void> = {
  nebelfog: midNebelfog,
  sturmklippen: midSturmklippen,
  mondbruch: midMondbruch,
};

const NEAR: Record<MapId, (ctx: CanvasRenderingContext2D, w: number, h: number, p: MapPalette) => void> = {
  nebelfog: nearNebelfog,
  sturmklippen: nearSturmklippen,
  mondbruch: nearMondbruch,
};

export function paintScenery(
  mapId: MapId,
  layer: SceneryLayer,
  width: number,
  height: number,
): HTMLCanvasElement {
  const surface = makeCanvas(width, height);
  const palette = paletteFor(mapId);
  const draw = layer === 'far' ? FAR[mapId] : layer === 'mid' ? MID[mapId] : NEAR[mapId];
  draw(surface.ctx, width, height, palette);
  return surface.canvas;
}
