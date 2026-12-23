/**
 * Procedural texture factory. Every sprite in the game is drawn at runtime
 * with Canvas2D – no external image assets are required. The style is a
 * consistent cartoon look: bold outlines, two-tone shading, expressive shapes.
 */
import type * as Phaser from 'phaser';
import { SPECIES, type SpeciesConfig } from '../config/species';
import type { SpeciesId } from '../core/types';
import { TAU } from '../core/math';

type Ctx2D = CanvasRenderingContext2D;
export type BirdFrame = 'up' | 'mid' | 'down' | 'hit';

export interface CanvasHandle {
  canvas: HTMLCanvasElement;
  ctx: Ctx2D;
}

export function makeCanvas(w: number, h: number): CanvasHandle {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx };
}

function ellipse(ctx: Ctx2D, x: number, y: number, rx: number, ry: number, rot = 0): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
}

function fillStroke(ctx: Ctx2D, fill: string, stroke: string, lw = 3): void {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

// ------------------------------------------------------------------ birds --

interface WingSpec {
  len: number;
  chord: number;
  jagged: boolean;
}

const WING_SPECS: Record<string, WingSpec> = {
  broad: { len: 1.25, chord: 1, jagged: false },
  pointy: { len: 1.05, chord: 0.62, jagged: false },
  small: { len: 0.8, chord: 0.8, jagged: false },
  tattered: { len: 1.2, chord: 0.95, jagged: true },
  huge: { len: 1.6, chord: 1.15, jagged: false },
};

const WING_ANGLES: Record<BirdFrame, number> = {
  up: -1.05,
  mid: -0.08,
  down: 0.95,
  hit: 0.35,
};

/** Draw one bird species/frame into a canvas. Birds face right. */
export function drawBird(sp: SpeciesConfig, frame: BirdFrame): HTMLCanvasElement {
  const S = 220;
  const { canvas, ctx } = makeCanvas(S, S);
  const R = 30 * sp.art.size;
  const cx = S / 2;
  const cy = S / 2 + R * 0.1;
  const p = sp.palette;
  const body = sp.art.bodyShape;

  ctx.save();
  ctx.translate(cx, cy);

  // glow aura behind ghost/glow species
  if (sp.art.extras.includes('glow')) {
    const g = ctx.createRadialGradient(0, 0, R * 0.3, 0, 0, R * 2.2);
    g.addColorStop(0, `${p.accent}55`);
    g.addColorStop(1, `${p.accent}00`);
    ctx.fillStyle = g;
    ctx.fillRect(-S / 2, -S / 2, S, S);
  }

  // dimensions per body shape
  let rx = R;
  let ry = R * 0.85;
  let headX = R * 0.72;
  let headY = -R * 0.62;
  let headR = R * 0.52;
  switch (body) {
    case 'sleek':
      rx = R * 1.18;
      ry = R * 0.6;
      headX = R * 0.95;
      headY = -R * 0.5;
      headR = R * 0.44;
      break;
    case 'long':
      rx = R * 1.32;
      ry = R * 0.55;
      headX = R * 1.25;
      headY = -R * 0.85;
      headR = R * 0.4;
      break;
    case 'chunky':
      rx = R * 1.02;
      ry = R * 0.95;
      headX = R * 0.66;
      headY = -R * 0.72;
      headR = R * 0.5;
      break;
    case 'acrobat':
      rx = R * 1.1;
      ry = R * 0.58;
      headX = R * 0.9;
      headY = -R * 0.55;
      headR = R * 0.42;
      break;
    case 'ghost':
      rx = R * 1.0;
      ry = R * 0.9;
      headX = R * 0.6;
      headY = -R * 0.7;
      headR = R * 0.52;
      break;
    default:
      break;
  }

  const ghostAlpha = body === 'ghost' ? 0.82 : 1;
  ctx.globalAlpha = ghostAlpha;

  // ---- tail (behind body)
  ctx.save();
  ctx.translate(-rx * 0.92, -ry * 0.1);
  ctx.rotate(0.25);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-R * 0.85, -R * 0.34);
  ctx.lineTo(-R * 0.7, 0);
  ctx.lineTo(-R * 0.85, R * 0.3);
  ctx.closePath();
  fillStroke(ctx, p.wing, p.outline, 3);
  ctx.restore();

  // ---- far wing (behind body, slightly darker)
  drawWing(ctx, sp, frame, -rx * 0.15, -ry * 0.35, 0.86, shade(p.wing, -18));

  // ---- body
  ctx.beginPath();
  if (body === 'ghost') {
    // wavy bottom edge for the ghost silhouette
    ctx.moveTo(-rx, 0);
    ctx.bezierCurveTo(-rx, -ry * 1.25, rx, -ry * 1.25, rx, 0);
    const waves = 4;
    for (let i = 0; i < waves; i++) {
      const x0 = rx - ((i + 1) / waves) * rx * 2;
      const xm = rx - ((i + 0.5) / waves) * rx * 2;
      ctx.quadraticCurveTo(xm, ry * (i % 2 === 0 ? 1.35 : 0.95), x0, ry * 0.75);
    }
    ctx.closePath();
  } else {
    ellipse(ctx, 0, 0, rx, ry, body === 'sleek' || body === 'acrobat' ? -0.12 : 0);
  }
  fillStroke(ctx, p.body, p.outline, 3.5);

  // belly highlight
  ctx.save();
  ellipse(ctx, 0, 0, rx, ry, body === 'sleek' || body === 'acrobat' ? -0.12 : 0);
  ctx.clip();
  ctx.fillStyle = p.belly;
  ctx.beginPath();
  ctx.ellipse(rx * 0.1, ry * 0.55, rx * 0.85, ry * 0.7, -0.1, 0, TAU);
  ctx.fill();
  // underside shading
  ctx.fillStyle = `${p.outline}22`;
  ctx.beginPath();
  ctx.ellipse(-rx * 0.2, -ry * 0.75, rx, ry * 0.6, 0.15, 0, TAU);
  ctx.fill();
  ctx.restore();

  // ---- armor plates (ironfur & bosses)
  if (sp.art.extras.includes('armorPlates')) {
    drawArmorPlates(ctx, R, rx, ry, p);
  }

  // ---- neck for long bodies
  if (body === 'long') {
    ctx.beginPath();
    ctx.moveTo(rx * 0.35, -ry * 0.4);
    ctx.quadraticCurveTo(rx * 0.9, -ry * 1.1, headX - headR * 0.4, headY + headR * 0.5);
    ctx.lineTo(headX + headR * 0.5, headY + headR * 0.9);
    ctx.quadraticCurveTo(rx * 0.8, -ry * 0.2, rx * 0.1, ry * 0.1);
    ctx.closePath();
    fillStroke(ctx, p.body, p.outline, 3);
  }

  // ---- head
  ctx.beginPath();
  ellipse(ctx, headX, headY, headR, headR * 0.94);
  fillStroke(ctx, p.body, p.outline, 3.5);
  // cheek blush for charm
  ctx.fillStyle = `${p.accent}66`;
  ellipse(ctx, headX + headR * 0.15, headY + headR * 0.35, headR * 0.3, headR * 0.2);
  ctx.fill();

  // ---- beak
  drawBeak(ctx, sp, headX, headY, headR);

  // ---- eye
  if (frame === 'hit') {
    // X_X cartoon eyes
    ctx.strokeStyle = p.outline;
    ctx.lineWidth = 3;
    const ex = headX + headR * 0.3;
    const ey = headY - headR * 0.12;
    const s = headR * 0.22;
    ctx.beginPath();
    ctx.moveTo(ex - s, ey - s);
    ctx.lineTo(ex + s, ey + s);
    ctx.moveTo(ex + s, ey - s);
    ctx.lineTo(ex - s, ey + s);
    ctx.stroke();
    // dizzy tongue
    ctx.beginPath();
    ctx.ellipse(headX + headR * 0.55, headY + headR * 0.75, headR * 0.18, headR * 0.3, 0.4, 0, TAU);
    fillStroke(ctx, '#e86a7a', p.outline, 2);
  } else {
    const ex = headX + headR * 0.32;
    const ey = headY - headR * 0.15;
    ctx.beginPath();
    ellipse(ctx, ex, ey, headR * 0.26, headR * 0.3);
    fillStroke(ctx, '#ffffff', p.outline, 2);
    ctx.beginPath();
    ellipse(ctx, ex + headR * 0.06, ey + headR * 0.03, headR * 0.13, headR * 0.16);
    ctx.fillStyle = body === 'ghost' ? p.accent : p.eye;
    ctx.fill();
    ctx.beginPath();
    ellipse(ctx, ex + headR * 0.12, ey - headR * 0.08, headR * 0.05, headR * 0.05);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    // brow for bosses / determined look
    if (sp.boss) {
      ctx.strokeStyle = p.outline;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(ex - headR * 0.3, ey - headR * 0.42);
      ctx.lineTo(ex + headR * 0.28, ey - headR * 0.24);
      ctx.stroke();
    }
  }

  // ---- head extras
  drawHeadExtras(ctx, sp, headX, headY, headR, p);

  // ---- near wing (in front of body)
  drawWing(ctx, sp, frame, rx * 0.05, -ry * 0.15, 1, p.wing);

  // stripe on wing
  if (sp.art.extras.includes('stripe')) {
    ctx.save();
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(rx * 0.0, -ry * 0.1);
    ctx.quadraticCurveTo(
      -rx * 0.5,
      -ry * 0.1 + wingTipY(sp, frame) * 0.4,
      -rx * 0.9,
      wingTipY(sp, frame) * 0.8,
    );
    ctx.stroke();
    ctx.restore();
  }

  // sparkles
  if (sp.art.extras.includes('sparkle')) {
    drawSparkles(ctx, R, frame);
  }

  // lantern hanging from the wing
  if (sp.art.extras.includes('lantern')) {
    ctx.strokeStyle = p.outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rx * 0.2, ry * 0.2);
    ctx.lineTo(rx * 0.25, ry * 0.9);
    ctx.stroke();
    const lx = rx * 0.25;
    const ly = ry * 1.05;
    ctx.beginPath();
    ellipse(ctx, lx, ly, R * 0.22, R * 0.28);
    fillStroke(ctx, '#ffd75e', '#8a6a1f', 2);
    const g = ctx.createRadialGradient(lx, ly, 1, lx, ly, R * 0.7);
    g.addColorStop(0, '#ffec9966');
    g.addColorStop(1, '#ffec9900');
    ctx.fillStyle = g;
    ctx.fillRect(lx - R, ly - R, R * 2, R * 2);
  }

  ctx.globalAlpha = 1;
  ctx.restore();
  return canvas;
}

function wingTipY(sp: SpeciesConfig, frame: BirdFrame): number {
  const spec = WING_SPECS[sp.art.wings];
  const R = 30 * sp.art.size;
  return Math.sin(WING_ANGLES[frame]) * R * 1.5 * spec.len;
}

function drawWing(
  ctx: Ctx2D,
  sp: SpeciesConfig,
  frame: BirdFrame,
  ox: number,
  oy: number,
  scaleMul: number,
  color: string,
): void {
  const spec = WING_SPECS[sp.art.wings];
  const R = 30 * sp.art.size;
  const len = R * 1.55 * spec.len * scaleMul;
  const chord = R * 0.62 * spec.chord * scaleMul;
  const ang = WING_ANGLES[frame];
  ctx.save();
  ctx.translate(ox, oy);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  // leading edge
  ctx.quadraticCurveTo(-len * 0.4, -chord * 0.55, -len, -chord * 0.25);
  if (spec.jagged) {
    // tattered trailing edge
    const tips = 4;
    for (let i = 0; i < tips; i++) {
      const t = i / tips;
      const x = -len + t * len;
      ctx.lineTo(x + len / tips / 2, chord * (0.35 + (i % 2) * 0.3));
      ctx.lineTo(x + len / tips, chord * 0.15);
    }
  } else {
    ctx.quadraticCurveTo(-len * 0.55, chord * 0.5, 0, chord * 0.42);
  }
  ctx.closePath();
  fillStroke(ctx, color, sp.palette.outline, 3);
  // feather lines
  ctx.strokeStyle = `${sp.palette.outline}55`;
  ctx.lineWidth = 2;
  for (let i = 1; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(-len * (0.3 + i * 0.2), -chord * 0.1);
    ctx.quadraticCurveTo(
      -len * (0.35 + i * 0.2),
      chord * 0.1,
      -len * (0.25 + i * 0.2),
      chord * 0.3,
    );
    ctx.stroke();
  }
  ctx.restore();
}

function drawBeak(ctx: Ctx2D, sp: SpeciesConfig, hx: number, hy: number, hr: number): void {
  const p = sp.palette;
  ctx.save();
  ctx.translate(hx + hr * 0.82, hy + hr * 0.1);
  switch (sp.art.beak) {
    case 'golden': {
      ctx.beginPath();
      ctx.moveTo(0, -hr * 0.3);
      ctx.lineTo(hr * 1.15, 0);
      ctx.lineTo(0, hr * 0.34);
      ctx.closePath();
      fillStroke(ctx, p.beak, '#8a6a1f', 2.5);
      // shine
      ctx.strokeStyle = '#fff6d0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hr * 0.15, -hr * 0.12);
      ctx.lineTo(hr * 0.75, -hr * 0.02);
      ctx.stroke();
      break;
    }
    case 'long': {
      ctx.beginPath();
      ctx.moveTo(0, -hr * 0.2);
      ctx.lineTo(hr * 1.5, hr * 0.05);
      ctx.lineTo(0, hr * 0.24);
      ctx.closePath();
      fillStroke(ctx, p.beak, p.outline, 2.5);
      break;
    }
    case 'hooked': {
      ctx.beginPath();
      ctx.moveTo(0, -hr * 0.28);
      ctx.quadraticCurveTo(hr * 0.9, -hr * 0.3, hr * 0.85, hr * 0.15);
      ctx.quadraticCurveTo(hr * 0.55, hr * 0.05, 0, hr * 0.3);
      ctx.closePath();
      fillStroke(ctx, p.beak, p.outline, 2.5);
      break;
    }
    case 'wide': {
      ctx.beginPath();
      ctx.moveTo(0, -hr * 0.26);
      ctx.lineTo(hr * 0.95, -hr * 0.05);
      ctx.lineTo(hr * 0.9, hr * 0.22);
      ctx.lineTo(0, hr * 0.28);
      ctx.closePath();
      fillStroke(ctx, p.beak, p.outline, 2.5);
      break;
    }
    default: {
      ctx.beginPath();
      ctx.moveTo(0, -hr * 0.24);
      ctx.lineTo(hr * 0.72, hr * 0.02);
      ctx.lineTo(0, hr * 0.28);
      ctx.closePath();
      fillStroke(ctx, p.beak, p.outline, 2.5);
    }
  }
  ctx.restore();
}

function drawHeadExtras(
  ctx: Ctx2D,
  sp: SpeciesConfig,
  hx: number,
  hy: number,
  hr: number,
  p: SpeciesConfig['palette'],
): void {
  const extras = sp.art.extras;
  if (extras.includes('topHat')) {
    ctx.save();
    ctx.translate(hx - hr * 0.1, hy - hr * 0.85);
    ctx.rotate(-0.08);
    ctx.beginPath();
    ctx.rect(-hr * 0.55, -hr * 0.18, hr * 1.1, hr * 0.22);
    fillStroke(ctx, '#2a2a33', '#111116', 2);
    ctx.beginPath();
    ctx.rect(-hr * 0.38, -hr * 0.95, hr * 0.76, hr * 0.8);
    fillStroke(ctx, '#2a2a33', '#111116', 2);
    ctx.fillStyle = p.accent;
    ctx.fillRect(-hr * 0.38, -hr * 0.38, hr * 0.76, hr * 0.14);
    ctx.restore();
  }
  if (extras.includes('crown')) {
    ctx.save();
    ctx.translate(hx - hr * 0.05, hy - hr * 0.95);
    ctx.beginPath();
    ctx.moveTo(-hr * 0.5, hr * 0.25);
    ctx.lineTo(-hr * 0.5, -hr * 0.15);
    ctx.lineTo(-hr * 0.22, hr * 0.05);
    ctx.lineTo(0, -hr * 0.3);
    ctx.lineTo(hr * 0.22, hr * 0.05);
    ctx.lineTo(hr * 0.5, -hr * 0.15);
    ctx.lineTo(hr * 0.5, hr * 0.25);
    ctx.closePath();
    fillStroke(ctx, '#ffd23e', '#8a6a1f', 2);
    ctx.restore();
  }
  if (extras.includes('goggles')) {
    ctx.save();
    ctx.strokeStyle = '#33333d';
    ctx.lineWidth = hr * 0.14;
    ctx.beginPath();
    ctx.moveTo(hx - hr * 0.9, hy - hr * 0.3);
    ctx.quadraticCurveTo(hx, hy - hr * 0.75, hx + hr * 0.9, hy - hr * 0.35);
    ctx.stroke();
    ctx.beginPath();
    ellipse(ctx, hx + hr * 0.3, hy - hr * 0.42, hr * 0.26, hr * 0.26);
    fillStroke(ctx, '#9fd8ffcc', '#33333d', 2.5);
    ctx.restore();
  }
  if (extras.includes('leafHat')) {
    ctx.save();
    ctx.translate(hx, hy - hr * 0.9);
    ctx.rotate(0.3);
    ctx.beginPath();
    ctx.ellipse(0, 0, hr * 0.5, hr * 0.22, 0, 0, TAU);
    fillStroke(ctx, '#6da84f', '#3c5c2e', 2);
    ctx.restore();
  }
}

function drawArmorPlates(
  ctx: Ctx2D,
  _R: number,
  rx: number,
  ry: number,
  p: SpeciesConfig['palette'],
): void {
  const plate = '#8f9dab';
  const dark = '#5d6a7a';
  const plates = [
    { x: -rx * 0.35, y: -ry * 0.25, w: rx * 0.5, h: ry * 0.42, rot: -0.2 },
    { x: rx * 0.15, y: -ry * 0.4, w: rx * 0.44, h: ry * 0.36, rot: 0.1 },
    { x: -rx * 0.05, y: ry * 0.18, w: rx * 0.46, h: ry * 0.34, rot: 0.05 },
  ];
  for (const pl of plates) {
    ctx.save();
    ctx.translate(pl.x, pl.y);
    ctx.rotate(pl.rot);
    ctx.beginPath();
    roundRectPath(ctx, -pl.w / 2, -pl.h / 2, pl.w, pl.h, 6);
    fillStroke(ctx, plate, dark, 2.5);
    // rivets
    ctx.fillStyle = dark;
    for (const [dx, dy] of [
      [-pl.w * 0.32, -pl.h * 0.28],
      [pl.w * 0.32, -pl.h * 0.28],
      [-pl.w * 0.32, pl.h * 0.28],
      [pl.w * 0.32, pl.h * 0.28],
    ]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 2.2, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  void p;
}

function drawSparkles(ctx: Ctx2D, R: number, frame: BirdFrame): void {
  const spots = [
    { x: -R * 1.1, y: -R * 0.7 },
    { x: R * 0.9, y: -R * 1.1 },
    { x: R * 1.2, y: R * 0.5 },
  ];
  ctx.fillStyle = '#ffe9a0';
  spots.forEach((s, i) => {
    const off = frame === 'up' ? i : frame === 'mid' ? i + 1 : i + 2;
    const tw = 0.6 + ((off * 37) % 10) / 14;
    drawStar(ctx, s.x, s.y, 4.5 * tw, '#ffe9a0');
  });
}

function drawStar(ctx: Ctx2D, x: number, y: number, r: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.4;
    const a = (i / 8) * TAU - Math.PI / 2;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function roundRectPath(
  ctx: Ctx2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Darken or lighten a hex color by amount (-100..100). */
export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, ((n >> 16) & 0xff) + amt));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 0xff) + amt));
  const b = Math.min(255, Math.max(0, (n & 0xff) + amt));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

/** Generate all bird textures (3 flap frames + hit frame) for a species. */
export function generateBirdTextures(
  textures: Phaser.Textures.TextureManager,
  id: SpeciesId,
): void {
  const sp = SPECIES[id];
  const frames: BirdFrame[] = ['up', 'mid', 'down', 'hit'];
  for (const f of frames) {
    const key = `bird_${id}_${f}`;
    if (textures.exists(key)) continue;
    textures.addCanvas(key, drawBird(sp, f));
  }
  // armor plate debris for armored species
  if (sp.armor && sp.armor.plateCount > 0 && !textures.exists(`plate_${id}`)) {
    const { canvas, ctx } = makeCanvas(48, 48);
    ctx.translate(24, 24);
    ctx.beginPath();
    roundRectPath(ctx, -16, -12, 32, 24, 6);
    fillStroke(ctx, '#8f9dah', '#5d6a7a', 3);
    ctx.fillStyle = '#5d6a7a';
    for (const [dx, dy] of [
      [-10, -6],
      [10, -6],
      [-10, 6],
      [10, 6],
    ]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 2.4, 0, TAU);
      ctx.fill();
    }
    textures.addCanvas(`plate_${id}`, canvas);
  }
}

// -------------------------------------------------------------- particles --

export function generateParticleTextures(textures: Phaser.Textures.TextureManager): void {
  const add = (
    key: string,
    draw: (ctx: Ctx2D, w: number, h: number) => void,
    w = 32,
    h = 32,
  ): void => {
    if (textures.exists(key)) return;
    const { canvas, ctx } = makeCanvas(w, h);
    draw(ctx, w, h);
    textures.addCanvas(key, canvas);
  };

  add('p_feather', (ctx, w, h) => {
    ctx.translate(w / 2, h / 2);
    ctx.rotate(0.5);
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.16, h * 0.36, 0, 0, TAU);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#ffffffaa';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.34);
    ctx.lineTo(0, h * 0.34);
    ctx.stroke();
  });

  add(
    'p_soft',
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,255,255,0.9)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    64,
    64,
  );

  add(
    'p_glow',
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.35, 'rgba(255,255,255,0.5)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    64,
    64,
  );

  add(
    'p_spark',
    (ctx, w, h) => {
      drawStar(ctx, w / 2, h / 2, w * 0.42, '#ffffff');
    },
    32,
    32,
  );

  add(
    'p_star',
    (ctx, w, h) => {
      drawStar(ctx, w / 2, h / 2, w * 0.46, '#ffffff');
    },
    32,
    32,
  );

  add(
    'p_drop',
    (ctx, w, h) => {
      ctx.beginPath();
      ctx.ellipse(w / 2, h / 2, w * 0.22, h * 0.34, 0, 0, TAU);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    },
    16,
    24,
  );

  add(
    'p_confetti',
    (ctx, w, h) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w * 0.2, h * 0.1, w * 0.6, h * 0.8);
    },
    16,
    16,
  );

  add(
    'p_smoke',
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(200,200,200,0.55)');
      g.addColorStop(1, 'rgba(200,200,200,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    48,
    48,
  );

  add(
    'p_rain',
    (ctx, w, h) => {
      ctx.strokeStyle = 'rgba(200,220,255,0.8)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(w / 2, 1);
      ctx.lineTo(w / 2 - 3, h - 1);
      ctx.stroke();
    },
    12,
    24,
  );

  add(
    'p_leaf',
    (ctx, w, h) => {
      ctx.translate(w / 2, h / 2);
      ctx.beginPath();
      ctx.ellipse(0, 0, w * 0.34, h * 0.18, 0.6, 0, TAU);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    },
    24,
    24,
  );

  add(
    'p_ring',
    (ctx, w, h) => {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w * 0.4, 0, TAU);
      ctx.stroke();
    },
    64,
    64,
  );

  add(
    'p_muzzle',
    (ctx, w, h) => {
      ctx.translate(w / 2, h / 2);
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const rad = i % 2 === 0 ? w * 0.46 : w * 0.16;
        const a = (i / 12) * TAU;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    },
    64,
    64,
  );

  add(
    'p_shell',
    (ctx, w, h) => {
      ctx.fillStyle = '#d9a441';
      ctx.fillRect(w * 0.3, h * 0.15, w * 0.4, h * 0.7);
      ctx.fillStyle = '#b87333';
      ctx.fillRect(w * 0.3, h * 0.15, w * 0.4, h * 0.18);
    },
    16,
    24,
  );

  add(
    'p_shadow',
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(0,0,0,0.35)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    64,
    32,
  );

  add(
    'p_firefly',
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0.5, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(220,255,150,1)');
      g.addColorStop(0.4, 'rgba(190,240,110,0.6)');
      g.addColorStop(1, 'rgba(190,240,110,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    24,
    24,
  );
}

// ------------------------------------------------------------------ props --

/** Generate one environment prop texture by kind. */
export function generatePropTexture(textures: Phaser.Textures.TextureManager, kind: string): void {
  if (textures.exists(`prop_${kind}`)) return;
  const W = 256;
  const H = 256;
  const { canvas, ctx } = makeCanvas(W, H);
  ctx.translate(W / 2, H / 2);
  const outline = '#2a2118';

  const wood = '#8a6238';
  const woodDark = '#6b4a28';
  const metal = '#9aa4ad';
  const metalDark = '#6e7880';

  switch (kind) {
    case 'windmill': {
      // tower
      ctx.beginPath();
      ctx.moveTo(-34, 120);
      ctx.lineTo(-20, -60);
      ctx.lineTo(20, -60);
      ctx.lineTo(34, 120);
      ctx.closePath();
      fillStroke(ctx, wood, outline, 4);
      // planks
      ctx.strokeStyle = woodDark;
      ctx.lineWidth = 2;
      for (let i = -40; i < 110; i += 24) {
        ctx.beginPath();
        ctx.moveTo(-30 + (i + 40) * 0.06, i);
        ctx.lineTo(30 - (i + 40) * 0.06, i);
        ctx.stroke();
      }
      // cap
      ctx.beginPath();
      ctx.arc(0, -60, 26, Math.PI, 0);
      fillStroke(ctx, '#a8433a', outline, 4);
      // door
      ctx.beginPath();
      roundRectPath(ctx, -12, 76, 24, 44, 8);
      fillStroke(ctx, woodDark, outline, 3);
      break;
    }
    case 'windmillBlades': {
      ctx.strokeStyle = outline;
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i / 4) * TAU);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(14, -78);
        ctx.lineTo(-10, -70);
        ctx.closePath();
        fillStroke(ctx, '#d9c9a8', outline, 3);
        // lattice
        ctx.strokeStyle = woodDark;
        ctx.lineWidth = 1.5;
        for (let t = 0.25; t < 1; t += 0.25) {
          ctx.beginPath();
          ctx.moveTo(12 * t, -74 * t);
          ctx.lineTo(-8 * t, -66 * t);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, TAU);
      fillStroke(ctx, metalDark, outline, 3);
      break;
    }
    case 'scarecrow': {
      // post
      ctx.fillStyle = woodDark;
      ctx.fillRect(-6, -20, 12, 130);
      ctx.strokeStyle = outline;
      ctx.lineWidth = 3;
      ctx.strokeRect(-6, -20, 12, 130);
      // arms
      ctx.fillRect(-70, -10, 140, 10);
      ctx.strokeRect(-70, -10, 140, 10);
      // shirt
      ctx.beginPath();
      roundRectPath(ctx, -34, -18, 68, 70, 12);
      fillStroke(ctx, '#b0563f', outline, 3.5);
      // straw hands
      ctx.strokeStyle = '#d9b45f';
      ctx.lineWidth = 3;
      for (const sx of [-70, 70]) {
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(sx, -5);
          ctx.lineTo(sx + Math.sign(sx) * 16, -5 + i * 6);
          ctx.stroke();
        }
      }
      // head sack
      ctx.beginPath();
      ellipse(ctx, 0, -44, 26, 30);
      fillStroke(ctx, '#d9b45f', outline, 3.5);
      // stitch smile + button eyes
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -38, 12, 0.2, Math.PI - 0.2);
      ctx.stroke();
      ctx.fillStyle = outline;
      ctx.beginPath();
      ctx.arc(-9, -50, 3, 0, TAU);
      ctx.arc(9, -50, 3, 0, TAU);
      ctx.fill();
      // hat
      ctx.beginPath();
      ellipse(ctx, 0, -66, 30, 8);
      fillStroke(ctx, '#7a5a30', outline, 3);
      ctx.beginPath();
      roundRectPath(ctx, -16, -92, 32, 26, 6);
      fillStroke(ctx, '#7a5a30', outline, 3);
      break;
    }
    case 'can': {
      ctx.beginPath();
      roundRectPath(ctx, -14, -20, 28, 40, 4);
      fillStroke(ctx, '#c4cdd4', outline, 3);
      ctx.fillStyle = '#d9534f';
      ctx.fillRect(-14, -8, 28, 14);
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2;
      ctx.strokeRect(-14, -8, 28, 14);
      ellipse(ctx, 0, -20, 14, 5);
      fillStroke(ctx, '#e8eef2', outline, 2.5);
      break;
    }
    case 'rope': {
      // beam
      ctx.fillStyle = woodDark;
      ctx.fillRect(-60, -110, 120, 16);
      ctx.strokeStyle = outline;
      ctx.lineWidth = 3;
      ctx.strokeRect(-60, -110, 120, 16);
      // rope
      ctx.strokeStyle = '#c9a86a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, -94);
      ctx.quadraticCurveTo(6, -40, 0, 30);
      ctx.stroke();
      // loop
      ctx.beginPath();
      ellipse(ctx, 0, 44, 12, 16);
      ctx.stroke();
      break;
    }
    case 'bucket': {
      ctx.beginPath();
      ctx.moveTo(-24, -26);
      ctx.lineTo(24, -26);
      ctx.lineTo(18, 26);
      ctx.lineTo(-18, 26);
      ctx.closePath();
      fillStroke(ctx, metal, outline, 3.5);
      ellipse(ctx, 0, -26, 24, 7);
      fillStroke(ctx, metalDark, outline, 3);
      ctx.strokeStyle = metalDark;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -26, 26, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      break;
    }
    case 'bell': {
      // frame
      ctx.strokeStyle = woodDark;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(-52, 60);
      ctx.lineTo(-40, -70);
      ctx.lineTo(40, -70);
      ctx.lineTo(52, 60);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-46, -70);
      ctx.lineTo(46, -70);
      ctx.stroke();
      // bell body
      ctx.beginPath();
      ctx.moveTo(-30, 20);
      ctx.quadraticCurveTo(-32, -40, 0, -48);
      ctx.quadraticCurveTo(32, -40, 30, 20);
      ctx.quadraticCurveTo(0, 32, -30, 20);
      ctx.closePath();
      fillStroke(ctx, '#d9a441', outline, 4);
      ctx.beginPath();
      ellipse(ctx, 0, -52, 8, 8);
      fillStroke(ctx, '#b8862f', outline, 3);
      // clapper
      ctx.beginPath();
      ctx.arc(0, 26, 7, 0, TAU);
      fillStroke(ctx, metalDark, outline, 2.5);
      break;
    }
    case 'mushroom':
    case 'glowshroom': {
      const glow = kind === 'glowshroom';
      const capColor = glow ? '#5fd9c9' : '#d9534f';
      // stem
      ctx.beginPath();
      roundRectPath(ctx, -12, -6, 24, 46, 8);
      fillStroke(ctx, glow ? '#bfeee6' : '#e8dcc8', outline, 3);
      // cap
      ctx.beginPath();
      ctx.ellipse(0, -8, 34, 24, 0, Math.PI, 0);
      ctx.closePath();
      fillStroke(ctx, capColor, outline, 3.5);
      // spots
      ctx.fillStyle = glow ? '#d9fff8' : '#f2e8d8';
      for (const [dx, dy, r] of [
        [-14, -16, 5],
        [2, -22, 6],
        [16, -14, 4],
      ]) {
        ctx.beginPath();
        ctx.arc(dx, dy, r, 0, TAU);
        ctx.fill();
      }
      if (glow) {
        const g = ctx.createRadialGradient(0, -10, 4, 0, -10, 60);
        g.addColorStop(0, 'rgba(120,240,220,0.5)');
        g.addColorStop(1, 'rgba(120,240,220,0)');
        ctx.fillStyle = g;
        ctx.fillRect(-60, -70, 120, 120);
      }
      break;
    }
    case 'lantern': {
      // hook
      ctx.strokeStyle = metalDark;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -70, 12, Math.PI, 0);
      ctx.stroke();
      // body
      ctx.beginPath();
      roundRectPath(ctx, -20, -58, 40, 56, 8);
      fillStroke(ctx, '#3a3a44', outline, 3.5);
      // glass
      ctx.beginPath();
      roundRectPath(ctx, -13, -50, 26, 40, 5);
      fillStroke(ctx, '#ffd75e', '#8a6a1f', 2);
      // flame
      ctx.beginPath();
      ellipse(ctx, 0, -30, 6, 10);
      fillStroke(ctx, '#ff9e3d', '#d96a1f', 1.5);
      // glow
      const g = ctx.createRadialGradient(0, -30, 4, 0, -30, 70);
      g.addColorStop(0, 'rgba(255,215,94,0.5)');
      g.addColorStop(1, 'rgba(255,215,94,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-70, -100, 140, 140);
      break;
    }
    case 'sign': {
      ctx.fillStyle = woodDark;
      ctx.fillRect(-8, 0, 16, 90);
      ctx.strokeStyle = outline;
      ctx.lineWidth = 3;
      ctx.strokeRect(-8, 0, 16, 90);
      ctx.save();
      ctx.rotate(-0.06);
      ctx.beginPath();
      roundRectPath(ctx, -70, -60, 140, 64, 8);
      fillStroke(ctx, wood, outline, 4);
      // plank split
      ctx.strokeStyle = woodDark;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(10, -60);
      ctx.lineTo(18, 4);
      ctx.stroke();
      // scribble text
      ctx.strokeStyle = '#4d3c22';
      ctx.lineWidth = 4;
      for (let i = 0; i < 2; i++) {
        ctx.beginPath();
        ctx.moveTo(-52, -40 + i * 22);
        ctx.lineTo(30 - i * 20, -40 + i * 22);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case 'hollow': {
      // trunk
      ctx.beginPath();
      ctx.moveTo(-40, 120);
      ctx.quadraticCurveTo(-46, 0, -30, -100);
      ctx.quadraticCurveTo(0, -116, 30, -100);
      ctx.quadraticCurveTo(46, 0, 40, 120);
      ctx.closePath();
      fillStroke(ctx, '#5d4228', outline, 4);
      // bark lines
      ctx.strokeStyle = '#4a331e';
      ctx.lineWidth = 2.5;
      for (const x of [-18, 0, 16]) {
        ctx.beginPath();
        ctx.moveTo(x, -90);
        ctx.quadraticCurveTo(x + 6, 0, x - 4, 110);
        ctx.stroke();
      }
      // hole
      ctx.beginPath();
      ellipse(ctx, 0, -20, 20, 28);
      fillStroke(ctx, '#17100a', outline, 3);
      // glint inside
      ctx.fillStyle = 'rgba(255,235,160,0.25)';
      ctx.beginPath();
      ellipse(ctx, 6, -28, 5, 8, 0.4);
      ctx.fill();
      break;
    }
    case 'bottle': {
      ctx.beginPath();
      roundRectPath(ctx, -10, -14, 20, 44, 6);
      fillStroke(ctx, 'rgba(90,160,90,0.9)', '#2e5c2e', 2.5);
      ctx.beginPath();
      roundRectPath(ctx, -4, -34, 8, 22, 3);
      fillStroke(ctx, 'rgba(90,160,90,0.9)', '#2e5c2e', 2.5);
      ctx.fillStyle = '#c9a86a';
      ctx.fillRect(-4, -40, 8, 8);
      // label
      ctx.fillStyle = '#e8dcc8';
      ctx.fillRect(-7, 0, 14, 16);
      // shine
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-5, -8);
      ctx.lineTo(-5, 24);
      ctx.stroke();
      break;
    }
    case 'wagon': {
      // body
      ctx.beginPath();
      roundRectPath(ctx, -80, -30, 160, 50, 8);
      fillStroke(ctx, wood, outline, 4);
      ctx.strokeStyle = woodDark;
      ctx.lineWidth = 2.5;
      for (let x = -60; x <= 60; x += 30) {
        ctx.beginPath();
        ctx.moveTo(x, -30);
        ctx.lineTo(x, 20);
        ctx.stroke();
      }
      // handle
      ctx.strokeStyle = woodDark;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(80, 0);
      ctx.lineTo(130, -24);
      ctx.stroke();
      // wheels
      for (const wx of [-46, 46]) {
        ctx.beginPath();
        ctx.arc(wx, 34, 26, 0, TAU);
        fillStroke(ctx, woodDark, outline, 4);
        ctx.strokeStyle = wood;
        ctx.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.moveTo(wx, 34);
          ctx.lineTo(wx + Math.cos((i / 4) * TAU) * 22, 34 + Math.sin((i / 4) * TAU) * 22);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(wx, 34, 6, 0, TAU);
        fillStroke(ctx, metal, outline, 2);
      }
      // tarp roll
      ctx.beginPath();
      roundRectPath(ctx, -70, -44, 90, 18, 9);
      fillStroke(ctx, '#7a8a5a', outline, 3);
      break;
    }
    case 'weathervane':
    case 'flagpole': {
      const isFlag = kind === 'flagpole';
      ctx.strokeStyle = metalDark;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, 110);
      ctx.lineTo(0, -90);
      ctx.stroke();
      // cardinal cross
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-26, -60);
      ctx.lineTo(26, -60);
      ctx.moveTo(0, -74);
      ctx.lineTo(0, -46);
      ctx.stroke();
      if (isFlag) {
        ctx.beginPath();
        ctx.moveTo(0, -90);
        ctx.quadraticCurveTo(40, -84, 66, -70);
        ctx.quadraticCurveTo(36, -66, 0, -58);
        ctx.closePath();
        fillStroke(ctx, '#d9534f', outline, 3);
      } else {
        // rooster silhouette
        ctx.save();
        ctx.translate(0, -96);
        ctx.beginPath();
        ctx.ellipse(0, 0, 18, 10, 0, 0, TAU);
        fillStroke(ctx, '#3a3a44', outline, 2.5);
        ctx.beginPath();
        ctx.moveTo(14, -4);
        ctx.lineTo(26, -12);
        ctx.lineTo(18, 2);
        ctx.closePath();
        fillStroke(ctx, '#3a3a44', outline, 2.5);
        ctx.beginPath();
        ctx.moveTo(-16, -2);
        ctx.quadraticCurveTo(-30, -14, -22, 4);
        ctx.closePath();
        fillStroke(ctx, '#3a3a44', outline, 2);
        // comb
        ctx.fillStyle = '#d9534f';
        ctx.beginPath();
        ctx.arc(20, -14, 4, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      break;
    }
    case 'puddle': {
      ctx.beginPath();
      ellipse(ctx, 0, 0, 90, 26);
      fillStroke(ctx, 'rgba(90,140,190,0.85)', 'rgba(40,70,110,0.6)', 3);
      ctx.strokeStyle = 'rgba(220,240,255,0.5)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ellipse(ctx, -20, -4, 34, 8);
      ctx.stroke();
      ctx.beginPath();
      ellipse(ctx, 30, 6, 20, 5);
      ctx.stroke();
      break;
    }
    case 'lighthouse': {
      // tower
      ctx.beginPath();
      ctx.moveTo(-40, 120);
      ctx.lineTo(-24, -70);
      ctx.lineTo(24, -70);
      ctx.lineTo(40, 120);
      ctx.closePath();
      fillStroke(ctx, '#e8e2d0', outline, 4);
      // stripes
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-40, 120);
      ctx.lineTo(-24, -70);
      ctx.lineTo(24, -70);
      ctx.lineTo(40, 120);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = '#d9534f';
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(-44, -50 + i * 62, 88, 30);
      }
      ctx.restore();
      // gallery
      ctx.beginPath();
      ctx.rect(-30, -84, 60, 14);
      fillStroke(ctx, metalDark, outline, 3);
      // lamp room
      ctx.beginPath();
      roundRectPath(ctx, -18, -116, 36, 32, 6);
      fillStroke(ctx, '#ffd75e', outline, 3);
      const g = ctx.createRadialGradient(0, -100, 4, 0, -100, 80);
      g.addColorStop(0, 'rgba(255,230,140,0.65)');
      g.addColorStop(1, 'rgba(255,230,140,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-80, -180, 160, 160);
      // roof
      ctx.beginPath();
      ctx.moveTo(-22, -116);
      ctx.lineTo(0, -140);
      ctx.lineTo(22, -116);
      ctx.closePath();
      fillStroke(ctx, '#d9534f', outline, 3);
      break;
    }
    case 'gullDecoy': {
      // pole
      ctx.fillStyle = woodDark;
      ctx.fillRect(-5, -10, 10, 120);
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-5, -10, 10, 120);
      // gull body
      ctx.save();
      ctx.translate(0, -30);
      ctx.beginPath();
      ellipse(ctx, 0, 0, 30, 18);
      fillStroke(ctx, '#f2f2ee', outline, 3);
      ctx.beginPath();
      ellipse(ctx, 22, -12, 12, 10);
      fillStroke(ctx, '#f2f2ee', outline, 3);
      // beak
      ctx.beginPath();
      ctx.moveTo(32, -12);
      ctx.lineTo(46, -8);
      ctx.lineTo(32, -6);
      ctx.closePath();
      fillStroke(ctx, '#f2a541', outline, 2);
      // eye
      ctx.fillStyle = outline;
      ctx.beginPath();
      ctx.arc(26, -14, 2.4, 0, TAU);
      ctx.fill();
      // wing
      ctx.beginPath();
      ellipse(ctx, -6, -2, 18, 9, -0.2);
      fillStroke(ctx, '#c9c9c2', outline, 2.5);
      ctx.restore();
      break;
    }
    case 'barrel':
    case 'crate': {
      if (kind === 'barrel') {
        ctx.beginPath();
        roundRectPath(ctx, -30, -44, 60, 88, 14);
        fillStroke(ctx, wood, outline, 4);
        ctx.strokeStyle = woodDark;
        ctx.lineWidth = 2;
        for (const x of [-14, 0, 14]) {
          ctx.beginPath();
          ctx.moveTo(x, -42);
          ctx.quadraticCurveTo(x * 1.2, 0, x, 42);
          ctx.stroke();
        }
        ctx.strokeStyle = metalDark;
        ctx.lineWidth = 5;
        for (const y of [-26, 0, 26]) {
          ctx.beginPath();
          ctx.moveTo(-30, y);
          ctx.quadraticCurveTo(0, y + 6, 30, y);
          ctx.stroke();
        }
      } else {
        ctx.beginPath();
        roundRectPath(ctx, -38, -38, 76, 76, 6);
        fillStroke(ctx, wood, outline, 4);
        ctx.strokeStyle = woodDark;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-38, -38);
        ctx.lineTo(38, 38);
        ctx.moveTo(38, -38);
        ctx.lineTo(-38, 38);
        ctx.stroke();
        ctx.strokeRect(-38, -38, 76, 76);
      }
      break;
    }
    case 'nest': {
      ctx.beginPath();
      ellipse(ctx, 0, 10, 44, 20);
      fillStroke(ctx, '#7a5a30', outline, 3.5);
      ctx.strokeStyle = '#5d4228';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.ellipse(0, 8 - i * 2, 40 - i * 3, 16 - i, (i % 2) * 0.2 - 0.1, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }
      // eggs
      for (const [ex, ey] of [
        [-12, 2],
        [4, -2],
        [16, 4],
      ]) {
        ctx.beginPath();
        ellipse(ctx, ex, ey, 9, 11);
        fillStroke(ctx, '#e8e2d0', outline, 2);
        ctx.fillStyle = '#b0a890';
        ctx.beginPath();
        ctx.arc(ex - 2, ey - 2, 1.6, 0, TAU);
        ctx.arc(ex + 3, ey + 3, 1.3, 0, TAU);
        ctx.fill();
      }
      break;
    }
    case 'owlStatue': {
      // pedestal
      ctx.beginPath();
      roundRectPath(ctx, -34, 40, 68, 60, 6);
      fillStroke(ctx, '#8a8a92', outline, 4);
      ctx.strokeStyle = '#6e6e76';
      ctx.lineWidth = 2;
      ctx.strokeRect(-26, 50, 52, 40);
      // owl body
      ctx.beginPath();
      ellipse(ctx, 0, 0, 34, 44);
      fillStroke(ctx, '#9a9aa2', outline, 4);
      // ear tufts
      ctx.beginPath();
      ctx.moveTo(-26, -30);
      ctx.lineTo(-16, -52);
      ctx.lineTo(-8, -34);
      ctx.closePath();
      fillStroke(ctx, '#9a9aa2', outline, 3);
      ctx.beginPath();
      ctx.moveTo(26, -30);
      ctx.lineTo(16, -52);
      ctx.lineTo(8, -34);
      ctx.closePath();
      fillStroke(ctx, '#9a9aa2', outline, 3);
      // face disc
      ctx.beginPath();
      ellipse(ctx, 0, -12, 24, 20);
      fillStroke(ctx, '#b8b8c0', outline, 2.5);
      // eyes
      for (const ex of [-10, 10]) {
        ctx.beginPath();
        ellipse(ctx, ex, -14, 7, 8);
        fillStroke(ctx, '#e8d44f', outline, 2);
        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.arc(ex, -13, 3, 0, TAU);
        ctx.fill();
      }
      // beak
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(-5, 0);
      ctx.lineTo(5, 0);
      ctx.closePath();
      fillStroke(ctx, '#7a7a82', outline, 2);
      // wing lines
      ctx.strokeStyle = '#7a7a82';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-24, 0);
      ctx.quadraticCurveTo(-30, 20, -18, 34);
      ctx.moveTo(24, 0);
      ctx.quadraticCurveTo(30, 20, 18, 34);
      ctx.stroke();
      break;
    }
    case 'crystal': {
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 80);
      g.addColorStop(0, 'rgba(140,220,255,0.5)');
      g.addColorStop(1, 'rgba(140,220,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-80, -80, 160, 160);
      const shards = [
        { x: 0, y: 0, w: 26, h: 70, rot: 0 },
        { x: -24, y: 14, w: 18, h: 46, rot: -0.3 },
        { x: 22, y: 16, w: 16, h: 40, rot: 0.25 },
      ];
      for (const s of shards) {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.beginPath();
        ctx.moveTo(0, -s.h / 2);
        ctx.lineTo(s.w / 2, -s.h * 0.1);
        ctx.lineTo(s.w * 0.3, s.h / 2);
        ctx.lineTo(-s.w * 0.3, s.h / 2);
        ctx.lineTo(-s.w / 2, -s.h * 0.1);
        ctx.closePath();
        fillStroke(ctx, 'rgba(150,225,255,0.92)', '#3d7ea8', 3);
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-s.w * 0.15, -s.h * 0.3);
        ctx.lineTo(-s.w * 0.05, s.h * 0.3);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }
    case 'gravestone': {
      ctx.beginPath();
      ctx.moveTo(-34, 60);
      ctx.lineTo(-34, -20);
      ctx.arc(0, -20, 34, Math.PI, 0);
      ctx.lineTo(34, 60);
      ctx.closePath();
      fillStroke(ctx, '#9a9aa2', outline, 4);
      ctx.strokeStyle = '#6e6e76';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-16, -20);
      ctx.lineTo(16, -20);
      ctx.moveTo(0, -36);
      ctx.lineTo(0, -4);
      ctx.stroke();
      // moss
      ctx.fillStyle = 'rgba(110,150,90,0.6)';
      ctx.beginPath();
      ellipse(ctx, -20, 44, 14, 8);
      ctx.fill();
      break;
    }
    default: {
      // fallback: simple crate-like box so nothing is ever invisible
      ctx.beginPath();
      roundRectPath(ctx, -30, -30, 60, 60, 6);
      fillStroke(ctx, wood, outline, 3);
    }
  }

  textures.addCanvas(`prop_${kind}`, canvas);
}

/** Event props: balloons & frogs. */
export function generateEventTextures(textures: Phaser.Textures.TextureManager): void {
  if (!textures.exists('prop_balloon')) {
    const { canvas, ctx } = makeCanvas(96, 140);
    ctx.translate(48, 50);
    const colors = ['#e85d5d', '#5da8e8', '#e8c95d', '#7ae85d'];
    colors.forEach((c, i) => {
      ctx.save();
      ctx.translate((i - 1.5) * 4, 0);
      ctx.beginPath();
      ellipse(ctx, 0, 0, 20, 26);
      fillStroke(ctx, c, '#2a2118', 3);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ellipse(ctx, -7, -9, 5, 8, -0.4);
      ctx.fill();
      ctx.restore();
    });
    // strings
    ctx.strokeStyle = '#2a2118';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 26);
    ctx.quadraticCurveTo(6, 44, 0, 62);
    ctx.stroke();
    textures.addCanvas('prop_balloon', canvas);
  }
  if (!textures.exists('prop_frog')) {
    const { canvas, ctx } = makeCanvas(80, 60);
    ctx.translate(40, 34);
    // lily pad
    ctx.beginPath();
    ellipse(ctx, 0, 14, 34, 10);
    fillStroke(ctx, '#4d8a4a', '#2e5c2e', 2.5);
    // frog
    ctx.beginPath();
    ellipse(ctx, 0, 0, 20, 14);
    fillStroke(ctx, '#6dbb5a', '#2e5c2e', 3);
    for (const ex of [-10, 10]) {
      ctx.beginPath();
      ellipse(ctx, ex, -12, 7, 8);
      fillStroke(ctx, '#6dbb5a', '#2e5c2e', 2.5);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex, -13, 4.4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#171008';
      ctx.beginPath();
      ctx.arc(ex, -13, 2, 0, TAU);
      ctx.fill();
    }
    // smile
    ctx.strokeStyle = '#2e5c2e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0.3, Math.PI - 0.3);
    ctx.stroke();
    textures.addCanvas('prop_frog', canvas);
  }
}
/** Cartoon shotgun held at the bottom of the screen (recoils when firing). */
export function generateGunTexture(textures: Phaser.Textures.TextureManager): void {
  if (textures.exists('gun')) return;
  const { canvas, ctx } = makeCanvas(360, 220);
  ctx.translate(180, 110);
  ctx.rotate(-0.5);
  const outline = '#241a10';
  // barrel
  ctx.beginPath();
  roundRectPath(ctx, -30, -150, 34, 190, 10);
  fillStroke(ctx, '#4a4a55', outline, 4);
  ctx.beginPath();
  roundRectPath(ctx, 8, -140, 26, 180, 9);
  fillStroke(ctx, '#3d3d47', outline, 4);
  // muzzle rims
  ctx.beginPath();
  ellipse(ctx, -13, -150, 17, 7);
  fillStroke(ctx, '#5d5d6a', outline, 3);
  ctx.beginPath();
  ellipse(ctx, 21, -140, 13, 6);
  fillStroke(ctx, '#52525e', outline, 3);
  // wood fore-end
  ctx.beginPath();
  roundRectPath(ctx, -36, 20, 76, 52, 12);
  fillStroke(ctx, '#8a5a32', outline, 4);
  ctx.strokeStyle = '#6b4424';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-30, 30 + i * 12);
    ctx.lineTo(34, 28 + i * 12);
    ctx.stroke();
  }
  // stock
  ctx.beginPath();
  ctx.moveTo(-20, 66);
  ctx.quadraticCurveTo(-46, 120, -20, 160);
  ctx.quadraticCurveTo(10, 176, 30, 150);
  ctx.quadraticCurveTo(44, 110, 30, 66);
  ctx.closePath();
  fillStroke(ctx, '#9a6a3d', outline, 4);
  // trigger guard
  ctx.strokeStyle = outline;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(4, 84, 16, 0.2, Math.PI - 0.2);
  ctx.stroke();
  // gold inlay charm
  ctx.beginPath();
  ellipse(ctx, -2, 44, 7, 7);
  fillStroke(ctx, '#ffd23e', '#8a6a1f', 2);
  textures.addCanvas('gun', canvas);
}
