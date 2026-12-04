import type { BossId, TargetTypeId } from '../types';
import { shade } from './palette';

/**
 * Prozedural gezeichnete Cartoon-Vögel: eigene Silhouetten je Zieltyp,
 * 3 Flügelschlag-Frames + Hurt-Frame. Blickrichtung zeigt nach rechts.
 */

export interface BirdStyle {
  body: string;
  belly: string;
  wing: string;
  head?: string;
  beak: string;
  accent: string;
  outline: string;
  plump: number; // 0..1 Körperfülle
  tail: 'fan' | 'fork' | 'stub' | 'long';
  crest?: boolean;
  ghost?: number; // Alpha für Geist-Vögel
  shimmer?: boolean; // Gold-/Mond-Schimmer
  streaks?: boolean; // Speed-Lines
  legColor?: string;
  eye?: 'dot' | 'derpy' | 'glow';
}

export const BIRD_STYLES: Record<TargetTypeId | BossId, BirdStyle> = {
  flatterer: { body: '#8a6b3f', belly: '#e8d5a8', wing: '#6d5230', beak: '#e8a23c', accent: '#b08d4f', outline: '#3a2c17', plump: 0.9, tail: 'fan', eye: 'derpy' },
  quickfeather: { body: '#3f7fae', belly: '#cfe8f5', wing: '#2c5b80', beak: '#e8e0c8', accent: '#5da0cf', outline: '#1c3348', plump: 0.45, tail: 'fork', streaks: true, eye: 'dot' },
  corkscrew: { body: '#3aa89b', belly: '#d9f2ea', wing: '#27796f', beak: '#f2c14e', accent: '#6fd0c2', outline: '#17453f', plump: 0.65, tail: 'long', crest: true, eye: 'dot' },
  armored: { body: '#7d8590', belly: '#c9d2da', wing: '#5c646e', beak: '#d9a441', accent: '#98a3af', outline: '#2b3138', plump: 0.95, tail: 'stub', eye: 'dot', legColor: '#4a4f56' },
  goldbill: { body: '#e8b73c', belly: '#f8e7ae', wing: '#c9962a', beak: '#e0662e', accent: '#ffe9a8', outline: '#6e4b12', plump: 0.8, tail: 'fan', shimmer: true, eye: 'dot' },
  fogwhisper: { body: '#aebfc9', belly: '#e6eef2', wing: '#8fa5b2', beak: '#d5dee5', accent: '#cfd9df', outline: '#5d707c', plump: 0.7, tail: 'long', ghost: 0.8, eye: 'glow' },
  decoy: { body: '#c25b8e', belly: '#f5d7c4', wing: '#9a436f', beak: '#f2c14e', accent: '#e091b4', outline: '#4c2038', plump: 1, tail: 'stub', eye: 'derpy' },
  swarm: { body: '#7fae4f', belly: '#dcecbb', wing: '#5e8436', beak: '#e8a23c', accent: '#a3cf6f', outline: '#2f4419', plump: 0.6, tail: 'fork', eye: 'dot' },
  glider: { body: '#a06c4a', belly: '#e8cfa8', wing: '#7d5236', beak: '#d9a441', accent: '#c78f63', outline: '#402a1a', plump: 0.55, tail: 'long', eye: 'dot' },
  stormbird: { body: '#4a5568', belly: '#9fb0c3', wing: '#333d4c', beak: '#c7ccd4', accent: '#e8d35a', outline: '#1d242e', plump: 0.7, tail: 'fork', crest: true, eye: 'glow' },
  reedpiper: { body: '#9aa45a', belly: '#e0e2b6', wing: '#77813f', beak: '#d9b45b', accent: '#b8c17a', outline: '#3d421f', plump: 0.55, tail: 'stub', eye: 'dot' },
  cliffdasher: { body: '#e8eaec', belly: '#ffffff', wing: '#3a4a58', beak: '#2f3a44', accent: '#b7c2cb', outline: '#22303c', plump: 0.5, tail: 'fork', streaks: true, eye: 'dot' },
  moonwing: { body: '#7e8fd4', belly: '#cdd6f5', wing: '#5a6ab0', beak: '#cfe3ee', accent: '#a8bdf0', outline: '#2c3563', plump: 0.6, tail: 'long', ghost: 0.85, shimmer: true, eye: 'glow' },
  bossArmored: { body: '#6e7681', belly: '#aab4bf', wing: '#4d555f', beak: '#d9a441', accent: '#8f9aa6', outline: '#242a31', plump: 1, tail: 'stub', eye: 'glow', legColor: '#3a4048' },
  bossAcrobat: { body: '#cf4b3c', belly: '#f7e7d2', wing: '#9e342a', beak: '#f2c14e', accent: '#e8785f', outline: '#4d1a14', plump: 0.5, tail: 'fork', crest: true, streaks: true, eye: 'dot' },
  bossNight: { body: '#3d3459', belly: '#8d82b8', wing: '#2a2342', beak: '#d8cfa8', accent: '#6f639c', outline: '#171226', plump: 0.85, tail: 'long', ghost: 0.9, shimmer: true, eye: 'glow' },
};

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string, rot = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

function outlinedEllipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string,
  outline: string,
  rot = 0,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = Math.max(1.6, rx * 0.09);
  ctx.strokeStyle = outline;
  ctx.stroke();
  ctx.restore();
}

function tailShape(ctx: CanvasRenderingContext2D, S: BirdStyle, x: number, y: number, w: number): void {
  ctx.fillStyle = S.wing;
  ctx.strokeStyle = S.outline;
  ctx.lineWidth = Math.max(1.2, w * 0.05);
  ctx.beginPath();
  switch (S.tail) {
    case 'fan':
      ctx.moveTo(x, y);
      ctx.lineTo(x - w * 0.42, y - w * 0.2);
      ctx.lineTo(x - w * 0.5, y);
      ctx.lineTo(x - w * 0.42, y + w * 0.2);
      break;
    case 'fork':
      ctx.moveTo(x, y);
      ctx.lineTo(x - w * 0.52, y - w * 0.22);
      ctx.lineTo(x - w * 0.3, y);
      ctx.lineTo(x - w * 0.52, y + w * 0.22);
      break;
    case 'long':
      ctx.moveTo(x, y - w * 0.1);
      ctx.lineTo(x - w * 0.62, y - w * 0.05);
      ctx.lineTo(x - w * 0.62, y + w * 0.1);
      ctx.lineTo(x, y + w * 0.14);
      break;
    case 'stub':
    default:
      ctx.moveTo(x, y - w * 0.12);
      ctx.lineTo(x - w * 0.24, y - w * 0.06);
      ctx.lineTo(x - w * 0.24, y + w * 0.08);
      ctx.lineTo(x, y + w * 0.14);
      break;
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/** zeichnet einen Vogel in den Canvas (Größe w×h), Flügelframe 0..frames-1 */
export function drawBird(
  ctx: CanvasRenderingContext2D,
  styleKey: TargetTypeId | BossId,
  w: number,
  h: number,
  frame: number,
  frames: number,
): void {
  const S = BIRD_STYLES[styleKey];
  ctx.save();
  if (S.ghost !== undefined) ctx.globalAlpha = S.ghost;
  if (S.ghost !== undefined || S.shimmer) {
    ctx.shadowColor = S.accent;
    ctx.shadowBlur = S.ghost !== undefined ? w * 0.08 : w * 0.05;
  }

  const cx = w * 0.5;
  const cy = h * 0.52;
  const bodyRx = w * (0.2 + 0.1 * S.plump);
  const bodyRy = h * (0.16 + 0.09 * S.plump);
  const flap = frames > 1 ? Math.sin((frame / frames) * Math.PI * 2) : 0;
  const hurt = frame === -1;

  if (S.streaks) {
    ctx.strokeStyle = S.accent;
    ctx.globalAlpha *= 0.5;
    ctx.lineWidth = Math.max(1, w * 0.015);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(w * 0.08, h * (0.3 + i * 0.16));
      ctx.lineTo(w * 0.3, h * (0.3 + i * 0.16));
      ctx.stroke();
    }
    ctx.globalAlpha = S.ghost ?? 1;
  }

  // Flügel hinten (hinter dem Körper)
  const wingBackAngle = -1.9 + flap * 0.85;
  ellipse(
    ctx,
    cx - bodyRx * 0.25,
    cy - bodyRy * 0.1,
    bodyRx * 1.15,
    bodyRy * 0.55,
    shade(S.wing, -0.12),
    wingBackAngle,
  );

  tailShape(ctx, S, cx - bodyRx * 0.8, cy, w);

  // Körper mit Bauch
  outlinedEllipse(ctx, cx, cy, bodyRx, bodyRy, S.body, S.outline);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, bodyRx, bodyRy, 0, 0, Math.PI * 2);
  ctx.clip();
  ellipse(ctx, cx + bodyRx * 0.15, cy + bodyRy * 0.45, bodyRx * 0.9, bodyRy * 0.75, S.belly);
  if (S.shimmer) {
    const grad = ctx.createLinearGradient(cx - bodyRx, cy - bodyRy, cx + bodyRx, cy + bodyRy);
    grad.addColorStop(0.35, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.55)');
    grad.addColorStop(0.65, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - bodyRx, cy - bodyRy, bodyRx * 2, bodyRy * 2);
  }
  ctx.restore();

  // Flügel vorne
  const wingAngle = -1.15 - flap * 0.85;
  outlinedEllipse(
    ctx,
    cx - bodyRx * 0.1,
    cy - bodyRy * 0.2,
    bodyRx * 1.05,
    bodyRy * 0.5,
    S.wing,
    S.outline,
    wingAngle,
  );

  // Kopf
  const headR = bodyRx * (0.52 + 0.08 * S.plump);
  const hx = cx + bodyRx * 0.75;
  const hy = cy - bodyRy * 0.55;
  outlinedEllipse(ctx, hx, hy, headR, headR * 0.92, S.head ?? S.body, S.outline);
  if (S.crest) {
    ctx.fillStyle = S.accent;
    ctx.beginPath();
    ctx.moveTo(hx - headR * 0.2, hy - headR * 0.9);
    ctx.quadraticCurveTo(hx + headR * 0.1, hy - headR * 1.7, hx + headR * 0.5, hy - headR * 0.9);
    ctx.closePath();
    ctx.fill();
  }

  // Schnabel
  ctx.fillStyle = S.beak;
  ctx.strokeStyle = S.outline;
  ctx.lineWidth = Math.max(1, w * 0.012);
  ctx.beginPath();
  ctx.moveTo(hx + headR * 0.7, hy - headR * 0.1);
  ctx.lineTo(hx + headR * 1.75, hy + headR * 0.12);
  ctx.lineTo(hx + headR * 0.7, hy + headR * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Auge
  const ex = hx + headR * 0.25;
  const ey = hy - headR * 0.12;
  if (hurt) {
    ctx.strokeStyle = S.outline;
    ctx.lineWidth = Math.max(1.2, w * 0.014);
    ctx.beginPath();
    ctx.moveTo(ex - headR * 0.22, ey - headR * 0.22);
    ctx.lineTo(ex + headR * 0.22, ey + headR * 0.22);
    ctx.moveTo(ex + headR * 0.22, ey - headR * 0.22);
    ctx.lineTo(ex - headR * 0.22, ey + headR * 0.22);
    ctx.stroke();
  } else if (S.eye === 'glow') {
    ctx.fillStyle = '#fff7cf';
    ctx.beginPath();
    ctx.arc(ex, ey, headR * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = S.outline;
    ctx.beginPath();
    ctx.arc(ex + headR * 0.04, ey, headR * 0.09, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex, ey, headR * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c1c24';
    ctx.beginPath();
    ctx.arc(ex + headR * 0.08, ey + headR * 0.02, headR * 0.12, 0, Math.PI * 2);
    ctx.fill();
    if (S.eye === 'derpy') {
      ctx.strokeStyle = S.outline;
      ctx.lineWidth = Math.max(1, w * 0.01);
      ctx.beginPath();
      ctx.moveTo(ex - headR * 0.3, ey - headR * 0.34);
      ctx.lineTo(ex + headR * 0.24, ey - headR * 0.2);
      ctx.stroke();
    }
  }

  // kleine Beinchen
  ctx.strokeStyle = S.legColor ?? '#5c4326';
  ctx.lineWidth = Math.max(1, w * 0.012);
  ctx.beginPath();
  ctx.moveTo(cx - bodyRx * 0.1, cy + bodyRy * 0.9);
  ctx.lineTo(cx - bodyRx * 0.15, cy + bodyRy * 1.35);
  ctx.moveTo(cx + bodyRx * 0.15, cy + bodyRy * 0.9);
  ctx.lineTo(cx + bodyRx * 0.1, cy + bodyRy * 1.35);
  ctx.stroke();

  ctx.restore();
}

/** Rüstungs-Overlays für Panzerpelz & Boss: 3 Stufen (2 = heile). */
export function drawArmor(ctx: CanvasRenderingContext2D, w: number, h: number, level: 1 | 2): void {
  const cx = w * 0.5;
  const cy = h * 0.52;
  const rx = w * 0.26;
  const ry = h * 0.2;
  ctx.save();
  ctx.strokeStyle = '#3a4048';
  ctx.lineWidth = Math.max(1.4, w * 0.015);
  const plate = (y: number, hgt: number, alpha: number): void => {
    ctx.globalAlpha = alpha;
    const g = ctx.createLinearGradient(0, y - hgt / 2, 0, y + hgt / 2);
    g.addColorStop(0, '#aab4bf');
    g.addColorStop(1, '#6e7681');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, y, rx * (1 - (y - (cy - ry)) / (ry * 3)), hgt, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };
  plate(cy - ry * 0.75, ry * 0.62, level >= 2 ? 1 : 0.35);
  plate(cy + ry * 0.25, ry * 0.7, level >= 1 ? 1 : 0.35);
  // Risse
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#22262c';
  ctx.lineWidth = Math.max(1, w * 0.008);
  const cracks = level === 2 ? 1 : level === 1 ? 3 : 6;
  for (let i = 0; i < cracks; i++) {
    const x0 = cx + rx * (i / cracks - 0.4);
    ctx.beginPath();
    ctx.moveTo(x0, cy - ry * 0.5);
    ctx.lineTo(x0 + w * 0.03, cy - ry * 0.1);
    ctx.lineTo(x0 - w * 0.02, cy + ry * 0.4);
    ctx.stroke();
  }
  ctx.restore();
}
