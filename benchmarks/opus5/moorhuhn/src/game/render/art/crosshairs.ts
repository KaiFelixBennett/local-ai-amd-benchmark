/**
 * Procedural crosshair designs. Drawn white with a dark outline so they can be
 * tinted to any colour and stay readable on bright and dark backgrounds.
 */
import type { CrosshairStyle } from '../../../progression/cosmetics';
import type { Ctx2D } from './contracts';

export const CROSSHAIR_SIZE = 128;

function strokeBoth(ctx: Ctx2D, path: () => void, width: number): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  path();
  ctx.strokeStyle = 'rgba(20, 14, 10, 0.9)';
  ctx.lineWidth = width + 4;
  ctx.stroke();
  ctx.beginPath();
  path();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = width;
  ctx.stroke();
}

function dot(ctx: Ctx2D, r: number): void {
  ctx.beginPath();
  ctx.arc(0, 0, r + 2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20, 14, 10, 0.9)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
}

function star(ctx: Ctx2D, spikes: number, outer: number, inner: number, rotation = -Math.PI / 2): void {
  for (let i = 0; i <= spikes * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = rotation + (i * Math.PI) / spikes;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/** Draw the crosshair centred at (0,0) of a CROSSHAIR_SIZE square. */
export function paintCrosshair(ctx: Ctx2D, style: CrosshairStyle): void {
  ctx.save();
  switch (style) {
    case 'classic': {
      strokeBoth(ctx, () => ctx.arc(0, 0, 30, 0, Math.PI * 2), 4);
      strokeBoth(
        ctx,
        () => {
          ctx.moveTo(-50, 0);
          ctx.lineTo(-16, 0);
          ctx.moveTo(16, 0);
          ctx.lineTo(50, 0);
          ctx.moveTo(0, -50);
          ctx.lineTo(0, -16);
          ctx.moveTo(0, 16);
          ctx.lineTo(0, 50);
        },
        4,
      );
      dot(ctx, 3);
      break;
    }
    case 'dot': {
      strokeBoth(ctx, () => ctx.arc(0, 0, 14, 0, Math.PI * 2), 3);
      dot(ctx, 4);
      break;
    }
    case 'bracket': {
      strokeBoth(
        ctx,
        () => {
          const s = 34;
          const l = 16;
          for (const [sx, sy] of [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ] as const) {
            ctx.moveTo(sx * s, sy * (s - l));
            ctx.lineTo(sx * s, sy * s);
            ctx.lineTo(sx * (s - l), sy * s);
          }
        },
        5,
      );
      dot(ctx, 3);
      break;
    }
    case 'star': {
      strokeBoth(ctx, () => star(ctx, 4, 44, 12, 0), 3);
      dot(ctx, 3);
      break;
    }
    case 'feather': {
      strokeBoth(
        ctx,
        () => {
          for (let i = 0; i < 3; i++) {
            const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
            const cx = Math.cos(a);
            const cy = Math.sin(a);
            const px = -cy;
            const py = cx;
            ctx.moveTo(cx * 14, cy * 14);
            ctx.quadraticCurveTo(cx * 30 + px * 12, cy * 30 + py * 12, cx * 48, cy * 48);
            ctx.quadraticCurveTo(cx * 30 - px * 12, cy * 30 - py * 12, cx * 14, cy * 14);
          }
        },
        3,
      );
      strokeBoth(ctx, () => ctx.arc(0, 0, 24, 0, Math.PI * 2), 2);
      dot(ctx, 3);
      break;
    }
    case 'ring': {
      strokeBoth(ctx, () => ctx.arc(0, 0, 40, 0, Math.PI * 2), 3);
      strokeBoth(ctx, () => ctx.arc(0, 0, 20, 0, Math.PI * 2), 3);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        strokeBoth(
          ctx,
          () => {
            ctx.moveTo(Math.cos(a) * 44, Math.sin(a) * 44);
            ctx.lineTo(Math.cos(a) * 52, Math.sin(a) * 52);
          },
          3,
        );
      }
      dot(ctx, 2.5);
      break;
    }
    case 'diamond': {
      strokeBoth(
        ctx,
        () => {
          ctx.moveTo(0, -40);
          ctx.lineTo(40, 0);
          ctx.lineTo(0, 40);
          ctx.lineTo(-40, 0);
          ctx.closePath();
        },
        4,
      );
      strokeBoth(
        ctx,
        () => {
          ctx.moveTo(0, -56);
          ctx.lineTo(0, -46);
          ctx.moveTo(0, 46);
          ctx.lineTo(0, 56);
          ctx.moveTo(-56, 0);
          ctx.lineTo(-46, 0);
          ctx.moveTo(46, 0);
          ctx.lineTo(56, 0);
        },
        4,
      );
      dot(ctx, 3);
      break;
    }
    case 'moon': {
      strokeBoth(
        ctx,
        () => {
          ctx.arc(0, 0, 38, Math.PI * 0.35, Math.PI * 1.65);
          ctx.arc(14, 0, 30, Math.PI * 1.55, Math.PI * 0.45, true);
          ctx.closePath();
        },
        3,
      );
      strokeBoth(
        ctx,
        () => {
          ctx.moveTo(-56, 0);
          ctx.lineTo(-44, 0);
          ctx.moveTo(44, 0);
          ctx.lineTo(56, 0);
        },
        3,
      );
      dot(ctx, 3);
      break;
    }
  }
  ctx.restore();
}

/** Circular reload progress ring (drawn in code each frame instead). Hit marker cross. */
export function paintHitMarker(ctx: Ctx2D): void {
  strokeBoth(
    ctx,
    () => {
      for (const [sx, sy] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const) {
        ctx.moveTo(sx * 14, sy * 14);
        ctx.lineTo(sx * 30, sy * 30);
      }
    },
    5,
  );
}
