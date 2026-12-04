/** Small Canvas 2D helpers shared by every procedural artwork generator. */

export interface CanvasSurface {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
}

export function makeCanvas(width: number, height: number): CanvasSurface {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(width));
  canvas.height = Math.max(1, Math.floor(height));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  return { canvas, ctx, width: canvas.width, height: canvas.height };
}

export type Paint = string | CanvasGradient;

export function fill(ctx: CanvasRenderingContext2D, paint: Paint): void {
  ctx.fillStyle = paint;
}

export function ellipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  paint: Paint,
  stroke?: string,
  lineWidth = 4,
  rotation = 0,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.ellipse(0, 0, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  ctx.fillStyle = paint;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
  ctx.restore();
}

export function circle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  paint: Paint,
  stroke?: string,
  lineWidth = 4,
): void {
  ellipse(ctx, x, y, radius, radius, paint, stroke, lineWidth);
}

export function polygon(
  ctx: CanvasRenderingContext2D,
  points: readonly { x: number; y: number }[],
  paint: Paint,
  stroke?: string,
  lineWidth = 4,
): void {
  if (points.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(points[0]!.x, points[0]!.y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i]!.x, points[i]!.y);
  ctx.closePath();
  ctx.fillStyle = paint;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

/** Smooth closed blob through the given points, useful for organic bird bodies. */
export function blob(
  ctx: CanvasRenderingContext2D,
  points: readonly { x: number; y: number }[],
  paint: Paint,
  stroke?: string,
  lineWidth = 4,
): void {
  if (points.length < 3) return;
  ctx.beginPath();
  const last = points[points.length - 1]!;
  const first = points[0]!;
  ctx.moveTo((last.x + first.x) / 2, (last.y + first.y) / 2);
  for (let i = 0; i < points.length; i++) {
    const current = points[i]!;
    const next = points[(i + 1) % points.length]!;
    ctx.quadraticCurveTo(current.x, current.y, (current.x + next.x) / 2, (current.y + next.y) / 2);
  }
  ctx.closePath();
  ctx.fillStyle = paint;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

export function linearGradient(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  stops: readonly { at: number; color: string }[],
): CanvasGradient {
  const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const stop of stops) gradient.addColorStop(stop.at, stop.color);
  return gradient;
}

export function radialGradient(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  stops: readonly { at: number; color: string }[],
): CanvasGradient {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, Math.max(1, radius));
  for (const stop of stops) gradient.addColorStop(stop.at, stop.color);
  return gradient;
}

/** Simple deterministic value-noise hill generator for silhouettes. */
export function hillPath(
  ctx: CanvasRenderingContext2D,
  width: number,
  baseY: number,
  height: number,
  seed: number,
  roughness = 1,
): void {
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  const steps = Math.max(8, Math.floor(width / 48));
  let state = seed >>> 0;
  const rand = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let y = baseY;
  ctx.lineTo(0, y);
  for (let i = 1; i <= steps; i++) {
    const x = (width / steps) * i;
    y = baseY - rand() * height * roughness - Math.sin(i * 0.7 + seed) * height * 0.15;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width, baseY + 40);
  ctx.lineTo(0, baseY + 40);
  ctx.closePath();
}

/** Irregular grass/reeds clump drawn from a fan of tapered blades. */
export function reedClump(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  height: number,
  color: string,
  seed: number,
  blades = 9,
): void {
  let state = seed >>> 0;
  const rand = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  ctx.strokeStyle = color;
  for (let i = 0; i < blades; i++) {
    const offset = (i - blades / 2) * 9 + rand() * 6;
    const bladeHeight = height * (0.5 + rand() * 0.6);
    const bend = (rand() - 0.5) * 46;
    ctx.lineWidth = 4 + rand() * 4;
    ctx.beginPath();
    ctx.moveTo(x + offset, baseY);
    ctx.quadraticCurveTo(x + offset + bend * 0.4, baseY - bladeHeight * 0.6, x + offset + bend, baseY - bladeHeight);
    ctx.stroke();
  }
}

export function withAlpha(hex: string, alpha: number): string {
  const value = hex.replace('#', '');
  const full = value.length === 3 ? value.split('').map((c) => c + c).join('') : value;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
