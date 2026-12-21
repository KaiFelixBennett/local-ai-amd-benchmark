/**
 * Flight-path math – parametric, data-driven.
 * Position is a pure function of t (0..1), so paths are deterministic
 * and easy to test / extend.
 */
export type Edge = 'left' | 'right' | 'top' | 'bottom';

export type FlightPathKind =
  | 'linear'
  | 'sine'
  | 'bezier'
  | 'spiral'
  | 'dive';

export interface FlightParams {
  kind: FlightPathKind;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  /** control point for bezier */
  controlX: number;
  controlY: number;
  /** sine amplitude in px */
  amplitude: number;
  /** number of sine waves over the flight */
  waves: number;
  /** spiral radius in px */
  spiralRadius: number;
  /** spiral turns */
  spiralTurns: number;
  durationMs: number;
  /** -1 = left-to-right, 1 = right-to-left etc. computed from coords */
  windInfluence: number; // -1..1
}

export interface FlightPosition {
  x: number;
  y: number;
  /** velocity in px/sec (approximation) */
  vx: number;
  vy: number;
  /** whether the target is currently diving steeply */
  isDiving: boolean;
}

export function computeFlightPosition(
  params: FlightParams,
  t: number,
): FlightPosition {
  const clamped = Math.max(0, Math.min(1, t));
  // Derivative approximation via small delta
  const dt = 0.01;
  const pos = evalAt(params, clamped);
  const pos2 = evalAt(params, Math.min(1, clamped + dt));
  const vx = (pos2.x - pos.x) / dt / (params.durationMs / 1000);
  const vy = (pos2.y - pos.y) / dt / (params.durationMs / 1000);
  return {
    x: pos.x,
    y: pos.y,
    vx,
    vy,
    isDiving: vy > 320,
  };
}

function evalAt(params: FlightParams, t: number): { x: number; y: number } {
  if (params.kind === 'bezier') {
    const x =
      (1 - t) * (1 - t) * params.startX +
      2 * (1 - t) * t * params.controlX +
      t * t * params.endX;
    const y =
      (1 - t) * (1 - t) * params.startY +
      2 * (1 - t) * t * params.controlY +
      t * t * params.endY;
    return { x, y };
  }
  if (params.kind === 'spiral') {
    // Base linear + rotating offset
    const bx = params.startX + (params.endX - params.startX) * t;
    const by = params.startY + (params.endY - params.startY) * t;
    const angle = t * params.spiralTurns * Math.PI * 2;
    // Radius grows then shrinks so the bird doesn't exit on a circle
    const radius = params.spiralRadius * Math.sin(Math.PI * t);
    return { x: bx + Math.cos(angle) * radius, y: by + Math.sin(angle) * radius };
  }
  if (params.kind === 'sine') {
    const x = params.startX + (params.endX - params.startX) * t;
    const y = params.startY + (params.endY - params.startY) * t;
    const offset = Math.sin(t * params.waves * Math.PI * 2) * params.amplitude;
    // Sine in the perpendicular-ish direction (mostly vertical)
    return { x, y: y + offset };
  }
  if (params.kind === 'dive') {
    // Accelerating descent
    const x = params.startX + (params.endX - params.startX) * t;
    const y = params.startY + (params.endY - params.startY) * t * t * 1.4;
    return { x, y };
  }
  // linear
  return {
    x: params.startX + (params.endX - params.startX) * t,
    y: params.startY + (params.endY - params.startY) * t,
  };
}