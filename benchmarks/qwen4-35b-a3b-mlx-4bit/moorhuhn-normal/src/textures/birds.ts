/**
 * Procedural bird textures — one distinct cartoon species per TargetDef,
 * four flap frames each (`<texture>_0..3`).
 *
 * Frame poses: 0 = wings up, 1 = wings mid-down, 2 = wings down, 3 = wings
 * mid-up. The body stays put (tiny bob allowed); only wings/tail/crest move.
 *
 * CRITICAL: the drawn body ellipse is ~2*hitbox.rx wide and ~2*hitbox.ry
 * tall and centered in the canvas — gameplay hit detection uses those
 * hitboxes at scale 1. Wings/tail/crest may extend beyond the body.
 *
 * Everything is hand-shaped Canvas 2D: cel shading (base + shadow +
 * highlight), dark 2-3px outlines, no text, no blood.
 */

import type Phaser from 'phaser';
import { TARGETS } from '../config/targets';
import type { TargetDef } from '../config/targets';
import type { TargetId } from '../core/types';
import {
  createTexture,
  fillCircle,
  fillEllipse,
  linearGradient,
  mixHex,
  radialGlow,
  rgba,
  shade,
  starPath,
  strokeOutline,
} from './index';
import type { Ctx } from './index';

const FRAMES = 4;

/** Flap phase for frame f: 0 up → 1 mid-down → 2 down → 3 mid-up. */
function flapPhase(frame: number): number {
  return (frame * Math.PI) / 2 + 0.35;
}

type BeakShape = 'short' | 'hook' | 'needle' | 'flat' | 'tiny';
type TailShape = 'fan' | 'fork' | 'pointed' | 'ribbon' | 'corkscrew' | 'wisp';
type CrestKind = 'none' | 'tuft' | 'spiral' | 'crown' | 'horns' | 'bandana';
type EyeStyle = 'friendly' | 'fierce' | 'dot' | 'glow' | 'smart';

interface SpeciesStyle {
  /** Belly roundness multiplier (>1 = plump). */
  plump: number;
  headR: number; // × ry
  headX: number; // × rx (positive = forward)
  headY: number; // × ry (negative = up)
  beakLen: number; // × rx
  beakH: number; // × ry
  beakShape: BeakShape;
  wingLen: number; // × rx
  wingChord: number; // × ry
  wingCurve: number; // × ry, scimitar bend of the leading edge
  wingAmp: number; // radians, flap amplitude
  tailLen: number; // × rx
  tailFeathers: number;
  tailShape: TailShape;
  crest: CrestKind;
  bodyTilt: number; // radians (akrobat's dynamic pose)
  ghost: boolean; // translucent, soft-edged (nebelfluesterer)
  eyeStyle: EyeStyle;
}

const STYLES: Record<TargetId, SpeciesStyle> = {
  moorflatterer: {
    plump: 1.16,
    headR: 0.62,
    headX: 0.6,
    headY: -0.5,
    beakLen: 0.16,
    beakH: 0.3,
    beakShape: 'short',
    wingLen: 1.12,
    wingChord: 0.95,
    wingCurve: 0.05,
    wingAmp: 0.8,
    tailLen: 0.5,
    tailFeathers: 4,
    tailShape: 'fan',
    crest: 'tuft',
    bodyTilt: 0,
    ghost: false,
    eyeStyle: 'friendly',
  },
  schnellfeder: {
    plump: 0.86,
    headR: 0.55,
    headX: 0.7,
    headY: -0.45,
    beakLen: 0.1,
    beakH: 0.16,
    beakShape: 'tiny',
    wingLen: 1.95,
    wingChord: 0.55,
    wingCurve: 0.5,
    wingAmp: 0.78,
    tailLen: 0.42,
    tailFeathers: 3,
    tailShape: 'pointed',
    crest: 'none',
    bodyTilt: -0.06,
    ghost: false,
    eyeStyle: 'fierce',
  },
  korkenzieher: {
    plump: 1.0,
    headR: 0.6,
    headX: 0.62,
    headY: -0.5,
    beakLen: 0.15,
    beakH: 0.26,
    beakShape: 'short',
    wingLen: 1.3,
    wingChord: 0.85,
    wingCurve: 0.15,
    wingAmp: 0.8,
    tailLen: 0.62,
    tailFeathers: 2,
    tailShape: 'corkscrew',
    crest: 'spiral',
    bodyTilt: 0,
    ghost: false,
    eyeStyle: 'friendly',
  },
  panzerpelz: {
    plump: 1.2,
    headR: 0.56,
    headX: 0.62,
    headY: -0.42,
    beakLen: 0.16,
    beakH: 0.3,
    beakShape: 'hook',
    wingLen: 1.12,
    wingChord: 1.0,
    wingCurve: 0.05,
    wingAmp: 0.72,
    tailLen: 0.45,
    tailFeathers: 4,
    tailShape: 'fan',
    crest: 'none',
    bodyTilt: 0,
    ghost: false,
    eyeStyle: 'fierce',
  },
  goldschnabel: {
    plump: 0.95,
    headR: 0.58,
    headX: 0.66,
    headY: -0.52,
    beakLen: 0.2,
    beakH: 0.24,
    beakShape: 'hook',
    wingLen: 1.45,
    wingChord: 0.8,
    wingCurve: 0.25,
    wingAmp: 0.8,
    tailLen: 0.6,
    tailFeathers: 4,
    tailShape: 'fan',
    crest: 'crown',
    bodyTilt: 0,
    ghost: false,
    eyeStyle: 'friendly',
  },
  nebelfluesterer: {
    plump: 1.05,
    headR: 0.6,
    headX: 0.6,
    headY: -0.48,
    beakLen: 0.14,
    beakH: 0.24,
    beakShape: 'short',
    wingLen: 1.25,
    wingChord: 0.95,
    wingCurve: 0.2,
    wingAmp: 0.72,
    tailLen: 0.85,
    tailFeathers: 3,
    tailShape: 'wisp',
    crest: 'none',
    bodyTilt: 0,
    ghost: true,
    eyeStyle: 'glow',
  },
  taeuser: {
    plump: 1.1,
    headR: 0.6,
    headX: 0.62,
    headY: -0.5,
    beakLen: 0.16,
    beakH: 0.28,
    beakShape: 'short',
    wingLen: 1.18,
    wingChord: 0.92,
    wingCurve: 0.05,
    wingAmp: 0.8,
    tailLen: 0.48,
    tailFeathers: 4,
    tailShape: 'fan',
    crest: 'tuft',
    bodyTilt: 0,
    ghost: false,
    eyeStyle: 'smart',
  },
  schwarmvoegel: {
    plump: 1.02,
    headR: 0.56,
    headX: 0.58,
    headY: -0.46,
    beakLen: 0.12,
    beakH: 0.2,
    beakShape: 'tiny',
    wingLen: 1.08,
    wingChord: 0.8,
    wingCurve: 0.05,
    wingAmp: 0.85,
    tailLen: 0.35,
    tailFeathers: 3,
    tailShape: 'pointed',
    crest: 'none',
    bodyTilt: 0,
    ghost: false,
    eyeStyle: 'dot',
  },
  kurvensegler: {
    plump: 0.9,
    headR: 0.5,
    headX: 0.72,
    headY: -0.42,
    beakLen: 0.22,
    beakH: 0.2,
    beakShape: 'flat',
    wingLen: 2.15,
    wingChord: 0.5,
    wingCurve: 0.6,
    wingAmp: 0.44,
    tailLen: 0.7,
    tailFeathers: 2,
    tailShape: 'fork',
    crest: 'none',
    bodyTilt: 0,
    ghost: false,
    eyeStyle: 'friendly',
  },
  sturmvogel: {
    plump: 1.0,
    headR: 0.58,
    headX: 0.66,
    headY: -0.48,
    beakLen: 0.18,
    beakH: 0.28,
    beakShape: 'hook',
    wingLen: 1.3,
    wingChord: 0.85,
    wingCurve: 0.3,
    wingAmp: 0.8,
    tailLen: 0.5,
    tailFeathers: 3,
    tailShape: 'pointed',
    crest: 'none',
    bodyTilt: -0.04,
    ghost: false,
    eyeStyle: 'fierce',
  },
  panzerhorst: {
    plump: 1.24,
    headR: 0.5,
    headX: 0.6,
    headY: -0.6,
    beakLen: 0.18,
    beakH: 0.3,
    beakShape: 'hook',
    wingLen: 1.0,
    wingChord: 0.8,
    wingCurve: 0.08,
    wingAmp: 0.72,
    tailLen: 0.34,
    tailFeathers: 5,
    tailShape: 'fan',
    crest: 'horns',
    bodyTilt: 0,
    ghost: false,
    eyeStyle: 'fierce',
  },
  akrobat: {
    plump: 0.95,
    headR: 0.55,
    headX: 0.68,
    headY: -0.5,
    beakLen: 0.18,
    beakH: 0.24,
    beakShape: 'flat',
    wingLen: 1.45,
    wingChord: 0.75,
    wingCurve: 0.35,
    wingAmp: 0.75,
    tailLen: 0.9,
    tailFeathers: 2,
    tailShape: 'ribbon',
    crest: 'bandana',
    bodyTilt: -0.16,
    ghost: false,
    eyeStyle: 'smart',
  },
  nachtschatten: {
    plump: 1.05,
    headR: 0.56,
    headX: 0.64,
    headY: -0.52,
    beakLen: 0.16,
    beakH: 0.26,
    beakShape: 'short',
    wingLen: 1.2,
    wingChord: 0.9,
    wingCurve: 0.25,
    wingAmp: 0.8,
    tailLen: 0.6,
    tailFeathers: 3,
    tailShape: 'pointed',
    crest: 'none',
    bodyTilt: 0,
    ghost: false,
    eyeStyle: 'glow',
  },
};

function canvasSize(def: TargetDef): { w: number; h: number } {
  switch (def.id) {
    case 'panzerhorst':
      return { w: 200, h: 160 };
    case 'akrobat':
      return { w: 170, h: 130 };
    case 'nachtschatten':
      return { w: 180, h: 140 };
    default:
      return { w: 112, h: 80 };
  }
}

/** Builds all 13 species × 4 frames. */
export function buildBirdTextures(scene: Phaser.Scene): void {
  for (const def of TARGETS) {
    const { w, h } = canvasSize(def);
    for (let f = 0; f < FRAMES; f++) {
      const key = `${def.texture}_${f}`;
      const tex = createTexture(scene, key, w, h);
      if (!tex) continue;
      drawBirdFrame(tex.context, w, h, def, f);
      tex.refresh();
    }
  }
}

// ------------------------------------------------------------------ frame

function drawBirdFrame(ctx: Ctx, w: number, h: number, def: TargetDef, frame: number): void {
  const st = STYLES[def.id];
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;
  const phase = flapPhase(frame);
  const wingAngle = st.wingAmp * Math.cos(phase); // + = tip up
  const bob = -1.1 * Math.cos(phase); // tiny body bob
  const swish = 0.1 * Math.sin((frame * Math.PI) / 2);

  const base = def.color;
  const accent = def.accentColor;
  const belly = def.bellyColor;
  const outline = rgba(shade(base, -0.66), st.ghost ? 0.4 : 0.95);
  const outlineW = def.isBoss ? 3 : 2.2;

  ctx.save();
  ctx.translate(w / 2, h / 2 + bob);
  ctx.rotate(st.bodyTilt);
  if (st.ghost) ctx.globalAlpha = 0.85;

  // Misty halo behind ghost/illusion birds.
  if (def.id === 'nebelfluesterer' || def.id === 'nachtschatten') {
    radialGlow(ctx, 0, 0, rx * 1.35, def.id === 'nachtschatten' ? accent : belly, 0.22);
  }

  // Far wing (behind everything).
  drawWing(
    ctx,
    st,
    rx,
    ry,
    wingAngle * 0.9 + 0.07,
    0.82,
    shade(base, -0.4),
    outline,
    outlineW * 0.8,
    false,
    def,
    frame,
  );

  // Tail (behind body).
  drawTail(ctx, st, def, rx, ry, swish, frame);

  // Body + head + beak as one clean silhouette path.
  buildBodyPath(ctx, st, rx, ry);
  const bodyGrad = linearGradient(ctx, -rx * 0.4, -ry, rx * 0.5, ry, [
    [0, rgba(mixHex(base, 0xffffff, 0.16), st.ghost ? 0.75 : 1)],
    [0.55, rgba(base, st.ghost ? 0.8 : 1)],
    [1, rgba(shade(base, -0.3), st.ghost ? 0.8 : 1)],
  ]);
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  strokeOutline(ctx, outlineW, outline);

  // Belly patch (cel-shaded light underside).
  if (!st.ghost) {
    ctx.globalAlpha *= 0.92;
    fillEllipse(ctx, rx * 0.34, ry * 0.42, rx * 0.5 * st.plump, ry * 0.48, rgba(belly, 0.95));
    ctx.globalAlpha /= 0.92;
  }

  // Species extras that sit on the body/head.
  drawBodyExtras(ctx, st, def, rx, ry, outline, outlineW);
  drawCrest(ctx, st, def, rx, ry, outline, outlineW, frame);
  drawFace(ctx, st, def, rx, ry, outline, outlineW);

  // Near wing (on top).
  drawWing(ctx, st, rx, ry, wingAngle, 1, base, outline, outlineW, true, def, frame);

  ctx.restore();
}

// ------------------------------------------------------------------- body

/** Traces the body+head+beak silhouette (single path → single clean outline). */
function buildBodyPath(ctx: Ctx, st: SpeciesStyle, rx: number, ry: number): void {
  const hx = st.headX * rx;
  const hy = st.headY * ry;
  const hr = st.headR * ry;
  const p = st.plump;

  ctx.beginPath();
  // Tail junction → up over the back → head top-left.
  ctx.moveTo(-rx * 0.86, -ry * 0.05);
  ctx.bezierCurveTo(
    -rx * 0.6,
    -ry * 0.95 * p,
    hx - hr * 1.5,
    hy - hr * 0.9,
    hx - hr * 0.89,
    hy - hr * 0.45,
  );
  // Head: over the crown to the front-bottom (throat).
  ctx.arc(hx, hy, hr, -Math.PI * 0.85, Math.PI * 0.15, false);
  // Beak.
  const bx = hx + hr * 0.95;
  const by = hy + hr * 0.45;
  drawBeakPath(ctx, st, bx, by, hr, st.beakLen * rx * 2.2);
  // Throat → chest → belly → back to tail junction.
  ctx.bezierCurveTo(
    hx + hr * 0.7,
    hy + hr * 1.5,
    rx * 0.98 * p,
    ry * 0.35,
    rx * 0.82 * p,
    ry * 0.62 * p,
  );
  ctx.bezierCurveTo(rx * 0.6 * p, ry * 1.02 * p, -rx * 0.35, ry * 1.0 * p, -rx * 0.86, -ry * 0.05);
  ctx.closePath();
}

function drawBeakPath(
  ctx: Ctx,
  st: SpeciesStyle,
  bx: number,
  by: number,
  hr: number,
  beakPx: number,
): void {
  switch (st.beakShape) {
    case 'hook': {
      const l = beakPx;
      ctx.quadraticCurveTo(bx + l, by - 1, bx + l * 0.8, by + l * 0.4);
      ctx.quadraticCurveTo(bx + l * 0.45, by + l * 0.22, bx + hr * 0.1, by + hr * 0.42);
      break;
    }
    case 'needle': {
      const l = beakPx * 0.85;
      ctx.lineTo(bx + l, by + 1);
      ctx.lineTo(bx + hr * 0.2, by + hr * 0.4);
      break;
    }
    case 'tiny': {
      const l = beakPx * 0.6;
      ctx.lineTo(bx + l, by + 0.5);
      ctx.lineTo(bx + hr * 0.25, by + hr * 0.38);
      break;
    }
    case 'flat': {
      const l = beakPx;
      ctx.quadraticCurveTo(bx + l, by - 1.5, bx + l, by + 1.5);
      ctx.quadraticCurveTo(bx + l * 0.5, by + 3.5, bx + hr * 0.15, by + hr * 0.4);
      break;
    }
    case 'short':
    default: {
      const l = beakPx * 0.8;
      ctx.quadraticCurveTo(bx + l, by, bx + l * 0.9, by + 2.5);
      ctx.quadraticCurveTo(bx + l * 0.45, by + 3.5, bx + hr * 0.15, by + hr * 0.42);
      break;
    }
  }
}

// ------------------------------------------------------------------ wings

function drawWing(
  ctx: Ctx,
  st: SpeciesStyle,
  rx: number,
  ry: number,
  angle: number,
  scale: number,
  color: number,
  outline: string,
  outlineW: number,
  near: boolean,
  def: TargetDef,
  frame: number,
): void {
  const len = st.wingLen * rx * scale;
  const chord = st.wingChord * ry * scale;
  const curve = st.wingCurve * ry * scale;

  ctx.save();
  ctx.translate(-rx * 0.05, -ry * 0.3);
  ctx.rotate(angle);

  // Wing blade with scalloped (feathered) trailing edge.
  ctx.beginPath();
  ctx.moveTo(0, -chord * 0.3);
  ctx.quadraticCurveTo(-len * 0.5, -chord * 0.62 - curve, -len, -chord * 0.05 - curve * 0.6);
  ctx.quadraticCurveTo(-len * 1.02, chord * 0.12 - curve * 0.5, -len * 0.92, chord * 0.2);
  ctx.quadraticCurveTo(-len * 0.62, chord * 0.62, -len * 0.5, chord * 0.52);
  ctx.quadraticCurveTo(-len * 0.34, chord * 0.8, -len * 0.22, chord * 0.56);
  ctx.quadraticCurveTo(-len * 0.1, chord * 0.66, 0, chord * 0.34);
  ctx.closePath();

  if (near) {
    const g = linearGradient(ctx, 0, 0, -len, 0, [
      [0, rgba(mixHex(color, 0xffffff, 0.14))],
      [0.55, rgba(color)],
      [1, rgba(shade(color, -0.32))],
    ]);
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = rgba(color, st.ghost ? 0.6 : 0.95);
  }
  ctx.fill();
  strokeOutline(ctx, outlineW, outline);

  // Feather strokes.
  const strokeCol = rgba(shade(color, -0.5), st.ghost ? 0.25 : 0.45);
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = strokeCol;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const t = 0.3 + i * 0.22;
    ctx.beginPath();
    ctx.moveTo(-len * (t - 0.12), -chord * 0.12 + i * chord * 0.1);
    ctx.quadraticCurveTo(
      -len * t * 0.8,
      chord * 0.05 + i * chord * 0.12,
      -len * (t + 0.28),
      chord * (0.16 + i * 0.12),
    );
    ctx.stroke();
  }

  // Species wing accents (drawn in wing-local space).
  if (near) drawWingAccent(ctx, def, frame, len, chord);

  ctx.restore();
}

function drawWingAccent(ctx: Ctx, def: TargetDef, frame: number, len: number, chord: number): void {
  switch (def.id) {
    case 'sturmvogel': {
      // Lightning bolt along the wing.
      const bolt = rgba(0xffe066, 0.95);
      ctx.beginPath();
      ctx.moveTo(-len * 0.22, -chord * 0.12);
      ctx.lineTo(-len * 0.42, chord * 0.16);
      ctx.lineTo(-len * 0.34, chord * 0.18);
      ctx.lineTo(-len * 0.58, chord * 0.52);
      ctx.lineTo(-len * 0.4, chord * 0.28);
      ctx.lineTo(-len * 0.48, chord * 0.26);
      ctx.lineTo(-len * 0.26, chord * 0.0);
      ctx.closePath();
      ctx.fillStyle = rgba(0xfff3b0, 0.35);
      ctx.save();
      ctx.translate(1.5, 1.5);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = bolt;
      ctx.fill();
      break;
    }
    case 'nachtschatten': {
      // Tiny star speckles on the wing.
      ctx.fillStyle = rgba(0xffffff, 0.85);
      const dots: ReadonlyArray<readonly [number, number, number]> = [
        [0.3, 0.05, 1.1],
        [0.45, 0.25, 0.9],
        [0.6, -0.05, 1.2],
        [0.72, 0.2, 0.8],
        [0.55, 0.4, 1.0],
      ];
      for (const [fx, fy, r] of dots) {
        fillCircle(ctx, -len * fx, chord * fy - chord * 0.1, r, rgba(0xffffff, 0.8));
      }
      starPath(ctx, -len * 0.5, chord * 0.1, 4, 3.2, 1.1, frame * 0.4);
      ctx.fillStyle = rgba(0xdfe8ff, 0.9);
      ctx.fill();
      break;
    }
    case 'goldschnabel': {
      // Gem-like highlight near the wingtip.
      starPath(ctx, -len * 0.72, -chord * 0.05, 4, 3.4, 1.2, 0.6);
      ctx.fillStyle = rgba(0xfff6d8, 0.95);
      ctx.fill();
      break;
    }
    case 'akrobat': {
      // Colorful wingtip band.
      ctx.beginPath();
      ctx.moveTo(-len * 0.78, -chord * 0.16);
      ctx.quadraticCurveTo(-len * 0.95, -chord * 0.1, -len, -chord * 0.05);
      ctx.quadraticCurveTo(-len * 1.0, chord * 0.1, -len * 0.9, chord * 0.18);
      ctx.quadraticCurveTo(-len * 0.8, chord * 0.05, -len * 0.78, -chord * 0.16);
      ctx.closePath();
      ctx.fillStyle = rgba(def.bellyColor, 0.85);
      ctx.fill();
      break;
    }
    default:
      break;
  }
}

// ------------------------------------------------------------------ tail

function drawTail(
  ctx: Ctx,
  st: SpeciesStyle,
  def: TargetDef,
  rx: number,
  ry: number,
  swish: number,
  frame: number,
): void {
  const len = st.tailLen * rx;
  const base = def.color;
  const outline = rgba(shade(base, -0.66), st.ghost ? 0.35 : 0.9);
  ctx.save();
  ctx.translate(-rx * 0.8, -ry * 0.02);
  ctx.rotate(swish);

  switch (st.tailShape) {
    case 'fan': {
      const n = st.tailFeathers;
      for (let i = 0; i < n; i++) {
        const a = Math.PI * 0.86 + (i / Math.max(1, n - 1)) * Math.PI * 0.34;
        const l = len * (0.85 + 0.15 * Math.sin(i * 2.1));
        ctx.save();
        ctx.rotate(a - Math.PI);
        featherLeaf(ctx, l, ry * 0.24, rgba(shade(base, -0.12 - i * 0.05)), outline, 1.8);
        ctx.restore();
      }
      break;
    }
    case 'pointed': {
      for (let i = 0; i < st.tailFeathers; i++) {
        const a = Math.PI * 0.9 + (i / Math.max(1, st.tailFeathers - 1)) * Math.PI * 0.24;
        ctx.save();
        ctx.rotate(a - Math.PI);
        featherLeaf(ctx, len * (1 - i * 0.12), ry * 0.16, rgba(shade(base, -0.18)), outline, 1.8);
        ctx.restore();
      }
      break;
    }
    case 'fork': {
      for (const s of [-1, 1]) {
        ctx.save();
        ctx.rotate(s * 0.16);
        ctx.beginPath();
        ctx.moveTo(0, -ry * 0.1);
        ctx.quadraticCurveTo(-len * 0.6, -ry * 0.16, -len * 1.15, -ry * 0.05 + s * ry * 0.06);
        ctx.quadraticCurveTo(-len * 0.55, ry * 0.1, 0, ry * 0.14);
        ctx.closePath();
        ctx.fillStyle = rgba(shade(base, -0.1));
        ctx.fill();
        strokeOutline(ctx, 1.8, outline);
        ctx.restore();
      }
      break;
    }
    case 'ribbon': {
      // Scarf-like streamers that wave with the frame.
      for (let i = 0; i < 2; i++) {
        const wave = Math.sin(frame * 1.4 + i * 2.2) * ry * 0.3;
        const l = len * (1.5 - i * 0.25);
        ctx.beginPath();
        ctx.moveTo(0, -ry * 0.08 + i * ry * 0.16);
        ctx.bezierCurveTo(
          -l * 0.4,
          -ry * 0.3 + wave,
          -l * 0.7,
          ry * 0.25 + wave,
          -l,
          -ry * 0.05 + wave * 1.4,
        );
        ctx.bezierCurveTo(
          -l * 0.7,
          ry * 0.45 + wave,
          -l * 0.4,
          ry * 0.05 + wave * 0.6,
          0,
          ry * 0.12 + i * ry * 0.16,
        );
        ctx.closePath();
        ctx.fillStyle = rgba(i === 0 ? def.bellyColor : def.accentColor, 0.95);
        ctx.fill();
        strokeOutline(ctx, 1.8, outline);
      }
      break;
    }
    case 'corkscrew': {
      for (let i = 0; i < 2; i++) {
        const yOff = (i - 0.5) * ry * 0.3;
        ctx.beginPath();
        ctx.moveTo(0, yOff);
        const segs = 5;
        for (let s = 1; s <= segs; s++) {
          const t = s / segs;
          const px = -len * t * 1.3;
          const py = yOff + Math.sin(t * Math.PI * 2.2 + i) * ry * 0.22 * (1 - t * 0.4);
          ctx.quadraticCurveTo(px + len * 0.1, py + (s % 2 === 0 ? ry * 0.2 : -ry * 0.2), px, py);
        }
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.strokeStyle = rgba(shade(base, -0.15));
        ctx.stroke();
        // Curl at the tip.
        ctx.beginPath();
        ctx.arc(
          -len * 1.3,
          yOff + Math.sin(Math.PI * 2.2 + i) * ry * 0.1,
          ry * 0.14,
          0.4,
          Math.PI * 1.7,
        );
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
      break;
    }
    case 'wisp': {
      // Fading wispy tail strokes.
      for (let i = 0; i < st.tailFeathers; i++) {
        const yOff = (i - 1) * ry * 0.28;
        const g = linearGradient(ctx, 0, yOff, -len * 1.6, yOff + ry * 0.3, [
          [0, rgba(def.color, 0.55)],
          [1, rgba(def.color, 0)],
        ]);
        ctx.beginPath();
        ctx.moveTo(0, yOff);
        ctx.bezierCurveTo(
          -len * 0.5,
          yOff - ry * 0.2,
          -len * 1.0,
          yOff + ry * 0.35,
          -len * 1.6,
          yOff + ry * 0.15,
        );
        ctx.lineWidth = 4.5 - i;
        ctx.lineCap = 'round';
        ctx.strokeStyle = g;
        ctx.stroke();
      }
      break;
    }
  }
  ctx.restore();
}

/** A single leaf-shaped tail/wing feather. */
function featherLeaf(
  ctx: Ctx,
  len: number,
  width: number,
  fill: string,
  outline: string,
  w: number,
): void {
  ctx.beginPath();
  ctx.moveTo(0, -width * 0.3);
  ctx.quadraticCurveTo(-len * 0.55, -width, -len, -width * 0.15);
  ctx.quadraticCurveTo(-len * 0.55, width * 0.75, 0, width * 0.4);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  strokeOutline(ctx, w, outline);
}

// ----------------------------------------------------------------- crest

function drawCrest(
  ctx: Ctx,
  st: SpeciesStyle,
  def: TargetDef,
  rx: number,
  ry: number,
  outline: string,
  outlineW: number,
  frame: number,
): void {
  const hx = st.headX * rx;
  const hy = st.headY * ry;
  const hr = st.headR * ry;
  const sway = 0.08 * Math.sin((frame * Math.PI) / 2 + 1);

  switch (st.crest) {
    case 'tuft': {
      ctx.save();
      ctx.translate(hx - hr * 0.15, hy - hr * 0.9);
      ctx.rotate(sway);
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate(0.35 + i * 0.4);
        featherLeaf(
          ctx,
          hr * (0.62 - i * 0.08),
          hr * 0.16,
          rgba(shade(def.color, -0.1)),
          outline,
          1.6,
        );
        ctx.restore();
      }
      ctx.restore();
      break;
    }
    case 'spiral': {
      // Curly spiral crest: stacked shrinking arcs.
      ctx.save();
      ctx.translate(hx + hr * 0.05, hy - hr * 0.95);
      ctx.rotate(sway * 0.6);
      ctx.lineCap = 'round';
      ctx.strokeStyle = rgba(shade(def.accentColor, 0.1));
      ctx.lineWidth = hr * 0.24;
      ctx.beginPath();
      ctx.arc(0, 0, hr * 0.42, Math.PI * 0.9, Math.PI * 2.25);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(hr * 0.1, -hr * 0.12, hr * 0.24, Math.PI * 0.8, Math.PI * 2.6);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(hr * 0.14, -hr * 0.16, hr * 0.1, Math.PI * 0.7, Math.PI * 2.4);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'crown': {
      ctx.save();
      ctx.translate(hx - hr * 0.1, hy - hr * 0.85);
      ctx.rotate(sway * 0.7);
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate(0.3 + i * 0.45);
        featherLeaf(
          ctx,
          hr * (0.85 - Math.abs(i - 1) * 0.18),
          hr * 0.15,
          rgba(def.accentColor),
          outline,
          1.6,
        );
        // Light tip.
        ctx.beginPath();
        ctx.moveTo(-hr * 0.62, -hr * 0.06);
        ctx.quadraticCurveTo(
          -hr * 0.78,
          -hr * 0.02,
          -hr * (0.85 - Math.abs(i - 1) * 0.18),
          -hr * 0.02,
        );
        ctx.lineWidth = 2;
        ctx.strokeStyle = rgba(mixHex(def.accentColor, 0xffffff, 0.55), 0.9);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      break;
    }
    case 'horns': {
      // Two thick curved horns sweeping up-back from the head.
      ctx.save();
      ctx.translate(hx, hy - hr * 0.55);
      ctx.rotate(sway * 0.4);
      const bone = mixHex(def.accentColor, 0xf0e6cf, 0.55);
      for (const s of [0.25, -0.55]) {
        ctx.save();
        ctx.rotate(s);
        ctx.beginPath();
        ctx.moveTo(-hr * 0.1, -hr * 0.15);
        ctx.quadraticCurveTo(-hr * 0.55, -hr * 0.75, -hr * 0.35, -hr * 1.25);
        ctx.quadraticCurveTo(-hr * 0.18, -hr * 0.85, hr * 0.16, -hr * 0.28);
        ctx.closePath();
        ctx.fillStyle = rgba(bone);
        ctx.fill();
        strokeOutline(ctx, outlineW, outline);
        // Dark horn tip.
        ctx.beginPath();
        ctx.moveTo(-hr * 0.35, -hr * 1.25);
        ctx.quadraticCurveTo(-hr * 0.3, -hr * 1.0, -hr * 0.22, -hr * 0.92);
        ctx.quadraticCurveTo(-hr * 0.14, -hr * 1.02, -hr * 0.2, -hr * 1.12);
        ctx.closePath();
        ctx.fillStyle = rgba(shade(bone, -0.45), 0.9);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      break;
    }
    case 'bandana': {
      // Knot tails flowing behind the head (band itself is drawn on the face).
      ctx.save();
      ctx.translate(hx - hr * 0.75, hy - hr * 0.35);
      const wave = Math.sin(frame * 1.3) * hr * 0.2;
      for (let i = 0; i < 2; i++) {
        ctx.beginPath();
        ctx.moveTo(0, i * hr * 0.2);
        ctx.quadraticCurveTo(
          -hr * (0.7 + i * 0.2),
          -hr * 0.25 + wave + i * hr * 0.3,
          -hr * (1.15 + i * 0.3),
          hr * (0.05 + i * 0.25) + wave,
        );
        ctx.quadraticCurveTo(
          -hr * (0.7 + i * 0.2),
          hr * (0.15 + i * 0.3) + wave * 0.5,
          0,
          hr * (0.3 + i * 0.2),
        );
        ctx.closePath();
        ctx.fillStyle = rgba(
          i === 0 ? def.accentColor : mixHex(def.accentColor, 0xffffff, 0.25),
          0.95,
        );
        ctx.fill();
        strokeOutline(ctx, 1.8, outline);
      }
      ctx.restore();
      break;
    }
    case 'none':
    default:
      break;
  }
}

// ------------------------------------------------------------------ face

function drawFace(
  ctx: Ctx,
  st: SpeciesStyle,
  def: TargetDef,
  rx: number,
  ry: number,
  outline: string,
  outlineW: number,
): void {
  const hx = st.headX * rx;
  const hy = st.headY * ry;
  const hr = st.headR * ry;
  const ex = hx + hr * 0.34;
  const ey = hy - hr * 0.12;

  // Beak color pass (the beak is part of the silhouette; tint it subtly).
  const beakCol = mixHex(def.accentColor, 0x30231a, 0.35);
  ctx.beginPath();
  const bx = hx + hr * 0.95;
  const by = hy + hr * 0.45;
  ctx.moveTo(bx - hr * 0.12, by - hr * 0.18);
  drawBeakPath(ctx, st, bx, by, hr, st.beakLen * rx * 2.2);
  ctx.closePath();
  ctx.fillStyle = rgba(beakCol, st.ghost ? 0.25 : 0.55);
  ctx.fill();

  switch (st.eyeStyle) {
    case 'friendly': {
      const r = hr * 0.3;
      fillCircle(ctx, ex, ey, r, rgba(0xfdfdf8, 0.98));
      fillCircle(ctx, ex + r * 0.22, ey + r * 0.05, r * 0.55, rgba(0x241c14, 0.98));
      fillCircle(ctx, ex + r * 0.4, ey - r * 0.25, r * 0.2, rgba(0xffffff, 0.95));
      break;
    }
    case 'fierce': {
      // Angled white slit + pupil + brow.
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(-0.28);
      ctx.beginPath();
      ctx.ellipse(0, 0, hr * 0.34, hr * 0.17, 0, 0, Math.PI * 2);
      ctx.fillStyle = rgba(def.id === 'sturmvogel' ? 0xf4f8ff : 0xfdfdf8, 0.98);
      ctx.fill();
      fillCircle(ctx, hr * 0.08, 0, hr * 0.09, rgba(0x1c1610, 0.98));
      ctx.restore();
      // Grumpy brow.
      ctx.beginPath();
      ctx.moveTo(ex - hr * 0.42, ey - hr * 0.34);
      ctx.lineTo(ex + hr * 0.34, ey - hr * 0.52);
      ctx.lineWidth = outlineW + 1.2;
      ctx.lineCap = 'round';
      ctx.strokeStyle = outline;
      ctx.stroke();
      break;
    }
    case 'dot': {
      fillCircle(ctx, ex, ey, hr * 0.15, rgba(0x201a14, 0.95));
      fillCircle(ctx, ex + hr * 0.05, ey - hr * 0.05, hr * 0.05, rgba(0xffffff, 0.9));
      break;
    }
    case 'glow': {
      const glowCol = mixHex(def.bellyColor, 0xffffff, 0.45);
      radialGlow(ctx, ex, ey, hr * 0.55, glowCol, 0.85);
      fillCircle(ctx, ex, ey, hr * 0.14, rgba(0xffffff, 0.98));
      break;
    }
    case 'smart':
    default:
      // Eyes hidden behind sunglasses (drawn in extras).
      break;
  }

  // Nostril hint for bigger beaks.
  if (st.beakShape === 'hook' || st.beakShape === 'flat') {
    fillCircle(ctx, bx + hr * 0.28, by - hr * 0.06, hr * 0.045, rgba(0x241c14, 0.7));
  }
}

// --------------------------------------------------------------- extras

function drawBodyExtras(
  ctx: Ctx,
  st: SpeciesStyle,
  def: TargetDef,
  rx: number,
  ry: number,
  outline: string,
  outlineW: number,
): void {
  switch (def.id) {
    case 'panzerpelz':
    case 'panzerhorst': {
      // Layered chest armor plates with seams + rivets.
      const plates = def.id === 'panzerhorst' ? 2 : 3;
      for (let i = 0; i < plates; i++) {
        const cy = ry * (0.12 + i * 0.34);
        const wHalf = rx * (0.92 - i * 0.1);
        ctx.beginPath();
        ctx.moveTo(rx * 0.02, cy - ry * 0.16);
        ctx.quadraticCurveTo(wHalf * 0.7, cy - ry * 0.1, wHalf, cy + ry * 0.1);
        ctx.quadraticCurveTo(wHalf * 0.66, cy + ry * 0.3, rx * 0.04, cy + ry * 0.22);
        ctx.quadraticCurveTo(-rx * 0.06, cy + ry * 0.02, rx * 0.02, cy - ry * 0.16);
        ctx.closePath();
        const g = linearGradient(ctx, rx * 0.05, cy - ry * 0.15, wHalf, cy + ry * 0.2, [
          [0, rgba(mixHex(def.accentColor, 0xffffff, 0.22))],
          [1, rgba(shade(def.accentColor, -0.25))],
        ]);
        ctx.fillStyle = g;
        ctx.fill();
        strokeOutline(ctx, outlineW * 0.85, outline);
        // Rivets along the top seam.
        const rivets = def.id === 'panzerhorst' ? 4 : 3;
        for (let r = 0; r < rivets; r++) {
          const t = 0.18 + (r / (rivets - 1)) * 0.66;
          const px = rx * 0.02 + (wHalf - rx * 0.02) * t;
          const py = cy - ry * 0.16 + ry * 0.26 * t * t * 0.6 + ry * 0.02;
          fillCircle(ctx, px, py, rx * 0.028, rgba(mixHex(def.accentColor, 0xffffff, 0.5), 0.95));
          fillCircle(ctx, px, py, rx * 0.014, rgba(shade(def.accentColor, -0.5), 0.9));
        }
      }
      break;
    }
    case 'schnellfeder': {
      // Pale throat patch.
      const hx = st.headX * rx;
      const hy = st.headY * ry;
      const hr = st.headR * ry;
      ctx.save();
      ctx.globalAlpha *= 0.9;
      fillEllipse(
        ctx,
        hx + hr * 0.1,
        hy + hr * 1.05,
        hr * 0.42,
        hr * 0.5,
        rgba(def.bellyColor, 0.95),
      );
      ctx.restore();
      break;
    }
    case 'korkenzieher': {
      // Speckled belly.
      const dots: ReadonlyArray<readonly [number, number]> = [
        [0.2, 0.3],
        [0.45, 0.45],
        [0.3, 0.6],
        [0.55, 0.28],
        [0.42, 0.68],
        [0.62, 0.5],
      ];
      for (const [fx, fy] of dots) {
        fillCircle(ctx, rx * fx, ry * fy, rx * 0.035, rgba(shade(def.accentColor, -0.2), 0.7));
      }
      break;
    }
    case 'taeuser': {
      const hx = st.headX * rx;
      const hy = st.headY * ry;
      const hr = st.headR * ry;
      // Dark sunglasses.
      ctx.save();
      ctx.translate(hx + hr * 0.3, hy - hr * 0.1);
      ctx.rotate(-0.08);
      const lensW = hr * 0.42;
      const lensH = hr * 0.3;
      roundRectLocal(ctx, -lensW * 0.4, -lensH * 0.6, lensW, lensH, lensH * 0.4);
      ctx.fillStyle = rgba(0x26262e, 0.96);
      ctx.fill();
      roundRectLocal(ctx, lensW * 0.75, -lensH * 0.55, lensW * 0.85, lensH * 0.9, lensH * 0.4);
      ctx.fillStyle = rgba(0x26262e, 0.96);
      ctx.fill();
      // Bridge + temple arm.
      ctx.beginPath();
      ctx.moveTo(lensW * 0.55, -lensH * 0.25);
      ctx.lineTo(lensW * 0.78, -lensH * 0.25);
      ctx.moveTo(-lensW * 0.4, -lensH * 0.3);
      ctx.lineTo(-hr * 0.85, -lensH * 0.5);
      ctx.lineWidth = 2;
      ctx.strokeStyle = rgba(0x26262e, 0.96);
      ctx.stroke();
      // Lens gleam.
      ctx.beginPath();
      ctx.moveTo(-lensW * 0.2, lensH * 0.1);
      ctx.lineTo(lensW * 0.15, -lensH * 0.4);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = rgba(0x9fb4c2, 0.7);
      ctx.stroke();
      ctx.restore();
      // Red bow tie at the neck.
      ctx.save();
      ctx.translate(hx - hr * 0.05, hy + hr * 1.12);
      ctx.rotate(0.1);
      const bw = hr * 0.34;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(s * bw, -bw * 0.55);
        ctx.lineTo(s * bw, bw * 0.55);
        ctx.closePath();
        ctx.fillStyle = rgba(0xd84040, 0.98);
        ctx.fill();
        strokeOutline(ctx, 1.6, rgba(0x7a1f1f, 0.9));
      }
      fillCircle(ctx, 0, 0, hr * 0.12, rgba(0xb03030, 1));
      ctx.restore();
      break;
    }
    case 'goldschnabel': {
      // Gem on the crest base + floating sparkles.
      const hx = st.headX * rx;
      const hy = st.headY * ry;
      const hr = st.headR * ry;
      ctx.save();
      ctx.translate(hx - hr * 0.15, hy - hr * 0.75);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = rgba(0xbfeef0, 0.95);
      ctx.fillRect(-hr * 0.09, -hr * 0.09, hr * 0.18, hr * 0.18);
      ctx.strokeStyle = rgba(0xffffff, 0.9);
      ctx.lineWidth = 1;
      ctx.strokeRect(-hr * 0.09, -hr * 0.09, hr * 0.18, hr * 0.18);
      ctx.restore();
      starPath(ctx, -rx * 0.55, -ry * 0.75, 4, 3.6, 1.2, 0.4);
      ctx.fillStyle = rgba(0xfff6d8, 0.9);
      ctx.fill();
      starPath(ctx, rx * 0.15, ry * 0.9, 4, 2.6, 0.9, 0.9);
      ctx.fillStyle = rgba(0xfff6d8, 0.75);
      ctx.fill();
      break;
    }
    case 'akrobat': {
      // Bandana band across the eyes.
      const hx = st.headX * rx;
      const hy = st.headY * ry;
      const hr = st.headR * ry;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(-0.1);
      ctx.beginPath();
      ctx.moveTo(-hr * 1.02, -hr * 0.34);
      ctx.quadraticCurveTo(0, -hr * 0.52, hr * 1.0, -hr * 0.28);
      ctx.quadraticCurveTo(hr * 1.02, hr * 0.05, hr * 0.92, hr * 0.12);
      ctx.quadraticCurveTo(0, -hr * 0.1, -hr * 0.98, hr * 0.02);
      ctx.closePath();
      ctx.fillStyle = rgba(def.accentColor, 0.97);
      ctx.fill();
      strokeOutline(ctx, 1.8, rgba(shade(def.accentColor, -0.55), 0.9));
      ctx.restore();
      // Confident eye over the bandana.
      const ex = hx + hr * 0.34;
      const ey = hy - hr * 0.12;
      const r = hr * 0.26;
      fillCircle(ctx, ex, ey, r, rgba(0xfdfdf8, 0.98));
      fillCircle(ctx, ex + r * 0.2, ey, r * 0.55, rgba(0x241c14, 0.98));
      fillCircle(ctx, ex + r * 0.36, ey - r * 0.24, r * 0.18, rgba(0xffffff, 0.95));
      break;
    }
    case 'nachtschatten': {
      // Misty illusionary edges: soft accent haze over the body.
      const g = ctx.createRadialGradient(0, 0, rx * 0.4, 0, 0, rx * 1.15);
      g.addColorStop(0, rgba(def.accentColor, 0));
      g.addColorStop(0.8, rgba(def.accentColor, 0.16));
      g.addColorStop(1, rgba(def.accentColor, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 1.15, ry * 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'moorflatterer': {
      // Friendly cheek blush + neat wing fold line.
      const hx = st.headX * rx;
      const hy = st.headY * ry;
      const hr = st.headR * ry;
      fillEllipse(ctx, hx + hr * 0.05, hy + hr * 0.42, hr * 0.2, hr * 0.12, rgba(0xc96a4a, 0.3));
      break;
    }
    default:
      break;
  }
}

/** Rounded rect traced at the current transform (local coords). */
function roundRectLocal(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
