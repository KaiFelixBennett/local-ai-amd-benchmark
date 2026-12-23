import type { SpawnSpec } from './types';

export interface PathPoint {
  x: number;
  y: number;
  depth: number;
  scale: number;
  angle: number;
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function evaluatePath(spec: SpawnSpec, age: number): PathPoint {
  let raw = clamp01(age / spec.duration);
  if (spec.path === 'stop' && raw > 0.34 && raw < 0.56)
    raw = 0.34 + Math.sin((raw - 0.34) * Math.PI * 4.5) * 0.012;
  const t = raw;
  let x = lerp(spec.x, spec.targetX, t);
  let y = lerp(spec.y, spec.targetY, t);
  const dx = spec.targetX - spec.x;
  const dy = spec.targetY - spec.y;
  const length = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / length;
  const ny = dx / length;
  let depth = spec.depth;
  let scale = spec.scale;

  switch (spec.path) {
    case 'bezier': {
      const u = 1 - t;
      x = u * u * spec.x + 2 * u * t * spec.controlX + t * t * spec.targetX;
      y = u * u * spec.y + 2 * u * t * spec.controlY + t * t * spec.targetY;
      break;
    }
    case 'sine': {
      const wave = Math.sin(t * Math.PI * 4 + spec.phase) * 72 * Math.sin(t * Math.PI);
      x += nx * wave;
      y += ny * wave;
      break;
    }
    case 'spiral': {
      const envelope = Math.sin(t * Math.PI);
      const wave = Math.cos(t * Math.PI * 6 + spec.phase) * 95 * envelope;
      x += nx * wave;
      y += ny * wave + Math.sin(t * Math.PI * 3) * 24 * envelope;
      break;
    }
    case 'dive': {
      const u = 1 - t;
      const controlY = Math.min(spec.y, spec.targetY) - 180;
      y = u * u * spec.y + 2 * u * t * controlY + t * t * spec.targetY;
      break;
    }
    case 'depth': {
      const wave = Math.sin(t * Math.PI * 3 + spec.phase);
      depth = clamp01(spec.depth + wave * 0.35);
      scale = spec.scale * (0.65 + depth * 0.55);
      y += Math.sin(t * Math.PI * 2) * 45;
      break;
    }
    case 'formation': {
      const wave = Math.sin(t * Math.PI * 5 + spec.phase) * 24;
      y += wave;
      x += Math.cos(t * Math.PI * 3 + spec.phase) * 12;
      break;
    }
    case 'stop':
    case 'linear':
    default: {
      if (spec.kind === 'swift') {
        const turn = Math.sin(t * Math.PI * 5 + spec.phase) * 42 * Math.sin(t * Math.PI);
        y += turn;
        x += nx * turn * 0.35;
      } else {
        y += Math.sin(t * Math.PI * 2 + spec.phase) * 10 * Math.sin(t * Math.PI);
      }
    }
  }

  const ahead = Math.min(1, t + 0.015);
  const angle = Math.atan2(
    lerp(spec.y, spec.targetY, ahead) - y,
    lerp(spec.x, spec.targetX, ahead) - x,
  );
  return { x, y, depth, scale, angle };
}
