import type { BossKind, TargetPalette } from '../data/targets';
import { BOSSES } from '../data/targets';
import { blob, circle, ellipse, linearGradient, makeCanvas, polygon, radialGradient, withAlpha } from './canvasUtils';

export const BOSS_FRAME = 260;
const OUTLINE = 'rgba(18,14,10,0.9)';
const FLAP = [-0.5, -0.1, 0.45, -0.1];

function wing(
  ctx: CanvasRenderingContext2D,
  palette: TargetPalette,
  angle: number,
  length: number,
  side: 1 | -1,
  accent: string,
): void {
  ctx.save();
  ctx.translate(130, 140);
  ctx.rotate(angle * side);
  const grad = linearGradient(ctx, 0, -length, length * side, 0, [
    { at: 0, color: palette.wing },
    { at: 0.6, color: palette.body },
    { at: 1, color: accent },
  ]);
  blob(
    ctx,
    [
      { x: 0, y: 6 },
      { x: 40 * side, y: -length * 0.3 },
      { x: 110 * side, y: -length * 0.5 },
      { x: 120 * side, y: -length * 0.18 },
      { x: 60 * side, y: length * 0.15 },
      { x: 10 * side, y: 22 },
    ],
    grad,
    OUTLINE,
    5,
  );
  ctx.strokeStyle = withAlpha(accent, 0.5);
  ctx.lineWidth = 3;
  for (let i = 1; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(20 * side, 12);
    ctx.quadraticCurveTo(58 * side, -length * 0.05 * i, 96 * side, -length * 0.38);
    ctx.stroke();
  }
  ctx.restore();
}

function drawIronbeak(ctx: CanvasRenderingContext2D, palette: TargetPalette, frame: number): void {
  ctx.save();
  ctx.translate(0, frame === 1 || frame === 3 ? -3 : 2);
  wing(ctx, palette, FLAP[frame] ?? 0, 150, -1, palette.accent);
  wing(ctx, palette, FLAP[frame] ?? 0, 150, 1, palette.accent);
  const bodyGrad = radialGradient(ctx, 110, 120, 150, [
    { at: 0, color: '#8c8478' },
    { at: 0.45, color: palette.body },
    { at: 1, color: palette.wing },
  ]);
  blob(
    ctx,
    [
      { x: 182, y: 122 },
      { x: 200, y: 176 },
      { x: 172, y: 222 },
      { x: 118, y: 226 },
      { x: 62, y: 208 },
      { x: 46, y: 168 },
      { x: 72, y: 122 },
      { x: 120, y: 104 },
    ],
    bodyGrad,
    OUTLINE,
    6,
  );
  ellipse(ctx, 126, 186, 52, 34, withAlpha(palette.belly, 0.75));
  circle(ctx, 182, 120, 40, palette.body, OUTLINE, 6);
  // helmet and crown
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(182, 108, 46, 30, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, 140, 70, 230, 130, [
    { at: 0, color: '#c8d0d6' },
    { at: 0.5, color: '#7a828a' },
    { at: 1, color: '#3a4046' },
  ]);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();
  polygon(
    ctx,
    [
      { x: 150, y: 82 },
      { x: 158, y: 46 },
      { x: 174, y: 70 },
      { x: 184, y: 38 },
      { x: 196, y: 72 },
      { x: 212, y: 48 },
      { x: 212, y: 86 },
    ],
    '#c8a04a',
    OUTLINE,
    4,
  );
  circle(ctx, 192, 116, 9, '#f0e8c0', OUTLINE, 3);
  circle(ctx, 194, 116, 5, '#2a1a10');
  circle(ctx, 196, 112, 2.4, '#fff');
  polygon(
    ctx,
    [
      { x: 214, y: 122 },
      { x: 252, y: 136 },
      { x: 214, y: 150 },
    ],
    palette.beak,
    OUTLINE,
    4,
  );
  // armour plates on chest
  for (const [x, y, w, h] of [
    [96, 140, 62, 34],
    [130, 160, 54, 30],
    [92, 178, 44, 26],
  ] as const) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fillStyle = linearGradient(ctx, x, y, x + w, y + h, [
      { at: 0, color: '#e0e6ea' },
      { at: 0.45, color: '#8e969c' },
      { at: 1, color: '#4a5056' },
    ]);
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    ctx.stroke();
    circle(ctx, x + 8, y + 8, 3, '#262a2e');
    circle(ctx, x + w - 8, y + 8, 3, '#262a2e');
    ctx.restore();
  }
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(110, 222);
  ctx.lineTo(104, 246);
  ctx.moveTo(140, 224);
  ctx.lineTo(146, 248);
  ctx.stroke();
  ctx.restore();
}

function drawWhirlwing(ctx: CanvasRenderingContext2D, palette: TargetPalette, frame: number): void {
  ctx.save();
  ctx.translate(0, Math.sin(frame * 1.5) * 6);
  // four acrobatic wings
  wing(ctx, palette, -0.9 + FLAP[frame]! * 0.6, 130, -1, palette.accent);
  wing(ctx, palette, 0.35 + FLAP[frame]! * 0.5, 120, -1, palette.accent);
  wing(ctx, palette, -0.8 + FLAP[frame]! * 0.6, 130, 1, palette.accent);
  wing(ctx, palette, 0.4 + FLAP[frame]! * 0.5, 120, 1, palette.accent);
  const bodyGrad = linearGradient(ctx, 70, 100, 200, 220, [
    { at: 0, color: '#d8f0ff' },
    { at: 0.4, color: palette.body },
    { at: 1, color: palette.wing },
  ]);
  ellipse(ctx, 128, 150, 60, 72, bodyGrad, OUTLINE, 6, 0.1);
  ellipse(ctx, 130, 172, 42, 40, withAlpha(palette.belly, 0.9));
  circle(ctx, 178, 108, 42, palette.body, OUTLINE, 6);
  drawGoggles(ctx, 190, 102, palette);
  polygon(
    ctx,
    [
      { x: 214, y: 112 },
      { x: 248, y: 122 },
      { x: 212, y: 138 },
    ],
    palette.beak,
    OUTLINE,
    4,
  );
  // ribbon tail
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(82, 196);
  ctx.bezierCurveTo(44, 230, 60, 262, 110, 246);
  ctx.stroke();
  ctx.strokeStyle = withAlpha('#ffffff', 0.6);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(82, 196);
  ctx.bezierCurveTo(50, 228, 64, 256, 106, 242);
  ctx.stroke();
  // little winglets at the head
  polygon(
    ctx,
    [
      { x: 168, y: 78 },
      { x: 178, y: 44 },
      { x: 198, y: 72 },
    ],
    palette.accent,
    OUTLINE,
    4,
  );
  ctx.restore();
}

function drawGoggles(ctx: CanvasRenderingContext2D, x: number, y: number, palette: TargetPalette): void {
  circle(ctx, x, y, 16, '#d8e8f0', OUTLINE, 4);
  circle(ctx, x + 2, y, 10, palette.eye);
  circle(ctx, x + 5, y - 4, 3.4, '#ffffff');
  ctx.strokeStyle = '#2a3036';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 16, y - 2);
  ctx.lineTo(x - 34, y - 12);
  ctx.stroke();
}

function drawNightveil(ctx: CanvasRenderingContext2D, palette: TargetPalette, frame: number): void {
  ctx.save();
  const float = Math.sin(frame * 1.6) * 5;
  ctx.translate(0, float);
  // translucent veil wings
  for (const side of [-1, 1] as const) {
    ctx.save();
    ctx.translate(128, 150);
    ctx.rotate(side * (-0.25 + FLAP[frame]! * 0.3));
    const grad = radialGradient(ctx, 0, 0, 170, [
      { at: 0, color: withAlpha(palette.accent, 0.55) },
      { at: 0.7, color: withAlpha(palette.wing, 0.4) },
      { at: 1, color: withAlpha(palette.wing, 0) },
    ]);
    blob(
      ctx,
      [
        { x: 0, y: 0 },
        { x: 50 * side, y: -90 },
        { x: 140 * side, y: -130 },
        { x: 130 * side, y: -40 },
        { x: 60 * side, y: 40 },
      ],
      grad,
    );
    ctx.restore();
  }
  const bodyGrad = radialGradient(ctx, 128, 150, 110, [
    { at: 0, color: palette.belly },
    { at: 0.5, color: palette.body },
    { at: 1, color: palette.wing },
  ]);
  ellipse(ctx, 128, 156, 58, 74, bodyGrad, OUTLINE, 6);
  // owl-like facial disc
  ellipse(ctx, 178, 116, 44, 42, withAlpha(palette.belly, 0.5), undefined, 0);
  circle(ctx, 180, 110, 40, palette.body, OUTLINE, 6);
  circle(ctx, 198, 108, 15, '#f0e8ff', OUTLINE, 4);
  circle(ctx, 200, 108, 9, palette.eye);
  circle(ctx, 204, 104, 3.4, '#ffffff');
  circle(ctx, 168, 112, 12, '#f0e8ff', OUTLINE, 4);
  circle(ctx, 170, 112, 7, palette.eye);
  // beak
  polygon(
    ctx,
    [
      { x: 190, y: 128 },
      { x: 208, y: 150 },
      { x: 188, y: 146 },
    ],
    palette.beak,
    OUTLINE,
    4,
  );
  // moon crown
  ctx.strokeStyle = withAlpha(palette.accent, 0.85);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(178, 88, 30, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  circle(ctx, 178, 62, 8, withAlpha(palette.accent, 0.9));
  // illusion glyphs
  for (let i = 0; i < 5; i++) {
    const angle = (frame * 1.4 + i * 1.3) % (Math.PI * 2);
    circle(ctx, 128 + Math.cos(angle) * (70 + i * 6), 160 + Math.sin(angle) * (54 + i * 4), 2.4, withAlpha(palette.accent, 0.8));
  }
  ctx.restore();
}

const DRAWERS: Record<BossKind, (ctx: CanvasRenderingContext2D, palette: TargetPalette, frame: number) => void> = {
  ironbeak: drawIronbeak,
  whirlwing: drawWhirlwing,
  nightveil: drawNightveil,
};

export function paintBossSheet(kind: BossKind): HTMLCanvasElement {
  const spec = BOSSES[kind];
  const surface = makeCanvas(BOSS_FRAME * 4, BOSS_FRAME);
  const { ctx } = surface;
  for (let frame = 0; frame < 4; frame++) {
    ctx.save();
    ctx.translate(frame * BOSS_FRAME, 0);
    ctx.beginPath();
    ctx.rect(0, 0, BOSS_FRAME, BOSS_FRAME);
    ctx.clip();
    DRAWERS[kind](ctx, spec.palette, frame);
    ctx.restore();
  }
  return surface.canvas;
}

export function bossKey(kind: BossKind): string {
  return `boss-${kind}`;
}
