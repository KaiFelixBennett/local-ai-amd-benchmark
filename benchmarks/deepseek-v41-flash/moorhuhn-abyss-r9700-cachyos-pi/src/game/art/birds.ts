import type { TargetKind, TargetPalette } from '../data/targets';
import { TARGETS } from '../data/targets';
import { blob, circle, ellipse, fill, linearGradient, makeCanvas, polygon, radialGradient, withAlpha } from './canvasUtils';

export const BIRD_FRAME = 160;

const OUTLINE = 'rgba(22,17,12,0.88)';

export interface BirdSheet {
  key: string;
  frameWidth: number;
  frameHeight: number;
}

function bodyGradient(ctx: CanvasRenderingContext2D, palette: TargetPalette, x: number, y: number, r: number) {
  return radialGradient(ctx, x - r * 0.35, y - r * 0.5, r * 1.5, [
    { at: 0, color: palette.belly },
    { at: 0.42, color: palette.body },
    { at: 1, color: palette.wing },
  ]);
}

function drawEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  palette: TargetPalette,
  angry = false,
): void {
  circle(ctx, x, y, r, '#f6f1dc', OUTLINE, 2);
  circle(ctx, x + r * 0.18, y, r * 0.55, palette.eye);
  circle(ctx, x + r * 0.5, y - r * 0.45, r * 0.22, 'rgba(255,255,255,0.85)');
  if (angry) {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - r, y - r * 1.1);
    ctx.lineTo(x + r * 0.8, y - r * 0.4);
    ctx.stroke();
  }
}

function wingShape(
  ctx: CanvasRenderingContext2D,
  pivotX: number,
  pivotY: number,
  angle: number,
  palette: TargetPalette,
  length: number,
  width: number,
  outline = OUTLINE,
): void {
  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(angle);
  const grad = linearGradient(ctx, 0, -length, length, 0, [
    { at: 0, color: palette.wing },
    { at: 0.6, color: palette.body },
    { at: 1, color: withAlpha(palette.wing, 0.85) },
  ]);
  blob(
    ctx,
    [
      { x: 0, y: 4 },
      { x: -length * 0.35, y: -length * 0.22 },
      { x: -length * 0.9, y: -length * 0.5 },
      { x: -length * 1.02, y: -length * 0.12 },
      { x: -length * 0.68, y: length * 0.12 },
      { x: -length * 0.18, y: width },
    ],
    grad,
    outline,
    4,
  );
  ctx.strokeStyle = withAlpha(palette.accent, 0.55);
  ctx.lineWidth = 2.4;
  for (let i = 1; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-length * 0.18, width * 0.6);
    ctx.quadraticCurveTo(-length * 0.45, -length * 0.1 * i, -length * (0.45 + i * 0.14), -length * 0.35);
    ctx.stroke();
  }
  ctx.restore();
}

const FLAP = [-0.62, -0.18, 0.48, -0.18];

/** Soft warm halo so every bird reads against the dark moor. */
function drawHalo(ctx: CanvasRenderingContext2D, palette: TargetPalette): void {
  const glow = radialGradient(ctx, 80, 92, 86, [
    { at: 0, color: withAlpha(palette.belly, 0.34) },
    { at: 0.45, color: withAlpha(palette.accent, 0.2) },
    { at: 1, color: withAlpha('#000000', 0) },
  ]);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, BIRD_FRAME, BIRD_FRAME);
}


function drawFlatterer(ctx: CanvasRenderingContext2D, palette: TargetPalette, frame: number): void {
  const bob = frame === 1 || frame === 3 ? -2 : 1;
  ctx.save();
  ctx.translate(0, bob);
  const body = bodyGradient(ctx, palette, 82, 88, 44);
  blob(
    ctx,
    [
      { x: 118, y: 72 },
      { x: 126, y: 92 },
      { x: 108, y: 112 },
      { x: 78, y: 116 },
      { x: 48, y: 104 },
      { x: 38, y: 88 },
      { x: 52, y: 72 },
      { x: 82, y: 62 },
    ],
    body,
    OUTLINE,
    5,
  );
  ellipse(ctx, 86, 99, 34, 19, withAlpha(palette.belly, 0.85), undefined, 0);
  polygon(
    ctx,
    [
      { x: 52, y: 94 },
      { x: 26, y: 84 },
      { x: 34, y: 104 },
      { x: 54, y: 108 },
    ],
    palette.wing,
    OUTLINE,
    4,
  );
  wingShape(ctx, 78, 78, FLAP[frame] ?? 0, palette, 62, 24);
  circle(ctx, 118, 70, 23, palette.body, OUTLINE, 5);
  ellipse(ctx, 121, 64, 16, 13, withAlpha(palette.belly, 0.9), undefined, 0);
  drawEye(ctx, 127, 64, 8, palette);
  polygon(
    ctx,
    [
      { x: 138, y: 70 },
      { x: 160, y: 76 },
      { x: 138, y: 82 },
    ],
    palette.beak,
    OUTLINE,
    3.5,
  );
  ctx.strokeStyle = palette.wing;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(112, 48);
  ctx.quadraticCurveTo(120, 36, 128, 48);
  ctx.moveTo(104, 52);
  ctx.quadraticCurveTo(108, 40, 114, 50);
  ctx.stroke();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(96, 116);
  ctx.lineTo(92, 128);
  ctx.moveTo(106, 116);
  ctx.lineTo(104, 128);
  ctx.stroke();
  ctx.restore();
}

function drawSwift(ctx: CanvasRenderingContext2D, palette: TargetPalette, frame: number): void {
  ctx.save();
  const grad = linearGradient(ctx, 40, 60, 140, 110, [
    { at: 0, color: palette.wing },
    { at: 0.5, color: palette.body },
    { at: 1, color: palette.accent },
  ]);
  // long swept wings behind the body
  const spread = [0.9, 0.35, -0.45, 0.35][frame] ?? 0.4;
  ctx.save();
  ctx.translate(82, 80);
  ctx.rotate(-0.12);
  blob(
    ctx,
    [
      { x: 4, y: 0 },
      { x: -24, y: -34 * spread },
      { x: -64, y: -52 * spread - 10 },
      { x: -72, y: -24 * spread - 4 },
      { x: -28, y: 6 },
    ],
    grad,
    OUTLINE,
    4,
  );
  blob(
    ctx,
    [
      { x: 6, y: 6 },
      { x: -20, y: 34 * spread },
      { x: -60, y: 50 * spread + 8 },
      { x: -68, y: 22 * spread + 4 },
      { x: -26, y: 12 },
    ],
    withAlpha(palette.wing, 0.92),
    OUTLINE,
    4,
  );
  ctx.restore();
  // slim body
  ellipse(ctx, 92, 86, 40, 16, grad, OUTLINE, 4, -0.1);
  ellipse(ctx, 94, 92, 28, 8, withAlpha(palette.belly, 0.75), undefined, 0, -0.1);
  polygon(
    ctx,
    [
      { x: 54, y: 84 },
      { x: 30, y: 74 },
      { x: 36, y: 90 },
      { x: 30, y: 98 },
      { x: 54, y: 94 },
    ],
    palette.wing,
    OUTLINE,
    3.5,
  );
  circle(ctx, 130, 82, 15, palette.body, OUTLINE, 4);
  drawEye(ctx, 134, 78, 6, palette, true);
  polygon(
    ctx,
    [
      { x: 144, y: 82 },
      { x: 158, y: 85 },
      { x: 144, y: 89 },
    ],
    palette.beak,
    OUTLINE,
    2.5,
  );
  ctx.restore();
}

function drawCorkscrew(ctx: CanvasRenderingContext2D, palette: TargetPalette, frame: number): void {
  ctx.save();
  const grad = bodyGradient(ctx, palette, 82, 84, 40);
  // long curled tail
  ctx.strokeStyle = palette.wing;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(58, 94);
  ctx.bezierCurveTo(34, 108, 24, 132, 48, 140);
  ctx.stroke();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(58, 94);
  ctx.bezierCurveTo(38, 106, 30, 126, 48, 136);
  ctx.stroke();
  ellipse(ctx, 86, 88, 38, 30, grad, OUTLINE, 4.5);
  ellipse(ctx, 88, 96, 26, 15, withAlpha(palette.belly, 0.8), undefined, 0);
  wingShape(ctx, 74, 72, FLAP[frame] ?? 0, palette, 52, 20);
  circle(ctx, 118, 72, 20, palette.body, OUTLINE, 4.5);
  drawEye(ctx, 124, 68, 7, palette);
  // very long curved beak
  ctx.strokeStyle = palette.beak;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(136, 76);
  ctx.quadraticCurveTo(158, 82, 168, 92);
  ctx.stroke();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(84, 62);
  ctx.quadraticCurveTo(98, 48, 112, 60);
  ctx.stroke();
  ctx.restore();
}

function drawArmor(ctx: CanvasRenderingContext2D, palette: TargetPalette, frame: number, stage: number): void {
  ctx.save();
  const grad = bodyGradient(ctx, palette, 82, 90, 48);
  blob(
    ctx,
    [
      { x: 120, y: 78 },
      { x: 132, y: 102 },
      { x: 112, y: 122 },
      { x: 76, y: 124 },
      { x: 42, y: 112 },
      { x: 34, y: 90 },
      { x: 50, y: 72 },
      { x: 84, y: 62 },
    ],
    grad,
    OUTLINE,
    5,
  );
  ellipse(ctx, 88, 106, 32, 18, withAlpha(palette.belly, 0.75), undefined, 0);
  wingShape(ctx, 76, 82, FLAP[frame] ?? 0, palette, 66, 26);
  circle(ctx, 120, 72, 24, palette.body, OUTLINE, 5);
  drawEye(ctx, 128, 66, 7.5, palette, true);
  polygon(
    ctx,
    [
      { x: 140, y: 72 },
      { x: 160, y: 78 },
      { x: 140, y: 84 },
    ],
    palette.beak,
    OUTLINE,
    3.5,
  );

  const plate = (x: number, y: number, w: number, h: number, crack: boolean) => {
    const metal = linearGradient(ctx, x, y, x + w, y + h, [
      { at: 0, color: '#d4dde4' },
      { at: 0.45, color: palette.accent },
      { at: 1, color: '#6a727c' },
    ]);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 7);
    ctx.fillStyle = metal;
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    circle(ctx, x + 6, y + 6, 2.4, '#2e3238');
    circle(ctx, x + w - 6, y + 6, 2.4, '#2e3238');
    circle(ctx, x + w / 2, y + h - 5, 2.2, '#2e3238');
    if (crack) {
      ctx.strokeStyle = '#2b2f36';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.2, y + 2);
      ctx.lineTo(x + w * 0.45, y + h * 0.5);
      ctx.lineTo(x + w * 0.35, y + h - 2);
      ctx.stroke();
    }
    ctx.restore();
  };

  if (stage < 2) plate(104, 40, 40, 26, stage > 0);
  if (stage < 2) plate(48, 82, 44, 34, stage > 0);
  if (stage === 0) {
    plate(66, 96, 34, 24, false);
    plate(100, 108, 28, 18, false);
  }
  if (stage === 0) plate(108, 86, 26, 18, false);
  ctx.restore();
}

function drawGolden(ctx: CanvasRenderingContext2D, palette: TargetPalette, frame: number): void {
  ctx.save();
  const shimmer = linearGradient(ctx, 40, 50, 140, 130, [
    { at: 0, color: '#ffe9a0' },
    { at: 0.4, color: palette.body },
    { at: 1, color: palette.wing },
  ]);
  // long tail feathers
  ctx.strokeStyle = palette.wing;
  ctx.lineWidth = 6;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(56, 94);
    ctx.quadraticCurveTo(30 - i * 6, 110 + i * 8, 16 - i * 4, 128 + i * 6);
    ctx.stroke();
  }
  blob(
    ctx,
    [
      { x: 116, y: 72 },
      { x: 128, y: 96 },
      { x: 106, y: 114 },
      { x: 72, y: 114 },
      { x: 44, y: 100 },
      { x: 50, y: 76 },
      { x: 82, y: 64 },
    ],
    shimmer,
    OUTLINE,
    5,
  );
  ellipse(ctx, 84, 98, 30, 16, withAlpha(palette.belly, 0.9), undefined, 0);
  wingShape(ctx, 74, 78, FLAP[frame] ?? 0, palette, 58, 22);
  circle(ctx, 116, 70, 21, palette.body, OUTLINE, 5);
  drawEye(ctx, 123, 66, 7, palette);
  polygon(
    ctx,
    [
      { x: 134, y: 70 },
      { x: 154, y: 76 },
      { x: 134, y: 82 },
    ],
    palette.beak,
    OUTLINE,
    3,
  );
  // crest
  polygon(
    ctx,
    [
      { x: 106, y: 52 },
      { x: 98, y: 30 },
      { x: 112, y: 42 },
      { x: 116, y: 22 },
      { x: 124, y: 48 },
    ],
    palette.accent,
    OUTLINE,
    3,
  );
  for (let i = 0; i < 5; i++) {
    const angle = (frame * 1.3 + i * 1.9) % (Math.PI * 2);
    const x = 84 + Math.cos(angle) * (48 + i * 4);
    const y = 78 + Math.sin(angle) * (38 + i * 3);
    circle(ctx, x, y, 2.6, '#fff6c8');
  }
  ctx.restore();
}

function drawMist(ctx: CanvasRenderingContext2D, palette: TargetPalette, frame: number): void {
  ctx.save();
  const grad = radialGradient(ctx, 86, 86, 68, [
    { at: 0, color: withAlpha(palette.belly, 0.95) },
    { at: 0.6, color: withAlpha(palette.body, 0.6) },
    { at: 1, color: withAlpha(palette.body, 0) },
  ]);
  ellipse(ctx, 86, 88, 48, 40, grad);
  ellipse(ctx, 112, 72, 22, 20, withAlpha(palette.belly, 0.65));
  ellipse(ctx, 60, 82, 26, 20, withAlpha(palette.wing, 0.4));
  const spread = [0.7, 0.2, -0.4, 0.2][frame] ?? 0.2;
  ctx.save();
  ctx.translate(80, 80);
  ctx.rotate(-0.2 * spread);
  ctx.strokeStyle = withAlpha(palette.accent, 0.55);
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-28, -22 * spread, -52, -30 * spread);
  ctx.stroke();
  ctx.restore();
  circle(ctx, 120, 68, 4.5, withAlpha(palette.eye, 0.9));
  circle(ctx, 120, 68, 2, '#2c3440');
  ellipse(ctx, 132, 76, 12, 4, withAlpha(palette.beak, 0.85));
  ctx.restore();
}

function drawDeceiver(ctx: CanvasRenderingContext2D, palette: TargetPalette, frame: number): void {
  ctx.save();
  const grad = linearGradient(ctx, 40, 60, 130, 120, [
    { at: 0, color: '#f4e4b0' },
    { at: 0.5, color: palette.body },
    { at: 1, color: '#9a7c46' },
  ]);
  blob(
    ctx,
    [
      { x: 112, y: 76 },
      { x: 122, y: 96 },
      { x: 100, y: 112 },
      { x: 72, y: 112 },
      { x: 46, y: 100 },
      { x: 54, y: 78 },
      { x: 82, y: 68 },
    ],
    grad,
    OUTLINE,
    4.5,
  );
  ellipse(ctx, 84, 98, 28, 15, '#f4ecd0', undefined, 0);
  wingShape(ctx, 72, 78, FLAP[frame] ?? 0, palette, 54, 20);
  circle(ctx, 112, 72, 20, palette.body, OUTLINE, 4.5);
  drawEye(ctx, 119, 68, 7, palette);
  // jester mask marking
  ctx.strokeStyle = '#3a2c1a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(108, 58);
  ctx.lineTo(126, 62);
  ctx.stroke();
  polygon(
    ctx,
    [
      { x: 130, y: 72 },
      { x: 146, y: 76 },
      { x: 130, y: 82 },
    ],
    palette.beak,
    OUTLINE,
    3,
  );
  // chalky cracks
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(70, 84);
  ctx.lineTo(84, 94);
  ctx.lineTo(76, 106);
  ctx.stroke();
  ctx.restore();
}

function drawSwarm(ctx: CanvasRenderingContext2D, palette: TargetPalette, frame: number): void {
  ctx.save();
  const grad = linearGradient(ctx, 50, 60, 130, 110, [
    { at: 0, color: palette.accent },
    { at: 0.5, color: palette.body },
    { at: 1, color: palette.wing },
  ]);
  ellipse(ctx, 88, 88, 30, 24, grad, OUTLINE, 4);
  ellipse(ctx, 92, 96, 20, 11, withAlpha(palette.belly, 0.8));
  wingShape(ctx, 76, 74, FLAP[frame] ?? 0, palette, 42, 16);
  circle(ctx, 116, 76, 16, palette.body, OUTLINE, 4);
  drawEye(ctx, 121, 73, 5.5, palette);
  polygon(
    ctx,
    [
      { x: 130, y: 76 },
      { x: 142, y: 79 },
      { x: 130, y: 83 },
    ],
    palette.beak,
    OUTLINE,
    2.5,
  );
  polygon(
    ctx,
    [
      { x: 62, y: 90 },
      { x: 44, y: 82 },
      { x: 50, y: 96 },
      { x: 44, y: 102 },
      { x: 64, y: 98 },
    ],
    palette.wing,
    OUTLINE,
    3,
  );
  ctx.restore();
}

function drawDiver(ctx: CanvasRenderingContext2D, palette: TargetPalette, frame: number): void {
  ctx.save();
  const spread = [0.85, 0.2, -0.5, 0.2][frame] ?? 0.2;
  // long gull wings
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(86, 82);
    ctx.rotate(side * 0.12);
    blob(
      ctx,
      [
        { x: 0, y: 0 },
        { x: 34 * spread, y: -30 * spread * side },
        { x: 78 * spread, y: -48 * spread * side },
        { x: 84 * spread, y: -22 * spread * side },
        { x: 30, y: 8 * side },
      ],
      side === -1 ? palette.wing : withAlpha(palette.wing, 0.9),
      OUTLINE,
      4,
    );
    ctx.restore();
  }
  ellipse(ctx, 92, 88, 38, 18, linearGradient(ctx, 60, 72, 130, 104, [
    { at: 0, color: palette.belly },
    { at: 0.55, color: palette.body },
    { at: 1, color: palette.wing },
  ]), OUTLINE, 4, -0.08);
  circle(ctx, 128, 80, 16, palette.body, OUTLINE, 4);
  drawEye(ctx, 132, 77, 6, palette);
  polygon(
    ctx,
    [
      { x: 142, y: 80 },
      { x: 158, y: 84 },
      { x: 142, y: 88 },
    ],
    palette.beak,
    OUTLINE,
    2.5,
  );
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(58, 88);
  ctx.lineTo(36, 94);
  ctx.stroke();
  ctx.restore();
}

function drawStorm(ctx: CanvasRenderingContext2D, palette: TargetPalette, frame: number): void {
  ctx.save();
  const grad = linearGradient(ctx, 40, 60, 140, 120, [
    { at: 0, color: palette.accent },
    { at: 0.35, color: palette.body },
    { at: 1, color: palette.wing },
  ]);
  blob(
    ctx,
    [
      { x: 118, y: 76 },
      { x: 126, y: 98 },
      { x: 108, y: 114 },
      { x: 72, y: 116 },
      { x: 44, y: 102 },
      { x: 46, y: 78 },
      { x: 82, y: 66 },
    ],
    grad,
    OUTLINE,
    5,
  );
  ellipse(ctx, 84, 100, 30, 16, withAlpha(palette.belly, 0.7));
  wingShape(ctx, 72, 78, FLAP[frame] ?? 0, palette, 60, 24);
  circle(ctx, 116, 72, 21, palette.body, OUTLINE, 5);
  drawEye(ctx, 122, 68, 7, palette, true);
  polygon(
    ctx,
    [
      { x: 134, y: 72 },
      { x: 152, y: 78 },
      { x: 134, y: 84 },
    ],
    palette.beak,
    OUTLINE,
    3,
  );
  // lightning crest
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(104, 52);
  ctx.lineTo(112, 32);
  ctx.lineTo(118, 46);
  ctx.lineTo(126, 26);
  ctx.lineTo(132, 50);
  ctx.stroke();
  // storm puff under the wing
  ellipse(ctx, 60, 108, 24, 12, withAlpha('#e8f0ff', 0.35));
  ellipse(ctx, 46, 100, 16, 10, withAlpha('#e8f0ff', 0.28));
  ctx.restore();
}

const DRAWERS: Record<TargetKind, (ctx: CanvasRenderingContext2D, palette: TargetPalette, frame: number, stage: number) => void> = {
  flatterer: (ctx, palette, frame) => drawFlatterer(ctx, palette, frame),
  swift: (ctx, palette, frame) => drawSwift(ctx, palette, frame),
  corkscrew: (ctx, palette, frame) => drawCorkscrew(ctx, palette, frame),
  armor: (ctx, palette, frame, stage) => drawArmor(ctx, palette, frame, stage),
  golden: (ctx, palette, frame) => drawGolden(ctx, palette, frame),
  mist: (ctx, palette, frame) => drawMist(ctx, palette, frame),
  deceiver: (ctx, palette, frame) => drawDeceiver(ctx, palette, frame),
  swarm: (ctx, palette, frame) => drawSwarm(ctx, palette, frame),
  diver: (ctx, palette, frame) => drawDiver(ctx, palette, frame),
  storm: (ctx, palette, frame) => drawStorm(ctx, palette, frame),
};

/**
 * Builds a 4-frame sprite sheet for a bird kind. Armoured birds get three sheets, one
 * per armour stage, so the plates visibly break off as they take damage.
 */
export function buildBirdSheet(kind: TargetKind, armorStage = 0): BirdSheet {
  const spec = TARGETS[kind];
  const frames = 4;
  const surface = makeCanvas(BIRD_FRAME * frames, BIRD_FRAME);
  const { ctx } = surface;
  for (let frame = 0; frame < frames; frame++) {
    ctx.save();
    ctx.translate(frame * BIRD_FRAME, 0);
    ctx.beginPath();
    ctx.rect(0, 0, BIRD_FRAME, BIRD_FRAME);
    ctx.clip();
    drawHalo(ctx, spec.palette);
    DRAWERS[kind](ctx, spec.palette, frame, armorStage);
    ctx.restore();
  }
  const key = kind === 'armor' ? `bird-armor-${armorStage}` : `bird-${kind}`;
  return { key, frameWidth: BIRD_FRAME, frameHeight: BIRD_FRAME };
}

export function birdSheetKeys(kind: TargetKind): string[] {
  if (kind === 'armor') return ['bird-armor-0', 'bird-armor-1', 'bird-armor-2'];
  return [`bird-${kind}`];
}

/** Draws the bird sheet straight onto a canvas; the texture factory registers it. */
export function paintBirdSheet(kind: TargetKind, armorStage = 0): HTMLCanvasElement {
  const sheet = buildBirdSheet(kind, armorStage);
  const surface = makeCanvas(sheet.frameWidth * 4, sheet.frameHeight);
  const { ctx } = surface;
  const spec = TARGETS[kind];
  for (let frame = 0; frame < 4; frame++) {
    ctx.save();
    ctx.translate(frame * sheet.frameWidth, 0);
    ctx.beginPath();
    ctx.rect(0, 0, sheet.frameWidth, sheet.frameHeight);
    ctx.clip();
    drawHalo(ctx, spec.palette);
    DRAWERS[kind](ctx, spec.palette, frame, armorStage);
    ctx.restore();
  }
  return surface.canvas;
}

export { fill, ellipse, circle };
