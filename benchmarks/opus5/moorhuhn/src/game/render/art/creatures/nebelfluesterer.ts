/**
 * Nebelflüsterer – pale lilac, semi-ethereal mist bird. Wispy tail that dissolves into mist
 * curls, sleepy half-closed eyes, soft translucent edges.
 */
import type { CreatureFrameRequest, Ctx2D } from '../contracts';
import type { PathFn } from './kit';
import {
  TAU,
  beak,
  blush,
  cel,
  ellipsePath,
  eye,
  featherMarks,
  flight,
  hitT,
  ink,
  pal,
  rgba,
  rng,
  wing,
  wingAngle,
} from './kit';

const BODY = pal('#bcb6dc', 0.3, 0.55);
const WING = pal('#9d95c8', 0.28, 0.45);
const FAR = pal('#8a82b6', 0.26, 0.4);
const BELLY = pal('#ebe7f7', 0.2, 0.6);
const BEAK = pal('#cfa9c2', 0.28, 0.5);
const SOFT_INK = '#4a3a5e';

/** Soft radial mist blob. */
function mist(ctx: Ctx2D, x: number, y: number, r: number, alpha: number, color = '#efeaff'): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.55, rgba(color, alpha * 0.6));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ellipsePath(x, y, r, r)(ctx);
  ctx.fill();
}

function curl(ctx: Ctx2D, x: number, y: number, r: number, rot: number, alpha: number, lw = 2.2): void {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= 22; i++) {
    const k = i / 22;
    const a = rot + k * TAU * 1.2;
    const rr = r * (1 - k * 0.8);
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ink(ctx, lw, rgba('#f7f4ff', alpha));
  ctx.restore();
}

function wisps(ctx: Ctx2D, y: number, p: number, spread: number): void {
  const tendrils: Array<[number, number, number]> = [
    [-10, -60, 9],
    [2, -68, 8],
    [14, -58, 7],
  ];
  tendrils.forEach(([dy, ex, w], i) => {
    const wave = Math.sin(TAU * p + i * 1.9) * 4;
    const ey = dy * (1.6 + spread) + wave;
    const g = ctx.createLinearGradient(-30, 0, ex, 0);
    g.addColorStop(0, rgba(BODY.base, 0.95));
    g.addColorStop(0.6, rgba(BODY.light, 0.55));
    g.addColorStop(1, rgba('#ffffff', 0));
    const path: PathFn = (c) => {
      c.beginPath();
      c.moveTo(-28, dy * 0.5 - w + y);
      c.bezierCurveTo(-44, dy - w + y - wave, ex + 16, ey - w * 0.4 + y, ex, ey + y);
      c.bezierCurveTo(ex + 18, ey + w * 0.5 + y, -44, dy + w + y + wave, -28, dy * 0.5 + w + y);
      c.closePath();
    };
    path(ctx);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    const gi = ctx.createLinearGradient(-30, 0, ex, 0);
    gi.addColorStop(0, rgba(SOFT_INK, 0.55));
    gi.addColorStop(0.7, rgba(SOFT_INK, 0));
    ctx.strokeStyle = gi;
    ctx.lineWidth = 2.2;
    path(ctx);
    ctx.stroke();
    ctx.restore();
    curl(ctx, ex + 4, ey + y - 3, 6, TAU * p + i, 0.8);
  });
}

interface S {
  frame: number;
  p: number;
  bob: number;
  sq: number;
  nearA: number;
  farA: number;
  bend: number;
  hit: boolean;
  t: number;
}

function draw(ctx: Ctx2D, s: S): void {
  const y = s.bob;
  const fade = s.hit ? 1 - s.t * 0.45 : 1;
  // halo
  ctx.save();
  const halo = ctx.createRadialGradient(4, 0 + y, 20, 4, 0 + y, 66);
  halo.addColorStop(0, rgba('#e6e0ff', 0.35));
  halo.addColorStop(1, rgba('#e6e0ff', 0));
  ctx.fillStyle = halo;
  ellipsePath(4, y, 66, 58)(ctx);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.globalAlpha *= fade;
  wisps(ctx, y, s.p, s.hit ? s.t : 0);
  ctx.save();
  ctx.globalAlpha *= 0.8;
  wing(ctx, {
    root: [10, -12 + y],
    len: 42,
    chord: 30,
    angle: s.farA,
    pal: FAR,
    feathers: 5,
    bend: s.bend,
    lw: 2.6,
    scallop: 1.2,
    bulge: 0.25,
  });
  ctx.restore();
  const body: PathFn = (c) => {
    c.beginPath();
    c.ellipse(0, 4 + y, 42 * (1 + s.sq), 34 * (1 - s.sq), 0, 0, TAU);
    c.moveTo(46, -14 + y);
    c.arc(24, -14 + y, 22, 0, TAU);
  };
  body(ctx);
  ink(ctx, 5.5, rgba(SOFT_INK, 0.75));
  cel(ctx, body, BODY, { shadow: [6, 7], rim: [2.2, 2.6], noInk: true });
  ctx.save();
  body(ctx);
  ctx.clip();
  cel(ctx, ellipsePath(14, 18 + y, 28, 20, -0.2), BELLY, { shadow: [4, 4], rim: [1, 1], noInk: true });
  // soft inner mist glow at the rim
  const rim = ctx.createRadialGradient(4, 4 + y, 26, 4, 4 + y, 52);
  rim.addColorStop(0, rgba('#ffffff', 0));
  rim.addColorStop(1, rgba('#ffffff', 0.45));
  ctx.fillStyle = rim;
  ctx.fillRect(-60, -50 + y, 120, 100);
  ctx.restore();
  featherMarks(
    ctx,
    body,
    rng('nebelfluesterer', 0, 2),
    10,
    { x: -36, y: -20 + y, w: 50, h: 40 },
    '#8a80b8',
    4,
    0.45,
  );
  // wispy head curl
  curl(ctx, 16, -44 + y + s.sq * 10, 7, 2.2 + TAU * s.p * 0.25, 0.95, 3.2);
  ctx.beginPath();
  ctx.moveTo(20, -35 + y);
  ctx.quadraticCurveTo(14, -40 + y, 16, -44 + y + s.sq * 10);
  ink(ctx, 3, rgba('#f7f4ff', 0.95));
  // face
  blush(ctx, 40, -4 + y, 6, 3.5, 0.35);
  if (s.hit) {
    const k = s.frame === 0 ? 'open' : s.frame === 1 ? 'spiral' : 'x';
    eye(ctx, 22, -20 + y, { r: 8, kind: k, pupil: 0.24, lw: 2.2, phase: s.frame });
    eye(ctx, 35, -16 + y, { r: 9.5, kind: k, pupil: 0.24, lw: 2.4, phase: -s.frame });
  } else {
    eye(ctx, 22, -20 + y, {
      r: 8,
      look: [0.4, 0.4],
      lid: 0.56,
      lidTilt: -0.12,
      lidColor: BODY.base,
      lw: 2.2,
      pupil: 0.5,
    });
    eye(ctx, 35, -16 + y, {
      r: 9.5,
      look: [0.35, 0.45],
      lid: 0.56,
      lidTilt: -0.12,
      lidColor: BODY.base,
      lw: 2.4,
      pupil: 0.5,
    });
  }
  beak(ctx, 44, -6 + y, {
    len: 13,
    h: 10,
    pal: BEAK,
    open: s.hit ? 0.5 : 0.02,
    hook: 0.3,
    lw: 2.4,
    tongue: s.hit && s.frame > 1,
  });
  if (!s.hit) {
    ctx.beginPath();
    ctx.moveTo(38, 4 + y);
    ctx.quadraticCurveTo(42, 6 + y, 45, 3 + y);
    ink(ctx, 1.8, rgba(SOFT_INK, 0.8));
  }
  ctx.save();
  ctx.globalAlpha *= 0.9;
  wing(ctx, {
    root: [-4, -6 + y],
    len: 46,
    chord: 34,
    angle: s.nearA,
    pal: WING,
    feathers: 5,
    bend: s.bend,
    lw: 2.8,
    scallop: 1.25,
    bulge: 0.25,
  });
  ctx.restore();
  ctx.restore();
  // drifting mist curls trailing below
  for (let i = 0; i < 2; i++) {
    const mx = -26 + i * 30 + Math.sin(TAU * s.p + i) * 4;
    curl(ctx, mx, 44 + i * 4, 5, TAU * s.p + i * 2, 0.55, 1.8);
  }
  if (s.hit) {
    const rh = rng('nebelfluesterer', s.frame, 9);
    const n = 4 + s.frame * 2;
    for (let i = 0; i < n; i++) {
      const a = rh() * TAU;
      const d = 18 + s.t * 18 + rh() * 10;
      const px = Math.max(-50, Math.min(50, Math.cos(a) * d * 1.2));
      const py = Math.max(-40, Math.min(40, Math.sin(a) * d * 0.9 + 2));
      mist(ctx, px, py, 11 + s.t * 7 + rh() * 4, 0.6);
      if (i % 3 === 0) curl(ctx, px, py, 5, a, 0.85);
    }
  }
}

export function paintNebelfluesterer(ctx: Ctx2D, req: CreatureFrameRequest): void {
  ctx.save();
  if (req.pose === 'hit') {
    draw(ctx, {
      frame: req.frame,
      p: req.frame / req.frames,
      bob: 0,
      sq: -0.03,
      nearA: -1.5 + Math.sin(req.frame * 2) * 0.3,
      farA: -1.2,
      bend: 0.5,
      hit: true,
      t: hitT(req.frame, req.frames),
    });
  } else {
    const f = flight(req.frame, req.frames);
    draw(ctx, {
      frame: req.frame,
      p: f.p,
      bob: f.bob,
      sq: f.sq * 0.03,
      nearA: wingAngle(f.down, -1.8, -4.1),
      farA: wingAngle(f.down, -1.55, -3.9),
      bend: -f.vel * 0.6,
      hit: false,
      t: 0,
    });
  }
  ctx.restore();
}
