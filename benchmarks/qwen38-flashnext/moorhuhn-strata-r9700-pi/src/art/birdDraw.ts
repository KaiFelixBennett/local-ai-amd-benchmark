/**
 * Procedural cartoon-bird renderer. One parametric drawing routine drives all
 * species through their palette + shape hints, so every bird looks hand-made
 * rather than like the same ellipse in a different colour.
 */

import type { TargetDef } from '../config/targets';
import { Rng } from '../core/rng';
import { clamp } from '../core/math';
import {
  featherFan,
  fillGradientEllipse,
  glowDisc,
  roundedRect,
  softShadow,
  strokePath,
  blobPath,
} from './canvasKit';
import { mix, shade, withAlpha, type ArtPalette } from './palette';

export interface BirdPose {
  /** 0..1 wing cycle */
  phase: number;
  /** flinch (hit reaction) 0..1 */
  flinch: number;
  /** dead/falling pose */
  dead: boolean;
  /** armour stage for armoured species */
  stage: number;
}

const TAU = Math.PI * 2;

/** Resolved drawing colours for a species (palette fields are semantic, not rgb steps). */
export function birdColors(def: TargetDef, palette: ArtPalette) {
  return {
    light: palette.color(shade(def.palette.body, 0.24)),
    mid: palette.color(def.palette.body),
    dark: palette.color(def.palette.wing),
    tip: palette.color(def.palette.wingTip),
    outline: palette.color(def.palette.outline),
    belly: palette.color(def.palette.belly),
    accent: palette.color(def.palette.accent),
    beak: palette.color(def.palette.beak),
    glow: def.palette.glow ? palette.color(def.palette.glow) : undefined,
  };
}

const isGhost = (def: TargetDef): boolean => def.behaviour.phasesInFog === true || def.soundSet === 'ghost';
const isArmoured = (def: TargetDef): boolean => def.armour !== undefined;
const isSmall = (def: TargetDef): boolean => def.hitboxRadius <= 34;

function wingAngleFor(phase: number, dead: boolean, flinch: number): number {
  if (dead) return -2.2 + Math.sin(phase * TAU) * 0.35;
  const base = -0.75 + Math.sin(phase * TAU) * 1.15;
  return base - flinch * 0.8;
}

function drawLegs(ctx: CanvasRenderingContext2D, r: number, colors: { dark: string }, tuck: number): void {
  ctx.strokeStyle = colors.dark;
  ctx.lineWidth = Math.max(1.4, r * 0.09);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.1 + side * r * 0.16, r * 0.62);
    ctx.lineTo(-r * 0.25 + side * r * 0.12, r * 0.62 + (1 - tuck) * r * 0.35);
    ctx.stroke();
  }
}

function drawWing(
  ctx: CanvasRenderingContext2D,
  r: number,
  angle: number,
  def: TargetDef,
  colors: { fill: string; edge: string; tip?: string },
  rng: Rng,
  frame: number,
): void {
  ctx.save();
  ctx.translate(-r * 0.05, -r * 0.18);
  ctx.rotate(angle);
  const count = isSmall(def) ? 5 : 6;
  featherFan(
    ctx,
    0,
    0,
    count,
    r * (def.id === 'schnellfeder' || def.id === 'kurvensegler' ? 1.5 : 1.15),
    0.55,
    Math.PI * 0.62 + (frame % 2 ? 0.04 : -0.04),
    colors,
    rng,
  );
  ctx.restore();
}

function drawEye(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  def: TargetDef,
  palette: ArtPalette,
  pose: BirdPose,
): void {
  const eyeR = Math.max(1.6, r * 0.16);
  if (pose.dead) {
    ctx.strokeStyle = palette.color('#1b1410');
    ctx.lineWidth = Math.max(1.2, eyeR * 0.5);
    ctx.beginPath();
    ctx.moveTo(cx - eyeR, cy - eyeR);
    ctx.lineTo(cx + eyeR, cy + eyeR);
    ctx.moveTo(cx + eyeR, cy - eyeR);
    ctx.lineTo(cx - eyeR, cy + eyeR);
    ctx.stroke();
    return;
  }
  ctx.fillStyle = palette.color('#f7f2e8');
  ctx.beginPath();
  ctx.arc(cx, cy, eyeR, 0, TAU);
  ctx.fill();
  strokePath(ctx, palette.color('#241a12'), Math.max(0.8, eyeR * 0.28));

  const look = def.id === 'korkenzieher' ? Math.sin(pose.phase * TAU) * eyeR * 0.4 : eyeR * 0.22;
  ctx.fillStyle = palette.color(isGhost(def) ? '#9ff7ff' : def.id === 'goldschnabel' ? '#5b3d12' : '#21170f');
  ctx.beginPath();
  ctx.arc(cx + look, cy + eyeR * 0.1, eyeR * 0.55, 0, TAU);
  ctx.fill();
  ctx.fillStyle = withAlpha('#ffffff', 0.85);
  ctx.beginPath();
  ctx.arc(cx + look - eyeR * 0.2, cy - eyeR * 0.25, eyeR * 0.2, 0, TAU);
  ctx.fill();

  // expressive brow sells the character
  ctx.strokeStyle = palette.color(shade(def.palette.wingTip, -0.2));
  ctx.lineWidth = Math.max(1, eyeR * 0.4);
  ctx.beginPath();
  const angry = isArmoured(def) || def.id === 'sturmvogel' || def.id === 'froschkonzert';
  ctx.moveTo(cx - eyeR * 1.2, cy - eyeR * (angry ? 1.5 : 1.1));
  ctx.lineTo(cx + eyeR * 1.1, cy - eyeR * (angry ? 0.8 : 1.35));
  ctx.stroke();
}

function drawBeak(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  def: TargetDef,
  palette: ArtPalette,
): void {
  const gold = def.id === 'goldschnabel' || def.id === 'goldschwarm';
  const long = def.speedRange[1] > 340 || def.id === 'kurvensegler';
  const len = r * (gold ? 0.95 : long ? 0.5 : 0.42);
  const h = r * (gold ? 0.4 : 0.28);
  const beakColor = palette.color(def.palette.beak);
  ctx.fillStyle = beakColor;
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.42, cy - h * 0.2);
  ctx.lineTo(cx + r * 0.42 + len, cy + h * 0.05);
  ctx.lineTo(cx + r * 0.42, cy + h * 0.75);
  ctx.closePath();
  ctx.fill();
  strokePath(ctx, palette.color(shade(gold ? '#8a6212' : '#7c3c14', -0.1)), Math.max(1, r * 0.05));
  // upper mandible shading keeps the beak from looking flat
  ctx.fillStyle = withAlpha(palette.color('#ffffff'), 0.28);
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.44, cy - h * 0.15);
  ctx.lineTo(cx + r * 0.42 + len * 0.9, cy + h * 0.02);
  ctx.lineTo(cx + r * 0.44, cy + h * 0.12);
  ctx.closePath();
  ctx.fill();
}

function drawCrest(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  def: TargetDef,
  palette: ArtPalette,
  rng: Rng,
): void {
  const colors = {
    fill: palette.color(def.palette.accent),
    edge: palette.color(def.palette.wingTip),
    tip: def.id === 'goldschnabel' ? palette.color('#ffe08a') : undefined,
  };
  switch (def.id) {
    case 'kurvensegler':
      featherFan(ctx, cx + r * 0.1, cy - r * 0.55, 2, r * 1.1, 0.35, -Math.PI * 0.62, colors, rng);
      break;
    case 'goldschnabel':
      featherFan(ctx, cx, cy - r * 0.5, 4, r * 0.55, 0.7, -Math.PI * 0.5, colors, rng);
      break;
    case 'sturmvogel':
      featherFan(ctx, cx, cy - r * 0.45, 3, r * 0.4, 1.1, -Math.PI * 0.55, colors, rng);
      break;
    case 'nebelfluesterer':
      featherFan(ctx, cx, cy - r * 0.45, 2, r * 0.75, 0.5, -Math.PI * 0.75, colors, rng);
      break;
    case 'moorflatterer':
      featherFan(ctx, cx, cy - r * 0.45, 3, r * 0.32, 0.55, -Math.PI * 0.5, colors, rng);
      break;
    default:
      break;
  }
}

function drawArmour(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  stage: number,
  palette: ArtPalette,
  def: TargetDef,
): void {
  const plateColor = def.armour?.color ?? '#8a94a6';
  const plate = stage >= 2 ? shade(plateColor, -0.18) : stage === 1 ? plateColor : shade(plateColor, 0.16);
  ctx.fillStyle = palette.color(plate);
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.05, cy - r * 0.1, r * 0.78, r * 0.66, -0.15, Math.PI, TAU);
  ctx.fill();
  strokePath(ctx, palette.color('#3b424c'), Math.max(1.2, r * 0.06));
  // rivets
  ctx.fillStyle = palette.color('#e6ebf1');
  for (let i = 0; i < 4; i++) {
    const a = Math.PI + (i / 3) * Math.PI;
    ctx.beginPath();
    ctx.arc(cx - r * 0.05 + Math.cos(a) * r * 0.62, cy - r * 0.1 + Math.sin(a) * r * 0.5, r * 0.055, 0, TAU);
    ctx.fill();
  }
  if (stage >= 1) {
    // helmet band
    ctx.fillStyle = palette.color(stage >= 2 ? '#5d6570' : '#767e89');
    ctx.beginPath();
    ctx.ellipse(cx + r * 0.42, cy - r * 0.42, r * 0.34, r * 0.26, -0.2, 0, TAU);
    ctx.fill();
    strokePath(ctx, palette.color('#333a43'), Math.max(1, r * 0.05));
  }
  if (stage >= 2) {
    ctx.strokeStyle = palette.color('#c9d3dd');
    ctx.lineWidth = Math.max(1, r * 0.05);
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.6, cy + r * 0.1);
    ctx.lineTo(cx + r * 0.25, cy + r * 0.22);
    ctx.stroke();
  }
}

/** Species specific silhouettes that are not a bird body (balloon, cork, frog, lantern...). */
function drawSpeciesExtras(
  ctx: CanvasRenderingContext2D,
  r: number,
  def: TargetDef,
  palette: ArtPalette,
  pose: BirdPose,
  rng: Rng,
): void {
  switch (def.id) {
    case 'korkenzieher': {
      // corkscrew tail
      ctx.strokeStyle = palette.color('#c98f4a');
      ctx.lineWidth = Math.max(2, r * 0.16);
      ctx.beginPath();
      for (let i = 0; i < 22; i++) {
        const t = i / 21;
        const x = -r * (0.7 + t * 0.9);
        const y = Math.sin(t * 7) * r * 0.32;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      break;
    }
    case 'froschkonzert': {
      // lily pad + frog eyes on top
      ctx.fillStyle = palette.color('#3f7a45');
      ctx.beginPath();
      ctx.ellipse(0, r * 0.72, r * 1.05, r * 0.3, 0, 0, TAU);
      ctx.fill();
      strokePath(ctx, palette.color('#255029'), Math.max(1, r * 0.05));
      ctx.fillStyle = palette.color('#9fd36a');
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(side * r * 0.3, -r * 0.62, r * 0.2, 0, TAU);
        ctx.fill();
        strokePath(ctx, palette.color('#255029'), Math.max(1, r * 0.04));
      }
      break;
    }
    case 'gluehwuermchen': {
      const pulse = 0.6 + 0.4 * Math.sin(pose.phase * TAU);
      glowDisc(ctx, -r * 0.75, 0, r * 0.9, palette.color('#ffe066'), 0.35 * pulse);
      ctx.fillStyle = palette.color(`#ffe066`);
      ctx.beginPath();
      ctx.ellipse(-r * 0.7, r * 0.05, r * 0.26, r * 0.2, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = palette.color('#2c2a17');
      ctx.lineWidth = Math.max(1, r * 0.05);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.5);
      ctx.lineTo(0, r * 0.5);
      ctx.stroke();
      break;
    }
    case 'taeuscher': {
      // painted decoy: visible brush strokes + a lure ring underneath
      ctx.strokeStyle = withAlpha('#ffffff', 0.35);
      ctx.lineWidth = Math.max(1, r * 0.06);
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(0, 0, r * (0.4 + i * 0.2), -0.6 + i, 0.9 + i);
        ctx.stroke();
      }
      ctx.strokeStyle = palette.color('#b9c2cc');
      ctx.lineWidth = Math.max(1.2, r * 0.07);
      ctx.beginPath();
      ctx.arc(0, r * 0.85, r * 0.2, 0, TAU);
      ctx.stroke();
      break;
    }
    case 'sturmvogel': {
      ctx.strokeStyle = withAlpha(palette.color('#9fe8ff'), 0.75);
      ctx.lineWidth = Math.max(1, r * 0.06);
      ctx.beginPath();
      ctx.moveTo(-r * 0.2, -r * 0.9);
      ctx.lineTo(r * 0.1, -r * 0.4);
      ctx.lineTo(-r * 0.15, -r * 0.15);
      ctx.lineTo(r * 0.25, r * 0.35);
      ctx.stroke();
      break;
    }
    case 'bonusballon': {
      // a hot air balloon: envelope + basket, drawn instead of plumage accents
      ctx.strokeStyle = palette.color('#6b4a2c');
      ctx.lineWidth = Math.max(1.2, r * 0.05);
      for (const dx of [-r * 0.34, r * 0.34]) {
        ctx.beginPath();
        ctx.moveTo(dx, -r * 0.2);
        ctx.lineTo(dx * 0.7, r * 0.55);
        ctx.stroke();
      }
      ctx.fillStyle = palette.color('#7a5230');
      roundedRect(ctx, -r * 0.3, r * 0.55, r * 0.6, r * 0.34, 3);
      ctx.fill();
      strokePath(ctx, palette.color('#3a2412'), Math.max(1, r * 0.05));
      break;
    }
    case 'goldschnabel': {
      for (let i = 0; i < 3; i++) {
        const a = pose.phase * TAU + i * 2.1;
        glowDisc(ctx, Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.7, r * 0.35, '#ffe9a8', 0.5);
      }
      break;
    }
    case 'nebelfluesterer': {
      ctx.strokeStyle = withAlpha(palette.color('#dff6ff'), 0.35);
      ctx.lineWidth = Math.max(1, r * 0.08);
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        const y = r * (0.2 + i * 0.25);
        ctx.moveTo(-r * 1.1, y);
        ctx.quadraticCurveTo(0, y - r * 0.2, r * 1.1, y);
        ctx.stroke();
      }
      break;
    }
    default:
      break;
  }
  void rng;
}

/** Bonus balloon target: striped envelope + basket (not a bird). */
function drawBalloon(
  ctx: CanvasRenderingContext2D,
  r: number,
  def: TargetDef,
  palette: ArtPalette,
  pose: BirdPose,
): void {
  const c = birdColors(def, palette);
  const sway = Math.sin(pose.phase * TAU) * 0.1;
  softShadow(ctx, 0, r * 0.95, r * 0.9, r * 0.28, '#000000');
  ctx.save();
  ctx.rotate(sway);
  // envelope
  const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.5, r * 0.2, 0, -r * 0.15, r * 1.2);
  grad.addColorStop(0, c.light);
  grad.addColorStop(1, c.dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.2, r * 0.82, r * 0.92, 0, 0, TAU);
  ctx.fill();
  strokePath(ctx, c.outline, Math.max(1.6, r * 0.07));
  // stripes
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.2, r * 0.82, r * 0.92, 0, 0, TAU);
  ctx.clip();
  ctx.fillStyle = c.accent;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.ellipse(i * r * 0.34, -r * 0.2, r * 0.11, r * 0.95, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // neck + basket
  ctx.strokeStyle = c.outline;
  ctx.lineWidth = Math.max(1.2, r * 0.05);
  for (const dx of [-r * 0.42, r * 0.42]) {
    ctx.beginPath();
    ctx.moveTo(dx, r * 0.5);
    ctx.lineTo(dx * 0.55, r * 0.86);
    ctx.stroke();
  }
  ctx.fillStyle = palette.color('#7a5230');
  roundedRect(ctx, -r * 0.26, r * 0.86, r * 0.52, r * 0.3, 3);
  ctx.fill();
  strokePath(ctx, palette.color('#3a2412'), Math.max(1, r * 0.05));
  ctx.strokeStyle = palette.color('#3a2412');
  ctx.lineWidth = Math.max(0.8, r * 0.03);
  for (let i = 1; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.26, r * 0.86 + (r * 0.3 * i) / 3);
    ctx.lineTo(r * 0.26, r * 0.86 + (r * 0.3 * i) / 3);
    ctx.stroke();
  }
  if (pose.dead) {
    // punctured: the envelope sags and vents
    ctx.fillStyle = withAlpha('#ffffff', 0.5);
    ctx.beginPath();
    ctx.ellipse(r * 0.5, -r * 0.55, r * 0.2, r * 0.12, 0.6, 0, TAU);
    ctx.fill();
  }
  if (c.glow) glowDisc(ctx, 0, -r * 0.2, r * 1.5, c.glow, 0.28);
  ctx.restore();
}

/**
 * Draws one bird into the current canvas space (bird centred at 0,0, facing +x).
 * `r` is the hit radius in pixels.
 */
export function drawBird(
  ctx: CanvasRenderingContext2D,
  r: number,
  def: TargetDef,
  pose: BirdPose,
  palette: ArtPalette,
  rng: Rng,
): void {
  const flap = pose.phase;
  if (def.soundSet === 'balloon') {
    drawBalloon(ctx, r, def, palette, pose);
    return;
  }
  const bob = Math.sin(flap * TAU) * r * 0.08;
  const c = birdColors(def, palette);
  const bodyLight = c.light;
  const bodyMid = c.mid;
  const streak = mix(def.palette.body, '#ffffff', 0.4);
  const bodyDark = c.dark;
  const belly = c.belly;

  ctx.save();
  ctx.globalAlpha = isGhost(def) ? 0.62 : 1;

  if (isGhost(def)) glowDisc(ctx, 0, 0, r * 1.8, bodyLight, 0.25);
  if (c.glow) glowDisc(ctx, 0, 0, r * 1.6, c.glow, 0.3);

  softShadow(ctx, 0, r * 0.9, r * 1.1, r * 0.4, '#000000');

  // tail fan behind the body
  featherFan(
    ctx,
    -r * 0.7,
    bob * 0.4,
    isGhost(def) ? 4 : 5,
    r * (def.id === 'kurvensegler' ? 1.15 : 0.85),
    0.85,
    Math.PI + Math.sin(flap * TAU) * 0.08,
    { fill: bodyMid, edge: bodyDark, tip: def.id === 'goldschnabel' ? palette.color('#ffe08a') : undefined },
    rng,
  );

  drawLegs(ctx, r, { dark: palette.color('#b06a2c') }, pose.dead ? 0.2 : 0.9);

  // far wing
  drawWing(
    ctx,
    r,
    wingAngleFor(flap + 0.12, pose.dead, pose.flinch),
    def,
    { fill: shade(bodyDark, -0.08).toUpperCase(), edge: bodyDark },
    rng,
    1,
  );

  // body
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(pose.dead ? 0.5 : Math.sin(flap * TAU) * 0.05);
  blobPath(ctx, 0, 0, r * 0.95, r * 0.8, isGhost(def) ? 0.09 : 0.05, rng, 14);
  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.15, 0, 0, r * 1.25);
  grad.addColorStop(0, bodyLight);
  grad.addColorStop(0.55, bodyMid);
  grad.addColorStop(1, bodyDark);
  ctx.fillStyle = grad;
  ctx.fill();
  strokePath(ctx, withAlpha(bodyDark, 0.9), Math.max(1.4, r * 0.07));

  // breast
  ctx.fillStyle = withAlpha(belly, 0.85);
  ctx.beginPath();
  ctx.ellipse(r * 0.28, r * 0.16, r * 0.44, r * 0.42, -0.2, 0, TAU);
  ctx.fill();

  // wing barring / plumage speckles
  ctx.fillStyle = withAlpha(bodyDark, 0.35);
  for (let i = 0; i < 5; i++) {
    const a = 0.5 + i * 0.45;
    ctx.beginPath();
    ctx.ellipse(-r * 0.2 + Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.35, r * 0.12, r * 0.07, a, 0, TAU);
    ctx.fill();
  }

  drawSpeciesExtras(ctx, r, def, palette, pose, rng);
  if (isArmoured(def)) drawArmour(ctx, 0, 0, r, clamp(pose.stage, 0, 2), palette, def);

  // head
  const headX = r * 0.55;
  const headY = -r * 0.42 + bob * 0.3;
  const headR = r * (isSmall(def) ? 0.5 : 0.46);
  fillGradientEllipse(ctx, headX, headY, headR, headR * 0.94, bodyLight, bodyMid, -0.3);
  strokePath(ctx, withAlpha(bodyDark, 0.9), Math.max(1.2, r * 0.06));
  drawCrest(ctx, headX, headY, r, def, palette, rng);
  drawBeak(ctx, headX, headY, r, def, palette);
  drawEye(ctx, headX + headR * 0.25, headY - headR * 0.12, r, def, palette, pose);
  ctx.restore();

  // near wing on top
  drawWing(
    ctx,
    r,
    wingAngleFor(flap, pose.dead, pose.flinch),
    def,
    { fill: bodyLight, edge: bodyDark, tip: def.id === 'goldschnabel' ? palette.color('#fff0c0') : undefined },
    rng,
    0,
  );

  // motion streaks for fast species
  if (def.id === 'schnellfeder' || def.id === 'kurvensegler' || def.id === 'sturmvogel') {
    ctx.strokeStyle = withAlpha(palette.color(streak), 0.22);
    ctx.lineWidth = Math.max(1, r * 0.05);
    for (let i = 0; i < 3; i++) {
      const y = -r * 0.5 + i * r * 0.5;
      ctx.beginPath();
      ctx.moveTo(-r * 2.1, y);
      ctx.lineTo(-r * 1.15, y);
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function birdSheetSize(r: number): { w: number; h: number } {
  const pad = Math.ceil(r * 2.6);
  return { w: pad, h: pad };
}

/** Small shared helper so factories can reuse rounded UI shapes. */
export function uiPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  stroke: string,
): void {
  roundedRect(ctx, x, y, w, h, Math.min(12, h * 0.25));
  ctx.fillStyle = fill;
  ctx.fill();
  strokePath(ctx, stroke, 2);
}
