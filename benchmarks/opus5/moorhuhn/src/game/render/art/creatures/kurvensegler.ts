/**
 * Kurvensegler – calm albatross-like glider with very long thin wings (cream with dark tips)
 * and aviator goggles pushed up on its head.
 */
import type { CreatureFrameRequest, Ctx2D } from '../contracts';
import type { PathFn } from './kit';
import {
  TAU,
  beak,
  cel,
  celUnion,
  ellipsePath,
  eye,
  featherMarks,
  flight,
  foot,
  gloss,
  hitT,
  ink,
  lerp,
  looseFeather,
  pal,
  puffTufts,
  rgba,
  rng,
  sweatDrop,
  tailFan,
  wing,
} from './kit';

const BODY = pal('#ece6d6', 0.26, 0.55);
const WING = pal('#f3eee2', 0.24, 0.6);
const FAR = pal('#cbc3b0', 0.24, 0.4);
const BELLY = pal('#fbf8f0', 0.18, 0.6);
const BEAK = pal('#f0b860', 0.3, 0.5);
const BRASS = pal('#d9a441', 0.32, 0.55);
const STRAP = pal('#7a4a2a', 0.3, 0.35);
const TIP = '#3b3542';

function lens(ctx: Ctx2D, x: number, y: number, r: number, cracked: boolean): void {
  cel(ctx, ellipsePath(x, y, r + 2.4, r + 2.4), BRASS, { shadow: [1, 1.2], rim: [0.5, 0.5], lw: 2.4 });
  const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  g.addColorStop(0, '#c9f4ef');
  g.addColorStop(0.5, '#6fcfc8');
  g.addColorStop(1, '#3f8f98');
  ctx.fillStyle = g;
  ellipsePath(x, y, r, r)(ctx);
  ctx.fill();
  ink(ctx, 1.6);
  gloss(ctx, x - r * 0.35, y - r * 0.35, r * 0.35, r * 0.18, -0.7, 0.9);
  if (cracked) {
    ctx.beginPath();
    ctx.moveTo(x - r * 0.8, y - r * 0.1);
    ctx.lineTo(x - r * 0.1, y + r * 0.1);
    ctx.lineTo(x + r * 0.2, y - r * 0.6);
    ctx.moveTo(x - r * 0.1, y + r * 0.1);
    ctx.lineTo(x + r * 0.5, y + r * 0.6);
    ink(ctx, 1.4, '#ffffff');
  }
}

interface S {
  frame: number;
  p: number;
  bob: number;
  down: number;
  bend: number;
  hit: boolean;
  t: number;
}

function draw(ctx: Ctx2D, s: S): void {
  const y = s.bob;
  const farA = s.hit ? -2.95 - s.t * 0.3 : lerp(-2.62, -2.98, s.down);
  const nearA = s.hit ? -3.75 - s.t * 0.25 : lerp(-2.95, -3.5, s.down);
  wing(ctx, {
    root: [12, -8 + y],
    len: s.hit ? 70 : 84,
    chord: 22,
    angle: farA,
    pal: FAR,
    feathers: 7,
    bend: s.bend,
    bulge: 0.07,
    scallop: 0.7,
    back: [-26, 6],
    lw: 3,
    tipColor: '#2c2733',
  });
  tailFan(ctx, [-54, 6 + y], Math.PI + 0.05, 20, 0.5, 3, BODY, 5, 3);
  foot(ctx, -34, 22 + y, 2.7, s.hit ? 12 : 9, '#e7a2a0', 2.8);
  if (s.hit)
    puffTufts(ctx, -4, 6 + y, 54, 22, rng('kurvensegler', s.frame, 3), 9, 6 + s.t * 4, BODY, 0, TAU, 2.6);
  const body: PathFn = (c) => {
    c.beginPath();
    c.ellipse(-6, 6 + y, 54, 22, -0.04, 0, TAU);
    c.moveTo(61, -4 + y);
    c.arc(44, -4 + y, 17, 0, TAU);
  };
  celUnion(ctx, body, BODY, { shadow: [5, 6], rim: [2, 2.4], lw: 3.4 });
  ctx.save();
  body(ctx);
  ctx.clip();
  cel(ctx, ellipsePath(4, 18 + y, 52, 12, -0.02), BELLY, { shadow: [3, 3], rim: [1, 1], noInk: true });
  ctx.fillStyle = rgba('#a79f8f', 0.35);
  ellipsePath(-34, -6 + y, 30, 10, -0.1)(ctx);
  ctx.fill();
  ctx.restore();
  featherMarks(
    ctx,
    body,
    rng('kurvensegler', 0, 2),
    12,
    { x: -54, y: -12 + y, w: 90, h: 24 },
    '#b5ab98',
    4.5,
    0.5,
  );
  // strap around the head
  ctx.beginPath();
  ctx.arc(44, -4 + y, 17, -2.9, -1.1);
  ink(ctx, 7);
  ink(ctx, 3.6, STRAP.base);
  if (s.hit) {
    const k = s.frame === 0 ? 'open' : 'spiral';
    eye(ctx, 50, -6 + y, { r: 6.5, kind: k, pupil: 0.25, lw: 2.2, phase: s.frame });
    beak(ctx, 56, 1 + y, { len: 24, h: 10, pal: BEAK, open: 0.45, hook: 0.5, lw: 2.6, tongue: s.frame > 0 });
    // goggles slipped down, askew
    const gx = lerp(48, 51, s.t);
    const gy = lerp(-14, -6, s.t) + y;
    lens(ctx, gx - 11, gy - 2, 5.5, false);
    lens(ctx, gx + 2, gy + 1, 6.5, s.frame >= 2);
    sweatDrop(ctx, 64, -20 + y, 4.5, 0.3);
  } else {
    eye(ctx, 50, -5 + y, { r: 6.5, look: [0.5, 0.1], lid: 0.45, lidColor: BODY.base, lw: 2.2, pupil: 0.5 });
    beak(ctx, 56, 1 + y, { len: 24, h: 10, pal: BEAK, open: 0.03, hook: 0.5, lw: 2.6 });
    ctx.beginPath();
    ctx.moveTo(54, 7 + y);
    ctx.quadraticCurveTo(57, 9 + y, 60, 7 + y);
    ink(ctx, 1.6);
    lens(ctx, 38, -19 + y, 5.5, false);
    lens(ctx, 50, -17 + y, 6.5, false);
  }
  wing(ctx, {
    root: [0, -3 + y],
    len: s.hit ? 74 : 92,
    chord: 24,
    angle: nearA,
    pal: WING,
    feathers: 7,
    bend: s.bend,
    bulge: 0.07,
    scallop: 0.7,
    back: [-28, 7],
    lw: 3.2,
    tipColor: TIP,
  });
  if (s.hit) {
    const r = rng('kurvensegler', s.frame, 12);
    for (let i = 0; i <= s.frame; i++) {
      looseFeather(ctx, -60 + r() * 120, -40 + r() * 16, 12, r() * TAU, i % 2 ? BODY : WING, 2);
    }
  }
}

export function paintKurvensegler(ctx: Ctx2D, req: CreatureFrameRequest): void {
  ctx.save();
  if (req.pose === 'hit') {
    draw(ctx, {
      frame: req.frame,
      p: 0,
      bob: 0,
      down: 1,
      bend: 0.8,
      hit: true,
      t: hitT(req.frame, req.frames),
    });
  } else {
    const f = flight(req.frame, req.frames);
    draw(ctx, {
      frame: req.frame,
      p: f.p,
      bob: f.bob * 0.6,
      down: f.down,
      bend: -f.vel * 0.5,
      hit: false,
      t: 0,
    });
  }
  ctx.restore();
}
