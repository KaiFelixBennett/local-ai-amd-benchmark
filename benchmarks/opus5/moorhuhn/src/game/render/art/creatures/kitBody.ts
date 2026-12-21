/**
 * Drawing kit – bodies: wings, tails, feet, cartoon effects and animation helpers.
 */
import type { Ctx2D } from '../contracts';
import type { Pal, PathFn, Pt } from './kitCore';
import { INK, LW, TAU, cel, clamp, ellipsePath, ink, leafPath, lerp, pal, rgba } from './kitCore';

/* ----------------------------------------------------------------- wings */

export interface WingOpts {
  root: Pt;
  len: number;
  chord: number;
  /** Direction of the wing tip from the root (radians). */
  angle: number;
  pal: Pal;
  feathers?: number;
  /** Offset of the rear attachment point relative to root. */
  back?: Pt;
  /** Bulge of the leading edge (positive = rounder). */
  bulge?: number;
  /** Tip lag: positive bends the leading edge toward the back. */
  bend?: number;
  lw?: number;
  /** Relative length of feather scallops. */
  scallop?: number;
  lines?: boolean;
  /** Colour for dark primary feather tips. */
  tipColor?: string;
}

interface WingGeo {
  path: PathFn;
  lines: Array<[number, number, number, number]>;
  tip: Pt;
}

function wingGeometry(o: WingOpts): WingGeo {
  const [rx, ry] = o.root;
  const ux = Math.cos(o.angle);
  const uy = Math.sin(o.angle);
  const tx = rx + ux * o.len;
  const ty = ry + uy * o.len;
  const [bxo, byo] = o.back ?? [-o.chord, o.chord * 0.25];
  const bx = rx + bxo;
  const by = ry + byo;
  // leading edge normal away from the back point
  let lnx = -uy;
  let lny = ux;
  if (lnx * bxo + lny * byo > 0) {
    lnx = -lnx;
    lny = -lny;
  }
  const bend = o.bend ?? 0;
  const bulge = o.bulge ?? 0.2;
  const c1x = rx + ux * o.len * 0.45 + lnx * o.len * (bulge - bend * 0.2);
  const c1y = ry + uy * o.len * 0.45 + lny * o.len * (bulge - bend * 0.2);
  // trailing edge from tip to back point
  const vx = bx - tx;
  const vy = by - ty;
  const vd = Math.hypot(vx, vy) || 1;
  let nx = -vy / vd;
  let ny = vx / vd;
  if (nx * (rx - tx) + ny * (ry - ty) > 0) {
    nx = -nx;
    ny = -ny;
  }
  const c2x = (tx + bx) / 2 + nx * o.chord * 0.35;
  const c2y = (ty + by) / 2 + ny * o.chord * 0.35;
  const n = o.feathers ?? 5;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = (1 - t) * (1 - t);
    const b = 2 * (1 - t) * t;
    const c = t * t;
    pts.push([a * tx + b * c2x + c * bx, a * ty + b * c2y + c * by]);
  }
  const sc = (o.scallop ?? 1) * o.chord * 0.2;
  const lines: Array<[number, number, number, number]> = [];
  for (let i = 1; i < n; i++) {
    const [px, py] = pts[i] as [number, number];
    const k = 0.42;
    lines.push([px, py, px + (rx - px) * k, py + (ry - py) * k]);
  }
  const path: PathFn = (ctx) => {
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo((bx + rx) / 2 + lnx * 2, (by + ry) / 2 + lny * 2, rx, ry);
    ctx.quadraticCurveTo(c1x, c1y, tx, ty);
    for (let i = 0; i < n; i++) {
      const [ax, ay] = pts[i] as [number, number];
      const [qx, qy] = pts[i + 1] as [number, number];
      const t = i / n;
      const s = sc * (1.25 - 0.6 * t);
      // pointed-round feather: bulge outward and slightly toward the tip
      const dx = qx - ax;
      const dy = qy - ay;
      ctx.bezierCurveTo(
        ax + nx * s * 1.2 - dx * 0.15,
        ay + ny * s * 1.2 - dy * 0.15,
        qx + nx * s,
        qy + ny * s,
        qx,
        qy,
      );
    }
    ctx.closePath();
  };
  return { path, lines, tip: [tx, ty] };
}

export function wing(ctx: Ctx2D, o: WingOpts): Pt {
  const geo = wingGeometry(o);
  const lw = o.lw ?? LW;
  cel(ctx, geo.path, o.pal, { shadow: [3.5, 4.5], rim: [1.6, 2], noInk: true });
  if (o.tipColor) {
    ctx.save();
    geo.path(ctx);
    ctx.clip();
    ctx.fillStyle = o.tipColor;
    const [tx, ty] = geo.tip;
    ellipsePath(tx, ty, o.len * 0.42, o.len * 0.42)(ctx);
    ctx.fill();
    ctx.restore();
  }
  if (o.lines !== false) {
    ctx.save();
    geo.path(ctx);
    ctx.clip();
    ctx.beginPath();
    for (const [x0, y0, x1, y1] of geo.lines) {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
    }
    ink(ctx, Math.max(1.3, lw * 0.45), rgba(INK, 0.55));
    ctx.restore();
  }
  geo.path(ctx);
  ink(ctx, lw);
  return geo.tip;
}

/** Fan of tail feathers. `angle` points away from the body (usually ~PI). */
export function tailFan(
  ctx: Ctx2D,
  base: Pt,
  angle: number,
  len: number,
  spread: number,
  count: number,
  p: Pal,
  width = 7,
  lw = LW,
): void {
  const [x, y] = base;
  const order: number[] = [];
  for (let i = 0; i < count; i++) order.push(i);
  // outer feathers first, centre last
  order.sort((a, b) => Math.abs(b - (count - 1) / 2) - Math.abs(a - (count - 1) / 2));
  for (const i of order) {
    const t = count > 1 ? i / (count - 1) - 0.5 : 0;
    const a = angle + spread * t;
    const l = len * (1 - Math.abs(t) * 0.35);
    cel(ctx, leafPath(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, width, 0.62), p, {
      shadow: [2, 3],
      rim: [1, 1.2],
      lw,
    });
  }
}

/* ------------------------------------------------------------ extremities */

export function foot(
  ctx: Ctx2D,
  x: number,
  y: number,
  angle: number,
  len: number,
  color = '#e39a3b',
  lw = LW,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const draw = (): void => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len, 0);
    ctx.moveTo(len, 0);
    ctx.lineTo(len + len * 0.4, -len * 0.25);
    ctx.moveTo(len, 0);
    ctx.lineTo(len + len * 0.45, len * 0.08);
    ctx.moveTo(len, 0);
    ctx.lineTo(len + len * 0.35, len * 0.35);
  };
  draw();
  ink(ctx, lw + 3);
  draw();
  ink(ctx, lw, color);
  ctx.restore();
}

/* ----------------------------------------------------------------- effects */

export const starPath =
  (x: number, y: number, ro: number, ri: number, rot = 0, n = 5): PathFn =>
  (c) => {
    c.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const r = i % 2 === 0 ? ro : ri;
      const a = rot - Math.PI / 2 + (i * Math.PI) / n;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
  };

export function star(ctx: Ctx2D, x: number, y: number, r: number, rot = 0, fill = '#ffd84a', lw = 2.4): void {
  ctx.save();
  ctx.lineJoin = 'round';
  cel(ctx, starPath(x, y, r, r * 0.48, rot), pal(fill, 0.28, 0.5), {
    shadow: [r * 0.25, r * 0.3],
    rim: [r * 0.1, r * 0.1],
    lw,
  });
  ctx.restore();
}

/** Orbiting cartoon stars. */
export function dizzyStars(
  ctx: Ctx2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  phase: number,
  count = 3,
  size = 7,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  ctx.setLineDash([4, 5]);
  ink(ctx, 1.5, rgba('#fff3b0', 0.6));
  ctx.setLineDash([]);
  for (let i = 0; i < count; i++) {
    const a = phase * TAU + (i * TAU) / count;
    const depth = (Math.sin(a) + 1) / 2;
    star(
      ctx,
      cx + Math.cos(a) * rx,
      cy + Math.sin(a) * ry,
      size * (0.75 + depth * 0.35),
      a * 0.7,
      '#ffd84a',
      2,
    );
  }
  ctx.restore();
}

/** Spiky dishevelled feather tufts around an ellipse (draw BEFORE the body). */
export function puffTufts(
  ctx: Ctx2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rand: () => number,
  count: number,
  len: number,
  p: Pal,
  a0 = 0,
  a1 = TAU,
  lw = LW * 0.8,
): void {
  for (let i = 0; i < count; i++) {
    const a = a0 + ((i + 0.5 + (rand() - 0.5) * 0.6) / count) * (a1 - a0);
    const l = len * (0.6 + rand() * 0.6);
    const bx = cx + Math.cos(a) * rx * 0.8;
    const by = cy + Math.sin(a) * ry * 0.8;
    const ex = cx + Math.cos(a) * (rx + l);
    const ey = cy + Math.sin(a) * (ry + l);
    cel(ctx, leafPath(bx, by, ex, ey, 4 + l * 0.18, 0.55), p, { shadow: [1.5, 2], rim: [0.8, 0.8], lw });
  }
}

/** A loose floating feather with quill. */
export function looseFeather(
  ctx: Ctx2D,
  x: number,
  y: number,
  len: number,
  rot: number,
  p: Pal,
  lw = 2.4,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const path: PathFn = (c) => {
    c.beginPath();
    c.moveTo(-len / 2, 0);
    c.bezierCurveTo(-len * 0.2, -len * 0.32, len * 0.35, -len * 0.26, len / 2, 0);
    c.bezierCurveTo(len * 0.3, len * 0.2, -len * 0.25, len * 0.22, -len / 2, 0);
    c.closePath();
  };
  cel(ctx, path, p, { shadow: [1.5, 2], rim: [0.8, 0.8], lw });
  ctx.beginPath();
  ctx.moveTo(-len * 0.62, len * 0.04);
  ctx.quadraticCurveTo(0, -len * 0.05, len * 0.45, 0);
  ink(ctx, 1.4, rgba(INK, 0.8));
  ctx.beginPath();
  ctx.moveTo(len * 0.05, -len * 0.18);
  ctx.lineTo(len * 0.12, -len * 0.05);
  ctx.moveTo(-len * 0.1, len * 0.16);
  ctx.lineTo(-len * 0.02, len * 0.03);
  ink(ctx, 1.2, rgba(INK, 0.6));
  ctx.restore();
}

export function sweatDrop(ctx: Ctx2D, x: number, y: number, s: number, rot = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const path: PathFn = (c) => {
    c.beginPath();
    c.moveTo(0, -s);
    c.bezierCurveTo(s * 0.5, -s * 0.2, s * 0.7, s * 0.4, 0, s * 0.7);
    c.bezierCurveTo(-s * 0.7, s * 0.4, -s * 0.5, -s * 0.2, 0, -s);
    c.closePath();
  };
  cel(
    ctx,
    path,
    { base: '#9fd8f5', shadow: '#5fa0d0', light: '#e8f8ff' },
    {
      shadow: [s * 0.25, s * 0.3],
      rim: [0.5, 0.5],
      lw: 2,
    },
  );
  ctx.restore();
}

/** Jagged cartoon impact burst. */
export function burst(
  ctx: Ctx2D,
  x: number,
  y: number,
  r: number,
  points: number,
  rot: number,
  fill: string,
  lw = 2.5,
  inner = 0.55,
): void {
  cel(ctx, starPath(x, y, r, r * inner, rot, points), pal(fill, 0.25, 0.55), {
    shadow: [r * 0.15, r * 0.18],
    rim: [r * 0.06, r * 0.06],
    lw,
  });
}

/** Horizontal motion streaks behind a fast flyer. */
export function speedLines(
  ctx: Ctx2D,
  x: number,
  y: number,
  len: number,
  n: number,
  gap: number,
  alpha = 0.5,
): void {
  ctx.save();
  ctx.globalAlpha *= alpha;
  for (let i = 0; i < n; i++) {
    const yy = y + (i - (n - 1) / 2) * gap;
    const l = len * (1 - Math.abs(i - (n - 1) / 2) * 0.25);
    ctx.beginPath();
    ctx.moveTo(x, yy);
    ctx.lineTo(x - l, yy);
    ink(ctx, 2.2, '#ffffff');
  }
  ctx.restore();
}

/* --------------------------------------------------------------- animation */

export interface Flight {
  /** Cycle phase 0..1. */
  p: number;
  /** 0 = wings up, 1 = wings down. */
  down: number;
  /** Vertical body offset (±2.5 px). */
  bob: number;
  /** Squash / stretch amount (-1..1). */
  sq: number;
  /** Positive during the downstroke. */
  vel: number;
}

export function flight(frame: number, frames: number): Flight {
  const p = frames > 0 ? (((frame % frames) + frames) % frames) / frames : 0;
  const down = (1 - Math.cos(TAU * p)) / 2;
  return { p, down, bob: Math.cos(TAU * p) * 2.5, sq: Math.sin(TAU * p), vel: Math.sin(TAU * p) };
}

/** Interpolated wing tip angle between an up and a down direction (through the back). */
export const wingAngle = (down: number, up = -1.75, dn = -4.2): number => lerp(up, dn, down);

/** Hit progress 0..1 over the frames. */
export const hitT = (frame: number, frames: number): number =>
  frames > 1 ? clamp(frame / (frames - 1), 0, 1) : 1;
