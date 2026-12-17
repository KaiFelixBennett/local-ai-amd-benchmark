/**
 * Pure score computation for a single hit. Every factor is explicit so the
 * result screen can show a full breakdown and tests can pin the formula.
 */

export interface ScoreContext {
  /** Base value of the target type. */
  basePoints: number;
  /** 0..1+ — how deep the target appears (1 = mid ground, >1 closer, <1 farther). */
  depthFactor?: number;
  /** Small targets pay more: sizeFactor = clamp(1.6 - scale, 0.7, 1.6). */
  sizeFactor?: number;
  /** Fast targets pay more. */
  speedFactor?: number;
  /** Normalized distance from hitbox center, 0 = bullseye, 1 = edge. */
  precision: number;
  /** Hit inside the inner perfect zone. */
  perfect: boolean;
  /** Combo multiplier at the moment of the hit. */
  comboMultiplier: number;
  /** Remaining round time / total round time (0..1). */
  timeLeftFactor?: number;
  /** Active event multiplier (>= 1). */
  eventMultiplier?: number;
  /** Swarm wipe-out bonus (flat). */
  swarmBonus?: number;
  /** Long shot: target far away or very small. */
  longshot?: boolean;
  /** Trick shot via environment combo. */
  trickshot?: boolean;
  /** Flat streak bonus points. */
  streakBonus?: number;
}

export interface ScoreBreakdown {
  base: number;
  precisionBonus: number;
  comboBonus: number;
  timeBonus: number;
  longshotBonus: number;
  trickshotBonus: number;
  streakBonus: number;
  swarmBonus: number;
  total: number;
  perfect: boolean;
}

const clamp = (v: number, lo: number, hi: number): number =>
  Math.min(hi, Math.max(lo, v));

export function computeShotScore(ctx: ScoreContext): ScoreBreakdown {
  const depth = clamp(ctx.depthFactor ?? 1, 0.6, 1.8);
  const size = clamp(ctx.sizeFactor ?? 1, 0.7, 1.6);
  const speed = clamp(ctx.speedFactor ?? 1, 1, 2);
  const timeLeft = clamp(ctx.timeLeftFactor ?? 0, 0, 1);
  const eventMult = clamp(ctx.eventMultiplier ?? 1, 1, 4);

  const base = Math.round(
    ctx.basePoints * depth * size * speed * (1 + 0.25 * timeLeft),
  );
  const precisionBonus = ctx.perfect
    ? Math.round(base * 0.5)
    : Math.round(base * 0.25 * clamp(ctx.precision, 0, 1));
  const comboBonus = Math.round(base * (clamp(ctx.comboMultiplier, 1, 16) - 1));
  const timeBonus = 0; // time is already baked into base; kept for clarity
  const longshotBonus = ctx.longshot ? Math.round(base * 0.25) : 0;
  const trickshotBonus = ctx.trickshot ? Math.round(base * 0.5) : 0;
  const streakBonus = Math.round(ctx.streakBonus ?? 0);
  const swarmBonus = Math.round(ctx.swarmBonus ?? 0);

  const subtotal =
    base + precisionBonus + comboBonus + timeBonus + longshotBonus + trickshotBonus;
  const total = Math.round(subtotal * eventMult) + streakBonus + swarmBonus;

  return {
    base,
    precisionBonus,
    comboBonus,
    timeBonus,
    longshotBonus,
    trickshotBonus,
    streakBonus,
    swarmBonus,
    total: Math.max(total, 1),
    perfect: ctx.perfect,
  };
}

/** Convenience: derive size factor from a sprite scale. */
export function sizeFactorForScale(scale: number): number {
  return clamp(1.6 - scale, 0.7, 1.6);
}

/** Convenience: derive speed factor from speed in px/s. */
export function speedFactorForSpeed(pxPerSec: number): number {
  return clamp(1 + pxPerSec / 600, 1, 2);
}

/** Hitbox precision model: inner circle (perfect) + outer ellipse. */
export interface HitboxGeometry {
  /** Half width / half height of the outer ellipse. */
  halfW: number;
  halfH: number;
  /** Inner perfect zone as fraction of the outer radii (0..1). */
  perfectRadius: number;
}

export interface HitTestResult {
  hit: boolean;
  /** Normalized distance from center: 0 center, 1 outer edge. */
  precision: number;
  perfect: boolean;
}

export function testHit(
  geo: HitboxGeometry,
  dx: number,
  dy: number,
): HitTestResult {
  const nx = dx / geo.halfW;
  const ny = dy / geo.halfH;
  const d = Math.sqrt(nx * nx + ny * ny);
  if (d > 1) return { hit: false, precision: 1, perfect: false };
  return { hit: true, precision: d, perfect: d <= geo.perfectRadius };
}