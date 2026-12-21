/**
 * Animated decor sprites: cloud, fog bank, foreground tufts, glow plant, tileable wave
 * strip and water shimmer. Clouds/fog are white/grey with fully transparent edges.
 */
import type { Ctx2D, EnvFrameRequest } from '../../contracts';
import { css } from '../kit';
import { srand } from './style';

function softBlob(
  ctx: Ctx2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rgb: number,
  alpha: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, css(rgb, alpha));
  g.addColorStop(0.55, css(rgb, alpha * 0.7));
  g.addColorStop(1, css(rgb, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function cloud(ctx: Ctx2D, req: EnvFrameRequest): void {
  const r = srand(200 + req.frame);
  const hw = req.w / 2 - 6;
  const hh = req.h / 2 - 6;
  const blobs: [number, number, number][] = [];
  const n = 22 + req.frame * 3;
  const span = 300 + req.frame * 30;
  for (let i = 0; i < n; i++) {
    const u = r();
    const env = Math.sin(u * Math.PI);
    const x = (u - 0.5) * span;
    let rad = 30 + env * (46 + r() * 30);
    const y = 34 - env * (50 + req.frame * 8) * r() - rad * 0.2;
    rad = Math.min(rad, hw - Math.abs(x), hh - Math.abs(y));
    if (rad > 8) blobs.push([x, y, rad]);
  }
  for (const [x, y, rad] of blobs) {
    const sy = Math.min(y + rad * 0.3, hh - rad * 0.9);
    softBlob(ctx, x + rad * 0.15, sy, rad * 0.95, rad * 0.8, 0xb9c0cc, 0.35);
  }
  for (const [x, y, rad] of blobs) softBlob(ctx, x, y, rad, rad, 0xffffff, 0.55);
  for (const [x, y, rad] of blobs) {
    if (y < 10) softBlob(ctx, x - rad * 0.2, y - rad * 0.2, rad * 0.55, rad * 0.55, 0xffffff, 0.35);
  }
}

export function fogBank(ctx: Ctx2D, req: EnvFrameRequest): void {
  const r = srand(300 + req.frame);
  const hw = req.w / 2;
  const hh = req.h / 2;
  for (let i = 0; i < 46; i++) {
    const x = (r() - 0.5) * (hw * 1.5);
    const y = (r() - 0.5) * hh * 0.35;
    let rx = 140 + r() * 120;
    rx = Math.min(rx, hw - Math.abs(x) - 4);
    const ry = Math.min(rx * 0.35, hh - Math.abs(y) - 4);
    if (rx < 20 || ry < 10) continue;
    softBlob(ctx, x, y, rx, ry, i % 3 === 0 ? 0xe6e6ea : 0xffffff, 0.2);
  }
}

interface TuftOpts {
  count: number;
  hMin: number;
  hMax: number;
  spread: number;
  lean: number;
  width: number;
}

function tuftPath(seed: number, o: TuftOpts, dx: number): Path2D {
  const r = srand(seed);
  const p = new Path2D();
  for (let i = 0; i < o.count; i++) {
    const bx = (r() - 0.5) * o.spread;
    const h = o.hMin + r() * (o.hMax - o.hMin);
    const tx = bx + (r() - 0.5) * h * 0.5 + o.lean * h;
    const w = o.width * (0.7 + r() * 0.6);
    p.moveTo(bx - w + dx, 0);
    p.quadraticCurveTo(bx + (tx - bx) * 0.3 - w * 0.3 + dx, -h * 0.55, tx + dx, -h);
    p.quadraticCurveTo(bx + (tx - bx) * 0.3 + w * 0.3 + dx, -h * 0.5, bx + w + dx, 0);
    p.closePath();
  }
  return p;
}

export function reedTuft(ctx: Ctx2D, req: EnvFrameRequest): void {
  const seed = 400 + req.frame;
  const o: TuftOpts = { count: 16, hMin: 120, hMax: 270, spread: 60, lean: 0.12 * (req.frame - 1), width: 5 };
  ctx.fillStyle = 'rgba(224,160,90,0.75)';
  ctx.fill(tuftPath(seed, o, -2.5));
  ctx.fillStyle = '#241e1a';
  ctx.fill(tuftPath(seed, o, 0));
  const r = srand(seed + 50);
  for (let i = 0; i < 3; i++) {
    const x = (r() - 0.5) * 40;
    const h = 200 + r() * 80;
    const lean = (r() - 0.5) * 30;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + lean * 0.3, -h * 0.5, x + lean, -h);
    ctx.strokeStyle = '#241e1a';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x + lean, -h + 16, 6, 18, lean * 0.004, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(224,160,90,0.8)';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + lean + 2, -h + 17, 6, 18, lean * 0.004, 0, Math.PI * 2);
    ctx.fillStyle = '#2e241e';
    ctx.fill();
  }
}

export function grassTuft(ctx: Ctx2D, req: EnvFrameRequest): void {
  const seed = 500 + req.frame;
  const back: TuftOpts = { count: 14, hMin: 60, hMax: 140, spread: 70, lean: 0.35, width: 4 };
  const fore: TuftOpts = { count: 10, hMin: 40, hMax: 110, spread: 60, lean: 0.45, width: 3.5 };
  ctx.fillStyle = '#3e5238';
  ctx.fill(tuftPath(seed, back, 0));
  ctx.fillStyle = 'rgba(214,226,170,0.8)';
  ctx.fill(tuftPath(seed + 7, fore, -2));
  ctx.fillStyle = '#6f8a5a';
  ctx.fill(tuftPath(seed + 7, fore, 0));
  const r = srand(seed + 9);
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const x = (r() - 0.5) * 50;
    const h = 90 + r() * 50;
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + h * 0.15, -h * 0.6, x + h * 0.35, -h);
  }
  ctx.strokeStyle = '#c9b27a';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

export function glowPlant(ctx: Ctx2D, req: EnvFrameRequest): void {
  const r = srand(600 + req.frame);
  const stems: [number, number, number, number][] = [];
  const n = 5 + req.frame;
  for (let i = 0; i < n; i++) {
    const bx = (r() - 0.5) * 40;
    const h = 60 + r() * 110;
    const tx = bx + (r() - 0.5) * 70;
    stems.push([bx, h, tx, r()]);
  }
  const fronds = new Path2D();
  const rim = new Path2D();
  for (const [bx, h, tx] of stems) {
    for (const [p, d] of [
      [rim, -1.5],
      [fronds, 0],
    ] as const) {
      p.moveTo(bx - 3 + d, 0);
      p.quadraticCurveTo(bx + (tx - bx) * 0.2 + d, -h * 0.6, tx + d, -h);
      p.quadraticCurveTo(bx + (tx - bx) * 0.2 + 4 + d, -h * 0.55, bx + 3 + d, 0);
      p.closePath();
      for (let k = 1; k < 4; k++) {
        const t = k / 4;
        const px = bx + (tx - bx) * t * t;
        const py = -h * t;
        const side = k % 2 ? 1 : -1;
        p.moveTo(px + d, py);
        p.quadraticCurveTo(px + side * 12 + d, py - 8, px + side * 20 + d, py - 2);
        p.quadraticCurveTo(px + side * 10 + d, py + 2, px + d, py + 3);
        p.closePath();
      }
    }
  }
  ctx.fillStyle = 'rgba(110,220,200,0.55)';
  ctx.fill(rim);
  ctx.fillStyle = '#121a36';
  ctx.fill(fronds);
  for (const [, h, tx, k] of stems) {
    const col = k < 0.7 ? 0x7fe3c6 : 0xb58cff;
    const x = Math.max(-48, Math.min(48, tx));
    const y = -h - 4;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 14);
    g.addColorStop(0, css(col, 0.75));
    g.addColorStop(1, css(col, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y, 5, 6.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = css(col);
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#0b1026';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x - 1.5, y - 2, 1.8, 0, Math.PI * 2);
    ctx.fillStyle = '#f0fffb';
    ctx.fill();
  }
}

export function waveStrip(ctx: Ctx2D, req: EnvFrameRequest): void {
  const W = req.w;
  const H = req.h;
  const TAU = Math.PI * 2;
  const crest = (x: number): number =>
    34 + Math.sin((TAU * x * 3) / W) * 8 + Math.sin((TAU * x * 7) / W + 1) * 4;
  const g = ctx.createLinearGradient(0, 24, 0, H);
  g.addColorStop(0, '#5aa8b6');
  g.addColorStop(0.35, '#3a8599');
  g.addColorStop(1, '#2a6780');
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 4) ctx.lineTo(x, crest(x));
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  // foam cap
  ctx.beginPath();
  for (let x = 0; x <= W; x += 4) ctx.lineTo(x, crest(x) - 2);
  for (let x = W; x >= 0; x -= 4) ctx.lineTo(x, crest(x) + 7 + Math.sin((TAU * x * 11) / W) * 3);
  ctx.closePath();
  ctx.fillStyle = '#f4fbfa';
  ctx.fill();
  ctx.beginPath();
  for (let x = 0; x <= W; x += 4) ctx.lineTo(x, crest(x) + 6 + Math.sin((TAU * x * 11) / W) * 3);
  for (let x = W; x >= 0; x -= 4) ctx.lineTo(x, crest(x) + 11 + Math.sin((TAU * x * 5) / W) * 3);
  ctx.closePath();
  ctx.fillStyle = 'rgba(200,232,234,0.8)';
  ctx.fill();
  // curls at the 3 main peaks
  for (let k = 0; k < 3; k++) {
    const px = ((k + 0.25) / 3) * W;
    const py = crest(px);
    ctx.beginPath();
    ctx.arc(px + 10, py + 4, 9, Math.PI * 1.1, Math.PI * 2.3);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  // foam specks and dark swell lines (wrapped so the strip tiles)
  const r = srand(700);
  for (let i = 0; i < 70; i++) {
    const x = r() * W;
    const y = 50 + r() * (H - 56);
    const l = 6 + r() * 26;
    const white = r() < 0.55;
    for (const off of [-W, 0, W]) {
      ctx.beginPath();
      ctx.moveTo(x + off - l, y);
      ctx.quadraticCurveTo(x + off, y - 3, x + off + l, y);
      ctx.strokeStyle = white ? 'rgba(240,250,250,0.55)' : 'rgba(22,70,90,0.45)';
      ctx.lineWidth = white ? 1.8 : 2.6;
      ctx.stroke();
    }
  }
}

export function waterShimmer(ctx: Ctx2D, req: EnvFrameRequest): void {
  const W = req.w;
  const r = srand(800);
  ctx.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    const x = r() * W;
    const y = 6 + r() * (req.h - 12);
    const l = 3 + r() * 20;
    const a = 0.25 + r() * 0.65;
    const lw = 1.2 + r() * 2.2;
    for (const off of [-W, 0, W]) {
      if (x + off + l < 0 || x + off - l > W) continue;
      ctx.beginPath();
      ctx.moveTo(x + off - l, y);
      ctx.lineTo(x + off + l, y);
      ctx.strokeStyle = `rgba(255,248,225,${a.toFixed(3)})`;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  }
}
