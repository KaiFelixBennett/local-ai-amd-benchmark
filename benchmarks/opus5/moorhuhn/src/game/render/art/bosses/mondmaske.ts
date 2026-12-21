/**
 * Mondmaske – the masked night owl: a tall plum-indigo owl behind an engraved silver moon mask
 * with glowing violet eyes, a golden crescent crown and cape-like wings strewn with stars.
 * variant 1: the mask is cracked and chipped, revealing a very surprised owl eye underneath.
 */
import type { BossFrameRequest, Ctx2D } from '../contracts';
import type { Pal, PathFn, Pt } from '../creatures/kit';
import {
  TAU,
  beak,
  brow,
  cel,
  celUnion,
  ellipsePath,
  eye,
  featherMarks,
  flight,
  foot,
  gloss,
  ink,
  leafPath,
  looseFeather,
  pal,
  puffTufts,
  rgba,
  rng,
  star,
  wingAngle,
  INK,
} from '../creatures/kit';

import { BLW, DLW, clang, crack, crescentPath, sparkle, spline, squintEye } from './bossKit';

const BODY = pal('#4d3d92', 0.36, 0.42);
const BODY_DARK = pal('#382c74', 0.32, 0.36);
const BELLY = pal('#a99fd8', 0.3, 0.45);
const CAPE = pal('#30296e', 0.34, 0.4);
const CAPE_FAR = pal('#241f55', 0.3, 0.32);
const LINING = '#7b46bd';
const MASK = pal('#dde2ee', 0.36, 0.6);
const MASK_DARK = pal('#a3abc4', 0.34, 0.4);
const GOLD = pal('#e9b949', 0.34, 0.5);
const GLOW = '#c07cff';
const HOLE = '#150c2c';

interface State {
  frame: number;
  variant: number;
  hurt: boolean;
  t: number;
  phase: number;
  bob: number;
  sq: number;
  nearA: number;
  farA: number;
  jolt: number;
  spread: number;
}

const bodyPath = (s: State): PathFn => {
  const k = 1 + s.sq;
  const j = 1 - s.sq;
  return spline(
    [
      [0, -98 * j],
      [72 * k, -82 * j],
      [104 * k, -12],
      [100 * k, 70],
      [54 * k, 116],
      [-54 * k, 116],
      [-100 * k, 70],
      [-104 * k, -12],
      [-72 * k, -82 * j],
    ].map(([x, y]) => [x as number, (y as number) + 10 + s.bob] as Pt),
  );
};

/** Scalloped cape wing between shoulder, tip and hip anchor, dotted with stars. */
function cape(ctx: Ctx2D, s: State, root: Pt, tip: Pt, back: Pt, p: Pal, seed: number, lw: number): void {
  const [rx, ry] = root;
  const [tx, ty] = tip;
  const [bx, by] = back;
  const lobes = 5;
  // outward normal of trailing edge (away from root)
  const ex = bx - tx;
  const ey = by - ty;
  const ed = Math.hypot(ex, ey) || 1;
  let nx = -ey / ed;
  let ny = ex / ed;
  if (nx * (rx - tx) + ny * (ry - ty) > 0) {
    nx = -nx;
    ny = -ny;
  }
  const lx = tx - rx;
  const ly = ty - ry;
  const ld = Math.hypot(lx, ly) || 1;
  let lnx = -ly / ld;
  let lny = lx / ld;
  if (lnx * (bx - rx) + lny * (by - ry) > 0) {
    lnx = -lnx;
    lny = -lny;
  }
  const pts: Pt[] = [];
  for (let i = 0; i <= lobes; i++) {
    const u = i / lobes;
    const bow = Math.sin(u * Math.PI) * ed * 0.12;
    pts.push([tx + ex * u + nx * bow, ty + ey * u + ny * bow]);
  }
  const scallop = (c: Ctx2D): void => {
    for (let i = 0; i < lobes; i++) {
      const [ax, ay] = pts[i] as Pt;
      const [qx, qy] = pts[i + 1] as Pt;
      const sz = ed * 0.07 * (1.15 - (i / lobes) * 0.4);
      c.bezierCurveTo(ax + nx * sz * 1.4, ay + ny * sz * 1.4, qx + nx * sz * 1.4, qy + ny * sz * 1.4, qx, qy);
    }
  };
  const path: PathFn = (c) => {
    c.beginPath();
    c.moveTo(rx, ry);
    c.quadraticCurveTo(rx + lx * 0.5 + lnx * ld * 0.16, ry + ly * 0.5 + lny * ld * 0.16, tx, ty);
    scallop(c);
    c.quadraticCurveTo((bx + rx) / 2 - nx * 10, (by + ry) / 2 - ny * 10, rx, ry);
    c.closePath();
  };
  cel(ctx, path, p, { shadow: [8, 9], rim: [3, 3], noInk: true });
  ctx.save();
  path(ctx);
  ctx.clip();
  // violet lining peeking along the scalloped hem
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  scallop(ctx);
  ink(ctx, 30, LINING);
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  scallop(ctx);
  ink(ctx, 12, rgba('#b58cf0', 0.8));
  // feather fold lines
  ctx.beginPath();
  for (let i = 1; i < lobes; i++) {
    const [px, py] = pts[i] as Pt;
    ctx.moveTo(px, py);
    ctx.lineTo(px + (rx - px) * 0.45, py + (ry - py) * 0.45);
  }
  ink(ctx, 2.2, rgba(INK, 0.5));
  // constellation stars
  const r = rng('mondmaske-stars', seed);
  const stars: Pt[] = [];
  for (let i = 0; i < 16; i++) {
    let u = r();
    let v = r();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    u = 0.12 + u * 0.72;
    v = 0.08 + v * 0.62;
    const x = rx + lx * u + (bx - rx) * v;
    const y = ry + ly * u + (by - ry) * v;
    stars.push([x, y]);
    const tw = 0.7 + 0.3 * Math.sin(s.phase * TAU * 2 + i * 1.9);
    if (i % 3 === 0) sparkle(ctx, x, y, (5 + r() * 3) * tw, '#ffd96a', r());
    else if (i % 3 === 1) sparkle(ctx, x, y, (3.5 + r() * 2) * tw, '#e6ecff', r());
    else {
      ctx.fillStyle = rgba('#e6ecff', 0.8);
      ellipsePath(x, y, 1.8, 1.8)(ctx);
      ctx.fill();
    }
  }
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const [x, y] = stars[i * 3] as Pt;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ink(ctx, 1.2, rgba('#ffe7a0', 0.45));
  ctx.restore();
  path(ctx);
  ink(ctx, lw);
}

const CHIP: readonly Pt[] = [
  [44, -72],
  [60, -66],
  [76, -78],
  [96, -58],
  [90, -36],
  [96, -24],
  [70, -24],
  [58, -40],
  [42, -50],
];

const maskDisc = ellipsePath(22, -38, 64, 68, 0.05);

function maskClipExcludingChip(ctx: Ctx2D): void {
  ctx.beginPath();
  ctx.rect(-400, -400, 800, 800);
  CHIP.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.clip('evenodd');
}

function glowEye(
  ctx: Ctx2D,
  s: State,
  x: number,
  y: number,
  w: number,
  h: number,
  rot: number,
  dir: 1 | -1,
): void {
  const hole: PathFn = (c) => {
    c.beginPath();
    c.ellipse(x, y, w, h, rot, 0, TAU);
  };
  const halo = ctx.createRadialGradient(x, y, 0, x, y, w * 2.2);
  halo.addColorStop(0, rgba(GLOW, 0.55));
  halo.addColorStop(1, rgba(GLOW, 0));
  ctx.fillStyle = halo;
  ellipsePath(x, y, w * 2.2, w * 2.2)(ctx);
  ctx.fill();
  hole(ctx);
  ctx.fillStyle = HOLE;
  ctx.fill();
  if (s.hurt) {
    squintEye(ctx, x, y, h * 1.4, dir, 3.6, '#f1dcff');
  } else {
    ctx.save();
    hole(ctx);
    ctx.clip();
    const pulse = 0.85 + 0.15 * Math.sin(s.phase * TAU);
    const g = ctx.createRadialGradient(x + w * 0.2, y, 0, x + w * 0.2, y, w * 0.95 * pulse);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, '#e8c9ff');
    g.addColorStop(0.7, GLOW);
    g.addColorStop(1, rgba(GLOW, 0));
    ctx.fillStyle = g;
    ellipsePath(x + w * 0.2, y, w, h * 1.2)(ctx);
    ctx.fill();
    ctx.restore();
  }
  hole(ctx);
  ink(ctx, 3);
}

function mask(ctx: Ctx2D, s: State): void {
  const cracked = s.variant === 1;
  // golden crescent crown behind the mask
  cel(ctx, crescentPath(20, -104, 46, 40, 22, -0.12), GOLD, { shadow: [5, 6], rim: [2, 2], lw: DLW + 0.4 });
  star(ctx, 16, -134, 9, 0.1, '#fff0a0', 2.6);
  if (cracked) {
    // the owl face under the missing chip
    cel(ctx, maskDisc, BODY, { shadow: [6, 6], rim: [2, 2], noInk: true });
    ctx.save();
    maskDisc(ctx);
    ctx.clip();
    if (s.hurt) squintEye(ctx, 72, -48, 14, -1, 4.5);
    else {
      eye(ctx, 72, -48, { r: 17, look: [0.1, -0.15], pupil: 0.24, iris: '#ffc53a', lw: 3 });
      brow(ctx, 72, -70, 22, -0.1, 4, 0.5);
    }
    ctx.restore();
    ctx.save();
    maskClipExcludingChip(ctx);
  }
  const lit = ellipsePath(44, -42, 58, 66, 0.05);
  cel(ctx, maskDisc, MASK_DARK, { shadow: [8, 9], rim: [2.5, 2.5], noInk: true });
  ctx.save();
  maskDisc(ctx);
  ctx.clip();
  cel(ctx, lit, MASK, { shadow: [10, 10], rim: [3, 3], noInk: true });
  // craters on the shadow side
  for (const [cx, cy, cr] of [
    [-24, -58, 7],
    [-30, -24, 5],
    [-16, 2, 8],
    [-8, -86, 4],
  ] as const) {
    ctx.fillStyle = MASK_DARK.shadow;
    ellipsePath(cx, cy, cr, cr * 0.8)(ctx);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, cy, cr, cr * 0.8, 0, 0.2, Math.PI * 0.9);
    ink(ctx, 1.6, rgba('#ffffff', 0.7));
  }
  // terminator filigree
  ctx.save();
  ctx.setLineDash([2, 6]);
  lit(ctx);
  ink(ctx, 3, GOLD.base);
  ctx.restore();
  gloss(ctx, 40, -90, 20, 7, -0.4, 0.6);
  // engraved brows, nose ridge and cheek swirls
  const engrave = (fn: PathFn): void => {
    ctx.save();
    ctx.translate(1.2, 1.4);
    fn(ctx);
    ink(ctx, 2.4, rgba('#ffffff', 0.8));
    ctx.restore();
    fn(ctx);
    ink(ctx, 2.4, rgba(MASK_DARK.shadow, 1));
  };
  engrave((c) => {
    c.beginPath();
    c.moveTo(-8, -64);
    c.quadraticCurveTo(14, -74, 36, -60);
    c.moveTo(50, -64);
    c.quadraticCurveTo(66, -72, 82, -62);
    c.moveTo(42, -58);
    c.quadraticCurveTo(46, -38, 54, -24);
  });
  engrave((c) => {
    c.beginPath();
    c.moveTo(74, -4);
    c.arc(66, -4, 8, 0, Math.PI * 1.5);
    c.arc(66, -8, 4, Math.PI * 1.5, Math.PI * 3);
    c.moveTo(8, -16);
    c.quadraticCurveTo(20, -8, 30, -14);
  });
  star(ctx, 44, -84, 6, 0, '#b98cff', 2);
  ctx.restore();
  maskDisc(ctx);
  ink(ctx, BLW);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(22, -38, 57, 61, 0.05, 0, TAU);
  ink(ctx, 2.6, rgba(GOLD.base, 0.9));
  ctx.restore();
  glowEye(ctx, s, 12, -46, 20, 11, -0.18, 1);
  if (!cracked) glowEye(ctx, s, 66, -46, 14, 9, 0.2, -1);
  if (cracked) {
    ctx.restore();
    // chip edge thickness + cracks
    ctx.beginPath();
    CHIP.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.save();
    maskDisc(ctx);
    ctx.clip();
    ctx.beginPath();
    CHIP.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ink(ctx, 7, MASK_DARK.shadow);
    ink(ctx, 3);
    ctx.restore();
    crack(
      ctx,
      [
        [44, -72],
        [30, -84],
        [36, -94],
        [22, -104],
      ],
      3,
    );
    crack(
      ctx,
      [
        [42, -50],
        [24, -30],
        [30, -16],
        [16, 0],
      ],
      3,
    );
  }
  beak(ctx, 58, -14, {
    len: 22,
    h: 18,
    pal: pal('#c9a24a', 0.3, 0.5),
    open: s.hurt ? 0.35 : 0,
    hook: 0.6,
    angle: 0.75,
    lw: 3,
  });
}

function chestPattern(ctx: Ctx2D, s: State, body: PathFn): void {
  ctx.save();
  body(ctx);
  ctx.clip();
  cel(ctx, ellipsePath(10, 62 + s.bob, 74, 70), BELLY, { shadow: [9, 9], rim: [2.5, 2.5], noInk: true });
  ctx.beginPath();
  for (let row = 0; row < 7; row++) {
    const y = 24 + row * 14 + s.bob;
    for (let col = -4; col <= 5; col++) {
      const x = col * 17 + (row % 2) * 8.5 + 6;
      ctx.moveTo(x - 5, y - 3);
      ctx.quadraticCurveTo(x, y + 5, x + 5, y - 3);
    }
  }
  ink(ctx, 2.2, rgba(BODY_DARK.shadow, 0.55));
  ctx.restore();
  // fluffy ruff under the mask
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (0.92 - i * 0.12);
    const x = 22 + Math.cos(a) * 64;
    const y = -26 + Math.sin(a) * 48 + s.bob;
    cel(ctx, ellipsePath(x, y, 16, 12, a), BELLY, { shadow: [3, 4], rim: [1, 1], lw: DLW - 0.4 });
  }
}

function draw(ctx: Ctx2D, s: State): void {
  const y = s.bob;
  const r = rng('mondmaske', s.frame, s.variant * 10 + (s.hurt ? 5 : 0));
  const nearRoot: Pt = [-36, -36 + y];
  const farRoot: Pt = [40, -44 + y];
  const nl = 132 * s.spread;
  const fl = 120 * s.spread;
  const farAngle = Math.PI - s.farA;
  cape(
    ctx,
    s,
    farRoot,
    [farRoot[0] + Math.cos(farAngle) * fl, farRoot[1] + Math.sin(farAngle) * fl],
    [66, 84 + y],
    CAPE_FAR,
    2,
    BLW - 0.5,
  );
  // ear tufts
  const sway = Math.sin(s.phase * TAU - 1) * 4 - s.t * 10;
  for (const [x0, y0, x1, y1, w] of [
    [-50, -74, -86 + sway, -140, 17],
    [38, -84, 64 + sway, -150, 18],
  ] as const) {
    cel(ctx, leafPath(x0, y0 + y, x1, y1 + y, w, 0.45), BODY_DARK, {
      shadow: [4, 5],
      rim: [2, 2],
      lw: DLW + 0.4,
    });
    cel(
      ctx,
      leafPath((x0 + x1 * 2) / 3, (y0 + y1 * 2) / 3 + y, x1, y1 + y, w * 0.4, 0.5),
      pal('#c9cfe0', 0.3, 0.5),
      { shadow: [1.5, 2], rim: [0.6, 0.6], lw: 2.4 },
    );
  }
  const fa = s.hurt ? 1.2 : 1.7;
  foot(ctx, -28, 116 + y, fa + 0.15, 16, '#e8b64a', 4.5);
  foot(ctx, 20, 118 + y, fa - 0.1, 16, '#e8b64a', 4.5);
  if (s.hurt) puffTufts(ctx, 0, 10 + y, 102, 106, r, 12, 14 + s.t * 10, BODY, 0, TAU, DLW);
  const body = bodyPath(s);
  celUnion(ctx, body, BODY, { shadow: [16, 16], rim: [4, 4.5], lw: BLW });
  featherMarks(
    ctx,
    body,
    rng('mondmaske', 0, 4),
    22,
    { x: -96, y: -70 + y, w: 60, h: 160 },
    BODY_DARK.shadow,
    7,
    0.5,
  );
  chestPattern(ctx, s, body);
  cape(
    ctx,
    s,
    nearRoot,
    [nearRoot[0] + Math.cos(s.nearA) * nl, nearRoot[1] + Math.sin(s.nearA) * nl],
    [-60, 90 + y],
    CAPE,
    1,
    BLW,
  );
  ctx.save();
  ctx.translate(22, -38 + y);
  ctx.rotate(s.jolt);
  ctx.translate(-22, 38);
  mask(ctx, s);
  ctx.restore();
}

export function paintMondmaske(ctx: Ctx2D, req: BossFrameRequest): void {
  ctx.save();
  const variant = Math.max(0, Math.min(1, req.variant));
  if (req.pose === 'hurt') {
    const t = req.frames > 1 ? req.frame / (req.frames - 1) : 1;
    const s: State = {
      frame: req.frame,
      variant,
      hurt: true,
      t: 1 - t * 0.4,
      phase: 0.3 + t * 0.2,
      bob: -3 * t,
      sq: t === 0 ? 0.03 : -0.02,
      nearA: -2.55 - t * 0.1,
      farA: -2.5 - t * 0.1,
      jolt: t === 0 ? 0.12 : -0.05,
      spread: 1,
    };
    draw(ctx, s);
    const r = rng('mondmaske-hurt', req.frame, variant);
    if (t === 0) clang(ctx, 104, -104, 32, 0.25, DLW);
    else {
      clang(ctx, 112, -110, 22, 0.7, DLW - 0.4);
      sparkle(ctx, 70, -150, 7, '#fff3b0', 0.3, 1.4);
    }
    for (let i = 0; i < 3 + req.frame; i++) {
      const a = Math.PI * (0.55 + i * 0.28) + r() * 0.2;
      looseFeather(
        ctx,
        Math.cos(a) * 140,
        10 + Math.sin(a) * 130,
        18 + r() * 6,
        a + r(),
        i % 2 ? BODY : BELLY,
        2.6,
      );
    }
    if (variant === 1) {
      ctx.save();
      ctx.translate(132 - t * 8, -30 + t * 20);
      ctx.rotate(0.6 + t);
      const shard: PathFn = (c) => {
        c.beginPath();
        c.moveTo(-12, -9);
        c.lineTo(10, -12);
        c.lineTo(4, 2);
        c.lineTo(8, 12);
        c.lineTo(-8, 6);
        c.closePath();
      };
      cel(ctx, shard, MASK, { shadow: [2, 3], rim: [1, 1], lw: 2.8 });
      ctx.restore();
    }
  } else {
    const f = flight(req.frame, req.frames);
    const s: State = {
      frame: req.frame,
      variant,
      hurt: false,
      t: 0,
      phase: f.p,
      bob: f.bob * 1.5,
      sq: f.sq * 0.015,
      nearA: wingAngle(f.down, -2.4, -3.9),
      farA: wingAngle(f.down, -2.4, -3.9),
      jolt: Math.sin(f.p * TAU + 0.5) * 0.03 + (variant === 1 ? 0.05 : 0),
      spread: 1 - Math.sin(f.p * TAU) * 0.04,
    };
    draw(ctx, s);
    for (let i = 0; i < 4; i++) {
      const k = Math.max(0, Math.sin(f.p * TAU + i * 1.7));
      const [sx, sy] = (
        [
          [-160, -120],
          [156, -132],
          [-164, 128],
          [150, 128],
        ] as const
      )[i] as readonly [number, number];
      if (k > 0.05) sparkle(ctx, sx, sy, 3 + k * 6, i % 2 ? '#e6ecff' : '#ffd96a', i);
    }
  }
  ctx.restore();
}
