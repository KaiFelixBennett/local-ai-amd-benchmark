/**
 * Eisenbart – the armoured moor colossus: a barrel of a bird in riveted iron lames, a bucket
 * helmet with a glaring visor slit and a magnificent iron-grey feather beard. His tiny wings
 * strain to keep all that iron aloft.
 * variant 0: full armour · 1: cracked plates, hot rivets, dented helmet with visor up ·
 * variant 2: armour gone (strap + one dangling plate), furious red face, steam.
 */
import type { BossFrameRequest, Ctx2D } from '../contracts';
import type { Pal, PathFn, Pt } from '../creatures/kit';
import {
  INK,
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
  gloss,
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
} from '../creatures/kit';
import { BLW, DLW, clang, crack, puff, rivet, sparkle, spline, squintEye } from './bossKit';
import { BRASS, IRON, IRON_DARK, armour, pauldron, strapAndPlate } from './eisenbartArmour';

const FEATHER = pal('#80563a', 0.36, 0.4);
const FEATHER_DARK = pal('#5f4030', 0.32, 0.32);
const BEARD = pal('#b9bfca', 0.4, 0.55);
const BEARD_DARK = pal('#8b92a3', 0.36, 0.4);
const BEAK = pal('#f0a53a', 0.32, 0.5);
const PLUME = pal('#d9443a', 0.32, 0.42);
const RAGE = pal('#e0533f', 0.3, 0.35);
const STEAM = { base: '#eef1f6', shadow: '#bfc3d6', light: '#ffffff' };

interface State {
  frame: number;
  variant: number;
  hurt: boolean;
  /** 0..1 intensity of the hurt flinch. */
  t: number;
  phase: number;
  bob: number;
  sq: number;
  nearA: number;
  farA: number;
  bend: number;
  sway: number;
  jolt: number;
  beakOpen: number;
}

const BODY_CY = 20;

const bodyPath =
  (s: State): PathFn =>
  (c) => {
    c.beginPath();
    c.ellipse(0, BODY_CY + s.bob, 148 * (1 + s.sq), 116 * (1 - s.sq), 0, 0, TAU);
  };

/** One wavy beard strand from root toward tip. */
function strand(ctx: Ctx2D, root: Pt, tip: Pt, w: number, wave: number, p: Pal): void {
  const [rx, ry] = root;
  const [tx, ty] = tip;
  const dx = tx - rx;
  const dy = ty - ry;
  const d = Math.hypot(dx, dy) || 1;
  const nx = -dy / d;
  const ny = dx / d;
  const path: PathFn = (c) => {
    c.beginPath();
    c.moveTo(rx + nx * w * 0.7, ry + ny * w * 0.7);
    c.bezierCurveTo(
      rx + dx * 0.35 + nx * (w + wave),
      ry + dy * 0.35 + ny * (w + wave),
      rx + dx * 0.72 + nx * (w * 0.55 - wave),
      ry + dy * 0.72 + ny * (w * 0.55 - wave),
      tx,
      ty,
    );
    c.bezierCurveTo(
      rx + dx * 0.7 - nx * (w * 0.4 + wave),
      ry + dy * 0.7 - ny * (w * 0.4 + wave),
      rx + dx * 0.35 - nx * (w - wave),
      ry + dy * 0.35 - ny * (w - wave),
      rx - nx * w * 0.7,
      ry - ny * w * 0.7,
    );
    c.closePath();
  };
  cel(ctx, path, p, { shadow: [4, 5], rim: [1.8, 2], lw: DLW });
  ctx.beginPath();
  ctx.moveTo(rx + dx * 0.15, ry + dy * 0.15);
  ctx.quadraticCurveTo(
    rx + dx * 0.45 + nx * wave * 0.6,
    ry + dy * 0.45 + ny * wave * 0.6,
    rx + dx * 0.8,
    ry + dy * 0.8,
  );
  ink(ctx, 2, rgba(INK, 0.35));
}

function beard(ctx: Ctx2D, s: State, front: boolean): void {
  const sw = s.sway;
  const flare = s.t;
  const mess = s.variant === 2 ? 1 : 0;
  if (!front) {
    const k0 = Math.sin(s.phase * TAU - 1.6) * 8;
    cel(
      ctx,
      spline([
        [74, -36],
        [162, -36],
        [176, 40],
        [146 + k0, 120],
        [96 + k0, 138],
        [56, 70],
        [50, 10],
      ]),
      BEARD_DARK,
      {
        shadow: [8, 8],
        rim: [2, 2],
        lw: DLW,
      },
    );
    const back: Array<[number, number, number, number, number]> = [
      [84, -26, 22, 124, 24],
      [104, -24, 50, 164, 28],
      [130, -24, 100, 178, 28],
      [154, -26, 150, 164, 24],
      [166, -30, 186, 112, 18],
    ];
    back.forEach(([rx, ry, tx, ty, w], i) => {
      const k = Math.sin(s.phase * TAU - 1.3 - i * 0.4);
      const wave = (i % 2 ? 10 : -10) + k * 5 + mess * 6;
      strand(
        ctx,
        [rx, ry],
        [
          tx + k * 9 - flare * (20 - i * 10) - mess * (i % 2) * 12,
          ty - flare * 14 + mess * (i % 2 ? -12 : 0),
        ],
        w,
        wave,
        BEARD_DARK,
      );
    });
    return;
  }
  const fr: Array<[number, number, number, number, number]> = [
    [96, -24, 46, 122, 24],
    [120, -22, 80, 154, 28],
    [144, -22, 128, 160, 26],
    [162, -26, 174, 118, 20],
    [130, -18, 110, 104, 18],
  ];
  fr.forEach(([rx, ry, tx, ty, w], i) => {
    const k = Math.sin(s.phase * TAU - 1.8 - i * 0.45) + sw;
    const wave = (i % 2 ? -12 : 12) + k * 6 - mess * 8;
    strand(
      ctx,
      [rx, ry],
      [tx + k * 11 - flare * (26 - i * 12) + mess * (i % 2 ? 14 : -6), ty - flare * 18],
      w,
      wave,
      BEARD,
    );
  });
}

function helmetPath(dent: number): PathFn {
  return (c) => {
    c.beginPath();
    c.moveTo(20, -26);
    c.bezierCurveTo(12, -58, 10, -88, 14, -108);
    c.bezierCurveTo(16, -150, 76, -160, 100, -150);
    c.quadraticCurveTo(116, -144 + 22 * dent, 134, -138 + 6 * dent);
    c.bezierCurveTo(142, -130, 145, -120, 145, -108);
    c.bezierCurveTo(149, -86, 151, -56, 152, -26);
    c.quadraticCurveTo(86, -8, 20, -26);
    c.closePath();
  };
}

function helmet(ctx: Ctx2D, s: State, r: () => number): void {
  const dented = s.variant === 1;
  const path = helmetPath(dented ? 1 : 0);
  // plume
  const pw = Math.sin(s.phase * TAU - 1) * 5 - s.t * 10;
  for (const [tx, ty, w] of [
    [-6 + pw, -150, 11],
    [4 + pw * 1.3, -172, 13],
    [30 + pw * 0.8, -180, 11],
  ] as const)
    cel(ctx, leafPath(66, -150, tx, ty, w, 0.55), PLUME, { shadow: [3, 4], rim: [1.5, 1.5], lw: DLW });
  cel(
    ctx,
    (c) => {
      c.beginPath();
      c.roundRect(56, -162, 22, 18, 5);
    },
    BRASS,
    { shadow: [3, 3], rim: [1, 1], lw: DLW - 0.4 },
  );
  cel(ctx, path, IRON, { shadow: [16, 14], rim: [4, 4], lw: BLW });
  ctx.save();
  path(ctx);
  ctx.clip();
  // front reinforcement strip and bottom rim
  const strip: PathFn = (c) => {
    c.beginPath();
    c.moveTo(94, -170);
    c.quadraticCurveTo(110, -100, 104, 0);
    c.lineTo(120, 0);
    c.quadraticCurveTo(126, -100, 110, -170);
    c.closePath();
  };
  const rim: PathFn = (c) => {
    c.beginPath();
    c.moveTo(0, -46);
    c.quadraticCurveTo(86, -26, 170, -46);
    c.lineTo(170, 0);
    c.lineTo(0, 0);
    c.closePath();
  };
  cel(ctx, rim, IRON_DARK, { shadow: [6, 6], rim: [2, 2], lw: DLW });
  if (!dented) cel(ctx, strip, IRON_DARK, { shadow: [5, 6], rim: [2, 2], lw: DLW });
  gloss(ctx, 40, -122, 22, 9, -0.7, 0.55);
  gloss(ctx, 26, -80, 5, 22, 0.05, 0.3);
  // scratches
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const x = 24 + r() * 70;
    const yy = -130 + r() * 90;
    ctx.moveTo(x, yy);
    ctx.lineTo(x + 6 + r() * 5, yy + 2 + r() * 3);
  }
  ink(ctx, 1.6, 'rgba(255,255,255,0.4)');
  for (let x = 32; x <= 150; x += 24)
    rivet(ctx, x, -34 + ((x - 86) * (x - 86)) / 900 - 2, 4.5, IRON.base, dented ? 1 : 0);
  if (dented) {
    // face opening with the visor raised
    const face = spline(
      [
        [34, -104],
        [92, -110],
        [150, -104],
        [152, -58],
        [94, -52],
        [36, -60],
      ],
      true,
      0.6,
    );
    face(ctx);
    ctx.fillStyle = FEATHER_DARK.base;
    ctx.fill();
    ctx.save();
    face(ctx);
    ctx.clip();
    ctx.fillStyle = FEATHER.base;
    ellipsePath(96, -72, 70, 24)(ctx);
    ctx.fill();
    ctx.restore();
    face(ctx);
    ink(ctx, DLW + 0.6);
    const lidColor = FEATHER.shadow;
    if (s.hurt) {
      squintEye(ctx, 78, -80, 16, 1, 5);
      squintEye(ctx, 132, -80, 12, -1, 4.5);
    } else {
      eye(ctx, 78, -81, {
        r: 17,
        look: [0.6, 0.15],
        pupil: 0.36,
        iris: '#ffcf3a',
        lid: 0.3,
        lidTilt: 0.35,
        lidColor,
        lw: 3.4,
      });
      eye(ctx, 132, -80, {
        r: 12,
        look: [0.6, 0.15],
        pupil: 0.38,
        iris: '#ffcf3a',
        lid: 0.3,
        lidTilt: -0.3,
        lidColor,
        lw: 3,
      });
    }
    // dent shading + crack
    ctx.beginPath();
    ctx.arc(118, -150, 20, 0.35, 1.9);
    ink(ctx, 3, rgba(IRON.shadow, 0.9));
    crack(
      ctx,
      [
        [118, -128],
        [108, -118],
        [120, -112],
        [112, -104],
      ],
      3,
    );
  } else {
    const slotL: PathFn = (c) => {
      c.beginPath();
      c.moveTo(28, -106);
      c.quadraticCurveTo(60, -104, 98, -92);
      c.lineTo(98, -70);
      c.quadraticCurveTo(60, -80, 28, -82);
      c.closePath();
    };
    const slotR: PathFn = (c) => {
      c.beginPath();
      c.moveTo(118, -92);
      c.quadraticCurveTo(140, -100, 160, -104);
      c.lineTo(160, -80);
      c.quadraticCurveTo(140, -76, 118, -70);
      c.closePath();
    };
    for (const [slot, ex, er, dir] of [
      [slotL, 66, 17, 1],
      [slotR, 136, 12, -1],
    ] as const) {
      slot(ctx);
      ctx.fillStyle = '#1a1020';
      ctx.fill();
      ctx.save();
      slot(ctx);
      ctx.clip();
      if (s.hurt) squintEye(ctx, ex, -86, er * 0.75, dir, 4, '#fff1c4');
      else eye(ctx, ex, -86, { r: er, look: [0.7, 0.25], pupil: 0.42, lw: 2.5 });
      ctx.restore();
      slot(ctx);
      ink(ctx, DLW);
    }
    // breathing holes
    ctx.fillStyle = '#1a1020';
    for (let row = 0; row < 2; row++)
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(30 + i * 16, -54 + row * 12, 4, 2.6, 0, 0, TAU);
        ctx.fill();
      }
    for (const yy of [-150, -126, -58]) rivet(ctx, 108 + (yy + 100) * 0.02, yy, 4.5, IRON.base);
  }
  ctx.restore();
  path(ctx);
  ink(ctx, BLW);
  if (dented) {
    // raised visor plate on the brow
    ctx.save();
    ctx.translate(92, -120);
    ctx.rotate(-0.08);
    const visor: PathFn = (c) => {
      c.beginPath();
      c.moveTo(-72, -8);
      c.quadraticCurveTo(0, -24, 66, -10);
      c.lineTo(64, 12);
      c.quadraticCurveTo(0, 2, -70, 14);
      c.closePath();
    };
    cel(ctx, visor, IRON_DARK, { shadow: [5, 6], rim: [2, 2], lw: DLW + 0.6 });
    ctx.beginPath();
    ctx.moveTo(-50, -4);
    ctx.lineTo(8, -8);
    ctx.moveTo(26, -8);
    ctx.lineTo(54, -4);
    ink(ctx, 4.5, '#1a1020');
    rivet(ctx, -64, 3, 4.5, IRON.base, 1);
    rivet(ctx, 58, 1, 4.5, IRON.base, 1);
    ctx.restore();
    brow(ctx, 80, -100, 38, 0.32, 8, 0.25);
    brow(ctx, 132, -98, 26, -0.3, 7, 0.25);
  }
}

function bareHead(ctx: Ctx2D, s: State, r: () => number): void {
  const head = ellipsePath(88, -80, 64, 58);
  puffTufts(ctx, 88, -80, 64, 58, r, 9, 24 + s.t * 10, FEATHER, -Math.PI * 1.02, -Math.PI * 0.12, DLW);
  cel(ctx, head, FEATHER, { shadow: [12, 12], rim: [3.5, 3.5], lw: BLW });
  featherMarks(
    ctx,
    head,
    rng('eisenbart', 0, 41),
    14,
    { x: 30, y: -134, w: 60, h: 60 },
    FEATHER_DARK.shadow,
    7,
    0.5,
  );
  ctx.save();
  head(ctx);
  ctx.clip();
  cel(ctx, ellipsePath(116, -76, 50, 36, -0.1), RAGE, { shadow: [5, 6], rim: [2, 2], noInk: true });
  ctx.restore();
  // anger vein
  ctx.save();
  ctx.translate(52, -118);
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * TAU) / 4 + 0.6);
    ctx.moveTo(4, -9);
    ctx.quadraticCurveTo(4, -4, 9, -4);
    ctx.restore();
  }
  ink(ctx, 4.5, '#d42c3a');
  ctx.restore();
  if (s.hurt) {
    squintEye(ctx, 88, -86, 17, 1, 5.5);
    squintEye(ctx, 138, -84, 12, -1, 5);
  } else {
    const lidColor = RAGE.shadow;
    eye(ctx, 88, -86, {
      r: 18,
      look: [0.7, 0.2],
      pupil: 0.3,
      iris: '#ffe066',
      lid: 0.34,
      lidTilt: 0.42,
      lidColor,
      lower: 0.12,
      lw: 3.4,
    });
    eye(ctx, 138, -84, {
      r: 12.5,
      look: [0.7, 0.2],
      pupil: 0.32,
      iris: '#ffe066',
      lid: 0.34,
      lidTilt: -0.36,
      lidColor,
      lw: 3,
    });
  }
  brow(ctx, 86, -108, 46, 0.42, 10, 0.3);
  brow(ctx, 138, -102, 28, -0.4, 8, 0.3);
}

function steam(ctx: Ctx2D, s: State): void {
  for (let i = 0; i < 3; i++) {
    const k = (s.phase + i / 3) % 1;
    const side = i % 2 === 0 ? -1 : 1;
    const x = side < 0 ? 36 - k * 34 : 150 + k * 22;
    const yy = -132 - k * 30;
    puff(ctx, x, yy, 10 + k * 8 + s.t * 4, STEAM, rng('eisenbart-steam', i, s.frame), 5, 1 - k * 0.45, 2.8);
  }
}

/** Little strain arcs beside the tiny, overworked wing. */
function effort(ctx: Ctx2D, s: State): void {
  const a = s.nearA;
  const tx = -40 + Math.cos(a) * 128;
  const ty = -48 + s.bob + Math.sin(a) * 128;
  const dir = s.bend > 0 ? 1 : -1;
  ctx.save();
  ctx.globalAlpha = 0.8;
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.arc(tx, ty, 16 + i * 11, a + Math.PI / 2 - 0.5 * dir - 0.35, a + Math.PI / 2 - 0.5 * dir + 0.35);
    ink(ctx, 3 - i * 0.6, '#ffffff');
  }
  ctx.restore();
}

function draw(ctx: Ctx2D, s: State): void {
  const y = s.bob;
  const r = rng('eisenbart', s.frame, s.variant * 10 + (s.hurt ? 5 : 0));
  const mess = s.variant === 2 ? 1 : 0;
  const wingPal = pal('#7a5439', 0.32, 0.38);
  // far wing
  wing(ctx, {
    root: [22, -62 + y],
    len: 100,
    chord: 66,
    angle: s.farA,
    pal: pal('#5c3f2e', 0.3, 0.3),
    feathers: 5,
    bend: s.bend,
    back: [-58, 30],
    lw: BLW - 0.5,
    scallop: 1.1 + mess * 0.3,
  });
  tailFan(
    ctx,
    [-126, 4 + y],
    Math.PI - 0.28 + s.sq * 3 - s.t * 0.4,
    74 + s.t * 6,
    1.0 + s.t * 0.5 + mess * 0.4,
    5,
    FEATHER_DARK,
    15,
    DLW + 0.5,
  );
  const fa = s.hurt ? 1.1 : 1.75 + Math.sin(s.phase * TAU) * 0.1;
  foot(ctx, -58, 126 + y, fa + 0.1, 24, '#e39a3b', 5);
  foot(ctx, -14, 132 + y, fa - 0.1, 24, '#e39a3b', 5);
  if (mess > 0 || s.hurt) {
    puffTufts(
      ctx,
      0,
      BODY_CY + y,
      148,
      116,
      r,
      12 + mess * 6,
      16 + s.t * 14 + mess * 8,
      FEATHER,
      Math.PI * 0.35,
      Math.PI * 1.9,
      DLW,
    );
  }
  const body = bodyPath(s);
  celUnion(ctx, body, FEATHER, { shadow: [22, 20], rim: [5, 5], lw: BLW });
  featherMarks(
    ctx,
    body,
    rng('eisenbart', 0, 3),
    40 + mess * 30,
    { x: -140, y: -90 + y, w: 280, h: 220 },
    FEATHER_DARK.shadow,
    8,
    0.55,
  );
  if (s.variant < 2) armour(ctx, s, body);
  else strapAndPlate(ctx, s);
  // near wing + shoulder plate
  wing(ctx, {
    root: [-40, -48 + y],
    len: 118,
    chord: 76,
    angle: s.nearA,
    pal: wingPal,
    feathers: 5,
    bend: s.bend,
    back: [-72, 34],
    lw: BLW,
    scallop: 1.1 + mess * 0.35,
    tipColor: '#654536',
  });
  if (!s.hurt && Math.abs(s.bend) > 0.3) effort(ctx, s);
  if (s.variant < 2) pauldron(ctx, s);
  else puffTufts(ctx, -44, -48 + y, 22, 18, r, 5, 14, FEATHER, -Math.PI, 0, DLW);
  // head group
  ctx.save();
  ctx.translate(86, -30 + y);
  ctx.rotate(s.jolt);
  ctx.translate(-86, 30);
  beard(ctx, s, false);
  if (s.variant < 2) helmet(ctx, s, r);
  else bareHead(ctx, s, r);
  beard(ctx, s, true);
  beak(ctx, 134, -42, {
    len: 64,
    h: 44,
    pal: BEAK,
    open: s.beakOpen,
    hook: 0.4,
    angle: 0.06,
    lw: DLW + 0.4,
    tongue: s.hurt,
  });
  ctx.restore();
  if (s.variant === 2) steam(ctx, s);
}

export function paintEisenbart(ctx: Ctx2D, req: BossFrameRequest): void {
  ctx.save();
  const variant = Math.max(0, Math.min(2, req.variant));
  if (req.pose === 'hurt') {
    const t = req.frames > 1 ? req.frame / (req.frames - 1) : 1;
    const s: State = {
      frame: req.frame,
      variant,
      hurt: true,
      t: 1 - t * 0.4,
      phase: 0.25 + t * 0.2,
      bob: t * -3,
      sq: t === 0 ? 0.03 : -0.015,
      nearA: -1.3 - t * 0.2,
      farA: -1.05 - t * 0.2,
      bend: 0.7,
      sway: t === 0 ? 0.6 : -0.6,
      jolt: t === 0 ? -0.09 : 0.05,
      beakOpen: 0.32 + t * 0.08,
    };
    draw(ctx, s);
    const r = rng('eisenbart-hurt', req.frame, variant);
    if (t === 0) {
      clang(ctx, 150, -126, 40, 0.2, DLW);
      sparkle(ctx, 104, -170, 9, '#fff3b0', 0.2, 1.5);
    } else {
      clang(ctx, 160, -120, 27, 0.6, DLW - 0.4);
      sparkle(ctx, 120, -168, 7, '#fff3b0', 0.5, 1.5);
      sparkle(ctx, 190, -80, 6, '#fff3b0', 0, 1.5);
    }
    for (let i = 0; i < 3 + req.frame; i++) {
      const a = Math.PI * (0.75 + (i / (3 + req.frame)) * 0.55) + r() * 0.2;
      const d = 158 + r() * 18;
      looseFeather(
        ctx,
        Math.cos(a) * d * 1.08,
        20 + Math.sin(a) * d * 0.95,
        20 + r() * 8,
        a + r(),
        i % 2 ? FEATHER : BEARD,
        3,
      );
    }
    if (variant === 1 && t > 0) rivet(ctx, 186, 30, 5.5, IRON.base, 1);
    if (variant === 0) sweatDrop(ctx, 16, -140, 9, -0.4);
  } else {
    const f = flight(req.frame, req.frames);
    const s: State = {
      frame: req.frame,
      variant,
      hurt: false,
      t: 0,
      phase: f.p,
      bob: f.bob * 1.5,
      sq: f.sq * 0.018,
      nearA: wingAngle(f.down, -1.72, -3.95),
      farA: wingAngle(f.down, -1.45, -3.55),
      bend: -f.vel * 0.45,
      sway: 0,
      jolt: Math.sin(f.p * TAU + 0.6) * 0.02,
      beakOpen: variant === 2 ? 0.28 + f.down * 0.08 : 0.04,
    };
    draw(ctx, s);
    if (variant === 2 && f.down > 0.6) sweatDrop(ctx, 20, -118, 8, -0.5);
  }
  ctx.restore();
}
