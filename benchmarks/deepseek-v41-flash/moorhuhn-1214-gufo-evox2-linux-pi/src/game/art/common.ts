import type { MapId } from '../../config/maps';

export const ART_WIDTH = 1344;
export const ART_HEIGHT = 720;

export function hexToRgba(hex: string, alpha = 1): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const value = Number.parseInt(full, 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function mixHex(a: string, b: string, t: number): string {
  const pa = Number.parseInt(a.replace('#', ''), 16);
  const pb = Number.parseInt(b.replace('#', ''), 16);
  const ar = (pa >> 16) & 255;
  const ag = (pa >> 8) & 255;
  const ab = pa & 255;
  const br = (pb >> 16) & 255;
  const bg = (pb >> 8) & 255;
  const bb = pb & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const blue = Math.round(ab + (bb - ab) * t);
  return `#${[r, g, blue].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

export function linearGradient(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  stops: Array<[number, string]>,
): CanvasGradient {
  const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  return gradient;
}

export function radialGradient(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  inner: number,
  outer: number,
  stops: Array<[number, string]>,
): CanvasGradient {
  const gradient = ctx.createRadialGradient(cx, cy, inner, cx, cy, outer);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  return gradient;
}

export function glow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = radialGradient(ctx, cx, cy, 0, radius, [
    [0, color],
    [0.55, hexToRgba(color, 0.45)],
    [1, hexToRgba(color, 0)],
  ]);
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function ellipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  fill: string | CanvasGradient,
  stroke?: string,
  lineWidth = 3,
): void {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  fill?: string | CanvasGradient,
  stroke?: string,
  lineWidth = 2,
): void {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

export function star(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  points: number,
  outer: number,
  inner: number,
  fill: string,
  rotation = -Math.PI / 2,
): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = rotation + (i * Math.PI) / points;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function withShadow(
  ctx: CanvasRenderingContext2D,
  color: string,
  blur: number,
  draw: () => void,
): void {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  draw();
  ctx.restore();
}

export function smoothPath(
  ctx: CanvasRenderingContext2D,
  points: Array<[number, number]>,
  fill: string | CanvasGradient,
  closeToBottom = true,
  baseline = 720,
): void {
  if (points.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(points[0]![0], points[0]![1]);
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1]!;
    const curr = points[i]!;
    const midX = (prev[0] + curr[0]) / 2;
    const midY = (prev[1] + curr[1]) / 2;
    ctx.quadraticCurveTo(prev[0], prev[1], midX, midY);
  }
  const last = points[points.length - 1]!;
  ctx.lineTo(last[0], last[1]);
  if (closeToBottom) {
    ctx.lineTo(last[0], baseline + 20);
    ctx.lineTo(points[0]![0], baseline + 20);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function reeds(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  height: number,
  count: number,
  color: string,
  alpha: number,
  seed: number,
  cattail = true,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  let s = seed >>> 0;
  const rand = (): number => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    const offset = (rand() - 0.5) * Math.min(86, count * 10);
    const h = height * (0.55 + rand() * 0.5);
    const bend = (rand() - 0.5) * 24;
    ctx.beginPath();
    ctx.moveTo(x + offset, baseY);
    ctx.quadraticCurveTo(x + offset + bend * 0.4, baseY - h * 0.5, x + offset + bend, baseY - h);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2 + rand() * 2.4;
    ctx.lineCap = 'round';
    ctx.stroke();
    if (cattail && rand() > 0.45) {
      const ty = baseY - h * (0.72 + rand() * 0.12);
      ellipse(ctx, x + offset + bend * 0.78, ty, 4.2, 12 + rand() * 6, color);
    }
    if (rand() > 0.6) {
      ctx.beginPath();
      ctx.moveTo(x + offset + bend * 0.55, baseY - h * 0.75);
      ctx.quadraticCurveTo(x + offset + bend + 20, baseY - h * 0.85, x + offset + bend + 26, baseY - h * 0.55);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function waveStroke(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  amp: number,
  color: string,
  alpha: number,
  lineWidth = 2,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(x + width * 0.25, y - amp, x + width * 0.5, y + amp, x + width, y - amp * 0.2);
  ctx.stroke();
  ctx.restore();
}

export function cloudBank(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  color: string,
  alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  const blobs: Array<[number, number, number, number]> = [
    [-70, 6, 58, 24],
    [-24, -18, 72, 34],
    [38, -8, 82, 32],
    [92, 8, 56, 22],
    [-108, 12, 38, 17],
    [4, 14, 110, 22],
  ];
  for (const [x, y, rx, ry] of blobs) {
    ctx.beginPath();
    ctx.ellipse(cx + x * scale, cy + y * scale, rx * scale, ry * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export interface MapArtPalette {
  skyTop: string;
  skyBottom: string;
  haze: string;
  ink: string;
  accent: string;
  water: string;
  foreground: string;
}

export const MAP_PALETTES: Record<MapId, MapArtPalette> = {
  nebelmoor: {
    skyTop: '#273a4a',
    skyBottom: '#f7a667',
    haze: '#f7d3a0',
    ink: '#1b2524',
    accent: '#ffcf78',
    water: '#204c50',
    foreground: '#0c2220',
  },
  sturmklippen: {
    skyTop: '#172b3b',
    skyBottom: '#7ea2b0',
    haze: '#c8dfe5',
    ink: '#101c25',
    accent: '#ffb65e',
    water: '#28556b',
    foreground: '#0c1c24',
  },
  mondbruch: {
    skyTop: '#0d1433',
    skyBottom: '#55428a',
    haze: '#c1b6ff',
    ink: '#0a0d23',
    accent: '#a7f4e4',
    water: '#1c3163',
    foreground: '#080b1d',
  },
};
