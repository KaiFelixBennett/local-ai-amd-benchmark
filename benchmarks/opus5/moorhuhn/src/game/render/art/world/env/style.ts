/**
 * Shared cel-shading / outline helpers for environment object sprites.
 * Style bible: warm dark outline, one hue-shifted shadow tone, one highlight tone,
 * light from the upper left.
 */
import type { Ctx2D, Rand } from '../../contracts';
import { css, mix } from '../kit';
import type { ColorIn } from '../kit';

export const OUT = '#2a1b12';
export const OUTLINE_W = 3.5;

export interface Tones {
  base: string;
  shadow: string;
  light: string;
}

/** Derive a cel tone set: shadow shifts toward purple/blue, light toward warm cream. */
export function tones(base: ColorIn, shadowAmt = 0.42, lightAmt = 0.38): Tones {
  const shadow = mix(mix(base, 0x2e2250, shadowAmt), 0x000000, 0.08);
  return { base: css(base), shadow: css(shadow), light: css(mix(base, 0xfff3cf, lightAmt)) };
}

/** Deterministic PRNG for sprite painters (they receive no Rand). */
export function srand(seed: number): Rand {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface CelOpts {
  /** Shadow offset: the shadow crescent appears on the side opposite to this shift. */
  sx?: number;
  sy?: number;
  /** Highlight offset. */
  hx?: number;
  hy?: number;
  lw?: number;
  outline?: boolean;
  rule?: CanvasFillRule;
  /** Extra painting inside the clipped shape before the outline. */
  detail?: (ctx: Ctx2D) => void;
}

/**
 * Fill a path in three cel tones: highlight rim upper-left, base, shadow lower-right,
 * then stroke the warm dark outline.
 */
export function cel(ctx: Ctx2D, path: Path2D, t: Tones, o: CelOpts = {}): void {
  const sx = o.sx ?? 7;
  const sy = o.sy ?? 6;
  const hx = o.hx ?? 4;
  const hy = o.hy ?? 4;
  const rule = o.rule ?? 'nonzero';
  ctx.save();
  ctx.clip(path, rule);
  ctx.fillStyle = t.shadow;
  ctx.fillRect(-4000, -4000, 8000, 8000);
  ctx.save();
  ctx.translate(-sx, -sy);
  ctx.clip(path, rule);
  ctx.fillStyle = t.light;
  ctx.fillRect(-4000, -4000, 8000, 8000);
  ctx.translate(sx + hx, sy + hy);
  ctx.fillStyle = t.base;
  ctx.fill(path, rule);
  ctx.restore();
  if (o.detail) o.detail(ctx);
  ctx.restore();
  if (o.outline !== false) stroke(ctx, path, o.lw ?? OUTLINE_W);
}

export function stroke(ctx: Ctx2D, path: Path2D, lw = OUTLINE_W, color = OUT): void {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = lw;
  ctx.strokeStyle = color;
  ctx.stroke(path);
}

export function fillPath(ctx: Ctx2D, path: Path2D, color: string | CanvasGradient): void {
  ctx.fillStyle = color;
  ctx.fill(path);
}

export function circle(x: number, y: number, r: number): Path2D {
  const p = new Path2D();
  p.arc(x, y, r, 0, Math.PI * 2);
  return p;
}

export function ellipse(x: number, y: number, rx: number, ry: number, rot = 0): Path2D {
  const p = new Path2D();
  p.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2);
  return p;
}

export function rrect(x: number, y: number, w: number, h: number, r = 3): Path2D {
  const p = new Path2D();
  const rr = Math.min(r, w / 2, h / 2);
  p.moveTo(x + rr, y);
  p.lineTo(x + w - rr, y);
  p.quadraticCurveTo(x + w, y, x + w, y + rr);
  p.lineTo(x + w, y + h - rr);
  p.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  p.lineTo(x + rr, y + h);
  p.quadraticCurveTo(x, y + h, x, y + h - rr);
  p.lineTo(x, y + rr);
  p.quadraticCurveTo(x, y, x + rr, y);
  p.closePath();
  return p;
}

/** Closed polygon; with `round` > 0 the corners are softened with quadratic curves. */
export function poly(pts: readonly (readonly [number, number])[], round = 0): Path2D {
  const p = new Path2D();
  const n = pts.length;
  if (round <= 0) {
    pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
    p.closePath();
    return p;
  }
  const mid = (i: number): [number, number] => {
    const a = pts[i % n]!;
    const b = pts[(i + 1) % n]!;
    return [a[0] + (b[0] - a[0]) * 0.5, a[1] + (b[1] - a[1]) * 0.5];
  };
  const start = mid(n - 1);
  p.moveTo(start[0], start[1]);
  for (let i = 0; i < n; i++) {
    const c = pts[i]!;
    const m = mid(i);
    p.quadraticCurveTo(c[0], c[1], m[0], m[1]);
  }
  p.closePath();
  return p;
}

/** Tilted plank (quad) between two centre points with thickness. */
export function plank(x0: number, y0: number, x1: number, y1: number, th: number): Path2D {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const l = Math.hypot(dx, dy) || 1;
  const nx = (-dy / l) * th * 0.5;
  const ny = (dx / l) * th * 0.5;
  return poly([
    [x0 + nx, y0 + ny],
    [x1 + nx, y1 + ny],
    [x1 - nx, y1 - ny],
    [x0 - nx, y0 - ny],
  ]);
}

/** Soft radial glow blob. */
export function glowDot(ctx: Ctx2D, x: number, y: number, r: number, color: ColorIn, alpha: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, css(color, alpha));
  g.addColorStop(0.4, css(color, alpha * 0.45));
  g.addColorStop(1, css(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Wood grain lines inside a clipped area. */
export function grain(
  ctx: Ctx2D,
  rand: Rand,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  vertical = true,
  count = 4,
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    if (vertical) {
      const gx = x + w * (0.15 + 0.7 * rand());
      const y0 = y + h * rand() * 0.3;
      const y1 = y + h * (0.6 + rand() * 0.4);
      ctx.moveTo(gx, y0);
      ctx.quadraticCurveTo(gx + (rand() - 0.5) * 4, (y0 + y1) / 2, gx + (rand() - 0.5) * 3, y1);
    } else {
      const gy = y + h * (0.2 + 0.6 * rand());
      const x0 = x + w * rand() * 0.3;
      const x1 = x + w * (0.6 + rand() * 0.4);
      ctx.moveTo(x0, gy);
      ctx.quadraticCurveTo((x0 + x1) / 2, gy + (rand() - 0.5) * 4, x1, gy + (rand() - 0.5) * 3);
    }
  }
  ctx.stroke();
}

/** Small nail / rivet dot. */
export function nail(ctx: Ctx2D, x: number, y: number, r = 2.2): void {
  ctx.fillStyle = OUT;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,240,210,0.6)';
  ctx.beginPath();
  ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.4, 0, Math.PI * 2);
  ctx.fill();
}

/** Simple contact shadow ellipse on the ground under an object. */
export function contactShadow(ctx: Ctx2D, x: number, y: number, rx: number, ry: number, alpha = 0.35): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
  g.addColorStop(0, `rgba(30,20,30,${alpha})`);
  g.addColorStop(1, 'rgba(30,20,30,0)');
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  ctx.translate(-x, -y);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
