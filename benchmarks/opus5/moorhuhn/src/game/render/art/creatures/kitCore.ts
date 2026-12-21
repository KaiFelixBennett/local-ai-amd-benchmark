/**
 * Drawing kit – core: constants, math, seeded PRNG, colour, paths and cel shading.
 * Import through ./kit (barrel).
 */
import type { Ctx2D } from '../contracts';

export const INK = '#2a1b12';
export const LW = 3.5;
export const TAU = Math.PI * 2;

export type Pt = readonly [number, number];
export type PathFn = (ctx: Ctx2D) => void;

/* ------------------------------------------------------------------ math */

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (t: number): number => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};
export const easeOutCubic = (t: number): number => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const easeOutBack = (t: number, s = 1.7): number => {
  const u = clamp(t, 0, 1) - 1;
  return 1 + (s + 1) * u * u * u + s * u * u;
};

export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Seeded PRNG that is stable for a given id / frame / salt. */
export function rng(id: string, frame = 0, salt = 0): () => number {
  return mulberry32(hashString(id) ^ Math.imul(frame + 1, 0x9e3779b1) ^ Math.imul(salt + 7, 0x85ebca6b));
}

/* ---------------------------------------------------------------- colour */

function parseHex(hex: string): [number, number, number] {
  const h = hex.charAt(0) === '#' ? hex.slice(1) : hex;
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(r: number, g: number, b: number): string {
  const c = (v: number): string =>
    Math.round(clamp(v, 0, 255))
      .toString(16)
      .padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

export function mix(a: string, b: string, t: number): string {
  const [ar, ag, ab] = parseHex(a);
  const [br, bg, bb] = parseHex(b);
  return toHex(lerp(ar, br, t), lerp(ag, bg, t), lerp(ab, bb, t));
}

/** Darker, hue-shifted toward purple. */
export const shade = (hex: string, t = 0.34): string => mix(hex, '#3a2152', t);
/** Warm highlight. */
export const lighten = (hex: string, t = 0.4): string => mix(hex, '#fff5dc', t);

export function rgba(hex: string, a: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r},${g},${b},${clamp(a, 0, 1).toFixed(3)})`;
}

export interface Pal {
  base: string;
  shadow: string;
  light: string;
}

export const pal = (base: string, shadowT = 0.34, lightT = 0.42): Pal => ({
  base,
  shadow: shade(base, shadowT),
  light: lighten(base, lightT),
});

export const WHITE_PAL: Pal = { base: '#fbf8f2', shadow: '#d8cde0', light: '#ffffff' };

/* ------------------------------------------------------------ primitives */

export function layer(ctx: Ctx2D, fn: () => void): void {
  ctx.save();
  fn();
  ctx.restore();
}

export function ink(ctx: Ctx2D, lw = LW, color = INK): void {
  ctx.lineWidth = lw;
  ctx.strokeStyle = color;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

export const ellipsePath =
  (x: number, y: number, rx: number, ry: number, rot = 0): PathFn =>
  (c) => {
    c.beginPath();
    c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU);
  };

/** A leaf / feather shape between two points. */
export const leafPath =
  (x0: number, y0: number, x1: number, y1: number, w: number, bias = 0.5): PathFn =>
  (c) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const d = Math.hypot(dx, dy) || 1;
    const nx = -dy / d;
    const ny = dx / d;
    const mx = x0 + dx * bias;
    const my = y0 + dy * bias;
    c.beginPath();
    c.moveTo(x0, y0);
    c.quadraticCurveTo(mx + nx * w, my + ny * w, x1, y1);
    c.quadraticCurveTo(mx - nx * w, my - ny * w, x0, y0);
    c.closePath();
  };

export interface CelOpts {
  /** Offset of the lit shape; the uncovered bottom-right crescent stays in shadow. */
  shadow?: Pt;
  /** Offset for the thin upper-left rim light. */
  rim?: Pt;
  lw?: number;
  noInk?: boolean;
}

/** Fill a path with cel shading (shadow crescent bottom-right, rim light top-left) and ink it. */
export function cel(ctx: Ctx2D, path: PathFn, p: Pal, o: CelOpts = {}): void {
  const [sx, sy] = o.shadow ?? [5, 6];
  const [rx, ry] = o.rim ?? [2, 2.5];
  ctx.save();
  path(ctx);
  ctx.fillStyle = p.shadow;
  ctx.fill();
  ctx.clip();
  ctx.save();
  ctx.translate(-sx, -sy);
  path(ctx);
  ctx.fillStyle = p.light;
  ctx.fill();
  ctx.restore();
  ctx.translate(rx, ry);
  path(ctx);
  ctx.clip();
  ctx.translate(-sx - rx, -sy - ry);
  path(ctx);
  ctx.fillStyle = p.base;
  ctx.fill();
  ctx.restore();
  if (!o.noInk) {
    path(ctx);
    ink(ctx, o.lw ?? LW);
  }
}

/** Cel fill a compound (union) path; the outline is drawn underneath so inner overlaps stay clean. */
export function celUnion(ctx: Ctx2D, path: PathFn, p: Pal, o: CelOpts = {}): void {
  path(ctx);
  ink(ctx, (o.lw ?? LW) * 2);
  cel(ctx, path, p, { ...o, noInk: true });
}

/** Flat fill + ink. */
export function flat(ctx: Ctx2D, path: PathFn, fill: string, lw = LW): void {
  path(ctx);
  ctx.fillStyle = fill;
  ctx.fill();
  if (lw > 0) ink(ctx, lw);
}

/** Soft glossy highlight spot. */
export function gloss(
  ctx: Ctx2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rot = -0.6,
  alpha = 0.7,
): void {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = '#ffffff';
  ellipsePath(x, y, rx, ry, rot)(ctx);
  ctx.fill();
  ctx.restore();
}

/** Short scale-like feather strokes clipped inside a path. */
export function featherMarks(
  ctx: Ctx2D,
  path: PathFn,
  rand: () => number,
  n: number,
  box: { x: number; y: number; w: number; h: number },
  color: string,
  size = 5,
  alpha = 0.55,
): void {
  ctx.save();
  path(ctx);
  ctx.clip();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const x = box.x + rand() * box.w;
    const y = box.y + rand() * box.h;
    const s = size * (0.7 + rand() * 0.6);
    ctx.moveTo(x - s, y - s * 0.3);
    ctx.quadraticCurveTo(x, y + s * 0.55, x + s, y - s * 0.3);
  }
  ctx.stroke();
  ctx.restore();
}
