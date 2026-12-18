import type { Rng } from '../rng/seeded-rng';
import type { PathKind, TargetDefinition } from './definitions';

export interface Bounds {
  width: number;
  height: number;
  /** Inset kept free of path samples. */
  margin: number;
}

export interface PathPoint {
  x: number;
  y: number;
}

export interface Path {
  /** Position at progress p ∈ [0, 1]. */
  sample(progress: number): PathPoint;
  /** Approximated polyline length in px (for speed → progress mapping). */
  readonly length: number;
}

export type EntryEdge = 'left' | 'right' | 'top' | 'bottom';

export const ENTRY_EDGES: readonly EntryEdge[] = ['left', 'right', 'top', 'bottom'];

interface Point2 {
  x: number;
  y: number;
}

function edgePoint(edge: EntryEdge, bounds: Bounds, rng: Rng): Point2 {
  const { width, height, margin } = bounds;
  const t = rng.range(0.2, 0.8);
  switch (edge) {
    case 'left':
      return { x: margin, y: margin + (height - 2 * margin) * t };
    case 'right':
      return { x: width - margin, y: margin + (height - 2 * margin) * t };
    case 'top':
      return { x: margin + (width - 2 * margin) * t, y: margin };
    case 'bottom':
      return { x: margin + (width - 2 * margin) * t, y: height - margin };
  }
}

function oppositeEdge(edge: EntryEdge): EntryEdge {
  switch (edge) {
    case 'left':
      return 'right';
    case 'right':
      return 'left';
    case 'top':
      return 'bottom';
    case 'bottom':
      return 'top';
  }
}

function clampToBounds(p: Point2, bounds: Bounds): Point2 {
  const { width, height, margin } = bounds;
  return {
    x: Math.min(Math.max(p.x, margin), width - margin),
    y: Math.min(Math.max(p.y, margin), height - margin),
  };
}

function polylineLength(points: readonly Point2[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1] as Point2;
    const b = points[i] as Point2;
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return total;
}

/**
 * Builds a parametric flight path. Progress is linear in travel distance;
 * hover paths remap progress to stall mid-flight.
 */
export function buildPath(kind: PathKind, rng: Rng, bounds: Bounds, entryEdge?: EntryEdge): Path {
  const edge = entryEdge ?? defaultEdgeFor(kind, rng);
  const start = edgePoint(edge, bounds, rng);
  const end =
    kind === 'spiral' || kind === 'hover'
      ? edgePoint(rng.pick(['left', 'right', 'top', 'bottom'] as const), bounds, rng)
      : edgePoint(oppositeEdge(edge), bounds, rng);

  const waypoints = buildWaypoints(kind, rng, bounds, start, end);
  const sampler = samplerFor(kind, rng, waypoints);
  return {
    sample: (progress: number) => {
      const p = Math.min(Math.max(progress, 0), 1);
      return clampToBounds(sampler(hoverRemap(kind, p)), bounds);
    },
    get length() {
      return polylineLength(waypoints);
    },
  };
}

function defaultEdgeFor(kind: PathKind, rng: Rng): EntryEdge {
  if (kind === 'dive') return 'top';
  return rng.pick(ENTRY_EDGES);
}

function buildWaypoints(kind: PathKind, rng: Rng, bounds: Bounds, start: Point2, end: Point2): Point2[] {
  const { width, height, margin } = bounds;
  const inner = () => ({
    x: rng.range(margin, width - margin),
    y: rng.range(margin, height - margin),
  });
  switch (kind) {
    case 'line':
      return [start, end];
    case 'zigzag': {
      const points: Point2[] = [start];
      const legs = rng.int(3, 5);
      for (let i = 0; i < legs; i += 1) points.push(inner());
      points.push(end);
      return points;
    }
    case 'bezier': {
      const c1 = inner();
      const c2 = inner();
      return [start, c1, c2, end];
    }
    case 'dive': {
      const mid = { x: (start.x + end.x) / 2 + rng.range(-120, 120), y: start.y + (end.y - start.y) * 0.35 };
      return [start, mid, end];
    }
    case 'sine':
    case 'spiral':
    case 'hover':
    default:
      return [start, end];
  }
}

function samplerFor(kind: PathKind, rng: Rng, waypoints: readonly Point2[]): (p: number) => Point2 {
  const start = waypoints[0] as Point2;
  const end = waypoints[waypoints.length - 1] as Point2;
  switch (kind) {
    case 'line':
      return (p) => lerpPoint(start, end, p);
    case 'zigzag':
      return (p) => samplePolyline(waypoints, p);
    case 'bezier': {
      const [a, c1, c2, b] = waypoints as [Point2, Point2, Point2, Point2];
      return (p) => cubicBezier(a, c1, c2, b, p);
    }
    case 'dive': {
      const [a, c, b] = waypoints as [Point2, Point2, Point2];
      return (p) => {
        const eased = p * p * (3 - 2 * p); // smoothstep: accelerates into the dive
        return quadBezier(a, c, b, eased);
      };
    }
    case 'sine': {
      const amplitude = rng.range(30, 90);
      const frequency = rng.range(2, 5);
      const phase = rng.range(0, Math.PI * 2);
      const dir = normalize(end.x - start.x, end.y - start.y);
      const normal = { x: -dir.y, y: dir.x };
      return (p) => {
        const base = lerpPoint(start, end, p);
        const wave = Math.sin(phase + p * frequency * Math.PI * 2) * amplitude;
        return { x: base.x + normal.x * wave, y: base.y + normal.y * wave };
      };
    }
    case 'spiral': {
      const center = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
      const radius = rng.range(40, 90);
      const turns = rng.range(1.5, 3);
      const angle0 = Math.atan2(start.y - center.y, start.x - center.x);
      return (p) => {
        const angle = angle0 + p * turns * Math.PI * 2;
        const r = radius * (0.4 + 0.6 * p);
        return { x: center.x + Math.cos(angle) * r, y: center.y + Math.sin(angle) * r * 0.7 };
      };
    }
    case 'hover':
    default:
      return (p) => lerpPoint(start, end, p);
  }
}

/** Hover paths stall mid-flight: progress pauses around the midpoint. */
function hoverRemap(kind: PathKind, p: number): number {
  if (kind !== 'hover') return p;
  if (p < 0.4) return (p / 0.4) * 0.45;
  if (p < 0.6) return 0.45;
  return 0.45 + ((p - 0.6) / 0.4) * 0.55;
}

function lerpPoint(a: Point2, b: Point2, t: number): Point2 {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function normalize(dx: number, dy: number): Point2 {
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

function samplePolyline(points: readonly Point2[], p: number): Point2 {
  const total = polylineLength(points);
  let target = p * total;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1] as Point2;
    const b = points[i] as Point2;
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (target <= seg || i === points.length - 1) {
      const t = seg === 0 ? 0 : Math.min(target / seg, 1);
      return lerpPoint(a, b, t);
    }
    target -= seg;
  }
  return points[points.length - 1] as Point2;
}

function cubicBezier(a: Point2, c1: Point2, c2: Point2, b: Point2, t: number): Point2 {
  const u = 1 - t;
  return {
    x: u * u * u * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * b.x,
    y: u * u * u * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * b.y,
  };
}

function quadBezier(a: Point2, c: Point2, b: Point2, t: number): Point2 {
  const u = 1 - t;
  return {
    x: u * u * a.x + 2 * u * t * c.x + t * t * b.x,
    y: u * u * a.y + 2 * u * t * c.y + t * t * b.y,
  };
}

/** Depth (foreground/background) scale track over progress. */
export function buildDepthTrack(rng: Rng, def: TargetDefinition): (progress: number) => number {
  const { min, max } = def.depth;
  if (max - min < 0.3) return () => (min + max) / 2;
  const oscillate = def.id === 'kurvensegler' || rng.chance(0.4);
  if (oscillate) {
    const frequency = rng.range(0.8, 1.8);
    const phase = rng.range(0, Math.PI * 2);
    const mid = (min + max) / 2;
    const amp = (max - min) / 2;
    return (p) => mid + Math.sin(phase + p * frequency * Math.PI * 2) * amp;
  }
  return (p) => min + (max - min) * p;
}

/** Lateral offsets for formation flight; all members share one path. */
export function formationOffsets(rng: Rng, size: number): { dx: number; dy: number }[] {
  const offsets: { dx: number; dy: number }[] = [];
  for (let i = 0; i < size; i += 1) {
    const rank = Math.ceil(i / 2);
    const side = i % 2 === 0 ? 1 : -1;
    offsets.push({
      dx: i === 0 ? 0 : side * rank * rng.range(24, 44),
      dy: i === 0 ? 0 : rng.range(-24, 24),
    });
  }
  return offsets;
}