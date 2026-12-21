/**
 * Small interactive props shared by several maps: lantern, rope, bucket, bell post,
 * bell, bottle, scarecrow (+hat), pumpkin, mushroom. Drawn relative to the origin.
 */
import type { Ctx2D, EnvFrameRequest } from '../../contracts';
import { css } from '../kit';
import {
  OUT,
  cel,
  circle,
  contactShadow,
  ellipse,
  glowDot,
  grain,
  nail,
  plank,
  poly,
  rrect,
  srand,
  stroke,
  tones,
} from './style';

const WOOD = tones(0x8f6542);
const WOOD_DARK = tones(0x6a4a33);
const BRASS = tones(0xd9a441, 0.45, 0.45);

// ------------------------------------------------------------------ lantern

export function lantern(ctx: Ctx2D, req: EnvFrameRequest): void {
  const lit = req.state === 1;
  const v = req.frame;
  const r = srand(11 + v);
  const iron = v === 1 ? BRASS : v === 2 ? tones(0x3e5a4c, 0.35, 0.35) : tones(0x464a54, 0.35, 0.35);
  const glowCol = v === 2 ? 0x9dffb8 : 0xffc45a;
  contactShadow(ctx, 0, -2, 20, 5, 0.4);
  cel(ctx, rrect(-6, -98, 12, 98, 3), v === 1 ? tones(0x7b5a3e) : WOOD, {
    sx: 4,
    sy: 0,
    hx: 2,
    hy: 0,
    detail: (c) => grain(c, r, -6, -98, 12, 98, 'rgba(42,27,18,0.35)', true, 2),
  });
  if (v === 1) {
    ctx.beginPath();
    for (let y = -40; y < -12; y += 6) {
      ctx.moveTo(-7, y);
      ctx.lineTo(7, y - 4);
    }
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.strokeStyle = '#e0c68e';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }
  const fy = -118;
  if (lit) glowDot(ctx, 0, fy, 34, glowCol, 0.6);
  cel(ctx, rrect(-17, -102, 34, 8, 3), iron, { sx: 2, sy: 2, hx: 1, hy: 1, lw: 3 });
  const glass =
    v === 1
      ? ellipse(0, fy, 16, 20)
      : poly(
          [
            [-13, -138],
            [13, -138],
            [16, -100],
            [-16, -100],
          ],
          2,
        );
  if (lit) {
    const g = ctx.createRadialGradient(0, fy + 4, 2, 0, fy, 22);
    g.addColorStop(0, '#fffbe6');
    g.addColorStop(0.5, css(glowCol));
    g.addColorStop(1, v === 2 ? '#3fa070' : '#e07a20');
    ctx.fillStyle = g;
    ctx.fill(glass);
    const flame = new Path2D();
    flame.moveTo(0, fy - 12);
    flame.quadraticCurveTo(7, fy, 0, fy + 6);
    flame.quadraticCurveTo(-7, fy, 0, fy - 12);
    ctx.fillStyle = '#ffffff';
    ctx.fill(flame);
  } else {
    ctx.fillStyle = v === 2 ? '#253a3a' : '#2c3446';
    ctx.fill(glass);
    ctx.fillStyle = '#e8dcc4';
    ctx.fillRect(-3.5, fy - 2, 7, 14);
    ctx.fillStyle = 'rgba(200,225,255,0.45)';
    ctx.fillRect(-10, -134, 4, 26);
  }
  stroke(ctx, glass, 3);
  ctx.beginPath();
  if (v === 1) {
    ctx.moveTo(-16, fy);
    ctx.lineTo(16, fy);
    ctx.moveTo(0, -138);
    ctx.lineTo(0, -98);
  } else {
    ctx.moveTo(-6, -138);
    ctx.lineTo(-7, -100);
    ctx.moveTo(6, -138);
    ctx.lineTo(7, -100);
  }
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  const cap = poly(
    [
      [-19, -136],
      [19, -136],
      [10, -148],
      [0, -152],
      [-10, -148],
    ],
    2,
  );
  cel(ctx, cap, iron, { sx: 3, sy: 2, hx: 2, hy: 2, lw: 3 });
  ctx.beginPath();
  if (v === 2) {
    ctx.moveTo(0, -152);
    ctx.bezierCurveTo(8, -158, 10, -150, 5, -148);
  } else {
    ctx.arc(0, -156, 5, 0, Math.PI * 2);
  }
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3;
  ctx.stroke();
}

// ------------------------------------------------------------------ rope + bucket

export function rope(ctx: Ctx2D, req: EnvFrameRequest): void {
  const len = req.state === 0 ? 130 : 34;
  const body = rrect(-4.5, 2, 9, len, 4);
  ctx.fillStyle = '#c9a46a';
  ctx.fill(body);
  ctx.save();
  ctx.clip(body);
  ctx.beginPath();
  for (let y = 0; y < len + 10; y += 6) {
    ctx.moveTo(-5, y + 4);
    ctx.lineTo(5, y);
  }
  ctx.strokeStyle = 'rgba(110,70,30,0.6)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = 'rgba(40,20,60,0.25)';
  ctx.fillRect(1.5, 0, 4, len + 4);
  ctx.restore();
  stroke(ctx, body, 2.5);
  const knot = ellipse(0, 5, 7, 5);
  cel(ctx, knot, tones(0xc9a46a), { sx: 2, sy: 2, hx: 1, hy: 1, lw: 2.5 });
  ctx.beginPath();
  for (const dx of [-5, -2, 1, 4]) {
    ctx.moveTo(dx * 0.6, len);
    ctx.quadraticCurveTo(dx, len + 4, dx * 1.6, len + 7);
  }
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.strokeStyle = '#d8b67c';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

export function bucket(ctx: Ctx2D, req: EnvFrameRequest): void {
  const dented = req.state === 1;
  ctx.beginPath();
  ctx.arc(0, 18, 26, Math.PI, Math.PI * 2);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 5.5;
  ctx.stroke();
  ctx.strokeStyle = '#7a808a';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  const body = dented
    ? poly(
        [
          [-28, 16],
          [28, 16],
          [25, 30],
          [16, 34],
          [22, 52],
          [-22, 52],
        ],
        2,
      )
    : poly(
        [
          [-28, 16],
          [28, 16],
          [22, 52],
          [-22, 52],
        ],
        2,
      );
  const r = srand(41);
  cel(ctx, body, WOOD, {
    sx: 8,
    sy: 2,
    hx: 4,
    hy: 2,
    detail: (c) => {
      c.strokeStyle = 'rgba(42,27,18,0.45)';
      c.lineWidth = 1.8;
      c.beginPath();
      for (let x = -18; x <= 18; x += 12) {
        c.moveTo(x * 1.2, 16);
        c.lineTo(x, 52);
      }
      c.stroke();
      grain(c, r, -26, 16, 52, 36, 'rgba(255,220,180,0.2)', true, 4);
      c.fillStyle = '#50555f';
      c.fillRect(-30, 21, 60, 6);
      c.fillRect(-30, 43, 60, 5);
      c.fillStyle = 'rgba(230,235,245,0.4)';
      c.fillRect(-30, 21, 60, 1.5);
    },
  });
  const rim = ellipse(0, 16, 28, 5);
  ctx.fillStyle = '#3a2a22';
  ctx.fill(rim);
  ctx.fillStyle = '#6fa8c0';
  ctx.fill(ellipse(0, 17, 22, 3));
  stroke(ctx, rim, 3);
  nail(ctx, -26, 18, 2.2);
  nail(ctx, 26, 18, 2.2);
  if (dented) {
    for (const [x, y, s] of [
      [6, 58, 3],
      [-9, 60, 2.4],
      [14, 55, 2],
    ] as const) {
      const d = new Path2D();
      d.moveTo(x, y - s * 1.8);
      d.quadraticCurveTo(x + s, y, x, y + s);
      d.quadraticCurveTo(x - s, y, x, y - s * 1.8);
      ctx.fillStyle = '#8fd0ea';
      ctx.fill(d);
      stroke(ctx, d, 1.6);
    }
  }
}

// ------------------------------------------------------------------ bell post + bell

export function bellPost(ctx: Ctx2D): void {
  const r = srand(51);
  contactShadow(ctx, 0, -3, 90, 9, 0.35);
  for (const x of [-62, 62]) {
    cel(ctx, rrect(x - 13, -18, 26, 20, 4), tones(0x8a857c), { sx: 5, sy: 3, hx: 3, hy: 2, lw: 3 });
    cel(
      ctx,
      poly([
        [x - 8, -14],
        [x + 8, -14],
        [x + 7, -226],
        [x - 7, -226],
      ]),
      WOOD_DARK,
      {
        sx: 5,
        sy: 0,
        hx: 3,
        hy: 0,
        detail: (c) => grain(c, r, x - 8, -226, 16, 212, 'rgba(20,10,5,0.35)', true, 3),
      },
    );
  }
  cel(ctx, plank(-60, -176, -26, -214, 8), WOOD, { sx: 0, sy: 3, hx: 0, hy: 2, lw: 3 });
  cel(ctx, plank(60, -176, 26, -214, 8), WOOD, { sx: 0, sy: 3, hx: 0, hy: 2, lw: 3 });
  cel(ctx, plank(-82, -218, 82, -218, 16), WOOD, {
    sx: 0,
    sy: 5,
    hx: 0,
    hy: 3,
    detail: (c) => grain(c, r, -80, -226, 160, 16, 'rgba(42,27,18,0.3)', false, 3),
  });
  nail(ctx, -62, -218);
  nail(ctx, 62, -218);
  const roof = poly(
    [
      [-88, -224],
      [0, -267],
      [88, -224],
      [82, -214],
      [0, -254],
      [-82, -214],
    ],
    2,
  );
  cel(ctx, roof, tones(0x8a4a38), {
    sx: 5,
    sy: 6,
    hx: 3,
    hy: 3,
    detail: (c) => {
      c.strokeStyle = 'rgba(40,18,12,0.45)';
      c.lineWidth = 1.8;
      c.beginPath();
      for (let x = -76; x < 80; x += 14) {
        const y = -224 + Math.abs(x) * -0.5 + 43 * 0;
        c.moveTo(x, -216 - (88 - Math.abs(x)) * 0.47);
        c.lineTo(x + 4, y + 6 - (88 - Math.abs(x)) * 0.47 + 10);
      }
      c.stroke();
    },
  });
  // hook
  ctx.beginPath();
  ctx.moveTo(0, -212);
  ctx.lineTo(0, -207);
  ctx.arc(0, -204, 3.5, -Math.PI / 2, Math.PI * 1.3);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3.5;
  ctx.stroke();
}

export function bellBody(ctx: Ctx2D): void {
  const loop = circle(0, 1, 5.5);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 5.5;
  ctx.stroke(loop);
  ctx.strokeStyle = '#d9a441';
  ctx.lineWidth = 2.4;
  ctx.stroke(loop);
  cel(ctx, circle(0, 77, 7), tones(0x4a4e58), { sx: 2, sy: 2, hx: 1, hy: 1, lw: 3 });
  const bell = new Path2D();
  bell.moveTo(-16, 9);
  bell.bezierCurveTo(-26, 10, -22, 42, -28, 56);
  bell.quadraticCurveTo(-33, 66, -39, 70);
  bell.lineTo(39, 70);
  bell.quadraticCurveTo(33, 66, 28, 56);
  bell.bezierCurveTo(22, 42, 26, 10, 16, 9);
  bell.quadraticCurveTo(0, 3, -16, 9);
  bell.closePath();
  cel(ctx, bell, BRASS, {
    sx: 12,
    sy: 2,
    hx: 5,
    hy: 2,
    detail: (c) => {
      c.fillStyle = 'rgba(80,170,140,0.55)';
      for (const [x, y, rx, ry] of [
        [-10, 20, 9, 5],
        [12, 30, 6, 4],
        [-18, 52, 7, 4],
        [20, 60, 8, 3],
      ] as const) {
        c.beginPath();
        c.ellipse(x, y, rx, ry, 0.3, 0, Math.PI * 2);
        c.fill();
      }
      c.strokeStyle = 'rgba(90,55,10,0.55)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-22, 22);
      c.quadraticCurveTo(0, 26, 22, 22);
      c.moveTo(-30, 58);
      c.quadraticCurveTo(0, 63, 30, 58);
      c.stroke();
      c.fillStyle = 'rgba(255,250,220,0.65)';
      c.fillRect(-13, 16, 4, 40);
    },
  });
  const lip = ellipse(0, 70, 39, 5.5);
  ctx.fillStyle = '#8a5a1a';
  ctx.fill(lip);
  stroke(ctx, lip, 3);
}

// ------------------------------------------------------------------ bottle

export function bottle(ctx: Ctx2D, req: EnvFrameRequest): void {
  const f = req.frame;
  contactShadow(ctx, 0, -1, 14, 3, 0.4);
  if (f === 2) {
    glowDot(ctx, 0, -18, 18, 0xb57bff, 0.6);
    cel(ctx, rrect(-5, -54, 10, 24, 2), tones(0xc9b8ee), { sx: 3, sy: 0, hx: 2, hy: 0, lw: 3 });
    const bulb = circle(0, -17, 15);
    cel(ctx, bulb, tones(0xb9a8e0, 0.3, 0.4), {
      sx: 5,
      sy: 4,
      hx: 2,
      hy: 2,
      detail: (c) => {
        const g = c.createLinearGradient(0, -24, 0, -2);
        g.addColorStop(0, '#d9a8ff');
        g.addColorStop(1, '#7a3fd0');
        c.fillStyle = g;
        c.fillRect(-16, -22, 32, 22);
        c.fillStyle = 'rgba(255,240,255,0.9)';
        c.beginPath();
        c.arc(-4, -12, 2.2, 0, Math.PI * 2);
        c.arc(4, -7, 1.5, 0, Math.PI * 2);
        c.arc(1, -16, 1.2, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = 'rgba(255,255,255,0.55)';
        c.beginPath();
        c.ellipse(-7, -24, 3, 5, 0.4, 0, Math.PI * 2);
        c.fill();
      },
    });
    cel(ctx, rrect(-6, -63, 12, 10, 3), tones(0x7a3a6a), { sx: 3, sy: 2, hx: 1, hy: 1, lw: 3 });
    return;
  }
  const body = new Path2D();
  body.moveTo(-12, -3);
  body.lineTo(-12, -36);
  body.quadraticCurveTo(-12, -46, -5, -50);
  body.lineTo(-5, -59);
  body.lineTo(5, -59);
  body.lineTo(5, -50);
  body.quadraticCurveTo(12, -46, 12, -36);
  body.lineTo(12, -3);
  body.quadraticCurveTo(12, 0, 9, 0);
  body.lineTo(-9, 0);
  body.quadraticCurveTo(-12, 0, -12, -3);
  body.closePath();
  cel(ctx, body, f === 0 ? tones(0x3f9150, 0.4, 0.35) : tones(0x9cc8cc, 0.35, 0.35), {
    sx: 5,
    sy: 0,
    hx: 3,
    hy: 0,
    detail: (c) => {
      if (f === 1) {
        c.fillStyle = '#f2e4bf';
        c.fillRect(-6, -42, 12, 34);
        c.strokeStyle = 'rgba(120,80,40,0.6)';
        c.lineWidth = 1.2;
        c.beginPath();
        for (let y = -38; y < -10; y += 6) {
          c.moveTo(-5, y);
          c.lineTo(5, y);
        }
        c.stroke();
        c.fillStyle = '#c8402e';
        c.fillRect(-7, -27, 14, 3);
      } else {
        c.fillStyle = 'rgba(20,60,30,0.35)';
        c.fillRect(-12, -24, 24, 24);
      }
      c.fillStyle = 'rgba(255,255,255,0.55)';
      c.fillRect(-8, -40, 3.5, 32);
    },
  });
  cel(ctx, rrect(-4.5, -68, 9, 11, 2), tones(0xc49a64), { sx: 2, sy: 2, hx: 1, hy: 1, lw: 2.5 });
}
