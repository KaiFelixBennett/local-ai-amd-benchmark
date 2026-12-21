/**
 * Loopington – the stunt-pilot show-off: a sleek cobalt acrobat with sweeping swept-back wings,
 * brass aviator goggles pushed up on the forehead and an endless red scarf streaming behind.
 * variant 1: exhausted – goggles askew, spiral eyes, tongue out, smoking tail, tattered scarf.
 */
import type { BossFrameRequest, Ctx2D } from '../contracts';
import type { Pal, PathFn, Pt } from '../creatures/kit';
import {
  TAU,
  beak,
  blush,
  brow,
  cel,
  celUnion,
  dizzyStars,
  ellipsePath,
  eye,
  featherMarks,
  flight,
  gloss,
  ink,
  leafPath,
  looseFeather,
  pal,
  puffTufts,
  rgba,
  rng,
  sweatDrop,
  wing,
  wingAngle,
} from '../creatures/kit';
import { BLW, DLW, clang, crack, puff, sparkle, squintEye } from './bossKit';

const BODY = pal('#3d8ee0', 0.36, 0.45);
const BACK = pal('#2b63b2', 0.32, 0.4);
const BELLY = pal('#f6ecd4', 0.25, 0.5);
const BEAK = pal('#ffbe3b', 0.3, 0.5);
const SCARF = pal('#e0403a', 0.32, 0.42);
const SCARF_BACK = pal('#b82e33', 0.3, 0.35);
const STRAP = pal('#7a4a2c', 0.34, 0.3);
const BRASS = pal('#dba646', 0.35, 0.5);
const LENS: Pal = { base: '#7fd6ee', shadow: '#3f8fb8', light: '#d8f6ff' };
const SMOKE = pal('#a3a3b0', 0.3, 0.5);
const SOOT = pal('#3b4560', 0.3, 0.3);

interface State {
  frame: number;
  variant: number;
  hurt: boolean;
  t: number;
  phase: number;
  bob: number;
  sq: number;
  nearA: number;
  farA: number;
  bend: number;
  tilt: number;
  scarfAmp: number;
}

const bodyPath =
  (s: State): PathFn =>
  (c) => {
    c.beginPath();
    c.ellipse(-6, 12, 76 * (1 + s.sq), 38 * (1 - s.sq), -0.06, 0, TAU);
    c.moveTo(82, -10);
    c.arc(48, -10, 34, 0, TAU);
  };

/** Scarf tail: smooth edges with a notched (or tattered) end. */
function scarfTail(ctx: Ctx2D, s: State, len: number, y0: number, lag: number, w: number, p: Pal): void {
  const n = 12;
  const tatter = s.variant === 1;
  const centre: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const droop = tatter ? 30 * u * u : -6 * u + 10 * u * u;
    const wave = Math.sin(u * TAU * 1.25 - s.phase * TAU - lag) * s.scarfAmp * Math.min(1, u * 1.6);
    centre.push([14 - len * u, y0 + droop + wave]);
  }
  const left: Pt[] = [];
  const right: Pt[] = [];
  centre.forEach((pt, i) => {
    const a = centre[Math.max(0, i - 1)] as Pt;
    const b = centre[Math.min(n - 1, i + 1)] as Pt;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const d = Math.hypot(dx, dy) || 1;
    const u = i / (n - 1);
    const hw = (w * (1 - u * 0.25)) / 2;
    left.push([pt[0] - (dy / d) * hw, pt[1] + (dx / d) * hw]);
    right.push([pt[0] + (dy / d) * hw, pt[1] - (dx / d) * hw]);
  });
  const smoothEdge = (c: Ctx2D, pts: Pt[]): void => {
    for (let i = 1; i < pts.length - 1; i++) {
      const [x, y] = pts[i] as Pt;
      const [nx, ny] = pts[i + 1] as Pt;
      c.quadraticCurveTo(
        x,
        y,
        i === pts.length - 2 ? nx : (x + nx) / 2,
        i === pts.length - 2 ? ny : (y + ny) / 2,
      );
    }
  };
  const endL = left[n - 1] as Pt;
  const endR = right[n - 1] as Pt;
  const tip = centre[n - 1] as Pt;
  const path: PathFn = (c) => {
    c.beginPath();
    c.moveTo((left[0] as Pt)[0], (left[0] as Pt)[1]);
    smoothEdge(c, left);
    if (tatter) {
      const steps = 5;
      for (let k = 1; k < steps; k++) {
        const f = k / steps;
        const inset = k % 2 === 1 ? 12 + (k % 3) * 4 : 0;
        c.lineTo(endL[0] + (endR[0] - endL[0]) * f + inset, endL[1] + (endR[1] - endL[1]) * f);
      }
    } else {
      c.lineTo(tip[0] + 10, tip[1]);
    }
    c.lineTo(endR[0], endR[1]);
    const back = [...right].reverse();
    smoothEdge(c, back);
    c.closePath();
  };
  cel(ctx, path, p, { shadow: [3, 5], rim: [1.5, 1.5], lw: DLW });
  ctx.save();
  path(ctx);
  ctx.clip();
  // fold shading where the ribbon turns
  for (let i = 2; i < n - 1; i += 3) {
    const [x, y] = centre[i] as Pt;
    ctx.fillStyle = rgba(p.shadow, 0.55);
    ellipsePath(x, y + w * 0.25, len * 0.06, w * 0.5)(ctx);
    ctx.fill();
  }
  // white stunt stripes near the end
  ctx.beginPath();
  for (const u of [0.78, 0.86]) {
    const i = Math.round(u * (n - 1));
    const [x, y] = centre[i] as Pt;
    ctx.moveTo(x - 3, y - w);
    ctx.lineTo(x + 3, y + w);
  }
  ink(ctx, 4, '#fff6e6');
  ctx.restore();
  path(ctx);
  ink(ctx, DLW);
  if (tatter) {
    const [hx, hy] = centre[Math.round((n - 1) * 0.6)] as Pt;
    ctx.fillStyle = '#6e1a22';
    ellipsePath(hx, hy, 4, 3)(ctx);
    ctx.fill();
    ink(ctx, 1.8);
  }
}

function neckScarf(ctx: Ctx2D): void {
  const band: PathFn = (c) => {
    c.beginPath();
    c.moveTo(18, -40);
    c.quadraticCurveTo(26, -4, 52, 20);
    c.lineTo(42, 31);
    c.quadraticCurveTo(10, 2, 4, -30);
    c.closePath();
  };
  cel(ctx, band, SCARF, { shadow: [3, 4], rim: [1.2, 1.2], lw: DLW });
  cel(ctx, ellipsePath(12, -28, 10, 11, 0.4), SCARF, { shadow: [3, 3], rim: [1, 1], lw: DLW });
}

function goggles(ctx: Ctx2D, s: State): void {
  const askew = s.variant === 1;
  ctx.save();
  if (askew) {
    ctx.translate(58, -16);
    ctx.rotate(0.55);
    ctx.translate(-58, 16);
    ctx.translate(-4, 18);
  } else if (s.hurt) {
    ctx.translate(0, -6 * s.t);
    ctx.rotate(-0.05 * s.t);
  }
  const strap: PathFn = (c) => {
    c.beginPath();
    c.moveTo(14, -30);
    c.quadraticCurveTo(44, -48, 70, -44);
    c.lineTo(72, -34);
    c.quadraticCurveTo(44, -38, 18, -20);
    c.closePath();
  };
  cel(ctx, strap, STRAP, { shadow: [2, 3], rim: [1, 1], lw: 3 });
  const lens = (x: number, y: number, r: number, cracked: boolean): void => {
    cel(ctx, ellipsePath(x, y, r + 4, r + 4), BRASS, { shadow: [2.5, 3], rim: [1, 1], lw: 3.2 });
    ctx.save();
    ctx.globalAlpha = askew ? 0.7 : 1;
    cel(ctx, ellipsePath(x, y, r, r), LENS, { shadow: [r * 0.3, r * 0.35], rim: [0.8, 0.8], lw: 2.4 });
    ctx.restore();
    gloss(ctx, x - r * 0.35, y - r * 0.35, r * 0.35, r * 0.18, -0.7, 0.85);
    if (cracked)
      crack(
        ctx,
        [
          [x - r * 0.6, y - r * 0.2],
          [x - r * 0.1, y + r * 0.1],
          [x + r * 0.2, y - r * 0.4],
          [x + r * 0.6, y + r * 0.3],
        ],
        1.8,
      );
  };
  lens(56, -46, 10, false);
  ctx.beginPath();
  ctx.moveTo(66, -44);
  ctx.lineTo(70, -42);
  ink(ctx, 4, BRASS.shadow);
  lens(79, -40, 8, askew);
  ctx.restore();
}

function face(ctx: Ctx2D, s: State): void {
  const tired = s.variant === 1;
  const lidColor = BODY.base;
  if (s.hurt) {
    squintEye(ctx, 55, -12, 12, 1, 4);
    squintEye(ctx, 76, -13, 9, -1, 3.6);
  } else if (tired) {
    eye(ctx, 54, -11, { r: 13, kind: 'spiral', phase: s.frame * 0.9, lw: 3 });
    eye(ctx, 75, -13, { r: 9.5, kind: 'spiral', phase: -s.frame * 1.1, lw: 2.6 });
  } else {
    eye(ctx, 54, -11, { r: 13, look: [0.65, 0.05], pupil: 0.46, lid: 0.3, lidTilt: -0.12, lidColor, lw: 3 });
    eye(ctx, 75, -13, { r: 9.5, look: [0.65, 0.05], pupil: 0.46, lid: 0.3, lidTilt: 0.1, lidColor, lw: 2.6 });
    brow(ctx, 52, -30, 22, -0.28, 4.2, 0.35);
    brow(ctx, 76, -28, 14, 0.18, 3.6, 0.3);
  }
  blush(ctx, 62, 8, 8, 4.5, tired || s.hurt ? 0.55 : 0.35);
  beak(ctx, 76, 0, {
    len: 38,
    h: 22,
    pal: BEAK,
    open: s.hurt ? 0.4 : tired ? 0.42 : 0.1,
    hook: 0.18,
    angle: tired ? 0.2 : -0.04,
    lw: 3.4,
    tongue: tired || s.hurt,
  });
  if (!tired && !s.hurt) {
    // confident grin crease
    ctx.beginPath();
    ctx.moveTo(78, 10);
    ctx.quadraticCurveTo(70, 12, 66, 4);
    ink(ctx, 2.8);
  }
}

function draw(ctx: Ctx2D, s: State): void {
  const r = rng('loopington', s.frame, s.variant * 10 + (s.hurt ? 5 : 0));
  const tired = s.variant === 1;
  ctx.save();
  ctx.translate(0, 6 + s.bob);
  ctx.rotate(s.tilt);
  ctx.translate(0, -6);
  wing(ctx, {
    root: [6, -18],
    len: 116,
    chord: 44,
    angle: s.farA,
    pal: pal('#23589e', 0.3, 0.32),
    feathers: 6,
    bend: s.bend,
    back: [-40, 14],
    lw: 4.4,
    scallop: tired ? 1.3 : 0.9,
    tipColor: '#1c457e',
  });
  scarfTail(ctx, s, 132, -20, 1.1, 13, SCARF_BACK);
  // swallow tail
  const tw = Math.sin(s.phase * TAU - 1.2) * 4;
  for (const [tx, ty, w] of [
    [-146, -8 + tw, 9],
    [-138, 26 + tw * 1.3, 9],
    [-124, 10 + tw, 8],
  ] as const) {
    cel(ctx, leafPath(-66, 12, tx, ty, w, 0.58), tired ? SOOT : BACK, {
      shadow: [2, 3],
      rim: [1, 1],
      lw: DLW,
    });
  }
  if (s.hurt || tired) puffTufts(ctx, -6, 12, 76, 38, r, 9, 10 + s.t * 8, BODY, 0, TAU, 3);
  const body = bodyPath(s);
  celUnion(ctx, body, BODY, { shadow: [10, 10], rim: [3, 3.5], lw: BLW });
  ctx.save();
  body(ctx);
  ctx.clip();
  ctx.fillStyle = rgba(BACK.base, 0.6);
  ellipsePath(-30, -14, 60, 22, -0.1)(ctx);
  ctx.fill();
  cel(ctx, ellipsePath(18, 34, 64, 24, -0.12), BELLY, { shadow: [6, 6], rim: [2, 2], noInk: true });
  // racing swoosh
  ctx.beginPath();
  ctx.moveTo(-70, 8);
  ctx.quadraticCurveTo(-10, -6, 40, 10);
  ctx.quadraticCurveTo(-10, 4, -70, 16);
  ctx.closePath();
  ctx.fillStyle = '#ffd45a';
  ctx.fill();
  ink(ctx, 2);
  ctx.restore();
  featherMarks(ctx, body, rng('loopington', 0, 3), 16, { x: -76, y: -24, w: 90, h: 30 }, BACK.shadow, 5, 0.5);
  // quiff crest
  const qw = Math.sin(s.phase * TAU - 0.8) * 3 + (tired ? 10 : 0);
  for (const [x1, y1, w] of [
    [4, -52 + qw, 7],
    [12, -62 + qw, 8],
    [26, -60 + qw * 0.6, 7],
  ] as const) {
    cel(ctx, leafPath(42, -40, x1, y1, w, 0.45), BACK, { shadow: [2, 2.5], rim: [1, 1], lw: 3.2 });
  }
  neckScarf(ctx);
  scarfTail(ctx, s, 150, -30, 0, 15, SCARF);
  face(ctx, s);
  goggles(ctx, s);
  wing(ctx, {
    root: [-4, -6],
    len: 126,
    chord: 50,
    angle: s.nearA,
    pal: BODY,
    feathers: 6,
    bend: s.bend,
    back: [-46, 18],
    lw: BLW - 0.5,
    scallop: tired ? 1.3 : 0.9,
    tipColor: '#2a5ea8',
  });
  ctx.restore();
}

export function paintLoopington(ctx: Ctx2D, req: BossFrameRequest): void {
  ctx.save();
  const variant = Math.max(0, Math.min(1, req.variant));
  const tired = variant === 1;
  if (req.pose === 'hurt') {
    const t = req.frames > 1 ? req.frame / (req.frames - 1) : 1;
    const s: State = {
      frame: req.frame,
      variant,
      hurt: true,
      t: 1 - t * 0.4,
      phase: 0.3 + t * 0.2,
      bob: -2 * t,
      sq: t === 0 ? 0.04 : -0.02,
      nearA: -2.6 - t * 0.15,
      farA: -2.35 - t * 0.15,
      bend: 0.7,
      tilt: t === 0 ? -0.1 : 0.04,
      scarfAmp: 18,
    };
    draw(ctx, s);
    const r = rng('loopington-hurt', req.frame, variant);
    if (t === 0) clang(ctx, 100, -58, 24, 0.3, 3.2);
    else {
      clang(ctx, 108, -60, 16, 0.8, 2.8);
      sparkle(ctx, 84, -92, 6, '#fff3b0', 0.3, 1.2);
    }
    for (let i = 0; i < 3; i++) {
      const a = Math.PI * (0.8 + i * 0.3) + r() * 0.3;
      looseFeather(
        ctx,
        Math.cos(a) * 100,
        6 + Math.sin(a) * 62,
        15 + r() * 5,
        a + r(),
        i % 2 ? BODY : BELLY,
        2.4,
      );
    }
    if (tired) puff(ctx, -122, -24, 14, SMOKE, rng('loopington-smoke', req.frame), 5, 0.85, 2.6);
  } else {
    const f = flight(req.frame, req.frames);
    const s: State = {
      frame: req.frame,
      variant,
      hurt: false,
      t: 0,
      phase: f.p,
      bob: tired ? f.bob * 1.6 : f.bob,
      sq: f.sq * 0.025,
      nearA: tired ? wingAngle(f.down, -2.55, -3.75) : wingAngle(f.down, -2.48, -3.95),
      farA: tired ? wingAngle(f.down, -2.5, -3.55) : wingAngle(f.down, -2.42, -3.8),
      bend: -f.vel * (tired ? 0.7 : 0.45),
      tilt: tired ? 0.05 + f.sq * 0.02 : -0.03,
      scarfAmp: tired ? 8 : 13,
    };
    draw(ctx, s);
    if (tired) {
      for (let i = 0; i < 3; i++) {
        const k = (f.p + i / 3) % 1;
        puff(
          ctx,
          -104 - k * 28,
          -2 - k * 44,
          8 + k * 9,
          SMOKE,
          rng('loopington-smoke', i),
          5,
          0.95 - k * 0.5,
          2.4,
        );
      }
      dizzyStars(ctx, 54, -62, 30, 8, f.p, 3, 7);
      sweatDrop(ctx, 96, -40, 6, 0.4);
    } else if (req.frame === 2) {
      sparkle(ctx, 92, -26, 8, '#fffbe0', 0.2, 1.4);
    }
  }
  ctx.restore();
}
