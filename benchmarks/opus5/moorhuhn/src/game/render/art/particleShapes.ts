/**
 * The more involved particle painters (feather, coin, shell, muzzle flash, moth, lightning).
 * All painters draw inside a w x h cell with a top-left origin and keep a 2px margin.
 */
import type { Ctx2D } from './contracts';
import type { PathFn } from './creatures/kit';
import { INK, cel, ellipsePath, ink, leafPath, pal, rng } from './creatures/kit';

/** Soft, tint-friendly edge colour for white particles. */
export const SOFT_EDGE = 'rgba(92,78,104,0.6)';

/* ------------------------------------------------------------------ feather */

export function feather(ctx: Ctx2D, w: number, h: number, detail: boolean): void {
  const L = Math.min(w, h) * 1.06 - (detail ? 0 : 1.6);
  const W = L * 0.16;
  const rot = -Math.PI / 4 - 0.05;
  // light direction (screen up-left) expressed in the rotated frame
  const lx = -Math.cos(-rot) + Math.sin(-rot);
  const ly = -Math.sin(-rot) - Math.cos(-rot);
  const cy = (x: number): number => -0.075 * L * (1 - ((2 * x) / L) * ((2 * x) / L));
  const tri = (u: number): number => Math.max(0, 1 - Math.abs(u));
  const N = 40;
  const x0 = -0.34 * L;
  const x1 = 0.5 * L;
  const top: Array<[number, number]> = [];
  const bot: Array<[number, number]> = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const x = x0 + (x1 - x0) * t;
    let tw = W * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), 0.75);
    let bw = W * 0.8 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.82)), 0.75);
    tw *= 1 - 0.5 * tri((t - 0.6) / 0.06);
    bw *= 1 - 0.45 * tri((t - 0.42) / 0.06);
    if (detail) bw *= 1 - 0.4 * tri((t - 0.74) / 0.05);
    top.push([x, cy(x) - tw]);
    bot.push([x, cy(x) + bw]);
  }
  const vane =
    (dx: number, dy: number): PathFn =>
    (c) => {
      c.beginPath();
      top.forEach(([x, y], i) => (i === 0 ? c.moveTo(x + dx, y + dy) : c.lineTo(x + dx, y + dy)));
      for (let i = bot.length - 1; i >= 0; i--) {
        const [x, y] = bot[i] as [number, number];
        c.lineTo(x + dx, y + dy);
      }
      c.closePath();
    };
  const s = L / 48;
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(rot);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // quill (calamus)
  ctx.beginPath();
  ctx.moveTo(-0.5 * L, cy(-0.5 * L) + 0.5);
  ctx.quadraticCurveTo(-0.42 * L, cy(-0.42 * L), x0 + 1, cy(x0));
  ink(ctx, 2.6 * s + 1, SOFT_EDGE);
  ink(ctx, 2.2 * s, '#eeeaf0');
  // vane: shadow, lit body, rim
  vane(0, 0)(ctx);
  ctx.fillStyle = '#d6cfe0';
  ctx.fill();
  ctx.save();
  vane(0, 0)(ctx);
  ctx.clip();
  vane(-lx * 1.6 * s, -ly * 1.6 * s)(ctx);
  ctx.fillStyle = '#fbf9f6';
  ctx.fill();
  // barbs
  ctx.beginPath();
  const barbs = detail ? 9 : 5;
  for (let i = 0; i < barbs; i++) {
    const bx = x0 + (x1 - x0) * ((i + 0.6) / (barbs + 0.6));
    const by = cy(bx);
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + W * 0.5, by - W * 0.35, bx + W * 0.9, by - W * 0.95);
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + W * 0.5, by + W * 0.3, bx + W * 0.85, by + W * 0.8);
  }
  ctx.strokeStyle = 'rgba(150,138,170,0.38)';
  ctx.lineWidth = 0.8 * Math.max(1, s);
  ctx.stroke();
  // soft gloss on the upper vane
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ellipsePath(0.08 * L, cy(0.08 * L) - W * 0.5, L * 0.18, W * 0.22)(ctx);
  ctx.fill();
  ctx.restore();
  // downy fluff at the vane base
  if (detail) {
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const fx = x0 + 2 + i * 1.8;
      ctx.moveTo(fx, cy(fx));
      ctx.quadraticCurveTo(fx - 2, cy(fx) + 3 + i, fx - 4.5 + i, cy(fx) + 5 + i * 0.5);
      ctx.moveTo(fx, cy(fx));
      ctx.quadraticCurveTo(fx - 2, cy(fx) - 3 - i, fx - 4 + i, cy(fx) - 5.5 + i * 0.5);
    }
    ink(ctx, 0.9, 'rgba(190,178,200,0.8)');
  }
  vane(0, 0)(ctx);
  ink(ctx, Math.max(0.9, 1.1 * s), SOFT_EDGE);
  // rachis
  ctx.beginPath();
  ctx.moveTo(x0 - 1, cy(x0));
  for (let x = x0; x <= x1 * 0.92; x += 2) ctx.lineTo(x, cy(x));
  ink(ctx, 1.3 * s, '#b4a9bf');
  ctx.restore();
}

/* --------------------------------------------------------------------- coin */

export function coin(ctx: Ctx2D, w: number, h: number): void {
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) / 2 - 3;
  const s = r / 13;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  cel(ctx, ellipsePath(cx, cy, r, r), pal('#eaa92c', 0.34, 0.5), {
    shadow: [2 * s, 2.4 * s],
    rim: [0.8, 0.8],
    lw: 1.6,
  });
  const fr = r * 0.74;
  // recessed face: dark bevel top-left, light bevel bottom-right
  ellipsePath(cx, cy, fr, fr)(ctx);
  ctx.fillStyle = '#f6c643';
  ctx.fill();
  ctx.save();
  ctx.translate(-0.7, -0.7);
  ellipsePath(cx, cy, fr, fr)(ctx);
  ink(ctx, 1.2 * s, '#b0701a');
  ctx.translate(1.4, 1.4);
  ellipsePath(cx, cy, fr, fr)(ctx);
  ink(ctx, 0.9 * s, '#ffe9a0');
  ctx.restore();
  // embossed feather emblem
  const fx0 = cx - fr * 0.55;
  const fy0 = cy + fr * 0.6;
  const fx1 = cx + fr * 0.6;
  const fy1 = cy - fr * 0.62;
  ctx.save();
  ctx.translate(0.9, 0.9);
  leafPath(fx0, fy0, fx1, fy1, 4.4 * s, 0.55)(ctx);
  ctx.fillStyle = '#9a5e12';
  ctx.fill();
  ctx.restore();
  leafPath(fx0, fy0, fx1, fy1, 4.4 * s, 0.55)(ctx);
  ctx.fillStyle = '#ffe58a';
  ctx.fill();
  ink(ctx, 0.8 * s, 'rgba(154,94,18,0.9)');
  ctx.beginPath();
  ctx.moveTo(fx0 - 1.5 * s, fy0 + 1.5 * s);
  ctx.lineTo(fx1 - 1, fy1 + 1);
  ink(ctx, 1 * s, '#a86a14');
  ctx.beginPath();
  for (let i = 1; i < 4; i++) {
    const t = i / 4.2;
    const px = fx0 + (fx1 - fx0) * t;
    const py = fy0 + (fy1 - fy0) * t;
    ctx.moveTo(px, py);
    ctx.lineTo(px + 2.4 * s, py + 0.6 * s);
  }
  ink(ctx, 0.7 * s, 'rgba(168,106,20,0.8)');
  // glint
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ellipsePath(cx - r * 0.5, cy - r * 0.48, r * 0.22, r * 0.1, -0.8)(ctx);
  ctx.fill();
  sparkle(ctx, cx + r * 0.52, cy - r * 0.55, 2.6 * s, '#ffffff');
  ctx.restore();
}

export function sparkle(ctx: Ctx2D, x: number, y: number, s: number, color: string): void {
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.quadraticCurveTo(x + s * 0.16, y - s * 0.16, x + s, y);
  ctx.quadraticCurveTo(x + s * 0.16, y + s * 0.16, x, y + s);
  ctx.quadraticCurveTo(x - s * 0.16, y + s * 0.16, x - s, y);
  ctx.quadraticCurveTo(x - s * 0.16, y - s * 0.16, x, y - s);
  ctx.fillStyle = color;
  ctx.fill();
}

/* -------------------------------------------------------------------- shell */

const rr =
  (x: number, y: number, w: number, h: number, r: number): PathFn =>
  (c) => {
    const k = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + k, y);
    c.arcTo(x + w, y, x + w, y + h, k);
    c.arcTo(x + w, y + h, x, y + h, k);
    c.arcTo(x, y + h, x, y, k);
    c.arcTo(x, y, x + w, y, k);
    c.closePath();
  };

export function shell(ctx: Ctx2D, w: number, h: number): void {
  const sx = w / 40;
  const sy = h / 18;
  ctx.save();
  ctx.scale(sx, sy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const hull = rr(12, 4, 25, 10, 3);
  cel(ctx, hull, pal('#d63a2c', 0.36, 0.4), { shadow: [1.4, 2.2], rim: [0.7, 0.8], lw: 1.5 });
  ctx.save();
  hull(ctx);
  ctx.clip();
  ctx.beginPath();
  for (let x = 16; x < 36; x += 3.2) {
    ctx.moveTo(x, 4.5);
    ctx.lineTo(x, 13.5);
  }
  ink(ctx, 0.7, 'rgba(110,20,30,0.35)');
  // crimp
  ctx.beginPath();
  ctx.moveTo(33.5, 5);
  ctx.lineTo(36.5, 9);
  ctx.lineTo(33.5, 13);
  ink(ctx, 0.9, 'rgba(90,16,24,0.7)');
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(13, 5.6, 20, 1.5);
  ctx.restore();
  hull(ctx);
  ink(ctx, 1.5);
  const head = rr(3.4, 3.2, 10.6, 11.6, 1.8);
  cel(ctx, head, pal('#e3ac44', 0.34, 0.55), { shadow: [1.2, 1.8], rim: [0.6, 0.6], lw: 1.5 });
  ctx.beginPath();
  ctx.moveTo(6.8, 4);
  ctx.lineTo(6.8, 14);
  ink(ctx, 1, 'rgba(120,76,20,0.8)');
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(8.2, 5.2, 4.2, 1.2);
  ctx.restore();
}

/* -------------------------------------------------------------- muzzle flash */

const SPIKES: ReadonlyArray<readonly [number, number]> = [
  [-1.38, 0.22],
  [-1.02, 0.4],
  [-0.64, 0.58],
  [-0.3, 0.76],
  [0, 1],
  [0.32, 0.72],
  [0.66, 0.55],
  [1.04, 0.38],
  [1.38, 0.2],
];

function flamePath(
  cx: number,
  cy: number,
  len: number,
  back: number,
  squash: number,
  twist: number,
  valley: number,
): PathFn {
  return (c) => {
    const pt = (a: number, r: number): [number, number] => [
      cx + Math.cos(a) * r,
      cy + Math.sin(a) * r * squash,
    ];
    c.beginPath();
    const [sx, sy] = pt(-Math.PI / 2, back);
    c.moveTo(sx, sy);
    let prevA = -Math.PI / 2;
    let prevR = back;
    SPIKES.forEach(([a0, f], i) => {
      const a = a0 + (i % 2 === 0 ? twist : -twist);
      const r = len * f;
      const va = (prevA + a) / 2;
      const vr = Math.max(back, Math.min(prevR, r) * valley);
      const [vx, vy] = pt(va, vr);
      c.lineTo(vx, vy);
      const [qx, qy] = pt(a - 0.16, r * 0.78);
      const [tx, ty] = pt(a, r);
      c.quadraticCurveTo(qx, qy, tx, ty);
      prevA = a;
      prevR = r;
    });
    const endA = Math.PI / 2;
    const [vx, vy] = pt((prevA + endA) / 2, Math.max(back, prevR * valley));
    c.lineTo(vx, vy);
    c.lineTo(...pt(endA, back));
    c.ellipse(cx, cy, back, back * squash, 0, Math.PI / 2, (Math.PI * 3) / 2, false);
    c.closePath();
  };
}

export function muzzleFlash(ctx: Ctx2D, w: number, h: number): void {
  const cx = w * 0.14;
  const cy = h / 2;
  const len = w - cx - 4;
  const squash = Math.min(1, (h / 2 - 3) / (len * 0.58 * Math.sin(1.02) + 1));
  ctx.save();
  ctx.lineJoin = 'round';
  // warm glow
  const g = ctx.createRadialGradient(cx + len * 0.25, cy, 0, cx + len * 0.25, cy, h * 0.46);
  g.addColorStop(0, 'rgba(255,196,80,0.55)');
  g.addColorStop(0.6, 'rgba(255,150,50,0.2)');
  g.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const back = Math.min(cx - 3, h * 0.12);
  const outer = flamePath(cx, cy, len, back, squash, 0, 0.56);
  outer(ctx);
  ctx.fillStyle = '#ff8f26';
  ctx.fill();
  ink(ctx, 1.6, '#e4541c');
  const mid = flamePath(cx, cy, len * 0.76, back * 0.9, squash * 0.92, 0.1, 0.6);
  mid(ctx);
  ctx.fillStyle = '#ffd140';
  ctx.fill();
  const inner = flamePath(cx, cy, len * 0.5, back * 0.8, squash * 0.85, -0.08, 0.62);
  inner(ctx);
  ctx.fillStyle = '#fff4b8';
  ctx.fill();
  const core = ctx.createRadialGradient(cx + 6, cy, 0, cx + 6, cy, back * 1.9);
  core.addColorStop(0, 'rgba(255,255,255,1)');
  core.addColorStop(0.6, 'rgba(255,255,240,0.9)');
  core.addColorStop(1, 'rgba(255,250,220,0)');
  ctx.fillStyle = core;
  ellipsePath(cx + 6, cy, back * 1.9, back * 1.9 * squash)(ctx);
  ctx.fill();
  // flying sparks
  const sparks: ReadonlyArray<readonly [number, number, number]> = [
    [0.55, -0.26, 3],
    [0.72, 0.2, 2.6],
    [0.4, 0.3, 2.2],
    [0.86, -0.08, 2],
  ];
  for (const [fx, fy, sz] of sparks) sparkle(ctx, cx + len * fx, cy + h * fy, sz * (w / 128), '#fffbe8');
  ctx.restore();
}

/* --------------------------------------------------------------------- moth */

export function moth(ctx: Ctx2D, w: number, h: number): void {
  ctx.save();
  ctx.scale(w / 24, h / 20);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const wingPal = pal('#efe4cc', 0.3, 0.5);
  const hind =
    (m: number): PathFn =>
    (c) => {
      c.beginPath();
      c.moveTo(12, 11);
      c.bezierCurveTo(12 + m * 3, 12, 12 + m * 8.2, 12.6, 12 + m * 7.2, 15.8);
      c.bezierCurveTo(12 + m * 5.8, 17.6, 12 + m * 2, 16.6, 12, 13.5);
      c.closePath();
    };
  const fore =
    (m: number): PathFn =>
    (c) => {
      c.beginPath();
      c.moveTo(12, 8);
      c.bezierCurveTo(12 + m * 3, 4, 12 + m * 9, 3.2, 12 + m * 9.2, 6.2);
      c.bezierCurveTo(12 + m * 9.4, 9.5, 12 + m * 6, 12.5, 12, 11.5);
      c.closePath();
    };
  for (const m of [-1, 1]) cel(ctx, hind(m), wingPal, { shadow: [0.8, 1], rim: [0.4, 0.4], lw: 1.1 });
  for (const m of [-1, 1]) {
    cel(ctx, fore(m), wingPal, { shadow: [0.9, 1.1], rim: [0.4, 0.4], lw: 1.1 });
    ctx.fillStyle = 'rgba(150,112,80,0.55)';
    ellipsePath(12 + m * 6.4, 6.6, 1.6, 1.3)(ctx);
    ctx.fill();
    ctx.fillStyle = 'rgba(150,112,80,0.35)';
    ellipsePath(12 + m * 5, 15, 1.1, 1)(ctx);
    ctx.fill();
  }
  cel(ctx, ellipsePath(12, 11, 1.9, 5.2), pal('#6a5240', 0.3, 0.35), {
    shadow: [0.5, 0.8],
    rim: [0.3, 0.3],
    lw: 1,
  });
  ctx.beginPath();
  ctx.moveTo(11.4, 6.2);
  ctx.quadraticCurveTo(10.5, 3.6, 8.4, 3);
  ctx.moveTo(12.6, 6.2);
  ctx.quadraticCurveTo(13.5, 3.6, 15.6, 3);
  ink(ctx, 0.8, INK);
  ctx.restore();
}

/* ---------------------------------------------------------------- lightning */

export function lightning(ctx: Ctx2D, w: number, h: number): void {
  const rand = rng('particle-lightning');
  const n = 9;
  const top = 10;
  const bottom = h - 10;
  const cx = w / 2;
  const amp = w * 0.24;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const side = i === 0 ? -0.4 : i % 2 === 0 ? -1 : 1;
    const x = cx + side * amp * (0.55 + rand() * 0.45);
    const y = top + (bottom - top) * t + (i > 0 && i < n ? (rand() - 0.5) * 10 : 0);
    pts.push([x, y]);
  }
  const [bx, by] = pts[3] as [number, number];
  const branch: Array<[number, number]> = [
    [bx, by],
    [bx + 12, by + 14],
    [bx + 7, by + 20],
    [bx + 17, by + 36],
  ];
  const line = (list: ReadonlyArray<[number, number]>): void => {
    ctx.beginPath();
    list.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  };
  /** Stroke segment by segment so the bolt tapers from `w0` to `w1`. */
  const taper = (list: ReadonlyArray<[number, number]>, w0: number, w1: number, color: string): void => {
    ctx.strokeStyle = color;
    for (let i = 1; i < list.length; i++) {
      const [ax, ay] = list[i - 1] as [number, number];
      const [qx, qy] = list[i] as [number, number];
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(qx, qy);
      ctx.lineWidth = w0 + (w1 - w0) * ((i - 0.5) / (list.length - 1));
      ctx.stroke();
    }
  };
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // soft halo
  line(pts);
  ink(ctx, 16, 'rgba(255,255,255,0.1)');
  line(branch);
  ink(ctx, 9, 'rgba(255,255,255,0.1)');
  // bolt body (lavender-white rim, white core) for volume under tint
  taper(branch, 5, 1.6, '#dfe6f6');
  taper(pts, 11, 3, '#dfe6f6');
  taper(branch, 3, 0.8, '#ffffff');
  taper(pts, 7.5, 1.6, '#ffffff');
  ctx.restore();
}

export { rr as roundRectPath };
