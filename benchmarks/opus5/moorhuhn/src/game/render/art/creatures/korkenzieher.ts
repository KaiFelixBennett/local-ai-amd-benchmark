/**
 * Korkenzieher – green loop-de-loop flyer with corkscrew spiral tail feathers, a curly
 * crest and a dizzy, happy grin.
 */
import type { CreatureFrameRequest, Ctx2D } from '../contracts';
import type { PathFn } from './kit';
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
  looseFeather,
  pal,
  puffTufts,
  rgba,
  rng,
  wing,
  wingAngle,
} from './kit';

const BODY = pal('#5fae4a', 0.34, 0.45);
const WING = pal('#3d8a3a', 0.3, 0.35);
const FAR = pal('#2f6e33', 0.28, 0.3);
const BELLY = pal('#dcef9c', 0.25, 0.5);
const CURL = '#4c9e3e';
const TIP = pal('#f6d84a', 0.3, 0.5);
const BEAK = pal('#f59a3a', 0.3, 0.5);

type P2 = [number, number];

function curlPoints(
  bx: number,
  by: number,
  cx: number,
  cy: number,
  R: number,
  turns: number,
  dir: number,
): P2[] {
  const a0 = Math.atan2(by - cy, bx - cx);
  const sx = cx + Math.cos(a0) * R;
  const sy = cy + Math.sin(a0) * R;
  const pts: P2[] = [];
  const mx = (bx + sx) / 2 + (sy - by) * 0.25 * dir;
  const my = (by + sy) / 2 - (sx - bx) * 0.25 * dir;
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    const u = 1 - t;
    pts.push([u * u * bx + 2 * u * t * mx + t * t * sx, u * u * by + 2 * u * t * my + t * t * sy]);
  }
  const steps = Math.max(8, Math.round(26 * turns));
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    const a = a0 + dir * k * turns * TAU;
    const rr = R * (1 - 0.72 * k);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  return pts;
}

function ribbon(ctx: Ctx2D, pts: P2[], w: number, color: string): void {
  const path = (): void => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  };
  path();
  ink(ctx, w + 5.5);
  path();
  ink(ctx, w, color);
  ctx.save();
  ctx.translate(-0.8, -1);
  path();
  ink(ctx, w * 0.32, rgba('#c9f28a', 0.7));
  ctx.restore();
  const last = pts[pts.length - 1];
  if (last)
    cel(ctx, ellipsePath(last[0], last[1], w * 0.75, w * 0.75), TIP, {
      shadow: [1, 1.2],
      rim: [0.5, 0.5],
      lw: 2.2,
    });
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
    len: 34,
    chord: 24,
    angle: s.farA,
    pal: FAR,
    feathers: 4,
    bend: s.bend,
    lw: 3.2,
  });
  // corkscrew tail
  const spring = s.hit ? s.t : 0;
  const curls: Array<[number, number, number, number, number]> = [
    [-46, -20, 9, 1.55, -1],
    [-52, 1, 8.5, 1.4, 1],
    [-43, 21, 7, 1.3, 1],
  ];
  curls.forEach(([cx, cy, R, turns, dir], i) => {
    const wob = Math.sin(TAU * s.p + i * 1.7) * 2.5;
    const px = cx + spring * 3;
    const py = cy + wob + y + spring * (i - 1) * 3;
    ribbon(
      ctx,
      curlPoints(-28, 2 + y + (i - 1) * 4, px, py, R + spring * 2, turns * (1 - spring * 0.6), dir),
      4.6,
      CURL,
    );
  });
  foot(ctx, -8, 30 + y, s.hit ? 1.3 : 2.3, s.hit ? 12 : 8, '#e8923a', 2.8);
  foot(ctx, 6, 31 + y, s.hit ? 1.0 : 2.1, s.hit ? 12 : 8, '#e8923a', 2.8);
  if (s.hit)
    puffTufts(ctx, 0, 4 + y, 36, 28, rng('korkenzieher', s.frame, 5), 8, 6 + s.t * 5, BODY, 0, TAU, 2.8);
  const body: PathFn = (c) => {
    c.beginPath();
    c.ellipse(0, 4 + y, 36 * (1 + s.sq), 28 * (1 - s.sq), 0, 0, TAU);
    c.moveTo(45, -12 + y);
    c.arc(26, -12 + y, 19, 0, TAU);
  };
  celUnion(ctx, body, BODY, { shadow: [6, 6.5], rim: [2, 2.5] });
  ctx.save();
  body(ctx);
  ctx.clip();
  cel(ctx, ellipsePath(14, 18 + y, 26, 17, -0.25), BELLY, { shadow: [4, 4], rim: [1.2, 1.5], noInk: true });
  // swirl pattern on the flank
  ctx.beginPath();
  for (let i = 0; i < 18; i++) {
    const a = i * 0.6;
    const rr = 1 + i * 0.55;
    const px = -14 + Math.cos(a) * rr;
    const py = -2 + y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ink(ctx, 2, rgba('#2f6e33', 0.55));
  ctx.restore();
  featherMarks(
    ctx,
    body,
    rng('korkenzieher', 0, 2),
    10,
    { x: -30, y: -20 + y, w: 60, h: 40 },
    '#2f6e33',
    4,
    0.4,
  );
  // curly crest
  const crestSpring = s.hit ? s.t * 8 : Math.sin(TAU * s.p) * 1.5;
  ribbon(
    ctx,
    curlPoints(
      22,
      -28 + y,
      30 + crestSpring * 0.5,
      -46 + y - crestSpring,
      7,
      s.hit ? 1.4 - s.t * 0.8 : 1.35,
      1,
    ),
    3.8,
    CURL,
  );
  blush(ctx, 38, -2 + y, 6, 4, 0.45);
  const phase = s.frame * 1.2;
  if (s.hit) {
    eye(ctx, 20, -20 + y, { r: 8.5, kind: 'spiral', lw: 2.4, phase: -phase });
    eye(ctx, 33, -16 + y, { r: 10, kind: s.t > 0.6 ? 'x' : 'spiral', lw: 2.6, phase });
  } else {
    eye(ctx, 20, -20 + y, { r: 8.5, look: [0.75, 0.25], lw: 2.4, pupil: 0.48 });
    eye(ctx, 33, -16 + y, {
      r: 10,
      look: [-0.55, 0.35],
      lw: 2.6,
      pupil: 0.46,
      lower: 0.18,
      lidColor: BODY.base,
    });
  }
  beak(ctx, 42, -6 + y, {
    len: 17,
    h: 12,
    pal: BEAK,
    open: s.hit ? 0.55 : 0.32,
    hook: 0.2,
    tongue: true,
    lw: 2.8,
  });
  wing(ctx, {
    root: [-4, -3 + y],
    len: 38,
    chord: 28,
    angle: s.nearA,
    pal: WING,
    feathers: 4,
    bend: s.bend,
    lw: 3.2,
  });
}

export function paintKorkenzieher(ctx: Ctx2D, req: CreatureFrameRequest): void {
  ctx.save();
  if (req.pose === 'hit') {
    const t = hitT(req.frame, req.frames);
    draw(ctx, {
      frame: req.frame,
      p: req.frame / req.frames,
      bob: 0,
      sq: -0.04,
      nearA: -1.35 + Math.sin(req.frame * 2) * 0.4,
      farA: -1.1,
      bend: 0.5,
      hit: true,
      t,
    });
    dizzyStars(ctx, 26, -36, 24, 7, req.frame / req.frames + 0.1, 3, 6);
    const r = rng('korkenzieher', req.frame, 13);
    for (let i = 0; i < 1 + req.frame; i++) {
      const a = r() * TAU;
      looseFeather(ctx, Math.cos(a) * 50, Math.sin(a) * 36, 12, a, i % 2 ? BODY : WING, 2.2);
    }
  } else {
    const f = flight(req.frame, req.frames);
    draw(ctx, {
      frame: req.frame,
      p: f.p,
      bob: f.bob,
      sq: f.sq * 0.035,
      nearA: wingAngle(f.down, -1.75, -4.15),
      farA: wingAngle(f.down, -1.5, -3.95),
      bend: -f.vel * 0.5,
      hit: false,
      t: 0,
    });
  }
  ctx.restore();
}
