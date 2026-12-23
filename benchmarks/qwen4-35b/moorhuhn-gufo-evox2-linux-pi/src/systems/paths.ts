/**
 * Flight path system. All paths are parametric functions of normalized time
 * t in [0,1] plus world geometry, fully deterministic given their parameters.
 */
import type { Rng } from '../core/rng';
import { clamp01, cubicBezier, quadBezier, TAU } from '../core/math';
import type { FlightStyleId } from '../core/types';

export const SCREEN_W = 1280;
export const SCREEN_H = 720;

export interface PathParams {
  style: FlightStyleId;
  /** control points in screen space */
  points: Array<{ x: number; y: number }>;
  /** sine/spiral amplitudes & frequencies */
  ampX: number;
  ampY: number;
  freq: number;
  phase: number;
  /** direction flip -1 | 1 */
  dir: number;
  /** duration in ms */
  durationMs: number;
  /** optional wind vector added on top */
  wind?: { x: number; y: number };
  /** depth animation for gliders */
  depthFrom?: number;
  depthTo?: number;
}

export interface PathSample {
  x: number;
  y: number;
  /** derivative direction (for banking) */
  vx: number;
  vy: number;
  /** current depth 0..1 (gliders animate this) */
  depth: number;
  /** true once the path is finished */
  done: boolean;
}

const MARGIN = 120;

/** Generate a random entry point on one of the screen edges. */
export function edgeSpawnPoint(
  rng: Rng,
  preferSide?: 'left' | 'right' | 'top' | 'bottom',
): {
  x: number;
  y: number;
  side: 'left' | 'right' | 'top' | 'bottom';
} {
  const sides: Array<'left' | 'right' | 'top' | 'bottom'> = ['left', 'right', 'top', 'bottom'];
  const side = preferSide ?? rng.pick(sides) ?? 'left';
  switch (side) {
    case 'left':
      return { x: -MARGIN, y: rng.range(60, SCREEN_H - 160), side };
    case 'right':
      return { x: SCREEN_W + MARGIN, y: rng.range(60, SCREEN_H - 160), side };
    case 'top':
      return { x: rng.range(80, SCREEN_W - 80), y: -MARGIN, side };
    case 'bottom':
      return { x: rng.range(80, SCREEN_W - 80), y: SCREEN_H + MARGIN, side };
  }
}

/** Build parameters for a flight style from an rng. */
export function buildPath(rng: Rng, style: FlightStyleId, opts?: Partial<PathParams>): PathParams {
  const start = edgeSpawnPoint(rng);
  const dir = start.side === 'right' ? -1 : 1;
  const base: PathParams = {
    style,
    points: [{ x: start.x, y: start.y }],
    ampX: rng.range(30, 90),
    ampY: rng.range(20, 70),
    freq: rng.range(1.2, 3.2),
    phase: rng.range(0, TAU),
    dir,
    durationMs: rng.range(4200, 7200),
    ...opts,
  };

  const exitSide = rng.pick(['right', 'left', 'top'] as const) ?? 'right';
  let endX: number;
  let endY: number;
  if (exitSide === 'right') {
    endX = SCREEN_W + MARGIN;
    endY = rng.range(60, SCREEN_H - 160);
  } else if (exitSide === 'left') {
    endX = -MARGIN;
    endY = rng.range(60, SCREEN_H - 160);
  } else {
    endX = rng.range(100, SCREEN_W - 100);
    endY = -MARGIN;
  }

  switch (style) {
    case 'linear': {
      base.points.push({ x: endX, y: endY });
      // gentle arc via one midpoint
      base.points.splice(1, 0, {
        x: (start.x + endX) / 2 + rng.range(-140, 140),
        y: (start.y + endY) / 2 + rng.range(-120, 120),
      });
      break;
    }
    case 'bezier': {
      base.points.push(
        {
          x: start.x + dir * rng.range(200, 420),
          y: start.y + rng.range(-220, 60),
        },
        {
          x: start.x + dir * rng.range(520, 860),
          y: start.y + rng.range(-80, 300),
        },
        { x: endX, y: endY },
      );
      break;
    }
    case 'sine': {
      base.points.push({ x: endX, y: endY });
      base.points.splice(1, 0, {
        x: (start.x + endX) / 2 + rng.range(-100, 100),
        y: (start.y + endY) / 2 + rng.range(-100, 40),
      });
      base.ampY = rng.range(50, 130);
      base.freq = rng.range(1.5, 4);
      break;
    }
    case 'spiral': {
      base.points.push({ x: endX, y: endY });
      base.ampX = rng.range(60, 140);
      base.ampY = rng.range(50, 120);
      base.freq = rng.range(2.5, 5);
      break;
    }
    case 'dive': {
      base.points.push(
        { x: start.x + dir * rng.range(150, 300), y: rng.range(40, 200) },
        { x: start.x + dir * rng.range(500, 900), y: rng.range(SCREEN_H - 260, SCREEN_H - 60) },
        { x: endX, y: endY },
      );
      break;
    }
    case 'zigzag': {
      base.points.push({ x: endX, y: endY });
      base.points.splice(1, 0, {
        x: (start.x + endX) / 2,
        y: (start.y + endY) / 2 + rng.range(-80, 80),
      });
      base.freq = rng.range(4, 8);
      base.ampY = rng.range(60, 150);
      break;
    }
    case 'hover': {
      // flies in, hovers around a spot, then leaves
      const hx = rng.range(240, SCREEN_W - 240);
      const hy = rng.range(120, SCREEN_H - 260);
      base.points.push(
        { x: hx - dir * 60, y: hy + rng.range(-30, 30) },
        { x: hx + dir * 60, y: hy + rng.range(-30, 30) },
        { x: endX, y: endY },
      );
      base.durationMs = rng.range(6500, 9500);
      break;
    }
    case 'flee': {
      base.points.push(
        { x: start.x + dir * rng.range(300, 500), y: start.y - rng.range(100, 260) },
        { x: start.x + dir * rng.range(700, 1100), y: start.y - rng.range(40, 320) },
        { x: endX, y: endY },
      );
      base.durationMs = rng.range(2600, 4200);
      break;
    }
    case 'formation': {
      base.points.push({ x: endX, y: endY });
      base.points.splice(1, 0, {
        x: (start.x + endX) / 2,
        y: Math.min(start.y, endY) - rng.range(20, 90),
      });
      base.durationMs = rng.range(5200, 7600);
      break;
    }
    case 'depthShift': {
      base.points.push({ x: endX, y: endY });
      base.depthFrom = rng.next() < 0.5 ? 0.15 : 0.95;
      base.depthTo = base.depthFrom < 0.5 ? 0.95 : 0.15;
      break;
    }
    case 'windRide': {
      base.points.push({ x: endX, y: endY });
      base.points.splice(1, 0, {
        x: (start.x + endX) / 2,
        y: (start.y + endY) / 2 + rng.range(-60, 60),
      });
      base.wind = { x: dir * rng.range(120, 220), y: rng.range(-40, 40) };
      base.ampY = rng.range(30, 80);
      base.freq = rng.range(1, 2.5);
      break;
    }
  }
  return base;
}

/**
 * Raw position sampling without derivatives. Pure math; the caller supplies
 * the output object to avoid allocations in the game loop.
 */
export function samplePathRaw(params: PathParams, elapsedMs: number, s: PathSample): PathSample {
  const t = clamp01(elapsedMs / params.durationMs);
  const pts = params.points;
  let x = 0;
  let y = 0;
  let depth = 0.6;

  switch (params.style) {
    case 'linear':
    case 'sine':
    case 'zigzag':
    case 'windRide':
    case 'formation': {
      // quadratic through p0, p1, p2
      const p0 = pts[0];
      const p1 = pts[1] ?? pts[0];
      const p2 = pts[2] ?? p1;
      x = quadBezier(p0.x, p1.x, p2.x, t);
      y = quadBezier(p0.y, p1.y, p2.y, t);
      if (params.style === 'sine' || params.style === 'zigzag' || params.style === 'windRide') {
        const wave = Math.sin(t * TAU * params.freq + params.phase) * params.ampY;
        y += wave;
        x += Math.cos(t * TAU * params.freq * 0.5 + params.phase) * params.ampX * 0.25;
      }
      if (params.style === 'windRide' && params.wind) {
        x += params.wind.x * t;
        y += params.wind.y * t;
      }
      depth = 0.55 + Math.sin(t * Math.PI) * 0.2;
      break;
    }
    case 'bezier':
    case 'dive':
    case 'flee': {
      const p0 = pts[0];
      const p1 = pts[1] ?? p0;
      const p2 = pts[2] ?? p1;
      const p3 = pts[3] ?? p2;
      x = cubicBezier(p0.x, p1.x, p2.x, p3.x, t);
      y = cubicBezier(p0.y, p1.y, p2.y, p3.y, t);
      depth = params.style === 'dive' ? 0.4 + t * 0.5 : 0.6;
      break;
    }
    case 'spiral': {
      const p0 = pts[0];
      const pEnd = pts[pts.length - 1];
      const baseX = p0.x + (pEnd.x - p0.x) * t;
      const baseY = p0.y + (pEnd.y - p0.y) * t;
      const shrink = 1 - t * 0.55;
      x = baseX + Math.cos(t * TAU * params.freq + params.phase) * params.ampX * shrink;
      y = baseY + Math.sin(t * TAU * params.freq + params.phase) * params.ampY * shrink;
      depth = 0.6;
      break;
    }
    case 'hover': {
      // 3 segments: enter (0..0.35), hover (0.35..0.75), leave (0.75..1)
      const p0 = pts[0];
      const p1 = pts[1] ?? p0;
      const p2 = pts[2] ?? p1;
      const p3 = pts[3] ?? p2;
      if (t < 0.35) {
        const lt = t / 0.35;
        x = quadBezier(p0.x, p1.x, p2.x, lt);
        y = quadBezier(p0.y, p1.y, p2.y, lt);
      } else if (t < 0.75) {
        const lt = (t - 0.35) / 0.4;
        x = p2.x + Math.sin(lt * TAU * 1.5) * 26;
        y = p2.y + Math.cos(lt * TAU * 1.2) * 18;
      } else {
        const lt = (t - 0.75) / 0.25;
        x = quadBezier(p2.x, p3.x, p3.x + 200, lt);
        y = quadBezier(p2.y, p3.y, -MARGIN, lt);
      }
      depth = 0.65;
      break;
    }
    case 'depthShift': {
      const p0 = pts[0];
      const p1 = pts[1] ?? p0;
      x = quadBezier(p0.x, (p0.x + p1.x) / 2, p1.x, t);
      y = quadBezier(p0.y, p0.y - 80, p1.y, t);
      const from = params.depthFrom ?? 0.2;
      const to = params.depthTo ?? 0.9;
      depth = from + (to - from) * (0.5 - Math.cos(t * Math.PI) / 2);
      break;
    }
  }

  s.vx = 0;
  s.vy = 0;
  s.x = x;
  s.y = y;
  s.depth = depth;
  s.done = t >= 1;
  return s;
}

const scratchA: PathSample = { x: 0, y: 0, vx: 0, vy: 0, depth: 0, done: false };
const scratchB: PathSample = { x: 0, y: 0, vx: 0, vy: 0, depth: 0, done: false };

/**
 * Sample a path at elapsed time including velocity (for banking/rotation).
 * Allocation free when `out` is provided.
 */
export function samplePath(params: PathParams, elapsedMs: number, out?: PathSample): PathSample {
  const s = out ?? { x: 0, y: 0, vx: 0, vy: 0, depth: 0.6, done: false };
  samplePathRaw(params, elapsedMs, s);
  const dt = 16;
  samplePathRaw(params, elapsedMs + dt, scratchA);
  samplePathRaw(params, Math.max(0, elapsedMs - dt), scratchB);
  s.vx = (scratchA.x - scratchB.x) / ((dt * 2) / 1000);
  s.vy = (scratchA.y - scratchB.y) / ((dt * 2) / 1000);
  return s;
}

/** Offset a path for formation members (lateral shift along travel dir). */
export function formationOffset(params: PathParams, index: number, total: number): PathParams {
  if (total <= 1) return params;
  const mid = (total - 1) / 2;
  const off = (index - mid) * 46;
  const pts = params.points.map((p, i) => ({
    x: p.x + (i % 2 === 0 ? off * 0.4 : off),
    y: p.y + Math.abs(index - mid) * 26,
  }));
  return { ...params, points: pts };
}
