/**
 * Parametric flight paths. A PathSpec is plain data generated once at spawn time
 * (deterministically from the seed); sampling is allocation free.
 */
import type { PathKind } from '../types';
import { bezier3, clamp01, easeInOutSine, lerp } from '../core/math';

export interface PathStop {
  /** Travel progress (0..1) where the stop happens. */
  at: number;
  duration: number;
}

export interface PathSpec {
  kind: PathKind;
  /** Travel time in seconds, excluding stops. */
  travelSec: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  c1x: number;
  c1y: number;
  c2x: number;
  c2y: number;
  depth0: number;
  depth1: number;
  amp: number;
  freq: number;
  phase: number;
  depthAmp: number;
  stops: PathStop[];
  /** Waypoints for zigzag/blink/hop paths (flattened x,y pairs). */
  points: number[];
  /** Formation offset applied after sampling. */
  offsetX: number;
  offsetY: number;
}

export interface SamplePoint {
  x: number;
  y: number;
  depth: number;
  /** Visibility factor 0..1 (blink paths). */
  alpha: number;
  /** Currently paused in the air. */
  stopped: boolean;
  /** Currently sitting on the ground (hop). */
  grounded: boolean;
  /** Progress of travel 0..1. */
  u: number;
}

export function createSamplePoint(): SamplePoint {
  return { x: 0, y: 0, depth: 0, alpha: 1, stopped: false, grounded: false, u: 0 };
}

export function blankPath(kind: PathKind): PathSpec {
  return {
    kind,
    travelSec: 1,
    x0: 0,
    y0: 0,
    x1: 0,
    y1: 0,
    c1x: 0,
    c1y: 0,
    c2x: 0,
    c2y: 0,
    depth0: 0.3,
    depth1: 0.3,
    amp: 0,
    freq: 0,
    phase: 0,
    depthAmp: 0,
    stops: [],
    points: [],
    offsetX: 0,
    offsetY: 0,
  };
}

/** Total lifetime of a path including stops. */
export function pathDuration(spec: PathSpec): number {
  let total = spec.travelSec;
  for (const s of spec.stops) total += s.duration;
  return total;
}

/**
 * Convert elapsed seconds into travel progress, honouring stops.
 * Writes `stopped` into out and returns u.
 */
function travelProgress(spec: PathSpec, t: number, out: SamplePoint): number {
  let remaining = t;
  let travelled = 0; // seconds of travel consumed
  out.stopped = false;
  for (const stop of spec.stops) {
    const stopTravel = stop.at * spec.travelSec;
    const needed = stopTravel - travelled;
    if (remaining <= needed) {
      return clamp01((travelled + remaining) / spec.travelSec);
    }
    remaining -= needed;
    travelled = stopTravel;
    if (remaining <= stop.duration) {
      out.stopped = true;
      return clamp01(travelled / spec.travelSec);
    }
    remaining -= stop.duration;
  }
  return clamp01((travelled + remaining) / spec.travelSec);
}

function polyline(points: readonly number[], u: number, out: SamplePoint): void {
  const segments = points.length / 2 - 1;
  if (segments <= 0) return;
  const f = u * segments;
  const i = Math.min(segments - 1, Math.floor(f));
  const local = f - i;
  out.x = lerp(points[i * 2]!, points[(i + 1) * 2]!, local);
  out.y = lerp(points[i * 2 + 1]!, points[(i + 1) * 2 + 1]!, local);
}

/**
 * Sample the path at `t` seconds after spawn. Returns false once the path is finished.
 */
export function samplePath(spec: PathSpec, t: number, out: SamplePoint): boolean {
  const u = travelProgress(spec, t, out);
  out.u = u;
  out.alpha = 1;
  out.grounded = false;
  out.depth = lerp(spec.depth0, spec.depth1, u);
  const TAU = Math.PI * 2;

  switch (spec.kind) {
    case 'linear':
    case 'wind': {
      out.x = lerp(spec.x0, spec.x1, u);
      out.y = lerp(spec.y0, spec.y1, u) + spec.amp * Math.sin(TAU * spec.freq * u + spec.phase);
      break;
    }
    case 'bezier':
    case 'hover':
    case 'dive': {
      out.x = bezier3(spec.x0, spec.c1x, spec.c2x, spec.x1, u);
      out.y = bezier3(spec.y0, spec.c1y, spec.c2y, spec.y1, u);
      if (out.stopped) out.y += Math.sin(t * 6) * 6;
      break;
    }
    case 'sine': {
      out.x = lerp(spec.x0, spec.x1, u);
      out.y = lerp(spec.y0, spec.y1, u) + spec.amp * Math.sin(TAU * spec.freq * u + spec.phase);
      break;
    }
    case 'spiral': {
      const theta = TAU * spec.freq * u + spec.phase;
      const r = spec.amp * (0.6 + 0.4 * Math.sin(u * Math.PI));
      out.x = lerp(spec.x0, spec.x1, u) + Math.cos(theta) * r;
      out.y = lerp(spec.y0, spec.y1, u) + Math.sin(theta) * r * 0.8;
      break;
    }
    case 'loop': {
      // Prolate cycloid: loops appear where amp * angular speed exceeds travel speed.
      const theta = TAU * spec.freq * u + spec.phase;
      const dir = spec.x1 >= spec.x0 ? 1 : -1;
      out.x = lerp(spec.x0, spec.x1, u) - dir * spec.amp * Math.sin(theta);
      out.y = lerp(spec.y0, spec.y1, u) - spec.amp * Math.cos(theta) + spec.amp;
      break;
    }
    case 'zigzag': {
      polyline(spec.points, u, out);
      break;
    }
    case 'depthSwing': {
      out.x = lerp(spec.x0, spec.x1, u);
      out.y = lerp(spec.y0, spec.y1, u) + spec.amp * Math.sin(TAU * spec.freq * u + spec.phase);
      const swing = Math.sin(TAU * 1.2 * u + spec.phase);
      out.depth = clamp01(0.5 + spec.depthAmp * swing);
      break;
    }
    case 'hop': {
      // points: ground waypoints; each segment is a parabolic hop, last one flies off.
      const segments = spec.points.length / 2 - 1;
      const f = u * segments;
      const i = Math.min(segments - 1, Math.floor(f));
      const local = f - i;
      const ax = spec.points[i * 2]!;
      const ay = spec.points[i * 2 + 1]!;
      const bx = spec.points[(i + 1) * 2]!;
      const by = spec.points[(i + 1) * 2 + 1]!;
      const isLast = i === segments - 1;
      // Sit for the first 35% of each hop segment (except the last flight segment).
      if (!isLast && local < 0.35) {
        out.x = ax;
        out.y = ay;
        out.grounded = true;
      } else {
        const k = isLast ? local : (local - 0.35) / 0.65;
        out.x = lerp(ax, bx, k);
        out.y = isLast ? lerp(ay, by, easeInOutSine(k)) : lerp(ay, by, k) - Math.sin(k * Math.PI) * spec.amp;
      }
      break;
    }
    case 'blink': {
      // Dwell at each waypoint, fade out, reappear at the next one.
      const count = spec.points.length / 2;
      const f = u * count;
      const i = Math.min(count - 1, Math.floor(f));
      const local = f - i;
      out.x = spec.points[i * 2]! + Math.sin(t * 2.1 + i) * 18;
      out.y = spec.points[i * 2 + 1]! + Math.cos(t * 1.7 + i) * 12;
      const fadeIn = clamp01(local / 0.12);
      const fadeOut = clamp01((1 - local) / 0.12);
      out.alpha = Math.min(fadeIn, fadeOut);
      break;
    }
    case 'float': {
      out.x = lerp(spec.x0, spec.x1, u) + spec.amp * Math.sin(TAU * spec.freq * u + spec.phase);
      out.y = lerp(spec.y0, spec.y1, u) + spec.amp * 0.35 * Math.cos(TAU * spec.freq * 0.7 * u + spec.phase);
      break;
    }
  }

  out.x += spec.offsetX;
  out.y += spec.offsetY;
  return t < pathDuration(spec);
}
