/**
 * Irrlichteule – small will-o'-the-wisp owl with a big round head, glowing teal eyes and faintly
 * glowing feather tips.
 */
import type { CreatureFrameRequest, Ctx2D } from '../contracts';
import type { PathFn, Pt } from './kit';
import {
  TAU,
  beak,
  brow,
  cel,
  celUnion,
  dizzyStars,
  ellipsePath,
  eye,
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

const BODY = pal('#4d5676', 0.3, 0.4);
const HEAD = pal('#5a6386', 0.3, 0.42);
const FACE = pal('#a4aac6', 0.25, 0.5);
const WING = pal('#3c4462', 0.26, 0.38);
const FAR = pal('#2f3650', 0.24, 0.3);
const BELLY = pal('#7f88a8', 0.26, 0.45);
const BEAK = pal('#e9b949', 0.3, 0.5);
const GLOW = '#8fe3d0';

function glowSpot(ctx: Ctx2D, x: number, y: number, r: number, a: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba('#e8fff9', a));
  g.addColorStop(0.35, rgba(GLOW, a * 0.7));
  g.addColorStop(1, rgba(GLOW, 0));
  ctx.fillStyle = g;
  ellipsePath(x, y, r, r)(ctx);
  ctx.fill();
}

function squeezedEye(ctx: Ctx2D, x: number, y: number, r: number, dir: number): void {
  ctx.beginPath();
  ctx.moveTo(x - r * 0.8 * dir, y - r * 0.6);
  ctx.lineTo(x + r * 0.5 * dir, y);
  ctx.lineTo(x - r * 0.8 * dir, y + r * 0.6);
  ink(ctx, 3);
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
  pulse: number;
}

function draw(ctx: Ctx2D, s: S): void {
  const y = s.bob;
  glowSpot(ctx, 8, -14 + y, 62, 0.22 + s.pulse * 0.08);
  const farTip: Pt = wing(ctx, {
    root: [8, -2 + y],
    len: 40,
    chord: 34,
    angle: s.farA,
    pal: FAR,
    feathers: 5,
    bend: s.bend,
    lw: 3.2,
    scallop: 1.1,
    bulge: 0.25,
    tipColor: '#3f7f7a',
  });
  glowSpot(ctx, farTip[0], farTip[1], 12, 0.5);
  tailFan(ctx, [-30, 30 + y], Math.PI - 0.9, 20, 0.7, 3, WING, 6);
  foot(ctx, -8, 44 + y, s.hit ? 1.3 : 2.1, s.hit ? 10 : 7, '#d9b25a', 2.8);
  foot(ctx, 8, 45 + y, s.hit ? 1.0 : 1.9, s.hit ? 10 : 7, '#d9b25a', 2.8);
  if (s.hit) puffTufts(ctx, 0, 4 + y, 40, 44, rng('irrlichteule', s.frame, 3), 10, 7 + s.t * 4, BODY);
  // ear tufts
  const tuftLift = s.hit ? s.t * 6 : s.sq * 20;
  cel(ctx, leafPath(-16, -40 + y, -30, -62 + y - tuftLift, 6, 0.4), HEAD, {
    shadow: [1.5, 2],
    rim: [0.6, 0.6],
    lw: 3,
  });
  cel(ctx, leafPath(24, -42 + y, 36, -64 + y - tuftLift, 6, 0.4), HEAD, {
    shadow: [1.5, 2],
    rim: [0.6, 0.6],
    lw: 3,
  });
  const body: PathFn = (c) => {
    c.beginPath();
    c.ellipse(0, 16 + y, 38 * (1 + s.sq), 32 * (1 - s.sq), 0, 0, TAU);
    c.moveTo(40, -14 + y);
    c.arc(4, -14 + y, 36, 0, TAU);
  };
  celUnion(ctx, body, BODY, { shadow: [6, 7], rim: [2.4, 2.8] });
  ctx.save();
  body(ctx);
  ctx.clip();
  cel(ctx, ellipsePath(4, -20 + y, 36, 30), HEAD, { shadow: [6, 6], rim: [2, 2], noInk: true });
  cel(ctx, ellipsePath(6, 24 + y, 26, 22), BELLY, { shadow: [4, 4], rim: [1, 1], noInk: true });
  // glowing chevrons on the chest
  ctx.beginPath();
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 3 - (row % 2); i++) {
      const cx = -10 + i * 12 + (row % 2) * 6;
      const cy = 14 + row * 9 + y;
      ctx.moveTo(cx - 4, cy - 2);
      ctx.lineTo(cx, cy + 2);
      ctx.lineTo(cx + 4, cy - 2);
    }
  }
  ink(ctx, 1.8, rgba(GLOW, 0.75));
  ctx.restore();
  // face disc
  const face: PathFn = (c) => {
    c.beginPath();
    c.moveTo(10, -38 + y);
    c.bezierCurveTo(22, -46 + y, 40, -36 + y, 36, -16 + y);
    c.bezierCurveTo(34, 0 + y, 20, 6 + y, 10, 0 + y);
    c.bezierCurveTo(0, 6 + y, -18, 0 + y, -20, -16 + y);
    c.bezierCurveTo(-22, -36 + y, -2, -46 + y, 10, -38 + y);
    c.closePath();
  };
  cel(ctx, face, FACE, { shadow: [4, 4], rim: [1.2, 1.5], lw: 2.8 });
  // eyes
  const k = s.frame;
  const eyeGlow = s.hit && k === 1 ? 0.2 : 0.75 + s.pulse * 0.2;
  glowSpot(ctx, 0, -18 + y, 18, eyeGlow);
  glowSpot(ctx, 22, -18 + y, 19, eyeGlow);
  if (s.hit) {
    if (k === 0) {
      eye(ctx, 0, -18 + y, { r: 12.5, kind: 'glow', pupil: 0.12, lw: 2.8 });
      eye(ctx, 22, -18 + y, { r: 13.5, kind: 'glow', pupil: 0.12, lw: 3 });
    } else if (k === 1) {
      squeezedEye(ctx, 0, -18 + y, 9, 1);
      squeezedEye(ctx, 22, -18 + y, 9, -1);
    } else if (k === 2) {
      eye(ctx, 0, -18 + y, { r: 11, kind: 'closed', lw: 3 });
      eye(ctx, 22, -18 + y, { r: 12.5, kind: 'glow', pupil: 0.3, lw: 3 });
    } else {
      eye(ctx, 0, -18 + y, { r: 11, kind: 'spiral', lw: 3, phase: 1 });
      eye(ctx, 22, -18 + y, { r: 12, kind: 'spiral', lw: 3, phase: -1 });
    }
  } else {
    eye(ctx, 0, -18 + y, { r: 11, kind: 'glow', look: [0.35, 0.1], pupil: 0.3, lw: 2.8 });
    eye(ctx, 22, -18 + y, { r: 12, kind: 'glow', look: [0.35, 0.1], pupil: 0.3, lw: 3 });
    brow(ctx, 22, -33 + y, 14, 0.15, 3, 0.3);
    brow(ctx, -1, -33 + y, 13, -0.15, 3, 0.3);
  }
  beak(ctx, 12, -8 + y, { len: 10, h: 8, pal: BEAK, angle: 1.25, hook: 0.4, open: s.hit ? 0.5 : 0, lw: 2.4 });
  const tip = wing(ctx, {
    root: [-12, 6 + y],
    len: 44,
    chord: 38,
    angle: s.nearA,
    pal: WING,
    feathers: 5,
    bend: s.bend,
    lw: 3.2,
    scallop: 1.1,
    bulge: 0.25,
    tipColor: '#4a9a92',
  });
  glowSpot(ctx, tip[0], tip[1], 14, 0.6);
  // glowing speckles at the wing coverts
  const r = rng('irrlichteule', 0, 4);
  ctx.fillStyle = rgba(GLOW, 0.8);
  for (let i = 0; i < 4; i++) {
    const tx = -12 + (tip[0] + 12) * (0.35 + r() * 0.3);
    const ty = 6 + y + (tip[1] - 6 - y) * (0.35 + r() * 0.3);
    ellipsePath(tx, ty, 1.6, 1.6)(ctx);
    ctx.fill();
  }
}

export function paintIrrlichteule(ctx: Ctx2D, req: CreatureFrameRequest): void {
  ctx.save();
  if (req.pose === 'hit') {
    const t = hitT(req.frame, req.frames);
    draw(ctx, {
      frame: req.frame,
      p: 0,
      bob: 0,
      sq: -0.03,
      nearA: -1.5 + Math.sin(req.frame * 2.1) * 0.35,
      farA: -1.2,
      bend: 0.5,
      hit: true,
      t,
      pulse: req.frame === 0 ? 1 : 0,
    });
    if (req.frame === 0) {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        ctx.moveTo(11 + Math.cos(a) * 40, -18 + Math.sin(a) * 34);
        ctx.lineTo(11 + Math.cos(a) * 50, -18 + Math.sin(a) * 42);
      }
      ink(ctx, 2.6, rgba(GLOW, 0.9));
    }
    if (req.frame >= 2) dizzyStars(ctx, 10, -56, 26, 7, req.frame / req.frames, 3, 6);
    const rr = rng('irrlichteule', req.frame, 9);
    for (let i = 0; i < req.frame; i++) {
      const a = rr() * TAU;
      looseFeather(ctx, Math.cos(a) * 52, Math.sin(a) * 44 + 8, 12, a, i % 2 ? BODY : WING, 2);
    }
  } else {
    const f = flight(req.frame, req.frames);
    draw(ctx, {
      frame: req.frame,
      p: f.p,
      bob: f.bob,
      sq: f.sq * 0.03,
      nearA: wingAngle(f.down, -1.8, -4.15),
      farA: wingAngle(f.down, -1.55, -3.95),
      bend: -f.vel * 0.5,
      hit: false,
      t: 0,
      pulse: (Math.sin(TAU * f.p) + 1) / 2,
    });
  }
  ctx.restore();
}
