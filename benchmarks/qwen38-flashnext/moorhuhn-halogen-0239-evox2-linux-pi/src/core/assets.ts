/**
 * Procedural texture factory. Everything the game draws is generated here with
 * Canvas2D and registered as Phaser textures — no external image files.
 */

import Phaser from 'phaser';

export interface Tex {
  key: string;
  w: number;
  h: number;
}

const TEXES: Tex[] = [];

export interface BirdDrawParams {
  key: string;
  w: number;
  h: number;
  body: number;
  belly: number;
  wing: number;
  beak: number;
  silhouette: 'plump' | 'sleek' | 'long' | 'round' | 'armored' | 'ghost' | 'large';
  armor: boolean;
  shimmer: boolean;
  ghostAlpha: number;
  eyeColor: number;
  extraFrames: number;
}

export function birdTexKey(key: string, frame: number, armorState = -1): string {
  return armorState >= 0 ? `${key}_a${armorState}_f${frame}` : `${key}_f${frame}`;
}

export function genBirdTexture(scene: Phaser.Scene, p: BirdDrawParams): void {
  const frames = 4 + p.extraFrames;
  const wingAngles = [-0.9, -0.35, 0.25, -0.35];
  for (let f = 0; f < frames; f++) {
    const canvas = document.createElement('canvas');
    canvas.width = p.w;
    canvas.height = p.h;
    const ctx = canvas.getContext('2d')!;
    ctx.globalAlpha = p.ghostAlpha;
    drawBird(ctx, p, wingAngles[f % 4] ?? -0.35, f, frames);
    const key = p.key + `_f${f}`;
    if (!scene.textures.exists(key)) scene.textures.addCanvas(key, canvas);
    TEXES.push({ key, w: p.w, h: p.h });
  }
  if (p.armor) {
    for (let a = 1; a <= 3; a++) {
      const canvas = document.createElement('canvas');
      canvas.width = p.w;
      canvas.height = p.h;
      const ctx = canvas.getContext('2d')!;
      drawArmor(ctx, p, a);
      const key = p.key + `_a${a}_f0`;
      if (!scene.textures.exists(key)) scene.textures.addCanvas(key, canvas);
      TEXES.push({ key, w: p.w, h: p.h });
    }
  }
}

function drawBird(
  ctx: CanvasRenderingContext2D,
  p: BirdDrawParams,
  wingAngle: number,
  frame: number,
  frames = 4,
): void {
  const cx = p.w / 2;
  const cy = p.h / 2;
  const s = Math.min(p.w, p.h) / 96; // design scale
  const facingRight = true;
  void facingRight;
  ctx.save();
  ctx.translate(cx, cy);
  const flapOff = [0, -2 * s, -4 * s, -2 * s][frame % 4] ?? 0;
  ctx.translate(0, flapOff);

  // tail
  ctx.fillStyle = shade(p.wing, -18);
  ctx.beginPath();
  if (p.silhouette === 'long' || p.silhouette === 'sleek') {
    ctx.moveTo(-20 * s, 0);
    ctx.lineTo(-44 * s, -8 * s);
    ctx.lineTo(-42 * s, 6 * s);
  } else {
    ctx.moveTo(-18 * s, 0);
    ctx.lineTo(-40 * s, -12 * s);
    ctx.lineTo(-44 * s, 0);
    ctx.lineTo(-40 * s, 12 * s);
  }
  ctx.closePath();
  ctx.fill();

  // body
  const bw =
    (p.silhouette === 'plump' || p.silhouette === 'round' || p.silhouette === 'large' ? 26 : 22) *
    s;
  const bh = (p.silhouette === 'sleek' ? 12 : p.silhouette === 'long' ? 14 : 18) * s;
  ctx.fillStyle = css(p.body);
  ctx.beginPath();
  ctx.ellipse(0, 0, bw, bh, 0, 0, Math.PI * 2);
  ctx.fill();
  // belly highlight
  ctx.fillStyle = css(p.belly, 0.9);
  ctx.beginPath();
  ctx.ellipse(4 * s, 4 * s, bw * 0.7, bh * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();

  // head
  const hx = 24 * s;
  const hy = -8 * s;
  ctx.fillStyle = css(p.body);
  ctx.beginPath();
  ctx.arc(hx, hy, 11 * s, 0, Math.PI * 2);
  ctx.fill();
  // beak
  ctx.fillStyle = css(p.beak);
  ctx.beginPath();
  ctx.moveTo(hx + 8 * s, hy - 3 * s);
  ctx.lineTo(hx + 22 * s, hy + 1 * s);
  ctx.lineTo(hx + 8 * s, hy + 5 * s);
  ctx.closePath();
  ctx.fill();
  // eye
  ctx.fillStyle = '#101014';
  ctx.beginPath();
  ctx.arc(hx + 4 * s, hy - 2 * s, 2.6 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(hx + 5 * s, hy - 3 * s, 1 * s, 0, Math.PI * 2);
  ctx.fill();

  // wing (animated)
  ctx.save();
  ctx.translate(-2 * s, -4 * s);
  ctx.rotate(wingAngle);
  ctx.fillStyle = css(p.wing);
  ctx.beginPath();
  ctx.ellipse(0, -14 * s, 10 * s, 22 * s, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = css(p.belly, 0.55);
  ctx.beginPath();
  ctx.ellipse(1 * s, -16 * s, 6 * s, 15 * s, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // legs when flying (trailing)
  ctx.strokeStyle = shade(p.beak, -25);
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.moveTo(2 * s, 10 * s);
  ctx.lineTo(-10 * s, 20 * s);
  ctx.moveTo(-2 * s, 10 * s);
  ctx.lineTo(-14 * s, 18 * s);
  ctx.stroke();

  if (p.shimmer) {
    ctx.fillStyle = 'rgba(255,240,180,0.9)';
    for (let i = 0; i < 5; i++) {
      const a = (frame / frames) * Math.PI * 2 + i;
      star(ctx, Math.cos(a) * 16 * s, Math.sin(a) * 10 * s - 4 * s, 3 * s);
    }
  }
  ctx.restore();
}

function drawArmor(ctx: CanvasRenderingContext2D, p: BirdDrawParams, armorState: number): void {
  const s = Math.min(p.w, p.h) / 96;
  const cx = p.w / 2;
  const cy = p.h / 2;
  ctx.save();
  ctx.translate(cx, cy);
  const plates = armorState === 1 ? 3 : armorState === 2 ? 2 : 1;
  ctx.fillStyle = 'rgba(150,162,172,0.95)';
  ctx.strokeStyle = '#2a2f36';
  ctx.lineWidth = 2 * s;
  for (let i = 0; i < plates; i++) {
    const px = (-8 + i * 10) * s;
    ctx.beginPath();
    ctx.ellipse(px, -6 * s, 9 * s, 12 * s, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // rivets
    ctx.fillStyle = '#3a4048';
    ctx.beginPath();
    ctx.arc(px, -10 * s, 1.6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(150,162,172,0.95)';
  }
  // crack lines based on damage
  ctx.strokeStyle = 'rgba(20,20,26,0.9)';
  ctx.lineWidth = 1.4 * s;
  const cracks = armorState; // 1..3
  for (let i = 0; i < cracks; i++) {
    ctx.beginPath();
    ctx.moveTo((-6 + i * 8) * s, (-14 + i * 3) * s);
    ctx.lineTo((-2 + i * 9) * s, (-2 + i * 2) * s);
    ctx.lineTo((-8 + i * 10) * s, (6 + i) * s);
    ctx.stroke();
  }
  ctx.restore();
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rr = i % 2 === 0 ? r : r * 0.4;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

// ---------------------------------------------------------------------------
// Environment props
// ---------------------------------------------------------------------------

export function genPropTexture(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): void {
  if (scene.textures.exists(key)) return;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);
  scene.textures.addCanvas(key, canvas);
  TEXES.push({ key, w, h });
}

function css(hex: number, alpha = 1): string {
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}
function shade(hex: number, amt: number): string {
  const r = clampByte(((hex >> 16) & 255) + amt);
  const g = clampByte(((hex >> 8) & 255) + amt);
  const b = clampByte((hex & 255) + amt);
  return `rgb(${r},${g},${b})`;
}
function clampByte(v: number): number {
  return Math.max(0, Math.min(255, v));
}

export { css as texCss, shade as texShade };
