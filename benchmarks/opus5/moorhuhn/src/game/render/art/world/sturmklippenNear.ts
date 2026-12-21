/**
 * Sturmklippen near layer (sea, pier, shore rocks, grassy cliff) and front framing.
 */
import type { Ctx2D, LayerPaintRequest, Rand } from '../contracts';
import { MAPS } from '../../../config/maps';
import {
  blades,
  css,
  dabs,
  fillLine,
  glowEllipse,
  leafBlades,
  mixc,
  range,
  rock,
  sampleAt,
  smoothProfile,
  traceLine,
  vGrad,
} from './kit';

const MAP = MAPS.sturmklippen;
const PAL = MAP.palette;
const SEA_Y = MAP.water[0]!.y;

export function foam(
  ctx: Ctx2D,
  rand: Rand,
  x0: number,
  x1: number,
  yAt: (x: number) => number,
  scale: number,
): void {
  for (let x = x0; x < x1; x += range(rand, 30, 90)) {
    const y = yAt(x);
    glowEllipse(ctx, x, y - 10 * scale, 60 * scale, 26 * scale, 0xffffff, 0.35);
  }
  dabs(
    ctx,
    rand,
    Math.floor((x1 - x0) / 3),
    (r) => {
      const x = x0 + r() * (x1 - x0);
      return [x, yAt(x) + (r() - 0.7) * 16 * scale];
    },
    ['rgba(255,255,255,0.85)', 'rgba(220,238,240,0.7)', 'rgba(255,255,255,0.5)'],
    2 * scale,
    7 * scale,
    0.6,
  );
}

// ------------------------------------------------------------------ near

const PIER = { x0: 480, x1: 1330, top: 892 };
const LAND_X = 1520;

function sea(ctx: Ctx2D, rand: Rand, w: number, h: number): void {
  const x1 = 1760;
  ctx.fillStyle = vGrad(ctx, SEA_Y - 8, h, [
    [0, '#5aa3b0'],
    [0.12, '#3b8599'],
    [0.4, css(PAL.water)],
    [1, '#18415a'],
  ]);
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= x1; x += 8)
    ctx.lineTo(x, SEA_Y - 2 + Math.sin(x * 0.045) * 3 + Math.sin(x * 0.013) * 2);
  ctx.lineTo(x1, h);
  ctx.closePath();
  ctx.fill();
  void w;
  // crest caps along the surface
  ctx.beginPath();
  for (let x = 0; x <= x1; x += range(rand, 24, 60)) {
    const y = SEA_Y - 2 + Math.sin(x * 0.045) * 3;
    const l = range(rand, 10, 30);
    ctx.moveTo(x - l, y + 2);
    ctx.quadraticCurveTo(x, y - 6, x + l, y + 2);
    ctx.quadraticCurveTo(x, y, x - l, y + 2);
  }
  ctx.fillStyle = 'rgba(245,252,250,0.85)';
  ctx.fill();
  // foam lines and dark swells receding downward
  ctx.lineCap = 'round';
  for (let i = 0; i < 520; i++) {
    const t = Math.pow(rand(), 1.2);
    const y = SEA_Y + 6 + t * (h - SEA_Y);
    const x = rand() * x1;
    const l = range(rand, 8, 40) * (0.6 + t * 1.4);
    ctx.beginPath();
    ctx.moveTo(x - l, y);
    ctx.bezierCurveTo(x - l / 3, y - 4 - t * 4, x + l / 3, y + 3, x + l, y - 1);
    const white = rand() < 0.45;
    ctx.strokeStyle = white
      ? css(0xeaf6f4, range(rand, 0.25, 0.7) * (1 - t * 0.4))
      : css(0x173f55, range(rand, 0.25, 0.5));
    ctx.lineWidth = white ? 1.2 + t * 2 : 2 + t * 3;
    ctx.stroke();
  }
}

function pier(ctx: Ctx2D, rand: Rand): void {
  const { x0, x1, top } = PIER;
  const posts: number[] = [];
  for (let x = x0 + 14; x <= x1 - 10; x += 106) posts.push(x);
  posts.push(x1 - 12);
  // cross bracing under the deck
  ctx.strokeStyle = '#3d2c24';
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let i = 0; i < posts.length - 1; i++) {
    ctx.moveTo(posts[i]!, top + 16);
    ctx.lineTo(posts[i + 1]!, SEA_Y + 4);
    ctx.moveTo(posts[i + 1]!, top + 16);
    ctx.lineTo(posts[i]!, SEA_Y + 4);
  }
  ctx.stroke();
  for (const px of posts) {
    // below-water part (wobbly, darker)
    ctx.beginPath();
    ctx.moveTo(px - 9, SEA_Y);
    for (let y = SEA_Y; y < SEA_Y + 90; y += 10) ctx.lineTo(px - 9 + Math.sin(y * 0.3) * 2, y);
    ctx.lineTo(px + 9, SEA_Y + 90);
    ctx.lineTo(px + 9, SEA_Y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(30,50,50,0.45)';
    ctx.fill();
    // post above water
    ctx.fillStyle = '#5a4131';
    ctx.fillRect(px - 10, top - 6, 20, SEA_Y - top + 8);
    ctx.fillStyle = '#9b7550';
    ctx.fillRect(px - 10, top - 6, 6, SEA_Y - top + 8);
    ctx.fillStyle = '#3b2a22';
    ctx.fillRect(px + 5, top - 6, 5, SEA_Y - top + 8);
    ctx.fillStyle = '#b48a5e';
    ctx.fillRect(px - 10, top - 9, 20, 4);
    // seaweed + foam ring
    ctx.fillStyle = 'rgba(60,90,50,0.8)';
    ctx.fillRect(px - 10, SEA_Y - 8, 20, 6);
    ctx.beginPath();
    ctx.ellipse(px, SEA_Y + 1, 20, 4, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(245,252,250,0.75)';
    ctx.fill();
  }
  // deck: top surface + front beam of long weathered boards
  ctx.fillStyle = '#c29a6c';
  ctx.fillRect(x0 - 6, top - 3, x1 - x0 + 12, 5);
  ctx.fillStyle = '#7a5a40';
  ctx.fillRect(x0 - 6, top + 2, x1 - x0 + 12, 16);
  let x = x0 - 6;
  while (x < x1 + 6) {
    const bw = Math.min(range(rand, 70, 150), x1 + 6 - x);
    const tone = rand();
    ctx.fillStyle = mixc(0x6f513a, 0x8c6a4b, tone);
    ctx.fillRect(x, top + 3, bw - 2, 7);
    ctx.fillStyle = mixc(0x5e4331, 0x7a5a40, tone);
    ctx.fillRect(x + 4, top + 10, bw - 6, 7);
    ctx.fillStyle = 'rgba(42,27,18,0.8)';
    ctx.fillRect(x + bw - 2, top + 2, 2, 16);
    x += bw;
  }
  ctx.strokeStyle = 'rgba(42,27,18,0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x0 - 6, top - 3, x1 - x0 + 12, 21);
  ctx.fillStyle = 'rgba(20,20,30,0.35)';
  ctx.fillRect(x0 - 4, top + 18, x1 - x0 + 8, 5);
}

export function near(ctx: Ctx2D, { width: w, height: h, rand }: LayerPaintRequest): void {
  const step = 6;
  const g = smoothProfile(MAP.groundProfile, w, step, 24);
  const yAt = (x: number): number => sampleAt(g, step, x);

  sea(ctx, rand, w, h);

  // land mass: clip to the right of a jagged cliff edge dropping into the sea
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(LAND_X + 10, 700);
  ctx.lineTo(w + 10, 700);
  ctx.lineTo(w + 10, h + 10);
  ctx.lineTo(LAND_X - 60, h + 10);
  ctx.lineTo(LAND_X - 30, 990);
  ctx.lineTo(LAND_X + 10, 950);
  ctx.lineTo(LAND_X - 10, 925);
  ctx.closePath();
  ctx.clip();
  fillLine(
    ctx,
    g,
    step,
    h,
    vGrad(ctx, 740, h, [
      [0, '#8f8a78'],
      [0.3, '#6e6c66'],
      [1, '#3e434a'],
    ]),
  );
  ctx.save();
  traceLine(ctx, g, step, h);
  ctx.clip();
  // rock strata bands following the slope
  for (let i = 0; i < 12; i++) {
    const off = 40 + i * 30 + rand() * 12;
    ctx.beginPath();
    for (let x = LAND_X - 80; x <= w + 10; x += 20) {
      const y = yAt(x) + off + Math.sin(x * 0.01 + i) * 6;
      if (x === LAND_X - 80) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = i % 2 ? 'rgba(52,54,62,0.45)' : 'rgba(210,205,185,0.25)';
    ctx.lineWidth = i % 2 ? 3 : 5;
    ctx.stroke();
  }
  // lit rock ledges and dark cracks
  for (let i = 0; i < 46; i++) {
    const x = range(rand, LAND_X - 40, w);
    const y = yAt(x) + range(rand, 40, 300);
    const l = range(rand, 40, 140);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + l * 0.5, y - range(rand, 6, 14), x + l, y - 2);
    ctx.quadraticCurveTo(x + l * 0.5, y + 4, x, y);
    ctx.fillStyle = 'rgba(226,218,196,0.28)';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + l * 0.1, y + 3);
    ctx.quadraticCurveTo(x + l * 0.5, y + 7, x + l * 0.95, y + 2);
    ctx.strokeStyle = 'rgba(34,38,48,0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // lichen
  dabs(
    ctx,
    rand,
    260,
    (r) => {
      const x = range(r, LAND_X, w);
      return [x, yAt(x) + range(r, 40, 260)];
    },
    ['rgba(214,170,70,0.5)', 'rgba(180,190,120,0.45)'],
    1.5,
    5,
    0.7,
  );
  ctx.fillStyle = vGrad(ctx, 900, h, [
    [0, 'rgba(24,34,48,0)'],
    [1, 'rgba(24,34,48,0.5)'],
  ]);
  ctx.fillRect(0, 900, w, h - 900);
  ctx.restore();

  // grass cap with an overhanging turf edge
  ctx.beginPath();
  traceLine(ctx, g, step);
  for (let x = w + 8; x >= LAND_X - 40; x -= 9)
    ctx.lineTo(x, yAt(x) + 20 + Math.abs(Math.sin(x * 0.05)) * 12 + Math.sin(x * 0.17) * 3);
  ctx.closePath();
  ctx.fillStyle = '#5f8546';
  ctx.fill();
  ctx.strokeStyle = 'rgba(38,40,30,0.6)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  traceLine(ctx, g, step);
  ctx.strokeStyle = '#c6de8e';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // lit cliff edge dropping into the sea, with foam where it meets the water
  ctx.beginPath();
  ctx.moveTo(LAND_X - 10, 925);
  ctx.lineTo(LAND_X + 10, 950);
  ctx.lineTo(LAND_X - 30, 990);
  ctx.lineTo(LAND_X - 60, h + 10);
  ctx.strokeStyle = 'rgba(214,222,214,0.55)';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(30,36,46,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  foam(ctx, rand, LAND_X - 70, LAND_X + 20, (x) => 930 + (LAND_X + 20 - x) * 1.6, 0.6);

  const land = (x: number): number => (x < LAND_X + 40 ? 3000 : yAt(x));
  blades(ctx, rand, {
    x0: LAND_X,
    x1: w,
    yAt: (x) => land(x) + 12,
    spacing: 3.5,
    hMin: 8,
    hMax: 26,
    lean: 0.9,
    width: 2,
    color: '#3e5e37',
    rootJitter: 8,
  });
  blades(ctx, rand, {
    x0: LAND_X,
    x1: w,
    yAt: (x) => land(x) + 6,
    spacing: 4,
    hMin: 6,
    hMax: 20,
    lean: 1,
    width: 1.7,
    color: '#7da052',
    rootJitter: 6,
  });
  blades(ctx, rand, {
    x0: LAND_X,
    x1: w,
    yAt: (x) => land(x) + 3,
    spacing: 8,
    hMin: 5,
    hMax: 16,
    lean: 1.1,
    width: 1.3,
    color: 'rgba(230,244,190,0.85)',
    rootJitter: 4,
  });
  // sea-pink thrift cushions
  for (let i = 0; i < 26; i++) {
    const x = range(rand, LAND_X + 120, w);
    const y = yAt(x) + range(rand, 6, 16);
    ctx.beginPath();
    ctx.ellipse(x, y, 10, 5, 0, Math.PI, Math.PI * 2);
    ctx.fillStyle = '#4c6e3e';
    ctx.fill();
    dabs(ctx, rand, 6, (r) => [x + (r() - 0.5) * 16, y - 6 - r() * 8], ['#f29ab8', '#ffd0e0'], 1.8, 3, 1);
  }

  // shore rocks piled where the cliff meets the sea
  const rockCols = { shadow: '#46525c', base: '#77838a', light: '#d9e2e0' };
  const rocksSpec: [number, number, number][] = [
    [1480, 34, 22],
    [1535, 44, 30],
    [1600, 52, 40],
    [1660, 46, 34],
    [1715, 40, 26],
    [1570, 30, 18],
    [1640, 34, 22],
  ];
  for (const [rx, rw, rh] of rocksSpec) {
    const base = Math.max(yAt(rx) + rh * 0.9, SEA_Y + 10);
    rock(ctx, rand, rx, base, rw, rh + (base - yAt(rx) - rh * 0.9), rockCols);
  }
  // wet dark bases, seaweed and foam around the rocks
  ctx.fillStyle = 'rgba(40,64,52,0.7)';
  ctx.fillRect(1440, SEA_Y - 4, 320, 8);
  foam(ctx, rand, 1420, 1780, (x) => SEA_Y + 2 + Math.sin(x * 0.1) * 2, 0.8);
  foam(ctx, rand, PIER.x0 - 40, PIER.x1 + 40, () => SEA_Y + 30, 0.25);

  pier(ctx, rand);
}

// ------------------------------------------------------------------ front

export function front(ctx: Ctx2D, { width: w, height: h, rand }: LayerPaintRequest): void {
  let x = -40;
  while (x < w + 40) {
    const kind = rand();
    const cx = x + range(rand, 40, 120);
    if (kind < 0.45) {
      // dark rock with cool rim light
      const rw = range(rand, 50, 120);
      const rh = rw * range(rand, 0.45, 0.8);
      rock(ctx, rand, cx, h + 10, rw, rh, { shadow: '#1d262d', base: '#2c3740', light: '#8fa8b4' });
      x = cx + rw * range(rand, 1.2, 2.5);
    } else {
      // dune grass on a sandy hump
      const dw = range(rand, 90, 200);
      const top = h - range(rand, 30, 60);
      ctx.beginPath();
      ctx.moveTo(cx - dw, h + 2);
      ctx.quadraticCurveTo(cx, top - 20, cx + dw, h + 2);
      ctx.closePath();
      ctx.fillStyle = '#3a3a34';
      ctx.fill();
      const yAt = (px: number): number => {
        const t = (px - cx) / dw;
        return h - (h - top + 10) * Math.max(0, 1 - t * t) + 8;
      };
      leafBlades(ctx, rand, {
        x0: cx - dw * 0.8,
        x1: cx + dw * 0.8,
        yAt,
        spacing: 9,
        hMin: 30,
        hMax: 90,
        lean: 0.55,
        width: 3,
        color: '#24312a',
      });
      blades(ctx, rand, {
        x0: cx - dw * 0.7,
        x1: cx + dw * 0.5,
        yAt: (px) => yAt(px) - 2,
        spacing: 14,
        hMin: 26,
        hMax: 70,
        lean: 0.6,
        width: 1.4,
        color: 'rgba(210,226,170,0.55)',
      });
      x = cx + dw * range(rand, 1, 2);
    }
  }
}
