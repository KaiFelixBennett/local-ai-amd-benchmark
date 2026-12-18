/**
 * Procedural texture factory — entry point.
 *
 * Every visual asset in the game is drawn once at boot with Canvas 2D:
 * no external images, no network fetches. `buildAllTextures` delegates to
 * the per-category builders (birds / props / backgrounds / fx / gun) and
 * is safe to re-enter: keys that already exist are skipped.
 *
 * This module also hosts the small shared drawing + color helpers used by
 * all builders (function declarations are hoisted, so the import cycle
 * index → builders → index is safe).
 */

import type Phaser from 'phaser';
import { buildBirdTextures } from './birds';
import { buildPropTextures } from './props';
import { buildBackgroundTextures } from './backgrounds';
import { buildFxTextures, buildGunTextures } from './fx';

/** Builds every texture the game needs. Call once from the Boot scene. */
export function buildAllTextures(scene: Phaser.Scene): void {
  buildBirdTextures(scene);
  buildPropTextures(scene);
  buildBackgroundTextures(scene);
  buildFxTextures(scene);
  buildGunTextures(scene);
}

// ---------------------------------------------------------------- colors

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export function hexToRgb(hex: number): Rgb {
  return { r: (hex >> 16) & 0xff, g: (hex >> 8) & 0xff, b: hex & 0xff };
}

/** `#rrggbb` string with alpha — the workhorse for canvas fills/strokes. */
export function rgba(hex: number, alpha = 1): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

/**
 * Lighten (amount > 0, toward white) or darken (amount < 0, toward black)
 * a hex color. Returns a packed 0xRRGGBB number.
 */
export function shade(hex: number, amount: number): number {
  const { r, g, b } = hexToRgb(hex);
  if (amount >= 0) {
    return (
      (clamp255(r + (255 - r) * amount) << 16) |
      (clamp255(g + (255 - g) * amount) << 8) |
      clamp255(b + (255 - b) * amount)
    );
  }
  const k = 1 + amount;
  return ((clamp255(r * k) << 16) | (clamp255(g * k) << 8) | clamp255(b * k)) >>> 0;
}

/** Linear blend between two hex colors, t = 0 → a, t = 1 → b. */
export function mixHex(a: number, b: number, t: number): number {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return (
    (clamp255(ca.r + (cb.r - ca.r) * t) << 16) |
    (clamp255(ca.g + (cb.g - ca.g) * t) << 8) |
    clamp255(ca.b + (cb.b - ca.b) * t)
  );
}

// ---------------------------------------------------------------- canvas

type Ctx = CanvasRenderingContext2D;
export type { Ctx };

/**
 * Creates (and registers) a CanvasTexture unless the key already exists.
 * Returns null when the key is taken or creation failed — callers then
 * draw on `tex.context` and finish with `tex.refresh()`.
 */
export function createTexture(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
): Phaser.Textures.CanvasTexture | null {
  if (scene.textures.exists(key)) return null;
  return scene.textures.createCanvas(key, w, h);
}

// ------------------------------------------------------- drawing primitives

export function fillEllipse(
  ctx: Ctx,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string,
): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function fillCircle(ctx: Ctx, x: number, y: number, r: number, fill: string): void {
  fillEllipse(ctx, x, y, r, r, fill);
}

/** Traces a rounded-rectangle path (does not fill/stroke). */
export function roundRectPath(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x, y + rr, rr);
  ctx.closePath();
}

/** Traces an n-pointed star path (alternating outer/inner radii). */
export function starPath(
  ctx: Ctx,
  x: number,
  y: number,
  points: number,
  outer: number,
  inner: number,
  rotation = 0,
): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = rotation + (i * Math.PI) / points;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/** Soft radial glow blob (transparent edge) — used for lights, fireflies, ghosts. */
export function radialGlow(
  ctx: Ctx,
  x: number,
  y: number,
  r: number,
  color: number,
  alpha: number,
): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.55, rgba(color, alpha * 0.45));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Strokes the current path as a dark cartoon outline. */
export function strokeOutline(ctx: Ctx, width: number, color: string): void {
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

/** Linear gradient helper between two points. */
export function linearGradient(
  ctx: Ctx,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  stops: ReadonlyArray<readonly [number, string]>,
): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [t, color] of stops) g.addColorStop(t, color);
  return g;
}
