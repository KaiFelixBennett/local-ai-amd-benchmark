import type { MapDef } from '../config/maps';
import { shade, withAlpha, mix } from './palette';

/**
 * Prozedurale Karten-Layer: Himmel, ferne/nahe Hügel, Boden, Vordergrund.
 * Alle Layer sind 1600×n und für TileSprite-Parallax nahtlos gefliest.
 */

export const WORLD_W = 1600;
export const WORLD_H = 900;

type Rand = (i: number) => number;

function makeRand(seed: number): Rand {
  let s = seed;
  return (i: number) => {
    s = (s * 1103515245 + 12345 + i * 7) >>> 0;
    return (s >>> 8) / 16777216;
  };
}

function ridge(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  color: string,
  base: number,
  amp: number,
  step: number,
  rand: Rand,
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, h);
  let y = base;
  for (let x = 0; x <= w; x += step) {
    y = base + (rand(x) - 0.5) * amp;
    ctx.lineTo(x, y);
  }
  // Nahtlos: Ende == Anfang
  ctx.lineTo(w, base);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
}

function trees(ctx: CanvasRenderingContext2D, color: string, rand: Rand, w: number, h: number, base: number, n: number): void {
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const x = rand(i) * w;
    const th = h * (0.12 + rand(i + 40) * 0.14);
    const tw = th * 0.55;
    ctx.beginPath();
    if (rand(i + 80) > 0.4) {
      // Nadelbaum
      ctx.moveTo(x, base - th);
      ctx.lineTo(x - tw / 2, base);
      ctx.lineTo(x + tw / 2, base);
    } else {
      // Baum mit runder Krone
      ctx.arc(x, base - th * 0.65, tw * 0.75, 0, Math.PI * 2);
      ctx.rect(x - tw * 0.1, base - th * 0.5, tw * 0.2, th * 0.5);
    }
    ctx.closePath();
    ctx.fill();
  }
}

function reeds(ctx: CanvasRenderingContext2D, color: string, rand: Rand, w: number, base: number, count: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const x = rand(i + 300) * w;
    const hgt = 40 + rand(i + 350) * 90;
    const sway = (rand(i + 400) - 0.5) * 24;
    ctx.beginPath();
    ctx.moveTo(x, base);
    ctx.quadraticCurveTo(x + sway * 0.4, base - hgt * 0.6, x + sway, base - hgt);
    ctx.stroke();
  }
}

export function drawSky(ctx: CanvasRenderingContext2D, map: MapDef): void {
  const w = WORLD_W;
  const h = WORLD_H;
  const p = map.palette;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, p.skyTop);
  grad.addColorStop(1, p.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const rand = makeRand(map.id === 'moor' ? 11 : map.id === 'cliffs' ? 23 : 37);

  if (map.id === 'moonmire') {
    // Sterne
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 90; i++) {
      const x = rand(i) * w;
      const y = rand(i + 200) * h * 0.55;
      const s = rand(i + 90) * 1.6 + 0.4;
      ctx.fillRect(x, y, s, s);
    }
    // Vollmond
    const mx = w * 0.76;
    const my = h * 0.2;
    ctx.save();
    ctx.shadowColor = '#dfe8f5';
    ctx.shadowBlur = 60;
    ctx.fillStyle = '#eef2f8';
    ctx.beginPath();
    ctx.arc(mx, my, 66, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(160,175,200,0.5)';
    for (const [dx, dy, r] of [[-20, -8, 12], [14, 16, 9], [8, -22, 7], [-6, 24, 6]] as const) {
      ctx.beginPath();
      ctx.arc(mx + dx, my + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (map.id === 'moor') {
    // warme Abendsonne
    ctx.save();
    ctx.shadowColor = '#ffcf8a';
    ctx.shadowBlur = 70;
    ctx.fillStyle = '#ffdf9e';
    ctx.beginPath();
    ctx.arc(w * 0.24, h * 0.4, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Wolkenstreifen
    ctx.fillStyle = withAlpha('#ffd9a0', 0.35);
    for (let i = 0; i < 5; i++) {
      const x = rand(i + 20) * w;
      const y = h * (0.12 + rand(i + 60) * 0.22);
      ctx.beginPath();
      ctx.ellipse(x, y, 120 + rand(i) * 90, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Sturmwolken
    ctx.fillStyle = withAlpha('#cfd8e0', 0.4);
    for (let i = 0; i < 8; i++) {
      const x = rand(i + 15) * w;
      const y = h * (0.08 + rand(i + 40) * 0.3);
      ctx.beginPath();
      ctx.ellipse(x, y, 150 + rand(i) * 120, 34 + rand(i + 8) * 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawFarLayer(ctx: CanvasRenderingContext2D, map: MapDef): void {
  const w = WORLD_W;
  const h = 420;
  const p = map.palette;
  const rand = makeRand(map.id === 'moor' ? 5 : map.id === 'cliffs' ? 9 : 13);
  ridge(ctx, w, h, p.hillFar, h * 0.5, 140, 160, rand);
  // gleiche Silhouette am rechten Rand für nahtloses Fliesen
  ctx.fillStyle = p.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.5 + (rand(-1) - 0.5) * 140);
  ctx.lineTo(40, h * 0.5);
  ctx.lineTo(40, h);
  ctx.closePath();
  ctx.fill();
  if (map.id === 'cliffs') {
    // Leuchtturm-Felsnase
    ctx.fillStyle = shade(p.hillFar, -0.15);
    ctx.beginPath();
    ctx.moveTo(w * 0.82, h);
    ctx.quadraticCurveTo(w * 0.84, h * 0.34, w * 0.92, h * 0.3);
    ctx.lineTo(w, h * 0.5);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }
  if (map.id === 'moonmire') {
    // ferne Tannen
    ridge(ctx, w, h, mix(p.hillFar, p.hillNear, 0.5), h * 0.62, 60, 90, rand);
    trees(ctx, p.hillNear, rand, w, h, h * 0.72, 14);
  }
}

export function drawNearLayer(ctx: CanvasRenderingContext2D, map: MapDef): void {
  const w = WORLD_W;
  const h = 380;
  const p = map.palette;
  const rand = makeRand(map.id === 'moor' ? 17 : map.id === 'cliffs' ? 19 : 21);
  ridge(ctx, w, h, p.hillNear, h * 0.45, 90, 200, rand);
  if (map.id !== 'cliffs') trees(ctx, shade(p.hillNear, -0.18), rand, w, h, h * 0.6, 10);
  reeds(ctx, shade(p.hillNear, -0.3), rand, w, h * 0.75, 40);
}

export function drawGround(ctx: CanvasRenderingContext2D, map: MapDef): void {
  const w = WORLD_W;
  const h = 220;
  const p = map.palette;
  ctx.fillStyle = p.ground;
  ctx.fillRect(0, 0, w, h);
  const rand = makeRand(31);
  // Grasrand oben
  ctx.strokeStyle = shade(p.ground, 0.18);
  ctx.lineWidth = 2;
  reeds(ctx, shade(p.ground, 0.22), rand, w, 26, 120);
  // Wasserpfützen
  if (map.id !== 'cliffs') {
    ctx.fillStyle = p.water;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(rand(i + 50) * w, h * (0.4 + rand(i) * 0.4), 140 + rand(i) * 80, 22, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawForeground(ctx: CanvasRenderingContext2D, map: MapDef): void {
  const w = WORLD_W;
  const h = 300;
  const p = map.palette;
  const color = shade(p.ground, -0.35);
  ctx.fillStyle = color;
  // Büsche/Gras-Silhouette am unteren Rand (Targets können dahinter verdeckt sein)
  const rand = makeRand(41);
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 24) {
    const bump = 30 + rand(x) * 70;
    ctx.lineTo(x, h - bump);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  reeds(ctx, shade(color, 0.12), rand, w, h - 40, 60);
  ctx.strokeStyle = 'rgba(0,0,0,0)';
}
