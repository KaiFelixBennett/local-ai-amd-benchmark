/**
 * Schwarmvogel – small, compact sparrow-like flock bird with a very readable shape.
 * variant 0: red-orange, variant 1: golden (golden swarm event).
 */
import type { CreatureFrameRequest, Ctx2D } from '../contracts';
import type { Pal, PathFn } from './kit';
import {
  TAU,
  beak,
  cel,
  celUnion,
  ellipsePath,
  eye,
  flight,
  foot,
  hitT,
  looseFeather,
  pal,
  puffTufts,
  rng,
  star,
  tailFan,
  wing,
  wingAngle,
} from './kit';
import { sparkle } from './goldschnabel';

interface Look {
  body: Pal;
  belly: Pal;
  wing: Pal;
  far: Pal;
  cap: Pal;
}

const LOOKS: readonly Look[] = [
  {
    body: pal('#e0613a', 0.32, 0.45),
    belly: pal('#ffd9a8', 0.25, 0.5),
    wing: pal('#b8432c', 0.3, 0.38),
    far: pal('#8e3322', 0.26, 0.3),
    cap: pal('#9c3a26', 0.3, 0.35),
  },
  {
    body: pal('#f5c542', 0.32, 0.5),
    belly: pal('#fff3c4', 0.22, 0.55),
    wing: pal('#dc9a2a', 0.3, 0.42),
    far: pal('#b27a22', 0.26, 0.32),
    cap: pal('#e08a1e', 0.3, 0.4),
  },
];
const BEAK = pal('#ffc53a', 0.3, 0.5);

export function paintSchwarmvogel(ctx: Ctx2D, req: CreatureFrameRequest): void {
  const look = LOOKS[Math.max(0, Math.min(1, req.variant))] ?? (LOOKS[0] as Look);
  const hit = req.pose === 'hit';
  const f = flight(req.frame, req.frames);
  const t = hit ? hitT(req.frame, req.frames) : 0;
  const y = hit ? 0 : f.bob * 0.8;
  const sq = hit ? -0.03 : f.sq * 0.04;
  const nearA = hit ? -1.4 + Math.sin(req.frame * 2.2) * 0.4 : wingAngle(f.down, -1.8, -4.1);
  const farA = hit ? -1.1 : wingAngle(f.down, -1.55, -3.9);
  const bend = hit ? 0.4 : -f.vel * 0.5;
  ctx.save();
  wing(ctx, {
    root: [5, -6 + y],
    len: 20,
    chord: 14,
    angle: farA,
    pal: look.far,
    feathers: 3,
    bend,
    lw: 2.8,
  });
  tailFan(ctx, [-17, 0 + y], Math.PI - 0.45 + (hit ? -0.4 * t : sq * 3), 17, 0.6, 3, look.wing, 4.5, 2.8);
  foot(ctx, -3, 17 + y, hit ? 1.2 : 2.3, hit ? 7 : 5, '#e8923a', 2.2);
  if (hit)
    puffTufts(ctx, 0, 2, 22, 16, rng('schwarmvogel', req.frame, 3), 6, 4 + t * 3, look.body, 0, TAU, 2.2);
  const body: PathFn = (c) => {
    c.beginPath();
    c.ellipse(0, 2 + y, 22 * (1 + sq), 16 * (1 - sq), 0, 0, TAU);
    c.moveTo(25, -7 + y);
    c.arc(14, -7 + y, 11, 0, TAU);
  };
  celUnion(ctx, body, look.body, { shadow: [4, 4.5], rim: [1.5, 1.8], lw: 3 });
  ctx.save();
  body(ctx);
  ctx.clip();
  cel(ctx, ellipsePath(8, 11 + y, 17, 10, -0.2), look.belly, { shadow: [3, 3], rim: [1, 1], noInk: true });
  // cap + white cheek for a sparrow read
  cel(ctx, ellipsePath(10, -16 + y, 13, 7, -0.3), look.cap, { shadow: [2, 2], rim: [0.8, 0.8], noInk: true });
  cel(ctx, ellipsePath(15, -2 + y, 7, 4.5, -0.2), look.belly, {
    shadow: [1, 1],
    rim: [0.5, 0.5],
    noInk: true,
  });
  ctx.restore();
  if (hit) {
    eye(ctx, 17, -9 + y, { r: 5.2, kind: req.frame === 0 ? 'open' : 'x', pupil: 0.3, lw: 2 });
  } else {
    eye(ctx, 17, -9 + y, { r: 5.2, look: [0.5, 0.05], pupil: 0.52, lw: 2 });
  }
  beak(ctx, 23, -5 + y, {
    len: 9,
    h: 7,
    pal: BEAK,
    open: hit ? 0.5 : 0.04,
    hook: 0.15,
    lw: 2.2,
    tongue: hit && req.frame > 0,
  });
  wing(ctx, {
    root: [-3, -3 + y],
    len: 23,
    chord: 15,
    angle: nearA,
    pal: look.wing,
    feathers: 3,
    bend,
    lw: 2.8,
  });
  if (req.variant === 1) {
    sparkle(ctx, -26, -20 + y, 3 + 2.5 * Math.abs(Math.sin(TAU * f.p)));
    sparkle(ctx, 30, 16 + y, 2.5 + 2 * Math.abs(Math.cos(TAU * f.p)));
  }
  if (hit) {
    const r = rng('schwarmvogel', req.frame, 8);
    for (let i = 0; i <= req.frame; i++) {
      const a = r() * TAU;
      looseFeather(ctx, Math.cos(a) * 30, Math.sin(a) * 20, 8, a, i % 2 ? look.body : look.wing, 1.8);
    }
    if (req.frame > 0) star(ctx, 12 + Math.cos(req.frame * 2) * 12, -24, 4.5, req.frame, '#ffd84a', 1.8);
  }
  ctx.restore();
}
