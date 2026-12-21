/**
 * Bonusballon – glossy cartoon balloon with a feather emblem, a ribbon string and a stopwatch tag
 * (time bonus). variant 0 red, 1 teal, 2 yellow. Hit = pop burst with rubber shreds.
 */
import type { CreatureFrameRequest, Ctx2D } from '../contracts';
import type { Pal, PathFn } from './kit';
import { TAU, burst, cel, gloss, hitT, ink, pal, rgba, rng, shade } from './kit';

const COLORS = ['#e8553a', '#2fb3a8', '#f5c63c'] as const;
const TAG = pal('#fff4dc', 0.2, 0.5);

const balloonPath: PathFn = (c) => {
  c.beginPath();
  c.moveTo(0, -76);
  c.bezierCurveTo(27, -76, 40, -56, 40, -34);
  c.bezierCurveTo(40, -10, 18, 9, 3, 15);
  c.lineTo(-3, 15);
  c.bezierCurveTo(-18, 9, -40, -10, -40, -34);
  c.bezierCurveTo(-40, -56, -27, -76, 0, -76);
  c.closePath();
};

function featherEmblem(ctx: Ctx2D, p: Pal): void {
  ctx.save();
  ctx.translate(4, -32);
  ctx.rotate(-0.55);
  const vane: PathFn = (c) => {
    c.beginPath();
    c.moveTo(0, -20);
    c.bezierCurveTo(12, -12, 11, 8, 2, 18);
    c.lineTo(-1, 18);
    c.bezierCurveTo(-10, 8, -11, -10, 0, -20);
    c.closePath();
  };
  vane(ctx);
  ctx.fillStyle = rgba('#fffaf0', 0.85);
  ctx.fill();
  ink(ctx, 1.6, rgba(shade(p.base, 0.2), 0.8));
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.quadraticCurveTo(1.5, 4, 0.5, 24);
  for (let i = 0; i < 3; i++) {
    const yy = -8 + i * 8;
    ctx.moveTo(0.6, yy);
    ctx.lineTo(7, yy - 5);
    ctx.moveTo(0.4, yy + 3);
    ctx.lineTo(-6, yy - 2);
  }
  ink(ctx, 1.5, rgba(shade(p.base, 0.2), 0.8));
  ctx.restore();
}

function tag(ctx: Ctx2D, x: number, y: number, rot: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  cel(
    ctx,
    (c) => {
      c.beginPath();
      c.roundRect(-13, -2, 26, 22, 6);
    },
    TAG,
    { shadow: [2, 2.5], rim: [0.8, 0.8], lw: 2.6 },
  );
  ctx.beginPath();
  ctx.arc(0, 2.5, 2, 0, TAU);
  ink(ctx, 1.4);
  // stopwatch glyph
  const cx = 2;
  const cy = 12;
  ctx.beginPath();
  ctx.arc(cx, cy, 6, 0, TAU);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ink(ctx, 2);
  ctx.beginPath();
  ctx.moveTo(cx, cy - 6);
  ctx.lineTo(cx, cy - 8.5);
  ctx.moveTo(cx - 2.5, cy - 8.5);
  ctx.lineTo(cx + 2.5, cy - 8.5);
  ctx.moveTo(cx + 4.5, cy - 5);
  ctx.lineTo(cx + 6, cy - 6.5);
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + 3, cy - 3);
  ink(ctx, 1.6);
  // plus sign
  ctx.beginPath();
  ctx.moveTo(-9, 12);
  ctx.lineTo(-5, 12);
  ctx.moveTo(-7, 10);
  ctx.lineTo(-7, 14);
  ink(ctx, 1.8, '#2f9a5a');
  ctx.restore();
}

function stringAndTag(ctx: Ctx2D, sway: number, drop: number, curl: number): void {
  ctx.beginPath();
  ctx.moveTo(0, 22 + drop);
  ctx.bezierCurveTo(
    8 + sway * 0.4,
    34 + drop,
    -8 + sway * 0.8 + curl,
    46 + drop,
    sway + curl * 1.5,
    56 + drop,
  );
  ink(ctx, 3.4);
  ink(ctx, 1.4, '#fdf3e0');
  tag(ctx, sway + curl * 1.5, 56 + drop, -sway * 0.03 + curl * 0.05);
}

function knot(ctx: Ctx2D, p: Pal): void {
  cel(
    ctx,
    (c) => {
      c.beginPath();
      c.moveTo(-3, 14);
      c.lineTo(3, 14);
      c.lineTo(6, 22);
      c.quadraticCurveTo(0, 24, -6, 22);
      c.closePath();
    },
    p,
    { shadow: [1, 1.5], rim: [0.4, 0.4], lw: 2.4 },
  );
  // little ribbon bow
  for (const d of [-1, 1]) {
    cel(
      ctx,
      (c) => {
        c.beginPath();
        c.moveTo(0, 22);
        c.bezierCurveTo(d * 10, 14, d * 14, 26, 0, 23);
        c.closePath();
      },
      pal('#fdf3e0', 0.25, 0.5),
      { shadow: [0.8, 0.8], rim: [0.3, 0.3], lw: 1.8 },
    );
  }
}

function shred(ctx: Ctx2D, x: number, y: number, s: number, rot: number, p: Pal, seed: number): void {
  const r = rng('bonusballon', 0, seed);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const rr = s * (0.45 + r() * 0.7);
    pts.push([Math.cos(a) * rr * 1.3, Math.sin(a) * rr * 0.7]);
  }
  cel(
    ctx,
    (c) => {
      c.beginPath();
      pts.forEach(([px, py], i) => (i === 0 ? c.moveTo(px, py) : c.lineTo(px, py)));
      c.closePath();
    },
    p,
    { shadow: [s * 0.2, s * 0.2], rim: [0.4, 0.4], lw: 2 },
  );
  ctx.restore();
}

export function paintBonusballon(ctx: Ctx2D, req: CreatureFrameRequest): void {
  const base = COLORS[Math.max(0, Math.min(2, req.variant))] ?? COLORS[0];
  const p = pal(base, 0.34, 0.5);
  ctx.save();
  if (req.pose === 'hit') {
    const t = hitT(req.frame, req.frames);
    const k = req.frame;
    stringAndTag(ctx, 2, k * 2, k * 2);
    if (k === 0) {
      ctx.save();
      ctx.translate(0, -30);
      ctx.scale(1.08, 0.94);
      ctx.translate(0, 30);
      cel(ctx, balloonPath, p, { shadow: [8, 9], rim: [2.5, 3], lw: 3.6 });
      featherEmblem(ctx, p);
      gloss(ctx, -18, -54, 8, 14, 0.5, 0.75);
      ctx.restore();
      knot(ctx, p);
      burst(ctx, -14, -46, 16, 8, 0.2, '#fff6c8', 2.4);
      ctx.beginPath();
      ctx.moveTo(-8, -40);
      ctx.lineTo(-2, -34);
      ctx.lineTo(-6, -28);
      ctx.moveTo(-18, -38);
      ctx.lineTo(-22, -30);
      ink(ctx, 2);
    } else {
      if (k === 1) burst(ctx, 0, -32, 40, 12, 0.1, '#fff6c8', 3, 0.5);
      const ring = 24 + t * 10;
      ctx.beginPath();
      ctx.ellipse(0, -32, ring, ring * 1.1, 0, 0, TAU);
      ink(ctx, 2.6 - t, rgba('#ffffff', 0.9 - t * 0.5));
      const r = rng('bonusballon', k, 3);
      const n = k === 3 ? 5 : 8;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + r() * 0.5;
        const d = 16 + t * 20 + r() * 5;
        const sx = Math.max(-40, Math.min(40, Math.cos(a) * d));
        const sy = -32 + Math.sin(a) * d * 1.15 + (k === 3 ? 10 : 0);
        shred(ctx, sx, sy, 8 - t * 2 + r() * 3, a + k, p, i);
      }
      // popping lines
      if (k < 3) {
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU + 0.2;
          ctx.moveTo(Math.cos(a) * (ring + 6), -32 + Math.sin(a) * (ring + 6) * 1.1);
          ctx.lineTo(Math.cos(a) * (ring + 11), -32 + Math.sin(a) * (ring + 11) * 1.1);
        }
        ink(ctx, 2.4);
      }
      knot(ctx, p);
    }
  } else {
    const ph = req.frames > 0 ? req.frame / req.frames : 0;
    const rot = Math.sin(TAU * ph) * 0.05;
    const sway = Math.sin(TAU * ph + 0.9) * 6;
    stringAndTag(ctx, sway, 0, 0);
    ctx.save();
    ctx.translate(0, 18);
    ctx.rotate(rot);
    ctx.scale(1 + Math.sin(TAU * ph * 2) * 0.012, 1 - Math.sin(TAU * ph * 2) * 0.012);
    ctx.translate(0, -18);
    cel(ctx, balloonPath, p, { shadow: [8, 9], rim: [2.5, 3], lw: 3.6 });
    featherEmblem(ctx, p);
    gloss(ctx, -18, -54, 8, 14, 0.5, 0.8);
    gloss(ctx, -8, -68, 3, 3, 0, 0.9);
    // bottom reflected light
    ctx.save();
    balloonPath(ctx);
    ctx.clip();
    ctx.beginPath();
    ctx.ellipse(14, 0, 16, 6, -0.6, 0, TAU);
    ctx.fillStyle = rgba(p.light, 0.35);
    ctx.fill();
    ctx.restore();
    knot(ctx, p);
    ctx.restore();
  }
  ctx.restore();
}
