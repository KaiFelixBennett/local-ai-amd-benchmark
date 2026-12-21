/**
 * Coastal props for Sturmklippen: lighthouse, weathervane (+arrow), bell buoy, crab and
 * fish. Harbour props live in harbour.ts.
 */
import type { Ctx2D, EnvFrameRequest } from '../../contracts';
import { OUT, cel, circle, contactShadow, ellipse, glowDot, poly, rrect, stroke, tones } from './style';

const IRON = tones(0x444a54, 0.3, 0.35);
const STONE = tones(0x7f878d, 0.4, 0.35);
const BRASS = tones(0xd9a441, 0.45, 0.45);
const RED = tones(0xd9463a, 0.4, 0.35);

// ------------------------------------------------------------------ lighthouse

export function lighthouse(ctx: Ctx2D, req: EnvFrameRequest): void {
  const lit = req.state === 1;
  contactShadow(ctx, 0, -6, 140, 12, 0.35);
  for (const [x, y, rx, ry] of [
    [-66, -14, 56, 20],
    [52, -16, 66, 22],
    [0, -28, 78, 28],
  ] as const) {
    cel(ctx, ellipse(x, y, rx, ry), STONE, { sx: 10, sy: 6, hx: 5, hy: 4 });
  }
  const tower = new Path2D();
  tower.moveTo(-68, -40);
  tower.quadraticCurveTo(-54, -260, -36, -474);
  tower.lineTo(48, -474);
  tower.quadraticCurveTo(62, -260, 72, -40);
  tower.quadraticCurveTo(0, -30, -68, -40);
  tower.closePath();
  cel(ctx, tower, tones(0xf4efe6, 0.32, 0.25), {
    sx: 26,
    sy: 0,
    hx: 10,
    hy: 0,
    detail: (c) => {
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = '#e04a3c';
      for (const [y0, y1] of [
        [-130, -210],
        [-290, -370],
        [-440, -480],
      ] as const) {
        c.beginPath();
        c.moveTo(-100, y0);
        c.quadraticCurveTo(0, y0 + 12, 100, y0);
        c.lineTo(100, y1);
        c.quadraticCurveTo(0, y1 + 12, -100, y1);
        c.closePath();
        c.fill();
      }
      c.globalCompositeOperation = 'source-over';
      c.strokeStyle = 'rgba(42,27,18,0.25)';
      c.lineWidth = 1.5;
      c.beginPath();
      for (let y = -60; y > -470; y -= 22) {
        c.moveTo(-80, y);
        c.quadraticCurveTo(0, y + 10, 90, y);
      }
      c.stroke();
    },
  });
  for (const [x, y] of [
    [-6, -250],
    [8, -410],
  ] as const) {
    const win = new Path2D();
    win.moveTo(x - 8, y + 12);
    win.lineTo(x - 8, y);
    win.arc(x, y, 8, Math.PI, 0);
    win.lineTo(x + 8, y + 12);
    win.closePath();
    ctx.fillStyle = lit ? '#ffd86a' : '#2e3a4a';
    ctx.fill(win);
    stroke(ctx, win, 3);
  }
  const door = new Path2D();
  door.moveTo(-18, -38);
  door.lineTo(-18, -76);
  door.arc(0, -76, 18, Math.PI, 0);
  door.lineTo(18, -38);
  door.closePath();
  cel(ctx, door, tones(0x3f6f8a), { sx: 4, sy: 3, hx: 3, hy: 3 });
  // gallery
  cel(ctx, rrect(-66, -488, 136, 16, 3), IRON, { sx: 0, sy: 5, hx: 0, hy: 3 });
  ctx.beginPath();
  for (let x = -58; x <= 64; x += 13) {
    ctx.moveTo(x, -488);
    ctx.lineTo(x, -508);
  }
  ctx.moveTo(-62, -508);
  ctx.lineTo(68, -508);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3;
  ctx.stroke();
  // lamp room
  if (lit) glowDot(ctx, 3, -535, 130, 0xffe27a, 0.55);
  cel(ctx, rrect(-32, -568, 70, 64, 4), IRON, { sx: 6, sy: 0, hx: 3, hy: 0 });
  const glass = rrect(-26, -562, 58, 52, 3);
  if (lit) {
    const g = ctx.createRadialGradient(3, -535, 3, 3, -535, 34);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, '#fff2a0');
    g.addColorStop(1, '#ffbf3a');
    ctx.fillStyle = g;
    ctx.fill(glass);
  } else {
    ctx.fillStyle = '#2d3a4a';
    ctx.fill(glass);
    ctx.fillStyle = 'rgba(200,225,240,0.35)';
    ctx.beginPath();
    ctx.moveTo(-20, -520);
    ctx.lineTo(-4, -558);
    ctx.lineTo(4, -558);
    ctx.lineTo(-12, -520);
    ctx.fill();
    cel(ctx, circle(3, -535, 9), BRASS, { sx: 2, sy: 2, hx: 1, hy: 1, lw: 2.5 });
  }
  ctx.beginPath();
  ctx.moveTo(-8, -562);
  ctx.lineTo(-8, -510);
  ctx.moveTo(14, -562);
  ctx.lineTo(14, -510);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3;
  ctx.stroke();
  stroke(ctx, glass, 3);
  const roof = new Path2D();
  roof.moveTo(-44, -564);
  roof.quadraticCurveTo(-36, -608, 4, -612);
  roof.quadraticCurveTo(44, -608, 52, -564);
  roof.closePath();
  cel(ctx, roof, RED, { sx: 10, sy: 4, hx: 5, hy: 4 });
  ctx.beginPath();
  ctx.moveTo(4, -618);
  ctx.lineTo(4, -636);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3;
  ctx.stroke();
  cel(ctx, circle(4, -618, 6), BRASS, { sx: 2, sy: 2, hx: 1, hy: 1, lw: 2.5 });
}

// ------------------------------------------------------------------ weathervane

function glyph(ctx: Ctx2D, ch: string, x: number, y: number): void {
  const s = 5;
  ctx.beginPath();
  if (ch === 'N') {
    ctx.moveTo(x - s, y + s);
    ctx.lineTo(x - s, y - s);
    ctx.lineTo(x + s, y + s);
    ctx.lineTo(x + s, y - s);
  } else if (ch === 'E') {
    ctx.moveTo(x + s, y - s);
    ctx.lineTo(x - s, y - s);
    ctx.lineTo(x - s, y + s);
    ctx.lineTo(x + s, y + s);
    ctx.moveTo(x - s, y);
    ctx.lineTo(x + s * 0.6, y);
  } else if (ch === 'W') {
    ctx.moveTo(x - s, y - s);
    ctx.lineTo(x - s * 0.5, y + s);
    ctx.lineTo(x, y - s * 0.2);
    ctx.lineTo(x + s * 0.5, y + s);
    ctx.lineTo(x + s, y - s);
  } else {
    ctx.moveTo(x + s, y - s);
    ctx.quadraticCurveTo(x - s * 1.4, y - s, x, y);
    ctx.quadraticCurveTo(x + s * 1.4, y + s, x - s, y + s);
  }
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2.6;
  ctx.stroke();
}

export function weathervane(ctx: Ctx2D): void {
  contactShadow(ctx, 0, -3, 44, 7, 0.35);
  cel(
    ctx,
    poly(
      [
        [-30, 0],
        [30, 0],
        [24, -26],
        [-24, -26],
      ],
      4,
    ),
    STONE,
    { sx: 8, sy: 3, hx: 4, hy: 3 },
  );
  cel(ctx, rrect(-4, -232, 8, 208, 2), IRON, { sx: 3, sy: 0, hx: 2, hy: 0, lw: 3 });
  ctx.beginPath();
  ctx.moveTo(-56, -188);
  ctx.lineTo(56, -188);
  ctx.moveTo(-24, -176);
  ctx.lineTo(24, -200);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = '#6a717c';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  glyph(ctx, 'W', -62, -188);
  glyph(ctx, 'E', 62, -188);
  glyph(ctx, 'S', -30, -168);
  glyph(ctx, 'N', 30, -208);
  ctx.beginPath();
  ctx.moveTo(-4, -150);
  ctx.bezierCurveTo(-26, -150, -30, -170, -16, -174);
  ctx.moveTo(4, -150);
  ctx.bezierCurveTo(26, -150, 30, -170, 16, -174);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3;
  ctx.stroke();
  cel(ctx, circle(0, -232, 7), BRASS, { sx: 2, sy: 2, hx: 1, hy: 1, lw: 3 });
}

export function vaneArrow(ctx: Ctx2D): void {
  const iron = tones(0x3d434d, 0.3, 0.45);
  cel(ctx, rrect(-70, -3, 136, 6, 2), iron, { sx: 0, sy: 2, hx: 0, hy: 1, lw: 3 });
  cel(
    ctx,
    poly([
      [60, -13],
      [84, 0],
      [60, 13],
      [66, 0],
    ]),
    iron,
    { sx: 3, sy: 3, hx: 2, hy: 2, lw: 3 },
  );
  cel(
    ctx,
    poly([
      [-84, -15],
      [-62, -3],
      [-62, 3],
      [-84, 15],
      [-76, 0],
    ]),
    iron,
    { sx: 3, sy: 3, hx: 2, hy: 2, lw: 3 },
  );
  const tail = new Path2D();
  tail.moveTo(-16, -14);
  tail.quadraticCurveTo(-40, -22, -42, -40);
  tail.quadraticCurveTo(-30, -34, -30, -30);
  tail.quadraticCurveTo(-26, -38, -20, -40);
  tail.quadraticCurveTo(-20, -26, -8, -18);
  tail.closePath();
  cel(ctx, tail, iron, { sx: 3, sy: 3, hx: 2, hy: 2, lw: 3 });
  const body = new Path2D();
  body.moveTo(-18, -8);
  body.quadraticCurveTo(-20, -28, 4, -26);
  body.quadraticCurveTo(12, -28, 14, -34);
  body.quadraticCurveTo(14, -42, 22, -40);
  body.quadraticCurveTo(28, -38, 26, -30);
  body.quadraticCurveTo(20, -10, 0, -6);
  body.closePath();
  cel(ctx, body, iron, { sx: 4, sy: 3, hx: 2, hy: 2, lw: 3 });
  cel(
    ctx,
    poly([
      [14, -41],
      [17, -48],
      [20, -42],
      [23, -48],
      [25, -40],
    ]),
    tones(0xc8402e),
    { sx: 1, sy: 1, hx: 1, hy: 1, lw: 2.5 },
  );
  cel(
    ctx,
    poly([
      [26, -35],
      [34, -32],
      [26, -29],
    ]),
    BRASS,
    { sx: 1, sy: 1, hx: 1, hy: 1, lw: 2.5 },
  );
  ctx.fillStyle = '#fff4d8';
  ctx.beginPath();
  ctx.arc(21, -35, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-4, -6);
  ctx.lineTo(-6, -2);
  ctx.moveTo(4, -6);
  ctx.lineTo(6, -2);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  cel(ctx, circle(0, 0, 5), BRASS, { sx: 2, sy: 2, hx: 1, hy: 1, lw: 2.5 });
}

// ------------------------------------------------------------------ buoy

export function buoyBell(ctx: Ctx2D): void {
  const bell = new Path2D();
  bell.moveTo(-8, -112);
  bell.quadraticCurveTo(-12, -86, -16, -78);
  bell.lineTo(16, -78);
  bell.quadraticCurveTo(12, -86, 8, -112);
  bell.quadraticCurveTo(0, -116, -8, -112);
  bell.closePath();
  cel(ctx, bell, BRASS, { sx: 4, sy: 2, hx: 2, hy: 1, lw: 3 });
  ctx.beginPath();
  ctx.moveTo(-30, -56);
  ctx.lineTo(-15, -128);
  ctx.moveTo(30, -56);
  ctx.lineTo(15, -128);
  ctx.moveTo(-12, -58);
  ctx.lineTo(-6, -128);
  ctx.moveTo(12, -58);
  ctx.lineTo(6, -128);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 6.5;
  ctx.stroke();
  ctx.strokeStyle = '#c8402e';
  ctx.lineWidth = 3;
  ctx.stroke();
  for (const [y, rx] of [
    [-86, 24],
    [-126, 16],
  ] as const) {
    const ring = ellipse(0, y, rx, 4);
    ctx.lineWidth = 6;
    ctx.strokeStyle = OUT;
    ctx.stroke(ring);
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#e0e4e8';
    ctx.stroke(ring);
  }
  cel(ctx, circle(0, -138, 8), RED, { sx: 2, sy: 2, hx: 1, hy: 1, lw: 3 });
  cel(ctx, ellipse(0, -128, 18, 5), IRON, { sx: 0, sy: 2, hx: 0, hy: 1, lw: 3 });
  const float = new Path2D();
  float.moveTo(-44, -50);
  float.quadraticCurveTo(-52, -10, -36, 22);
  float.lineTo(36, 22);
  float.quadraticCurveTo(52, -10, 44, -50);
  float.quadraticCurveTo(0, -64, -44, -50);
  float.closePath();
  cel(ctx, float, RED, {
    sx: 14,
    sy: 0,
    hx: 6,
    hy: 0,
    detail: (c) => {
      c.globalCompositeOperation = 'screen';
      c.fillStyle = '#f0e8e0';
      c.fillRect(-60, -34, 120, 18);
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = 'rgba(20,70,90,0.5)';
      c.fillRect(-60, 0, 120, 30);
      c.fillStyle = 'rgba(60,100,50,0.7)';
      for (let x = -40; x < 40; x += 9) c.fillRect(x, -4, 4, 10 + Math.abs(Math.sin(x)) * 8);
    },
  });
  cel(ctx, ellipse(0, -52, 42, 8), IRON, { sx: 0, sy: 3, hx: 0, hy: 2, lw: 3 });
  ctx.beginPath();
  ctx.moveTo(-50, 1);
  ctx.quadraticCurveTo(0, 7, 50, 1);
  ctx.strokeStyle = 'rgba(240,252,250,0.85)';
  ctx.lineWidth = 3;
  ctx.stroke();
}

// ------------------------------------------------------------------ crab + fish

function claw(
  ctx: Ctx2D,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  flip: number,
  open: number,
  redT: ReturnType<typeof tones>,
): void {
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.quadraticCurveTo((bx + cx) / 2 + flip * 6, (by + cy) / 2 + 4, cx, cy);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = redT.base;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(flip, 1);
  const lower = new Path2D();
  lower.moveTo(-4, 4);
  lower.quadraticCurveTo(4, 12, 12, 4);
  lower.quadraticCurveTo(10, -2, 0, -1);
  lower.closePath();
  ctx.save();
  ctx.rotate(open * 0.5);
  cel(ctx, lower, redT, { sx: 2, sy: 2, hx: 1, hy: 1, lw: 2.8 });
  ctx.restore();
  const upper = new Path2D();
  upper.moveTo(-8, 2);
  upper.quadraticCurveTo(-8, -12, 6, -12);
  upper.quadraticCurveTo(14, -10, 12, -2);
  upper.quadraticCurveTo(4, -4, -8, 2);
  upper.closePath();
  ctx.save();
  ctx.rotate(-open * 0.5);
  cel(ctx, upper, redT, { sx: 3, sy: 3, hx: 1, hy: 1, lw: 2.8 });
  ctx.restore();
  ctx.restore();
}

export function crab(ctx: Ctx2D, req: EnvFrameRequest): void {
  const angry = req.state === 1;
  const redT = tones(0xe0533a, 0.4, 0.4);
  contactShadow(ctx, 0, -2, 36, 5, 0.35);
  ctx.beginPath();
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      ctx.moveTo(s * 16, -18 + i * 3);
      ctx.quadraticCurveTo(s * (30 + i * 3), -28 + i * 4, s * (36 + i * 4), -2);
    }
  }
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = '#c8462f';
  ctx.lineWidth = 2.8;
  ctx.stroke();
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 7, -32);
    ctx.lineTo(s * 11, -46);
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = '#e0533a';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  cel(ctx, ellipse(0, -22, 26, 16), redT, {
    sx: 6,
    sy: 5,
    hx: 3,
    hy: 3,
    detail: (c) => {
      c.fillStyle = 'rgba(255,220,180,0.55)';
      c.beginPath();
      c.arc(-10, -30, 3, 0, Math.PI * 2);
      c.arc(-2, -33, 2, 0, Math.PI * 2);
      c.arc(8, -31, 2.4, 0, Math.PI * 2);
      c.fill();
    },
  });
  for (const s of [-1, 1]) {
    const eye = circle(s * 11, -50, 6);
    ctx.fillStyle = '#fffaf0';
    ctx.fill(eye);
    stroke(ctx, eye, 2.5);
    ctx.fillStyle = OUT;
    ctx.beginPath();
    ctx.arc(s * 11 + (angry ? -s * 1.5 : 1.5), angry ? -49 : -51, 2.6, 0, Math.PI * 2);
    ctx.fill();
    if (angry) {
      ctx.beginPath();
      ctx.moveTo(s * 4, -60);
      ctx.lineTo(s * 17, -55);
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
  ctx.beginPath();
  if (angry) {
    ctx.moveTo(-8, -16);
    ctx.lineTo(-4, -19);
    ctx.lineTo(0, -16);
    ctx.lineTo(4, -19);
    ctx.lineTo(8, -16);
  } else {
    ctx.moveTo(-7, -18);
    ctx.quadraticCurveTo(0, -12, 7, -18);
  }
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  const open = req.frame === 0 ? 0.25 : 0.7;
  if (angry) {
    claw(ctx, -22, -28, -34, -50, -1, open, redT);
    claw(ctx, 22, -28, 34, -50, 1, open, redT);
  } else {
    claw(ctx, -22, -18, -34, -14, -1, open * 0.6, redT);
    claw(ctx, 22, -18, 34, -14, 1, open * 0.6, redT);
  }
}

export function fish(ctx: Ctx2D, req: EnvFrameRequest): void {
  const flick = req.frame === 1;
  const fishT = tones(0x8fb4d8, 0.42, 0.45);
  ctx.save();
  ctx.translate(-20, 0);
  ctx.rotate(flick ? -0.45 : 0.1);
  cel(
    ctx,
    poly(
      [
        [4, 0],
        [-16, -14],
        [-12, 0],
        [-16, 13],
      ],
      3,
    ),
    fishT,
    { sx: 2, sy: 2, hx: 1, hy: 1, lw: 3 },
  );
  ctx.restore();
  cel(
    ctx,
    poly(
      [
        [-4, -12],
        [8, -20],
        [16, -12],
      ],
      2,
    ),
    tones(0x5f86b8),
    { sx: 1, sy: 2, hx: 1, hy: 1, lw: 2.5 },
  );
  cel(ctx, ellipse(4, 0, 26, 13), fishT, {
    sx: 0,
    sy: 6,
    hx: 0,
    hy: 3,
    detail: (c) => {
      c.fillStyle = 'rgba(40,70,120,0.35)';
      c.fillRect(-24, -14, 56, 8);
      c.strokeStyle = 'rgba(40,70,120,0.4)';
      c.lineWidth = 1.2;
      for (let x = -12; x < 14; x += 7) {
        c.beginPath();
        c.arc(x, -1, 4, -1.2, 1.2);
        c.stroke();
      }
      c.fillStyle = 'rgba(255,255,255,0.6)';
      c.fillRect(-14, 5, 30, 3);
    },
  });
  const eye = circle(18, -3, 6);
  ctx.fillStyle = '#ffffff';
  ctx.fill(eye);
  stroke(ctx, eye, 2.2);
  ctx.fillStyle = OUT;
  ctx.beginPath();
  ctx.arc(19.5, -3, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(28, 4);
  ctx.quadraticCurveTo(32, 6, 29, 8);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2.2;
  ctx.stroke();
}
