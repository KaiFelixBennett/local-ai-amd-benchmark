/**
 * Painterly Canvas2D helpers shared by the parallax layer painters.
 * Pure drawing utilities: no Phaser, no DOM lookups, deterministic via Rand.
 */
import type { Ctx2D, Rand } from '../contracts';
import { groundYAt } from '../../../config/maps';

export interface RGB {
  r: number;
  g: number;
  b: number;
}
export type ColorIn = number | string | RGB;
export type Fill = string | CanvasGradient;
export type Profile = readonly (readonly [number, number])[];

// ---------------------------------------------------------------- colour

export function toRGB(c: ColorIn): RGB {
  if (typeof c === 'number') return { r: (c >> 16) & 255, g: (c >> 8) & 255, b: c & 255 };
  if (typeof c === 'string') {
    let h = c.replace('#', '');
    if (h.length === 3) h = h[0]! + h[0]! + h[1]! + h[1]! + h[2]! + h[2]!;
    return toRGB(parseInt(h, 16));
  }
  return c;
}

export function mix(a: ColorIn, b: ColorIn, t: number): RGB {
  const x = toRGB(a);
  const y = toRGB(b);
  return { r: x.r + (y.r - x.r) * t, g: x.g + (y.g - x.g) * t, b: x.b + (y.b - x.b) * t };
}

export function css(c: ColorIn, alpha = 1): string {
  const x = toRGB(c);
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${Math.round(x.r)},${Math.round(x.g)},${Math.round(x.b)},${a.toFixed(3)})`;
}

/** Mix two colours and return a css string in one go. */
export function mixc(a: ColorIn, b: ColorIn, t: number, alpha = 1): string {
  return css(mix(a, b, t), alpha);
}

// ---------------------------------------------------------------- random

export function range(rand: Rand, a: number, b: number): number {
  return a + (b - a) * rand();
}

export function pick<T>(rand: Rand, items: readonly T[]): T {
  return items[Math.floor(rand() * items.length) % items.length]!;
}

export function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}

// ---------------------------------------------------------------- noise

export type Noise1 = (x: number) => number;

/** Smooth periodic 1D value noise in [0,1], lattice spacing 1. */
export function noise1(rand: Rand, period = 97): Noise1 {
  const v = new Float32Array(period);
  for (let i = 0; i < period; i++) v[i] = rand();
  return (x: number) => {
    const xi = Math.floor(x);
    const t = x - xi;
    const i0 = ((xi % period) + period) % period;
    const i1 = (i0 + 1) % period;
    const s = t * t * (3 - 2 * t);
    return v[i0]! + (v[i1]! - v[i0]!) * s;
  };
}

export function fbm(n: Noise1, x: number, octaves = 4, ridged = false): number {
  let amp = 0.5;
  let f = 1;
  let sum = 0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    let v = n(x * f + i * 31.7);
    if (ridged) v = 1 - Math.abs(v * 2 - 1);
    sum += v * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2.07;
  }
  return sum / norm;
}

/**
 * Sample a ridge line: ys at x = 0, step, 2*step … (covers width + 2 steps).
 * `scale` = world pixels per noise lattice unit.
 */
export function ridge(
  rand: Rand,
  width: number,
  opts: { step?: number; base: number; amp: number; scale: number; octaves?: number; ridged?: boolean },
): number[] {
  const step = opts.step ?? 8;
  const n = noise1(rand);
  const off = rand() * 50;
  const ys: number[] = [];
  for (let x = -step; x <= width + step * 2; x += step) {
    ys.push(opts.base - fbm(n, off + x / opts.scale, opts.octaves ?? 4, opts.ridged ?? false) * opts.amp);
  }
  return ys;
}

/** Ground profile smoothed by a small moving average, sampled every `step`. */
export function smoothProfile(profile: Profile, width: number, step = 8, radius = 24): number[] {
  const ys: number[] = [];
  for (let x = -step; x <= width + step * 2; x += step) {
    let s = 0;
    let c = 0;
    for (let d = -radius; d <= radius; d += 6) {
      s += groundYAt(profile, x + d);
      c++;
    }
    ys.push(s / c);
  }
  return ys;
}

/** Linear lookup into a sampled line created by ridge()/smoothProfile(). */
export function sampleAt(ys: readonly number[], step: number, x: number): number {
  const f = x / step + 1;
  const i = Math.max(0, Math.min(ys.length - 2, Math.floor(f)));
  const t = clamp(f - i, 0, 1);
  return ys[i]! + (ys[i + 1]! - ys[i]!) * t;
}

// ---------------------------------------------------------------- shapes

/** Trace a smooth curve through sampled ys (x starts at -step) and close to `bottom`. */
export function traceLine(ctx: Ctx2D, ys: readonly number[], step: number, bottom?: number): void {
  ctx.beginPath();
  const x0 = -step;
  const xl = x0 + (ys.length - 1) * step;
  if (bottom !== undefined) {
    ctx.moveTo(x0, bottom);
    ctx.lineTo(x0, ys[0]!);
  } else {
    ctx.moveTo(x0, ys[0]!);
  }
  for (let i = 1; i < ys.length - 1; i++) {
    const x = x0 + i * step;
    ctx.quadraticCurveTo(x, ys[i]!, x + step / 2, (ys[i]! + ys[i + 1]!) / 2);
  }
  ctx.lineTo(xl, ys[ys.length - 1]!);
  if (bottom !== undefined) {
    ctx.lineTo(xl, bottom);
    ctx.closePath();
  }
}

export function fillLine(ctx: Ctx2D, ys: readonly number[], step: number, bottom: number, fill: Fill): void {
  traceLine(ctx, ys, step, bottom);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function vGrad(
  ctx: Ctx2D,
  y0: number,
  y1: number,
  stops: readonly (readonly [number, string])[],
): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [t, c] of stops) g.addColorStop(clamp(t, 0, 1), c);
  return g;
}

/** Soft radial glow (colour fading to transparent). */
export function glow(
  ctx: Ctx2D,
  x: number,
  y: number,
  r: number,
  color: ColorIn,
  alpha: number,
  core = 0,
): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, css(color, alpha));
  if (core > 0) g.addColorStop(core, css(color, alpha * 0.8));
  g.addColorStop(0.5, css(color, alpha * 0.3));
  g.addColorStop(1, css(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Soft elliptic glow (scaled radial gradient). */
export function glowEllipse(
  ctx: Ctx2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: ColorIn,
  alpha: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  glow(ctx, 0, 0, rx, color, alpha);
  ctx.restore();
}

/** Horizontal band that fades in and out vertically (mist lines). */
export function mistBand(
  ctx: Ctx2D,
  x0: number,
  x1: number,
  yMid: number,
  half: number,
  color: ColorIn,
  alpha: number,
): void {
  ctx.fillStyle = vGrad(ctx, yMid - half, yMid + half, [
    [0, css(color, 0)],
    [0.5, css(color, alpha)],
    [1, css(color, 0)],
  ]);
  ctx.fillRect(x0, yMid - half, x1 - x0, half * 2);
}

/** Many semi-transparent elliptical dabs inside a band following a line. */
export function dabs(
  ctx: Ctx2D,
  rand: Rand,
  count: number,
  place: (r: Rand) => [number, number] | null,
  colors: readonly string[],
  rMin: number,
  rMax: number,
  squash = 0.55,
): void {
  const per = colors.length;
  const paths: Path2D[] = [];
  for (let i = 0; i < per; i++) paths.push(new Path2D());
  for (let i = 0; i < count; i++) {
    const p = place(rand);
    if (!p) continue;
    const r = range(rand, rMin, rMax);
    const path = paths[Math.floor(rand() * per) % per]!;
    path.moveTo(p[0] + r, p[1]);
    path.ellipse(p[0], p[1], r, r * squash, (rand() - 0.5) * 0.5, 0, Math.PI * 2);
  }
  for (let i = 0; i < per; i++) {
    ctx.fillStyle = colors[i]!;
    ctx.fill(paths[i]!);
  }
}

export interface BladeOpts {
  x0: number;
  x1: number;
  /** Base y at x. */
  yAt: (x: number) => number;
  spacing: number;
  hMin: number;
  hMax: number;
  lean: number;
  width: number;
  color: string;
  /** Vertical jitter of the blade roots. */
  rootJitter?: number;
}

/** Stroke a batch of curved grass blades in one path. */
export function blades(ctx: Ctx2D, rand: Rand, o: BladeOpts): void {
  ctx.beginPath();
  for (let x = o.x0; x < o.x1; x += o.spacing * range(rand, 0.5, 1.5)) {
    const by = o.yAt(x) + (o.rootJitter ?? 0) * rand();
    const h = range(rand, o.hMin, o.hMax);
    const lean = o.lean * h * range(rand, 0.4, 1.3) + (rand() - 0.5) * h * 0.35;
    ctx.moveTo(x, by);
    ctx.quadraticCurveTo(x + lean * 0.2, by - h * 0.6, x + lean, by - h);
  }
  ctx.strokeStyle = o.color;
  ctx.lineWidth = o.width;
  ctx.lineCap = 'round';
  ctx.stroke();
}

/** Tapered filled blades (leaf shapes) – nicer for foreground grass. */
export function leafBlades(ctx: Ctx2D, rand: Rand, o: BladeOpts): void {
  ctx.beginPath();
  for (let x = o.x0; x < o.x1; x += o.spacing * range(rand, 0.5, 1.5)) {
    const by = o.yAt(x) + (o.rootJitter ?? 0) * rand();
    const h = range(rand, o.hMin, o.hMax);
    const lean = o.lean * h * range(rand, 0.4, 1.3) + (rand() - 0.5) * h * 0.4;
    const w = o.width * range(rand, 0.7, 1.3);
    ctx.moveTo(x - w, by);
    ctx.quadraticCurveTo(x - w * 0.4 + lean * 0.3, by - h * 0.55, x + lean, by - h);
    ctx.quadraticCurveTo(x + w * 0.4 + lean * 0.3, by - h * 0.5, x + w, by);
    ctx.closePath();
  }
  ctx.fillStyle = o.color;
  ctx.fill();
}

export function stars(
  ctx: Ctx2D,
  rand: Rand,
  count: number,
  x0: number,
  y0: number,
  w: number,
  h: number,
  color: ColorIn,
  rMax: number,
  density: (x: number, y: number) => number = () => 1,
): void {
  const buckets = [new Path2D(), new Path2D(), new Path2D()];
  const alphas = [0.35, 0.65, 1];
  for (let i = 0; i < count; i++) {
    const x = x0 + rand() * w;
    const y = y0 + rand() * rand() * h;
    if (rand() > density(x, y)) continue;
    const b = Math.floor(rand() * 3);
    const r = (0.35 + rand() * 0.65) * rMax * (0.5 + b * 0.25);
    buckets[b]!.moveTo(x + r, y);
    buckets[b]!.arc(x, y, r, 0, Math.PI * 2);
  }
  for (let b = 0; b < 3; b++) {
    ctx.fillStyle = css(color, alphas[b]!);
    ctx.fill(buckets[b]!);
  }
}

/** A four-pointed twinkle sparkle. */
export function twinkle(ctx: Ctx2D, x: number, y: number, r: number, color: ColorIn, alpha: number): void {
  glow(ctx, x, y, r * 1.6, color, alpha * 0.35);
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fillStyle = css(color, alpha);
  ctx.fill();
}

/** Cloud mass made of shaded overlapping puffs (lit from upper-left). */
export function puffCloud(
  ctx: Ctx2D,
  rand: Rand,
  cx: number,
  cy: number,
  w: number,
  h: number,
  cols: { shadow: string; base: string; light: string },
  puffs = 18,
): void {
  const pts: [number, number, number][] = [];
  for (let i = 0; i < puffs; i++) {
    const t = rand();
    const x = cx + (t - 0.5) * w;
    const edge = 1 - Math.abs(t - 0.5) * 2;
    const r = h * (0.25 + 0.45 * edge) * range(rand, 0.7, 1.15);
    const y = cy - edge * h * 0.25 + (rand() - 0.5) * h * 0.2;
    pts.push([x, y, r]);
  }
  const layer = (col: string, dx: number, dy: number, k: number): void => {
    ctx.beginPath();
    for (const [x, y, r] of pts) {
      ctx.moveTo(x + dx + r * k, y + dy);
      ctx.arc(x + dx, y + dy, r * k, 0, Math.PI * 2);
    }
    ctx.fillStyle = col;
    ctx.fill();
  };
  layer(cols.shadow, 0, h * 0.06, 1);
  layer(cols.base, -h * 0.04, -h * 0.03, 0.93);
  layer(cols.light, -h * 0.1, -h * 0.1, 0.72);
}

/** Simple ellipse path helper. */
export function ellipsePath(ctx: Ctx2D, x: number, y: number, rx: number, ry: number, rot = 0): void {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2);
}

/** Rounded rock blob path with facet-ish irregular outline. */
export function rockPath(
  ctx: Ctx2D | Path2D,
  rand: Rand,
  x: number,
  y: number,
  rx: number,
  ry: number,
): void {
  const n = 7 + Math.floor(rand() * 3);
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = Math.PI + (i / (n - 1)) * Math.PI;
    const k = range(rand, 0.82, 1.08);
    pts.push([x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]);
  }
  ctx.moveTo(x - rx, y);
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % pts.length]!;
    ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  ctx.lineTo(x + rx, y);
  ctx.quadraticCurveTo(x, y + ry * 0.25, x - rx, y);
}

/** Shaded rock (cel style, no outline) sitting with its base on y. */
export function rock(
  ctx: Ctx2D,
  rand: Rand,
  x: number,
  y: number,
  rx: number,
  ry: number,
  cols: { shadow: string; base: string; light: string },
  lightFromLeft = true,
): void {
  const p = new Path2D();
  rockPath(p, rand, x, y, rx, ry);
  ctx.fillStyle = cols.shadow;
  ctx.fill(p);
  ctx.save();
  ctx.clip(p);
  const s = lightFromLeft ? 1 : -1;
  ellipsePath(ctx, x - s * rx * 0.2, y - ry * 0.25, rx * 0.8, ry * 0.85);
  ctx.fillStyle = cols.base;
  ctx.fill();
  ellipsePath(ctx, x - s * rx * 0.45, y - ry * 0.7, rx * 0.45, ry * 0.35, -0.3 * s);
  ctx.fillStyle = cols.light;
  ctx.fill();
  ctx.restore();
}

/** Lean stylised tree silhouette: trunk + a few blobby crown masses. */
export function blobTree(
  ctx: Ctx2D,
  rand: Rand,
  x: number,
  y: number,
  h: number,
  cols: { trunk: string; shadow: string; base: string; light: string },
  lean = 0,
): void {
  const tw = h * 0.05;
  ctx.beginPath();
  ctx.moveTo(x - tw, y);
  ctx.quadraticCurveTo(x - tw * 0.3 + lean * 0.3, y - h * 0.4, x + lean, y - h * 0.62);
  ctx.lineTo(x + lean + tw * 0.4, y - h * 0.6);
  ctx.quadraticCurveTo(x + tw * 0.6 + lean * 0.3, y - h * 0.4, x + tw, y);
  ctx.closePath();
  ctx.fillStyle = cols.trunk;
  ctx.fill();
  const cx = x + lean;
  const cy = y - h * 0.72;
  const blobs: [number, number, number][] = [];
  const n = 5 + Math.floor(rand() * 4);
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2;
    const d = rand() * h * 0.2;
    blobs.push([cx + Math.cos(a) * d * 1.3, cy + Math.sin(a) * d * 0.8, h * range(rand, 0.12, 0.2)]);
  }
  const draw = (col: string, dx: number, dy: number, k: number): void => {
    ctx.beginPath();
    for (const [bx, by, r] of blobs) {
      ctx.moveTo(bx + dx + r * k, by + dy);
      ctx.arc(bx + dx, by + dy, r * k, 0, Math.PI * 2);
    }
    ctx.fillStyle = col;
    ctx.fill();
  };
  draw(cols.shadow, 0, 0, 1);
  draw(cols.base, -h * 0.02, -h * 0.02, 0.85);
  draw(cols.light, -h * 0.06, -h * 0.06, 0.45);
}

export interface GnarlOpts {
  color: string;
  /** Rim colour drawn offset toward the light. */
  rim?: string;
  rimDx?: number;
  rimDy?: number;
  depth?: number;
  spread?: number;
  /** Base trunk width. */
  width?: number;
  /** Leaf clump colour (omit for a bare tree). */
  leaves?: string;
  leafRim?: string;
  leafR?: number;
  lean?: number;
  /** Length of the first trunk segment relative to h. */
  trunkFrac?: number;
}

/** Recursive gnarled tree drawn with tapered strokes (silhouette + rim light). */
export function gnarledTree(ctx: Ctx2D, rand: Rand, x: number, y: number, h: number, o: GnarlOpts): void {
  const segs: [number, number, number, number, number, number, number][] = [];
  const tips: [number, number][] = [];
  const depthMax = o.depth ?? 5;
  const spread = o.spread ?? 0.55;
  const grow = (sx: number, sy: number, ang: number, len: number, w: number, d: number): void => {
    const bend = (rand() - 0.5) * 0.7;
    const ex = sx + Math.cos(ang) * len;
    const ey = sy + Math.sin(ang) * len;
    const mx = (sx + ex) / 2 + Math.cos(ang + Math.PI / 2) * len * bend * 0.3;
    const my = (sy + ey) / 2 + Math.sin(ang + Math.PI / 2) * len * bend * 0.3;
    segs.push([sx, sy, mx, my, ex, ey, w]);
    if (d >= depthMax || len < 6) {
      tips.push([ex, ey]);
      return;
    }
    const kids = d === 0 ? 2 : rand() < 0.7 ? 2 : 3;
    for (let k = 0; k < kids; k++) {
      const a = ang + (k - (kids - 1) / 2) * spread * range(rand, 0.7, 1.4) + (rand() - 0.5) * 0.3;
      grow(ex, ey, a, len * range(rand, 0.6, 0.8), w * 0.62, d + 1);
    }
  };
  const w0 = o.width ?? h * 0.07;
  grow(x, y, -Math.PI / 2 + (o.lean ?? 0), h * (o.trunkFrac ?? 0.36), w0, 0);
  const pass = (col: string, dx: number, dy: number, k: number): void => {
    ctx.strokeStyle = col;
    ctx.lineCap = 'round';
    for (const [sx, sy, mx, my, ex, ey, w] of segs) {
      ctx.beginPath();
      ctx.moveTo(sx + dx, sy + dy);
      ctx.quadraticCurveTo(mx + dx, my + dy, ex + dx, ey + dy);
      ctx.lineWidth = Math.max(1, w * k);
      ctx.stroke();
    }
  };
  if (o.rim) pass(o.rim, o.rimDx ?? -1.5, o.rimDy ?? -1, 1);
  pass(o.color, 0, 0, 1);
  // flared roots
  ctx.beginPath();
  ctx.moveTo(x - w0 * 1.8, y + 2);
  ctx.quadraticCurveTo(x - w0 * 0.5, y - w0 * 0.5, x - w0 * 0.4, y - w0 * 2.5);
  ctx.lineTo(x + w0 * 0.4, y - w0 * 2.5);
  ctx.quadraticCurveTo(x + w0 * 0.5, y - w0 * 0.5, x + w0 * 1.8, y + 2);
  ctx.closePath();
  ctx.fillStyle = o.color;
  ctx.fill();
  if (o.leaves) {
    const r0 = o.leafR ?? h * 0.06;
    const clumps: [number, number, number][] = [];
    for (const [tx, ty] of tips) {
      if (rand() < 0.15) continue;
      clumps.push([tx, ty, r0 * range(rand, 0.6, 1.2)]);
    }
    const draw = (col: string, dx: number, dy: number, k: number): void => {
      ctx.beginPath();
      for (const [tx, ty, r] of clumps) {
        ctx.moveTo(tx + dx + r * k, ty + dy);
        ctx.ellipse(tx + dx, ty + dy, r * k, r * 0.82 * k, 0, 0, Math.PI * 2);
      }
      ctx.fillStyle = col;
      ctx.fill();
    };
    if (o.leafRim) draw(o.leafRim, (o.rimDx ?? -1.5) * 2, (o.rimDy ?? -1) * 2, 1);
    draw(o.leaves, 0, 0, 1);
  }
}

/** Pine / fir silhouette built from stacked jagged tiers. */
export function pine(ctx: Ctx2D, rand: Rand, x: number, y: number, h: number, fill: string, lean = 0): void {
  const w = h * range(rand, 0.18, 0.26);
  const tiers = 5;
  const ws: number[] = [];
  for (let i = 0; i < tiers; i++) ws.push(w * (1 - i / tiers) * range(rand, 0.85, 1.12));
  const yy = (t: number): number => y - h * 0.1 - t * h * 0.9;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.1, y);
  for (let i = 0; i < tiers; i++) {
    const t0 = i / tiers;
    const t1 = (i + 1) / tiers;
    ctx.lineTo(x + lean * t0 - ws[i]!, yy(t0) + h * 0.03);
    ctx.lineTo(x + lean * t1 - ws[i]! * 0.3, yy(t1) + h * 0.07);
  }
  ctx.lineTo(x + lean, y - h);
  for (let i = tiers - 1; i >= 0; i--) {
    const t0 = i / tiers;
    const t1 = (i + 1) / tiers;
    ctx.lineTo(x + lean * t1 + ws[i]! * 0.3, yy(t1) + h * 0.07);
    ctx.lineTo(x + lean * t0 + ws[i]!, yy(t0) + h * 0.03);
  }
  ctx.lineTo(x + w * 0.1, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}
