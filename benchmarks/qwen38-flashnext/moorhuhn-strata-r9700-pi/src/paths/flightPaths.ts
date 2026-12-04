/**
 * Flight path maths — pure, deterministic and unit testable.
 * A PathSpec fully describes a target trajectory; samplePath() evaluates it.
 */

import { clamp01, easeInOutCubic, lerp, TAU } from '../core/math';
import type { PathKindId, ScreenEdge } from '../core/types';
import { VIEW } from '../config/balance';

export interface PathSpec {
  kind: PathKindId;
  from: ScreenEdge;
  to: ScreenEdge;
  /** direction of travel along the primary axis: +1 = left→right / top→bottom */
  direction: 1 | -1;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  cx1: number;
  cy1: number;
  cx2: number;
  cy2: number;
  amplitude: number;
  frequency: number;
  phase: number;
  /** spiral */
  spiralTurns: number;
  spiralRadius: number;
  spiralCx: number;
  spiralCy: number;
  /** fraction of the path spent hovering in the middle */
  hoverFraction: number;
  hoverX: number;
  hoverY: number;
  /** depth: 0 = foreground (big), 1 = background (small) */
  depthStart: number;
  depthEnd: number;
  depthWave: number;
  duration: number;
  /** how strongly wind (px/s) displaces this path */
  windFactor: number;
  /** vertical wobble added on top of the base curve */
  wobble: number;
  wobbleSpeed: number;
  seedSalt: number;
}

export interface PathSample {
  x: number;
  y: number;
  /** movement heading in radians */
  angle: number;
  /** 0..1 depth value along the path */
  depth: number;
  /** instantaneous speed in px/s (already includes hover slowdown) */
  speed: number;
  /** true while the target is in its mid-air pause */
  hovering: boolean;
}

export interface PathEvalContext {
  /** accumulated world time in seconds (used for wobble) */
  time: number;
  /** horizontal wind in px/s */
  windX: number;
}

const MARGIN = 120;

export function edgePoint(edge: ScreenEdge, _direction: 1 | -1, rngFloat: number): { x: number; y: number } {
  const t = clamp01(rngFloat);
  switch (edge) {
    case 'left':
      return { x: VIEW.left - MARGIN, y: lerp(VIEW.top + 40, VIEW.bottom - 180, t) };
    case 'right':
      return { x: VIEW.right + MARGIN, y: lerp(VIEW.top + 40, VIEW.bottom - 180, t) };
    case 'top':
      return { x: lerp(VIEW.left + 80, VIEW.right - 80, t), y: VIEW.top - MARGIN };
    case 'bottom':
    default:
      return { x: lerp(VIEW.left + 80, VIEW.right - 80, t), y: VIEW.bottom + MARGIN * 0.6 };
  }
}

/** depth → scale multiplier (near targets are bigger) */
export function depthToScale(depth: number, scaleMin: number, scaleMax: number): number {
  const d = clamp01(depth);
  return lerp(scaleMax, scaleMin, d);
}

/** depth → score multiplier (far targets are worth more) */
export function depthToScoreFactor(depth: number, min: number, max: number): number {
  return lerp(min, max, clamp01(depth));
}

function wrap(value: number, min: number, max: number): number {
  const span = max - min;
  if (span === 0) return min;
  let v = value;
  while (v < min) v += span;
  while (v > max) v -= span;
  return v;
}

/** Base curve position for t in [0,1] (before wobble/hover modulation). */
function basePoint(spec: PathSpec, t: number): { x: number; y: number } {
  switch (spec.kind) {
    case 'bezier': {
      const u = 1 - t;
      const a = u * u * u;
      const b = 3 * u * u * t;
      const c = 3 * u * t * t;
      const d = t * t * t;
      return {
        x: a * spec.x0 + b * spec.cx1 + c * spec.cx2 + d * spec.x1,
        y: a * spec.y0 + b * spec.cy1 + c * spec.cy2 + d * spec.y1,
      };
    }
    case 'sine': {
      const x = lerp(spec.x0, spec.x1, t);
      const y =
        lerp(spec.y0, spec.y1, t) +
        Math.sin(spec.phase + t * TAU * spec.frequency) * spec.amplitude;
      return { x, y };
    }
    case 'zigzag': {
      const x = lerp(spec.x0, spec.x1, t);
      const tri = Math.asin(Math.sin(spec.phase + t * TAU * spec.frequency)) * (2 / Math.PI);
      const y = lerp(spec.y0, spec.y1, t) + tri * spec.amplitude;
      return { x, y };
    }
    case 'spiral': {
      const turns = spec.spiralTurns;
      const ang = spec.phase + t * TAU * turns;
      const radius = lerp(spec.spiralRadius, spec.spiralRadius * 0.35, t);
      const driftX = lerp(spec.x0, spec.x1, t);
      const driftY = lerp(spec.y0, spec.y1, t);
      return {
        x: driftX + Math.cos(ang) * radius,
        y: driftY + Math.sin(ang) * radius * 0.62,
      };
    }
    case 'dive': {
      const eased = easeInOutCubic(clamp01(t * 1.05));
      const x = lerp(spec.x0, spec.x1, t);
      const y = lerp(spec.y0, spec.y1, eased * eased * 0.7 + t * 0.3);
      return { x, y };
    }
    case 'hover':
    case 'flee':
    case 'depthSwell':
    case 'line':
    case 'formation':
    default: {
      return { x: lerp(spec.x0, spec.x1, t), y: lerp(spec.y0, spec.y1, t) };
    }
  }
}

/** maps linear progress to curve progress, inserting a mid path hover pause */
function progressWithHover(spec: PathSpec, t: number): { curveT: number; hovering: boolean } {
  if (spec.hoverFraction <= 0) return { curveT: t, hovering: false };
  const moveFrac = 1 - spec.hoverFraction;
  const firstHalf = moveFrac / 2;
  if (t < firstHalf) return { curveT: (t / moveFrac) * 0.5, hovering: false };
  if (t < firstHalf + spec.hoverFraction) {
    const hoverT = (t - firstHalf) / spec.hoverFraction;
    // tiny bobbing so the pause still reads as alive
    const bob = Math.sin(hoverT * TAU * 2) * 6;
    void bob;
    return { curveT: 0.5, hovering: true };
  }
  return { curveT: 0.5 + ((t - firstHalf - spec.hoverFraction) / moveFrac) * 0.5, hovering: false };
}

export function sampleDepth(spec: PathSpec, t: number, time: number): number {
  const base = lerp(spec.depthStart, spec.depthEnd, t);
  if (spec.depthWave <= 0) return clamp01(base);
  const wave = Math.sin(spec.phase * 0.5 + t * TAU * spec.depthWave + time * 0.3) * 0.5 + 0.5;
  return clamp01(lerp(base, wave, 0.65));
}

export function samplePath(spec: PathSpec, tRaw: number, ctx: PathEvalContext): PathSample {
  const t = clamp01(tRaw);
  const { curveT, hovering } = progressWithHover(spec, t);
  const p = basePoint(spec, curveT);

  const wobbleAmp = spec.wobble * (hovering ? 0.35 : 1);
  const wx = Math.sin(ctx.time * spec.wobbleSpeed + spec.phase) * wobbleAmp * 0.6;
  const wy = Math.cos(ctx.time * spec.wobbleSpeed * 1.31 + spec.phase) * wobbleAmp;

  // wind only pushes while the target is airborne; hover reduces it
  const windPush = spec.windFactor * ctx.windX * (hovering ? 0.25 : 1) * t;

  const depth = sampleDepth(spec, t, ctx.time);

  const x = wrap(p.x + wx + windPush, VIEW.left - MARGIN * 2, VIEW.right + MARGIN * 2);
  const y = p.y + wy;

  // angle from a small derivative probe
  const t2 = Math.min(1, t + 0.02);
  const probe = progressWithHover(spec, t2);
  const p2 = basePoint(spec, probe.curveT);
  const dx = p2.x - p.x;
  const dy = p2.y - p.y;
  const angle = dx === 0 && dy === 0 ? (spec.direction === 1 ? 0 : Math.PI) : Math.atan2(dy, dx);

  const pathSpeed = spec.duration > 0 ? Math.hypot(spec.x1 - spec.x0, spec.y1 - spec.y0) / spec.duration : 0;
  const hoverScale = hovering ? 0.12 : 1;
  const curveBoost =
    spec.kind === 'dive' ? 1 + t * 0.6 : spec.kind === 'zigzag' ? 1.12 : spec.kind === 'spiral' ? 1.15 : 1;

  return {
    x,
    y,
    angle,
    depth,
    speed: pathSpeed * hoverScale * curveBoost,
    hovering,
  };
}

/** Approximate total travel speed used by the scoring speed factor. */
export function specAverageSpeed(spec: PathSpec): number {
  if (spec.duration <= 0) return 0;
  const straight = Math.hypot(spec.x1 - spec.x0, spec.y1 - spec.y0);
  const kindFactor =
    spec.kind === 'spiral' ? 1.5 : spec.kind === 'zigzag' ? 1.35 : spec.kind === 'sine' ? 1.2 : spec.kind === 'bezier' ? 1.15 : 1;
  return (straight * kindFactor) / spec.duration;
}
