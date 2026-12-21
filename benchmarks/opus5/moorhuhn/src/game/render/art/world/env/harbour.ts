/**
 * Harbour props for Sturmklippen: crane, lobster trap, fish crate, flag pole and flag.
 */
import type { Ctx2D, EnvFrameRequest } from '../../contracts';
import {
  OUT,
  cel,
  circle,
  contactShadow,
  ellipse,
  grain,
  nail,
  plank,
  poly,
  rrect,
  srand,
  stroke,
  tones,
} from './style';

const WOOD = tones(0x9a7450);
const WOOD_DARK = tones(0x6e5038);
const IRON = tones(0x444a54, 0.3, 0.35);
const STONE = tones(0x7f878d, 0.4, 0.35);
const BRASS = tones(0xd9a441, 0.45, 0.45);

// ------------------------------------------------------------------ crane + trap

export function crane(ctx: Ctx2D): void {
  const r = srand(71);
  cel(ctx, plank(-110, -7, 30, -7, 14), WOOD_DARK, { sx: 0, sy: 4, hx: 0, hy: 2 });
  cel(ctx, plank(-40, -120, -100, -8, 10), WOOD, { sx: 0, sy: 3, hx: 0, hy: 2, lw: 3 });
  cel(ctx, plank(-40, -120, 20, -8, 10), WOOD, { sx: 0, sy: 3, hx: 0, hy: 2, lw: 3 });
  // counterweight stone hanging at the back of the boom
  ctx.beginPath();
  ctx.moveTo(-104, -300);
  ctx.lineTo(-104, -270);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3;
  ctx.stroke();
  cel(ctx, rrect(-126, -272, 44, 38, 8), STONE, { sx: 8, sy: 5, hx: 4, hy: 3 });
  cel(ctx, rrect(-54, -372, 28, 368, 3), WOOD, {
    sx: 8,
    sy: 0,
    hx: 4,
    hy: 0,
    detail: (c) => {
      grain(c, r, -54, -372, 28, 368, 'rgba(42,27,18,0.35)', true, 5);
      c.fillStyle = '#4a4f58';
      c.fillRect(-56, -330, 32, 8);
      c.fillRect(-56, -60, 32, 8);
    },
  });
  // stay rope from the mast top to the boom tip
  ctx.beginPath();
  ctx.moveTo(-40, -370);
  ctx.lineTo(132, -420);
  ctx.moveTo(-40, -370);
  ctx.lineTo(-112, -300);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = '#d6b47a';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  // slanted boom
  cel(ctx, plank(-116, -296, 140, -420, 18), WOOD, {
    sx: 0,
    sy: 6,
    hx: 0,
    hy: 3,
    detail: (c) => grain(c, r, -116, -430, 256, 140, 'rgba(42,27,18,0.25)', false, 3),
  });
  cel(ctx, plank(-40, -200, 30, -370, 10), WOOD_DARK, { sx: 0, sy: 3, hx: 0, hy: 2, lw: 3 });
  for (const [x, y] of [
    [-40, -333],
    [60, -381],
    [-100, -304],
  ] as const)
    nail(ctx, x, y, 2.6);
  // winch rope running up the post and along the boom
  ctx.beginPath();
  ctx.moveTo(-18, -170);
  ctx.lineTo(-24, -326);
  ctx.lineTo(125, -398);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#d6b47a';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // pulley block at the boom tip
  ctx.beginPath();
  ctx.moveTo(118, -418);
  ctx.lineTo(118, -402);
  ctx.moveTo(132, -422);
  ctx.lineTo(132, -402);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 4;
  ctx.stroke();
  cel(ctx, circle(125, -405, 11), IRON, { sx: 3, sy: 3, hx: 2, hy: 2, lw: 3 });
  nail(ctx, 125, -405, 3);
  // winch drum and crank
  cel(ctx, rrect(-34, -186, 42, 30, 8), WOOD_DARK, { sx: 5, sy: 3, hx: 3, hy: 2 });
  ctx.beginPath();
  ctx.moveTo(-12, -171);
  ctx.lineTo(22, -150);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = '#6a717c';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  cel(ctx, circle(24, -148, 6), tones(0xc8402e), { sx: 2, sy: 2, hx: 1, hy: 1, lw: 2.5 });
}

export function trap(ctx: Ctx2D, req: EnvFrameRequest): void {
  const open = req.state === 1;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-34, 24);
  ctx.moveTo(0, 0);
  ctx.lineTo(34, 24);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 4.5;
  ctx.stroke();
  ctx.strokeStyle = '#d6b47a';
  ctx.lineWidth = 2;
  ctx.stroke();
  const shell = new Path2D();
  shell.moveTo(-42, 64);
  shell.lineTo(-42, 40);
  shell.quadraticCurveTo(-42, 18, 0, 18);
  shell.quadraticCurveTo(42, 18, 42, 40);
  shell.lineTo(42, 64);
  shell.closePath();
  ctx.fillStyle = 'rgba(40,30,25,0.6)';
  ctx.fill(shell);
  ctx.save();
  ctx.clip(shell);
  if (!open) {
    const fish = ellipse(-4, 48, 16, 8);
    ctx.fillStyle = '#f08a3a';
    ctx.fill(fish);
    stroke(ctx, fish, 2);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(6, 46, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = OUT;
    ctx.beginPath();
    ctx.arc(7, 46, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(235,225,195,0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = -60; i < 60; i += 9) {
    ctx.moveTo(i, 18);
    ctx.lineTo(i + 46, 64);
    ctx.moveTo(i + 46, 18);
    ctx.lineTo(i, 64);
  }
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  for (const x of [-30, -10, 10, 30]) {
    const top = 18 + 22 * Math.pow(x / 42, 2);
    ctx.moveTo(x, 64);
    ctx.lineTo(x, top);
  }
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = '#a57e52';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.lineWidth = 7;
  ctx.strokeStyle = OUT;
  ctx.stroke(shell);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#b48a5c';
  ctx.stroke(shell);
  cel(ctx, rrect(-46, 62, 92, 11, 3), WOOD_DARK, { sx: 0, sy: 4, hx: 0, hy: 2, lw: 3 });
  if (open) {
    ctx.fillStyle = 'rgba(20,12,8,0.75)';
    ctx.fillRect(-13, 36, 26, 24);
    cel(
      ctx,
      poly([
        [-14, 60],
        [14, 60],
        [18, 72],
        [-10, 74],
      ]),
      WOOD,
      { sx: 2, sy: 2, hx: 1, hy: 1, lw: 3 },
    );
  } else {
    const hatch = rrect(-14, 34, 28, 26, 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = OUT;
    ctx.stroke(hatch);
    nail(ctx, 10, 47, 2.4);
  }
}

// ------------------------------------------------------------------ crate

export function crate(ctx: Ctx2D, req: EnvFrameRequest): void {
  const r = srand(81);
  contactShadow(ctx, 0, -3, 58, 8, 0.35);
  const fishIcon = (c: Ctx2D, x: number, y: number, s: number): void => {
    c.fillStyle = 'rgba(30,50,70,0.55)';
    c.beginPath();
    c.ellipse(x, y, 16 * s, 8 * s, 0, 0, Math.PI * 2);
    c.moveTo(x - 14 * s, y);
    c.lineTo(x - 26 * s, y - 9 * s);
    c.lineTo(x - 26 * s, y + 9 * s);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(160,130,90,0.9)';
    c.beginPath();
    c.arc(x + 8 * s, y - 2 * s, 2 * s, 0, Math.PI * 2);
    c.fill();
  };
  if (req.state === 0) {
    cel(ctx, rrect(-52, -88, 104, 88, 4), WOOD, {
      sx: 12,
      sy: 6,
      hx: 5,
      hy: 4,
      detail: (c) => {
        grain(c, r, -52, -88, 104, 88, 'rgba(42,27,18,0.3)', false, 8);
        c.strokeStyle = 'rgba(42,27,18,0.6)';
        c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(-52, -59);
        c.lineTo(52, -59);
        c.moveTo(-52, -30);
        c.lineTo(52, -30);
        c.stroke();
        c.fillStyle = 'rgba(42,27,18,0.3)';
        c.fillRect(-52, -88, 11, 88);
        c.fillRect(41, -88, 11, 88);
        fishIcon(c, 6, -46, 1);
      },
    });
    for (const [x, y] of [
      [-46, -80],
      [46, -80],
      [-46, -8],
      [46, -8],
      [-46, -44],
      [46, -44],
    ] as const)
      nail(ctx, x, y, 2.2);
  } else {
    cel(ctx, rrect(-52, -32, 104, 32, 3), WOOD, {
      sx: 10,
      sy: 3,
      hx: 5,
      hy: 3,
      detail: (c) => {
        grain(c, r, -52, -32, 104, 32, 'rgba(42,27,18,0.3)', false, 3);
        fishIcon(c, 10, -16, 0.7);
      },
    });
    cel(
      ctx,
      poly([
        [-52, -30],
        [-40, -30],
        [-40, -58],
        [-44, -66],
        [-48, -56],
        [-52, -64],
      ]),
      WOOD_DARK,
      { sx: 3, sy: 0, hx: 2, hy: 0, lw: 3 },
    );
    cel(
      ctx,
      poly([
        [40, -30],
        [52, -30],
        [52, -48],
        [47, -42],
        [44, -52],
        [40, -44],
      ]),
      WOOD_DARK,
      { sx: 3, sy: 0, hx: 2, hy: 0, lw: 3 },
    );
    cel(ctx, plank(-40, -38, 30, -64, 20), WOOD, { sx: 0, sy: 5, hx: 0, hy: 3 });
    cel(ctx, plank(-56, -6, 20, -2, 10), WOOD, { sx: 0, sy: 3, hx: 0, hy: 2, lw: 3 });
    ctx.fillStyle = '#d2a878';
    for (const [x, y, a] of [
      [36, -64, 0.6],
      [-20, -76, -0.5],
      [48, -8, 1.4],
    ] as const) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      const sp = poly([
        [-9, 0],
        [9, -2],
        [11, 2],
        [-7, 3],
      ]);
      ctx.fill(sp);
      stroke(ctx, sp, 2);
      ctx.restore();
    }
  }
}

// ------------------------------------------------------------------ flag pole + flag

export function flagPole(ctx: Ctx2D): void {
  contactShadow(ctx, 0, -2, 24, 5, 0.35);
  cel(
    ctx,
    poly(
      [
        [-20, 0],
        [20, 0],
        [14, -14],
        [-14, -14],
      ],
      3,
    ),
    STONE,
    { sx: 4, sy: 2, hx: 2, hy: 2, lw: 3 },
  );
  cel(
    ctx,
    poly([
      [-5, -12],
      [-3.5, -326],
      [3.5, -326],
      [5, -12],
    ]),
    WOOD,
    { sx: 4, sy: 0, hx: 2, hy: 0, lw: 3 },
  );
  ctx.beginPath();
  ctx.moveTo(4, -318);
  ctx.lineTo(9, -70);
  ctx.strokeStyle = '#5a4a36';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  cel(ctx, rrect(4, -74, 12, 5, 2), IRON, { sx: 1, sy: 1, hx: 1, hy: 1, lw: 2.2 });
  cel(ctx, circle(0, -331, 7), BRASS, { sx: 2, sy: 2, hx: 1, hy: 1, lw: 3 });
  ctx.beginPath();
  ctx.arc(4, -318, 3, 0, Math.PI * 2);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function flag(ctx: Ctx2D, req: EnvFrameRequest): void {
  const ph = (req.frame / 4) * Math.PI * 2;
  const wave = (x: number): number => Math.sin(x * 0.045 - ph) * (2 + x * 0.085);
  const top = (x: number): number => -30 + wave(x) + x * 0.05;
  const bot = (x: number): number => 30 + wave(x) - x * 0.14;
  const p = new Path2D();
  p.moveTo(0, top(0));
  for (let x = 10; x <= 126; x += 8) p.lineTo(x, top(x));
  const mid = (top(126) + bot(126)) / 2;
  p.lineTo(134, top(126) + 3);
  p.lineTo(114, mid - 3);
  p.lineTo(120, mid + 1);
  p.lineTo(132, bot(126) - 2);
  for (let x = 122; x >= 0; x -= 8) p.lineTo(x, bot(x));
  p.closePath();
  cel(ctx, p, tones(0x3fa7b5, 0.42, 0.4), {
    sx: 0,
    sy: 5,
    hx: 0,
    hy: 3,
    lw: 3,
    detail: (c) => {
      for (let x = 0; x < 140; x += 4) {
        const k = Math.cos(x * 0.045 - ph);
        if (k < 0) {
          c.fillStyle = `rgba(20,30,80,${(-k * 0.28).toFixed(3)})`;
          c.fillRect(x, -43, 4, 86);
        }
      }
      const fx = 44;
      const fy = wave(fx) + 2;
      c.save();
      c.translate(fx, fy);
      c.rotate(-0.55);
      c.fillStyle = '#f6f8f2';
      c.beginPath();
      c.moveTo(-20, 0);
      c.quadraticCurveTo(-4, -10, 18, -2);
      c.quadraticCurveTo(-2, 9, -20, 0);
      c.fill();
      c.strokeStyle = 'rgba(30,90,100,0.8)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(-24, 1);
      c.lineTo(16, -1.5);
      for (let i = -12; i < 12; i += 6) {
        c.moveTo(i, -1);
        c.lineTo(i + 5, -6);
        c.moveTo(i, 0);
        c.lineTo(i + 5, 5);
      }
      c.stroke();
      c.restore();
    },
  });
  ctx.beginPath();
  ctx.moveTo(1, -32);
  ctx.lineTo(1, 32);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3.5;
  ctx.stroke();
}
