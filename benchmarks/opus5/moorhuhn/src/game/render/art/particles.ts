/**
 * Particle textures. White / near-white textures are meant to be tinted (multiply) by the game;
 * coin, shell, muzzleFlash, woodChip, straw, pumpkinBit, leaf and moth carry their own colours.
 * Every painter draws inside its w x h cell (top-left origin) with a ~2px transparent margin.
 */
import type { Ctx2D, ParticleTextureId } from './contracts';
import type { PathFn } from './creatures/kit';
import { INK, TAU, cel, ellipsePath, ink, leafPath, pal, starPath } from './creatures/kit';
import { coin, feather, lightning, moth, muzzleFlash, roundRectPath, shell } from './particleShapes';

export const PARTICLE_ART: Record<ParticleTextureId, { w: number; h: number }> = {
  feather: { w: 48, h: 48 },
  featherSmall: { w: 24, h: 24 },
  smoke: { w: 64, h: 64 },
  spark: { w: 32, h: 12 },
  star: { w: 32, h: 32 },
  droplet: { w: 16, h: 24 },
  ring: { w: 64, h: 64 },
  leaf: { w: 32, h: 24 },
  confetti: { w: 12, h: 8 },
  rainStreak: { w: 8, h: 48 },
  dust: { w: 24, h: 24 },
  glow: { w: 64, h: 64 },
  coin: { w: 32, h: 32 },
  spore: { w: 16, h: 16 },
  shell: { w: 40, h: 18 },
  muzzleFlash: { w: 128, h: 96 },
  hitmarker: { w: 64, h: 64 },
  woodChip: { w: 20, h: 14 },
  straw: { w: 32, h: 10 },
  pumpkinBit: { w: 20, h: 18 },
  shard: { w: 20, h: 24 },
  bubble: { w: 24, h: 24 },
  moth: { w: 24, h: 20 },
  lightning: { w: 64, h: 256 },
};

type Painter = (ctx: Ctx2D, w: number, h: number) => void;

const poly =
  (pts: ReadonlyArray<readonly [number, number]>, sx = 1, sy = 1): PathFn =>
  (c) => {
    c.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? c.moveTo(x * sx, y * sy) : c.lineTo(x * sx, y * sy)));
    c.closePath();
  };

/** Soft shaded puff: white core lit from the upper left, lavender-grey falloff. */
function puff(ctx: Ctx2D, x: number, y: number, r: number, alpha: number, warm = false): void {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.08, x, y, r);
  const mid = warm ? '240,234,224' : '240,237,246';
  const edge = warm ? '214,204,192' : '208,202,222';
  g.addColorStop(0, `rgba(255,255,255,${alpha})`);
  g.addColorStop(0.5, `rgba(${mid},${alpha * 0.92})`);
  g.addColorStop(0.8, `rgba(${edge},${alpha * 0.5})`);
  g.addColorStop(1, `rgba(${edge},0)`);
  ctx.fillStyle = g;
  ellipsePath(x, y, r, r)(ctx);
  ctx.fill();
}

const smoke: Painter = (ctx, w, h) => {
  const s = Math.min(w, h) / 64;
  const puffs: ReadonlyArray<readonly [number, number, number]> = [
    [22, 40, 14],
    [44, 42, 13],
    [33, 25, 15],
    [40, 33, 16],
    [24, 30, 13],
    [32, 45, 14],
  ];
  for (const [x, y, r] of puffs) puff(ctx, x * s, y * s, r * s, 0.95);
};

const dust: Painter = (ctx, w, h) => {
  const s = Math.min(w, h) / 24;
  const puffs: ReadonlyArray<readonly [number, number, number]> = [
    [9, 13, 6],
    [15, 12, 6.5],
    [12, 9, 5.5],
    [14, 16, 5],
  ];
  for (const [x, y, r] of puffs) puff(ctx, x * s, y * s, r * s, 0.7, true);
};

const glow: Painter = (ctx, w, h) => {
  const r = Math.min(w, h) / 2 - 2;
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, r);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.2, 'rgba(255,255,255,0.8)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.28)');
  g.addColorStop(0.78, 'rgba(255,255,255,0.07)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
};

const spark: Painter = (ctx, w, h) => {
  const cx = w / 2;
  const cy = h / 2;
  const hl = w / 2 - 2;
  const lens = (len: number, thick: number): void => {
    ctx.beginPath();
    ctx.moveTo(cx - len, cy);
    ctx.quadraticCurveTo(cx, cy - thick * 2, cx + len, cy);
    ctx.quadraticCurveTo(cx, cy + thick * 2, cx - len, cy);
    ctx.closePath();
  };
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, 0.32);
  ctx.translate(-cx, -cy);
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, hl);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.5, 'rgba(255,252,236,0.45)');
  g.addColorStop(1, 'rgba(255,248,220,0)');
  ctx.fillStyle = g;
  ellipsePath(cx, cy, hl, hl)(ctx);
  ctx.fill();
  ctx.restore();
  lens(hl, h * 0.2);
  ctx.fillStyle = 'rgba(255,253,240,0.85)';
  ctx.fill();
  lens(hl * 0.62, h * 0.09);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
};

const WHITE_CEL = { base: '#fbf8f3', shadow: '#d6cddf', light: '#ffffff' };

const star: Painter = (ctx, w, h) => {
  const r = Math.min(w, h) / 2 - 3.2;
  const cx = w / 2;
  const cy = h / 2 + r * 0.1;
  ctx.save();
  ctx.lineJoin = 'round';
  cel(ctx, starPath(cx, cy, r, r * 0.5, 0), WHITE_CEL, {
    shadow: [r * 0.16, r * 0.2],
    rim: [r * 0.06, r * 0.06],
    lw: 1.6,
  });
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ellipsePath(cx - r * 0.24, cy - r * 0.3, r * 0.2, r * 0.1, -0.7)(ctx);
  ctx.fill();
  ctx.restore();
};

const droplet: Painter = (ctx, w, h) => {
  const cx = w / 2;
  const r = w / 2 - 2.5;
  const by = h - 2.5 - r;
  const path: PathFn = (c) => {
    c.beginPath();
    c.moveTo(cx, 2.5);
    c.bezierCurveTo(cx + r * 0.35, by - r * 1.4, cx + r, by - r * 0.7, cx + r, by);
    c.arc(cx, by, r, 0, Math.PI, false);
    c.bezierCurveTo(cx - r, by - r * 0.7, cx - r * 0.35, by - r * 1.4, cx, 2.5);
    c.closePath();
  };
  const g = ctx.createLinearGradient(0, 2, 0, h - 2);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.6, '#f1f4f8');
  g.addColorStop(1, '#ccd6e2');
  path(ctx);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  path(ctx);
  ctx.clip();
  ctx.fillStyle = 'rgba(190,200,220,0.6)';
  ellipsePath(cx + r * 0.55, by + r * 0.4, r * 0.6, r * 0.9, -0.4)(ctx);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ellipsePath(cx - r * 0.4, by - r * 0.15, r * 0.24, r * 0.5, 0.3)(ctx);
  ctx.fill();
  path(ctx);
  ink(ctx, 1, 'rgba(84,98,128,0.6)');
};

const ring: Painter = (ctx, w, h) => {
  const r = Math.min(w, h) / 2 - 6;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, r, 0, TAU);
  ink(ctx, 6, 'rgba(255,255,255,0.22)');
  ink(ctx, 2.6, 'rgba(255,255,255,1)');
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, r - 3, Math.PI * 1.05, Math.PI * 1.45);
  ink(ctx, 1.2, 'rgba(255,255,255,0.6)');
};

const leaf: Painter = (ctx, w, h) => {
  const sx = w / 32;
  const sy = h / 24;
  ctx.save();
  ctx.scale(sx, sy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const x0 = 6;
  const y0 = 18;
  const x1 = 29;
  const y1 = 5;
  cel(ctx, leafPath(x0, y0, x1, y1, 7, 0.45), pal('#86b53e', 0.36, 0.45), {
    shadow: [1.4, 2],
    rim: [0.6, 0.7],
    lw: 1.4,
  });
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(17, 12.5, x1 - 2, y1 + 1.2);
  for (let i = 1; i <= 3; i++) {
    const t = i / 4.2;
    const px = x0 + (x1 - x0) * t;
    const py = y0 + (y1 - y0) * t;
    ctx.moveTo(px, py);
    ctx.lineTo(px + 2.2, py - 4.2);
    ctx.moveTo(px, py);
    ctx.lineTo(px + 4.2, py + 1.4);
  }
  ink(ctx, 0.9, 'rgba(58,96,26,0.85)');
  ctx.beginPath();
  ctx.moveTo(x0 + 0.5, y0 - 0.2);
  ctx.quadraticCurveTo(4, 20, 3, 21.5);
  ink(ctx, 1.6, INK);
  ctx.restore();
};

const confetti: Painter = (ctx, w, h) => {
  const x = 2;
  const y = 2;
  const cw = w - 4;
  const ch = h - 4;
  roundRectPath(x, y, cw, ch, 0.8)(ctx);
  ctx.fillStyle = '#fbf9fc';
  ctx.fill();
  ctx.fillStyle = '#ddd5e4';
  ctx.fillRect(x, y + ch * 0.6, cw, ch * 0.4);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + 0.5, y + 0.4, cw - 1, Math.max(0.8, ch * 0.22));
};

const rainStreak: Painter = (ctx, w, h) => {
  const g = ctx.createLinearGradient(0, 3, 0, h - 3);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.6)');
  g.addColorStop(1, 'rgba(255,255,255,0.95)');
  ctx.beginPath();
  ctx.moveTo(w / 2, 3);
  ctx.lineTo(w / 2, h - 3.5);
  ink(ctx, Math.min(2.2, w - 4), g as unknown as string);
};

const spore: Painter = (ctx, w, h) => {
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) / 2 - 2.5;
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + (i % 2) * 0.12;
    const r0 = r * 0.45;
    const r1 = r * (i % 2 === 0 ? 1 : 0.82);
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
  }
  ink(ctx, 0.8, 'rgba(255,255,255,0.55)');
  const g = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.25, 0, cx, cy, r * 0.72);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.55, 'rgba(244,240,248,0.9)');
  g.addColorStop(1, 'rgba(220,212,230,0)');
  ctx.fillStyle = g;
  ellipsePath(cx, cy, r * 0.72, r * 0.72)(ctx);
  ctx.fill();
};

const hitmarker: Painter = (ctx, w, h) => {
  const cx = w / 2;
  const cy = h / 2;
  const s = Math.min(w, h) / 64;
  const r0 = 9 * s;
  const r1 = 24 * s;
  const w0 = 1 * s;
  const w1 = 2.8 * s;
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    const nx = -uy;
    const ny = ux;
    const path: PathFn = (c) => {
      c.beginPath();
      c.moveTo(cx + ux * r0 + nx * w0, cy + uy * r0 + ny * w0);
      c.lineTo(cx + ux * r1 + nx * w1, cy + uy * r1 + ny * w1);
      c.arc(cx + ux * r1, cy + uy * r1, w1, a + Math.PI / 2, a - Math.PI / 2, true);
      c.lineTo(cx + ux * r0 - nx * w0, cy + uy * r0 - ny * w0);
      c.closePath();
    };
    path(ctx);
    ink(ctx, 2.6 * s, 'rgba(34,24,30,0.55)');
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
};

const woodChip: Painter = (ctx, w, h) => {
  const sx = w / 20;
  const sy = h / 14;
  const shape = poly(
    [
      [3.2, 8.4],
      [5.8, 4],
      [12.5, 3.2],
      [16.8, 4.4],
      [15.2, 7.6],
      [16.8, 10.8],
      [9.5, 10.8],
      [4.6, 11],
    ],
    sx,
    sy,
  );
  ctx.save();
  ctx.lineJoin = 'round';
  cel(ctx, shape, pal('#c18a4f', 0.38, 0.42), { shadow: [1, 1.4], rim: [0.5, 0.5], lw: 1.3 });
  ctx.save();
  shape(ctx);
  ctx.clip();
  ctx.fillStyle = '#e9c28a';
  poly(
    [
      [5.8, 4],
      [12.5, 3.2],
      [9, 6.4],
    ],
    sx,
    sy,
  )(ctx);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(4 * sx, 9 * sy);
  ctx.lineTo(15 * sx, 8.4 * sy);
  ctx.moveTo(7 * sx, 10.6 * sy);
  ctx.lineTo(13 * sx, 10.2 * sy);
  ink(ctx, 0.8, 'rgba(106,62,30,0.7)');
  ctx.restore();
  shape(ctx);
  ink(ctx, 1.3);
  ctx.restore();
};

const straw: Painter = (ctx, w, h) => {
  const sx = w / 32;
  const sy = h / 10;
  ctx.save();
  ctx.scale(sx, sy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const stalk: PathFn = (c) => {
    c.beginPath();
    c.moveTo(3.5, 4.4);
    c.quadraticCurveTo(15, 3, 26, 3.6);
    c.lineTo(29, 3.2);
    c.lineTo(27, 5);
    c.lineTo(29, 6.6);
    c.lineTo(26, 6.4);
    c.quadraticCurveTo(15, 6.2, 3.5, 7.2);
    c.quadraticCurveTo(2.4, 5.8, 3.5, 4.4);
    c.closePath();
  };
  cel(ctx, stalk, pal('#eec65a', 0.38, 0.5), { shadow: [0.8, 1.1], rim: [0.3, 0.4], lw: 1.1 });
  ctx.beginPath();
  ctx.moveTo(12, 3.6);
  ctx.lineTo(12, 6.6);
  ctx.moveTo(21, 3.4);
  ctx.lineTo(21, 6.4);
  ink(ctx, 0.9, 'rgba(150,100,30,0.85)');
  ctx.beginPath();
  ctx.moveTo(5, 4.6);
  ctx.quadraticCurveTo(15, 3.8, 25, 4.2);
  ink(ctx, 0.6, 'rgba(255,248,210,0.9)');
  ctx.restore();
};

const pumpkinBit: Painter = (ctx, w, h) => {
  const sx = w / 20;
  const sy = h / 18;
  ctx.save();
  ctx.scale(sx, sy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const chunk: PathFn = (c) => {
    c.beginPath();
    c.moveTo(3.3, 7.5);
    c.quadraticCurveTo(9, 2, 16.8, 5.6);
    c.lineTo(15.8, 11);
    c.lineTo(16.6, 14);
    c.lineTo(11.5, 13.2);
    c.lineTo(8, 15.2);
    c.lineTo(5.6, 12.6);
    c.lineTo(3.2, 12);
    c.closePath();
  };
  cel(ctx, chunk, pal('#ffb24a', 0.3, 0.45), { shadow: [1, 1.4], rim: [0.4, 0.5], noInk: true });
  ctx.save();
  chunk(ctx);
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(1, 11);
  ctx.quadraticCurveTo(9, 5.2, 19, 9.4);
  ctx.lineTo(19, 0);
  ctx.lineTo(1, 0);
  ctx.closePath();
  ctx.fillStyle = '#e46e1c';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1, 11);
  ctx.quadraticCurveTo(9, 5.2, 19, 9.4);
  ink(ctx, 1, 'rgba(120,40,10,0.75)');
  ctx.beginPath();
  ctx.moveTo(8, 3.2);
  ctx.lineTo(9, 6.4);
  ctx.moveTo(13, 3.6);
  ctx.lineTo(13.2, 6.8);
  ink(ctx, 0.8, 'rgba(150,50,10,0.6)');
  ctx.fillStyle = 'rgba(255,240,200,0.8)';
  ellipsePath(6, 4.8, 2, 0.7, -0.5)(ctx);
  ctx.fill();
  ctx.restore();
  const seed: PathFn = (c) => {
    c.beginPath();
    c.moveTo(7.2, 13.4);
    c.quadraticCurveTo(8.6, 10.4, 11, 10.6);
    c.quadraticCurveTo(10.6, 13, 7.2, 13.4);
    c.closePath();
  };
  cel(
    ctx,
    seed,
    { base: '#fff0c8', shadow: '#e2c48c', light: '#ffffff' },
    { shadow: [0.4, 0.5], rim: [0.2, 0.2], lw: 0.7 },
  );
  chunk(ctx);
  ink(ctx, 1.3);
  ctx.restore();
};

const shard: Painter = (ctx, w, h) => {
  const sx = w / 20;
  const sy = h / 24;
  const shape = poly(
    [
      [4, 3.4],
      [15.2, 2.8],
      [17.4, 12.5],
      [10.2, 21.4],
      [3, 14],
    ],
    sx,
    sy,
  );
  ctx.save();
  ctx.lineJoin = 'round';
  shape(ctx);
  ink(ctx, 1.8, 'rgba(70,96,130,0.4)');
  const g = ctx.createLinearGradient(3 * sx, 3 * sy, 17 * sx, 21 * sy);
  g.addColorStop(0, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.45, 'rgba(232,240,250,0.5)');
  g.addColorStop(1, 'rgba(200,214,236,0.65)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  shape(ctx);
  ctx.clip();
  poly(
    [
      [15.2, 2.8],
      [17.4, 12.5],
      [9, 13],
    ],
    sx,
    sy,
  )(ctx);
  ctx.fillStyle = 'rgba(190,206,230,0.45)';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(6 * sx, 6 * sy);
  ctx.lineTo(5 * sx, 12 * sy);
  ink(ctx, 1.4, 'rgba(255,255,255,0.95)');
  ctx.restore();
  shape(ctx);
  ink(ctx, 0.9, 'rgba(255,255,255,0.95)');
  ctx.restore();
};

const bubble: Painter = (ctx, w, h) => {
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) / 2 - 3;
  const g = ctx.createRadialGradient(cx, cy, r * 0.3, cx, cy, r);
  g.addColorStop(0, 'rgba(255,255,255,0.04)');
  g.addColorStop(0.75, 'rgba(255,255,255,0.14)');
  g.addColorStop(1, 'rgba(255,255,255,0.42)');
  ellipsePath(cx, cy, r, r)(ctx);
  ctx.fillStyle = g;
  ctx.fill();
  ink(ctx, 0.8, 'rgba(110,140,180,0.35)');
  ellipsePath(cx, cy, r - 0.7, r - 0.7)(ctx);
  ink(ctx, 1.1, 'rgba(255,255,255,0.85)');
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.66, Math.PI * 1.08, Math.PI * 1.42);
  ink(ctx, 1.7, '#ffffff');
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ellipsePath(cx + r * 0.42, cy + r * 0.45, r * 0.1, r * 0.1)(ctx);
  ctx.fill();
};

const PAINTERS: Record<ParticleTextureId, Painter> = {
  feather: (ctx, w, h) => feather(ctx, w, h, true),
  featherSmall: (ctx, w, h) => feather(ctx, w, h, false),
  smoke,
  spark,
  star,
  droplet,
  ring,
  leaf,
  confetti,
  rainStreak,
  dust,
  glow,
  coin,
  spore,
  shell,
  muzzleFlash,
  hitmarker,
  woodChip,
  straw,
  pumpkinBit,
  shard,
  bubble,
  moth,
  lightning,
};

export function paintParticle(ctx: Ctx2D, id: ParticleTextureId, w: number, h: number): void {
  ctx.save();
  PAINTERS[id](ctx, w, h);
  ctx.restore();
}
