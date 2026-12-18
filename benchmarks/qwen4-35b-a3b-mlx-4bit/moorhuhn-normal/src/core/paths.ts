/**
 * Data-driven flight paths.
 *
 * A `FlightPath` is a pure parametric curve: given a progress value `t` in
 * [0, 1] it returns a world position and a depth value. The spawn director
 * picks a path kind + parameters (from config and the seeded RNG), the bird
 * entity simply advances `t` according to its speed and samples the path.
 *
 * Supported kinds (see spec "Bewegungs- und Spawn-System"):
 * line, bezier, sine/wave, spiral, dive, direction changes (via multi-segment
 * bezier), hovering in mid-air, flee movements, formation flight, foreground/
 * background (depth) sweeps, entry/exit at all screen edges (handled by the
 * spawner when it builds start/end points).
 */

import type { PathKind, Vec2 } from './types';

export interface PathParams {
  start: Vec2;
  end: Vec2;
  /** Bezier control points (cubic). For 'sine'/'line' kinds these shape the baseline. */
  controls?: Vec2[];
  /** Perpendicular offset amplitude in px (sine/wave kinds). */
  amplitude?: number;
  /** Number of wave cycles along the path (sine kind). */
  frequency?: number;
  /** Number of full turns (spiral kind). */
  turns?: number;
  /** Spiral center radius in px (spiral kind). */
  radius?: number;
  /** Spiral center (spiral kind); defaults to path midpoint. */
  center?: Vec2;
  /** Progress value [0..1] where a hovering path pauses (hover kind). */
  hoverAt?: number;
  /** Fraction of the path spent hovering (hover kind). */
  hoverSpan?: number;
  /** Depth at t=0 (0 = far/background, 1 = near/foreground). */
  depthStart?: number;
  /** Depth at t=1. */
  depthEnd?: number;
  /** Formation slot offset relative to the leader (formation kind). */
  offset?: Vec2;
  /** Easing applied to t before sampling. */
  ease?: EaseName;
}

export type EaseName = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'dive';

export interface PathSample {
  x: number;
  y: number;
  depth: number;
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

function ease(t: number, name: EaseName | undefined): number {
  switch (name) {
    case 'easeIn':
      return t * t;
    case 'easeOut':
      return 1 - (1 - t) * (1 - t);
    case 'easeInOut':
      return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    case 'dive':
      // Slow start, accelerating fall — used for dive-bomb paths.
      return Math.pow(t, 2.2);
    case 'linear':
    default:
      return t;
  }
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function cubicBezier(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, t: number): Vec2 {
  const mt = 1 - t;
  const a = mt * mt * mt;
  const b = 3 * mt * mt * t;
  const c = 3 * mt * t * t;
  const d = t * t * t;
  return {
    x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
  };
}

export class FlightPath {
  readonly kind: PathKind;
  readonly params: PathParams;

  constructor(kind: PathKind, params: PathParams) {
    this.kind = kind;
    this.params = params;
  }

  /** Sample the path at progress t (automatically clamped to [0,1]). */
  sample(rawT: number): PathSample {
    const t = clamp01(rawT);
    const et = ease(t, this.params.ease);
    const p = this.params;
    const depth = lerp(p.depthStart ?? 0.5, p.depthEnd ?? 0.5, t);

    switch (this.kind) {
      case 'line': {
        const base = this.baseline(et);
        return { x: base.x, y: base.y, depth };
      }
      case 'bezier':
      case 'dive': {
        const base = this.baseline(et);
        return { x: base.x, y: base.y, depth };
      }
      case 'sine': {
        const base = this.baseline(et);
        const dir = this.perpendicular(et);
        const env = Math.sin(Math.PI * clamp01(et)); // ramp in/out at the edges
        const amp = (p.amplitude ?? 40) * env;
        const off = Math.sin(et * Math.PI * 2 * (p.frequency ?? 2)) * amp;
        return { x: base.x + dir.x * off, y: base.y + dir.y * off, depth };
      }
      case 'spiral': {
        const center = p.center ?? {
          x: (p.start.x + p.end.x) / 2,
          y: (p.start.y + p.end.y) / 2,
        };
        const turns = p.turns ?? 2;
        const r0 = p.radius ?? 120;
        const angle = et * turns * Math.PI * 2;
        const r = r0 * (1 - 0.45 * et);
        return {
          x: center.x + Math.cos(angle) * r,
          y: center.y + Math.sin(angle) * r * 0.62,
          depth,
        };
      }
      case 'hover': {
        const at = p.hoverAt ?? 0.5;
        const span = p.hoverSpan ?? 0.25;
        const half = span / 2;
        let mapped: number;
        if (et < at - half) {
          mapped = (et / (at - half)) * at * 0.5;
        } else if (et <= at + half) {
          mapped = at * 0.5 + Math.sin((et - at + half) * (Math.PI / span)) * 0.008;
        } else {
          mapped = at * 0.5 + ((et - (at + half)) / (1 - (at + half))) * (1 - at * 0.5);
        }
        const base = this.baseline(clamp01(mapped));
        return { x: base.x, y: base.y, depth };
      }
      case 'flee': {
        // Flee = fast straight burst with a slight upward arc.
        const base = this.baseline(et);
        const lift = Math.sin(Math.PI * et) * (p.amplitude ?? 30);
        return { x: base.x, y: base.y - lift, depth };
      }
      case 'formation': {
        const leader = this.baseline(et);
        const off = p.offset ?? { x: 0, y: 0 };
        return { x: leader.x + off.x, y: leader.y + off.y, depth };
      }
      case 'depth_sweep': {
        const base = this.baseline(et);
        return { x: base.x, y: base.y, depth };
      }
      default: {
        const base = this.baseline(et);
        return { x: base.x, y: base.y, depth };
      }
    }
  }

  /** Baseline curve: cubic bezier through start/controls/end. */
  private baseline(t: number): Vec2 {
    const p = this.params;
    const c = p.controls ?? [];
    const p1 = c[0] ?? { x: lerp(p.start.x, p.end.x, 0.33), y: lerp(p.start.y, p.end.y, 0.33) };
    const p2 = c[1] ?? { x: lerp(p.start.x, p.end.x, 0.66), y: lerp(p.start.y, p.end.y, 0.66) };
    return cubicBezier(p.start, p1, p2, p.end, t);
  }

  /** Unit vector perpendicular to the baseline direction at t. */
  private perpendicular(t: number): Vec2 {
    const a = this.baseline(Math.max(0, t - 0.01));
    const b = this.baseline(Math.min(1, t + 0.01));
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: -dy / len, y: dx / len };
  }

  /**
   * Approximate arc length in px (sampled). Used to convert a desired speed
   * (px/s) into a duration for the whole path.
   */
  estimateLength(): number {
    const steps = 16;
    let len = 0;
    let prev = this.sample(0);
    for (let i = 1; i <= steps; i++) {
      const cur = this.sample(i / steps);
      len += Math.hypot(cur.x - prev.x, cur.y - prev.y);
      prev = cur;
    }
    return len;
  }

  /** Duration in ms to traverse the path at the given speed (px/s). */
  durationAtSpeed(speedPxPerSec: number): number {
    const speed = Math.max(1, speedPxPerSec);
    return (this.estimateLength() / speed) * 1000;
  }
}

export type Edge = 'left' | 'right' | 'top' | 'bottom';

/** Build a start point just outside the given screen edge. */
export function edgePoint(edge: Edge, along: number, width: number, height: number, margin = 90): Vec2 {
  switch (edge) {
    case 'left':
      return { x: -margin, y: along * height };
    case 'right':
      return { x: width + margin, y: along * height };
    case 'top':
      return { x: along * width, y: -margin };
    case 'bottom':
    default:
      return { x: along * width, y: height + margin };
  }
}