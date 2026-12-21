/**
 * Boss-only drawing helpers layered on top of the shared creature kit: smooth spline paths,
 * rivets, steam / smoke puffs, sparkles, cartoon clang bursts, squint eyes and ribbons.
 */
import type { Ctx2D } from '../contracts';
import type { Pal, PathFn, Pt } from '../creatures/kit';
import {
  INK,
  TAU,
  burst,
  cel,
  celUnion,
  ellipsePath,
  ink,
  lighten,
  pal,
  rgba,
  shade,
} from '../creatures/kit';

/** Main outline width for boss silhouettes. */
export const BLW = 5.5;
/** Secondary detail outline width. */
export const DLW = 3.4;

/** Closed (or open) Catmull-Rom spline through points as a path. */
export function spline(pts: readonly Pt[], closed = true, tension = 1): PathFn {
  return (c) => {
    const n = pts.length;
    if (n < 2) return;
    const at = (i: number): Pt => {
      if (closed) return pts[((i % n) + n) % n] as Pt;
      return pts[Math.max(0, Math.min(n - 1, i))] as Pt;
    };
    c.beginPath();
    const p0 = at(0);
    c.moveTo(p0[0], p0[1]);
    const segs = closed ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const a = at(i - 1);
      const b = at(i);
      const d = at(i + 1);
      const e = at(i + 2);
      const k = tension / 6;
      c.bezierCurveTo(
        b[0] + (d[0] - a[0]) * k,
        b[1] + (d[1] - a[1]) * k,
        d[0] - (e[0] - b[0]) * k,
        d[1] - (e[1] - b[1]) * k,
        d[0],
        d[1],
      );
    }
    if (closed) c.closePath();
  };
}

/** Stroke an arbitrary path builder. */
export function strokeWith(ctx: Ctx2D, path: PathFn, lw: number, color = INK): void {
  ctx.save();
  path(ctx);
  ink(ctx, lw, color);
  ctx.restore();
}

/** Round rivet head; `hot` 0..1 turns it into a glowing orange-hot rivet. */
export function rivet(ctx: Ctx2D, x: number, y: number, r: number, base = '#9aa3b2', hot = 0): void {
  ctx.save();
  if (hot > 0) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
    g.addColorStop(0, rgba('#ffd35a', 0.75 * hot));
    g.addColorStop(0.45, rgba('#ff7a1f', 0.4 * hot));
    g.addColorStop(1, rgba('#ff5a1f', 0));
    ctx.fillStyle = g;
    ellipsePath(x, y, r * 3.2, r * 3.2)(ctx);
    ctx.fill();
  }
  const p = hot > 0 ? { base: '#ff9a2e', shadow: '#d9481f', light: '#fff0a0' } : pal(base, 0.4, 0.55);
  cel(ctx, ellipsePath(x, y, r, r), p, {
    shadow: [r * 0.35, r * 0.4],
    rim: [r * 0.12, r * 0.12],
    lw: Math.max(1.6, r * 0.55),
  });
  ctx.fillStyle = hot > 0 ? '#fffbe0' : 'rgba(255,255,255,0.85)';
  ellipsePath(x - r * 0.32, y - r * 0.34, r * 0.28, r * 0.22, -0.5)(ctx);
  ctx.fill();
  ctx.restore();
}

/** Cloud puff made of overlapping circles (steam, smoke, dust). */
export function puff(
  ctx: Ctx2D,
  x: number,
  y: number,
  r: number,
  p: Pal,
  rand: () => number,
  lobes = 5,
  alpha = 1,
  lw = DLW,
): void {
  const circles: Array<[number, number, number]> = [[x, y, r * 0.72]];
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * TAU + rand() * 0.6;
    const d = r * (0.42 + rand() * 0.18);
    circles.push([x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, r * (0.38 + rand() * 0.2)]);
  }
  const path: PathFn = (c) => {
    c.beginPath();
    for (const [cx, cy, cr] of circles) {
      c.moveTo(cx + cr, cy);
      c.arc(cx, cy, cr, 0, TAU);
    }
  };
  ctx.save();
  ctx.globalAlpha *= alpha;
  celUnion(ctx, path, p, { shadow: [r * 0.18, r * 0.22], rim: [r * 0.06, r * 0.07], lw });
  ctx.restore();
}

/** Four-pointed twinkle. */
export function sparkle(
  ctx: Ctx2D,
  x: number,
  y: number,
  r: number,
  color = '#fff3b0',
  rot = 0,
  lw = 0,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const k = r * 0.22;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(k, -k, r, 0);
  ctx.quadraticCurveTo(k, k, 0, r);
  ctx.quadraticCurveTo(-k, k, -r, 0);
  ctx.quadraticCurveTo(-k, -k, 0, -r);
  ctx.closePath();
  if (lw > 0) ink(ctx, lw * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

/** Radiating action lines around a point. */
export function actionLines(
  ctx: Ctx2D,
  x: number,
  y: number,
  r0: number,
  r1: number,
  n: number,
  rot: number,
  lw: number,
  color = INK,
  a0 = 0,
  a1 = TAU,
): void {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = rot + a0 + ((i + 0.5) / n) * (a1 - a0);
    const w = i % 2 === 0 ? 1 : 0.7;
    ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
    ctx.lineTo(x + Math.cos(a) * (r0 + (r1 - r0) * w), y + Math.sin(a) * (r0 + (r1 - r0) * w));
  }
  ink(ctx, lw, color);
  ctx.restore();
}

/** Big layered cartoon impact ("clang") star with speed ticks. */
export function clang(
  ctx: Ctx2D,
  x: number,
  y: number,
  r: number,
  rot: number,
  lw = DLW,
  hot = '#ffd84a',
): void {
  ctx.save();
  actionLines(ctx, x, y, r * 1.08, r * 1.42, 10, rot + 0.15, lw * 0.9);
  burst(ctx, x, y, r, 10, rot, hot, lw, 0.56);
  burst(ctx, x, y, r * 0.58, 8, rot + 0.3, '#fff6c8', lw * 0.8, 0.55);
  ctx.fillStyle = '#ffffff';
  ellipsePath(x - r * 0.12, y - r * 0.12, r * 0.14, r * 0.1, -0.6)(ctx);
  ctx.fill();
  ctx.restore();
}

/** Crushed "> <" squint eye. dir = 1 points right (">"), -1 points left ("<"). */
export function squintEye(
  ctx: Ctx2D,
  x: number,
  y: number,
  r: number,
  dir: 1 | -1,
  lw: number,
  color = INK,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.beginPath();
  ctx.moveTo(-r * 0.75, -r * 0.62);
  ctx.quadraticCurveTo(-r * 0.05, -r * 0.3, r * 0.7, 0);
  ctx.quadraticCurveTo(-r * 0.05, r * 0.3, -r * 0.75, r * 0.62);
  ink(ctx, lw, color);
  ctx.restore();
}

/** Ribbon following a centre line (scarves, straps). Returns the outline path. */
export function ribbonPath(pts: readonly Pt[], w0: number, w1: number): PathFn {
  const n = pts.length;
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)] as Pt;
    const b = pts[Math.min(n - 1, i + 1)] as Pt;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const d = Math.hypot(dx, dy) || 1;
    const t = n > 1 ? i / (n - 1) : 0;
    const w = (w0 + (w1 - w0) * t) / 2;
    const p = pts[i] as Pt;
    left.push([p[0] - (dy / d) * w, p[1] + (dx / d) * w]);
    right.push([p[0] + (dy / d) * w, p[1] - (dx / d) * w]);
  }
  return spline([...left, ...right.reverse()], true, 0.9);
}

/**
 * Crescent moon: circle (cx,cy,R) minus a circle of radius r whose centre sits `d` towards
 * the concave side. `rot` = 0 opens the crescent upward (horns up).
 */
export function crescentPath(cx: number, cy: number, R: number, r: number, d: number, rot = 0): PathFn {
  const yi = (r * r - R * R - d * d) / (2 * d);
  const xi = Math.sqrt(Math.max(0, R * R - yi * yi));
  const a0 = Math.atan2(yi, xi);
  const b0 = Math.atan2(yi + d, xi);
  return (c) => {
    c.beginPath();
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    const tx = (x: number, y: number): Pt => [cx + x * cs - y * sn, cy + x * sn + y * cs];
    const [sx, sy] = tx(-xi, yi);
    c.moveTo(sx, sy);
    c.arc(cx, cy, R, Math.PI - a0 + rot, a0 + rot, true);
    const [ix, iy] = tx(0, -d);
    c.arc(ix, iy, r, b0 + rot, Math.PI - b0 + rot, false);
    c.closePath();
  };
}

/** Palette with a stronger shadow for metal. */
export const metal = (base: string): Pal => ({ base, shadow: shade(base, 0.42), light: lighten(base, 0.55) });

/** Jagged crack polyline stroke with a light edge. */
export function crack(ctx: Ctx2D, pts: readonly Pt[], lw: number): void {
  ctx.save();
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x + 1.2, y + 1.2) : ctx.lineTo(x + 1.2, y + 1.2)));
  ink(ctx, lw * 0.8, 'rgba(255,255,255,0.55)');
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ink(ctx, lw);
  ctx.restore();
}
