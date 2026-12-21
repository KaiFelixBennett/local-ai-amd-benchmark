/**
 * Field props: scarecrow (+hat), pumpkin / jack-o-lantern and mushroom clusters.
 */
import type { Ctx2D, EnvFrameRequest } from '../../contracts';
import {
  OUT,
  cel,
  circle,
  contactShadow,
  ellipse,
  glowDot,
  plank,
  poly,
  rrect,
  srand,
  stroke,
  tones,
} from './style';

const WOOD = tones(0x8f6542);
const WOOD_DARK = tones(0x6a4a33);

// ------------------------------------------------------------------ scarecrow + hat

function straw(ctx: Ctx2D, x: number, y: number, dirX: number, dirY: number, n: number, len: number): void {
  const r = srand(Math.floor(x * 7 + y * 13));
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = Math.atan2(dirY, dirX) + (r() - 0.5) * 1.3;
    const l = len * (0.6 + r() * 0.6);
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
  }
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 4.5;
  ctx.stroke();
  ctx.strokeStyle = '#ecc55a';
  ctx.lineWidth = 2.2;
  ctx.stroke();
}

export function scarecrow(ctx: Ctx2D, req: EnvFrameRequest): void {
  const torn = req.state === 1;
  contactShadow(ctx, 0, -3, 60, 8, 0.35);
  cel(ctx, rrect(-6, -196, 12, 196, 3), WOOD_DARK, { sx: 4, sy: 0, hx: 2, hy: 0 });
  cel(ctx, plank(-88, -168, 88, -172, 11), WOOD, { sx: 0, sy: 3, hx: 0, hy: 2 });
  straw(ctx, -86, -166, -1, 0.3, 6, 16);
  straw(ctx, 86, -168, 1, 0.3, 6, 16);
  straw(ctx, -30, -96, -0.3, 1, 5, 20);
  straw(ctx, 30, -96, 0.3, 1, 5, 20);
  straw(ctx, 0, -94, 0, 1, 5, 22);
  const coat = tones(0x5f7f55);
  const sleeveL = poly(
    [
      [-38, -186],
      [-84, -178],
      [-80, -152],
      [-36, -154],
    ],
    4,
  );
  const sleeveR = torn
    ? poly(
        [
          [38, -186],
          [68, -182],
          [62, -170],
          [70, -160],
          [58, -154],
          [36, -154],
        ],
        3,
      )
    : poly(
        [
          [38, -186],
          [84, -180],
          [80, -154],
          [36, -154],
        ],
        4,
      );
  cel(ctx, sleeveL, coat, { sx: 0, sy: 6, hx: 0, hy: 4 });
  cel(ctx, sleeveR, coat, { sx: 0, sy: 6, hx: 0, hy: 4 });
  if (torn) straw(ctx, 64, -168, 1, 0.1, 7, 24);
  const body = poly(
    [
      [-44, -188],
      [44, -188],
      [52, -112],
      [40, -92],
      [0, -98],
      [-40, -90],
      [-52, -112],
    ],
    6,
  );
  cel(ctx, body, coat, {
    sx: 12,
    sy: 6,
    hx: 5,
    hy: 4,
    detail: (c) => {
      const patch = rrect(14, -152, 20, 18, 2);
      c.fillStyle = '#c8503a';
      c.fill(patch);
      c.fillStyle = 'rgba(255,230,200,0.5)';
      c.fillRect(14, -146, 20, 3);
      c.fillRect(22, -152, 3, 18);
      stroke(c, patch, 2);
      const p2 = rrect(-40, -130, 16, 16, 2);
      c.fillStyle = '#5a7ab8';
      c.fill(p2);
      stroke(c, p2, 2);
      c.fillStyle = '#c9a86a';
      c.fillRect(-60, -124, 120, 8);
      c.strokeStyle = 'rgba(42,27,18,0.6)';
      c.lineWidth = 1.5;
      c.strokeRect(-60, -124, 120, 8);
      if (torn) {
        const open = poly(
          [
            [-10, -186],
            [12, -186],
            [26, -140],
            [10, -96],
            [-14, -96],
            [-24, -140],
          ],
          5,
        );
        c.fillStyle = '#e8c052';
        c.fill(open);
        c.strokeStyle = '#a07a2a';
        c.lineWidth = 1.8;
        const r = srand(61);
        c.beginPath();
        for (let i = 0; i < 30; i++) {
          const x = -18 + r() * 38;
          const y = -180 + r() * 80;
          c.moveTo(x, y);
          c.lineTo(x + (r() - 0.5) * 16, y + (r() - 0.5) * 16);
        }
        c.stroke();
        stroke(c, open, 3);
      } else {
        for (const y of [-168, -142]) {
          c.fillStyle = '#d9b36a';
          c.beginPath();
          c.arc(0, y, 4.5, 0, Math.PI * 2);
          c.fill();
          stroke(c, circle(0, y, 4.5), 2);
        }
      }
    },
  });
  if (torn) {
    straw(ctx, 2, -150, -1, -0.4, 8, 30);
    straw(ctx, 6, -130, 1, -0.2, 8, 30);
  }
  // burlap head
  straw(ctx, 0, -186, 0, 1, 5, 12);
  const head = poly(
    [
      [-32, -222],
      [-26, -244],
      [0, -250],
      [26, -246],
      [34, -220],
      [28, -196],
      [0, -186],
      [-28, -194],
    ],
    10,
  );
  cel(ctx, head, tones(0xdcb97e, 0.38, 0.35), {
    sx: 9,
    sy: 6,
    hx: 4,
    hy: 4,
    detail: (c) => {
      c.strokeStyle = 'rgba(120,80,40,0.25)';
      c.lineWidth = 1.2;
      c.beginPath();
      for (let y = -248; y < -186; y += 5) {
        c.moveTo(-36, y);
        c.lineTo(36, y + 2);
      }
      c.stroke();
      c.fillStyle = '#e88a6a';
      c.globalAlpha = 0.5;
      c.beginPath();
      c.arc(-20, -205, 5, 0, Math.PI * 2);
      c.arc(22, -203, 5, 0, Math.PI * 2);
      c.fill();
      c.globalAlpha = 1;
    },
  });
  for (const [x, y, rr] of [
    [-12, -222, 6.5],
    [13, -219, 7.5],
  ] as const) {
    const eye = circle(x, y, rr);
    ctx.fillStyle = '#34282a';
    ctx.fill(eye);
    ctx.beginPath();
    ctx.moveTo(x - 3, y - 3);
    ctx.lineTo(x + 3, y + 3);
    ctx.moveTo(x + 3, y - 3);
    ctx.lineTo(x - 3, y + 3);
    ctx.strokeStyle = '#d9b36a';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-18, -205);
  ctx.quadraticCurveTo(-2, -190, 20, -206);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3.2;
  ctx.stroke();
  ctx.beginPath();
  for (const x of [-12, -4, 4, 12]) {
    ctx.moveTo(x, -203 + Math.abs(x) * 0.2);
    ctx.lineTo(x + 1, -196 + Math.abs(x) * 0.2);
  }
  ctx.lineWidth = 1.8;
  ctx.stroke();
  const nose = poly([
    [-2, -214],
    [5, -212],
    [1, -206],
  ]);
  ctx.fillStyle = '#e07a3a';
  ctx.fill(nose);
  stroke(ctx, nose, 2);
  ctx.beginPath();
  ctx.moveTo(-26, -194);
  ctx.quadraticCurveTo(0, -186, 28, -196);
  ctx.strokeStyle = '#8a5a3a';
  ctx.lineWidth = 3;
  ctx.stroke();
  straw(ctx, -30, -236, -1, -0.6, 4, 12);
  straw(ctx, 32, -232, 1, -0.5, 4, 12);
}

export function scarecrowHat(ctx: Ctx2D): void {
  const hat = tones(0xe0bd6c, 0.4, 0.4);
  const crown = new Path2D();
  crown.moveTo(-26, -6);
  crown.quadraticCurveTo(-32, -44, -6, -48);
  crown.quadraticCurveTo(2, -40, 8, -48);
  crown.quadraticCurveTo(30, -48, 26, -6);
  crown.closePath();
  cel(ctx, crown, hat, {
    sx: 8,
    sy: 4,
    hx: 4,
    hy: 3,
    detail: (c) => {
      c.strokeStyle = 'rgba(140,90,30,0.4)';
      c.lineWidth = 1.4;
      c.beginPath();
      for (let x = -28; x < 30; x += 6) {
        c.moveTo(x, -50);
        c.lineTo(x + 3, -4);
      }
      c.stroke();
      c.fillStyle = '#b8402e';
      c.fillRect(-34, -17, 68, 10);
      c.fillStyle = '#3a2418';
      c.beginPath();
      c.ellipse(10, -32, 5, 4, 0.3, 0, Math.PI * 2);
      c.fill();
    },
  });
  const brim = new Path2D();
  brim.moveTo(-52, -2);
  brim.quadraticCurveTo(-40, -14, 0, -10);
  brim.quadraticCurveTo(40, -14, 53, 6);
  brim.quadraticCurveTo(30, 13, 0, 8);
  brim.quadraticCurveTo(-36, 10, -52, -2);
  brim.closePath();
  cel(ctx, brim, hat, { sx: 4, sy: 5, hx: 2, hy: 3 });
  const feather = new Path2D();
  feather.moveTo(18, -14);
  feather.quadraticCurveTo(26, -46, 50, -50);
  feather.quadraticCurveTo(44, -24, 18, -14);
  feather.closePath();
  cel(ctx, feather, tones(0x3fa7b5), {
    sx: 3,
    sy: 3,
    hx: 2,
    hy: 2,
    lw: 2.8,
    detail: (c) => {
      c.strokeStyle = 'rgba(20,50,60,0.6)';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(19, -15);
      c.quadraticCurveTo(32, -34, 48, -48);
      c.stroke();
    },
  });
}

// ------------------------------------------------------------------ pumpkin

const ORANGE = tones(0xf08a2a, 0.4, 0.4);

function pumpkinWhole(ctx: Ctx2D, carved: boolean): void {
  if (carved) glowDot(ctx, 0, -36, 54, 0xffa030, 0.35);
  const stem = new Path2D();
  stem.moveTo(-5, -64);
  stem.quadraticCurveTo(-6, -80, 6, -88);
  stem.lineTo(12, -82);
  stem.quadraticCurveTo(4, -76, 5, -64);
  stem.closePath();
  cel(ctx, stem, tones(0x6f7a3a), { sx: 3, sy: 2, hx: 2, hy: 1, lw: 3 });
  ctx.beginPath();
  ctx.moveTo(6, -70);
  ctx.bezierCurveTo(24, -80, 30, -64, 20, -62);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = '#7a9a3a';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (const [x, rx] of [
    [-28, 24],
    [28, 24],
    [-13, 24],
    [13, 24],
    [0, 19],
  ] as const) {
    cel(ctx, ellipse(x, -34, rx, 33), ORANGE, { sx: 6 + x * 0.1, sy: 4, hx: 3, hy: 3, lw: 3 });
  }
  if (carved) {
    const face = new Path2D();
    face.moveTo(-26, -40);
    face.lineTo(-10, -54);
    face.lineTo(-6, -36);
    face.closePath();
    face.moveTo(26, -40);
    face.lineTo(10, -54);
    face.lineTo(6, -36);
    face.closePath();
    face.moveTo(-3, -34);
    face.lineTo(3, -34);
    face.lineTo(0, -28);
    face.closePath();
    face.moveTo(-32, -24);
    face.quadraticCurveTo(0, -2, 32, -24);
    face.quadraticCurveTo(16, -18, 10, -20);
    face.lineTo(8, -14);
    face.lineTo(2, -16);
    face.quadraticCurveTo(-14, -16, -32, -24);
    face.closePath();
    const g = ctx.createRadialGradient(0, -30, 4, 0, -30, 34);
    g.addColorStop(0, '#fff7c0');
    g.addColorStop(1, '#ffb52a');
    ctx.fillStyle = g;
    ctx.fill(face);
    stroke(ctx, face, 3);
  }
}

export function pumpkin(ctx: Ctx2D, req: EnvFrameRequest): void {
  const carved = req.frame === 1;
  contactShadow(ctx, 0, -3, 50, 7, 0.35);
  if (req.state === 0) {
    pumpkinWhole(ctx, carved);
    return;
  }
  if (carved) glowDot(ctx, 0, -14, 34, 0xffa030, 0.4);
  const splat = poly(
    [
      [-50, 0],
      [-40, -10],
      [-18, -8],
      [-8, -16],
      [14, -10],
      [36, -14],
      [52, -2],
      [30, 2],
      [-30, 2],
    ],
    6,
  );
  cel(ctx, splat, tones(0xf6a040, 0.35, 0.4), { sx: 4, sy: 3, hx: 2, hy: 2, lw: 3 });
  for (const [x, y, rot] of [
    [-26, -12, -0.4],
    [28, -10, 0.5],
  ] as const) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    const half = new Path2D();
    half.moveTo(-22, 0);
    half.quadraticCurveTo(-22, -26, 0, -28);
    half.quadraticCurveTo(22, -26, 22, 0);
    half.quadraticCurveTo(0, 6, -22, 0);
    half.closePath();
    cel(ctx, half, ORANGE, {
      sx: 5,
      sy: 3,
      hx: 3,
      hy: 3,
      detail: (c) => {
        c.fillStyle = '#ffd27a';
        c.beginPath();
        c.ellipse(0, 0, 18, 6, 0, 0, Math.PI * 2);
        c.fill();
      },
    });
    ctx.restore();
  }
  ctx.fillStyle = '#fff2d0';
  for (const [x, y] of [
    [-6, -6],
    [4, -4],
    [12, -8],
    [-14, -4],
    [20, -3],
  ] as const) {
    const s = ellipse(x, y, 2.6, 1.6, 0.4);
    ctx.fill(s);
    stroke(ctx, s, 1.2);
  }
  const stem = plank(34, -26, 46, -34, 6);
  cel(ctx, stem, tones(0x6f7a3a), { sx: 2, sy: 2, hx: 1, hy: 1, lw: 2.5 });
  if (carved) {
    ctx.fillStyle = '#f2e6c8';
    ctx.fillRect(-4, -22, 8, 12);
    stroke(ctx, rrect(-4, -22, 8, 12, 1), 2);
    glowDot(ctx, 0, -26, 8, 0xfff0a0, 0.9);
  }
}

// ------------------------------------------------------------------ mushroom

function shroom(
  ctx: Ctx2D,
  x: number,
  h: number,
  capR: number,
  glow: boolean,
  squashed: boolean,
  seed: number,
): void {
  const r = srand(seed);
  const capT = glow ? tones(0x2fb8c8, 0.45, 0.45) : tones(0xd8402f, 0.4, 0.35);
  const stemT = glow ? tones(0xc4e8f0, 0.35, 0.3) : tones(0xf1e4cc, 0.35, 0.3);
  if (squashed) {
    const stem = poly(
      [
        [x - 6, 0],
        [x + 6, 0],
        [x + 10, -h * 0.3],
        [x - 4, -h * 0.35],
      ],
      3,
    );
    cel(ctx, stem, stemT, { sx: 3, sy: 0, hx: 2, hy: 0, lw: 3 });
    const cap = ellipse(x + 4, -h * 0.35, capR * 1.25, capR * 0.32, 0.12);
    if (glow) glowDot(ctx, x, -h * 0.3, capR * 1.2, 0x7fe3e6, 0.3);
    cel(ctx, cap, capT, { sx: 4, sy: 3, hx: 2, hy: 2, lw: 3 });
    return;
  }
  const stem = new Path2D();
  stem.moveTo(x - 8, 0);
  stem.quadraticCurveTo(x - 10, -h * 0.5, x - 6, -h);
  stem.lineTo(x + 6, -h);
  stem.quadraticCurveTo(x + 9, -h * 0.5, x + 8, 0);
  stem.closePath();
  cel(ctx, stem, stemT, { sx: 4, sy: 0, hx: 2, hy: 0, lw: 3 });
  if (glow) glowDot(ctx, x, -h - capR * 0.3, capR * 1.55, 0x7fe3e6, 0.45);
  const cap = new Path2D();
  cap.moveTo(x - capR, -h + 4);
  cap.quadraticCurveTo(x - capR * 1.02, -h - capR * 0.95, x, -h - capR * 0.95);
  cap.quadraticCurveTo(x + capR * 1.02, -h - capR * 0.95, x + capR, -h + 4);
  cap.quadraticCurveTo(x, -h + 11, x - capR, -h + 4);
  cap.closePath();
  cel(ctx, cap, capT, {
    sx: capR * 0.25,
    sy: capR * 0.15,
    hx: capR * 0.12,
    hy: capR * 0.12,
    detail: (c) => {
      c.fillStyle = glow ? '#d8fff6' : '#fff6ea';
      const n = 3 + Math.floor(capR / 8);
      for (let i = 0; i < n; i++) {
        const a = Math.PI * (1.1 + r() * 0.8);
        const d = capR * (0.3 + r() * 0.55);
        const s = capR * (0.1 + r() * 0.1);
        c.beginPath();
        c.ellipse(x + Math.cos(a) * d, -h + Math.sin(a) * d * 0.8, s, s * 0.8, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = glow ? 'rgba(160,255,240,0.7)' : 'rgba(90,30,30,0.35)';
      c.beginPath();
      c.ellipse(x, -h + 5, capR * 0.85, 3, 0, 0, Math.PI * 2);
      c.fill();
    },
  });
}

export function mushroom(ctx: Ctx2D, req: EnvFrameRequest): void {
  const glow = req.frame === 1;
  const sq = req.state === 1;
  contactShadow(ctx, 0, -3, 42, 6, 0.35);
  shroom(ctx, -24, 34, 18, glow, sq, 1);
  shroom(ctx, 6, 50, 30, glow, sq, 2);
  shroom(ctx, 32, 22, 13, glow, sq, 3);
  ctx.beginPath();
  for (const [x, l] of [
    [-36, 12],
    [-12, 10],
    [18, 14],
    [42, 9],
  ] as const) {
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x - 2, -l * 0.5, x - 4, -l);
    ctx.moveTo(x + 3, 0);
    ctx.quadraticCurveTo(x + 4, -l * 0.5, x + 7, -l * 0.9);
  }
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 4.5;
  ctx.stroke();
  ctx.strokeStyle = glow ? '#3f7a8a' : '#6f8f3f';
  ctx.lineWidth = 2.2;
  ctx.stroke();
}
