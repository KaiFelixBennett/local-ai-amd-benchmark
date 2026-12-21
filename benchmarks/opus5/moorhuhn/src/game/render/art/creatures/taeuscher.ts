/**
 * Täuscher – the trickster. variant 0: painted up as a Goldschnabel with tells (flaky paint
 * showing brown feathers, crooked beak, sly brows). variant 1: revealed – peeling paint,
 * cheeky grin and a party blower.
 */
import type { CreatureFrameRequest, Ctx2D } from '../contracts';
import type { PathFn } from './kit';
import type { GoldLook, GoldState } from './goldschnabel';
import { GOLD, drawGoldBird, goldState, sparkle } from './goldschnabel';
import { TAU, beak, blush, brow, cel, eye, featherMarks, ink, leafPath, pal, rgba, rng } from './kit';

const BROWN = pal('#8a5a34', 0.32, 0.38);
const PAINT = pal('#e8a33c', 0.34, 0.5);

function jaggedPath(cx: number, cy: number, r: number, seed: number, n = 9): PathFn {
  const rand = rng('taeuscher', 0, seed);
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const rr = r * (0.55 + rand() * 0.55);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8]);
  }
  return (c) => {
    c.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
    c.closePath();
  };
}

function patches(
  ctx: Ctx2D,
  body: PathFn,
  s: GoldState,
  list: Array<[number, number, number]>,
  fill: string,
  edge: string,
): void {
  ctx.save();
  body(ctx);
  ctx.clip();
  list.forEach(([x, y, r], i) => {
    const p = jaggedPath(x, y + s.bob, r, i + 3);
    p(ctx);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.save();
    ctx.translate(-1, -1);
    p(ctx);
    ink(ctx, 1.4, edge);
    ctx.restore();
    p(ctx);
    ink(ctx, 1.3, rgba('#2a1b12', 0.75));
  });
  ctx.restore();
}

function partyBlower(ctx: Ctx2D, x: number, y: number, ext: number, turns: number): void {
  const a = -1.05;
  const pts: Array<[number, number]> = [];
  const len = 5 + ext * 15;
  for (let i = 0; i <= 6; i++) {
    const k = i / 6;
    pts.push([x + Math.cos(a) * len * k, y + Math.sin(a) * len * k]);
  }
  const ex = x + Math.cos(a) * len;
  const ey = y + Math.sin(a) * len;
  const R = 5.5;
  const na = a + Math.PI / 2;
  const cx = ex + Math.cos(na) * -R;
  const cy = ey + Math.sin(na) * -R;
  const a0 = Math.atan2(ey - cy, ex - cx);
  const steps = Math.round(20 * turns);
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    const ang = a0 - k * turns * TAU;
    const rr = R * (1 - 0.65 * k);
    pts.push([cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr]);
  }
  const path = (): void => {
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  };
  path();
  ink(ctx, 10.5);
  path();
  ink(ctx, 6.5, '#35b3e6');
  ctx.save();
  ctx.setLineDash([2, 5]);
  path();
  ink(ctx, 2.6, '#ffe04a');
  ctx.setLineDash([]);
  ctx.translate(-1, -1.2);
  path();
  ink(ctx, 1.4, rgba('#d8f4ff', 0.8));
  ctx.restore();
  // paper tassel at the tip of the unrolled blower
  if (turns < 0.6) {
    const last = pts[pts.length - 1];
    if (last) {
      for (let i = 0; i < 3; i++) {
        cel(
          ctx,
          leafPath(last[0], last[1], last[0] - 4 + i * 5, last[1] - 9 + Math.abs(i - 1) * 2, 2.2),
          pal(['#e8414f', '#ffd23f', '#6fd06a'][i] ?? '#fff'),
          { shadow: [0.5, 0.5], rim: [0.2, 0.2], lw: 1.6 },
        );
      }
    }
  }
  // mouthpiece
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  cel(
    ctx,
    (c) => {
      c.beginPath();
      c.roundRect(-7, -3.5, 9, 7, 2);
    },
    pal('#ffd23f'),
    { shadow: [1, 1.5], rim: [0.4, 0.4], lw: 2.2 },
  );
  ctx.restore();
}

const DISGUISE: GoldLook = {
  id: 'taeuscher',
  ...GOLD,
  body: PAINT,
  wing: pal('#d9952f', 0.32, 0.45),
  plume: pal('#e0a23a', 0.32, 0.45),
  beak: { base: '#f5c23a', shadow: '#c97d1e', light: '#ffeeb0' },
  markColor: '#a66a22',
  shimmer: 0.6,
  sparkles: true,
  crestBroken: true,
  gem: '#9b8f80',
  overBody: (ctx, s, body) => {
    patches(
      ctx,
      body,
      s,
      [
        [-20, 8, 8],
        [6, -4, 5],
        [-4, 24, 6],
        [20, -26, 4.5],
        [-30, -10, 5],
      ],
      BROWN.base,
      '#fff0b0',
    );
    featherMarks(
      ctx,
      body,
      rng('taeuscher', 0, 8),
      5,
      { x: -28, y: 0 + s.bob, w: 20, h: 16 },
      '#5a3a20',
      3,
      0.6,
    );
    if (s.hit) {
      const r = rng('taeuscher', s.frame, 12);
      for (let i = 0; i < 2 + s.frame * 2; i++) {
        const a = r() * TAU;
        const d = 42 + s.t * 16;
        const flake = jaggedPath(Math.cos(a) * d, Math.sin(a) * d * 0.8, 4 + r() * 2, 20 + i, 6);
        cel(ctx, flake, PAINT, { shadow: [1, 1], rim: [0.4, 0.4], lw: 1.6 });
      }
    }
  },
  face: (ctx, s) => {
    const y = s.bob;
    if (s.hit) {
      const laugh = s.frame >= 2;
      eye(ctx, 25, -21 + y, { r: 6.5, kind: laugh ? 'happy' : 'spiral', lw: 2.2, phase: s.frame });
      eye(ctx, 36, -17 + y, { r: 8.5, kind: laugh ? 'happy' : 'open', pupil: 0.22, lw: 2.5 });
    } else {
      eye(ctx, 25, -21 + y, {
        r: 6.5,
        look: [1, 0.2],
        iris: '#6b8f3a',
        pupil: 0.36,
        lid: 0.5,
        lidTilt: 0.25,
        lidColor: PAINT.base,
        lw: 2.2,
      });
      eye(ctx, 36, -17 + y, {
        r: 8.5,
        look: [1, 0.25],
        iris: '#6b8f3a',
        pupil: 0.36,
        lid: 0.5,
        lidTilt: 0.25,
        lidColor: PAINT.base,
        lw: 2.5,
      });
    }
    brow(ctx, 36, -28 + y, 13, s.hit ? -0.4 : 0.38, 3, 0.25);
    brow(ctx, 24, -31 + y, 9, s.hit ? -0.3 : -0.25, 2.6, 0.25);
    beak(ctx, 41, -9 + y, {
      len: 27,
      h: 16,
      pal: DISGUISE.beak,
      open: s.hit ? 0.45 : 0.06,
      hook: 0.2,
      angle: 0.13,
      tongue: s.hit,
      lw: 3,
    });
    // paint chip on the beak showing grey horn underneath
    const chip = jaggedPath(55, -8 + y, 3.6, 40, 7);
    cel(ctx, chip, pal('#9b8f80'), { shadow: [0.8, 0.8], rim: [0.3, 0.3], lw: 1.4 });
    // smirk
    ctx.beginPath();
    ctx.moveTo(38, 2 + y);
    ctx.quadraticCurveTo(43, 5 + y, 47, 2 + y);
    ink(ctx, 2);
  },
  overlay: (ctx, s) => {
    if (!s.hit) return;
    confetti(ctx, s);
  },
};

function confetti(ctx: Ctx2D, s: GoldState): void {
  const r = rng('taeuscher', s.frame, 31);
  const colors = ['#e8414f', '#3fb6e8', '#ffd23f', '#6fd06a', '#c46ae8'];
  for (let i = 0; i < 6 + s.frame * 3; i++) {
    const a = r() * TAU;
    const d = 28 + r() * 26;
    const x = Math.cos(a) * d * 1.2;
    const y = Math.sin(a) * d * 0.9 - 6;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(r() * TAU);
    ctx.fillStyle = colors[i % colors.length] ?? '#fff';
    ctx.fillRect(-3.5, -2, 7, 4);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = rgba('#2a1b12', 0.7);
    ctx.strokeRect(-3.5, -2, 7, 4);
    ctx.restore();
  }
}

const REVEALED: GoldLook = {
  id: 'taeuscher',
  body: BROWN,
  wing: pal('#6f4526', 0.3, 0.35),
  far: pal('#57361f', 0.28, 0.3),
  belly: pal('#d2a878', 0.25, 0.45),
  plume: pal('#7d4f2e', 0.3, 0.4),
  beak: { base: '#c9a15a', shadow: '#8f6a30', light: '#ecd49a' },
  markColor: '#4a2e18',
  shimmer: 0,
  sparkles: false,
  crestBroken: true,
  gem: '#e8a33c',
  overBody: (ctx, s, body) => {
    patches(
      ctx,
      body,
      s,
      [
        [-14, -12, 9],
        [10, 20, 7],
        [30, -22, 5],
      ],
      PAINT.base,
      '#fff4c0',
    );
    // curling flake of paint
    const y = s.bob;
    cel(ctx, leafPath(-24, -6 + y, -38, -20 + y + Math.sin(TAU * s.p) * 2, 5, 0.4), PAINT, {
      shadow: [1, 1],
      rim: [0.5, 0.5],
      lw: 1.8,
    });
  },
  face: (ctx, s) => {
    const y = s.bob;
    const wink = s.hit ? s.frame % 2 === 1 : false;
    eye(ctx, 25, -21 + y, {
      r: 7,
      kind: s.hit && s.frame >= 2 ? 'happy' : 'open',
      look: [0.5, 0.1],
      pupil: 0.45,
      lw: 2.2,
    });
    eye(ctx, 36, -17 + y, {
      r: 9,
      kind: wink || (s.hit && s.frame >= 2) ? 'happy' : 'open',
      look: [0.4, 0.15],
      pupil: 0.45,
      lw: 2.5,
    });
    brow(ctx, 37, -30 + y, 12, -0.35, 3, 0.35);
    brow(ctx, 24, -32 + y, 9, -0.2, 2.6, 0.35);
    blush(ctx, 34, -4 + y, 6, 3.5, 0.5);
    beak(ctx, 41, -9 + y, { len: 25, h: 15, pal: REVEALED.beak, open: 0.22, hook: 0.2, angle: 0.08, lw: 3 });
    // leftover gold paint on the beak
    cel(ctx, jaggedPath(50, -12 + y, 5, 44, 7), PAINT, { shadow: [1, 1], rim: [0.4, 0.4], lw: 1.4 });
    const ext = s.hit ? 1 : 0.2 + 0.8 * Math.abs(Math.sin(TAU * s.p));
    partyBlower(ctx, 52, -6 + y, ext, s.hit ? 0.35 : 1.3 - ext * 0.8);
  },
  overlay: (ctx, s) => {
    if (s.hit) confetti(ctx, s);
    else sparkle(ctx, 58, -40 + s.bob, 3 + 2 * Math.abs(Math.sin(TAU * s.p)));
  },
};

export function paintTaeuscher(ctx: Ctx2D, req: CreatureFrameRequest): void {
  ctx.save();
  const s = goldState(req);
  drawGoldBird(ctx, s, req.variant >= 1 ? REVEALED : DISGUISE);
  ctx.restore();
}
