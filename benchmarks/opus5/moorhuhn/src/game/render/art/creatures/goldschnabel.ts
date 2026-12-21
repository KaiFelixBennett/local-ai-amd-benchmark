/**
 * Goldschnabel – elegant shimmering golden bird with a huge glossy beak, crown-like crest and
 * sparkles. The rig is shared with the Täuscher, who disguises itself as one.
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
  featherMarks,
  flight,
  foot,
  gloss,
  hitT,
  ink,
  leafPath,
  pal,
  puffTufts,
  rgba,
  rng,
  wing,
  wingAngle,
} from './kit';

export interface GoldState {
  frame: number;
  frames: number;
  p: number;
  bob: number;
  sq: number;
  nearA: number;
  farA: number;
  bend: number;
  hit: boolean;
  t: number;
}

export interface GoldLook {
  id: string;
  body: Pal;
  wing: Pal;
  far: Pal;
  belly: Pal;
  plume: Pal;
  beak: Pal;
  markColor: string;
  shimmer: number;
  sparkles: boolean;
  /** Bent crest stalk with a missing gem. */
  crestBroken: boolean;
  gem: string;
  overBody?: (ctx: Ctx2D, s: GoldState, body: PathFn) => void;
  face: (ctx: Ctx2D, s: GoldState) => void;
  overlay?: (ctx: Ctx2D, s: GoldState) => void;
}

export const GOLD = {
  body: pal('#f2c14e', 0.34, 0.5),
  wing: pal('#e3a93a', 0.32, 0.45),
  far: pal('#c48a2c', 0.3, 0.35),
  belly: pal('#fff0a8', 0.28, 0.5),
  plume: pal('#f0b640', 0.32, 0.5),
  beak: { base: '#ffd23f', shadow: '#d98a1e', light: '#fff6c2' } as Pal,
};

export const bodyPathFor =
  (s: GoldState): PathFn =>
  (c) => {
    c.beginPath();
    c.ellipse(0, 4 + s.bob, 38 * (1 + s.sq), 30 * (1 - s.sq), -0.08, 0, TAU);
    c.moveTo(46, -14 + s.bob);
    c.arc(28, -14 + s.bob, 18, 0, TAU);
  };

/** Four-point twinkle. */
export function sparkle(ctx: Ctx2D, x: number, y: number, r: number): void {
  if (r < 0.8) return;
  ctx.save();
  ctx.translate(x, y);
  const path: PathFn = (c) => {
    c.beginPath();
    c.moveTo(0, -r);
    c.quadraticCurveTo(r * 0.12, -r * 0.12, r, 0);
    c.quadraticCurveTo(r * 0.12, r * 0.12, 0, r);
    c.quadraticCurveTo(-r * 0.12, r * 0.12, -r, 0);
    c.quadraticCurveTo(-r * 0.12, -r * 0.12, 0, -r);
    c.closePath();
  };
  path(ctx);
  ink(ctx, 2.6, rgba('#8a5a10', 0.55));
  ctx.fillStyle = '#fffbe0';
  path(ctx);
  ctx.fill();
  ctx.fillStyle = '#ffe36b';
  ellipsePath(0, 0, r * 0.22, r * 0.22)(ctx);
  ctx.fill();
  ctx.restore();
}

export function coin(ctx: Ctx2D, x: number, y: number, r: number, turn: number): void {
  const k = Math.abs(Math.cos(turn));
  const rx = Math.max(1.6, r * k);
  cel(ctx, ellipsePath(x, y, rx, r), pal('#f5c542', 0.3, 0.55), {
    shadow: [rx * 0.25, r * 0.25],
    rim: [0.6, 0.6],
    lw: 2.2,
  });
  if (k > 0.45) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx * 0.66, r * 0.66, 0, 0, TAU);
    ink(ctx, 1.4, rgba('#a8701a', 0.8));
    ctx.beginPath();
    ctx.moveTo(x - rx * 0.2, y + r * 0.35);
    ctx.quadraticCurveTo(x + rx * 0.3, y, x + rx * 0.05, y - r * 0.4);
    ink(ctx, 1.4, rgba('#a8701a', 0.9));
    gloss(ctx, x - rx * 0.35, y - r * 0.4, rx * 0.22, r * 0.16, -0.5, 0.8);
  }
}

function crest(ctx: Ctx2D, s: GoldState, look: GoldLook): void {
  const y = s.bob;
  const tilt = s.hit ? s.t * 5 : 0;
  const stalks: Array<[number, number, number]> = [
    [17 - tilt, -46, 0],
    [27 - tilt * 0.5, -51, 1],
    [38, -46 + tilt, 2],
  ];
  for (const [x1, y1, i] of stalks) {
    const broken = look.crestBroken && i === 2;
    const ex = broken ? 44 : x1;
    const ey = broken ? -34 : y1 + s.sq * 10;
    ctx.beginPath();
    ctx.moveTo(22 + i * 5, -30 + y);
    ctx.quadraticCurveTo(
      (22 + i * 5 + ex) / 2 + (broken ? 6 : 0),
      (-30 + ey) / 2 - (broken ? 6 : 2) + y,
      ex,
      ey + y,
    );
    ink(ctx, 5);
    ink(ctx, 2.2, look.body.base);
    if (!broken) {
      const gem = i === 1 ? pal(look.gem, 0.3, 0.5) : look.plume;
      cel(ctx, ellipsePath(ex, ey + y, i === 1 ? 4.4 : 3.6, i === 1 ? 4.4 : 3.6), gem, {
        shadow: [1, 1.2],
        rim: [0.4, 0.4],
        lw: 2.2,
      });
      gloss(ctx, ex - 1.2, ey + y - 1.4, 1.3, 1, 0, 0.9);
    }
  }
}

export function drawGoldBird(ctx: Ctx2D, s: GoldState, look: GoldLook): void {
  const y = s.bob;
  wing(ctx, {
    root: [10, -12 + y],
    len: 40,
    chord: 26,
    angle: s.farA,
    pal: look.far,
    feathers: 5,
    bend: s.bend,
    lw: 3.2,
  });
  // elegant tail plumes with eye spots
  const sway = s.hit ? s.t * 0.5 : Math.sin(TAU * s.p + 1) * 0.08;
  const plumes: Array<[number, number]> = [
    [Math.PI + 0.42 + sway, 28],
    [Math.PI - 0.2 + sway, 36],
    [Math.PI + 0.1 + sway, 38],
  ];
  for (const [a, l] of plumes) {
    const ex = -30 + Math.cos(a) * l;
    const ey = 4 + y + Math.sin(a) * l;
    cel(ctx, leafPath(-30, 4 + y, ex, ey, 6.5, 0.7), look.plume, { shadow: [2, 2.5], rim: [1, 1], lw: 2.8 });
    const sx = -30 + Math.cos(a) * l * 0.78;
    const sy = 4 + y + Math.sin(a) * l * 0.78;
    cel(ctx, ellipsePath(sx, sy, 3.6, 3.6), look.belly, { shadow: [1, 1], rim: [0.3, 0.3], lw: 1.6 });
  }
  foot(ctx, -8, 32 + y, s.hit ? 1.2 : 2.4, s.hit ? 11 : 8, '#8a5a2a', 2.6);
  foot(ctx, 6, 33 + y, s.hit ? 0.9 : 2.2, s.hit ? 11 : 8, '#8a5a2a', 2.6);
  if (s.hit) puffTufts(ctx, 0, 4 + y, 38, 30, rng(look.id, s.frame, 5), 8, 6 + s.t * 5, look.body);
  const body = bodyPathFor(s);
  celUnion(ctx, body, look.body, { shadow: [6, 7], rim: [2.2, 2.6] });
  ctx.save();
  body(ctx);
  ctx.clip();
  cel(ctx, ellipsePath(12, 18 + y, 26, 16, -0.2), look.belly, {
    shadow: [4, 4],
    rim: [1.2, 1.5],
    noInk: true,
  });
  if (look.shimmer > 0) {
    const x0 = -70 + 150 * ((s.p + 0.3) % 1);
    ctx.fillStyle = rgba('#ffffff', 0.45 * look.shimmer);
    ctx.beginPath();
    ctx.moveTo(x0, -40);
    ctx.lineTo(x0 + 12, -40);
    ctx.lineTo(x0 - 10, 50);
    ctx.lineTo(x0 - 22, 50);
    ctx.closePath();
    ctx.moveTo(x0 + 18, -40);
    ctx.lineTo(x0 + 23, -40);
    ctx.lineTo(x0 + 1, 50);
    ctx.lineTo(x0 - 4, 50);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  featherMarks(
    ctx,
    body,
    rng(look.id, 0, 2),
    12,
    { x: -34, y: -22 + y, w: 60, h: 46 },
    look.markColor,
    4.5,
    0.45,
  );
  gloss(ctx, -12, -14 + y, 10, 4.5, -0.45, 0.45);
  look.overBody?.(ctx, s, body);
  crest(ctx, s, look);
  look.face(ctx, s);
  wing(ctx, {
    root: [-4, -6 + y],
    len: 44,
    chord: 30,
    angle: s.nearA,
    pal: look.wing,
    feathers: 5,
    bend: s.bend,
    lw: 3.2,
    tipColor: look.belly.base,
  });
  if (look.sparkles) {
    const pts: Array<[number, number, number]> = [
      [-44, -38, 7],
      [56, -44, 6],
      [-20, 44, 5],
      [40, 36, 6.5],
    ];
    pts.forEach(([x, py, r], i) => {
      const tw = Math.abs(Math.sin(TAU * (s.p + i * 0.27)));
      sparkle(ctx, x, py + y * 0.5, r * (0.35 + 0.65 * tw));
    });
  }
  look.overlay?.(ctx, s);
}

export function goldState(req: CreatureFrameRequest): GoldState {
  if (req.pose === 'hit') {
    const t = hitT(req.frame, req.frames);
    return {
      frame: req.frame,
      frames: req.frames,
      p: req.frame / Math.max(1, req.frames),
      bob: 0,
      sq: -0.04,
      nearA: -1.4 + Math.sin(req.frame * 2.1) * 0.4,
      farA: -1.15,
      bend: 0.5,
      hit: true,
      t,
    };
  }
  const f = flight(req.frame, req.frames);
  return {
    frame: req.frame,
    frames: req.frames,
    p: f.p,
    bob: f.bob,
    sq: f.sq * 0.03,
    nearA: wingAngle(f.down, -1.8, -4.1),
    farA: wingAngle(f.down, -1.55, -3.9),
    bend: -f.vel * 0.5,
    hit: false,
    t: 0,
  };
}

const GOLD_LOOK: GoldLook = {
  id: 'goldschnabel',
  ...GOLD,
  markColor: '#b27a22',
  shimmer: 1,
  sparkles: true,
  crestBroken: false,
  gem: '#e8445a',
  face: (ctx, s) => {
    const y = s.bob;
    const shock = s.hit && s.frame === 0;
    const kind = s.hit && !shock ? (s.t > 0.6 ? 'x' : 'spiral') : 'open';
    eye(ctx, 25, -21 + y, {
      r: 6.5,
      kind,
      look: [0.6, 0],
      iris: '#2d7fd0',
      pupil: shock ? 0.2 : 0.34,
      lid: s.hit ? 0 : 0.3,
      lidColor: GOLD.body.base,
      lw: 2.2,
      phase: s.frame,
    });
    eye(ctx, 36, -17 + y, {
      r: 8.5,
      kind,
      look: [0.5, 0.05],
      iris: '#2d7fd0',
      pupil: shock ? 0.2 : 0.34,
      lid: s.hit ? 0 : 0.3,
      lidColor: GOLD.body.base,
      lw: 2.5,
      phase: -s.frame,
    });
    if (!s.hit) {
      // lashes
      ctx.beginPath();
      ctx.moveTo(28.5, -22 + y);
      ctx.lineTo(24, -25 + y);
      ctx.moveTo(29.5, -19.5 + y);
      ctx.lineTo(24.5, -20.5 + y);
      ink(ctx, 2);
    }
    beak(ctx, 41, -9 + y, {
      len: 29,
      h: 17,
      pal: GOLD.beak,
      open: s.hit ? 0.5 : 0.04,
      hook: 0.38,
      tongue: s.hit && !shock,
      lw: 3,
    });
    gloss(ctx, 52, -13 + y, 7, 2.2, 0.1, 0.9);
    sparkle(ctx, 60, -12 + y, 3.5 + Math.abs(Math.sin(TAU * s.p)) * 2.5);
  },
  overlay: (ctx, s) => {
    if (!s.hit) return;
    const r = rng('goldschnabel', s.frame, 9);
    const n = 3 + s.frame * 2;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (r() - 0.5) * 4.6;
      const d = 24 + s.t * 30 + r() * 12;
      coin(ctx, Math.cos(a) * d * 1.2, Math.sin(a) * d * 0.9 - 4, 6 + r() * 2, r() * TAU);
    }
  },
};

export function paintGoldschnabel(ctx: Ctx2D, req: CreatureFrameRequest): void {
  ctx.save();
  drawGoldBird(ctx, goldState(req), GOLD_LOOK);
  ctx.restore();
}
