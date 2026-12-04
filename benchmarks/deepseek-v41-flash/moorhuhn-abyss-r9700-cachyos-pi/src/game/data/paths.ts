import type { Rng } from '../../core/rng';
import type { PathKind } from './targets';

export interface Point {
  x: number;
  y: number;
}

export interface FlightArea {
  width: number;
  height: number;
  /** horizontal inset from the screen edges where birds may enter/leave */
  margin: number;
}

export interface MotionSample {
  x: number;
  y: number;
  angle: number;
  depth: number;
  scale: number;
  speed: number;
}

export interface MotionConfig {
  kind: PathKind;
  entry: Point;
  exit: Point;
  speed: number;
  depth: number;
  amplitude: number;
  waves: number;
  hoverMs: number;
}

export interface Motion {
  config: MotionConfig;
  /** seconds for the whole flight */
  duration: number;
  sample(t: number): MotionSample;
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export type Edge = 'left' | 'right' | 'top' | 'bottom';

export function edgePoint(area: FlightArea, edge: Edge, along: number): Point {
  const x = area.margin + along * (area.width - area.margin * 2);
  const y = area.margin + along * (area.height - area.margin * 2);
  switch (edge) {
    case 'left':
      return { x: area.margin - 40, y };
    case 'right':
      return { x: area.width - area.margin + 40, y };
    case 'top':
      return { x, y: area.margin - 40 };
    case 'bottom':
      return { x, y: area.height - area.margin + 40 };
  }
}

/** Pick an entry edge and an exit edge that isn't identical, biased toward crossings. */
export function pickEdges(rng: Rng): { entry: Edge; exit: Edge } {
  const entry = rng.pick<Edge>(['left', 'right', 'top', 'bottom']);
  const opposite: Record<Edge, Edge[]> = {
    left: ['right', 'top', 'bottom'],
    right: ['left', 'top', 'bottom'],
    top: ['bottom', 'left', 'right'],
    bottom: ['top', 'left', 'right'],
  };
  const exit = rng.pick(opposite[entry]);
  return { entry, exit };
}

export function createMotion(
  kind: PathKind,
  rng: Rng,
  area: FlightArea,
  speed: number,
  depth: number,
): Motion {
  const edges = pickEdges(rng);
  const entry = edgePoint(area, edges.entry, rng.float(0.08, 0.92));
  const exit = edgePoint(area, edges.exit, rng.float(0.08, 0.92));
  const amplitude = rng.float(40, 110);
  const waves = rng.float(1.2, 2.6);

  const config: MotionConfig = {
    kind,
    entry,
    exit,
    speed,
    depth,
    amplitude,
    waves,
    hoverMs: rng.float(500, 1200),
  };

  return buildMotion(config, rng);
}

function buildMotion(config: MotionConfig, rng: Rng): Motion {
  const { entry, exit, kind } = config;
  const dx = exit.x - entry.x;
  const dy = exit.y - entry.y;
  const distance = Math.max(80, Math.hypot(dx, dy));
  const baseDuration = distance / Math.max(40, config.speed);

  const perpX = -dy / distance;
  const perpY = dx / distance;

  // control points for curved variants
  const curve = rng.float(-1, 1);
  const control1: Point = {
    x: lerp(entry.x, exit.x, 0.33) + perpX * distance * 0.18 * curve,
    y: lerp(entry.y, exit.y, 0.33) + perpY * distance * 0.18 * curve,
  };
  const control2: Point = {
    x: lerp(entry.x, exit.x, 0.66) - perpX * distance * 0.14 * curve,
    y: lerp(entry.y, exit.y, 0.66) - perpY * distance * 0.14 * curve,
  };

  const zigzagPoints: Point[] = [];
  if (kind === 'zigzag') {
    const segments = rng.int(3, 5);
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const side = i % 2 === 0 ? 1 : -1;
      const jitter = rng.float(0.25, 1) * 90 * side;
      zigzagPoints.push({
        x: lerp(entry.x, exit.x, t) + perpX * jitter,
        y: lerp(entry.y, exit.y, t) + perpY * jitter,
      });
    }
  }

  const spiralDir = rng.chance(0.5) ? 1 : -1;
  const spiralRadius = rng.float(70, 130);

  let duration = baseDuration;
  if (kind === 'hover') duration += config.hoverMs / 1000;
  if (kind === 'spiral') duration = Math.max(baseDuration * 1.1, 2.4);
  if (kind === 'depth') duration = Math.max(baseDuration * 1.15, 2);

  const cubic = (p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point => {
    const u = 1 - t;
    return {
      x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
      y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
    };
  };

  const baseSample = (t: number): { x: number; y: number; depth: number; speedMul: number } => {
    switch (kind) {
      case 'linear':
      case 'formation':
        return {
          x: lerp(entry.x, exit.x, t),
          y: lerp(entry.y, exit.y, t),
          depth: config.depth,
          speedMul: 1,
        };
      case 'bezier': {
        const point = cubic(entry, control1, control2, exit, t);
        return { x: point.x, y: point.y, depth: config.depth, speedMul: 1 };
      }
      case 'sine': {
        const wave = Math.sin(t * Math.PI * 2 * config.waves) * config.amplitude;
        return {
          x: lerp(entry.x, exit.x, t) + perpX * wave,
          y: lerp(entry.y, exit.y, t) + perpY * wave,
          depth: config.depth,
          speedMul: 1 + Math.abs(Math.cos(t * Math.PI * 2 * config.waves)) * 0.12,
        };
      }
      case 'spiral': {
        const turns = 2.6;
        const radius = spiralRadius * (1 - t * 0.35);
        const angle = t * Math.PI * 2 * turns * spiralDir;
        return {
          x: lerp(entry.x, exit.x, t) + Math.cos(angle) * radius,
          y: lerp(entry.y, exit.y, t) + Math.sin(angle) * radius,
          depth: config.depth,
          speedMul: 1,
        };
      }
      case 'dive': {
        const mid = cubic(
          entry,
          { x: entry.x + dx * 0.15, y: entry.y - 220 },
          { x: exit.x - dx * 0.1, y: exit.y + 260 },
          exit,
          t,
        );
        return { x: mid.x, y: mid.y, depth: config.depth, speedMul: 1.1 };
      }
      case 'zigzag': {
        const segments = zigzagPoints.length - 1;
        const raw = t * segments;
        const index = Math.min(segments - 1, Math.floor(raw));
        const local = raw - index;
        const a = zigzagPoints[index]!;
        const b = zigzagPoints[index + 1]!;
        return {
          x: lerp(a.x, b.x, local),
          y: lerp(a.y, b.y, local),
          depth: config.depth,
          speedMul: 1 + Math.abs(local - 0.5) * 0.5,
        };
      }
      case 'hover': {
        const flight = Math.min(1, t / 0.82);
        const point = cubic(entry, control1, control2, exit, flight);
        const bob = t > 0.35 && t < 0.82 ? Math.sin(t * Math.PI * 12) * 18 : 0;
        return { x: point.x, y: point.y + bob, depth: config.depth, speedMul: t > 0.35 && t < 0.82 ? 0.35 : 1 };
      }
      case 'flee': {
        const fleeT = Math.max(0, (t - 0.35) / 0.65);
        const side = rng.chance(0.5) ? 1 : -1;
        return {
          x: lerp(entry.x, exit.x, t) + perpX * fleeT * fleeT * 340 * side,
          y: lerp(entry.y, exit.y, t) + perpY * fleeT * fleeT * 340 * side,
          depth: config.depth,
          speedMul: 1 + fleeT * 1.4,
        };
      }
      case 'depth': {
        const depthOsc = 0.5 + Math.sin(t * Math.PI * 2) * 0.45;
        return {
          x: lerp(entry.x, exit.x, t),
          y: lerp(entry.y, exit.y, t) + Math.sin(t * Math.PI * 3) * 40,
          depth: depthOsc,
          speedMul: 0.85 + depthOsc * 0.35,
        };
      }
      default:
        return { x: lerp(entry.x, exit.x, t), y: lerp(entry.y, exit.y, t), depth: config.depth, speedMul: 1 };
    }
  };

  const sample = (t: number): MotionSample => {
    const clamped = Math.min(1, Math.max(0, t));
    const base = baseSample(clamped);
    const ahead = baseSample(Math.min(1, clamped + 0.012));
    const behind = baseSample(Math.max(0, clamped - 0.012));
    const angle = Math.atan2(ahead.y - behind.y, ahead.x - behind.x);
    const speed = config.speed * base.speedMul;
    const depthScale = kind === 'depth' ? 0.72 + base.depth * 0.55 : 1;
    return {
      x: base.x,
      y: base.y,
      angle,
      depth: base.depth,
      scale: depthScale,
      speed,
    };
  };

  return { config, duration, sample };
}

/**
 * Deterministic entry/exit selection used by the spawn director. Exposed separately so
 * tests can assert edge coverage without building a Phaser scene.
 */
export function edgeCoverage(rng: Rng, count = 400): Record<Edge, number> {
  const result: Record<Edge, number> = { left: 0, right: 0, top: 0, bottom: 0 };
  for (let i = 0; i < count; i++) {
    result[rng.pick<Edge>(['left', 'right', 'top', 'bottom'])] += 1;
  }
  return result;
}
