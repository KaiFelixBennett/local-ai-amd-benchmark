/**
 * Klippenmöwe – cheeky cliff seagull in a sailor cap with a stolen fish bone in its beak.
 */
import type { CreatureFrameRequest, Ctx2D } from '../contracts';
import type { PathFn } from './kit';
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
  foot,
  hitT,
  ink,
  leafPath,
  looseFeather,
  pal,
  puffTufts,
  rgba,
  rng,
  tailFan,
  wing,
  wingAngle,
} from './kit';

const BODY = pal('#f4f3ee', 0.22, 0.6);
const WING = pal('#aab3be', 0.3, 0.45);
const FAR = pal('#8a93a0', 0.26, 0.35);
const BELLY = pal('#ffffff', 0.12, 0.5);
const BEAK = pal('#f5c23a', 0.3, 0.5);
const CAP = pal('#fbfbf7', 0.2, 0.5);
const NAVY = pal('#2c3e70', 0.28, 0.4);
const BONE = pal('#f3ead2', 0.24, 0.5);
const TIP = '#2b2a30';

function fishBone(ctx: Ctx2D, x: number, y: number, rot: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const spine = (): void => {
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(10, 0);
    for (let i = 0; i < 4; i++) {
      const bx = -12 + i * 6.5;
      ctx.moveTo(bx, 0);
      ctx.quadraticCurveTo(bx + 2, -4, bx - 1, -7);
      ctx.moveTo(bx, 0);
      ctx.quadraticCurveTo(bx + 2, 4, bx - 1, 7);
    }
  };
  spine();
  ink(ctx, 5.2);
  spine();
  ink(ctx, 2.2, BONE.base);
  // tail fork
  cel(
    ctx,
    (c) => {
      c.beginPath();
      c.moveTo(-17, 0);
      c.lineTo(-25, -6);
      c.lineTo(-22, 0);
      c.lineTo(-25, 6);
      c.closePath();
    },
    BONE,
    { shadow: [0.8, 0.8], rim: [0.3, 0.3], lw: 2 },
  );
  // head
  cel(
    ctx,
    (c) => {
      c.beginPath();
      c.moveTo(9, -5);
      c.quadraticCurveTo(20, -5, 22, 0);
      c.quadraticCurveTo(20, 5, 9, 5);
      c.closePath();
    },
    BONE,
    { shadow: [1, 1], rim: [0.4, 0.4], lw: 2.2 },
  );
  ctx.beginPath();
  ctx.moveTo(14, -1.5);
  ctx.lineTo(16, 0.5);
  ctx.moveTo(16, -1.5);
  ctx.lineTo(14, 0.5);
  ink(ctx, 1.3);
  ctx.restore();
}

function sailorCap(ctx: Ctx2D, x: number, y: number, rot: number, flap: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  // ribbons
  for (let i = 0; i < 2; i++) {
    cel(ctx, leafPath(-12, 2, -26 - i * 3, 6 + i * 6 + flap * (i ? -2 : 2), 2.6, 0.4), NAVY, {
      shadow: [0.6, 0.6],
      rim: [0.3, 0.3],
      lw: 1.8,
    });
  }
  const band: PathFn = (c) => {
    c.beginPath();
    c.moveTo(-13, -2);
    c.lineTo(13, -2);
    c.lineTo(12, 5);
    c.quadraticCurveTo(0, 7, -12, 5);
    c.closePath();
  };
  cel(ctx, band, NAVY, { shadow: [1.5, 1.5], rim: [0.5, 0.5], lw: 2.4 });
  cel(ctx, ellipsePath(0, -4, 17, 5.5), CAP, { shadow: [2, 2.2], rim: [0.6, 0.6], lw: 2.4 });
  cel(ctx, ellipsePath(0, -5.5, 3.2, 1.8), pal('#e8414f'), { shadow: [0.5, 0.5], rim: [0.2, 0.2], lw: 1.4 });
  ctx.fillStyle = '#ffd23f';
  ellipsePath(7, 1.6, 1.8, 1.8)(ctx);
  ctx.fill();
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
  wing(ctx, {
    root: [8, -10 + y],
    len: 50,
    chord: 24,
    angle: s.farA,
    pal: FAR,
    feathers: 6,
    bend: s.bend,
    lw: 3,
    scallop: 0.8,
    bulge: 0.12,
    tipColor: '#1f1e24',
  });
  // tail fan
  tailFan(
    ctx,
    [-34, 4 + y],
    Math.PI + 0.02 + s.sq * 0.6 + (s.hit ? -0.3 : 0),
    28,
    0.55,
    3,
    pal('#e9eaee', 0.24, 0.5),
    6.5,
    3,
  );
  foot(ctx, -16, 24 + y, s.hit ? 1.3 : 2.6, s.hit ? 12 : 9, '#f0a44a', 2.8);
  if (s.hit)
    puffTufts(ctx, 0, 4 + y, 42, 24, rng('klippenmoewe', s.frame, 3), 9, 6 + s.t * 4, BODY, 0, TAU, 2.6);
  const body: PathFn = (c) => {
    c.beginPath();
    c.ellipse(-2, 4 + y, 42 * (1 + s.sq), 24 * (1 - s.sq), -0.05, 0, TAU);
    c.moveTo(52, -10 + y);
    c.arc(36, -10 + y, 16, 0, TAU);
  };
  celUnion(ctx, body, BODY, { shadow: [5, 6], rim: [2, 2.4] });
  ctx.save();
  body(ctx);
  ctx.clip();
  cel(ctx, ellipsePath(8, 16 + y, 36, 12, -0.08), BELLY, { shadow: [3, 3], rim: [1, 1], noInk: true });
  ctx.fillStyle = rgba('#b9c0c9', 0.5);
  ellipsePath(-24, -8 + y, 26, 9, -0.1)(ctx);
  ctx.fill();
  ctx.restore();
  featherMarks(
    ctx,
    body,
    rng('klippenmoewe', 0, 2),
    8,
    { x: -40, y: -16 + y, w: 50, h: 24 },
    '#b9c0c9',
    4,
    0.6,
  );
  const open = s.hit ? 0.75 : 0.12;
  if (s.hit) {
    eye(ctx, 32, -16 + y, { r: 5.5, kind: s.frame === 0 ? 'open' : 'x', pupil: 0.2, lw: 2 });
    eye(ctx, 42, -13 + y, { r: 6.5, kind: s.frame === 0 ? 'open' : 'x', pupil: 0.2, lw: 2.2 });
    brow(ctx, 42, -23 + y, 10, 0.5, 2.8);
  } else {
    eye(ctx, 32, -16 + y, {
      r: 5.5,
      look: [0.6, 0.1],
      pupil: 0.5,
      lid: 0.42,
      lidTilt: 0.2,
      lidColor: BODY.base,
      lw: 2,
    });
    eye(ctx, 42, -13 + y, {
      r: 6.5,
      look: [0.6, 0.1],
      pupil: 0.5,
      lid: 0.42,
      lidTilt: 0.2,
      lidColor: BODY.base,
      lw: 2.2,
    });
    brow(ctx, 43, -22 + y, 10, -0.35, 2.8, 0.35);
  }
  beak(ctx, 48, -6 + y, { len: 24, h: 10, pal: BEAK, open, hook: 0.35, lw: 2.6, tongue: s.hit });
  // red gonys spot
  ctx.save();
  ctx.translate(48, -6 + y);
  ctx.rotate(open);
  cel(ctx, ellipsePath(15, 3.4, 2.4, 1.8), pal('#e0413f'), { shadow: [0.5, 0.5], rim: [0.2, 0.2], lw: 1.2 });
  ctx.restore();
  if (s.hit) {
    fishBone(ctx, 54 + s.t * 6, -28 - s.t * 8, -0.8 - s.frame * 0.9);
    sailorCap(ctx, 24 - s.t * 6, -32 - s.t * 8, -0.6 - s.frame * 0.35, 2);
    // squawk lines
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = -0.5 + i * 0.5;
      ctx.moveTo(74 + Math.cos(a) * 2, -2 + Math.sin(a) * 12);
      ctx.lineTo(82 + Math.cos(a) * 4, -2 + Math.sin(a) * 20);
    }
    ink(ctx, 2.4);
  } else {
    fishBone(ctx, 60, -3 + y, 0.08);
    sailorCap(ctx, 34, -27 + y, -0.22, Math.sin(TAU * s.p * 2));
  }
  wing(ctx, {
    root: [-4, -4 + y],
    len: 56,
    chord: 28,
    angle: s.nearA,
    pal: WING,
    feathers: 6,
    bend: s.bend,
    lw: 3.2,
    scallop: 0.8,
    bulge: 0.12,
    tipColor: TIP,
  });
  if (s.hit) {
    const r = rng('klippenmoewe', s.frame, 7);
    for (let i = 0; i <= s.frame; i++) {
      const a = r() * TAU;
      looseFeather(ctx, Math.cos(a) * 60, Math.sin(a) * 36, 12, a, i % 2 ? BODY : WING, 2);
    }
  }
}

export function paintKlippenmoewe(ctx: Ctx2D, req: CreatureFrameRequest): void {
  ctx.save();
  if (req.pose === 'hit') {
    draw(ctx, {
      frame: req.frame,
      p: 0,
      bob: 0,
      sq: -0.03,
      nearA: -2.05 + Math.sin(req.frame * 2.3) * 0.3,
      farA: -2.25,
      bend: 0.5,
      hit: true,
      t: hitT(req.frame, req.frames),
    });
  } else {
    const f = flight(req.frame, req.frames);
    draw(ctx, {
      frame: req.frame,
      p: f.p,
      bob: f.bob,
      sq: f.sq * 0.03,
      nearA: wingAngle(f.down, -2.15, -4.05),
      farA: wingAngle(f.down, -1.9, -3.85),
      bend: -f.vel * 0.5,
      hit: false,
      t: 0,
    });
  }
  ctx.restore();
}
