/**
 * Sturmvogel – dark navy storm petrel with yellow lightning-bolt stripes, windswept crest
 * and wild eyes.
 */
import type { CreatureFrameRequest, Ctx2D } from '../contracts';
import type { Pal, PathFn } from './kit';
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
  hitT,
  ink,
  leafPath,
  looseFeather,
  pal,
  rgba,
  rng,
  wing,
  wingAngle,
} from './kit';

const BODY = pal('#3b4f8c', 0.3, 0.38);
const FLASH = pal('#a9bdf5', 0.3, 0.5);
const DARK = pal('#28345f', 0.26, 0.32);
const BELLY = pal('#8a9bd2', 0.28, 0.45);
const BOLT = pal('#ffd23f', 0.28, 0.55);
const BEAK = pal('#a9b6d4', 0.3, 0.5);

function zigzag(ctx: Ctx2D, pts: Array<[number, number]>, w: number): void {
  const path = (): void => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  };
  ctx.save();
  ctx.lineJoin = 'miter';
  path();
  ctx.lineWidth = w + 4;
  ctx.strokeStyle = '#2a1b12';
  ctx.stroke();
  path();
  ctx.lineWidth = w;
  ctx.strokeStyle = BOLT.base;
  ctx.stroke();
  ctx.restore();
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
  const body0: Pal = s.hit && s.frame % 2 === 0 ? FLASH : BODY;
  wing(ctx, {
    root: [8, -12 + y],
    len: 48,
    chord: 22,
    angle: s.farA,
    pal: DARK,
    feathers: 5,
    bend: s.bend,
    lw: 3.2,
    scallop: 0.8,
    bulge: 0.12,
  });
  // forked tail
  const flick = s.hit ? 6 : s.sq * 40;
  cel(ctx, leafPath(-32, 2 + y, -68, -6 + y + flick, 6, 0.5), DARK, { shadow: [2, 2], rim: [1, 1], lw: 3 });
  cel(ctx, leafPath(-32, 8 + y, -64, 16 + y + flick * 0.6, 6, 0.5), DARK, {
    shadow: [2, 2],
    rim: [1, 1],
    lw: 3,
  });
  // windswept crest behind the head
  const wind = Math.sin(TAU * s.p * 2) * 2;
  const strands: Array<[number, number, number, number]> = s.hit
    ? [
        [22, -26, 10, -52],
        [28, -28, 24, -58],
        [33, -27, 40, -54],
        [37, -24, 54, -44],
        [18, -22, -2, -42],
      ]
    : [
        [22, -24, -14, -30 + wind],
        [26, -27, -8, -40 + wind],
        [30, -28, 2, -48 + wind],
        [34, -27, 14, -50 + wind],
      ];
  for (const [x0, y0, x1, y1] of strands) {
    cel(ctx, leafPath(x0, y0 + y, x1, y1 + y, 4.5, 0.3), DARK, {
      shadow: [1.5, 2],
      rim: [0.6, 0.6],
      lw: 2.6,
    });
  }
  const body: PathFn = (c) => {
    c.beginPath();
    c.ellipse(0, 4 + y, 40 * (1 + s.sq), 28 * (1 - s.sq), -0.08, 0, TAU);
    c.moveTo(47, -12 + y);
    c.arc(30, -12 + y, 17, 0, TAU);
  };
  celUnion(ctx, body, body0, { shadow: [5, 6], rim: [2, 2.4] });
  ctx.save();
  body(ctx);
  ctx.clip();
  cel(ctx, ellipsePath(10, 20 + y, 30, 13, -0.15), BELLY, { shadow: [3, 3], rim: [1, 1], noInk: true });
  ctx.restore();
  featherMarks(
    ctx,
    body,
    rng('sturmvogel', 0, 2),
    10,
    { x: -36, y: -18 + y, w: 60, h: 36 },
    '#1d2750',
    4,
    0.5,
  );
  ctx.save();
  body(ctx);
  ctx.clip();
  zigzag(
    ctx,
    [
      [-44, 2 + y],
      [-26, -8 + y],
      [-18, 2 + y],
      [0, -10 + y],
      [8, 0 + y],
      [26, -8 + y],
    ],
    5,
  );
  ctx.restore();
  if (s.hit) {
    eye(ctx, 26, -17 + y, { r: 7.5, kind: s.frame === 0 ? 'open' : 'x', pupil: 0.16, lw: 2.4 });
    eye(ctx, 37, -14 + y, { r: 9, kind: s.frame === 0 ? 'open' : 'x', pupil: 0.16, lw: 2.6 });
  } else {
    eye(ctx, 26, -17 + y, { r: 7.5, look: [-0.2, -0.3], pupil: 0.24, lw: 2.4 });
    eye(ctx, 37, -14 + y, { r: 9.5, look: [0.6, 0.2], pupil: 0.24, lw: 2.6 });
    brow(ctx, 38, -27 + y, 12, -0.55, 3.2, 0.3);
    brow(ctx, 25, -29 + y, 9, 0.3, 3, 0.3);
  }
  beak(ctx, 44, -8 + y, {
    len: 19,
    h: 11,
    pal: BEAK,
    open: s.hit ? 0.55 : 0.18,
    hook: 0.5,
    lw: 2.8,
    tongue: s.hit && s.frame > 0,
  });
  ctx.beginPath();
  ctx.moveTo(46, -12 + y);
  ctx.lineTo(54, -11 + y);
  ink(ctx, 1.6, rgba('#2a1b12', 0.8));
  const tip = wing(ctx, {
    root: [-4, -6 + y],
    len: 52,
    chord: 26,
    angle: s.nearA,
    pal: body0,
    feathers: 5,
    bend: s.bend,
    lw: 3.2,
    scallop: 0.8,
    bulge: 0.12,
    tipColor: DARK.shadow,
  });
  // lightning stripe along the wing
  const rx = -4;
  const ry = -6 + y;
  const dx = tip[0] - rx;
  const dy = tip[1] - ry;
  const nx = -dy * 0.1;
  const ny = dx * 0.1;
  zigzag(
    ctx,
    [
      [rx + dx * 0.18 - nx, ry + dy * 0.18 - ny],
      [rx + dx * 0.36 + nx, ry + dy * 0.36 + ny],
      [rx + dx * 0.46 - nx, ry + dy * 0.46 - ny],
      [rx + dx * 0.66 + nx, ry + dy * 0.66 + ny],
    ],
    3.2,
  );
}

export function paintSturmvogel(ctx: Ctx2D, req: CreatureFrameRequest): void {
  ctx.save();
  if (req.pose === 'hit') {
    const t = hitT(req.frame, req.frames);
    draw(ctx, {
      frame: req.frame,
      p: 0,
      bob: 0,
      sq: -0.03,
      nearA: -1.45 + Math.sin(req.frame * 2.4) * 0.35,
      farA: -1.15,
      bend: 0.5,
      hit: true,
      t,
    });
    // electric arcs
    const r = rng('sturmvogel', req.frame, 5);
    for (let i = 0; i < 3; i++) {
      const a = r() * TAU;
      const cx = Math.cos(a) * 52;
      const cy = Math.sin(a) * 36 + 4;
      zigzag(
        ctx,
        [
          [cx - 8, cy - 10],
          [cx + 2, cy - 2],
          [cx - 4, cy + 2],
          [cx + 8, cy + 11],
        ],
        3,
      );
    }
    if (req.frame >= 2) {
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = rgba('#6b6f7e', 0.55 - i * 0.12);
        ellipsePath(8 + i * 10, -40 - i * 5, 7 + i * 1.5, 5 + i * 1.5)(ctx);
        ctx.fill();
      }
    }
    for (let i = 0; i < req.frame; i++) looseFeather(ctx, -50 + i * 30, 44 - i * 6, 12, i * 2, DARK, 2);
  } else {
    const f = flight(req.frame, req.frames);
    draw(ctx, {
      frame: req.frame,
      p: f.p,
      bob: f.bob,
      sq: f.sq * 0.03,
      nearA: wingAngle(f.down, -1.9, -4.1),
      farA: wingAngle(f.down, -1.65, -3.9),
      bend: -f.vel * 0.5,
      hit: false,
      t: 0,
    });
  }
  ctx.restore();
}
