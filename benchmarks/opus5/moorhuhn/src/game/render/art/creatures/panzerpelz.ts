/**
 * Panzerpelz – a very fat grey-brown bird in improvised kitchen armour with tiny, struggling wings.
 * variant 0: cooking-pot helmet (dented), tin-can chest plate with rivets, pan-lid shoulder guard
 * variant 1: helmet gone (bump + plaster), cracked chest plate with a bandage
 * variant 2: no armour – fluffy, embarrassed, in heart-print "underwear" fluff
 */
import type { CreatureFrameRequest, Ctx2D } from '../contracts';
import type { PathFn } from './kit';
import {
  INK,
  TAU,
  beak,
  blush,
  brow,
  burst,
  cel,
  celUnion,
  dizzyStars,
  ellipsePath,
  eye,
  featherMarks,
  flight,
  foot,
  gloss,
  hitT,
  ink,
  leafPath,
  looseFeather,
  pal,
  puffTufts,
  rgba,
  rng,
  sweatDrop,
  tailFan,
  wing,
  wingAngle,
} from './kit';

const BODY = pal('#8f8478', 0.32, 0.4);
const WING = pal('#6f645a', 0.3, 0.35);
const FAR = pal('#564c45', 0.28, 0.3);
const BELLY = pal('#d6c5a8', 0.25, 0.45);
const TIN = pal('#b2bcc6', 0.36, 0.55);
const IRON = pal('#7d8894', 0.36, 0.5);
const BEAK = pal('#eba23a', 0.3, 0.5);
const STRAP = pal('#7a4a2a', 0.3, 0.35);
const BANDAGE = pal('#f3ead6', 0.2, 0.5);
const SHORTS = pal('#fbf6ee', 0.2, 0.5);
const SKIN = pal('#f09a9a', 0.25, 0.45);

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
  v: number;
  /** Armour jitter on hit. */
  jx: number;
}

function rivet(ctx: Ctx2D, x: number, y: number, r = 2.6): void {
  cel(ctx, ellipsePath(x, y, r, r), TIN, { shadow: [0.9, 1], rim: [0.3, 0.3], lw: 1.6 });
}

const platePath =
  (y: number, jx: number): PathFn =>
  (c) => {
    c.beginPath();
    c.moveTo(-16 + jx, -4 + y);
    c.quadraticCurveTo(18 + jx, -12 + y, 50 + jx, -2 + y);
    c.quadraticCurveTo(64 + jx, 20 + y, 46 + jx, 46 + y);
    c.quadraticCurveTo(14 + jx, 60 + y, -12 + jx, 54 + y);
    c.quadraticCurveTo(-28 + jx, 24 + y, -16 + jx, -4 + y);
    c.closePath();
  };

function chestPlate(ctx: Ctx2D, s: S, y: number): void {
  const jx = s.jx;
  const plate = platePath(y, jx);
  cel(ctx, plate, TIN, { shadow: [7, 7], rim: [2, 2.5], noInk: true });
  ctx.save();
  plate(ctx);
  ctx.clip();
  // faded label band with a fish glyph
  ctx.beginPath();
  ctx.moveTo(-30 + jx, 18 + y);
  ctx.quadraticCurveTo(20 + jx, 8 + y, 66 + jx, 20 + y);
  ctx.lineTo(66 + jx, 34 + y);
  ctx.quadraticCurveTo(20 + jx, 24 + y, -30 + jx, 34 + y);
  ctx.closePath();
  ctx.fillStyle = rgba('#c95a3c', 0.85);
  ctx.fill();
  ctx.fillStyle = rgba('#f7e3b5', 0.9);
  ellipsePath(22 + jx, 24 + y, 8, 4.2)(ctx);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(13 + jx, 24 + y);
  ctx.lineTo(7 + jx, 20 + y);
  ctx.lineTo(7 + jx, 28 + y);
  ctx.closePath();
  ctx.fill();
  // ribs
  for (const ry of [12, 40]) {
    ctx.beginPath();
    ctx.moveTo(-30 + jx, ry + y);
    ctx.quadraticCurveTo(20 + jx, ry - 9 + y, 66 + jx, ry + 2 + y);
    ink(ctx, 2.2, rgba('#4f5968', 0.8));
    ctx.beginPath();
    ctx.moveTo(-30 + jx, ry + 3 + y);
    ctx.quadraticCurveTo(20 + jx, ry - 6 + y, 66 + jx, ry + 5 + y);
    ink(ctx, 1.6, rgba('#f2f6fa', 0.8));
  }
  gloss(ctx, 2 + jx, 4 + y, 5, 16, 0.25, 0.55);
  if (s.v === 1) {
    // missing chunk showing feathers
    const hole: PathFn = (c) => {
      c.beginPath();
      c.moveTo(56 + jx, 2 + y);
      c.lineTo(44 + jx, 4 + y);
      c.lineTo(48 + jx, 10 + y);
      c.lineTo(40 + jx, 16 + y);
      c.lineTo(60 + jx, 20 + y);
      c.closePath();
    };
    cel(ctx, hole, BELLY, { shadow: [2, 2], rim: [0.5, 0.5], lw: 2.2 });
    // crack
    ctx.beginPath();
    ctx.moveTo(42 + jx, 14 + y);
    ctx.lineTo(32 + jx, 20 + y);
    ctx.lineTo(36 + jx, 27 + y);
    ctx.lineTo(22 + jx, 33 + y);
    ctx.lineTo(26 + jx, 42 + y);
    ctx.lineTo(12 + jx, 50 + y);
    ink(ctx, 2.6);
    ctx.translate(1.2, 1.4);
    ctx.stroke();
  }
  ctx.restore();
  plate(ctx);
  ink(ctx, 3.5);
  const rivets: Array<[number, number]> =
    s.v === 1
      ? [
          [-10, 1],
          [6, -3],
          [22, -4],
          [-6, 49],
          [26, 53],
        ]
      : [
          [-10, 1],
          [6, -3],
          [22, -4],
          [38, -2],
          [-6, 49],
          [10, 53],
          [26, 53],
          [40, 47],
        ];
  for (const [x, ry] of rivets) rivet(ctx, x + jx, ry + y);
  if (s.v === 1) {
    // bandage across the plate
    ctx.save();
    ctx.translate(18 + jx, 28 + y);
    ctx.rotate(-0.55);
    const band: PathFn = (c) => {
      c.beginPath();
      c.moveTo(-34, -6);
      c.quadraticCurveTo(0, -9, 34, -6);
      c.lineTo(35, 6);
      c.quadraticCurveTo(0, 3, -35, 6);
      c.closePath();
    };
    cel(ctx, band, BANDAGE, { shadow: [2, 3], rim: [1, 1], lw: 2.6 });
    ctx.beginPath();
    for (let x = -28; x <= 28; x += 7) {
      ctx.moveTo(x, -4);
      ctx.lineTo(x + 2, 3);
    }
    ink(ctx, 1.2, rgba('#b9a888', 0.8));
    // tied ends
    cel(ctx, leafPath(34, 0, 46, -10, 3.5), BANDAGE, { shadow: [1, 1], rim: [0.4, 0.4], lw: 2.2 });
    cel(ctx, leafPath(34, 0, 45, 9, 3.5), BANDAGE, { shadow: [1, 1], rim: [0.4, 0.4], lw: 2.2 });
    ctx.restore();
  }
}

function panLid(ctx: Ctx2D, s: S, y: number): void {
  ctx.save();
  ctx.translate(-10 + s.jx * 1.4, -26 + y - (s.hit ? s.t * 4 : 0));
  ctx.rotate(-0.3 + (s.hit ? s.t * 0.3 : 0));
  cel(ctx, ellipsePath(0, 0, 25, 12), IRON, { shadow: [3, 4], rim: [1.2, 1.5], lw: 3.2 });
  ctx.beginPath();
  ctx.ellipse(1, 0.5, 16, 7, 0, 0, TAU);
  ink(ctx, 1.8, rgba('#3e4652', 0.7));
  gloss(ctx, -10, -4, 7, 2.5, -0.1, 0.6);
  cel(ctx, ellipsePath(0, -4, 6, 3.2), STRAP, { shadow: [1, 1.2], rim: [0.4, 0.4], lw: 2.4 });
  if (s.v === 1) {
    ctx.beginPath();
    ctx.moveTo(8, -9);
    ctx.quadraticCurveTo(12, -3, 18, -7);
    ink(ctx, 2);
  }
  ctx.restore();
}

function potHelmet(ctx: Ctx2D, s: S, y: number): void {
  ctx.save();
  ctx.translate(32 + s.jx, -52 + y - (s.hit ? s.t * 7 : 0));
  ctx.rotate(-0.14 - (s.hit ? s.t * 0.3 : 0));
  // side handles
  for (const hx of [-31, 31]) {
    ctx.beginPath();
    ctx.ellipse(hx, -6, 6, 4, 0, 0, TAU);
    ink(ctx, 6);
    ink(ctx, 2.4, IRON.light);
  }
  const pot: PathFn = (c) => {
    c.beginPath();
    c.moveTo(-26, 6);
    c.lineTo(-24, -14);
    c.quadraticCurveTo(-24, -21, -16, -21);
    c.lineTo(-2, -21);
    c.quadraticCurveTo(5, -13, 11, -20);
    c.lineTo(18, -21);
    c.quadraticCurveTo(25, -21, 25, -14);
    c.lineTo(27, 6);
    c.closePath();
  };
  cel(ctx, pot, IRON, { shadow: [6, 5], rim: [2, 2], lw: 3.4 });
  ctx.beginPath();
  ctx.moveTo(-1, -19);
  ctx.quadraticCurveTo(5, -10, 12, -18);
  ink(ctx, 2, rgba('#39414c', 0.8));
  ctx.beginPath();
  ctx.moveTo(1, -14);
  ctx.quadraticCurveTo(5, -9, 9, -13);
  ink(ctx, 1.4, rgba('#eef3f7', 0.8));
  gloss(ctx, -15, -6, 3, 10, 0.1, 0.6);
  const rim: PathFn = (c) => {
    c.beginPath();
    c.moveTo(-32, 3);
    c.quadraticCurveTo(0, -1, 32, 3);
    c.lineTo(31, 11);
    c.quadraticCurveTo(0, 15, -31, 11);
    c.closePath();
  };
  cel(ctx, rim, IRON, { shadow: [2, 3], rim: [1, 1], lw: 3.2 });
  ctx.restore();
}

function underwear(ctx: Ctx2D, y: number, body: PathFn): void {
  ctx.save();
  body(ctx);
  ctx.clip();
  const shorts: PathFn = (c) => {
    c.beginPath();
    c.moveTo(-64, 24 + y);
    c.quadraticCurveTo(0, 14 + y, 64, 22 + y);
    c.lineTo(64, 70 + y);
    c.lineTo(-64, 70 + y);
    c.closePath();
  };
  cel(ctx, shorts, SHORTS, { shadow: [6, 6], rim: [1.5, 2], noInk: true });
  ctx.fillStyle = rgba('#ff7a8e', 0.9);
  const r = rng('panzerpelz', 0, 21);
  for (let i = 0; i < 9; i++) {
    const hx = -44 + ((i * 23) % 92) + r() * 6;
    const hy = 32 + y + ((i * 7) % 3) * 9 + r() * 4;
    ctx.beginPath();
    ctx.moveTo(hx, hy + 2.5);
    ctx.bezierCurveTo(hx - 4.5, hy - 1, hx - 2, hy - 4.5, hx, hy - 1.5);
    ctx.bezierCurveTo(hx + 2, hy - 4.5, hx + 4.5, hy - 1, hx, hy + 2.5);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(-64, 24 + y);
  ctx.quadraticCurveTo(0, 14 + y, 64, 22 + y);
  ink(ctx, 5.5, '#e9dfe9');
  ink(ctx, 2.4);
  ctx.restore();
}

function draw(ctx: Ctx2D, s: S): void {
  const y = s.bob;
  const r = rng('panzerpelz', s.frame, s.v + 30);
  wing(ctx, {
    root: [20, -24 + y],
    len: 28,
    chord: 18,
    angle: s.farA,
    pal: FAR,
    feathers: 3,
    bend: s.bend,
    lw: 3.2,
  });
  tailFan(ctx, [-52, -2 + y], Math.PI - 0.35 + (s.hit ? -0.4 : 0), 24, 0.9, 3, WING, 7.5);
  foot(ctx, -16, 54 + y, s.hit ? 1.2 : 1.9, s.hit ? 13 : 9, '#e8923a', 3.4);
  foot(ctx, 10, 57 + y, s.hit ? 0.9 : 1.7, s.hit ? 13 : 9, '#e8923a', 3.4);
  if (s.v === 2 || s.hit) {
    puffTufts(
      ctx,
      0,
      8 + y,
      58,
      50,
      rng('panzerpelz', s.hit ? s.frame : 0, 3),
      s.v === 2 ? 16 : 9,
      s.v === 2 ? 9 : 7,
      BODY,
    );
  }
  const body: PathFn = (c) => {
    c.beginPath();
    c.ellipse(0, 8 + y, 58 * (1 + s.sq), 50 * (1 - s.sq), 0, 0, TAU);
    c.moveTo(58, -26 + y);
    c.arc(30, -26 + y, 28, 0, TAU);
  };
  celUnion(ctx, body, BODY, { shadow: [9, 9], rim: [2.5, 3], lw: 3.8 });
  ctx.save();
  body(ctx);
  ctx.clip();
  cel(ctx, ellipsePath(20, 26 + y, 40, 30, -0.2), BELLY, { shadow: [6, 6], rim: [1.5, 2], noInk: true });
  ctx.restore();
  featherMarks(
    ctx,
    body,
    rng('panzerpelz', 0, 1),
    22,
    { x: -52, y: -40 + y, w: 104, h: 90 },
    '#5a4f47',
    6,
    0.45,
  );
  if (s.v === 2) underwear(ctx, y, body);
  if (s.v < 2) {
    // strap from plate over the shoulder
    cel(ctx, leafPath(-4 + s.jx, -4 + y, -30, -18 + y, 5, 0.5), STRAP, {
      shadow: [1, 1.5],
      rim: [0.5, 0.5],
      lw: 2.6,
    });
    chestPlate(ctx, s, y);
  }
  // face
  const shock = s.hit && s.frame === 0;
  if (s.v === 0) {
    eye(ctx, 30, -28 + y, {
      r: 8.5,
      kind: s.hit && !shock ? 'spiral' : 'open',
      lid: s.hit ? 0 : 0.42,
      lidTilt: 0.3,
      lidColor: BODY.base,
      look: [0.6, 0.2],
      pupil: shock ? 0.2 : 0.5,
      lw: 2.6,
      phase: s.frame,
    });
    eye(ctx, 45, -24 + y, {
      r: 10,
      kind: s.hit && !shock ? (s.t > 0.6 ? 'x' : 'spiral') : 'open',
      lid: s.hit ? 0 : 0.42,
      lidTilt: 0.3,
      lidColor: BODY.base,
      look: [0.5, 0.2],
      pupil: shock ? 0.2 : 0.5,
      lw: 2.8,
      phase: -s.frame,
    });
  } else if (s.v === 1) {
    eye(ctx, 30, -30 + y, {
      r: 9,
      kind: s.hit && !shock ? 'spiral' : 'open',
      lid: 0.12,
      lidTilt: -0.35,
      lidColor: BODY.base,
      look: [0.4, 0],
      pupil: 0.36,
      lw: 2.6,
      phase: s.frame,
    });
    eye(ctx, 45, -26 + y, {
      r: 10.5,
      kind: s.hit && !shock ? 'x' : 'open',
      lid: 0.12,
      lidTilt: -0.35,
      lidColor: BODY.base,
      look: [0.3, 0],
      pupil: 0.36,
      lw: 2.8,
    });
    brow(ctx, 42, -42 + y, 14, -0.35, 3.2);
    brow(ctx, 27, -44 + y, 11, -0.2, 3);
    // feather tuft and bump with a plaster
    cel(ctx, leafPath(26, -50 + y, 16, -64 + y, 4), BODY, { shadow: [1, 1.5], rim: [0.5, 0.5], lw: 2.6 });
    cel(ctx, leafPath(30, -51 + y, 32, -66 + y, 4), BODY, { shadow: [1, 1.5], rim: [0.5, 0.5], lw: 2.6 });
    cel(ctx, ellipsePath(42, -50 + y, 8, 5.5, 0.3), SKIN, { shadow: [1.5, 2], rim: [0.6, 0.6], lw: 2.4 });
    for (const a of [0.7, -0.7]) {
      ctx.save();
      ctx.translate(42, -51 + y);
      ctx.rotate(a);
      cel(
        ctx,
        (c) => {
          c.beginPath();
          c.roundRect(-9, -2.6, 18, 5.2, 2.4);
        },
        BANDAGE,
        { shadow: [1, 1], rim: [0.4, 0.4], lw: 2 },
      );
      ctx.restore();
    }
    if (!s.hit) sweatDrop(ctx, 58, -44 + y, 5.5, 0.3);
  } else {
    eye(ctx, 30, -30 + y, {
      r: 9,
      kind: s.hit && !shock ? 'x' : 'open',
      look: [-0.7, 0.55],
      pupil: 0.42,
      lid: 0.25,
      lidTilt: -0.3,
      lidColor: BODY.base,
      lw: 2.6,
    });
    eye(ctx, 45, -26 + y, {
      r: 10.5,
      kind: s.hit && !shock ? 'x' : 'open',
      look: [-0.75, 0.55],
      pupil: 0.42,
      lid: 0.25,
      lidTilt: -0.3,
      lidColor: BODY.base,
      lw: 2.8,
    });
    brow(ctx, 43, -41 + y, 13, -0.4, 3);
    brow(ctx, 28, -43 + y, 10, -0.25, 3);
    blush(ctx, 26, -14 + y, 10, 5, 0.7);
    blush(ctx, 50, -10 + y, 8, 4.5, 0.75);
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      ctx.moveTo(22 + i * 5, -16 + y);
      ctx.lineTo(19 + i * 5, -11 + y);
    }
    ink(ctx, 1.6, rgba('#c0394b', 0.8));
    cel(ctx, leafPath(24, -50 + y, 14, -62 + y, 4), BODY, { shadow: [1, 1.5], rim: [0.5, 0.5], lw: 2.6 });
  }
  beak(ctx, 54, -12 + y, {
    len: 19,
    h: 15,
    pal: BEAK,
    open: s.hit ? 0.55 : s.v === 2 ? 0.05 : 0.1,
    hook: 0.3,
    tongue: s.hit && !shock,
    lw: 3,
  });
  if (s.v === 0) potHelmet(ctx, s, y);
  wing(ctx, {
    root: [-6, -18 + y],
    len: 32,
    chord: 22,
    angle: s.nearA,
    pal: WING,
    feathers: 3,
    bend: s.bend,
    lw: 3.2,
  });
  if (!s.hit) {
    // effort flutter marks
    for (const a of [s.nearA - 0.55, s.nearA + 0.55]) {
      ctx.beginPath();
      ctx.arc(-6, -18 + y, 40, a - 0.18, a + 0.18);
      ink(ctx, 2.2, rgba('#ffffff', 0.75));
    }
  }
  if (s.v < 2) panLid(ctx, s, y);
  if (s.hit) {
    for (let i = 0; i < s.frame + 1; i++) {
      const a = r() * TAU;
      looseFeather(ctx, Math.cos(a) * 66, Math.sin(a) * 52 + 6, 13, a, i % 2 ? BODY : WING);
    }
  }
}

export function paintPanzerpelz(ctx: Ctx2D, req: CreatureFrameRequest): void {
  ctx.save();
  const v = Math.max(0, Math.min(2, req.variant));
  if (req.pose === 'hit') {
    const t = hitT(req.frame, req.frames);
    const s: S = {
      frame: req.frame,
      p: 0,
      bob: 0,
      sq: -0.03 - t * 0.02,
      nearA: -1.3 + Math.sin(req.frame * 2.2) * 0.4,
      farA: -1.05,
      bend: 0.5,
      hit: true,
      t,
      v,
      jx: req.frame % 2 === 0 ? 3 : -3,
    };
    draw(ctx, s);
    const bx = v === 0 ? 62 : v === 1 ? 62 : 58;
    const by = v === 0 ? -64 : v === 1 ? 14 : -52;
    if (req.frame < 2) {
      burst(ctx, bx, by, 18 - req.frame * 3, 8, req.frame * 0.4, '#fff1a0', 2.6);
      burst(ctx, bx, by, 9 - req.frame * 2, 6, 0.3, '#ffffff', 1.8);
    }
    if (v < 2) {
      // popped rivets
      for (let i = 0; i < 1 + req.frame; i++) {
        const rx = bx - 30 - i * 16 + t * 10;
        const ry = by + 26 + (i % 2) * 20 - t * 10;
        cel(ctx, ellipsePath(rx, ry, 3.4, 3.4), TIN, { shadow: [1, 1], rim: [0.4, 0.4], lw: 1.8 });
        ctx.beginPath();
        ctx.moveTo(rx - 6, ry + 5);
        ctx.lineTo(rx - 12, ry + 10);
        ink(ctx, 1.6, rgba(INK, 0.6));
      }
    }
    if (req.frame > 0) dizzyStars(ctx, 34, -60, 26, 8, req.frame / req.frames, 3, 7);
  } else {
    const f = flight(req.frame, req.frames);
    draw(ctx, {
      frame: req.frame,
      p: f.p,
      bob: f.bob * 1.1,
      sq: f.sq * 0.025,
      nearA: wingAngle(f.down, -1.3, -4.4),
      farA: wingAngle(f.down, -1.1, -4.2),
      bend: -f.vel * 0.6,
      hit: false,
      t: 0,
      v,
      jx: 0,
    });
  }
  ctx.restore();
}
