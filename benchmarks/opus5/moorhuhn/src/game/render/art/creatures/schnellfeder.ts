/**
 * Schnellfeder – tiny, sleek blue speedster with pointy swept-back wings, a speed-streak
 * crest and a determined squint.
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
  flight,
  hitT,
  ink,
  leafPath,
  looseFeather,
  pal,
  puffTufts,
  rgba,
  rng,
  speedLines,
  wing,
  wingAngle,
} from './kit';

const BODY = pal('#3f8fd6', 0.32, 0.45);
const DARK = pal('#285da6', 0.3, 0.35);
const FAR = pal('#1f4a86', 0.28, 0.3);
const BELLY = pal('#e4f3ff', 0.22, 0.6);
const CREST = pal('#a8e0ff', 0.35, 0.55);
const BEAK = pal('#ffc53a', 0.3, 0.5);

interface S {
  frame: number;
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
  const sq = s.sq;
  if (!s.hit) speedLines(ctx, -26, 3 + y, 20, 3, 11, 0.55);
  wing(ctx, {
    root: [6, -7 + y],
    len: 30,
    chord: 14,
    angle: s.farA,
    pal: FAR,
    feathers: 3,
    bend: s.bend,
    scallop: 0.8,
    bulge: 0.1,
    back: [-15, 4],
    lw: 3,
  });
  // forked tail
  const flick = s.hit ? s.t * 8 : sq * 30;
  cel(ctx, leafPath(-14, 2 + y, -46, -6 + y + flick, 4.5, 0.5), DARK, {
    shadow: [1.5, 2],
    rim: [0.8, 0.8],
    lw: 2.8,
  });
  cel(ctx, leafPath(-14, 6 + y, -43, 12 + y + flick * 0.6, 4.5, 0.5), DARK, {
    shadow: [1.5, 2],
    rim: [0.8, 0.8],
    lw: 2.8,
  });
  if (s.hit)
    puffTufts(
      ctx,
      2,
      2 + y,
      24,
      15,
      rng('schnellfeder', s.frame, 4),
      6 + s.frame,
      5 + s.t * 4,
      BODY,
      0,
      TAU,
      2.4,
    );
  const body: PathFn = (c) => {
    c.beginPath();
    c.ellipse(1, 2 + y, 25 * (1 + sq), 15 * (1 - sq), -0.05, 0, TAU);
    c.moveTo(33, -4 + y);
    c.arc(21, -4 + y, 12, 0, TAU);
  };
  celUnion(ctx, body, BODY, { shadow: [4, 4.5], rim: [1.5, 2], lw: 3 });
  ctx.save();
  body(ctx);
  ctx.clip();
  cel(ctx, ellipsePath(10, 11 + y, 22, 8, -0.1), BELLY, { shadow: [3, 3], rim: [1, 1], noInk: true });
  // speed stripe along the flank
  ctx.beginPath();
  ctx.moveTo(-24, 0 + y);
  ctx.quadraticCurveTo(0, -6 + y, 30, 2 + y);
  ink(ctx, 2.2, rgba('#bfe6ff', 0.8));
  ctx.restore();
  // swept-back crest streaks
  const crestLift = s.hit ? s.t * 14 : sq * 20;
  const crest: Array<[number, number, number, number, number]> = [
    [14, -12, -12, -18 - crestLift * 0.4, 3],
    [18, -14, -8, -27 - crestLift, 3.6],
    [23, -15, 4, -32 - crestLift * 1.2, 3.4],
  ];
  for (const [x0, y0, x1, y1, w] of crest) {
    cel(ctx, leafPath(x0, y0 + y, x1, y1 + y, w, 0.35), CREST, {
      shadow: [1.5, 2],
      rim: [0.6, 0.6],
      lw: 2.4,
    });
  }
  if (s.hit) {
    eye(ctx, 24, -6 + y, {
      r: 6.5,
      kind: s.frame === 0 ? 'open' : 'spiral',
      pupil: 0.25,
      lw: 2.2,
      phase: s.frame * 2,
    });
    beak(ctx, 30, -2 + y, { len: 11, h: 7, pal: BEAK, open: 0.5, hook: 0.1, tongue: s.frame > 0, lw: 2.4 });
    brow(ctx, 23, -15 + y, 9, -0.5, 2.6);
  } else {
    eye(ctx, 24, -6 + y, {
      r: 6.5,
      look: [0.7, 0.1],
      lid: 0.42,
      lidTilt: 0.35,
      lidColor: BODY.base,
      lw: 2.2,
      pupil: 0.5,
    });
    brow(ctx, 23, -12.5 + y, 12, 0.42, 3, 0.1);
    beak(ctx, 30, -2 + y, { len: 12, h: 6.5, pal: BEAK, open: 0, hook: 0.08, lw: 2.4 });
  }
  wing(ctx, {
    root: [-2, -4 + y],
    len: 36,
    chord: 16,
    angle: s.nearA,
    pal: DARK,
    feathers: 3,
    bend: s.bend,
    scallop: 0.85,
    bulge: 0.1,
    back: [-17, 5],
    lw: 3,
    tipColor: '#1b3d73',
  });
}

export function paintSchnellfeder(ctx: Ctx2D, req: CreatureFrameRequest): void {
  ctx.save();
  if (req.pose === 'hit') {
    const t = hitT(req.frame, req.frames);
    draw(ctx, {
      frame: req.frame,
      bob: 0,
      sq: -0.03,
      nearA: -2.5 + Math.sin(req.frame * 2.3) * 0.3,
      farA: -1.15 + Math.cos(req.frame * 1.9) * 0.25,
      bend: 0.4,
      hit: true,
      t,
    });
    // spin swirls
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const a0 = req.frame * 0.9 + (i * TAU) / 3;
      ctx.beginPath();
      ctx.ellipse(2, 3, 36 + i * 3, 22 + i * 2.5, -0.1, a0, a0 + 1.3);
      ink(ctx, 2.4, rgba('#ffffff', 0.85 - i * 0.15));
    }
    ctx.restore();
    const r = rng('schnellfeder', req.frame, 11);
    for (let i = 0; i <= req.frame; i++) {
      const a = r() * TAU;
      looseFeather(ctx, Math.cos(a) * 40, Math.sin(a) * 24, 10, a, i % 2 ? BODY : CREST, 2);
    }
  } else {
    const f = flight(req.frame, req.frames);
    draw(ctx, {
      frame: req.frame,
      bob: f.bob * 0.8,
      sq: f.sq * 0.03,
      nearA: wingAngle(f.down, -2.2, -3.95),
      farA: wingAngle(f.down, -2.0, -3.75),
      bend: -f.vel * 0.4,
      hit: false,
      t: 0,
    });
  }
  ctx.restore();
}
