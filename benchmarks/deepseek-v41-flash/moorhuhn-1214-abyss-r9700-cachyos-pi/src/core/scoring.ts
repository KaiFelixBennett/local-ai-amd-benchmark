import type { HitContext, ScoreBreakdown } from '../config/types';
import { comboMultiplier } from './combo';

export const RANKS = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'] as const;
export type Rank = (typeof RANKS)[number];

/** Inclusive minimum score thresholds for C..SSS (D is everything below C). */
export const DEFAULT_RANK_THRESHOLDS = [1200, 3200, 6200, 10000, 15500, 23000] as const;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** Deterministic, fully itemised hit scoring. All terms are additive except mode. */
export function calculateHitScore(ctx: HitContext): ScoreBreakdown {
  const base = Math.max(0, Math.round(ctx.basePoints));
  const speedBonus = Math.round(base * clamp((ctx.speed - 130) / 420, 0, 1) * 0.5);
  const depthBonus = Math.round(base * clamp((ctx.depth - 1) * 0.45, 0, 0.55));
  const sizeBonus = Math.round(base * clamp((54 - ctx.size) / 54, 0, 0.5));
  const perfectBonus =
    ctx.precision === 'perfect' ? Math.round(base * (ctx.precisionMode ? 0.45 : 0.25)) : 0;
  const subtotal = base + speedBonus + depthBonus + sizeBonus + perfectBonus;

  const comboFactor = comboMultiplier(ctx.comboCount);
  const comboBonus = Math.round(subtotal * (comboFactor - 1));

  const streakTier = Math.floor(Math.max(0, ctx.streak) / 5);
  const streakFactor = Math.min(0.5, streakTier * 0.1);
  const streakBonus = Math.round(subtotal * streakFactor);

  const beforeEvent = subtotal + comboBonus + streakBonus;
  const eventMul = Math.max(0.5, ctx.eventMul);
  const eventBonus = Math.round(beforeEvent * (eventMul - 1));

  const trick = Math.max(0, Math.round(ctx.trickBonus));

  const timeFrac = ctx.duration > 0 ? clamp(ctx.timeLeft / ctx.duration, 0, 1) : 0;
  const timeBonus = Math.round((beforeEvent + eventBonus) * timeFrac * 0.12);

  const beforeMode = beforeEvent + eventBonus + trick + timeBonus;
  const modeMul = Math.max(0.5, ctx.modeMul);
  const modeBonus = Math.round(beforeMode * (modeMul - 1));
  const total = Math.max(0, beforeMode + modeBonus);

  return {
    base,
    speed: speedBonus,
    depth: depthBonus,
    size: sizeBonus,
    precision: perfectBonus,
    combo: comboBonus,
    streak: streakBonus,
    event: eventBonus,
    trick,
    time: timeBonus,
    mode: modeBonus,
    total,
  };
}

/** Compute rank from total score with mode-specific threshold scaling. */
export function calculateRank(
  score: number,
  rankScale = 1,
  thresholds: readonly number[] = DEFAULT_RANK_THRESHOLDS
): Rank {
  const safeScore = Math.max(0, score);
  const scale = Math.max(0.1, rankScale);
  let rank: Rank = 'D';
  for (let i = 0; i < thresholds.length; i++) {
    const threshold = (thresholds[i] ?? Infinity) * scale;
    if (safeScore >= threshold) rank = RANKS[i + 1] as Rank;
  }
  return rank;
}

/** Bonus points for a swarm cleared quickly. */
export function swarmBonus(count: number, elapsed: number): number {
  if (count < 3) return 0;
  const speedFactor = clamp(1 - elapsed / 6, 0.2, 1);
  return Math.round((count * 90 + 150) * speedFactor);
}

/** Multi-kill bonus when several targets are hit in a short window. */
export function multikillBonus(count: number): number {
  if (count < 2) return 0;
  return Math.round(120 * Math.pow(count - 1, 1.35));
}

/** Trickshot bonus table for special prop/target/event combinations. */
export function trickshotBonus(combo: string): number {
  switch (combo) {
    case 'bell_gold':
      return 400;
    case 'storm_gold':
      return 500;
    case 'moon_ghost':
      return 350;
    case 'wind_storm':
      return 300;
    case 'frog_swarm':
      return 250;
    case 'chain_finale':
      return 600;
    default:
      return 0;
  }
}

export function formatScoreBreakdown(b: ScoreBreakdown): Array<{ key: string; value: number }> {
  return [
    { key: 'base', value: b.base },
    { key: 'speed', value: b.speed },
    { key: 'depth', value: b.depth },
    { key: 'size', value: b.size },
    { key: 'precision', value: b.precision },
    { key: 'combo', value: b.combo },
    { key: 'streak', value: b.streak },
    { key: 'event', value: b.event },
    { key: 'trick', value: b.trick },
    { key: 'time', value: b.time },
    { key: 'mode', value: b.mode },
  ];
}
