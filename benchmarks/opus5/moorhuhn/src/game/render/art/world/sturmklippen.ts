/**
 * Sturmklippen – blustery coast by day. Cool daylight from the top-left, dramatic torn
 * clouds, teal sea with white foam, a wooden pier and grassy cliffs on the right.
 */
import type { Ctx2D, LayerPaintRequest } from '../contracts';
import { MAPS } from '../../../config/maps';
import type { MapLayerPainters } from './layers';
import { foam, front, near } from './sturmklippenNear';
import {
  blades,
  css,
  glow,
  glowEllipse,
  mistBand,
  mixc,
  puffCloud,
  range,
  ridge,
  sampleAt,
  smoothProfile,
  traceLine,
  vGrad,
} from './kit';

const MAP = MAPS.sturmklippen;
const PAL = MAP.palette;
const HORIZON = 620;
const SUN_X = 430;
const SUN_Y = 150;

// ------------------------------------------------------------------ sky

function sky(ctx: Ctx2D, { width: w, height: h, rand }: LayerPaintRequest): void {
  ctx.fillStyle = vGrad(ctx, 0, h, [
    [0, '#34506c'],
    [0.22, css(PAL.skyTop)],
    [0.45, '#7896aa'],
    [0.58, '#a8bfca'],
    [0.66, css(PAL.skyBottom)],
    [1, '#eef3f2'],
  ]);
  ctx.fillRect(0, 0, w, h);

  // bright break in the clouds around the hidden sun
  glowEllipse(ctx, SUN_X, SUN_Y + 60, 900, 520, 0xfff4d6, 0.5);
  glow(ctx, SUN_X, SUN_Y, 260, 0xffffff, 0.75);

  // sunbeams slanting down to the right
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 8; i++) {
    const a = 0.55 + i * 0.13 + (rand() - 0.5) * 0.06;
    const sp = range(rand, 0.02, 0.05);
    const len = range(rand, 900, 1300);
    ctx.beginPath();
    ctx.moveTo(SUN_X, SUN_Y);
    ctx.lineTo(SUN_X + Math.cos(a - sp) * len, SUN_Y + Math.sin(a - sp) * len);
    ctx.lineTo(SUN_X + Math.cos(a + sp) * len, SUN_Y + Math.sin(a + sp) * len);
    ctx.closePath();
    const g = ctx.createRadialGradient(SUN_X, SUN_Y, 100, SUN_X, SUN_Y, len);
    g.addColorStop(0, 'rgba(255,248,225,0.09)');
    g.addColorStop(1, 'rgba(255,248,225,0)');
    ctx.fillStyle = g;
    ctx.fill();
  }
  ctx.restore();

  // distant flat cloud deck near the horizon
  for (let i = 0; i < 22; i++) {
    const x = rand() * w;
    const y = range(rand, 540, 640);
    glowEllipse(
      ctx,
      x,
      y,
      range(rand, 160, 380),
      range(rand, 14, 30),
      rand() < 0.5 ? 0xe6eef0 : 0x8ea4b3,
      range(rand, 0.35, 0.6),
    );
  }

  // big dramatic cumulus masses, lit from the top-left
  const big: [number, number, number, number][] = [
    [140, 230, 480, 150],
    [760, 110, 520, 130],
    [1300, 270, 600, 170],
    [1820, 130, 460, 140],
    [560, 470, 360, 90],
    [1640, 500, 380, 80],
  ];
  for (const [cx, cy, bw, bh] of big) {
    const dist = Math.hypot(cx - SUN_X, cy - SUN_Y);
    const lit = Math.max(0, 1 - dist / 1500);
    // dark underside first
    puffCloud(
      ctx,
      rand,
      cx + 20,
      cy + bh * 0.25,
      bw * 0.95,
      bh * 0.6,
      {
        shadow: '#4f6577',
        base: '#627a8b',
        light: '#7b92a1',
      },
      16,
    );
    puffCloud(
      ctx,
      rand,
      cx,
      cy,
      bw,
      bh,
      {
        shadow: mixc(0x7a91a2, 0x5e7485, 1 - lit),
        base: mixc(0xc4d2da, 0x97abb8, 1 - lit),
        light: mixc(0xfffcf0, 0xdfe7ea, 1 - lit),
      },
      24,
    );
    // sun-kissed rim
    ctx.save();
    ctx.globalAlpha = 0.5 * lit;
    puffCloud(
      ctx,
      rand,
      cx - bw * 0.12,
      cy - bh * 0.2,
      bw * 0.6,
      bh * 0.5,
      {
        shadow: 'rgba(0,0,0,0)',
        base: 'rgba(255,250,232,0.4)',
        light: '#ffffff',
      },
      10,
    );
    ctx.restore();
  }

  // torn scud streaks racing with the wind
  for (let i = 0; i < 34; i++) {
    const x = rand() * w;
    const y = range(rand, 200, 680);
    const l = range(rand, 120, 380);
    const th = range(rand, 8, 18);
    const col = y < 450 ? 0xeaf0f2 : 0x6c8395;
    const a = range(rand, 0.25, 0.45);
    for (let k = 0; k < 3; k++) {
      glowEllipse(
        ctx,
        x + (k - 1) * l * 0.3,
        y - k * l * 0.02,
        l * (0.35 - Math.abs(k - 1) * 0.1),
        th,
        col,
        a,
      );
    }
  }
  mistBand(ctx, 0, w, 640, 90, PAL.fog, 0.5);
}

// ------------------------------------------------------------------ far

function far(ctx: Ctx2D, { width: w, height: h, rand }: LayerPaintRequest): void {
  // islands on the horizon
  const islands: [number, number, number][] = [
    [260, 240, 34],
    [1180, 380, 52],
    [1990, 260, 28],
  ];
  for (const [ix, iw, ih] of islands) {
    const ys = ridge(rand, iw, { step: 6, base: 0, amp: 1, scale: 60, octaves: 3 });
    ctx.beginPath();
    ctx.moveTo(ix - iw / 2, HORIZON + 2);
    for (let i = 0; i < ys.length; i++) {
      const u = i / (ys.length - 1);
      const env = Math.pow(Math.sin(u * Math.PI), 0.7);
      ctx.lineTo(ix - iw / 2 + u * iw, HORIZON + 2 - env * ih * (0.6 + ys[i]! * -0.8));
    }
    ctx.lineTo(ix + iw / 2, HORIZON + 2);
    ctx.closePath();
    ctx.fillStyle = mixc(0x6f8797, PAL.fog, 0.45);
    ctx.fill();
  }

  // sea
  ctx.fillStyle = vGrad(ctx, HORIZON, h, [
    [0, '#9ab8c0'],
    [0.08, '#6f9dab'],
    [0.3, '#3f8296'],
    [1, css(PAL.water)],
  ]);
  ctx.fillRect(0, HORIZON, w, h - HORIZON);

  // sea stacks with a little arch
  const stack = (x: number, bw: number, bh: number): void => {
    const top = HORIZON + 30 - bh;
    ctx.beginPath();
    ctx.moveTo(x - bw * 0.6, HORIZON + 34);
    ctx.lineTo(x - bw * 0.45, top + bh * 0.3);
    ctx.lineTo(x - bw * 0.3, top + 6);
    ctx.quadraticCurveTo(x, top - 8, x + bw * 0.35, top + 4);
    ctx.lineTo(x + bw * 0.5, top + bh * 0.4);
    ctx.lineTo(x + bw * 0.62, HORIZON + 34);
    ctx.closePath();
    ctx.fillStyle = mixc(0x4a5e6a, PAL.fog, 0.3);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - bw * 0.45, top + bh * 0.3);
    ctx.lineTo(x - bw * 0.3, top + 6);
    ctx.quadraticCurveTo(x - bw * 0.1, top, x - bw * 0.05, top + 8);
    ctx.lineTo(x - bw * 0.15, HORIZON + 34);
    ctx.lineTo(x - bw * 0.6, HORIZON + 34);
    ctx.closePath();
    ctx.fillStyle = mixc(0x8fa2aa, PAL.fog, 0.3);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(x - bw * 0.7, HORIZON + 30, bw * 1.4, 3);
  };
  stack(1520, 70, 62);
  stack(1600, 40, 38);
  stack(1690, 54, 50);
  stack(560, 36, 30);

  // tiny sailing ship
  const sx = 760;
  const sy = HORIZON + 14;
  ctx.fillStyle = '#4f6070';
  ctx.beginPath();
  ctx.moveTo(sx - 20, sy);
  ctx.lineTo(sx + 22, sy);
  ctx.lineTo(sx + 15, sy + 7);
  ctx.lineTo(sx - 16, sy + 7);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(sx - 1, sy - 30, 2, 30);
  ctx.fillStyle = '#f2f4ef';
  ctx.beginPath();
  ctx.moveTo(sx + 2, sy - 30);
  ctx.quadraticCurveTo(sx + 18, sy - 16, sx + 16, sy - 3);
  ctx.lineTo(sx + 2, sy - 3);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(sx - 2, sy - 26);
  ctx.quadraticCurveTo(sx - 14, sy - 14, sx - 15, sy - 3);
  ctx.lineTo(sx - 2, sy - 3);
  ctx.closePath();
  ctx.fillStyle = '#d8e0e0';
  ctx.fill();

  // swell lines and glitter
  ctx.lineCap = 'round';
  for (let i = 0; i < 700; i++) {
    const t = Math.pow(rand(), 1.6);
    const y = HORIZON + 6 + t * (h - HORIZON);
    const x = rand() * w;
    const l = (3 + t * 40) * range(rand, 0.5, 1.5);
    const bright = Math.max(0, 1 - Math.abs(x - 600) / 700);
    ctx.beginPath();
    ctx.moveTo(x - l, y);
    ctx.quadraticCurveTo(x, y - 1 - t * 3, x + l, y);
    if (rand() < 0.4 + bright * 0.4) {
      ctx.strokeStyle = css(0xf6fbf8, range(rand, 0.2, 0.55) * (0.4 + bright));
    } else {
      ctx.strokeStyle = css(0x245a70, range(rand, 0.2, 0.45));
    }
    ctx.lineWidth = 1 + t * 2.5;
    ctx.stroke();
  }
  mistBand(ctx, 0, w, HORIZON + 4, 22, PAL.fog, 0.8);
}

// ------------------------------------------------------------------ mid

function sheep(ctx: Ctx2D, x: number, y: number, flip: boolean): void {
  const s = flip ? -1 : 1;
  ctx.fillStyle = '#3a3236';
  ctx.fillRect(x - 5, y - 5, 2, 5);
  ctx.fillRect(x + 3, y - 5, 2, 5);
  ctx.beginPath();
  ctx.ellipse(x, y - 8, 9, 6, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#eef0ea';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x - 2, y - 10, 5, 3, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + s * 9, y - 9, 3.5, 3, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#3a3236';
  ctx.fill();
}

function mid(ctx: Ctx2D, { width: w, rand }: LayerPaintRequest): void {
  const step = 8;
  const g = smoothProfile(MAP.midGroundProfile, w, step, 40);
  const yAt = (x: number): number => sampleAt(g, step, x);
  const foot = (x: number): number => 872 + Math.sin(x * 0.013) * 6 + Math.sin(x * 0.041) * 3;

  // cliff body
  ctx.beginPath();
  ctx.moveTo(-10, foot(-10));
  traceLineInto(ctx, g, step);
  for (let x = w + 10; x >= -10; x -= 12) ctx.lineTo(x, foot(x));
  ctx.closePath();
  const face = vGrad(ctx, 650, 900, [
    [0, mixc(0x8a8878, PAL.fog, 0.2)],
    [0.45, mixc(0x686c68, PAL.fog, 0.18)],
    [1, mixc(0x3f4c56, PAL.fog, 0.15)],
  ]);
  ctx.fillStyle = face;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // lit vertical facets (light from the left)
  for (let x = 0; x < w; x += range(rand, 40, 110)) {
    const top = yAt(x) + 10;
    const bw = range(rand, 10, 34);
    const bottom = top + range(rand, 60, 220);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + bw, top + 14);
    ctx.lineTo(x + bw * 0.5 + range(rand, -8, 8), bottom);
    ctx.lineTo(x - bw * 0.4, bottom - 20);
    ctx.closePath();
    ctx.fillStyle = mixc(0xc9c4ad, PAL.fog, 0.2, range(rand, 0.18, 0.35));
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + bw, top + 10);
    ctx.lineTo(x + bw + 3, 900);
    ctx.strokeStyle = mixc(0x3e4a55, PAL.fog, 0.3, 0.45);
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // strata
  for (let i = 0; i < 70; i++) {
    const x = rand() * w;
    const y = yAt(x) + range(rand, 25, 200);
    const l = range(rand, 30, 120);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + l / 2, y + range(rand, -4, 4), x + l, y + range(rand, -3, 5));
    ctx.strokeStyle = mixc(0x4a5760, PAL.fog, 0.3, 0.4);
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  mistBand(ctx, 0, w, 890, 50, PAL.fog, 0.35);
  ctx.restore();

  // grassy cap with a drooping edge
  ctx.beginPath();
  traceLine(ctx, g, step);
  for (let x = w + 8; x >= -8; x -= 10) ctx.lineTo(x, yAt(x) + 12 + Math.abs(Math.sin(x * 0.07)) * 8);
  ctx.closePath();
  ctx.fillStyle = mixc(0x6f8f55, PAL.fog, 0.25);
  ctx.fill();
  traceLine(ctx, g, step);
  ctx.strokeStyle = mixc(0xc8dc9a, PAL.fog, 0.2, 0.9);
  ctx.lineWidth = 3;
  ctx.stroke();
  blades(ctx, rand, {
    x0: 0,
    x1: w,
    yAt: (x) => yAt(x) + 3,
    spacing: 5,
    hMin: 4,
    hMax: 12,
    lean: 0.8,
    width: 1.6,
    color: mixc(0x5d7d48, PAL.fog, 0.25),
  });
  blades(ctx, rand, {
    x0: 0,
    x1: w,
    yAt: (x) => yAt(x) + 1,
    spacing: 9,
    hMin: 4,
    hMax: 10,
    lean: 0.9,
    width: 1.2,
    color: mixc(0xdbe8b0, PAL.fog, 0.2, 0.8),
  });

  // dry-stone wall along the cliff top
  for (let x = 1050; x < 2300; x += 7) {
    const y = yAt(x) + 2;
    ctx.fillStyle = Math.floor(x / 7) % 3 === 0 ? mixc(0xb9bdb3, PAL.fog, 0.3) : mixc(0x8e958f, PAL.fog, 0.3);
    ctx.fillRect(x, y - 9 + ((x * 13) % 3), 6, 5);
    ctx.fillRect(x + 3, y - 5, 6, 5);
  }

  // wind-bent tree
  const tx = 1330;
  const ty = yAt(tx) + 4;
  ctx.beginPath();
  ctx.moveTo(tx - 6, ty);
  ctx.quadraticCurveTo(tx + 6, ty - 40, tx + 46, ty - 62);
  ctx.lineTo(tx + 50, ty - 56);
  ctx.quadraticCurveTo(tx + 14, ty - 34, tx + 6, ty);
  ctx.closePath();
  ctx.fillStyle = mixc(0x4a4440, PAL.fog, 0.3);
  ctx.fill();
  puffCloud(
    ctx,
    rand,
    tx + 40,
    ty - 70,
    110,
    44,
    {
      shadow: mixc(0x3f5a45, PAL.fog, 0.3),
      base: mixc(0x5b7c53, PAL.fog, 0.3),
      light: mixc(0x9cbc78, PAL.fog, 0.3),
    },
    12,
  );

  // whitewashed cottage with a red roof
  const hx = 1880;
  const hy = yAt(hx) + 4;
  ctx.fillStyle = mixc(0xe9ece4, PAL.fog, 0.2);
  ctx.fillRect(hx - 36, hy - 34, 72, 34);
  ctx.fillStyle = mixc(0xb3bcbc, PAL.fog, 0.2);
  ctx.fillRect(hx + 12, hy - 34, 24, 34);
  ctx.beginPath();
  ctx.moveTo(hx - 44, hy - 32);
  ctx.lineTo(hx - 22, hy - 58);
  ctx.lineTo(hx + 24, hy - 58);
  ctx.lineTo(hx + 44, hy - 32);
  ctx.closePath();
  ctx.fillStyle = mixc(0xb2513e, PAL.fog, 0.2);
  ctx.fill();
  ctx.fillStyle = mixc(0x55606a, PAL.fog, 0.2);
  ctx.fillRect(hx - 22, hy - 24, 9, 10);
  ctx.fillRect(hx - 4, hy - 20, 10, 20);
  ctx.fillRect(hx + 18, hy - 68, 8, 14);
  // wind-torn smoke from the chimney
  for (let i = 0; i < 6; i++)
    glow(ctx, hx + 30 + i * 16, hy - 74 - i * 4, 10 + i * 2, 0xe8eef0, 0.3 - i * 0.04);

  // grazing sheep
  for (let i = 0; i < 6; i++) {
    const x = range(rand, 1500, 2350);
    if (Math.abs(x - hx) < 60) continue;
    sheep(ctx, x, yAt(x) + 3, rand() < 0.5);
  }

  // surf at the cliff foot
  foam(ctx, rand, 0, w, foot, 1);
}

function traceLineInto(ctx: Ctx2D, ys: readonly number[], step: number): void {
  for (let i = 0; i < ys.length; i++) ctx.lineTo(-step + i * step, ys[i]!);
}

export const STURMKLIPPEN_LAYERS: MapLayerPainters = { sky, far, mid, near, front };
