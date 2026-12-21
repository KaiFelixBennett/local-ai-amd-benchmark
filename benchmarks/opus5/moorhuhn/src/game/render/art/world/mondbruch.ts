/**
 * Mondbruch – mystical moonlit bog at night. Cold light from the big moon, indigo sky,
 * bioluminescent teal/violet accents, a moon-reflecting pond and chapel ruins.
 */
import type { Ctx2D, LayerPaintRequest, Rand } from '../contracts';
import { MAPS } from '../../../config/maps';
import type { MapLayerPainters } from './layers';
import {
  blades,
  css,
  dabs,
  fillLine,
  glow,
  glowEllipse,
  gnarledTree,
  leafBlades,
  mistBand,
  mixc,
  pine,
  range,
  ridge,
  rock,
  sampleAt,
  smoothProfile,
  stars,
  traceLine,
  twinkle,
  vGrad,
} from './kit';

const MAP = MAPS.mondbruch;
const PAL = MAP.palette;
const MOON_X = 1300;
const MOON_Y = 230;
const MOON_R = 150;
const TEAL = PAL.accent;
const VIOLET = 0xb58cff;

// ------------------------------------------------------------------ sky

function sky(ctx: Ctx2D, { width: w, height: h, rand }: LayerPaintRequest): void {
  ctx.fillStyle = vGrad(ctx, 0, h, [
    [0, '#060920'],
    [0.22, css(PAL.skyTop)],
    [0.6, '#1b2552'],
    [0.82, css(PAL.skyBottom)],
    [1, '#3a4a80'],
  ]);
  ctx.fillRect(0, 0, w, h);

  // milky way band
  ctx.save();
  ctx.translate(760, 420);
  ctx.rotate(-0.32);
  glowEllipse(ctx, 0, 0, 1200, 130, 0x5d70c0, 0.16);
  glowEllipse(ctx, 60, 14, 820, 60, 0xa894ff, 0.08);
  stars(ctx, rand, 700, -1100, -60, 2200, 120, 0xdfe8ff, 1.1);
  ctx.restore();
  stars(ctx, rand, 1300, 0, 0, w, h * 0.9, 0xeef4ff, 1.5, (_x, y) => 1 - y / (h * 0.8));
  for (let i = 0; i < 16; i++) {
    const x = rand() * w;
    const y = rand() * 520;
    if (Math.hypot(x - MOON_X, y - MOON_Y) < MOON_R * 1.6) continue;
    twinkle(ctx, x, y, range(rand, 4, 9), rand() < 0.3 ? 0xc8fff0 : 0xffffff, 0.85);
  }

  // aurora ribbons (additive vertical strokes fading downward)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let r = 0; r < 3; r++) {
    const base = 250 + r * 85;
    const amp = range(rand, 30, 60);
    const f = range(rand, 0.002, 0.004);
    const ph = rand() * 6;
    for (let x = 0; x < w; x += 4) {
      const y = base + Math.sin(x * f + ph) * amp + Math.sin(x * f * 2.7 + ph) * amp * 0.35;
      const s = Math.pow(Math.sin(x * 0.0022 + r * 1.7 + ph), 2);
      if (s < 0.08) continue;
      const len = 60 + s * 120;
      ctx.fillStyle = mixc(TEAL, VIOLET, x / w, 0.035 * s);
      ctx.fillRect(x, y, 4, len);
      ctx.fillRect(x, y, 4, len * 0.45);
      ctx.fillStyle = mixc(0xc8fff0, TEAL, 0.5, 0.05 * s);
      ctx.fillRect(x, y, 4, 6);
    }
  }
  ctx.restore();

  // moon halo and disc
  glow(ctx, MOON_X, MOON_Y, 760, 0x8ea6ff, 0.22);
  glow(ctx, MOON_X, MOON_Y, 340, 0xd9f1ff, 0.32);
  ctx.save();
  ctx.beginPath();
  ctx.arc(MOON_X, MOON_Y, MOON_R, 0, Math.PI * 2);
  const md = ctx.createRadialGradient(MOON_X - 50, MOON_Y - 50, 20, MOON_X, MOON_Y, MOON_R);
  md.addColorStop(0, '#fdfeff');
  md.addColorStop(0.7, '#e2ecf6');
  md.addColorStop(1, '#bccde3');
  ctx.fillStyle = md;
  ctx.fill();
  ctx.clip();
  const maria: [number, number, number, number][] = [
    [-50, -30, 46, 32],
    [30, 20, 60, 40],
    [-20, 70, 36, 22],
    [70, -60, 26, 20],
    [-90, 40, 22, 30],
  ];
  for (const [dx, dy, rx, ry] of maria) {
    ctx.beginPath();
    ctx.ellipse(MOON_X + dx, MOON_Y + dy, rx, ry, 0.4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(160,180,212,0.2)';
    ctx.fill();
  }
  for (let i = 0; i < 14; i++) {
    const a = rand() * Math.PI * 2;
    const d = rand() * MOON_R * 0.85;
    const cr = range(rand, 4, 12);
    const cx = MOON_X + Math.cos(a) * d;
    const cy = MOON_Y + Math.sin(a) * d;
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(150,170,205,0.28)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx - cr * 0.25, cy - cr * 0.25, cr * 0.7, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(240,248,255,0.25)';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.rect(MOON_X - 200, MOON_Y - 200, 400, 400);
  ctx.arc(MOON_X - 22, MOON_Y - 18, MOON_R, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(110,130,190,0.22)';
  ctx.fill('evenodd');
  ctx.restore();

  // thin moonlit cloud streaks
  const streaks: [number, number, number][] = [
    [1080, 300, 420],
    [1560, 360, 520],
    [380, 180, 360],
    [1750, 140, 300],
    [620, 520, 480],
  ];
  for (const [cx, cy, len] of streaks) {
    const puffs: [number, number, number][] = [];
    for (let k = 0; k < 9; k++) {
      const u = k / 8;
      puffs.push([cx - len / 2 + u * len, cy + (rand() - 0.5) * 6, 5 + Math.sin(u * Math.PI) * 12]);
    }
    const layer = (col: string, dy: number, kk: number): void => {
      ctx.beginPath();
      for (const [px, py, r] of puffs) {
        ctx.moveTo(px + r * 4 * kk, py + dy);
        ctx.ellipse(px, py + dy, r * 4 * kk, r * kk, 0, 0, Math.PI * 2);
      }
      ctx.fillStyle = col;
      ctx.fill();
    };
    layer('rgba(170,195,255,0.35)', -4, 1);
    layer('rgba(22,30,70,0.75)', 2, 0.95);
  }
  mistBand(ctx, 0, w, 900, 160, PAL.fog, 0.22);
}

// ------------------------------------------------------------------ far

function far(ctx: Ctx2D, { width: w, height: h, rand }: LayerPaintRequest): void {
  const step = 8;
  const moonFar = 1520;
  const rim = (a: number): CanvasGradient => {
    const g = ctx.createLinearGradient(moonFar - 1200, 0, moonFar + 1200, 0);
    g.addColorStop(0, css(PAL.light, a * 0.2));
    g.addColorStop(0.5, css(PAL.light, a));
    g.addColorStop(1, css(PAL.light, a * 0.2));
    return g;
  };
  const r1 = ridge(rand, w, { step, base: 800, amp: 330, scale: 460, octaves: 4, ridged: true });
  fillLine(
    ctx,
    r1,
    step,
    h,
    vGrad(ctx, 460, 880, [
      [0, mixc(0x3a4684, PAL.fog, 0.25)],
      [1, mixc(0x28335f, PAL.fog, 0.3)],
    ]),
  );
  // moonlit snow/rock flecks on the upper slopes
  ctx.save();
  traceLine(ctx, r1, step, h);
  ctx.clip();
  dabs(
    ctx,
    rand,
    700,
    (r) => {
      const x = r() * w;
      return [x, sampleAt(r1, step, x) + 4 + r() * r() * 70];
    },
    [mixc(0x9fb4ff, PAL.fog, 0.3, 0.09), mixc(0x1c2448, PAL.fog, 0.2, 0.14)],
    4,
    16,
    0.3,
  );
  // soft value falloff so the peaks read brighter than the bases
  ctx.fillStyle = vGrad(ctx, 560, 860, [
    [0, 'rgba(20,26,60,0)'],
    [1, 'rgba(20,26,60,0.35)'],
  ]);
  ctx.fillRect(0, 560, w, 300);
  ctx.restore();
  traceLine(ctx, r1, step);
  ctx.strokeStyle = rim(0.5);
  ctx.lineWidth = 2.5;
  ctx.stroke();
  mistBand(ctx, 0, w, 790, 60, PAL.fog, 0.3);

  const r2 = ridge(rand, w, { step, base: 850, amp: 160, scale: 260, octaves: 4, ridged: true });
  fillLine(
    ctx,
    r2,
    step,
    h,
    vGrad(ctx, 680, 900, [
      [0, mixc(0x232c58, PAL.fog, 0.18)],
      [1, mixc(0x1b2246, PAL.fog, 0.22)],
    ]),
  );
  traceLine(ctx, r2, step);
  ctx.strokeStyle = rim(0.3);
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let i = 0; i < 26; i++) {
    const x = rand() * w;
    const y = sampleAt(r2, step, x) + range(rand, 20, 80);
    glow(ctx, x, y, range(rand, 4, 9), rand() < 0.6 ? TEAL : VIOLET, 0.5);
  }
  mistBand(ctx, 0, w, 880, 60, PAL.fog, 0.35);
}

// ------------------------------------------------------------------ mid

function mid(ctx: Ctx2D, { width: w, height: h, rand }: LayerPaintRequest): void {
  const step = 8;
  const back = ridge(rand, w, { step, base: 800, amp: 80, scale: 300, octaves: 3 });
  fillLine(ctx, back, step, h, mixc(0x1a2250, PAL.fog, 0.12));
  for (let x = 0; x < w; x += range(rand, 10, 26)) {
    pine(ctx, rand, x, sampleAt(back, step, x) + 8, range(rand, 30, 70), mixc(0x19204a, PAL.fog, 0.12));
  }
  mistBand(ctx, 0, w, 790, 40, PAL.fog, 0.28);

  const g = smoothProfile(MAP.midGroundProfile, w, step, 30);
  const yAt = (x: number): number => sampleAt(g, step, x);
  const circleX = 1210;
  const inClearing = (x: number): boolean => Math.abs(x - circleX) < 170;

  // stone circle on the hill with a faint teal aura
  glowEllipse(ctx, circleX, yAt(circleX) - 20, 220, 70, TEAL, 0.2);
  const cy = yAt(circleX) + 2;
  const stones: [number, number, number][] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    stones.push([circleX + Math.cos(a) * 100, cy + Math.sin(a) * 12, Math.sin(a)]);
  }
  stones.sort((a, b) => a[2] - b[2]);
  for (const [sx, sy, depth] of stones) {
    const sh = 24 + (depth + 1) * 7;
    const sw = 9 + (depth + 1) * 2;
    ctx.beginPath();
    ctx.moveTo(sx - sw, sy);
    ctx.lineTo(sx - sw * 0.9, sy - sh + 4);
    ctx.quadraticCurveTo(sx, sy - sh - 4, sx + sw * 0.9, sy - sh + 2);
    ctx.lineTo(sx + sw, sy);
    ctx.closePath();
    ctx.fillStyle = '#1a2148';
    ctx.fill();
    ctx.fillStyle = 'rgba(160,190,255,0.35)';
    ctx.fillRect(sx - sw * 0.9, sy - sh + 4, 3, sh - 6);
    glow(ctx, sx, sy - sh * 0.5, 7, TEAL, 0.55);
  }
  // lintel
  ctx.fillStyle = '#1a2148';
  ctx.fillRect(circleX - 30, cy - 58, 60, 9);

  // forest: pines and crooked bare trees with moonlit rims
  for (let x = 0; x < w; x += range(rand, 12, 34)) {
    if (inClearing(x)) continue;
    const dens = Math.sin(x * 0.003 + 1) * 0.5 + 0.5;
    if (rand() > 0.25 + dens * 0.75) continue;
    const by = yAt(x) + 10;
    if (rand() < 0.75) {
      const ph = range(rand, 60, 170) * (0.5 + dens * 0.6);
      const lean = range(rand, -8, 8);
      pine(ctx, srandFrom(rand), x - 2, by, ph, 'rgba(120,150,230,0.4)', lean);
      pine(ctx, srandFrom(rand), x, by, ph, '#0e1330', lean);
    } else {
      gnarledTree(ctx, rand, x, by, range(rand, 80, 150), {
        color: '#0e1330',
        rim: 'rgba(130,160,240,0.45)',
        rimDx: -2,
        rimDy: -1.5,
        depth: 5,
        spread: 0.7,
        lean: range(rand, -0.3, 0.3),
        trunkFrac: 0.3,
      });
    }
  }
  fillLine(
    ctx,
    g,
    step,
    h,
    vGrad(ctx, 740, 1000, [
      [0, '#1a2250'],
      [1, '#0c1028'],
    ]),
  );
  traceLine(ctx, g, step);
  ctx.strokeStyle = 'rgba(150,175,255,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  blades(ctx, rand, {
    x0: 0,
    x1: w,
    yAt: (x) => yAt(x) + 3,
    spacing: 6,
    hMin: 4,
    hMax: 12,
    lean: 0.1,
    width: 1.5,
    color: '#0f1535',
  });
  // floating glow specks
  for (let i = 0; i < 90; i++) {
    const x = rand() * w;
    const y = yAt(x) - range(rand, -30, 160);
    const col = rand() < 0.7 ? TEAL : VIOLET;
    glow(ctx, x, y, range(rand, 4, 10), col, 0.45);
    ctx.fillStyle = css(0xe8fff8, 0.8);
    ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
  }
  mistBand(ctx, 0, w, 820, 50, PAL.fog, 0.2);
}

/** Split a deterministic sub-stream so paired passes (rim + body) get identical shapes. */
function srandFrom(rand: Rand): Rand {
  let s = Math.floor(rand() * 2 ** 31) >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ------------------------------------------------------------------ near

const POND = MAP.water[0]!;

function pond(ctx: Ctx2D, rand: Rand): void {
  const x0 = POND.x0;
  const x1 = POND.x1;
  const top = POND.y;
  const bottom = 992;
  const cx = (x0 + x1) / 2;
  const path = new Path2D();
  path.moveTo(x0 - 30, top);
  path.lineTo(x1 + 30, top);
  path.bezierCurveTo(x1 + 10, top + 40, x1 - 20, bottom - 6, x1 - 120, bottom - 2);
  path.bezierCurveTo(x1 - 220, bottom + 6, cx + 60, bottom - 12, cx, bottom - 4);
  path.bezierCurveTo(x0 + 160, bottom + 6, x0 + 50, bottom, x0 + 20, bottom - 20);
  path.bezierCurveTo(x0 - 10, top + 40, x0 - 20, top + 10, x0 - 30, top);
  path.closePath();
  ctx.fillStyle = vGrad(ctx, top, bottom, [
    [0, '#46609e'],
    [0.3, '#2b3f78'],
    [1, css(PAL.water)],
  ]);
  ctx.fill(path);
  ctx.save();
  ctx.clip(path);
  // moon reflection column
  const mx = cx + 40;
  glowEllipse(ctx, mx, top + 36, 120, 50, 0xd9f1ff, 0.3);
  for (let y = top + 6; y < bottom; y += 5) {
    const k = (y - top) / (bottom - top);
    const half = 46 - k * 20 + (rand() - 0.5) * 18;
    let x = mx - half;
    while (x < mx + half) {
      const seg = range(rand, 6, 26);
      ctx.fillStyle = css(0xeaf6ff, (0.85 - k * 0.55) * range(rand, 0.5, 1));
      ctx.fillRect(x, y, Math.min(seg, mx + half - x), 2.2);
      x += seg + range(rand, 3, 12);
    }
  }
  // ripples
  for (let i = 0; i < 120; i++) {
    const y = range(rand, top + 8, bottom - 6);
    const x = range(rand, x0, x1);
    const l = range(rand, 8, 40);
    ctx.fillStyle = rand() < 0.5 ? css(TEAL, 0.25) : 'rgba(12,20,48,0.5)';
    ctx.fillRect(x - l, y, l * 2, 1.6);
  }
  // lily pads with glowing violet blossoms
  for (let i = 0; i < 12; i++) {
    const x = range(rand, x0 + 30, x1 - 30);
    if (Math.abs(x - mx) < 60) continue;
    const y = range(rand, top + 20, bottom - 20);
    const rx = range(rand, 12, 22) * (0.7 + (y - top) / 120);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.ellipse(x, y, rx, rx * 0.3, 0, 0.4, Math.PI * 2 - 0.1);
    ctx.closePath();
    ctx.fillStyle = '#1f4a4c';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x - rx * 0.1, y - 1, rx * 0.7, rx * 0.14, 0, Math.PI, Math.PI * 2);
    ctx.fillStyle = 'rgba(127,227,198,0.45)';
    ctx.fill();
    if (rand() < 0.5) {
      glow(ctx, x, y - 4, 18, VIOLET, 0.55);
      ctx.beginPath();
      ctx.arc(x, y - 4, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#f0e0ff';
      ctx.fill();
    }
  }
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(8,12,30,0.55)';
  ctx.stroke(path);
  ctx.restore();
  // near bank
  const bankY = (x: number): number => bottom - 8 + Math.sin(x * 0.05) * 3;
  leafBlades(ctx, rand, {
    x0: x0 - 10,
    x1: x1 + 10,
    yAt: (x) => bankY(x) + 12,
    spacing: 6,
    hMin: 8,
    hMax: 26,
    lean: 0.1,
    width: 2.2,
    color: '#121935',
  });
  blades(ctx, rand, {
    x0: x0 - 10,
    x1: x1 + 10,
    yAt: (x) => bankY(x) + 10,
    spacing: 10,
    hMin: 6,
    hMax: 20,
    lean: 0.15,
    width: 1.3,
    color: 'rgba(150,180,255,0.5)',
  });
}

function ruins(ctx: Ctx2D, rand: Rand, yAt: (x: number) => number): void {
  const blocks: [number, number, number, number][] = [
    [262, 40, 26, -0.2],
    [300, 30, 22, 0.1],
    [520, 46, 28, 0.15],
    [555, 30, 18, -0.3],
    [230, 24, 16, 0.4],
    [600, 26, 20, 0.05],
  ];
  for (const [bx, bw, bh, rot] of blocks) {
    const by = yAt(bx) + 6;
    ctx.save();
    ctx.translate(bx, by - bh / 2);
    ctx.rotate(rot);
    ctx.fillStyle = '#1b2244';
    ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
    ctx.fillStyle = '#4a5a90';
    ctx.fillRect(-bw / 2, -bh / 2, bw, 5);
    ctx.fillStyle = 'rgba(150,175,240,0.45)';
    ctx.fillRect(-bw / 2, -bh / 2, 4, bh);
    ctx.strokeStyle = 'rgba(6,8,20,0.7)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
    ctx.restore();
    dabs(ctx, rand, 10, (r) => [bx + (r() - 0.5) * bw, by - bh + r() * 6], [css(TEAL, 0.8)], 1, 2.5, 1);
  }
  // fallen column drum
  const fx = 470;
  const fy = yAt(fx) + 4;
  ctx.fillStyle = '#20284e';
  ctx.fillRect(fx - 40, fy - 22, 80, 22);
  ctx.beginPath();
  ctx.ellipse(fx + 40, fy - 11, 7, 11, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#3c4a80';
  ctx.fill();
  ctx.fillStyle = 'rgba(160,185,250,0.4)';
  ctx.fillRect(fx - 40, fy - 22, 80, 4);
}

function near(ctx: Ctx2D, { width: w, height: h, rand }: LayerPaintRequest): void {
  const step = 6;
  const g = smoothProfile(MAP.groundProfile, w, step, 18);
  const yAt = (x: number): number => sampleAt(g, step, x);
  const inPond = (x: number): boolean => x > POND.x0 + 10 && x < POND.x1 - 10;

  fillLine(
    ctx,
    g,
    step,
    h,
    vGrad(ctx, 850, h, [
      [0, '#2c3a6c'],
      [0.12, '#1d2750'],
      [0.5, '#131936'],
      [1, '#0a0d20'],
    ]),
  );
  ctx.save();
  traceLine(ctx, g, step, h);
  ctx.clip();
  dabs(
    ctx,
    rand,
    2600,
    (r) => {
      const x = r() * w;
      return [x, yAt(x) + 8 + Math.pow(r(), 1.4) * 220];
    },
    ['rgba(52,72,120,0.3)', 'rgba(16,22,50,0.4)', 'rgba(70,90,150,0.18)', 'rgba(30,70,80,0.25)'],
    4,
    16,
    0.4,
  );
  // glowing moss patches
  for (let i = 0; i < 26; i++) {
    const x = rand() * w;
    if (inPond(x)) continue;
    const y = yAt(x) + range(rand, 14, 140);
    const col = rand() < 0.8 ? TEAL : VIOLET;
    glowEllipse(ctx, x, y, range(rand, 40, 90), 16, col, 0.22);
    dabs(
      ctx,
      rand,
      26,
      (r) => [x + (r() - 0.5) * 90, y + (r() - 0.5) * 14],
      [css(col, 0.85), css(0xe0fff6, 0.7)],
      1,
      2.6,
      1,
    );
  }
  ctx.restore();

  ruins(ctx, rand, yAt);
  pond(ctx, rand);

  for (let i = 0; i < 26; i++) {
    const x = rand() * w;
    if (x > POND.x0 - 30 && x < POND.x1 + 30) continue;
    const s = range(rand, 6, 20);
    rock(ctx, rand, x, yAt(x) + range(rand, 8, 120), s * 1.4, s, {
      shadow: '#10152c',
      base: '#28325a',
      light: '#8ea2d8',
    });
  }

  // moonlit rim along the ground (not over the pond)
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, POND.x0, h);
  ctx.rect(POND.x1, 0, w - POND.x1, h);
  ctx.clip();
  traceLine(ctx, g, step);
  ctx.strokeStyle = 'rgba(6,8,22,0.6)';
  ctx.lineWidth = 5;
  ctx.stroke();
  traceLine(ctx, g, step);
  ctx.strokeStyle = css(0xaec2ff, 0.7);
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();

  const land = (x: number): number => (inPond(x) ? 3000 : yAt(x));
  blades(ctx, rand, {
    x0: 0,
    x1: w,
    yAt: (x) => land(x) + 10,
    spacing: 3.4,
    hMin: 6,
    hMax: 20,
    lean: 0.08,
    width: 2.2,
    color: '#111733',
    rootJitter: 12,
  });
  blades(ctx, rand, {
    x0: 0,
    x1: w,
    yAt: (x) => land(x) + 6,
    spacing: 4.5,
    hMin: 5,
    hMax: 16,
    lean: 0.1,
    width: 1.7,
    color: '#2b3a6c',
    rootJitter: 8,
  });
  blades(ctx, rand, {
    x0: 0,
    x1: w,
    yAt: (x) => land(x) + 3,
    spacing: 10,
    hMin: 5,
    hMax: 14,
    lean: 0.12,
    width: 1.3,
    color: 'rgba(170,195,255,0.65)',
    rootJitter: 4,
  });

  // spores drifting above the moss
  for (let i = 0; i < 70; i++) {
    const x = rand() * w;
    const y = yAt(x) - range(rand, 6, 90);
    glow(ctx, x, y, range(rand, 3, 8), rand() < 0.75 ? TEAL : VIOLET, 0.6);
  }
}

// ------------------------------------------------------------------ front

function frond(
  ctx: Ctx2D,
  bx: number,
  by: number,
  ang: number,
  len: number,
  bend: number,
  dx: number,
  dy: number,
): void {
  const tx = bx + Math.cos(ang) * len;
  const ty = by + Math.sin(ang) * len;
  const cx = (bx + tx) / 2 + Math.cos(ang + Math.PI / 2) * len * bend;
  const cy = (by + ty) / 2 + Math.sin(ang + Math.PI / 2) * len * bend;
  ctx.moveTo(bx + dx, by + dy);
  ctx.quadraticCurveTo(cx + dx, cy + dy, tx + dx, ty + dy);
  ctx.lineTo(bx + dx + 2, by + dy);
  for (let t = 0.12; t < 0.98; t += 0.07) {
    const u = 1 - t;
    const px = u * u * bx + 2 * u * t * cx + t * t * tx;
    const py = u * u * by + 2 * u * t * cy + t * t * ty;
    const gx = 2 * u * (cx - bx) + 2 * t * (tx - cx);
    const gy = 2 * u * (cy - by) + 2 * t * (ty - cy);
    const gl = Math.hypot(gx, gy) || 1;
    const nx = -gy / gl;
    const ny = gx / gl;
    const s = (1 - t) * 16 + 3;
    for (const side of [-1, 1]) {
      const ex = px + nx * s * side + (gx / gl) * s * 0.4;
      const ey = py + ny * s * side + (gy / gl) * s * 0.4;
      ctx.moveTo(px + dx, py + dy);
      ctx.quadraticCurveTo(
        px + nx * s * 0.5 * side + dx,
        py + ny * s * 0.5 * side - 3 + dy,
        ex + dx,
        ey + dy,
      );
      ctx.quadraticCurveTo(px + (gx / gl) * 4 + dx, py + (gy / gl) * 4 + dy, px + dx, py + dy);
    }
  }
}

function front(ctx: Ctx2D, { width: w, height: h, rand }: LayerPaintRequest): void {
  // roots along the bottom edge
  for (let i = 0; i < 16; i++) {
    const x = rand() * w;
    const l = range(rand, 120, 300);
    const y = h - range(rand, 6, 30);
    ctx.beginPath();
    ctx.moveTo(x - l / 2, h + 10);
    ctx.bezierCurveTo(x - l / 4, y - 30, x + l / 4, y - 20, x + l / 2, h + 10);
    ctx.strokeStyle = 'rgba(110,140,220,0.4)';
    ctx.lineWidth = range(rand, 12, 20);
    ctx.stroke();
    ctx.strokeStyle = '#090c1c';
    ctx.lineWidth -= 4;
    ctx.stroke();
  }
  const clusters: [number, number[]][] = [];
  for (let x = -40; x < w + 40; x += range(rand, 90, 200)) {
    const fr: number[] = [];
    const n = 3 + Math.floor(rand() * 4);
    for (let k = 0; k < n; k++) fr.push(rand(), rand(), rand());
    clusters.push([x, fr]);
  }
  for (const pass of [0, 1]) {
    ctx.beginPath();
    for (const [x, fr] of clusters) {
      for (let k = 0; k < fr.length; k += 3) {
        const ang = -Math.PI / 2 + (fr[k]! - 0.5) * 2.2;
        const len = 70 + fr[k + 1]! * 100;
        const bend = (fr[k + 2]! - 0.5) * 0.5;
        const d = pass === 0 ? -2 : 0;
        frond(ctx, x, h + 12, ang, len, bend, d, d);
      }
    }
    ctx.fillStyle = pass === 0 ? 'rgba(90,120,210,0.55)' : '#080b1a';
    ctx.fill();
  }
  // glowing spores
  for (let i = 0; i < 46; i++) {
    const x = rand() * w;
    const y = range(rand, 930, 1070);
    const col = rand() < 0.7 ? TEAL : VIOLET;
    glow(ctx, x, y, range(rand, 5, 12), col, 0.7);
    ctx.beginPath();
    ctx.arc(x, y, 1.8, 0, Math.PI * 2);
    ctx.fillStyle = '#eafff8';
    ctx.fill();
  }
}

export const MONDBRUCH_LAYERS: MapLayerPainters = { sky, far, mid, near, front };
