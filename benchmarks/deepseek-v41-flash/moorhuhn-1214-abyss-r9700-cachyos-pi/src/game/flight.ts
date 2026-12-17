import { WORLD } from '../config/balance';
import type { FlightKind } from '../config/types';
import type { Rng } from '../core/rng';

/** Tunable flight constants (data-driven, no hidden magic numbers in scene code). */
export const FLIGHT_TUNING = {
  edgeMargin: 70,
  minDuration: 1.8,
  maxDuration: 8.5,
  hoverBob: 8,
  spiralTurns: [1.2, 2.1] as const,
  bezierBend: [90, 170] as const,
  windFactor: 0.62,
} as const;

export interface FlightPlan {
  kind: FlightKind;
  duration: number;
  baseSpeed: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  c1x: number;
  c1y: number;
  c2x: number;
  c2y: number;
  amp: number;
  freq: number;
  phase: number;
  radius: number;
  turns: number;
  inTime: number;
  hoverX: number;
  hoverY: number;
  hoverTime: number;
  outTime: number;
  offsetX: number;
  offsetY: number;
  depthAmp: number;
  depthFreq: number;
  depthPhase: number;
  baseDepth: number;
  windFactor: number;
  dirX: number;
}

export interface FlightSample {
  x: number;
  y: number;
  vx: number;
  vy: number;
  depth: number;
  speed: number;
}

const W = WORLD.width;
const H = WORLD.height;
const M = FLIGHT_TUNING.edgeMargin;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smooth(t: number): number {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
}

function triangle(x: number): number {
  const m = ((x % 4) + 4) % 4;
  if (m < 1) return m;
  if (m < 3) return 2 - m;
  return m - 4;
}

interface EdgePair {
  sx: number;
  sy: number;
  ex: number;
  ey: number;
  distance: number;
  horizontal: boolean;
}

function randomEdgePair(rng: Rng): EdgePair {
  const side = rng.int(0, 3); // 0 left, 1 right, 2 top, 3 bottom
  if (side === 0 || side === 1) {
    const dir = side === 0 ? 1 : -1;
    const sy = rng.range(150, 520);
    const ey = clamp(sy + rng.range(-170, 170), 110, 560);
    return {
      sx: dir === 1 ? -M : W + M,
      sy,
      ex: dir === 1 ? W + M : -M,
      ey,
      distance: W + M * 2,
      horizontal: true,
    };
  }
  const dir = side === 2 ? 1 : -1;
  const sx = rng.range(180, W - 180);
  const ex = clamp(sx + rng.range(-260, 260), 130, W - 130);
  return {
    sx,
    sy: dir === 1 ? -M : H + M,
    ex,
    ey: dir === 1 ? H + M : -M,
    distance: H + M * 2,
    horizontal: false,
  };
}

function blankPlan(kind: FlightKind, speed: number): FlightPlan {
  return {
    kind,
    duration: 4,
    baseSpeed: speed,
    startX: -M,
    startY: H / 2,
    endX: W + M,
    endY: H / 2,
    c1x: W * 0.33,
    c1y: H * 0.3,
    c2x: W * 0.66,
    c2y: H * 0.7,
    amp: 60,
    freq: 1,
    phase: 0,
    radius: 90,
    turns: 1.5,
    inTime: 1,
    hoverX: W / 2,
    hoverY: H * 0.35,
    hoverTime: 1.2,
    outTime: 1,
    offsetX: 0,
    offsetY: 0,
    depthAmp: 0.32,
    depthFreq: 0.7,
    depthPhase: 0,
    baseDepth: 1,
    windFactor: FLIGHT_TUNING.windFactor,
    dirX: 1,
  };
}

function durationFor(distance: number, speed: number, factor = 1): number {
  return clamp(
    distance / Math.max(60, speed * factor),
    FLIGHT_TUNING.minDuration,
    FLIGHT_TUNING.maxDuration
  );
}

export interface FlightOptions {
  offsetX?: number;
  offsetY?: number;
  hover?: boolean;
}

/** Build a deterministic plan. `windX` is only relevant for Sturmvogel wind plans. */
export function createFlightPlan(
  rng: Rng,
  kind: FlightKind,
  speed: number,
  windX = 0,
  options: FlightOptions = {}
): FlightPlan {
  const plan = blankPlan(kind, speed);
  const edges = randomEdgePair(rng);
  plan.startX = edges.sx;
  plan.startY = edges.sy;
  plan.endX = edges.ex;
  plan.endY = edges.ey;
  plan.offsetX = options.offsetX ?? 0;
  plan.offsetY = options.offsetY ?? 0;

  switch (kind) {
    case 'linear': {
      plan.duration = durationFor(edges.distance, speed);
      plan.amp = 0;
      break;
    }
    case 'bezier': {
      const bend = rng.range(FLIGHT_TUNING.bezierBend[0], FLIGHT_TUNING.bezierBend[1]);
      const sign = rng.chance(0.5) ? 1 : -1;
      plan.c1x = lerp(plan.startX, plan.endX, 0.33);
      plan.c1y = clamp(lerp(plan.startY, plan.endY, 0.2) + bend * sign, -60, H + 60);
      plan.c2x = lerp(plan.startX, plan.endX, 0.66);
      plan.c2y = clamp(lerp(plan.startY, plan.endY, 0.8) - bend * sign * 0.7, -60, H + 60);
      plan.duration = durationFor(edges.distance * 1.12, speed, 0.92);
      break;
    }
    case 'sine': {
      plan.amp = rng.range(45, 120);
      plan.freq = rng.range(0.55, 1.15);
      plan.phase = rng.range(0, Math.PI * 2);
      plan.duration = durationFor(edges.distance, speed);
      break;
    }
    case 'spiral': {
      const side = rng.chance(0.5) ? 1 : -1;
      plan.startX = side === 1 ? -M : W + M;
      plan.endX = side === 1 ? W + M : -M;
      plan.startY = rng.range(220, 470);
      plan.endY = plan.startY + rng.range(-40, 40);
      plan.radius = rng.range(70, 130);
      plan.turns = rng.range(FLIGHT_TUNING.spiralTurns[0], FLIGHT_TUNING.spiralTurns[1]);
      plan.phase = rng.range(0, Math.PI * 2);
      plan.duration = durationFor(edges.distance * 1.05, speed, 0.86);
      plan.amp = 0;
      break;
    }
    case 'dive': {
      const sx = rng.range(140, W - 140);
      const ex = clamp(sx + rng.range(-420, 420), 90, W - 90);
      const bend = rng.range(-180, 180);
      plan.startX = sx;
      plan.startY = -M;
      plan.endX = ex;
      plan.endY = H + M;
      plan.c1x = clamp(sx + bend, 60, W - 60);
      plan.c1y = H * 0.38;
      plan.c2x = clamp(ex - bend * 0.7, 60, W - 60);
      plan.c2y = H * 0.82;
      plan.duration = durationFor(H + M * 2, speed, 1.22);
      plan.amp = 0;
      break;
    }
    case 'switch': {
      plan.amp = rng.range(85, 150);
      plan.freq = rng.range(0.65, 1.25);
      plan.phase = rng.range(0, 4);
      plan.duration = durationFor(edges.distance, speed, 1.06);
      break;
    }
    case 'hover': {
      plan.hoverX = rng.range(230, W - 230);
      plan.hoverY = rng.range(150, H * 0.6);
      const side = rng.int(0, 3);
      if (side === 0) {
        plan.startX = -M;
        plan.startY = rng.range(150, 520);
        plan.endX = W + M;
        plan.endY = rng.range(150, 520);
      } else if (side === 1) {
        plan.startX = W + M;
        plan.startY = rng.range(150, 520);
        plan.endX = -M;
        plan.endY = rng.range(150, 520);
      } else if (side === 2) {
        plan.startX = rng.range(200, W - 200);
        plan.startY = -M;
        plan.endX = rng.range(200, W - 200);
        plan.endY = H + M;
      } else {
        plan.startX = rng.range(200, W - 200);
        plan.startY = H + M;
        plan.endX = rng.range(200, W - 200);
        plan.endY = -M;
      }
      const inDist = Math.hypot(plan.startX - plan.hoverX, plan.startY - plan.hoverY);
      const outDist = Math.hypot(plan.endX - plan.hoverX, plan.endY - plan.hoverY);
      plan.inTime = clamp(inDist / (speed * 1.35), 0.65, 1.7);
      plan.hoverTime = rng.range(0.9, 1.6);
      plan.outTime = clamp(outDist / (speed * 1.3), 0.7, 1.6);
      plan.duration = plan.inTime + plan.hoverTime + plan.outTime;
      plan.amp = 0;
      break;
    }
    case 'formation': {
      // Leader flies a shallow wave; members share leader coordinates plus offsets.
      plan.startX = -M;
      plan.startY = rng.range(220, 460);
      plan.endX = W + M;
      plan.endY = plan.startY + rng.range(-80, 80);
      plan.amp = rng.range(50, 90);
      plan.freq = rng.range(0.7, 1.05);
      plan.phase = rng.range(0, Math.PI * 2);
      plan.duration = durationFor(W + M * 2, speed, 0.94);
      break;
    }
    case 'depth': {
      plan.startX = rng.chance(0.5) ? -M : W + M;
      plan.endX = plan.startX < 0 ? W + M : -M;
      plan.startY = rng.range(200, 460);
      plan.endY = plan.startY + rng.range(-90, 90);
      plan.amp = rng.range(60, 110);
      plan.freq = rng.range(0.55, 0.95);
      plan.phase = rng.range(0, Math.PI * 2);
      plan.depthAmp = rng.range(0.28, 0.4);
      plan.depthFreq = rng.range(0.45, 0.85);
      plan.depthPhase = rng.range(0, Math.PI * 2);
      plan.baseDepth = 1;
      plan.duration = durationFor(W + M * 2, speed, 0.94);
      break;
    }
    case 'wind': {
      const dir = windX >= 0 ? 1 : -1;
      plan.dirX = dir;
      plan.startX = dir === 1 ? -M : W + M;
      plan.endX = dir === 1 ? W + M : -M;
      plan.startY = rng.range(170, 500);
      plan.endY = clamp(plan.startY + rng.range(-120, 120), 120, 560);
      plan.amp = rng.range(55, 120);
      plan.freq = rng.range(0.7, 1.3);
      plan.phase = rng.range(0, Math.PI * 2);
      const effective = Math.max(80, speed * 0.72 + Math.abs(windX) * plan.windFactor);
      plan.duration = clamp((W + M * 2) / effective, FLIGHT_TUNING.minDuration, 5.5);
      break;
    }
    default: {
      plan.duration = durationFor(edges.distance, speed);
    }
  }
  return plan;
}

export function createFormationPlans(rng: Rng, speed: number, count: number): FlightPlan[] {
  const leader = createFlightPlan(rng, 'formation', speed, 0);
  const plans: FlightPlan[] = [];
  for (let i = 0; i < count; i++) {
    const offset = i - (count - 1) / 2;
    plans.push({
      ...leader,
      startX: leader.startX,
      startY: leader.startY,
      endX: leader.endX,
      endY: leader.endY,
      offsetX: offset * 40,
      offsetY: Math.abs(offset) * 24 + 8,
    });
  }
  return plans;
}

function rawPosition(plan: FlightPlan, t: number, windX: number): { x: number; y: number } {
  const u = clamp(t / Math.max(0.001, plan.duration), 0, 1.3);
  switch (plan.kind) {
    case 'bezier':
    case 'dive': {
      const v = 1 - u;
      const x =
        v * v * v * plan.startX +
        3 * v * v * u * plan.c1x +
        3 * v * u * u * plan.c2x +
        u * u * u * plan.endX;
      const y =
        v * v * v * plan.startY +
        3 * v * v * u * plan.c1y +
        3 * v * u * u * plan.c2y +
        u * u * u * plan.endY;
      return { x, y };
    }
    case 'sine':
    case 'depth': {
      const x = lerp(plan.startX, plan.endX, u);
      const y =
        lerp(plan.startY, plan.endY, u) +
        plan.amp * Math.sin(plan.freq * Math.PI * 2 * t + plan.phase);
      return { x, y };
    }
    case 'spiral': {
      const cx = lerp(plan.startX, plan.endX, u);
      const cy = lerp(plan.startY, plan.endY, u);
      const env = 0.55 + 0.45 * Math.sin(Math.PI * clamp(t / plan.duration, 0, 1));
      const angle = plan.turns * Math.PI * 2 * t + plan.phase;
      return {
        x: cx + Math.cos(angle) * plan.radius * env,
        y: cy + Math.sin(angle) * plan.radius * 0.7 * env,
      };
    }
    case 'switch': {
      const x = lerp(plan.startX, plan.endX, u);
      const y =
        lerp(plan.startY, plan.endY, u) + plan.amp * triangle(plan.freq * t * 2 + plan.phase);
      return { x, y };
    }
    case 'hover': {
      if (t <= plan.inTime) {
        const s = smooth(t / plan.inTime);
        return { x: lerp(plan.startX, plan.hoverX, s), y: lerp(plan.startY, plan.hoverY, s) };
      }
      if (t <= plan.inTime + plan.hoverTime) {
        const ht = t - plan.inTime;
        return {
          x: plan.hoverX + Math.sin(ht * 4.2) * FLIGHT_TUNING.hoverBob,
          y: plan.hoverY + Math.cos(ht * 5.1) * FLIGHT_TUNING.hoverBob * 0.6,
        };
      }
      const s = smooth((t - plan.inTime - plan.hoverTime) / plan.outTime);
      return { x: lerp(plan.hoverX, plan.endX, s), y: lerp(plan.hoverY, plan.endY, s) };
    }
    case 'formation': {
      const x = lerp(plan.startX, plan.endX, u) + plan.offsetX;
      const y =
        lerp(plan.startY, plan.endY, u) +
        plan.amp * Math.sin(plan.freq * Math.PI * 2 * t + plan.phase) +
        plan.offsetY;
      return { x, y };
    }
    case 'wind': {
      const x = lerp(plan.startX, plan.endX, u) + windX * plan.windFactor * t;
      const y =
        lerp(plan.startY, plan.endY, u) +
        plan.amp * Math.sin(plan.freq * Math.PI * 2 * t + plan.phase);
      return { x, y };
    }
    case 'linear':
    default: {
      const x = lerp(plan.startX, plan.endX, u);
      const y = lerp(plan.startY, plan.endY, u);
      return { x, y };
    }
  }
}

/** Evaluate position, velocity, apparent depth and effective speed at flight time t. */
export function evaluateFlight(plan: FlightPlan, t: number, windX = 0): FlightSample {
  const p1 = rawPosition(plan, t, windX);
  const dt = 1 / 60;
  const p2 = rawPosition(plan, t + dt, windX);
  const vx = (p2.x - p1.x) / dt;
  const vy = (p2.y - p1.y) / dt;
  let depth = 1;
  if (plan.kind === 'depth') {
    depth = clamp(
      plan.baseDepth + plan.depthAmp * Math.sin(plan.depthFreq * Math.PI * 2 * t + plan.depthPhase),
      0.58,
      1.46
    );
  }
  const rawSpeed = Math.hypot(vx, vy);
  return {
    x: p1.x,
    y: p1.y,
    vx,
    vy,
    depth,
    speed: rawSpeed * (plan.kind === 'depth' ? depth : 1),
  };
}

export function isFlightFinished(plan: FlightPlan, t: number): boolean {
  return t >= plan.duration;
}
