/** Builds concrete PathSpecs from a target definition + seeded randomness. */

import { clamp, lerp } from '../core/math';
import { VIEW } from '../config/balance';
import type { PathKindId, ScreenEdge, TargetKindId } from '../core/types';
import type { Rng } from '../core/rng';
import { edgePoint, type PathSpec } from './flightPaths';

export interface PathRequest {
  kind: PathKindId;
  targetId: TargetKindId;
  rng: Rng;
  /** desired travel speed in px/s (already difficulty scaled) */
  speed: number;
  depthStart?: number;
  depthEnd?: number;
  /** force a horizontal entry side; otherwise chosen at random */
  preferFrom?: ScreenEdge;
  preferTo?: ScreenEdge;
  /** formation slot: 0 = leader */
  formationIndex?: number;
  formationGap?: number;
  windFactor?: number;
  /** shorter paths for fast species */
  durationScale?: number;
  allowHover?: boolean;
}

const HORIZONTAL: ScreenEdge[] = ['left', 'right'];
const VERTICAL: ScreenEdge[] = ['top', 'bottom'];

function opposite(edge: ScreenEdge): ScreenEdge {
  switch (edge) {
    case 'left':
      return 'right';
    case 'right':
      return 'left';
    case 'top':
      return 'bottom';
    default:
      return 'top';
  }
}

function pickEdges(rng: Rng, preferFrom?: ScreenEdge, preferTo?: ScreenEdge): [ScreenEdge, ScreenEdge] {
  const from = preferFrom ?? rng.pick([...HORIZONTAL, ...VERTICAL, ...HORIZONTAL]);
  const to = preferTo ?? opposite(from);
  return [from, to];
}

export function generatePath(request: PathRequest): PathSpec {
  const { rng, speed } = request;
  const [from, to] = pickEdges(rng, request.preferFrom, request.preferTo);
  const start = edgePoint(from, 1, rng.next());
  const end = edgePoint(to, -1, rng.next());
  const direction: 1 | -1 =
    from === 'left' || to === 'right' ? 1 : from === 'right' || to === 'left' ? -1 : from === 'top' ? 1 : -1;

  const straight = Math.hypot(end.x - start.x, end.y - start.y);
  const durationScale = request.durationScale ?? 1;
  const duration = Math.max(1.4, (straight / Math.max(40, speed)) * durationScale);

  const depthStart = clamp(request.depthStart ?? rng.float(0.15, 0.85), 0, 1);
  const depthEnd = clamp(request.depthEnd ?? clamp(depthStart + rng.float(-0.45, 0.45), 0, 1), 0, 1);

  const horizontalTravel = HORIZONTAL.includes(from) || HORIZONTAL.includes(to);
  const amplitude = horizontalTravel
    ? rng.float(30, 130) * rng.sign()
    : rng.float(40, 160) * rng.sign();

  const spec: PathSpec = {
    kind: request.kind,
    from,
    to,
    direction,
    x0: start.x,
    y0: start.y,
    x1: end.x,
    y1: end.y,
    cx1: 0,
    cy1: 0,
    cx2: 0,
    cy2: 0,
    amplitude,
    frequency: rng.float(1.1, 2.6),
    phase: rng.float(0, Math.PI * 2),
    spiralTurns: rng.float(1.4, 2.6),
    spiralRadius: rng.float(70, 150),
    spiralCx: lerp(start.x, end.x, 0.5),
    spiralCy: lerp(start.y, end.y, 0.5),
    hoverFraction:
      request.allowHover && rng.chance(0.35) ? rng.float(0.16, 0.32) : request.kind === 'hover' ? rng.float(0.3, 0.45) : 0,
    hoverX: lerp(start.x, end.x, 0.5),
    hoverY: lerp(start.y, end.y, 0.5),
    depthStart,
    depthEnd,
    depthWave: request.kind === 'depthSwell' ? rng.float(0.6, 1.1) : rng.chance(0.25) ? rng.float(0.3, 0.7) : 0,
    duration,
    windFactor: request.windFactor ?? (horizontalTravel ? rng.float(0.15, 0.55) : rng.float(0.05, 0.25)),
    wobble: rng.float(2, 12),
    wobbleSpeed: rng.float(1.6, 4.2),
    seedSalt: rng.int(0, 1_000_000),
  };

  switch (request.kind) {
    case 'bezier': {
      const inward = horizontalTravel
        ? { x: 0, y: rng.float(-160, 160) }
        : { x: rng.float(-220, 220), y: 0 };
      spec.cx1 = lerp(start.x, end.x, 0.3) + inward.x + rng.float(-90, 90);
      spec.cy1 = lerp(start.y, end.y, 0.3) + inward.y + rng.float(-120, 120);
      spec.cx2 = lerp(start.x, end.x, 0.7) - inward.x + rng.float(-90, 90);
      spec.cy2 = lerp(start.y, end.y, 0.7) - inward.y + rng.float(-120, 120);
      break;
    }
    case 'spiral': {
      spec.spiralCx = lerp(start.x, end.x, 0.5);
      spec.spiralCy = lerp(start.y, end.y, 0.5);
      break;
    }
    case 'dive': {
      spec.y1 = clamp(VIEW.bottom + 40, VIEW.top, VIEW.bottom + 200);
      spec.y0 = clamp(rng.float(VIEW.top - 80, VIEW.top + 160), VIEW.top - 120, VIEW.bottom);
      break;
    }
    case 'zigzag': {
      spec.frequency = rng.float(2.4, 4.4);
      spec.amplitude = amplitude * 0.8;
      break;
    }
    case 'hover': {
      spec.hoverFraction = Math.max(spec.hoverFraction, 0.28);
      break;
    }
    default:
      break;
  }

  return spec;
}

/** Offsets for formation members relative to the leader path. */
export function formationOffsets(
  count: number,
  rng: Rng,
  gap = 62,
): { dx: number; dy: number; delay: number }[] {
  const offsets: { dx: number; dy: number; delay: number }[] = [{ dx: 0, dy: 0, delay: 0 }];
  for (let i = 1; i < count; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const rank = Math.ceil(i / 2);
    offsets.push({
      dx: -rank * gap * rng.float(0.85, 1.15),
      dy: side * rank * gap * rng.float(0.6, 0.95),
      delay: i * rng.float(0.06, 0.14),
    });
  }
  return offsets;
}

/** Emergency path used when a target survives a shot and decides to flee. */
export function makeFleePath(
  x: number,
  y: number,
  currentAngle: number,
  rng: Rng,
  speed: number,
): PathSpec {
  const awayAngle = currentAngle + rng.float(-0.5, 0.5);
  const dist = 900;
  const spec = generatePath({
    kind: 'line',
    targetId: 'moorflatterer',
    rng,
    speed,
    preferFrom: x < VIEW.width / 2 ? 'left' : 'right',
  });
  spec.x0 = x;
  spec.y0 = y;
  spec.x1 = x + Math.cos(awayAngle) * dist;
  spec.y1 = y + Math.sin(awayAngle) * dist;
  spec.duration = dist / Math.max(60, speed);
  spec.wobble = rng.float(6, 16);
  spec.wobbleSpeed = rng.float(5, 9);
  spec.hoverFraction = 0;
  spec.depthWave = 0;
  return spec;
}

/** A short vertical hop for frogs / balloons etc. that pop up locally. */
export function makeLocalPath(x: number, y: number, rng: Rng, speed: number): PathSpec {
  const spec = generatePath({ kind: 'hover', targetId: 'bonusballon', rng, speed });
  spec.x0 = x;
  spec.y0 = y;
  spec.x1 = x + rng.float(-140, 140);
  spec.y1 = y - rng.float(40, 160);
  spec.duration = rng.float(4, 6.5);
  return spec;
}
