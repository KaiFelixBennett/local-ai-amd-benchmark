/**
 * Gun skin material table and decoration painters used by gun.ts.
 * The silhouette is shared by every skin; a skin only swaps the palette and paints its
 * inlays / wraps inside parts the painter has already clipped.
 * Layout coordinates refer to the 560x180 body cell (top-left origin) or the 130x44 pump cell.
 */
import type { Ctx2D, GunSkinId, Rand } from './contracts';
import type { Pal, PathFn } from './creatures/kit';
import { INK, TAU, cel, ellipsePath, leafPath, mix, pal, rgba, shade } from './creatures/kit';

/** Surface painter. The context is clipped to the part and uses body-cell coordinates. */
export type Surface = (ctx: Ctx2D, rand: Rand) => void;
/** Pump surface painter, clipped to the pump, pump-cell coordinates. */
export type PumpSurface = (ctx: Ctx2D, w: number, h: number, rand: Rand) => void;

export interface GunMaterial {
  /** Stock. */
  wood: Pal;
  /** Pump forend base. */
  pump: Pal;
  /** Barrel + magazine tube. */
  steel: Pal;
  /** Receiver. */
  frame: Pal;
  /** Bands, bell lip, trigger guard, hammer, bead, collars. */
  trim: Pal;
  butt: Pal;
  bore: string;
  checker: boolean;
  grooves: boolean;
  stock: Surface;
  /** Optional wrap around the stock wrist (drawn after checkering). */
  wrap?: Surface;
  frameDeco: Surface;
  barrelDeco: Surface;
  pumpDeco: PumpSurface;
  /** Unclipped finishing touches after all body parts. */
  finish?: Surface;
}

/* ------------------------------------------------------------------ helpers */

export const rrect =
  (x: number, y: number, w: number, h: number, r: number): PathFn =>
  (c) => {
    const rr = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rr, y);
    c.arcTo(x + w, y, x + w, y + h, rr);
    c.arcTo(x + w, y + h, x, y + h, rr);
    c.arcTo(x, y + h, x, y, rr);
    c.arcTo(x, y, x + w, y, rr);
    c.closePath();
  };

export function within(ctx: Ctx2D, path: PathFn, fn: () => void): void {
  ctx.save();
  path(ctx);
  ctx.clip();
  fn();
  ctx.restore();
}

/** Engraved line: dark cut with a light bevel below-right. `build` must begin its own path. */
function engrave(ctx: Ctx2D, build: () => void, dark: string, light: string, lw = 1.6): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.translate(0.8, 1);
  build();
  ctx.strokeStyle = light;
  ctx.lineWidth = lw * 0.75;
  ctx.stroke();
  ctx.translate(-0.8, -1);
  build();
  ctx.strokeStyle = dark;
  ctx.lineWidth = lw;
  ctx.stroke();
  ctx.restore();
}

/** Spiral scroll with a flowing tail, appended to the current path. */
function scrollPath(c: Ctx2D, x: number, y: number, s: number, flip: number, rot: number): void {
  const steps = 18;
  const turns = 1.35;
  let ex = x;
  let ey = y;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = rot + flip * t * turns * TAU;
    const r = s * (0.14 + 0.86 * t);
    ex = x + Math.cos(a) * r;
    ey = y + Math.sin(a) * r;
    if (i === 0) c.moveTo(ex, ey);
    else c.lineTo(ex, ey);
  }
  const aEnd = rot + flip * turns * TAU;
  const tx = Math.cos(aEnd + (flip * Math.PI) / 2);
  const ty = Math.sin(aEnd + (flip * Math.PI) / 2);
  const rx = Math.cos(aEnd);
  const ry = Math.sin(aEnd);
  c.quadraticCurveTo(
    ex + tx * s * 1.4,
    ey + ty * s * 1.4,
    ex + tx * s * 2.6 - rx * s * 0.9,
    ey + ty * s * 2.6 - ry * s * 0.9,
  );
}

function scrolls(
  ctx: Ctx2D,
  items: ReadonlyArray<readonly [number, number, number, number, number]>,
  dark: string,
  light: string,
  lw = 1.5,
): void {
  engrave(
    ctx,
    () => {
      ctx.beginPath();
      for (const [x, y, s, flip, rot] of items) scrollPath(ctx, x, y, s, flip, rot);
    },
    dark,
    light,
    lw,
  );
}

/** Flowing wood grain that follows the tapering stock. */
function stockGrain(ctx: Ctx2D, p: Pal, rand: Rand, alpha = 1): void {
  ctx.save();
  ctx.lineCap = 'round';
  const n = 14;
  for (let i = 0; i < n; i++) {
    const v = (i + 0.15 + rand() * 0.7) / n;
    const yl = 48 + 104 * v;
    const yr = 56 + 64 * v;
    const amp = 0.8 + rand() * 2.4;
    const ph = rand() * TAU;
    const k = 0.025 + rand() * 0.03;
    ctx.beginPath();
    for (let x = 12; x <= 226; x += 6) {
      const u = (x - 12) / 214;
      const bump = Math.exp(-((x - 80) * (x - 80)) / 900) * (v - 0.55) * 14;
      const y = yl + (yr - yl) * u + Math.sin(x * k + ph) * amp + bump;
      if (x === 12) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    const light = rand() < 0.28;
    ctx.strokeStyle = light ? rgba(p.light, 0.35 * alpha) : rgba(p.shadow, (0.35 + rand() * 0.3) * alpha);
    ctx.lineWidth = light ? 2.4 : 0.9 + rand() * 1.3;
    ctx.stroke();
  }
  ctx.strokeStyle = rgba(p.shadow, 0.55 * alpha);
  ctx.lineWidth = 1.2;
  for (let r = 0; r < 3; r++) {
    ellipsePath(80, 104, 3 + r * 3.6, 1.6 + r * 1.9, -0.1)(ctx);
    ctx.stroke();
  }
  ctx.fillStyle = rgba(p.shadow, 0.7 * alpha);
  ellipsePath(80, 104, 2.2, 1.2, -0.1)(ctx);
  ctx.fill();
  ctx.restore();
}

function pumpGrain(ctx: Ctx2D, w: number, h: number, p: Pal, rand: Rand): void {
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const y0 = 5 + (i + rand() * 0.6) * ((h - 8) / 7);
    const ph = rand() * TAU;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 6) {
      const y = y0 + Math.sin(x * 0.05 + ph) * 1.4;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = rgba(p.shadow, 0.3 + rand() * 0.25);
    ctx.lineWidth = 0.9 + rand();
    ctx.stroke();
  }
  ctx.restore();
}

/** Organic camo blob. */
function blob(ctx: Ctx2D, cx: number, cy: number, r: number, rand: Rand, stretch = 1.6): void {
  const n = 7;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rand() * 0.4;
    const rr = r * (0.6 + rand() * 0.5);
    pts.push([cx + Math.cos(a) * rr * stretch, cy + Math.sin(a) * rr]);
  }
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const [ax, ay] = pts[i % n] as [number, number];
    const [bx, by] = pts[(i + 1) % n] as [number, number];
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2;
    if (i === 0) ctx.moveTo(mx, my);
    else ctx.quadraticCurveTo(ax, ay, mx, my);
  }
  ctx.closePath();
  ctx.fill();
}

function camo(
  ctx: Ctx2D,
  rand: Rand,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  count: number,
  size: number,
): void {
  const colors = ['#4d6a2c', '#a9ad5e', '#3a4a22', '#8a9a48'];
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[i % colors.length] as string;
    blob(ctx, x0 + rand() * (x1 - x0), y0 + rand() * (y1 - y0), size * (0.6 + rand() * 0.6), rand);
  }
}

/** Twine wound around a part (context clipped to the part). */
function twine(ctx: Ctx2D, x0: number, x1: number, y0: number, y1: number, slant = 0.22): void {
  const w = x1 - x0;
  const h = y1 - y0;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, w, h);
  ctx.clip();
  ctx.fillStyle = '#c9a463';
  ctx.fillRect(x0, y0, w, h);
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, 'rgba(255,245,220,0.55)');
  g.addColorStop(0.3, 'rgba(255,245,220,0)');
  g.addColorStop(0.62, 'rgba(58,33,82,0)');
  g.addColorStop(1, 'rgba(58,33,82,0.5)');
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, w, h);
  ctx.lineCap = 'round';
  const step = 4.6;
  for (let x = x0 - h * slant; x < x1 + step; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, y1);
    ctx.lineTo(x + h * slant, y0);
    ctx.strokeStyle = 'rgba(92,60,28,0.85)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 2, y1);
    ctx.lineTo(x + 2 + h * slant, y0);
    ctx.strokeStyle = 'rgba(255,238,190,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x0, y1);
  ctx.moveTo(x1, y0);
  ctx.lineTo(x1, y1);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.restore();
}

/** Glowing teal lightning inlay along a polyline. */
function boltInlay(
  ctx: Ctx2D,
  pts: ReadonlyArray<readonly [number, number]>,
  core = '#5ff5e0',
  lw = 3,
): void {
  const build = (): void => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  };
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'miter';
  ctx.miterLimit = 6;
  build();
  ctx.strokeStyle = rgba('#3ce0d0', 0.18);
  ctx.lineWidth = lw * 4.2;
  ctx.stroke();
  ctx.strokeStyle = rgba('#10161f', 0.85);
  ctx.lineWidth = lw * 1.9;
  ctx.stroke();
  ctx.strokeStyle = core;
  ctx.lineWidth = lw;
  ctx.stroke();
  ctx.strokeStyle = '#e8fffb';
  ctx.lineWidth = lw * 0.35;
  ctx.stroke();
  ctx.restore();
}

function crescentPath(cx: number, cy: number, r: number, rot: number): PathFn {
  return (c) => {
    const d = r * 0.52;
    const r2 = r * 0.86;
    const ix = (d * d + r * r - r2 * r2) / (2 * d);
    const iy = Math.sqrt(Math.max(0, r * r - ix * ix));
    const a1 = Math.atan2(iy, ix);
    const b1 = Math.atan2(iy, ix - d);
    const b2 = Math.atan2(-iy, ix - d);
    c.save();
    c.translate(cx, cy);
    c.rotate(rot);
    c.beginPath();
    c.arc(0, 0, r, a1, TAU - a1, false);
    c.arc(d, 0, r2, b2, b1, true);
    c.closePath();
    c.restore();
  };
}

function softGlow(ctx: Ctx2D, x: number, y: number, r: number, color: string, a = 0.45): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, a));
  g.addColorStop(0.45, rgba(color, a * 0.4));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

const SILVER: Pal = { base: '#d3dbee', shadow: '#8f97bf', light: '#ffffff' };

function silverCrescent(ctx: Ctx2D, x: number, y: number, r: number, rot: number, glow = true): void {
  if (glow) softGlow(ctx, x, y, r * 2.6, '#9fc4ff', 0.5);
  cel(ctx, crescentPath(x, y, r, rot), SILVER, {
    shadow: [r * 0.14, r * 0.18],
    rim: [0.6, 0.6],
    lw: Math.max(1.4, r * 0.16),
  });
}

function sparkle(ctx: Ctx2D, x: number, y: number, s: number, color: string): void {
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.quadraticCurveTo(x + s * 0.18, y - s * 0.18, x + s, y);
  ctx.quadraticCurveTo(x + s * 0.18, y + s * 0.18, x, y + s);
  ctx.quadraticCurveTo(x - s * 0.18, y + s * 0.18, x - s, y);
  ctx.quadraticCurveTo(x - s * 0.18, y - s * 0.18, x, y - s);
  ctx.fillStyle = color;
  ctx.fill();
}

function specks(
  ctx: Ctx2D,
  rand: Rand,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  n: number,
  color: string,
): void {
  for (let i = 0; i < n; i++) {
    const x = x0 + rand() * (x1 - x0);
    const y = y0 + rand() * (y1 - y0);
    ctx.fillStyle = rgba(color, 0.35 + rand() * 0.5);
    ctx.beginPath();
    ctx.arc(x, y, 0.6 + rand() * 1.1, 0, TAU);
    ctx.fill();
  }
}

/** Plush red velvet with gold rope edges (context clipped to the part). */
function velvet(ctx: Ctx2D, x0: number, x1: number, y0: number, y1: number, quilt: boolean): void {
  const w = x1 - x0;
  const h = y1 - y0;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, w, h);
  ctx.clip();
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, '#e2485e');
  g.addColorStop(0.28, '#c3263f');
  g.addColorStop(0.7, '#9c1733');
  g.addColorStop(1, '#63113a');
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, w, h);
  if (quilt) {
    ctx.strokeStyle = 'rgba(70,8,30,0.55)';
    ctx.lineWidth = 1.6;
    const s = 13;
    ctx.beginPath();
    for (let x = x0 - h; x < x1 + h; x += s) {
      ctx.moveTo(x, y0);
      ctx.lineTo(x + h, y1);
      ctx.moveTo(x + h, y0);
      ctx.lineTo(x, y1);
    }
    ctx.stroke();
    ctx.fillStyle = '#ffd86a';
    // gold studs where the stitches cross
    for (let x = x0 - h; x < x1 + h; x += s) {
      for (let k = 1; k * s < h + s / 2; k += 2) {
        ctx.beginPath();
        ctx.arc(x + (k * s) / 2, y0 + (k * s) / 2, 1.7, 0, TAU);
        ctx.fill();
      }
    }
  }
  // plush sheen
  ctx.fillStyle = 'rgba(255,190,200,0.22)';
  ctx.beginPath();
  ctx.ellipse(x0 + w * 0.45, y0 + h * 0.22, w * 0.55, h * 0.12, 0, 0, TAU);
  ctx.fill();
  // gold rope edges
  for (const x of [x0, x1]) {
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x, y1);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6.5;
    ctx.stroke();
    ctx.strokeStyle = '#e9b949';
    ctx.lineWidth = 3.4;
    ctx.stroke();
    ctx.strokeStyle = '#8a5a1a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = y0; y < y1; y += 4) {
      ctx.moveTo(x - 1.6, y);
      ctx.lineTo(x + 1.6, y + 2.5);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/* ------------------------------------------------------------ materials */

const OAK_WOOD = pal('#9c5a2a', 0.36, 0.34);
const BLUED = pal('#4b5d82', 0.4, 0.42);
const ROSEWOOD = pal('#7e3521', 0.36, 0.3);
const BRASS = pal('#dca63e', 0.34, 0.5);
const CAMO = pal('#76903f', 0.34, 0.35);
const SLATE = pal('#4c5869', 0.36, 0.28);
const NIGHT = pal('#29376f', 0.34, 0.26);
const IVORY: Pal = { base: '#f4eee2', shadow: '#d6c7cf', light: '#ffffff' };
const GOLD = pal('#e7b84c', 0.3, 0.5);

const GOLD_LIGHT = '#fff1b8';

export const GUN_MATERIALS: Record<GunSkinId, GunMaterial> = {
  oak: {
    wood: OAK_WOOD,
    pump: pal('#8f5127', 0.36, 0.34),
    steel: BLUED,
    frame: pal('#42517a', 0.4, 0.38),
    trim: pal('#7b879e', 0.36, 0.5),
    butt: pal('#3f2d27', 0.3, 0.22),
    bore: '#140d12',
    checker: true,
    grooves: true,
    stock: (ctx, rand) => stockGrain(ctx, OAK_WOOD, rand),
    frameDeco: (ctx) => {
      engrave(
        ctx,
        () => {
          rrect(226, 68, 56, 30, 8)(ctx);
        },
        rgba('#1c2436', 0.7),
        rgba('#9fb2d8', 0.6),
        1.3,
      );
      // stamped grouse feather mark
      ctx.save();
      ctx.translate(254, 83);
      ctx.rotate(-0.35);
      engrave(
        ctx,
        () => {
          leafPath(-15, 0, 15, 0, 6, 0.55)(ctx);
          ctx.moveTo(-18, 0);
          ctx.lineTo(12, 0);
          for (let i = -2; i <= 2; i++) {
            ctx.moveTo(i * 5, 0);
            ctx.lineTo(i * 5 + 4, -4.5);
            ctx.moveTo(i * 5, 0);
            ctx.lineTo(i * 5 + 4, 4.5);
          }
        },
        rgba('#1c2436', 0.75),
        rgba('#a8bce2', 0.55),
        1.2,
      );
      ctx.restore();
    },
    barrelDeco: () => undefined,
    pumpDeco: (ctx, w, h, rand) => pumpGrain(ctx, w, h, pal('#8f5127', 0.36, 0.34), rand),
  },

  brass: {
    wood: ROSEWOOD,
    pump: ROSEWOOD,
    steel: pal('#c99337', 0.36, 0.5),
    frame: BRASS,
    trim: pal('#f0c257', 0.3, 0.55),
    butt: BRASS,
    bore: '#1a0f0a',
    checker: true,
    grooves: true,
    stock: (ctx, rand) => {
      stockGrain(ctx, ROSEWOOD, rand);
      // brass escutcheon inlay
      cel(ctx, rrect(60, 88, 34, 16, 8), BRASS, { shadow: [2, 2.5], rim: [1, 1], lw: 2.2 });
      scrolls(ctx, [[77, 96, 4, 1, 0]], rgba('#6a4310', 0.8), rgba('#fff0b0', 0.7), 1.1);
    },
    frameDeco: (ctx) => {
      const dark = rgba('#7a4e12', 0.85);
      const light = rgba('#fff3c0', 0.8);
      engrave(ctx, () => rrect(222, 64, 64, 38, 10)(ctx), dark, light, 1.4);
      scrolls(
        ctx,
        [
          [240, 78, 7, 1, 0.4],
          [268, 90, 7, -1, 3.4],
          [236, 94, 3.5, -1, 1.2],
          [274, 72, 3.5, 1, -1.8],
        ],
        dark,
        light,
        1.4,
      );
    },
    barrelDeco: (ctx) => {
      const dark = rgba('#744a10', 0.8);
      const light = rgba('#fff0b8', 0.75);
      scrolls(
        ctx,
        [
          [512, 58, 5, 1, 0],
          [524, 78, 6, -1, 2.8],
          [352, 60, 4, 1, 0.3],
        ],
        dark,
        light,
        1.3,
      );
      engrave(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(330, 52);
          ctx.lineTo(330, 82);
          ctx.moveTo(336, 52);
          ctx.lineTo(336, 82);
          ctx.moveTo(500, 50);
          ctx.lineTo(500, 84);
        },
        dark,
        light,
        1.3,
      );
    },
    pumpDeco: (ctx, w, h, rand) => {
      pumpGrain(ctx, w, h, ROSEWOOD, rand);
      ctx.fillStyle = '#e8b64a';
      for (const x of [22, 108]) {
        ctx.beginPath();
        ctx.moveTo(x, h / 2 - 7);
        ctx.lineTo(x + 5, h / 2);
        ctx.lineTo(x, h / 2 + 7);
        ctx.lineTo(x - 5, h / 2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    },
  },

  moss: {
    wood: CAMO,
    pump: CAMO,
    steel: pal('#5b6841', 0.38, 0.36),
    frame: pal('#4e5a38', 0.38, 0.34),
    trim: pal('#a98552', 0.34, 0.42),
    butt: pal('#4e3a28', 0.3, 0.25),
    bore: '#11130c',
    checker: false,
    grooves: false,
    stock: (ctx, rand) => camo(ctx, rand, 10, 44, 224, 170, 26, 11),
    wrap: (ctx) => twine(ctx, 104, 138, 40, 172, 0.12),
    frameDeco: (ctx, rand) => {
      ctx.save();
      ctx.globalAlpha = 0.55;
      camo(ctx, rand, 206, 48, 304, 118, 9, 9);
      ctx.restore();
    },
    barrelDeco: (ctx, rand) => {
      ctx.save();
      ctx.globalAlpha = 0.4;
      camo(ctx, rand, 300, 48, 545, 100, 14, 7);
      ctx.restore();
      twine(ctx, 404, 432, 30, 110, 0.3);
    },
    pumpDeco: (ctx, w, h, rand) => {
      camo(ctx, rand, 0, 0, w, h, 12, 8);
      twine(ctx, 28, 44, 0, h, 0.3);
      twine(ctx, 86, 102, 0, h, 0.3);
    },
    finish: (ctx) => {
      // sprigs of moor grass tucked under the twine
      const leafPal = pal('#6fae3a', 0.36, 0.45);
      const leaves: Array<[number, number, number, number, number]> = [
        [414, 52, 392, 26, 5],
        [420, 52, 424, 24, 4.5],
        [124, 68, 106, 40, 4.5],
      ];
      for (const [x0, y0, x1, y1, wd] of leaves) {
        cel(ctx, leafPath(x0, y0, x1, y1, wd, 0.45), leafPal, { shadow: [1.5, 2], rim: [0.8, 0.8], lw: 2.2 });
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0 + (x1 - x0) * 0.7, y0 + (y1 - y0) * 0.7);
        ctx.strokeStyle = rgba('#2f5a1a', 0.6);
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    },
  },

  storm: {
    wood: SLATE,
    pump: pal('#445062', 0.36, 0.28),
    steel: pal('#3b4455', 0.38, 0.32),
    frame: pal('#2f3645', 0.35, 0.28),
    trim: pal('#7c8a9c', 0.36, 0.45),
    butt: pal('#252a34', 0.3, 0.2),
    bore: '#090c12',
    checker: true,
    grooves: true,
    stock: (ctx, rand) => {
      // stone strata
      ctx.save();
      for (let i = 0; i < 9; i++) {
        const v = (i + rand() * 0.8) / 9;
        const yl = 50 + 100 * v;
        const yr = 58 + 60 * v;
        ctx.beginPath();
        ctx.moveTo(12, yl);
        ctx.bezierCurveTo(70, yl + (rand() - 0.5) * 16, 150, yr + (rand() - 0.5) * 12, 226, yr);
        ctx.strokeStyle = rgba(i % 3 === 0 ? SLATE.light : SLATE.shadow, 0.35);
        ctx.lineWidth = 1.2 + rand() * 1.4;
        ctx.stroke();
      }
      ctx.restore();
      boltInlay(ctx, [
        [22, 84],
        [60, 98],
        [72, 88],
        [104, 104],
        [116, 94],
        [148, 104],
      ]);
      sparkle(ctx, 92, 80, 5, '#bafff4');
    },
    frameDeco: (ctx) => {
      boltInlay(ctx, [
        [214, 70],
        [242, 88],
        [252, 76],
        [296, 100],
      ]);
      sparkle(ctx, 276, 70, 4.5, '#bafff4');
    },
    barrelDeco: (ctx) => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(300, 58);
      ctx.lineTo(492, 58);
      ctx.strokeStyle = rgba('#3ce0d0', 0.5);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
      boltInlay(
        ctx,
        [
          [500, 54],
          [516, 70],
          [524, 60],
          [542, 82],
        ],
        '#5ff5e0',
        2.6,
      );
    },
    pumpDeco: (ctx, _w, h) => {
      boltInlay(
        ctx,
        [
          [16, h / 2 - 2],
          [40, h / 2 + 7],
          [56, h / 2 - 6],
          [80, h / 2 + 6],
          [96, h / 2 - 5],
          [116, h / 2 + 2],
        ],
        '#5ff5e0',
        2.6,
      );
    },
  },

  moon: {
    wood: NIGHT,
    pump: pal('#243166', 0.34, 0.26),
    steel: pal('#323d70', 0.36, 0.3),
    frame: pal('#262d5c', 0.34, 0.3),
    trim: SILVER,
    butt: pal('#1c2248', 0.3, 0.2),
    bore: '#080a1c',
    checker: false,
    grooves: true,
    stock: (ctx, rand) => {
      const g = ctx.createLinearGradient(20, 60, 200, 140);
      g.addColorStop(0, 'rgba(120,150,255,0.18)');
      g.addColorStop(1, 'rgba(20,20,60,0.2)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 40, 230, 140);
      specks(ctx, rand, 20, 52, 210, 150, 34, '#dfe8ff');
      silverCrescent(ctx, 84, 98, 17, -0.5);
      sparkle(ctx, 118, 84, 5.5, '#f2f6ff');
      sparkle(ctx, 54, 122, 4, '#f2f6ff');
      sparkle(ctx, 150, 136, 3.5, '#f2f6ff');
    },
    frameDeco: (ctx, rand) => {
      specks(ctx, rand, 210, 52, 300, 114, 10, '#dfe8ff');
      silverCrescent(ctx, 252, 84, 13, -0.4);
      sparkle(ctx, 280, 66, 4.5, '#f2f6ff');
      sparkle(ctx, 226, 104, 3.5, '#f2f6ff');
    },
    barrelDeco: (ctx, rand) => {
      specks(ctx, rand, 300, 52, 490, 82, 16, '#dfe8ff');
      softGlow(ctx, 520, 66, 30, '#9fc4ff', 0.35);
      silverCrescent(ctx, 518, 66, 9, -0.3, false);
      sparkle(ctx, 366, 62, 4, '#f2f6ff');
    },
    pumpDeco: (ctx, w, h) => {
      softGlow(ctx, w / 2, h / 2, 26, '#9fc4ff', 0.35);
      silverCrescent(ctx, w / 2, h / 2, 9, -0.4, false);
      sparkle(ctx, w / 2 - 34, h / 2, 3.5, '#f2f6ff');
      sparkle(ctx, w / 2 + 34, h / 2, 3.5, '#f2f6ff');
    },
    finish: (ctx) => {
      // faint moonlight halo round the bell
      softGlow(ctx, 544, 67, 16, '#bcd4ff', 0.25);
    },
  },

  royal: {
    wood: IVORY,
    pump: pal('#b3203a', 0.34, 0.3),
    steel: pal('#efe6d0', 0.26, 0.55),
    frame: pal('#f0d58c', 0.3, 0.55),
    trim: GOLD,
    butt: GOLD,
    bore: '#2a0f16',
    checker: false,
    grooves: false,
    stock: (ctx) => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(30, 60);
      ctx.bezierCurveTo(70, 68, 130, 72, 210, 62);
      ctx.moveTo(32, 142);
      ctx.bezierCurveTo(70, 136, 110, 126, 138, 118);
      ctx.strokeStyle = '#e2ae3e';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();
      scrolls(
        ctx,
        [
          [58, 100, 9, 1, 0],
          [96, 108, 7, -1, 3.1],
          [48, 126, 4, -1, 1],
        ],
        '#d9a23a',
        GOLD_LIGHT,
        2,
      );
      // tiny ruby stud
      cel(ctx, ellipsePath(78, 90, 4.5, 4.5), pal('#e02a4a', 0.35, 0.5), {
        shadow: [1, 1.2],
        rim: [0.4, 0.4],
        lw: 1.6,
      });
    },
    wrap: (ctx) => velvet(ctx, 118, 196, 40, 172, false),
    frameDeco: (ctx) => {
      const dark = rgba('#a3741e', 0.85);
      scrolls(
        ctx,
        [
          [236, 80, 7, 1, 0.2],
          [274, 88, 7, -1, 3.3],
        ],
        dark,
        GOLD_LIGHT,
        1.5,
      );
      // ruby in a gold setting
      cel(ctx, ellipsePath(256, 84, 9, 9), GOLD, { shadow: [1.5, 2], rim: [0.6, 0.6], lw: 2 });
      cel(ctx, ellipsePath(256, 84, 5.6, 5.6), pal('#d61f45', 0.4, 0.5), {
        shadow: [1.4, 1.6],
        rim: [0.5, 0.5],
        lw: 1.6,
      });
      ctx.fillStyle = '#ffffff';
      ellipsePath(254.2, 82, 1.6, 1.2, -0.5)(ctx);
      ctx.fill();
    },
    barrelDeco: (ctx) => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(300, 67);
      ctx.lineTo(494, 67);
      ctx.strokeStyle = rgba('#d9a23a', 0.85);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
      scrolls(
        ctx,
        [
          [516, 60, 5, 1, 0],
          [526, 78, 5, -1, 2.9],
        ],
        '#c8922e',
        GOLD_LIGHT,
        1.6,
      );
    },
    pumpDeco: (ctx, w, h) => velvet(ctx, 15, w - 15, 0, h, true),
  },
};

/** Light tone helper for callers that need a crisp metal ramp. */
export function metalStops(p: Pal): [string, string, string, string] {
  return [p.light, mix(p.base, p.light, 0.3), p.base, shade(p.shadow, 0.12)];
}
