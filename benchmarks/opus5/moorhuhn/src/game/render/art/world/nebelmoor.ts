/**
 * Nebelmoor – warm golden evening moor. Low sun behind the far hills (light from the
 * back-left), apricot haze, violet heath, boggy grass and a plank boardwalk pond.
 */
import type { Ctx2D, LayerPaintRequest } from '../contracts';
import { MAPS } from '../../../config/maps';
import type { MapLayerPainters } from './layers';
import type { RGB } from './kit';
import { front, near } from './nebelmoorNear';
import {
  blades,
  blobTree,
  css,
  dabs,
  fillLine,
  glow,
  glowEllipse,
  gnarledTree,
  mistBand,
  mix,
  mixc,
  toRGB,
  range,
  ridge,
  sampleAt,
  smoothProfile,
  stars,
  traceLine,
  vGrad,
} from './kit';

const MAP = MAPS.nebelmoor;
const PAL = MAP.palette;
const SUN_X = 1010;
const SUN_Y = 694;

// ------------------------------------------------------------------ sky

const SKY_STOPS: readonly (readonly [number, number])[] = [
  [0, 0x2b3561],
  [0.16, PAL.skyTop],
  [0.36, 0x685f8e],
  [0.5, 0xb27a88],
  [0.61, 0xe8987a],
  [0.7, PAL.skyBottom],
  [0.8, 0xffcf8c],
  [1, 0xffe4b3],
];

function skyAt(t: number): RGB {
  for (let i = 1; i < SKY_STOPS.length; i++) {
    const b = SKY_STOPS[i]!;
    if (t <= b[0]) {
      const a = SKY_STOPS[i - 1]!;
      return mix(a[1], b[1], (t - a[0]) / (b[0] - a[0]));
    }
  }
  return toRGB(SKY_STOPS[SKY_STOPS.length - 1]![1]);
}

function sky(ctx: Ctx2D, { width: w, height: h, rand }: LayerPaintRequest): void {
  ctx.fillStyle = vGrad(
    ctx,
    0,
    h,
    SKY_STOPS.map(([t, c]) => [t, css(c)] as const),
  );
  ctx.fillRect(0, 0, w, h);

  // first evening stars in the cold top
  stars(ctx, rand, 140, 0, 0, w, 360, 0xfff1dc, 1.6, (_x, y) => 1 - y / 360);

  // huge warm glow around the setting sun
  glowEllipse(ctx, SUN_X, SUN_Y, 1100, 560, 0xffb870, 0.55);
  glow(ctx, SUN_X, SUN_Y, 420, 0xffe0a0, 0.7);

  // faint god rays fanning upward
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * 0.33 + (rand() - 0.5) * 0.12;
    const spread = range(rand, 0.05, 0.1);
    const len = range(rand, 600, 900);
    ctx.beginPath();
    ctx.moveTo(SUN_X, SUN_Y);
    ctx.lineTo(SUN_X + Math.cos(a - spread) * len, SUN_Y + Math.sin(a - spread) * len);
    ctx.lineTo(SUN_X + Math.cos(a + spread) * len, SUN_Y + Math.sin(a + spread) * len);
    ctx.closePath();
    const g = ctx.createRadialGradient(SUN_X, SUN_Y, 60, SUN_X, SUN_Y, len);
    g.addColorStop(0, 'rgba(255,214,150,0.035)');
    g.addColorStop(1, 'rgba(255,214,150,0)');
    ctx.fillStyle = g;
    ctx.fill();
  }
  ctx.restore();

  // long stratus banks, lit from below by the low sun (opaque tones blended with the sky)
  const clouds: [number, number, number, number][] = [
    [240, 250, 520, 16],
    [980, 150, 700, 14],
    [1620, 290, 620, 20],
    [520, 420, 900, 26],
    [1480, 470, 760, 24],
    [180, 560, 640, 22],
    [1100, 580, 520, 18],
    [1860, 610, 420, 16],
    [700, 640, 380, 12],
  ];
  for (const [cx, y, len, th] of clouds) {
    const t = y / 700;
    const skyHere = skyAt(y / h);
    const near = Math.max(0, 1 - Math.abs(cx - SUN_X) / 1000);
    const body = mixc(skyHere, mix(0x453f6e, 0x9a5f80, t), 0.55);
    const lit = mixc(skyHere, mix(0xf4a078, 0xffe6ad, near), 0.75);
    const puffs: [number, number, number][] = [];
    const n = 5 + Math.floor(len / 90);
    for (let k = 0; k < n; k++) {
      const u = k / (n - 1);
      const env = Math.sin(u * Math.PI);
      const r = th * (0.4 + env * 0.9) * range(rand, 0.8, 1.2);
      puffs.push([cx - len / 2 + u * len + (rand() - 0.5) * 40, y - r * 0.35, r]);
    }
    const layer = (col: string, dx: number, dy: number, k: number): void => {
      ctx.beginPath();
      for (const [px, py, r] of puffs) {
        ctx.moveTo(px + dx + r * k * 3.2, py + dy);
        ctx.ellipse(px + dx, py + dy, r * k * 3.2, r * k, 0, 0, Math.PI * 2);
      }
      ctx.fillStyle = col;
      ctx.fill();
    };
    ctx.globalAlpha = 0.25;
    layer(lit, 0, th * 0.25, 1.25);
    ctx.globalAlpha = 1;
    layer(lit, 0, th * 0.3, 1);
    layer(body, -6, -th * 0.05, 0.95);
  }

  // thin high wisps
  ctx.lineCap = 'round';
  for (let i = 0; i < 40; i++) {
    const x = rand() * w;
    const y = 60 + rand() * 360;
    const l = range(rand, 80, 260);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + l / 2, y - range(rand, -8, 8), x + l, y + range(rand, -6, 6));
    ctx.strokeStyle = css(0xf6c2b0, 0.08 + rand() * 0.1);
    ctx.lineWidth = range(rand, 1.5, 4);
    ctx.stroke();
  }

  // the sun disc
  glow(ctx, SUN_X, SUN_Y, 190, 0xfff2c8, 0.9);
  ctx.beginPath();
  ctx.arc(SUN_X, SUN_Y, 66, 0, Math.PI * 2);
  ctx.fillStyle = vGrad(ctx, SUN_Y - 66, SUN_Y + 66, [
    [0, '#fffbe8'],
    [1, '#ffe39a'],
  ]);
  ctx.fill();

  // horizon haze
  mistBand(ctx, 0, w, 820, 180, PAL.fog, 0.45);
}

// ------------------------------------------------------------------ far

function far(ctx: Ctx2D, { width: w, height: h, rand }: LayerPaintRequest): void {
  const sunFarX = 1240;
  const rimGrad = (alpha: number): CanvasGradient => {
    const g = ctx.createLinearGradient(sunFarX - 1100, 0, sunFarX + 1100, 0);
    g.addColorStop(0, css(PAL.light, alpha * 0.25));
    g.addColorStop(0.5, css(0xfff0c0, alpha));
    g.addColorStop(1, css(PAL.light, alpha * 0.2));
    return g;
  };
  const step = 8;

  // 1) farthest hazy hills
  const r1 = ridge(rand, w, { step, base: 700, amp: 150, scale: 380, octaves: 3 });
  fillLine(
    ctx,
    r1,
    step,
    h,
    vGrad(ctx, 540, 820, [
      [0, mixc(0xb483a4, PAL.skyBottom, 0.45)],
      [1, mixc(0xe8a888, PAL.fog, 0.5)],
    ]),
  );
  traceLine(ctx, r1, step);
  ctx.strokeStyle = rimGrad(0.55);
  ctx.lineWidth = 3;
  ctx.stroke();
  mistBand(ctx, 0, w, 735, 50, PAL.fog, 0.35);

  // 2) birch ridge
  const r2 = ridge(rand, w, { step, base: 752, amp: 90, scale: 260, octaves: 4 });
  const c2 = mixc(0x94709a, PAL.fog, 0.28);
  fillLine(
    ctx,
    r2,
    step,
    h,
    vGrad(ctx, 660, 860, [
      [0, c2],
      [1, mixc(0xd79a88, PAL.fog, 0.4)],
    ]),
  );
  // distant birch silhouettes along the ridge
  const trunk = mixc(0xf0d8c0, PAL.fog, 0.3, 0.5);
  const crown = mixc(0x7a5c86, c2, 0.55, 0.6);
  const crownLit = mixc(0xf3b98a, c2, 0.5, 0.45);
  const groves = [180, 520, 640, 980, 1320, 1460, 1790, 2050];
  for (const gx of groves) {
    const count = 5 + Math.floor(rand() * 9);
    for (let i = 0; i < count; i++) {
      const x = gx + (rand() - 0.5) * 150;
      const by = sampleAt(r2, step, x) + 8;
      const th = range(rand, 26, 54) * (1 - Math.abs(x - gx) / 200);
      ctx.fillStyle = trunk;
      ctx.fillRect(x - 0.8, by - th, 1.6, th);
      ctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const rx = range(rand, 3, 6.5);
        const cy = by - th * range(rand, 0.5, 1);
        const cx = x + (rand() - 0.5) * 8;
        ctx.moveTo(cx + rx, cy);
        ctx.ellipse(cx, cy, rx, rx * 1.9, 0, 0, Math.PI * 2);
      }
      ctx.fillStyle = crown;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x - 2.5, by - th * 0.9, 2.5, 5, 0, 0, Math.PI * 2);
      ctx.fillStyle = crownLit;
      ctx.fill();
    }
  }
  traceLine(ctx, r2, step);
  ctx.strokeStyle = rimGrad(0.4);
  ctx.lineWidth = 2;
  ctx.stroke();
  mistBand(ctx, 0, w, 780, 44, PAL.fog, 0.4);

  // 3) nearest far ridge with a painterly dab texture
  const r3 = ridge(rand, w, { step, base: 812, amp: 70, scale: 200, octaves: 4 });
  const c3 = mixc(0x7d5f86, PAL.fog, 0.18);
  fillLine(
    ctx,
    r3,
    step,
    h,
    vGrad(ctx, 740, 900, [
      [0, c3],
      [1, mixc(0xb48088, PAL.fog, 0.3)],
    ]),
  );
  ctx.save();
  traceLine(ctx, r3, step, h);
  ctx.clip();
  dabs(
    ctx,
    rand,
    900,
    (r) => {
      const x = r() * w;
      return [x, sampleAt(r3, step, x) + 6 + r() * 90];
    },
    [
      mixc(0x6c4f7a, PAL.fog, 0.2, 0.35),
      mixc(0xc68c8a, PAL.fog, 0.2, 0.3),
      mixc(0x5d4a6c, PAL.fog, 0.1, 0.3),
    ],
    4,
    14,
  );
  ctx.restore();
  traceLine(ctx, r3, step);
  ctx.strokeStyle = rimGrad(0.35);
  ctx.lineWidth = 2;
  ctx.stroke();
  mistBand(ctx, 0, w, 850, 60, PAL.fog, 0.45);
}

// ------------------------------------------------------------------ mid

function peatStack(ctx: Ctx2D, x: number, y: number, s: number): void {
  const rows = 3;
  for (let r = 0; r < rows; r++) {
    const n = rows - r + 1;
    for (let i = 0; i < n; i++) {
      const bx = x + (i - (n - 1) / 2) * 13 * s;
      const by = y - (r + 1) * 8 * s;
      ctx.fillStyle = '#3f2e33';
      ctx.fillRect(bx - 6.5 * s, by, 12 * s, 8 * s);
      ctx.fillStyle = '#6e4d42';
      ctx.fillRect(bx - 6.5 * s, by, 12 * s, 2.5 * s);
      ctx.fillStyle = css(PAL.light, 0.45);
      ctx.fillRect(bx - 6.5 * s, by, 3 * s, 8 * s);
    }
  }
}

function mid(ctx: Ctx2D, { width: w, height: h, rand }: LayerPaintRequest): void {
  const step = 8;
  // back heath swell
  const back = ridge(rand, w, { step, base: 770, amp: 95, scale: 320, octaves: 3 });
  fillLine(
    ctx,
    back,
    step,
    h,
    vGrad(ctx, 670, 820, [
      [0, mixc(0x77577a, PAL.fog, 0.3)],
      [1, mixc(0x8e6a7c, PAL.fog, 0.4)],
    ]),
  );
  for (let i = 0; i < 14; i++) {
    const x = rand() * w;
    blobTree(ctx, rand, x, sampleAt(back, step, x) + 8, range(rand, 40, 70), {
      trunk: mixc(0x4f3b52, PAL.fog, 0.3),
      shadow: mixc(0x5a4263, PAL.fog, 0.3),
      base: mixc(0x6d4f6c, PAL.fog, 0.3),
      light: mixc(0xe09a78, PAL.fog, 0.3, 0.8),
    });
  }
  traceLine(ctx, back, step);
  ctx.strokeStyle = css(0xffcf98, 0.35);
  ctx.lineWidth = 2;
  ctx.stroke();
  mistBand(ctx, 0, w, 770, 40, PAL.fog, 0.45);

  // main heath ground (object line)
  const g = smoothProfile(MAP.midGroundProfile, w, step, 30);
  const yAt = (x: number): number => sampleAt(g, step, x);
  fillLine(
    ctx,
    g,
    step,
    h,
    vGrad(ctx, 730, 1000, [
      [0, '#9c8662'],
      [0.07, '#7d6a62'],
      [0.35, '#5e4a5c'],
      [1, '#3b3044'],
    ]),
  );
  ctx.save();
  traceLine(ctx, g, step, h);
  ctx.clip();
  // rolling swells: gold-lit crests over violet troughs, receding in rows
  for (let row = 0; row < 4; row++) {
    const off = 18 + row * 30;
    const ys = ridge(rand, w, { step: 16, base: 0, amp: 22, scale: 140, octaves: 3 });
    const at = (x: number): number => yAt(x) + off + sampleAt(ys, 16, x);
    ctx.beginPath();
    ctx.moveTo(-10, 1080);
    for (let x = -10; x <= w + 10; x += 16) ctx.lineTo(x, at(x));
    ctx.lineTo(w + 10, 1080);
    ctx.closePath();
    ctx.fillStyle = mixc(0x6f5a6c, 0x4c3c52, row / 3, 0.55);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-10, at(-10));
    for (let x = 6; x <= w + 10; x += 16) ctx.lineTo(x, at(x));
    ctx.strokeStyle = css(0xe7a874, 0.35 - row * 0.06);
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  // a pale winding footpath
  ctx.beginPath();
  ctx.moveTo(380, yAt(380) + 4);
  ctx.bezierCurveTo(520, yAt(520) + 30, 300, yAt(300) + 60, 640, yAt(640) + 95);
  ctx.bezierCurveTo(900, yAt(900) + 120, 1000, yAt(1000) + 120, 1100, yAt(1100) + 180);
  ctx.strokeStyle = 'rgba(214,168,128,0.45)';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,214,160,0.3)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // heather clumps: dark base, lit pink tops
  for (let i = 0; i < 110; i++) {
    const x = rand() * w;
    const y = yAt(x) + 8 + Math.pow(rand(), 1.5) * 110;
    const s = range(rand, 6, 14) * (0.7 + (y - 740) / 250);
    ctx.beginPath();
    ctx.ellipse(x, y, s * 1.6, s * 0.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(92,60,96,0.4)';
    ctx.fill();
    dabs(
      ctx,
      rand,
      10,
      (r) => [x - s * 0.4 + (r() - 0.6) * s * 2.4, y - s * 0.3 + (r() - 0.5) * s * 0.4],
      ['rgba(176,104,160,0.8)', 'rgba(226,150,160,0.7)'],
      1.5,
      3,
      0.8,
    );
  }
  mistBand(ctx, 0, w, 860, 90, 0x3b3044, 0.3);
  ctx.restore();

  // warm rim + grass on the heath line
  traceLine(ctx, g, step);
  ctx.strokeStyle = css(PAL.light, 0.55);
  ctx.lineWidth = 2.5;
  ctx.stroke();
  blades(ctx, rand, {
    x0: 0,
    x1: w,
    yAt: (x) => yAt(x) + 4,
    spacing: 5,
    hMin: 4,
    hMax: 14,
    lean: 0.25,
    width: 1.6,
    color: '#6b5a52',
  });
  blades(ctx, rand, {
    x0: 0,
    x1: w,
    yAt: (x) => yAt(x) + 2,
    spacing: 11,
    hMin: 5,
    hMax: 12,
    lean: 0.3,
    width: 1.3,
    color: css(0xf2c080, 0.7),
  });

  // gorse bushes with yellow blossoms
  for (let i = 0; i < 16; i++) {
    const x = rand() * w;
    if (Math.abs(x - 1840) < 120) continue;
    const y = yAt(x) + 6;
    const s = range(rand, 12, 26);
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const bx = x + (k - 2) * s * 0.6;
      ctx.moveTo(bx + s * 0.6, y);
      ctx.arc(bx, y - s * 0.4 * (1 - Math.abs(k - 2) * 0.25), s * 0.6, 0, Math.PI * 2);
    }
    ctx.fillStyle = '#4e4a3e';
    ctx.fill();
    dabs(
      ctx,
      rand,
      14,
      (r) => [x + (r() - 0.5) * s * 2.6, y - r() * s * 0.9],
      ['rgba(242,196,80,0.9)', 'rgba(255,226,140,0.8)'],
      1.2,
      2.4,
      1,
    );
  }

  // peat stacks
  for (const px of [520, 1420, 2060]) peatStack(ctx, px, yAt(px) + 4, 1);

  // gnarled heath trees with warm rim light from the back-left
  const trees: [number, number][] = [
    [300, 150],
    [860, 120],
    [1210, 190],
    [1290, 95],
    [2250, 165],
  ];
  for (const [tx, th] of trees) {
    gnarledTree(ctx, rand, tx, yAt(tx) + 6, th, {
      color: '#3e3040',
      rim: css(0xf7b872, 0.85),
      rimDx: -2,
      rimDy: -1,
      depth: 5,
      spread: 0.62,
      leaves: '#4a3e4c',
      leafRim: css(0xe8a070, 0.9),
      leafR: th * 0.1,
      lean: 0.18,
      trunkFrac: 0.2,
      width: th * 0.08,
    });
  }
}

export const NEBELMOOR_LAYERS: MapLayerPainters = { sky, far, mid, near, front };
