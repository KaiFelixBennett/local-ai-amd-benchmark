/**
 * Moorflatterer – the everyman target: a round, plump rust-brown moor bird with big goofy
 * eyes, a tiny tartan scarf and short stubby wings.
 */
import type { CreatureFrameRequest, Ctx2D } from '../contracts';
import type { EyeKind, PathFn } from './kit';
import {
  TAU,
  beak,
  blush,
  cel,
  celUnion,
  dizzyStars,
  ellipsePath,
  eye,
  featherMarks,
  flight,
  foot,
  hitT,
  ink,
  leafPath,
  looseFeather,
  pal,
  puffTufts,
  rgba,
  rng,
  sweatDrop,
  tailFan,
  wing,
  wingAngle,
} from './kit';

const BODY = pal('#a06a3a');
const BACK = pal('#7c4b2b', 0.3, 0.38);
const BELLY = pal('#ecc98e', 0.26, 0.5);
const BEAK = pal('#f4a236', 0.3, 0.5);
const SCARF = pal('#c9383c', 0.3, 0.4);
const SKIN = pal('#f3a7a0', 0.25, 0.45);

interface State {
  frame: number;
  bob: number;
  sq: number;
  nearA: number;
  farA: number;
  bend: number;
  nearEye: EyeKind;
  farEye: EyeKind;
  pupil: number;
  beakOpen: number;
  tongue: boolean;
  /** 0..1 dishevelment. */
  mess: number;
  scarfWave: number;
  hit: boolean;
}

const bodyPath =
  (s: State): PathFn =>
  (c) => {
    c.beginPath();
    c.ellipse(0, 6 + s.bob, 46 * (1 + s.sq), 38 * (1 - s.sq), 0, 0, TAU);
    c.moveTo(49, -18 + s.bob);
    c.arc(22, -18 + s.bob, 27, 0, TAU);
  };

function scarf(ctx: Ctx2D, s: State): void {
  const y = s.bob;
  // fluttering tails behind the neck
  const w = s.scarfWave;
  for (let i = 0; i < 2; i++) {
    const ex = 4 - i * 6 - s.mess * 12;
    const ey = -4 + i * 7 + w * (i === 0 ? 2.5 : -2.5) - s.mess * (i === 0 ? 12 : 2);
    const tail: PathFn = (c) => {
      c.beginPath();
      c.moveTo(22, -3 + y);
      c.bezierCurveTo(16, -6 + y + w * 2, ex + 9, ey - 4 + y, ex, ey + y);
      c.lineTo(ex + 1, ey + 6 + y);
      c.bezierCurveTo(ex + 10, ey + 2 + y, 16, 3 + y - w, 23, 3 + y);
      c.closePath();
    };
    cel(ctx, tail, i === 0 ? SCARF : pal('#a92d36'), { shadow: [2, 3], rim: [1, 1], lw: 2.6 });
    stripes(ctx, tail);
    tail(ctx);
    ink(ctx, 2.6);
  }
  const band: PathFn = (c) => {
    c.beginPath();
    c.moveTo(18, -5 + y);
    c.quadraticCurveTo(34, 2 + y, 47, -3 + y);
    c.lineTo(46, 5 + y);
    c.quadraticCurveTo(32, 11 + y, 16, 3 + y);
    c.closePath();
  };
  cel(ctx, band, SCARF, { shadow: [2, 3], rim: [1, 1], lw: 2.6 });
  stripes(ctx, band);
  band(ctx);
  ink(ctx, 2.6);
  // knot
  cel(ctx, ellipsePath(21, 0 + y, 5.5, 6, 0.3), SCARF, { shadow: [1.5, 2], rim: [1, 1], lw: 2.6 });
  stripes(ctx, ellipsePath(21, 0 + y, 5.5, 6, 0.3));
}

function stripes(ctx: Ctx2D, path: PathFn): void {
  ctx.save();
  path(ctx);
  ctx.clip();
  ctx.beginPath();
  for (let x = -60; x < 70; x += 8) {
    ctx.moveTo(x, -40);
    ctx.lineTo(x + 16, 40);
  }
  ink(ctx, 2.6, rgba('#2f5a3a', 0.75));
  ctx.beginPath();
  for (let x = -60; x < 70; x += 8) {
    ctx.moveTo(x + 40, -40);
    ctx.lineTo(x - 10, 40);
  }
  ink(ctx, 1.2, rgba('#ffd35a', 0.8));
  ctx.restore();
}

function draw(ctx: Ctx2D, s: State): void {
  const y = s.bob;
  const r = rng('moorflatterer', s.frame, s.hit ? 9 : 1);
  // far wing
  wing(ctx, {
    root: [10, -14 + y],
    len: 38,
    chord: 28,
    angle: s.farA,
    pal: pal('#6a3f25', 0.3, 0.3),
    feathers: 4,
    bend: s.bend,
    scallop: 1.1,
  });
  // tail
  tailFan(
    ctx,
    [-38, -2 + y],
    Math.PI - 0.45 - s.mess * 0.5 + s.sq * 0.4,
    28,
    0.85 + s.mess * 0.6,
    3,
    BACK,
    7.5,
  );
  // feet
  const footA = s.hit ? 1.4 + s.mess * 0.4 : 2.25 + s.sq * 0.15;
  foot(ctx, -14, 38 + y, footA, 10 + (s.hit ? 6 : 0), '#e8923a', 3);
  foot(ctx, 4, 40 + y, footA - 0.25, 10 + (s.hit ? 6 : 0), '#e8923a', 3);
  if (s.mess > 0) puffTufts(ctx, 0, 6 + y, 46, 38, r, 7 + Math.round(s.mess * 5), 8 + s.mess * 6, BODY);
  // body + head
  const body = bodyPath(s);
  celUnion(ctx, body, BODY, { shadow: [7, 8], rim: [2.5, 3] });
  // back shading + speckles
  ctx.save();
  body(ctx);
  ctx.clip();
  ctx.fillStyle = BACK.base;
  ctx.globalAlpha = 0.55;
  ellipsePath(-24, -14 + y, 34, 26, -0.4)(ctx);
  ctx.fill();
  ctx.globalAlpha = 1;
  cel(ctx, ellipsePath(16, 22 + y, 32, 24, -0.2), BELLY, { shadow: [5, 5], rim: [1.5, 2], noInk: true });
  ctx.restore();
  featherMarks(
    ctx,
    body,
    rng('moorflatterer', 0, 2),
    14,
    { x: -40, y: -26 + y, w: 44, h: 46 },
    '#5b3420',
    5,
    0.5,
  );
  featherMarks(
    ctx,
    ellipsePath(16, 22 + y, 30, 22, -0.2),
    rng('moorflatterer', 0, 3),
    9,
    { x: -8, y: 6 + y, w: 46, h: 36 },
    '#b88a55',
    4,
    0.6,
  );
  if (s.mess > 0.4) {
    // plucked bald patch on the rump with goosebumps
    const patch: PathFn = (c) => {
      c.beginPath();
      c.moveTo(-40, -2 + y);
      c.quadraticCurveTo(-30, -14 + y, -18, -8 + y);
      c.quadraticCurveTo(-12, 2 + y, -22, 10 + y);
      c.quadraticCurveTo(-36, 14 + y, -40, -2 + y);
      c.closePath();
    };
    ctx.save();
    body(ctx);
    ctx.clip();
    cel(ctx, patch, SKIN, { shadow: [2, 2.5], rim: [1, 1], lw: 2.2 });
    ctx.fillStyle = rgba('#b86a70', 0.8);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) ctx.arc(-34 + (i % 3) * 6, -5 + y + Math.floor(i / 3) * 7, 1, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // crest
  const crestTilt = s.mess * 6;
  for (const [x0, x1, y1, w] of [
    [12, -4 - crestTilt, -54, 4],
    [18, 12 - crestTilt, -60, 4.5],
    [23, 26 + crestTilt, -56, 4],
  ] as const) {
    cel(ctx, leafPath(x0, -40 + y, x1, y1 + y + s.sq * 2, w, 0.4), BACK, {
      shadow: [1.5, 2],
      rim: [1, 1],
      lw: 2.8,
    });
  }
  scarf(ctx, s);
  // face
  blush(ctx, 40, -4 + y, 7, 4.5, 0.4);
  const lidColor = BODY.base;
  eye(ctx, 18, -27 + y, {
    r: 9.5,
    kind: s.farEye,
    look: [0.55, -0.1],
    pupil: s.pupil,
    lidColor,
    lw: 2.6,
    phase: s.frame * 1.3,
  });
  eye(ctx, 33, -21 + y, {
    r: 12,
    kind: s.nearEye,
    look: [0.3, 0.15],
    pupil: s.pupil,
    lidColor,
    lw: 2.8,
    phase: -s.frame * 1.1,
  });
  beak(ctx, 44, -8 + y, {
    len: 22,
    h: 15,
    pal: BEAK,
    open: s.beakOpen,
    hook: 0.22,
    tongue: s.tongue,
    angle: 0.08,
  });
  // near wing
  wing(ctx, {
    root: [-4, -6 + y],
    len: 44,
    chord: 34,
    angle: s.nearA,
    pal: BACK,
    feathers: 4,
    bend: s.bend,
    scallop: 1.15,
    back: [-32, 10],
  });
}

export function paintMoorflatterer(ctx: Ctx2D, req: CreatureFrameRequest): void {
  ctx.save();
  if (req.pose === 'hit') {
    const t = hitT(req.frame, req.frames);
    const s: State = {
      frame: req.frame,
      bob: 0,
      sq: -0.04 - t * 0.03,
      nearA: -1.45 + Math.sin(req.frame * 2.1) * 0.35,
      farA: -1.2 + Math.sin(req.frame * 1.7) * 0.3,
      bend: 0.6,
      nearEye: req.frame === 0 ? 'open' : t > 0.6 ? 'x' : 'spiral',
      farEye: req.frame === 0 ? 'open' : 'spiral',
      pupil: req.frame === 0 ? 0.18 : 0.44,
      beakOpen: 0.45 + t * 0.2,
      tongue: req.frame > 0,
      mess: 0.35 + t * 0.65,
      scarfWave: 1,
      hit: true,
    };
    draw(ctx, s);
    const r = rng('moorflatterer', req.frame, 77);
    const n = 2 + req.frame * 2;
    for (let i = 0; i < n; i++) {
      const a = r() * TAU;
      const d = 44 + t * 10 + r() * 8;
      looseFeather(
        ctx,
        Math.cos(a) * d * 1.15,
        Math.sin(a) * d * 0.9,
        12 + r() * 5,
        a + r() * 2,
        i % 2 ? BODY : BACK,
      );
    }
    if (req.frame > 0) dizzyStars(ctx, 20, -46, 26, 8, req.frame / req.frames, 3, 6.5);
    if (req.frame === 0) sweatDrop(ctx, 52, -38, 6, 0.4);
  } else {
    const f = flight(req.frame, req.frames);
    const s: State = {
      frame: req.frame,
      bob: f.bob,
      sq: f.sq * 0.03,
      nearA: wingAngle(f.down, -1.7, -4.15),
      farA: wingAngle(f.down, -1.45, -3.95),
      bend: -f.vel * 0.5,
      nearEye: 'open',
      farEye: 'open',
      pupil: 0.46,
      beakOpen: 0.12,
      tongue: false,
      mess: 0,
      scarfWave: Math.sin(f.p * TAU * 2),
      hit: false,
    };
    draw(ctx, s);
  }
  ctx.restore();
}
