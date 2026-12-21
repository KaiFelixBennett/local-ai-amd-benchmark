/**
 * Nebelmoor near layer (boggy ground, pond, plank boardwalk) and front framing.
 */
import type { Ctx2D, LayerPaintRequest } from '../contracts';
import { MAPS } from '../../../config/maps';
import {
  blades,
  css,
  dabs,
  fillLine,
  glow,
  leafBlades,
  mixc,
  range,
  rock,
  sampleAt,
  smoothProfile,
  traceLine,
  vGrad,
} from './kit';

const MAP = MAPS.nebelmoor;
const PAL = MAP.palette;

// ------------------------------------------------------------------ near

const POND = MAP.water[0]!;

function pondPath(ctx: Ctx2D, x0: number, x1: number, top: number, bottom: number): void {
  ctx.beginPath();
  ctx.moveTo(x0 - 40, top);
  ctx.lineTo(x1 + 40, top);
  ctx.bezierCurveTo(x1 + 20, top + 40, x1 - 20, bottom - 10, x1 - 120, bottom - 4);
  ctx.bezierCurveTo(x1 - 220, bottom + 4, x1 - 300, bottom - 16, (x0 + x1) / 2, bottom - 6);
  ctx.bezierCurveTo(x0 + 180, bottom + 6, x0 + 60, bottom + 2, x0 + 20, bottom - 20);
  ctx.bezierCurveTo(x0 - 10, top + 40, x0 - 30, top + 10, x0 - 40, top);
  ctx.closePath();
}

function pond(ctx: Ctx2D, rand: LayerPaintRequest['rand']): void {
  const x0 = POND.x0 + 6;
  const x1 = POND.x1;
  const top = POND.y;
  const bottom = 1000;
  pondPath(ctx, x0, x1, top, bottom);
  ctx.fillStyle = vGrad(ctx, top, bottom, [
    [0, '#f7c98c'],
    [0.2, '#d9a684'],
    [0.55, '#7d8a80'],
    [1, css(PAL.water)],
  ]);
  ctx.fill();
  ctx.save();
  ctx.clip();
  // reflected hills and boardwalk shadow
  ctx.fillStyle = 'rgba(80,60,90,0.35)';
  ctx.fillRect(x0 - 40, top + 12, x1 - x0 + 80, 18);
  // ripples
  ctx.lineCap = 'round';
  for (let i = 0; i < 160; i++) {
    const y = top + 18 + Math.pow(rand(), 1.3) * (bottom - top - 20);
    const x = range(rand, x0 - 20, x1 + 20);
    const l = range(rand, 8, 40) * (0.6 + (y - top) / 120);
    ctx.beginPath();
    ctx.moveTo(x - l, y);
    ctx.lineTo(x + l, y);
    const warm = y < top + 70;
    ctx.strokeStyle = warm ? css(0xffe0a8, range(rand, 0.25, 0.6)) : css(0x9fb5a8, range(rand, 0.15, 0.35));
    ctx.lineWidth = range(rand, 1, 2.5);
    ctx.stroke();
  }
  // sun glitter column
  for (let i = 0; i < 40; i++) {
    const x = 1500 + (rand() - 0.5) * 180 * rand();
    const y = top + 20 + rand() * (bottom - top - 30);
    ctx.fillStyle = css(0xfff0c8, range(rand, 0.3, 0.8));
    ctx.fillRect(x - range(rand, 3, 14), y, range(rand, 6, 28), 2);
  }
  // lily pads
  for (let i = 0; i < 16; i++) {
    const x = range(rand, x0 + 20, x1 - 20);
    const y = range(rand, top + 30, bottom - 22);
    const rx = range(rand, 12, 24) * (0.7 + (y - top) / 120);
    const ry = rx * 0.3;
    const a0 = rand() * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.ellipse(x, y, rx, ry, 0, a0 + 0.35, a0 + Math.PI * 2 - 0.1);
    ctx.closePath();
    ctx.fillStyle = '#3f5a36';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x - rx * 0.1, y - ry * 0.2, rx * 0.8, ry * 0.6, 0, Math.PI, Math.PI * 2);
    ctx.fillStyle = 'rgba(160,190,110,0.6)';
    ctx.fill();
    if (rand() < 0.35) {
      ctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (k - 2) * 0.5;
        ctx.moveTo(x, y - 3);
        ctx.ellipse(x + Math.cos(a) * 4, y - 4 + Math.sin(a) * 3, 3.5, 2, a, 0, Math.PI * 2);
      }
      ctx.fillStyle = '#f4a8bf';
      ctx.fill();
      ctx.fillStyle = '#ffe27a';
      ctx.fillRect(x - 1.5, y - 5, 3, 3);
    }
  }
  // dark wet edge just inside the bank
  pondPath(ctx, x0, x1, top, bottom);
  ctx.strokeStyle = 'rgba(40,34,30,0.55)';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.restore();
  // grassy near bank hiding the lower pond edge
  const bankY = (x: number): number => {
    const t = (x - x0) / (x1 - x0);
    return bottom - 8 - Math.sin(t * Math.PI) * 4 + Math.sin(x * 0.05) * 3;
  };
  ctx.beginPath();
  ctx.moveTo(x0 - 10, bottom + 30);
  for (let x = x0 - 10; x <= x1 + 10; x += 10) ctx.lineTo(x, bankY(x) + 6);
  ctx.lineTo(x1 + 10, bottom + 30);
  ctx.closePath();
  ctx.fillStyle = vGrad(ctx, 960, 1060, [
    [0, '#4d5434'],
    [1, 'rgba(62,58,48,0)'],
  ]);
  ctx.fill();
  leafBlades(ctx, rand, {
    x0: x0 - 20,
    x1: x1 + 20,
    yAt: (x) => bankY(x) + 10,
    spacing: 6,
    hMin: 8,
    hMax: 26,
    lean: 0.2,
    width: 2.2,
    color: '#3f4629',
  });
  blades(ctx, rand, {
    x0: x0 - 20,
    x1: x1 + 20,
    yAt: (x) => bankY(x) + 8,
    spacing: 8,
    hMin: 6,
    hMax: 20,
    lean: 0.25,
    width: 1.4,
    color: css(0xe0c070, 0.7),
  });
}

function boardwalk(ctx: Ctx2D, rand: LayerPaintRequest['rand']): void {
  const x0 = 1196;
  const x1 = 1812;
  const top = 899;
  // posts first (behind the deck front)
  for (let x = x0 + 30; x < x1; x += range(rand, 80, 110)) {
    const lean = (rand() - 0.5) * 6;
    const len = range(rand, 44, 70);
    ctx.beginPath();
    ctx.moveTo(x - 6, top + 6);
    ctx.lineTo(x + 6, top + 6);
    ctx.lineTo(x + 5 + lean, top + len);
    ctx.lineTo(x - 5 + lean, top + len);
    ctx.closePath();
    ctx.fillStyle = '#3b2b25';
    ctx.fill();
    ctx.fillStyle = 'rgba(240,180,110,0.5)';
    ctx.fillRect(x - 6, top + 6, 3, len - 20);
    ctx.beginPath();
    ctx.ellipse(x + lean, POND.y + 26 + rand() * 8, 14, 3, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,226,170,0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // plank deck
  let x = x0;
  while (x < x1) {
    const pw = range(rand, 22, 34);
    const dy = (rand() - 0.5) * 3;
    const tilt = (rand() - 0.5) * 2;
    ctx.beginPath();
    ctx.moveTo(x, top + dy - tilt);
    ctx.lineTo(x + pw - 2, top + dy + tilt);
    ctx.lineTo(x + pw - 2, top + 13 + dy + tilt);
    ctx.lineTo(x, top + 13 + dy - tilt);
    ctx.closePath();
    const tone = rand();
    ctx.fillStyle = mixc(0x6b4a36, 0x8a6446, tone);
    ctx.fill();
    ctx.strokeStyle = 'rgba(42,27,18,0.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = css(0xf6c483, 0.55 + tone * 0.25);
    ctx.fillRect(x + 1, top + dy - tilt, pw - 4, 3);
    ctx.fillStyle = 'rgba(30,20,20,0.35)';
    ctx.fillRect(x + 1, top + dy + 9, pw - 4, 4);
    x += pw;
  }
  // under-beam
  ctx.fillStyle = 'rgba(40,28,26,0.9)';
  ctx.fillRect(x0, top + 13, x1 - x0, 4);
}

export function near(ctx: Ctx2D, { width: w, height: h, rand }: LayerPaintRequest): void {
  const step = 6;
  const g = smoothProfile(MAP.groundProfile, w, step, 18);
  const yAt = (x: number): number => sampleAt(g, step, x);
  const inPond = (x: number): boolean => x > POND.x0 + 10 && x < POND.x1 - 10;

  fillLine(
    ctx,
    g,
    step,
    h,
    vGrad(ctx, 790, h, [
      [0, '#7a8243'],
      [0.08, '#5b6538'],
      [0.3, '#434833'],
      [0.7, '#35302d'],
      [1, '#2b2429'],
    ]),
  );

  ctx.save();
  traceLine(ctx, g, step, h);
  ctx.clip();
  // painterly body strokes
  dabs(
    ctx,
    rand,
    3200,
    (r) => {
      const x = r() * w;
      return [x, yAt(x) + 8 + Math.pow(r(), 1.4) * 260];
    },
    [
      'rgba(112,122,64,0.35)',
      'rgba(70,78,48,0.4)',
      'rgba(96,74,60,0.3)',
      'rgba(140,130,70,0.25)',
      'rgba(60,54,62,0.35)',
    ],
    4,
    18,
    0.4,
  );
  // mud patches with wet highlights
  for (let i = 0; i < 16; i++) {
    const x = rand() * w;
    if (inPond(x)) continue;
    const y = yAt(x) + range(rand, 30, 150);
    const rx = range(rand, 40, 100);
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.ellipse(x + (k - 1) * rx * 0.5, y + (rand() - 0.5) * 6, rx * 0.6, rx * 0.09, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(52,42,38,0.4)';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(x - rx * 0.15, y - rx * 0.02, rx * 0.5, rx * 0.025, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,200,140,0.22)';
    ctx.fill();
  }
  // heather tufts
  dabs(
    ctx,
    rand,
    700,
    (r) => {
      const cx = Math.floor(r() * 14) * 205 + 60;
      if (inPond(cx)) return null;
      const x = cx + (r() - 0.5) * 70;
      return [x, yAt(x) + 12 + r() * r() * 50];
    },
    ['rgba(150,82,140,0.7)', 'rgba(186,112,168,0.6)', 'rgba(110,64,110,0.7)'],
    2,
    5,
    0.9,
  );
  // lower darkening (gives the foreground depth)
  ctx.fillStyle = vGrad(ctx, 930, h, [
    [0, 'rgba(34,26,34,0)'],
    [1, 'rgba(34,26,34,0.55)'],
  ]);
  ctx.fillRect(0, 930, w, h - 930);
  ctx.restore();

  pond(ctx, rand);

  // stones
  for (let i = 0; i < 30; i++) {
    const x = rand() * w;
    if (x > POND.x0 - 30 && x < POND.x1 + 30) continue;
    const s = range(rand, 6, 22);
    rock(ctx, rand, x, yAt(x) + range(rand, 6, 110), s * 1.4, s, {
      shadow: '#43394a',
      base: '#6d6270',
      light: '#d8a882',
    });
  }

  // warm rim along the ground line (skip pond surface)
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, POND.x0, h);
  ctx.rect(POND.x1, 0, w - POND.x1, h);
  ctx.clip();
  traceLine(ctx, g, step);
  ctx.strokeStyle = 'rgba(38,30,26,0.6)';
  ctx.lineWidth = 5;
  ctx.stroke();
  traceLine(ctx, g, step);
  ctx.strokeStyle = css(0xf0c070, 0.85);
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();

  const land = (x: number): number => (inPond(x) ? 2000 : yAt(x));
  // layered grass along the top edge
  blades(ctx, rand, {
    x0: 0,
    x1: w,
    yAt: (x) => land(x) + 10,
    spacing: 3.2,
    hMin: 6,
    hMax: 22,
    lean: 0.18,
    width: 2.2,
    color: '#3c4228',
    rootJitter: 12,
  });
  blades(ctx, rand, {
    x0: 0,
    x1: w,
    yAt: (x) => land(x) + 6,
    spacing: 4,
    hMin: 5,
    hMax: 18,
    lean: 0.2,
    width: 1.8,
    color: '#6e7a3a',
    rootJitter: 10,
  });
  blades(ctx, rand, {
    x0: 0,
    x1: w,
    yAt: (x) => land(x) + 3,
    spacing: 9,
    hMin: 5,
    hMax: 16,
    lean: 0.25,
    width: 1.4,
    color: css(0xf3cf7e, 0.8),
    rootJitter: 6,
  });

  // tussocks deeper in the ground
  for (let i = 0; i < 38; i++) {
    const x = rand() * w;
    if (x > POND.x0 - 20 && x < POND.x1 + 20) continue;
    const by = yAt(x) + range(rand, 30, 170);
    const s = range(rand, 18, 44) * (0.6 + (by - 850) / 400);
    ctx.beginPath();
    ctx.ellipse(x, by, s * 1.3, s * 0.35, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(30,28,24,0.45)';
    ctx.fill();
    leafBlades(ctx, rand, {
      x0: x - s,
      x1: x + s,
      yAt: () => by,
      spacing: s * 0.14,
      hMin: s * 0.8,
      hMax: s * 1.7,
      lean: 0.25,
      width: 2.4,
      color: '#4c5530',
    });
    blades(ctx, rand, {
      x0: x - s * 0.8,
      x1: x + s * 0.6,
      yAt: () => by - 2,
      spacing: s * 0.3,
      hMin: s * 0.6,
      hMax: s * 1.4,
      lean: 0.3,
      width: 1.4,
      color: css(0xe8c070, 0.7),
    });
  }

  // cotton grass near the pond
  for (let i = 0; i < 46; i++) {
    const side = rand() < 0.5 ? POND.x0 - range(rand, 10, 260) : POND.x1 + range(rand, 10, 300);
    const by = yAt(side) + range(rand, 4, 60);
    const hh = range(rand, 20, 44);
    const lean = range(rand, -4, 10);
    ctx.beginPath();
    ctx.moveTo(side, by);
    ctx.quadraticCurveTo(side + lean * 0.3, by - hh * 0.5, side + lean, by - hh);
    ctx.strokeStyle = '#6a6a40';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    glow(ctx, side + lean, by - hh, 7, 0xfff6e6, 0.25);
    ctx.beginPath();
    ctx.arc(side + lean, by - hh, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = '#fff8ec';
    ctx.fill();
  }

  boardwalk(ctx, rand);
}

// ------------------------------------------------------------------ front

export function front(ctx: Ctx2D, { width: w, height: h, rand }: LayerPaintRequest): void {
  const mounds: [number, number, number][] = [];
  let x = -60;
  while (x < w + 60) {
    const rw = range(rand, 140, 320);
    mounds.push([x + rw / 2, rw / 2, range(rand, 40, 100)]);
    x += rw * range(rand, 0.9, 1.9);
  }
  for (const [cx, rx, hh] of mounds) {
    const top = h - hh;
    // rim-lit silhouette hump
    ctx.beginPath();
    ctx.moveTo(cx - rx - 20, h + 2);
    ctx.bezierCurveTo(cx - rx * 0.7, top - 10, cx + rx * 0.5, top - 20, cx + rx + 30, h + 2);
    ctx.closePath();
    ctx.fillStyle = css(0xe0a060, 0.4);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - rx - 16, h + 2);
    ctx.bezierCurveTo(cx - rx * 0.66, top - 5, cx + rx * 0.55, top - 16, cx + rx + 34, h + 2);
    ctx.closePath();
    ctx.fillStyle = vGrad(ctx, top - 16, h, [
      [0, '#34302a'],
      [0.5, '#262220'],
      [1, '#1c171b'],
    ]);
    ctx.fill();
    const yAt = (px: number): number => {
      const t = (px - cx) / (rx + 20);
      return h - hh * Math.max(0, 1 - t * t) * 0.9 + 6;
    };
    leafBlades(ctx, rand, {
      x0: cx - rx,
      x1: cx + rx,
      yAt,
      spacing: 10,
      hMin: 18,
      hMax: 58,
      lean: 0.35,
      width: 3.5,
      color: '#262024',
    });
    blades(ctx, rand, {
      x0: cx - rx,
      x1: cx + rx * 0.4,
      yAt: (px) => yAt(px) - 2,
      spacing: 16,
      hMin: 16,
      hMax: 44,
      lean: 0.35,
      width: 1.5,
      color: css(0xe8a860, 0.55),
    });
  }
}
