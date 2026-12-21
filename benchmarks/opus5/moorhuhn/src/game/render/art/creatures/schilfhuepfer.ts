/**
 * Schilfhüpfer – olive reed warbler with long springy frog legs, bulging frog-like eyes and a
 * cattail sticking out of its head. Has a perch / take-off pose.
 */
import type { CreatureFrameRequest, Ctx2D } from '../contracts';
import type { EyeKind, Pal, PathFn } from './kit';
import {
  TAU,
  beak,
  blush,
  cel,
  celUnion,
  ellipsePath,
  eye,
  featherMarks,
  flight,
  hitT,
  ink,
  lerp,
  looseFeather,
  pal,
  puffTufts,
  rgba,
  rng,
  tongue,
  wing,
  wingAngle,
} from './kit';

const BODY = pal('#7c9a3a', 0.32, 0.45);
const BELLY = pal('#e3e6a0', 0.24, 0.5);
const WING = pal('#5b7a2a', 0.3, 0.38);
const FAR = pal('#48621f', 0.26, 0.3);
const LEG = pal('#b4c24e', 0.3, 0.5);
const FARLEG = pal('#8f9c3a', 0.28, 0.4);
const BEAK = pal('#d9a441', 0.3, 0.5);
const CATTAIL = pal('#7a4a28', 0.3, 0.4);
const REED = '#8fb04a';

const THIGH = 20;
const SHIN = 22;
const FOOT = 11;

type LegPose = readonly [number, number, number];

function leg(ctx: Ctx2D, hx: number, hy: number, [ta, sa, fa]: LegPose, p: Pal): void {
  const kx = hx + Math.cos(ta) * THIGH;
  const ky = hy + Math.sin(ta) * THIGH;
  const ax = kx + Math.cos(sa) * SHIN;
  const ay = ky + Math.sin(sa) * SHIN;
  const path = (): void => {
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(kx, ky);
    ctx.lineTo(ax, ay);
  };
  path();
  ink(ctx, 10.5);
  path();
  ink(ctx, 6, p.base);
  ctx.save();
  ctx.translate(-1, -1.2);
  path();
  ink(ctx, 1.6, rgba(p.light, 0.9));
  ctx.restore();
  // webbed toes with round pads
  const toes = [-0.4, 0, 0.4];
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  for (const d of toes) ctx.lineTo(ax + Math.cos(fa + d) * FOOT, ay + Math.sin(fa + d) * FOOT);
  ctx.closePath();
  ctx.fillStyle = p.shadow;
  ctx.fill();
  ink(ctx, 2);
  for (const d of toes) {
    const tx = ax + Math.cos(fa + d) * FOOT;
    const ty = ay + Math.sin(fa + d) * FOOT;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(tx, ty);
    ink(ctx, 5);
    ink(ctx, 2.4, p.base);
    cel(ctx, ellipsePath(tx, ty, 2.4, 2.4), p, { shadow: [0.6, 0.6], rim: [0.3, 0.3], lw: 1.6 });
  }
  cel(ctx, ellipsePath(kx, ky, 3.4, 3.4), p, { shadow: [1, 1], rim: [0.4, 0.4], lw: 2 });
}

interface S {
  frame: number;
  p: number;
  by: number;
  sq: number;
  nearA: number;
  farA: number;
  wingLen: number;
  bend: number;
  nearLeg: LegPose;
  farLeg: LegPose;
  eyeKind: EyeKind;
  lid: number;
  cattailBend: number;
  hit: boolean;
  t: number;
  dust: boolean;
}

function cattail(ctx: Ctx2D, s: S): void {
  const y = s.by;
  const b = s.cattailBend;
  const tx = 4 - b * 16;
  const ty = -48 + Math.abs(b) * 8;
  ctx.beginPath();
  ctx.moveTo(18, -30 + y);
  ctx.quadraticCurveTo(12 - b * 4, -40 + y, tx, ty + y);
  ink(ctx, 6.5);
  ink(ctx, 3, REED);
  const ang = Math.atan2(ty + y - (-40 + y), tx - (12 - b * 4)) + Math.PI / 2;
  ctx.save();
  ctx.translate(tx, ty + y);
  ctx.rotate(ang);
  cel(ctx, ellipsePath(0, 0, 4.8, 9), CATTAIL, { shadow: [1.5, 2], rim: [0.6, 0.6], lw: 2.6 });
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(0, -13);
  ink(ctx, 2.2, INK_REED);
  ctx.restore();
  // a reed leaf
  cel(
    ctx,
    (c) => {
      c.beginPath();
      c.moveTo(16, -34 + y);
      c.quadraticCurveTo(26, -44 + y, 34 - b * 6, -40 + y);
      c.quadraticCurveTo(24, -38 + y, 17, -31 + y);
      c.closePath();
    },
    pal(REED, 0.3, 0.45),
    { shadow: [1, 1.5], rim: [0.4, 0.4], lw: 2.2 },
  );
}

const INK_REED = '#2a1b12';

function draw(ctx: Ctx2D, s: S): void {
  const y = s.by;
  const sq = s.sq;
  wing(ctx, {
    root: [8, -8 + y],
    len: s.wingLen * 0.9,
    chord: 22,
    angle: s.farA,
    pal: FAR,
    feathers: 4,
    bend: s.bend,
    lw: 3,
  });
  leg(ctx, 6, 26 + y, s.farLeg, FARLEG);
  // short tail
  cel(
    ctx,
    (c) => {
      c.beginPath();
      c.moveTo(-26, -2 + y);
      c.quadraticCurveTo(-46, -16 + y, -52, -8 + y);
      c.quadraticCurveTo(-44, 4 + y, -28, 12 + y);
      c.closePath();
    },
    WING,
    { shadow: [2, 2.5], rim: [1, 1], lw: 3 },
  );
  if (s.hit) puffTufts(ctx, 0, 6 + y, 34, 34, rng('schilfhuepfer', s.frame, 3), 8, 6 + s.t * 4, BODY);
  const body: PathFn = (c) => {
    c.beginPath();
    c.ellipse(0, 6 + y, 34 * (1 + sq), 34 * (1 - sq), 0, 0, TAU);
    c.moveTo(36, -14 + y);
    c.arc(16, -14 + y, 20, 0, TAU);
    // eye bumps
    c.moveTo(37, -30 + y);
    c.arc(26, -30 + y, 11, 0, TAU);
    c.moveTo(22, -34 + y);
    c.arc(12, -34 + y, 10, 0, TAU);
  };
  celUnion(ctx, body, BODY, { shadow: [5, 6], rim: [2, 2.4] });
  ctx.save();
  body(ctx);
  ctx.clip();
  cel(ctx, ellipsePath(10, 20 + y, 26, 20, -0.2), BELLY, { shadow: [4, 4], rim: [1, 1.2], noInk: true });
  // warbler eye stripe
  ctx.beginPath();
  ctx.moveTo(40, -16 + y);
  ctx.quadraticCurveTo(24, -22 + y, 0, -18 + y);
  ink(ctx, 3, rgba('#dfe59a', 0.9));
  ctx.restore();
  featherMarks(
    ctx,
    body,
    rng('schilfhuepfer', 0, 2),
    10,
    { x: -30, y: -14 + y, w: 40, h: 40 },
    '#4a6524',
    4,
    0.45,
  );
  cattail(ctx, s);
  const lidColor = BODY.base;
  eye(ctx, 12, -34 + y, {
    r: 7.5,
    kind: s.eyeKind,
    look: [0.5, 0.2],
    pupil: 0.46,
    lid: s.lid,
    lidTilt: 0.2,
    lidColor,
    lw: 2.4,
    phase: s.frame,
  });
  eye(ctx, 26, -30 + y, {
    r: 8.5,
    kind: s.eyeKind,
    look: [0.45, 0.25],
    pupil: 0.46,
    lid: s.lid,
    lidTilt: 0.2,
    lidColor,
    lw: 2.6,
    phase: -s.frame,
  });
  blush(ctx, 30, -10 + y, 5, 3, 0.4);
  // wide froggy grin under the beak
  ctx.beginPath();
  ctx.moveTo(18, -6 + y);
  ctx.quadraticCurveTo(26, 0 + y, 36, -7 + y);
  ink(ctx, 2.2);
  beak(ctx, 33, -14 + y, { len: 15, h: 8, pal: BEAK, open: s.hit ? 0.5 : 0.04, hook: 0.1, lw: 2.4 });
  if (s.hit && s.frame > 0) tongue(ctx, 40, -10 + y, 12 + s.t * 10, 0.9 + s.t * 0.4, 3.5);
  leg(ctx, -6, 28 + y, s.nearLeg, LEG);
  wing(ctx, {
    root: [-4, -4 + y],
    len: s.wingLen,
    chord: 26,
    angle: s.nearA,
    pal: WING,
    feathers: 4,
    bend: s.bend,
    lw: 3,
  });
  if (s.dust) {
    for (let i = 0; i < 4; i++) {
      const dx = -30 + i * 20;
      cel(
        ctx,
        ellipsePath(dx, 55, 5.5 + (i % 2) * 1.5, 3.5),
        { base: '#e9dcc2', shadow: '#bfae93', light: '#fff8e8' },
        { shadow: [1, 1.2], rim: [0.4, 0.4], lw: 1.8 },
      );
    }
  }
}

const REST_NEAR = -3.75;
const REST_FAR = -3.55;

export function paintSchilfhuepfer(ctx: Ctx2D, req: CreatureFrameRequest): void {
  ctx.save();
  if (req.pose === 'perch') {
    const k = Math.max(0, Math.min(3, req.frame));
    const poses: S[] = [
      {
        frame: k,
        p: 0,
        by: 4,
        sq: -0.07,
        nearA: REST_NEAR,
        farA: REST_FAR,
        wingLen: 28,
        bend: 0,
        nearLeg: [0.35, 2.45, 0],
        farLeg: [0.55, 2.3, 0.1],
        eyeKind: 'open',
        lid: 0,
        cattailBend: 0,
        hit: false,
        t: 0,
        dust: false,
      },
      {
        frame: k,
        p: 0,
        by: 8,
        sq: -0.11,
        nearA: -3.95,
        farA: -3.8,
        wingLen: 28,
        bend: 0,
        nearLeg: [0.12, 2.75, 0],
        farLeg: [0.3, 2.6, 0.1],
        eyeKind: 'open',
        lid: 0.38,
        cattailBend: -0.6,
        hit: false,
        t: 0,
        dust: false,
      },
      {
        frame: k,
        p: 0,
        by: -4,
        sq: 0.09,
        nearA: -1.75,
        farA: -1.5,
        wingLen: 34,
        bend: 0.3,
        nearLeg: [1.9, 2.75, 3.1],
        farLeg: [1.8, 2.6, 3.0],
        eyeKind: 'open',
        lid: 0,
        cattailBend: 0.7,
        hit: false,
        t: 0,
        dust: true,
      },
      {
        frame: k,
        p: 0,
        by: 6,
        sq: -0.13,
        nearA: -2.6,
        farA: -2.3,
        wingLen: 32,
        bend: -0.3,
        nearLeg: [0.2, 2.5, 0.1],
        farLeg: [2.7, 2.5, 3.1],
        eyeKind: 'happy',
        lid: 0,
        cattailBend: -0.3,
        hit: false,
        t: 0,
        dust: true,
      },
    ];
    draw(ctx, poses[k] as S);
  } else if (req.pose === 'hit') {
    const t = hitT(req.frame, req.frames);
    const flop = Math.sin(req.frame * 1.9);
    draw(ctx, {
      frame: req.frame,
      p: 0,
      by: 0,
      sq: -0.04,
      nearA: -1.4 + flop * 0.3,
      farA: -1.2,
      wingLen: 32,
      bend: 0.5,
      nearLeg: [lerp(1.2, -0.2, t), lerp(0.4, -0.6, t) + flop * 0.3, 0.2],
      farLeg: [lerp(2.2, 2.9, t), lerp(2.8, 3.6, t) - flop * 0.3, 3.2],
      eyeKind: req.frame === 0 ? 'open' : 'x',
      lid: 0,
      cattailBend: 0.9 + t * 0.4,
      hit: true,
      t,
      dust: false,
    });
    const r = rng('schilfhuepfer', req.frame, 6);
    for (let i = 0; i <= req.frame; i++) {
      const a = r() * TAU;
      looseFeather(ctx, Math.cos(a) * 44, Math.sin(a) * 34 - 10, 11, a, i % 2 ? BODY : WING, 2);
    }
  } else {
    const f = flight(req.frame, req.frames);
    draw(ctx, {
      frame: req.frame,
      p: f.p,
      by: f.bob,
      sq: f.sq * 0.035,
      nearA: wingAngle(f.down, -1.8, -4.1),
      farA: wingAngle(f.down, -1.55, -3.9),
      wingLen: 34,
      bend: -f.vel * 0.5,
      nearLeg: [2.3 + f.vel * 0.12, 3.0, 3.15],
      farLeg: [2.1 + f.vel * 0.1, 2.85, 3.05],
      eyeKind: 'open',
      lid: 0.1,
      cattailBend: f.vel * 0.3,
      hit: false,
      t: 0,
      dust: false,
    });
  }
  ctx.restore();
}
