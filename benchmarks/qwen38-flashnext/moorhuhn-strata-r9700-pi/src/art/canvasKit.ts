/** Shared Canvas2D drawing kit used by every procedural asset factory. */

import Phaser from 'phaser';
import type { Rng } from '../core/rng';
import { withAlpha } from './palette';

export interface CanvasSurface {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

export function makeCanvas(w: number, h: number): CanvasSurface {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');
  return { canvas, ctx };
}

export function registerTexture(scene: Phaser.Scene, key: string, surface: CanvasSurface): void {
  if (scene.textures.exists(key)) return;
  scene.textures.addCanvas(key, surface.canvas);
}

/**
 * Registers a horizontally tiled strip as a real multi-frame texture.
 * `addCanvas` alone yields a single frame, which silently breaks
 * `generateFrameNumbers` and makes Phaser throw on `sprite.play()`.
 */
export function registerSheetTexture(
  scene: Phaser.Scene,
  key: string,
  surface: CanvasSurface,
  frameWidth: number,
  frameHeight: number,
  frameCount: number,
): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.addCanvas(key, surface.canvas);
  if (!texture) return;
  for (let i = 0; i < frameCount; i++) {
    texture.add(i, 0, Math.round(i * frameWidth), 0, Math.round(frameWidth), Math.round(frameHeight));
  }
  texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
}

export function removeTexture(scene: Phaser.Scene, key: string): void {
  if (scene.textures.exists(key)) scene.textures.remove(key);
}

export function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/** Organic closed blob; the same seed always yields the same silhouette. */
export function blobPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  wobble: number,
  rng: Rng,
  points = 12,
): void {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const k = 1 + (rng.float(-wobble, wobble));
    pts.push({ x: cx + Math.cos(a) * rx * k, y: cy + Math.sin(a) * ry * k });
  }
  ctx.beginPath();
  ctx.moveTo((pts[0].x + pts[pts.length - 1].x) / 2, (pts[0].y + pts[pts.length - 1].y) / 2);
  for (let i = 0; i < pts.length; i++) {
    const cur = pts[i];
    const next = pts[(i + 1) % pts.length];
    ctx.quadraticCurveTo(cur.x, cur.y, (cur.x + next.x) / 2, (cur.y + next.y) / 2);
  }
  ctx.closePath();
}

export function featherPath(ctx: CanvasRenderingContext2D, len: number, width: number, curve = 0.25): void {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * 0.25, -width, len * (0.6 + curve * 0.3), -width * 0.85, len, 0);
  ctx.bezierCurveTo(len * (0.6 - curve * 0.2), width * 0.9, len * 0.25, width, 0, 0);
  ctx.closePath();
}

export function fillGradientEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  light: string,
  dark: string,
  lightOffset = -0.35,
): void {
  const grad = ctx.createRadialGradient(
    cx + rx * lightOffset,
    cy - ry * 0.45,
    Math.max(1, rx * 0.1),
    cx,
    cy,
    Math.max(rx, ry) * 1.15,
  );
  grad.addColorStop(0, light);
  grad.addColorStop(1, dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function strokePath(ctx: CanvasRenderingContext2D, color: string, width: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

export function softShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
): void {
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(rx, ry));
  grad.addColorStop(0, withAlpha(color, 0.45));
  grad.addColorStop(1, withAlpha(color, 0));
  ctx.fillStyle = grad;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / Math.max(1, rx));
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(rx, ry), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Layered feather fan (tails, wings, tufts). */
export function featherFan(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  count: number,
  length: number,
  spread: number,
  baseAngle: number,
  colors: { fill: string; edge: string; tip?: string },
  rng: Rng,
): void {
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const angle = baseAngle + (t - 0.5) * spread;
    const len = length * (0.78 + 0.22 * Math.sin(t * Math.PI));
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const wob = rng.float(0.9, 1.08);
    featherPath(ctx, len * wob, len * 0.28);
    ctx.fillStyle = colors.fill;
    ctx.fill();
    strokePath(ctx, colors.edge, 1.4);
    // barb lines give the feathers texture instead of a flat look
    ctx.strokeStyle = withAlpha(colors.edge, 0.5);
    ctx.lineWidth = 0.8;
    for (let b = 1; b <= 3; b++) {
      const f = b / 4;
      ctx.beginPath();
      ctx.moveTo(len * 0.12, 0);
      ctx.lineTo(len * f, -len * 0.16 * (1 - f));
      ctx.moveTo(len * 0.12, 0);
      ctx.lineTo(len * f, len * 0.16 * (1 - f));
      ctx.stroke();
    }
    if (colors.tip) {
      ctx.fillStyle = colors.tip;
      ctx.beginPath();
      ctx.ellipse(len * 0.92, 0, len * 0.1, len * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** Simple radial glow used for gold, ghosts, lanterns and impacts. */
export function glowDisc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  intensity = 0.5,
): void {
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  grad.addColorStop(0, withAlpha(color, intensity));
  grad.addColorStop(0.55, withAlpha(color, intensity * 0.4));
  grad.addColorStop(1, withAlpha(color, 0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
}

/** Painterly sky band; used as the backdrop texture. */
export function paintSky(ctx: CanvasRenderingContext2D, w: number, h: number, stops: string[]): void {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  stops.forEach((stop, i) => grad.addColorStop(stops.length === 1 ? 0 : i / (stops.length - 1), stop));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

/** Soft cloud puff built from overlapping gradients (no banding). */
export function cloudPuff(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  color: string,
  rng: Rng,
): void {
  const puffs = 7;
  for (let i = 0; i < puffs; i++) {
    const dx = (i - puffs / 2) * scale * 0.55 + (rng.float(-0.2, 0.2)) * scale;
    const dy = Math.sin((i / puffs) * Math.PI) * -scale * 0.22 + (rng.float(-0.15, 0.15)) * scale;
    const r = scale * (0.45 + (rng.float(0, 0.35)));
    const grad = ctx.createRadialGradient(cx + dx, cy + dy, r * 0.15, cx + dx, cy + dy, r);
    grad.addColorStop(0, withAlpha(color, 0.9));
    grad.addColorStop(1, withAlpha(color, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Distant hill silhouette with jittered ridge, drawn as one path. */
export function hillSilhouette(
  ctx: CanvasRenderingContext2D,
  w: number,
  baseY: number,
  height: number,
  color: string,
  rng: Rng,
  steps = 26,
): void {
  // Periodic (wrap-safe) ridge line: integer harmonics guarantee left==right so
  // the texture tiles without a visible seam.
  const harmonics = [
    { f: 1, a: rng.float(0.35, 0.6), p: rng.float(0, Math.PI * 2) },
    { f: 2, a: rng.float(0.16, 0.3), p: rng.float(0, Math.PI * 2) },
    { f: 4, a: rng.float(0.06, 0.14), p: rng.float(0, Math.PI * 2) },
    { f: 7, a: rng.float(0.03, 0.07), p: rng.float(0, Math.PI * 2) },
  ];
  const ridge = (x: number): number => {
    const t = (x / w) * Math.PI * 2;
    let v = 0;
    for (const h of harmonics) v += Math.sin(t * h.f + h.p) * h.a;
    return baseY - (v + 0.5) * height;
  };

  const grad = ctx.createLinearGradient(0, baseY - height, 0, baseY + height * 1.4);
  grad.addColorStop(0, color);
  grad.addColorStop(0.55, color);
  grad.addColorStop(1, withAlpha(color, 0.35));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, baseY + height * 1.4);
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * w;
    ctx.lineTo(x, ridge(x));
  }
  ctx.lineTo(w, baseY + height * 1.4);
  ctx.closePath();
  ctx.fill();
}

/**
 * Draws a soft cloud puff three times horizontally so a tileSprite of the same
 * width repeats without a cut-off edge.
 */
export function wrappedCloudPuff(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  rng: Rng,
  w: number,
): void {
  cloudPuff(ctx, x, y, r, color, rng);
  if (x - r * 4.2 < 0) cloudPuff(ctx, x + w, y, r, color, rng);
  if (x + r * 4.2 > w) cloudPuff(ctx, x - w, y, r, color, rng);
}

export function reedCluster(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  height: number,
  color: string,
  rng: Rng,
  count = 6,
): void {
  for (let i = 0; i < count; i++) {
    const lean = (rng.float(-0.25, 0.25)) * height;
    const h = height * (0.6 + (rng.float(0, 0.5)));
    ctx.strokeStyle = color;
    ctx.lineWidth = 2 + (rng.float(0, 1.2));
    ctx.beginPath();
    ctx.moveTo(x + i * 4, groundY);
    ctx.quadraticCurveTo(x + i * 4 + lean * 0.4, groundY - h * 0.6, x + i * 4 + lean, groundY - h);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x + i * 4 + lean, groundY - h - 4, 2.4, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}
