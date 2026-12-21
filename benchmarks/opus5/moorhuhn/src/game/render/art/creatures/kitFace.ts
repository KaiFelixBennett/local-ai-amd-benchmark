/**
 * Drawing kit – faces: eyes, brows, beaks, tongues, blush.
 */
import type { Ctx2D } from '../contracts';
import type { Pal, PathFn, Pt } from './kitCore';
import { INK, LW, TAU, cel, ellipsePath, gloss, ink, rgba, shade } from './kitCore';

/* ------------------------------------------------------------------ eyes */

export type EyeKind = 'open' | 'x' | 'spiral' | 'closed' | 'happy' | 'glow';

export interface EyeOpts {
  r: number;
  ry?: number;
  kind?: EyeKind;
  /** Pupil offset in units of r (-1..1). */
  look?: Pt;
  pupil?: number;
  iris?: string;
  /** Upper lid closure 0..1. */
  lid?: number;
  lidTilt?: number;
  lidColor?: string;
  lower?: number;
  lw?: number;
  phase?: number;
  glow?: string;
}

export function eye(ctx: Ctx2D, x: number, y: number, o: EyeOpts): void {
  const r = o.r;
  const ry = o.ry ?? r * 1.12;
  const lw = o.lw ?? Math.max(2, LW * 0.75);
  const kind = o.kind ?? 'open';
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (kind === 'closed' || kind === 'happy') {
    ctx.beginPath();
    const s = kind === 'happy' ? -1 : 1;
    ctx.moveTo(-r, -s * r * 0.1);
    ctx.quadraticCurveTo(0, s * r * 0.9, r, -s * r * 0.1);
    ink(ctx, lw * 1.1);
    ctx.restore();
    return;
  }
  const sclera = ellipsePath(0, 0, r, ry);
  cel(
    ctx,
    sclera,
    { base: '#ffffff', shadow: '#dcd2e8', light: '#ffffff' },
    {
      shadow: [r * 0.22, r * 0.28],
      rim: [0.1, 0.1],
      noInk: true,
    },
  );
  const [lx, ly] = o.look ?? [0.15, 0];
  if (kind === 'open' || kind === 'glow') {
    ctx.save();
    sclera(ctx);
    ctx.clip();
    const px = lx * r * 0.45;
    const py = ly * ry * 0.45;
    if (kind === 'glow') {
      const g = ctx.createRadialGradient(px, py, 0, px, py, r * 0.95);
      const gc = o.glow ?? '#7ff5dc';
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, gc);
      g.addColorStop(1, shade(gc, 0.45));
      ctx.fillStyle = g;
      ellipsePath(px, py, r * 0.8, r * 0.85)(ctx);
      ctx.fill();
      ctx.fillStyle = '#10302c';
      ellipsePath(px, py, r * (o.pupil ?? 0.28) * 0.7, r * (o.pupil ?? 0.28))(ctx);
      ctx.fill();
    } else {
      if (o.iris) {
        ctx.fillStyle = o.iris;
        ellipsePath(px, py, r * 0.64, r * 0.68)(ctx);
        ctx.fill();
      }
      ctx.fillStyle = '#1c120c';
      const pr = r * (o.pupil ?? 0.44);
      ellipsePath(px, py, pr, pr * 1.08)(ctx);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ellipsePath(px - r * 0.2, py - r * 0.24, r * 0.17, r * 0.17)(ctx);
    ctx.fill();
    ellipsePath(px + r * 0.17, py + r * 0.2, r * 0.07, r * 0.07)(ctx);
    ctx.fill();
    ctx.restore();
  } else if (kind === 'x') {
    ctx.beginPath();
    const k = r * 0.55;
    ctx.moveTo(-k, -k);
    ctx.lineTo(k, k);
    ctx.moveTo(k, -k);
    ctx.lineTo(-k, k);
    ink(ctx, lw * 1.05);
  } else if (kind === 'spiral') {
    ctx.save();
    ctx.rotate(o.phase ?? 0);
    ctx.beginPath();
    const turns = 2.3;
    const steps = 30;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = t * turns * TAU;
      const rr = t * r * 0.78;
      if (i === 0) ctx.moveTo(0, 0);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ink(ctx, Math.max(1.4, lw * 0.6));
    ctx.restore();
  }
  // lids
  const lid = o.lid ?? 0;
  const lower = o.lower ?? 0;
  if (lid > 0 || lower > 0) {
    ctx.save();
    sclera(ctx);
    ctx.clip();
    ctx.rotate(o.lidTilt ?? 0);
    ctx.fillStyle = o.lidColor ?? '#8a6040';
    if (lid > 0) {
      const ly2 = -ry + 2 * ry * lid;
      ctx.beginPath();
      ctx.rect(-r * 2, -ry * 2, r * 4, ly2 + ry * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-r * 1.3, ly2);
      ctx.lineTo(r * 1.3, ly2);
      ink(ctx, lw);
    }
    if (lower > 0) {
      const ly3 = ry - 2 * ry * lower;
      ctx.beginPath();
      ctx.rect(-r * 2, ly3, r * 4, ry * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-r * 1.3, ly3);
      ctx.lineTo(r * 1.3, ly3);
      ink(ctx, lw * 0.8);
    }
    ctx.restore();
  }
  sclera(ctx);
  ink(ctx, lw);
  ctx.restore();
}

/** Expressive brow stroke. angle > 0 tilts the front end down (determined / sly). */
export function brow(
  ctx: Ctx2D,
  x: number,
  y: number,
  len: number,
  angle: number,
  lw = LW,
  curve = 0.2,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(-len / 2, 0);
  ctx.quadraticCurveTo(0, -len * curve, len / 2, 0);
  ink(ctx, lw);
  ctx.restore();
}

/* ------------------------------------------------------------ beak etc. */

export interface BeakOpts {
  len: number;
  h: number;
  pal: Pal;
  /** Lower mandible opening angle (radians). */
  open?: number;
  /** Downward hook of the tip, in units of h. */
  hook?: number;
  angle?: number;
  lw?: number;
  tongue?: boolean;
}

export function beak(ctx: Ctx2D, x: number, y: number, o: BeakOpts): void {
  const { len, h } = o;
  const lw = o.lw ?? LW * 0.85;
  const open = o.open ?? 0;
  const hook = o.hook ?? 0.25;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(o.angle ?? 0);
  const lowerPath: PathFn = (c) => {
    c.beginPath();
    c.moveTo(-2, h * 0.02);
    c.quadraticCurveTo(len * 0.5, h * 0.06, len * 0.74, h * 0.16);
    c.quadraticCurveTo(len * 0.45, h * 0.52, -2, h * 0.5);
    c.closePath();
  };
  if (open > 0.02) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-2, -h * 0.05);
    ctx.lineTo(len * 0.85, h * 0.1);
    ctx.lineTo(Math.cos(open) * len * 0.72, Math.sin(open) * len * 0.72 + h * 0.2);
    ctx.lineTo(-2, h * 0.5);
    ctx.closePath();
    ctx.fillStyle = '#6a1f2e';
    ctx.fill();
    ink(ctx, lw);
    ctx.restore();
  }
  ctx.save();
  ctx.rotate(open);
  cel(
    ctx,
    lowerPath,
    { base: o.pal.shadow, shadow: shade(o.pal.shadow, 0.2), light: o.pal.base },
    {
      shadow: [2, 2],
      rim: [1, 1],
      lw,
    },
  );
  ctx.restore();
  if (o.tongue && open > 0.1) {
    tongue(ctx, len * 0.25, h * 0.35, len * 0.55, 0.5 + open * 0.6, h * 0.22);
  }
  const upper: PathFn = (c) => {
    c.beginPath();
    c.moveTo(-2, -h * 0.5);
    c.bezierCurveTo(len * 0.4, -h * 0.58, len * 0.86, -h * 0.28, len, hook * h);
    c.quadraticCurveTo(len * 0.6, h * 0.02, -2, h * 0.1);
    c.closePath();
  };
  cel(ctx, upper, o.pal, { shadow: [2.5, 3], rim: [1.2, 1.4], lw });
  ctx.fillStyle = rgba(INK, 0.7);
  ellipsePath(len * 0.26, -h * 0.22, h * 0.07 + 0.6, h * 0.045 + 0.5, 0.3)(ctx);
  ctx.fill();
  gloss(ctx, len * 0.3, -h * 0.34, len * 0.16, h * 0.07, -0.15, 0.55);
  ctx.restore();
}

export function tongue(ctx: Ctx2D, x: number, y: number, len: number, angle: number, w = 5): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle - Math.PI / 2);
  const path: PathFn = (c) => {
    c.beginPath();
    c.moveTo(-w, 0);
    c.bezierCurveTo(-w * 1.1, len * 0.7, -w * 0.5, len, 0, len);
    c.bezierCurveTo(w * 0.6, len, w * 1.1, len * 0.7, w, 0);
    c.closePath();
  };
  cel(
    ctx,
    path,
    { base: '#f27d93', shadow: '#c4506e', light: '#ffb3c0' },
    {
      shadow: [1.5, 2],
      rim: [0.8, 0.8],
      lw: 2.2,
    },
  );
  ctx.beginPath();
  ctx.moveTo(0, len * 0.15);
  ctx.lineTo(0, len * 0.55);
  ink(ctx, 1.4, rgba('#8a2a45', 0.8));
  ctx.restore();
}

export function blush(ctx: Ctx2D, x: number, y: number, rx: number, ry: number, alpha = 0.45): void {
  ctx.save();
  ctx.fillStyle = rgba('#ff6f7d', alpha);
  ellipsePath(x, y, rx, ry)(ctx);
  ctx.fill();
  ctx.restore();
}
