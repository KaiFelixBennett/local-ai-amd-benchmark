/**
 * Bog and night props: dead tree, reeds, frog, wisp, runestone, chapel arch.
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
  srand,
  stroke,
  tones,
} from './style';
import type { Tones } from './style';

const TEAL = 0x7fe3c6;

// ------------------------------------------------------------------ dead tree

interface Limb {
  pts: readonly (readonly [number, number])[];
  w0: number;
  w1: number;
}

function limbPass(
  ctx: Ctx2D,
  limbs: readonly Limb[],
  color: string,
  extra: number,
  scale: number,
  dx: number,
  dy: number,
): void {
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const l of limbs) {
    const n = l.pts.length - 1;
    for (let i = 0; i < n; i++) {
      const a = l.pts[i]!;
      const b = l.pts[i + 1]!;
      const w = l.w0 + (l.w1 - l.w0) * ((i + 0.5) / n);
      ctx.beginPath();
      ctx.moveTo(a[0] + dx, a[1] + dy);
      ctx.lineTo(b[0] + dx, b[1] + dy);
      ctx.lineWidth = Math.max(1, w * scale + extra);
      ctx.stroke();
    }
  }
}

export function deadTree(ctx: Ctx2D, req: EnvFrameRequest): void {
  const night = req.frame === 1;
  const bark: Tones = night
    ? { base: '#34406e', shadow: '#1d2448', light: '#8fb0ff' }
    : tones(0x7a5a44, 0.42, 0.38);
  const r = srand(91);
  contactShadow(ctx, 0, -4, 150, 14, 0.35);
  const limbs: Limb[] = [
    {
      pts: [
        [10, -318],
        [60, -372],
        [118, -418],
        [158, -452],
        [180, -470],
      ],
      w0: 30,
      w1: 8,
    },
    {
      pts: [
        [-22, -326],
        [-70, -390],
        [-118, -420],
        [-160, -470],
      ],
      w0: 26,
      w1: 6,
    },
    {
      pts: [
        [0, -332],
        [-8, -420],
        [12, -500],
        [-6, -556],
      ],
      w0: 26,
      w1: 5,
    },
    {
      pts: [
        [62, -374],
        [78, -426],
        [66, -462],
      ],
      w0: 11,
      w1: 3,
    },
    {
      pts: [
        [-118, -420],
        [-168, -414],
        [-196, -434],
      ],
      w0: 10,
      w1: 3,
    },
    {
      pts: [
        [6, -470],
        [44, -510],
        [58, -540],
      ],
      w0: 10,
      w1: 3,
    },
    {
      pts: [
        [-60, -380],
        [-96, -366],
      ],
      w0: 9,
      w1: 3,
    },
  ];
  limbPass(ctx, limbs, OUT, 7, 1, 0, 0);
  const trunk = new Path2D();
  trunk.moveTo(-122, 2);
  trunk.quadraticCurveTo(-70, -6, -56, -56);
  trunk.bezierCurveTo(-64, -160, -42, -270, -26, -344);
  trunk.lineTo(30, -344);
  trunk.bezierCurveTo(44, -260, 56, -150, 52, -60);
  trunk.quadraticCurveTo(72, -8, 128, 2);
  trunk.closePath();
  cel(ctx, trunk, bark, {
    sx: 24,
    sy: 0,
    hx: 9,
    hy: 0,
    lw: 4,
    detail: (c) => {
      c.strokeStyle = night ? 'rgba(10,14,34,0.5)' : 'rgba(42,27,18,0.45)';
      c.lineWidth = 2.5;
      c.beginPath();
      for (let i = 0; i < 9; i++) {
        const x = -46 + i * 11 + r() * 6;
        c.moveTo(x + r() * 10, -10 - r() * 20);
        c.bezierCurveTo(x - 6, -120, x + 10, -220, x * 0.5, -340);
      }
      c.stroke();
      c.beginPath();
      c.ellipse(26, -140, 9, 14, 0.3, 0, Math.PI * 2);
      c.stroke();
    },
  });
  // roots
  for (const [x0, x1] of [
    [-40, -150],
    [40, 150],
    [-10, -60],
  ] as const) {
    const root = new Path2D();
    root.moveTo(x0 - 12, -18);
    root.quadraticCurveTo((x0 + x1) / 2, -26, x1, 2);
    root.lineTo(x0 + 12, 2);
    root.closePath();
    cel(ctx, root, bark, { sx: 5, sy: 4, hx: 3, hy: 3 });
  }
  limbPass(ctx, limbs, bark.base, 0, 1, 0, 0);
  limbPass(ctx, limbs, bark.light, 0, 0.3, -3, -3);
  limbPass(ctx, limbs, bark.shadow, 0, 0.25, 3, 3);
  // knot at the branch tip where the rope is tied
  cel(ctx, circle(180, -470, 6), bark, { sx: 2, sy: 2, hx: 1, hy: 1, lw: 3 });
  // hollow
  const hollow = ellipse(-30, -260, 28, 36);
  ctx.fillStyle = night ? '#0a0d1e' : '#1e130e';
  ctx.fill(hollow);
  ctx.save();
  ctx.clip(hollow);
  ctx.fillStyle = night ? 'rgba(80,110,200,0.35)' : 'rgba(120,80,50,0.5)';
  ctx.beginPath();
  ctx.ellipse(-22, -250, 26, 34, 0, 0, Math.PI * 2);
  ctx.ellipse(-30, -260, 28, 36, 0, 0, Math.PI * 2, true);
  ctx.fill();
  ctx.restore();
  stroke(ctx, hollow, 4);
  const lip = new Path2D();
  lip.moveTo(-58, -262);
  lip.quadraticCurveTo(-30, -310, -2, -262);
  ctx.strokeStyle = bark.light;
  ctx.lineWidth = 3;
  ctx.stroke(lip);
}

// ------------------------------------------------------------------ reeds

function leaf(p: Path2D, bx: number, by: number, tx: number, ty: number, w: number, bend: number): void {
  const mx = (bx + tx) / 2 + bend;
  const my = (by + ty) / 2;
  p.moveTo(bx - w, by);
  p.quadraticCurveTo(mx - w * 0.4, my, tx, ty);
  p.quadraticCurveTo(mx + w * 0.4, my, bx + w, by);
  p.closePath();
}

export function reeds(ctx: Ctx2D, req: EnvFrameRequest): void {
  const r = srand(101);
  const flat = req.state === 1;
  contactShadow(ctx, 0, -3, 80, 9, 0.35);
  const green = tones(0x78983f, 0.42, 0.4);
  const head = tones(0x7a4a2a, 0.4, 0.35);
  if (!flat) {
    const back = new Path2D();
    for (let i = 0; i < 14; i++) {
      const bx = (r() - 0.5) * 100;
      leaf(back, bx, 2, bx + (r() - 0.5) * 90, -150 - r() * 70, 5, (r() - 0.5) * 30);
    }
    ctx.fillStyle = '#3f5a2c';
    ctx.fill(back);
    const stalks: [number, number, number][] = [];
    for (let i = 0; i < 6; i++)
      stalks.push([-50 + i * 20 + (r() - 0.5) * 10, (r() - 0.5) * 30, 170 + r() * 40]);
    for (const [x, lean, hh] of stalks) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x + lean * 0.2, -hh * 0.5, x + lean, -hh);
      ctx.moveTo(x + lean, -hh - 30);
      ctx.lineTo(x + lean * 1.02, -hh - 44);
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = '#5f7a34';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      const hp = poly(
        [
          [x + lean - 7, -hh + 2],
          [x + lean - 7, -hh - 26],
          [x + lean, -hh - 34],
          [x + lean + 7, -hh - 26],
          [x + lean + 7, -hh + 2],
        ],
        5,
      );
      cel(ctx, hp, head, { sx: 4, sy: 2, hx: 2, hy: 2, lw: 3 });
    }
    for (let i = 0; i < 9; i++) {
      const bx = (r() - 0.5) * 110;
      const p = new Path2D();
      leaf(p, bx, 4, bx + (r() - 0.5) * 120, -80 - r() * 90, 7, (r() - 0.5) * 40);
      cel(ctx, p, green, { sx: 4, sy: 0, hx: 2, hy: 0, lw: 2.6 });
    }
  } else {
    const mat = ellipse(0, -8, 90, 14);
    cel(ctx, mat, tones(0x5f7a34), { sx: 4, sy: 4, hx: 2, hy: 2, lw: 3 });
    for (let i = 0; i < 12; i++) {
      const bx = -70 + r() * 140;
      const dir = r() < 0.6 ? 1 : -1;
      const p = new Path2D();
      p.moveTo(bx - 5, 0);
      p.quadraticCurveTo(bx, -40 - r() * 20, bx + dir * (60 + r() * 30), -30 - r() * 20);
      p.quadraticCurveTo(bx + 4, -30, bx + 5, 0);
      p.closePath();
      cel(ctx, p, green, { sx: 3, sy: 3, hx: 2, hy: 2, lw: 2.6 });
    }
    for (const [x, y, a] of [
      [-40, -14, 0.1],
      [30, -20, -0.2],
      [70, -10, 0.3],
    ] as const) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 2 + a);
      cel(
        ctx,
        poly(
          [
            [-7, 16],
            [-7, -12],
            [0, -18],
            [7, -12],
            [7, 16],
          ],
          5,
        ),
        head,
        { sx: 3, sy: 2, hx: 2, hy: 1, lw: 3 },
      );
      ctx.restore();
    }
  }
}

// ------------------------------------------------------------------ frog

export function frog(ctx: Ctx2D, req: EnvFrameRequest): void {
  const g = tones(0x5fb04a, 0.42, 0.4);
  const f = req.frame;
  contactShadow(ctx, 0, -2, 30, 5, 0.35);
  if (f === 2) {
    ctx.save();
    ctx.translate(0, -30);
    ctx.rotate(-0.35);
    for (const s of [-1, 1]) {
      cel(ctx, plank(s * 8, 14, s * 22, 30, 7), g, { sx: 2, sy: 2, hx: 1, hy: 1, lw: 3 });
      cel(ctx, ellipse(s * 24, 32, 8, 3), g, { sx: 1, sy: 1, hx: 1, hy: 1, lw: 2.5 });
      cel(ctx, plank(s * 10, -8, s * 20, -22, 5), g, { sx: 1, sy: 1, hx: 1, hy: 1, lw: 2.5 });
    }
    cel(ctx, ellipse(0, 0, 16, 24), g, {
      sx: 5,
      sy: 4,
      hx: 3,
      hy: 3,
      detail: (c) => {
        c.fillStyle = '#d9ef9a';
        c.beginPath();
        c.ellipse(0, 6, 9, 14, 0, 0, Math.PI * 2);
        c.fill();
      },
    });
    for (const s of [-1, 1]) {
      cel(ctx, circle(s * 8, -22, 7), g, { sx: 2, sy: 2, hx: 1, hy: 1, lw: 2.5 });
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(s * 8, -23, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = OUT;
      ctx.beginPath();
      ctx.arc(s * 8, -24, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, -12, 6, 0.2, Math.PI - 0.2);
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
    return;
  }
  for (const s of [-1, 1]) {
    cel(ctx, ellipse(s * 21, -11, 13, 10), g, { sx: 3, sy: 3, hx: 2, hy: 2, lw: 3 });
    cel(ctx, ellipse(s * 26, -2, 9, 3.5), g, { sx: 1, sy: 1, hx: 1, hy: 1, lw: 2.5 });
  }
  cel(ctx, ellipse(0, -24, 24, 20), g, {
    sx: 7,
    sy: 5,
    hx: 3,
    hy: 3,
    detail: (c) => {
      c.fillStyle = '#d9ef9a';
      c.beginPath();
      c.ellipse(0, -14, 15, 10, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(40,90,40,0.5)';
      c.beginPath();
      c.arc(-12, -34, 2.5, 0, Math.PI * 2);
      c.arc(10, -36, 2, 0, Math.PI * 2);
      c.fill();
    },
  });
  for (const s of [-1, 1]) cel(ctx, ellipse(s * 9, -5, 5, 4), g, { sx: 1, sy: 1, hx: 1, hy: 1, lw: 2.5 });
  if (f === 1) {
    const sac = circle(0, -12, 13);
    ctx.fillStyle = '#f2e6a0';
    ctx.fill(sac);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.ellipse(-5, -17, 4, 2.5, -0.5, 0, Math.PI * 2);
    ctx.fill();
    stroke(ctx, sac, 2.8);
    ctx.beginPath();
    ctx.moveTo(26, -52);
    ctx.lineTo(26, -38);
    ctx.moveTo(26, -52);
    ctx.lineTo(33, -49);
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = OUT;
    ctx.beginPath();
    ctx.ellipse(23, -38, 3.5, 2.6, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of [-1, 1]) {
    cel(ctx, circle(s * 11, -42, 9), g, { sx: 3, sy: 2, hx: 2, hy: 2, lw: 3 });
    ctx.fillStyle = '#fffdf2';
    ctx.beginPath();
    ctx.arc(s * 11, -43, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = OUT;
    if (f === 1) {
      ctx.beginPath();
      ctx.arc(s * 11, -41, 4, Math.PI * 1.1, Math.PI * 1.9);
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(s * 11 + 1, -43, 3.2, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (f === 0) {
    ctx.beginPath();
    ctx.moveTo(-14, -29);
    ctx.quadraticCurveTo(0, -20, 14, -29);
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(240,120,130,0.5)';
  ctx.beginPath();
  ctx.arc(-17, -26, 3, 0, Math.PI * 2);
  ctx.arc(17, -26, 3, 0, Math.PI * 2);
  ctx.fill();
}

// ------------------------------------------------------------------ wisp

export function wisp(ctx: Ctx2D, req: EnvFrameRequest): void {
  const ph = (req.frame / 4) * Math.PI * 2;
  glowDot(ctx, 0, 2, 31, TEAL, 0.5);
  glowDot(ctx, 0, 4, 18, 0xd8fff4, 0.5);
  const tipX = Math.sin(ph) * 5;
  const tipY = -25 + Math.cos(ph) * 2;
  const flame = new Path2D();
  flame.moveTo(0, 17);
  flame.bezierCurveTo(-19, 16, -18, -2, -8 + Math.sin(ph + 1) * 2, -10);
  flame.quadraticCurveTo(tipX - 2, -16, tipX, tipY);
  flame.quadraticCurveTo(tipX + 4, -12, 9 + Math.cos(ph) * 2, -8);
  flame.bezierCurveTo(18, -2, 19, 16, 0, 17);
  flame.closePath();
  const g = ctx.createRadialGradient(0, 6, 2, 0, 0, 22);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.45, '#c8fff0');
  g.addColorStop(1, 'rgba(127,227,198,0.85)');
  ctx.fillStyle = g;
  ctx.fill(flame);
  ctx.fillStyle = '#1d2f55';
  if (req.frame === 3) {
    ctx.fillRect(-8, 3, 5, 1.8);
    ctx.fillRect(3, 3, 5, 1.8);
  } else {
    ctx.beginPath();
    ctx.ellipse(-5.5, 3, 2.2, 3.2, 0, 0, Math.PI * 2);
    ctx.ellipse(5.5, 3, 2.2, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 8, 2.5, 0.2, Math.PI - 0.2);
  ctx.strokeStyle = '#1d2f55';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,150,200,0.45)';
  ctx.beginPath();
  ctx.arc(-10, 8, 2.2, 0, Math.PI * 2);
  ctx.arc(10, 8, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

// ------------------------------------------------------------------ runestone

const GLYPHS: readonly (readonly (readonly [number, number])[])[][] = [
  [
    [
      [0, -1],
      [0, 1],
    ],
    [
      [0, -0.35],
      [0.6, -0.95],
    ],
    [
      [0, -0.35],
      [-0.6, -0.95],
    ],
    [
      [-0.35, 0.55],
      [0, 0.95],
      [0.35, 0.55],
      [0, 0.2],
      [-0.35, 0.55],
    ],
  ],
  [
    [
      [0, -1],
      [0.6, 0],
      [0, 1],
      [-0.6, 0],
      [0, -1],
    ],
    [
      [-0.95, 0],
      [0.95, 0],
    ],
    [
      [0, -0.3],
      [0, 0.3],
    ],
  ],
  [
    [
      [-0.5, -1],
      [0.4, -0.3],
      [-0.4, 0.3],
      [0.5, 1],
    ],
    [
      [-0.7, -0.1],
      [0.7, 0.1],
    ],
  ],
  [
    [
      [0.3, -0.9],
      [-0.3, -0.7],
      [-0.6, -0.2],
      [-0.6, 0.25],
      [-0.3, 0.7],
      [0.3, 0.9],
    ],
    [
      [-0.2, -0.35],
      [0.55, -0.35],
    ],
    [
      [-0.1, 0.05],
      [0.65, 0.05],
    ],
    [
      [-0.2, 0.45],
      [0.55, 0.45],
    ],
  ],
];

export function runestone(ctx: Ctx2D, req: EnvFrameRequest): void {
  const glowing = req.state === 1;
  const v = req.frame % 4;
  const r = srand(111 + v);
  contactShadow(ctx, 0, -3, 56, 8, 0.4);
  const j = (): number => (r() - 0.5) * 8;
  const stone = poly(
    [
      [-46, 2],
      [-50 + j(), -60],
      [-42 + j(), -150],
      [-26, -186 + j()],
      [4 + j(), -198],
      [30, -184 + j()],
      [44 + j(), -130],
      [50, -52],
      [48, 2],
    ],
    10,
  );
  cel(ctx, stone, tones(0x747d96, 0.42, 0.38), {
    sx: 16,
    sy: 6,
    hx: 7,
    hy: 5,
    detail: (c) => {
      c.fillStyle = '#4f8a6a';
      c.beginPath();
      c.ellipse(-24, -182, 30, 14, -0.3, 0, Math.PI * 2);
      c.ellipse(-46, -120, 12, 36, 0.1, 0, Math.PI * 2);
      c.ellipse(30, -8, 30, 10, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(160,220,170,0.5)';
      c.beginPath();
      c.ellipse(-30, -188, 14, 5, -0.3, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(30,30,50,0.4)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(30, -170);
      c.lineTo(22, -150);
      c.lineTo(28, -136);
      c.moveTo(-30, -40);
      c.lineTo(-20, -24);
      c.stroke();
      if (glowing) {
        c.globalCompositeOperation = 'lighter';
        const g = c.createRadialGradient(0, -100, 5, 0, -100, 70);
        g.addColorStop(0, 'rgba(90,220,255,0.45)');
        g.addColorStop(1, 'rgba(90,220,255,0)');
        c.fillStyle = g;
        c.fillRect(-60, -170, 120, 140);
        c.globalCompositeOperation = 'source-over';
      }
    },
  });
  const drawGlyph = (col: string, width: number, dx: number, dy: number): void => {
    ctx.beginPath();
    for (const line of GLYPHS[v]!) {
      line.forEach(([x, y], i) => {
        const px = x * 26 + dx;
        const py = -100 + y * 42 + dy;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
    }
    ctx.strokeStyle = col;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  };
  if (glowing) {
    glowDot(ctx, 0, -100, 62, 0x5fe8ff, 0.4);
    drawGlyph('rgba(95,232,255,0.45)', 14, 0, 0);
    drawGlyph('#6ff0ff', 7, 0, 0);
    drawGlyph('#ffffff', 2.5, 0, 0);
  } else {
    drawGlyph('#b4bdd2', 7, 1.5, 1.5);
    drawGlyph('#3b3f58', 6, 0, 0);
  }
  ctx.beginPath();
  for (let x = -50; x < 52; x += 7) {
    ctx.moveTo(x, 2);
    ctx.quadraticCurveTo(x + 2, -8, x + 5 + (r() - 0.5) * 6, -14 - r() * 8);
  }
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = '#3f7a62';
  ctx.lineWidth = 2;
  ctx.stroke();
}

// ------------------------------------------------------------------ chapel arch

export function chapelArch(ctx: Ctx2D): void {
  const r = srand(121);
  const stone = tones(0x8e93ab, 0.42, 0.35);
  contactShadow(ctx, 0, -4, 200, 14, 0.35);
  const wall = new Path2D();
  const outer: [number, number][] = [
    [-166, 2],
    [-160, -300],
    [-150, -338],
    [-4, -472],
    [34, -440],
    [52, -454],
    [70, -420],
    [98, -416],
    [110, -382],
    [154, -340],
    [160, -300],
    [168, 2],
  ];
  outer.forEach(([x, y], i) => (i ? wall.lineTo(x, y) : wall.moveTo(x, y)));
  wall.closePath();
  wall.moveTo(-88, 2);
  wall.lineTo(-88, -280);
  wall.quadraticCurveTo(-84, -380, 0, -394);
  wall.quadraticCurveTo(84, -380, 88, -280);
  wall.lineTo(88, 2);
  wall.closePath();
  cel(ctx, wall, stone, {
    sx: 16,
    sy: 8,
    hx: 7,
    hy: 5,
    rule: 'evenodd',
    lw: 4,
    detail: (c) => {
      c.strokeStyle = 'rgba(30,26,40,0.4)';
      c.lineWidth = 2;
      c.beginPath();
      for (let row = 0; row < 18; row++) {
        const y = -row * 26;
        c.moveTo(-170, y);
        c.lineTo(170, y);
        for (let x = -166 + (row % 2) * 22; x < 170; x += 44) {
          c.moveTo(x, y);
          c.lineTo(x, y - 26);
        }
      }
      c.stroke();
      c.beginPath();
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const a = Math.PI + t * Math.PI;
        c.moveTo(Math.cos(a) * 90, -290 + Math.sin(a) * 102);
        c.lineTo(Math.cos(a) * 160, -300 + Math.sin(a) * 160);
      }
      c.strokeStyle = 'rgba(30,26,40,0.5)';
      c.lineWidth = 2.5;
      c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.12)';
      for (let i = 0; i < 16; i++) c.fillRect(-160 + r() * 320, -r() * 460, 18, 8);
    },
  });
  // beam and hook
  cel(ctx, plank(-110, -364, 110, -364, 16), tones(0x5e4634), { sx: 0, sy: 5, hx: 0, hy: 3 });
  ctx.beginPath();
  ctx.moveTo(0, -356);
  ctx.lineTo(0, -347);
  ctx.arc(0, -343, 3.5, -Math.PI / 2, Math.PI * 1.3);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  // rubble
  for (const [x, y, rx, ry] of [
    [-190, -12, 26, 14],
    [150, -10, 30, 12],
    [196, -8, 18, 10],
    [-120, -8, 20, 9],
  ] as const) {
    cel(ctx, ellipse(x, y, rx, ry, 0.2), stone, { sx: 5, sy: 4, hx: 3, hy: 2, lw: 3 });
  }
  // ivy
  const vines: [number, number][][] = [
    [
      [-150, 0],
      [-140, -90],
      [-160, -180],
      [-130, -270],
      [-110, -340],
      [-60, -400],
    ],
    [
      [-100, 0],
      [-96, -60],
      [-110, -120],
    ],
    [
      [150, -300],
      [130, -350],
      [96, -400],
    ],
  ];
  ctx.lineCap = 'round';
  for (const v of vines) {
    ctx.beginPath();
    v.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = '#3f6e46';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    for (let i = 0; i < v.length - 1; i++) {
      const a = v[i]!;
      const b = v[i + 1]!;
      for (let k = 0; k < 3; k++) {
        const t = (k + 0.5) / 3;
        const lx = a[0] + (b[0] - a[0]) * t + (r() - 0.5) * 18;
        const ly = a[1] + (b[1] - a[1]) * t + (r() - 0.5) * 10;
        const lf = ellipse(lx, ly, 8, 5.5, r() * 3);
        ctx.fillStyle = r() < 0.5 ? '#4f8a52' : '#6fae62';
        ctx.fill(lf);
        stroke(ctx, lf, 1.8);
      }
    }
  }
  for (let i = 0; i < 14; i++) glowDot(ctx, -170 + r() * 340, -r() * 60 - 4, 6, TEAL, 0.6);
}
