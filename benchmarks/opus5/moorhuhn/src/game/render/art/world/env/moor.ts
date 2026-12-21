/**
 * Moor farm props: windmill (+blades), fence, cans, warning sign, hay cart (+wheel).
 * Painters draw relative to the sprite origin (index.ts translates there).
 */
import type { Ctx2D, EnvFrameRequest } from '../../contracts';
import { css } from '../kit';
import {
  OUT,
  cel,
  circle,
  contactShadow,
  grain,
  nail,
  plank,
  poly,
  rrect,
  srand,
  stroke,
  tones,
} from './style';

const WOOD = tones(0x94683f);
const WOOD_DARK = tones(0x6e4c33);
const IRON = tones(0x4d525c, 0.35, 0.35);
const STONE = tones(0x8e877c, 0.4, 0.35);
const HAY = tones(0xe8c35a, 0.38, 0.4);

function tuft(ctx: Ctx2D, x: number, y: number, s: number): void {
  ctx.lineCap = 'round';
  const blades: [number, number][] = [
    [-8, -14],
    [-3, -20],
    [2, -17],
    [7, -12],
  ];
  ctx.beginPath();
  for (const [dx, dy] of blades) {
    ctx.moveTo(x + dx * 0.4 * s, y);
    ctx.quadraticCurveTo(x + dx * 0.6 * s, y + dy * 0.5 * s, x + dx * s, y + dy * s);
  }
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#6f8f3f';
  ctx.lineWidth = 2.4;
  ctx.stroke();
}

// ------------------------------------------------------------------ windmill

export function windmill(ctx: Ctx2D): void {
  const r = srand(3);
  contactShadow(ctx, 0, -4, 115, 12, 0.35);
  const plinth = poly(
    [
      [-86, 0],
      [-80, -36],
      [82, -36],
      [88, 0],
    ],
    5,
  );
  cel(ctx, plinth, STONE, {
    sx: 10,
    sy: 0,
    hx: 5,
    hy: 3,
    detail: (c) => {
      c.strokeStyle = 'rgba(42,27,18,0.45)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-90, -18);
      c.lineTo(90, -18);
      for (let x = -70; x < 90; x += 34) {
        c.moveTo(x, -36);
        c.lineTo(x, -18);
        c.moveTo(x + 17, -18);
        c.lineTo(x + 17, 0);
      }
      c.stroke();
    },
  });
  const tower = new Path2D();
  tower.moveTo(-72, -32);
  tower.quadraticCurveTo(-62, -170, -40, -292);
  tower.lineTo(52, -292);
  tower.quadraticCurveTo(68, -170, 76, -32);
  tower.closePath();
  cel(ctx, tower, WOOD, {
    sx: 18,
    sy: 0,
    hx: 8,
    hy: 0,
    detail: (c) => {
      c.strokeStyle = 'rgba(42,27,18,0.38)';
      c.lineWidth = 2;
      c.beginPath();
      for (let x = -64; x <= 72; x += 17) {
        c.moveTo(x, -32);
        c.quadraticCurveTo(x * 0.9, -170, x * 0.62 + 6, -292);
      }
      c.stroke();
      grain(c, r, -70, -290, 140, 250, 'rgba(255,230,190,0.18)', true, 8);
      c.fillStyle = 'rgba(42,27,18,0.35)';
      c.fillRect(-80, -128, 160, 9);
      c.fillRect(-80, -222, 160, 8);
    },
  });
  // door
  const door = new Path2D();
  door.moveTo(-20, -34);
  door.lineTo(-20, -78);
  door.arc(0, -78, 20, Math.PI, 0);
  door.lineTo(20, -34);
  door.closePath();
  cel(ctx, door, tones(0x5a3b2a), {
    sx: 5,
    sy: 3,
    hx: 3,
    hy: 3,
    detail: (c) => {
      c.strokeStyle = 'rgba(20,10,5,0.5)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-7, -34);
      c.lineTo(-7, -96);
      c.moveTo(7, -34);
      c.lineTo(7, -96);
      c.stroke();
    },
  });
  nail(ctx, 12, -58, 2.5);
  // warm window
  const win = circle(-4, -202, 14);
  const wg = ctx.createRadialGradient(-6, -204, 2, -4, -202, 14);
  wg.addColorStop(0, '#fff2b8');
  wg.addColorStop(1, '#f0a040');
  ctx.fillStyle = wg;
  ctx.fill(win);
  ctx.beginPath();
  ctx.moveTo(-18, -202);
  ctx.lineTo(10, -202);
  ctx.moveTo(-4, -216);
  ctx.lineTo(-4, -188);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3;
  ctx.stroke();
  stroke(ctx, win, 3.5);
  // cap roof with a patch
  const roof = new Path2D();
  roof.moveTo(-74, -280);
  roof.quadraticCurveTo(-68, -352, -8, -392);
  roof.quadraticCurveTo(10, -400, 22, -390);
  roof.quadraticCurveTo(72, -350, 86, -280);
  roof.quadraticCurveTo(6, -266, -74, -280);
  roof.closePath();
  cel(ctx, roof, tones(0x9c4b36), {
    sx: 14,
    sy: 4,
    hx: 7,
    hy: 6,
    detail: (c) => {
      c.strokeStyle = 'rgba(42,20,14,0.4)';
      c.lineWidth = 2;
      for (let y = -290; y > -385; y -= 15) {
        c.beginPath();
        for (let x = -80; x < 90; x += 16) c.arc(x + 8, y, 8, 0, Math.PI);
        c.stroke();
      }
      const patch = rrect(22, -350, 28, 24, 3);
      c.fillStyle = '#c59a62';
      c.fill(patch);
      stroke(c, patch, 2.5);
      c.beginPath();
      for (let i = 0; i < 4; i++) {
        c.moveTo(24 + i * 7, -354);
        c.lineTo(26 + i * 7, -346);
      }
      c.stroke();
    },
  });
  // hub cap
  cel(ctx, circle(0, -330, 17), IRON, { sx: 4, sy: 4, hx: 3, hy: 3 });
  nail(ctx, 0, -330, 4.5);
}

export function windmillBlades(ctx: Ctx2D): void {
  const cloth = tones(0xecdcb8, 0.35, 0.35);
  const spar = tones(0x7a5436);
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    const sp = rrect(-5, -156, 10, 146, 3);
    cel(ctx, sp, spar, { sx: 3, sy: 0, hx: 2, hy: 0, lw: 3 });
    const sail = new Path2D();
    sail.moveTo(6, -150);
    sail.lineTo(44, -146);
    sail.quadraticCurveTo(36, -104, 40, -64);
    sail.lineTo(6, -58);
    sail.quadraticCurveTo(13, -104, 6, -150);
    sail.closePath();
    cel(ctx, sail, cloth, {
      sx: 6,
      sy: 2,
      hx: 3,
      hy: 2,
      lw: 3,
      detail: (c) => {
        if (i === 1) {
          c.fillStyle = '#c88a5a';
          c.fillRect(16, -120, 16, 18);
          c.strokeStyle = 'rgba(42,27,18,0.6)';
          c.lineWidth = 1.5;
          c.strokeRect(16, -120, 16, 18);
        }
        c.fillStyle = 'rgba(120,90,70,0.18)';
        c.fillRect(6, -104, 40, 4);
      },
    });
    // lattice
    ctx.beginPath();
    ctx.moveTo(44, -148);
    ctx.lineTo(42, -40);
    ctx.moveTo(6, -40);
    ctx.lineTo(42, -40);
    for (let y = -56; y > -150; y -= 22) {
      ctx.moveTo(6, y);
      ctx.lineTo(42, y + 2);
    }
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = '#8a6444';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  }
  cel(ctx, circle(0, 0, 20), tones(0x5a3b2a), { sx: 5, sy: 5, hx: 3, hy: 3 });
  nail(ctx, 0, 0, 5);
}

// ------------------------------------------------------------------ fence + cans

export function fence(ctx: Ctx2D, req: EnvFrameRequest): void {
  const r = srand(7);
  contactShadow(ctx, 0, -2, 180, 10, 0.3);
  const post = (x: number, top: number, lean: number, broken: boolean): void => {
    const p = broken
      ? poly([
          [x - 9, 2],
          [x + 9, 2],
          [x + 8 + lean, top + 8],
          [x + 3 + lean, top],
          [x - 1 + lean, top + 10],
          [x - 5 + lean, top + 2],
          [x - 8 + lean, top + 9],
        ])
      : poly([
          [x - 9, 2],
          [x + 9, 2],
          [x + 8 + lean, top + 6],
          [x + 1 + lean, top],
          [x - 8 + lean, top + 6],
        ]);
    cel(ctx, p, WOOD_DARK, {
      sx: 5,
      sy: 0,
      hx: 3,
      hy: 0,
      detail: (c) => grain(c, r, x - 9, top, 18, -top, 'rgba(20,10,5,0.35)', true, 2),
    });
    tuft(ctx, x - 6, 2, 1);
    tuft(ctx, x + 8, 2, 0.8);
  };
  const rail = (x0: number, y0: number, x1: number, y1: number, th: number): void => {
    cel(ctx, plank(x0, y0, x1, y1, th), WOOD, {
      sx: 0,
      sy: 4,
      hx: 0,
      hy: 3,
      detail: (c) =>
        grain(
          c,
          r,
          Math.min(x0, x1),
          Math.min(y0, y1) - th / 2,
          Math.abs(x1 - x0),
          th,
          'rgba(42,27,18,0.3)',
          false,
          3,
        ),
    });
  };
  if (req.state === 0) {
    post(-160, -112, -2, false);
    post(-2, -116, 2, false);
    post(158, -110, -3, false);
    rail(-186, -89, 186, -89, 14);
    rail(-180, -44, 182, -52, 12);
    cel(ctx, plank(-150, -52, -12, -84, 8), WOOD_DARK, { sx: 0, sy: 3, hx: 0, hy: 2, lw: 3 });
    for (const [x, y] of [
      [-160, -89],
      [-2, -89],
      [158, -89],
      [-160, -45],
      [-2, -48],
      [158, -52],
    ] as const)
      nail(ctx, x, y, 2.4);
  } else {
    post(-160, -66, -8, true);
    post(-2, -104, 14, false);
    post(158, -44, 4, true);
    rail(-184, -70, -40, -22, 14);
    rail(18, -8, 176, -40, 14);
    rail(-120, -8, 30, -14, 12);
    cel(ctx, plank(60, -6, 150, -2, 8), WOOD_DARK, { sx: 0, sy: 3, hx: 0, hy: 2, lw: 3 });
    ctx.fillStyle = '#c89a68';
    for (const [x, y, a] of [
      [-60, -10, 0.4],
      [96, -18, -0.8],
      [-110, -20, 1.2],
      [40, -26, 2],
    ] as const) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      const sp = poly([
        [-10, 0],
        [10, -2],
        [12, 2],
        [-8, 3],
      ]);
      ctx.fill(sp);
      stroke(ctx, sp, 2);
      ctx.restore();
    }
  }
}

const LABELS = [0xd8452f, 0x4f9a46, 0x3f6fc4];

export function can(ctx: Ctx2D, req: EnvFrameRequest): void {
  const label = LABELS[req.frame % 3]!;
  const body = poly([
    [-14, -46],
    [14, -46],
    [14, -32],
    [9, -27],
    [14, -21],
    [14, -4],
    [-14, -4],
  ]);
  cel(ctx, body, tones(0xc3c9cf, 0.42, 0.5), {
    sx: 7,
    sy: 0,
    hx: 4,
    hy: 0,
    detail: (c) => {
      c.beginPath();
      c.moveTo(-16, -37);
      c.lineTo(16, -38);
      c.lineTo(16, -15);
      c.lineTo(4, -15);
      c.lineTo(0, -19);
      c.lineTo(-4, -14);
      c.lineTo(-16, -14);
      c.closePath();
      c.fillStyle = css(label);
      c.fill();
      c.fillStyle = 'rgba(40,20,70,0.28)';
      c.fillRect(5, -40, 12, 28);
      c.beginPath();
      c.arc(-3, -27, 6, 0, Math.PI * 2);
      c.fillStyle = '#fff4dc';
      c.fill();
      c.beginPath();
      c.moveTo(-7, -27);
      c.quadraticCurveTo(-3, -32, 1, -27);
      c.quadraticCurveTo(-3, -22, -7, -27);
      c.lineTo(-9, -30);
      c.moveTo(-7, -27);
      c.lineTo(-9, -24);
      c.fillStyle = css(label);
      c.fill();
      c.strokeStyle = 'rgba(42,27,18,0.35)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(-14, -42);
      c.lineTo(14, -42);
      c.moveTo(-14, -8);
      c.lineTo(14, -8);
      c.stroke();
    },
  });
  const rim = new Path2D();
  rim.ellipse(0, -46, 14, 4, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#e6eaee';
  ctx.fill(rim);
  stroke(ctx, rim, 2.5);
  const bottom = new Path2D();
  bottom.ellipse(0, -4, 14, 3.5, 0, 0, Math.PI);
  stroke(ctx, bottom, 3);
}

// ------------------------------------------------------------------ sign

function signBoard(ctx: Ctx2D, clip: Path2D | null): void {
  const r = srand(21);
  const board = poly(
    [
      [-62, -34],
      [60, -37],
      [63, 34],
      [-60, 36],
    ],
    5,
  );
  ctx.save();
  if (clip) ctx.clip(clip);
  cel(ctx, board, tones(0x9a7048), {
    sx: 6,
    sy: 6,
    hx: 3,
    hy: 3,
    outline: false,
    detail: (c) => {
      grain(c, r, -60, -34, 120, 70, 'rgba(42,27,18,0.35)', false, 6);
      c.strokeStyle = 'rgba(42,27,18,0.5)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-62, 1);
      c.lineTo(62, -1);
      c.stroke();
      // painted bird, crossed out
      c.fillStyle = 'rgba(248,242,226,0.92)';
      c.beginPath();
      c.ellipse(-16, 6, 18, 14, 0, 0, Math.PI * 2);
      c.arc(2, -10, 10, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#f0a030';
      c.beginPath();
      c.moveTo(11, -13);
      c.lineTo(23, -9);
      c.lineTo(11, -5);
      c.fill();
      c.fillStyle = OUT;
      c.beginPath();
      c.arc(4, -12, 2.4, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(42,27,18,0.7)';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(-18, 4, 9, 0.2, 2.2);
      c.stroke();
      c.strokeStyle = '#d23a2a';
      c.lineWidth = 7;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-40, -22);
      c.lineTo(20, 26);
      c.moveTo(20, -22);
      c.lineTo(-40, 26);
      c.stroke();
      c.fillStyle = '#d23a2a';
      c.fillRect(34, -24, 6, 30);
      c.fillRect(46, -24, 6, 30);
      c.beginPath();
      c.arc(37, 15, 3.6, 0, Math.PI * 2);
      c.arc(49, 15, 3.6, 0, Math.PI * 2);
      c.fill();
    },
  });
  stroke(ctx, board, 3.5);
  ctx.restore();
}

export function sign(ctx: Ctx2D, req: EnvFrameRequest): void {
  contactShadow(ctx, 0, -2, 40, 7, 0.35);
  cel(
    ctx,
    poly([
      [-7, 2],
      [7, 2],
      [6, -152],
      [-6, -150],
    ]),
    WOOD_DARK,
    { sx: 4, sy: 0, hx: 2, hy: 0 },
  );
  tuft(ctx, -8, 2, 1.1);
  tuft(ctx, 9, 2, 0.9);
  ctx.save();
  ctx.translate(0, -118);
  ctx.rotate(-0.06);
  if (req.state === 0) {
    signBoard(ctx, null);
    nail(ctx, -52, -26);
    nail(ctx, 52, 26);
    nail(ctx, 0, -28);
  } else {
    const crack: [number, number][] = [
      [10, -44],
      [16, -20],
      [6, -2],
      [18, 14],
      [8, 44],
    ];
    signBoard(ctx, poly([[-80, -50], ...crack, [-80, 50]]));
    nail(ctx, -52, -26);
    ctx.save();
    ctx.translate(14, -28);
    ctx.rotate(0.9);
    ctx.translate(-14, 28);
    signBoard(ctx, poly([[80, -50], [80, 50], ...crack.slice().reverse()]));
    ctx.restore();
    nail(ctx, 14, -28, 3);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ cart

export function cart(ctx: Ctx2D, req: EnvFrameRequest): void {
  const r = srand(31);
  contactShadow(ctx, 0, -3, 150, 12, 0.35);
  const stone = poly(
    [
      [18, 0],
      [68, 0],
      [58, -22],
      [28, -17],
    ],
    4,
  );
  if (req.state === 0) {
    cel(ctx, plank(-96, -78, -150, -30, 8), WOOD_DARK, { sx: 0, sy: 3, hx: 0, hy: 2, lw: 3 });
    cel(ctx, rrect(-104, -52, 208, 11, 3), WOOD_DARK, { sx: 0, sy: 4, hx: 0, hy: 2 });
    const hay = new Path2D();
    hay.moveTo(-132, -124);
    hay.bezierCurveTo(-130, -160, -80, -176, -40, -168);
    hay.bezierCurveTo(-10, -190, 50, -184, 70, -166);
    hay.bezierCurveTo(110, -170, 136, -150, 132, -124);
    hay.closePath();
    cel(ctx, hay, HAY, {
      sx: 10,
      sy: 8,
      hx: 6,
      hy: 5,
      detail: (c) => {
        c.strokeStyle = 'rgba(150,100,30,0.55)';
        c.lineWidth = 1.6;
        c.beginPath();
        for (let i = 0; i < 40; i++) {
          const x = -120 + r() * 240;
          const y = -170 + r() * 46;
          c.moveTo(x, y);
          c.lineTo(x + (r() - 0.5) * 22, y + 6 + r() * 6);
        }
        c.stroke();
      },
    });
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const x = -110 + i * 28;
      ctx.moveTo(x, -170 + Math.abs(Math.sin(i)) * 10);
      ctx.lineTo(x + (r() - 0.5) * 18, -186 + Math.abs(Math.sin(i)) * 10);
    }
    ctx.stroke();
    const bed = poly(
      [
        [-142, -130],
        [142, -130],
        [132, -60],
        [-132, -60],
      ],
      3,
    );
    cel(ctx, bed, WOOD, {
      sx: 14,
      sy: 6,
      hx: 6,
      hy: 4,
      detail: (c) => {
        c.strokeStyle = 'rgba(42,27,18,0.5)';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(-150, -106);
        c.lineTo(150, -106);
        c.moveTo(-150, -83);
        c.lineTo(150, -83);
        c.stroke();
        grain(c, r, -140, -130, 280, 70, 'rgba(42,27,18,0.25)', false, 8);
        c.fillStyle = 'rgba(42,27,18,0.35)';
        for (const x of [-136, -48, 40, 124]) c.fillRect(x, -130, 12, 70);
      },
    });
    cel(ctx, plank(-150, -130, 150, -130, 10), WOOD_DARK, { sx: 0, sy: 3, hx: 0, hy: 2, lw: 3 });
    cel(ctx, plank(-92, -72, -152, -22, 9), WOOD, { sx: 0, sy: 3, hx: 0, hy: 2, lw: 3 });
    for (const x of [-130, -44, 44, 130]) nail(ctx, x, -118);
    cel(ctx, stone, STONE, { sx: 6, sy: 4, hx: 3, hy: 3 });
  } else {
    const hay = new Path2D();
    hay.moveTo(-60, 0);
    hay.bezierCurveTo(-50, -40, 40, -46, 120, -12);
    hay.lineTo(130, 0);
    hay.closePath();
    cel(ctx, hay, HAY, { sx: 8, sy: 6, hx: 5, hy: 4 });
    cel(
      ctx,
      poly(
        [
          [-150, -2],
          [-20, -8],
          [-34, -64],
          [-146, -52],
        ],
        3,
      ),
      WOOD,
      {
        sx: 10,
        sy: 5,
        hx: 5,
        hy: 3,
        detail: (c) => grain(c, r, -150, -64, 130, 60, 'rgba(42,27,18,0.35)', false, 5),
      },
    );
    for (const [x0, y0, x1, y1, th] of [
      [-10, -4, 110, -40, 14],
      [30, -8, 150, -2, 12],
      [-140, -70, -40, -110, 12],
      [60, -60, 120, -100, 10],
      [-60, -20, 10, -70, 10],
    ] as const) {
      cel(ctx, plank(x0, y0, x1, y1, th), WOOD, { sx: 0, sy: 4, hx: 0, hy: 2, lw: 3 });
    }
    cel(ctx, plank(-100, -20, -150, -8, 8), WOOD_DARK, { sx: 0, sy: 3, hx: 0, hy: 2, lw: 3 });
    cel(ctx, stone, STONE, { sx: 6, sy: 4, hx: 3, hy: 3 });
  }
}

export function cartWheel(ctx: Ctx2D): void {
  const ring = new Path2D();
  ring.arc(0, 0, 45, 0, Math.PI * 2);
  ring.moveTo(33, 0);
  ring.arc(0, 0, 33, 0, Math.PI * 2, true);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    ctx.moveTo(Math.cos(a) * 9, Math.sin(a) * 9);
    ctx.lineTo(Math.cos(a) * 36, Math.sin(a) * 36);
  }
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.strokeStyle = '#8a6444';
  ctx.lineWidth = 5.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,230,190,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  cel(ctx, ring, tones(0x8a6444), {
    sx: 7,
    sy: 7,
    hx: 3,
    hy: 3,
    detail: (c) => {
      c.beginPath();
      c.arc(0, 0, 41, 0, Math.PI * 2);
      c.strokeStyle = '#4a4f58';
      c.lineWidth = 8;
      c.stroke();
      c.strokeStyle = 'rgba(220,225,235,0.5)';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, 43, Math.PI * 1.05, Math.PI * 1.6);
      c.stroke();
    },
  });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    nail(ctx, Math.cos(a) * 41, Math.sin(a) * 41, 1.8);
  }
  cel(ctx, circle(0, 0, 12), WOOD_DARK, { sx: 3, sy: 3, hx: 2, hy: 2 });
  nail(ctx, 0, 0, 3.5);
}
