/**
 * Punktberechnung. Rein deterministisch und unabhängig von der Darstellung.
 */
import { SCORING, type TargetDef } from './config';
import type { ScoreBreakdown } from './types';

export type HitContext = {
  target: TargetDef;
  /** Aktuelle Geschwindigkeit in px/s. */
  speed: number;
  /** Tiefenskala (0.55 = weit hinten, 1.3 = ganz vorn). */
  depth: number;
  /** 0 = Zentrum, 1 = Rand der Hitbox. */
  proximity: number;
  perfect: boolean;
  comboMultiplier: number;
  timeLeftSec: number;
  eventMul: number;
  phaseMul: number;
  modeMul: number;
  perfectMul: number;
  /** Treffer auf Rüstung (kein Abschuss). */
  armorHit: boolean;
  /** Reaktionszeit seit Erscheinen des Ziels in ms. */
  reactionMs: number;
  /** Aktiviert den Longshot-/Trickshot-Bonus. */
  longshot: boolean;
  trickshot: boolean;
  /** Anzahl zusätzlicher Ziele im Multikill-Fenster. */
  multiKillExtra: number;
  /** Bereits angesammelte Treffer ohne Fehlschuss. */
  streakNoMiss: number;
};

export type ScoreOptions = {
  /** Zusätzliche, bereits berechnete Boni (z. B. Schwarm). */
  extraBonuses?: { label: string; value: number }[];
};

export function computeHitScore(ctx: HitContext, opts: ScoreOptions = {}): ScoreBreakdown {
  if (ctx.armorHit) {
    const value = Math.round(SCORING.armorHitScore * ctx.comboMultiplier);
    return {
      base: SCORING.armorHitScore,
      speed: 1,
      depth: 1,
      size: 1,
      precision: 1,
      combo: ctx.comboMultiplier,
      time: 1,
      event: 1,
      bonuses: [],
      total: value,
    };
  }

  const bonuses: { label: string; value: number }[] = [];
  const speedMul = clamp(
    1 + ((ctx.speed - SCORING.speedRef) / SCORING.speedRef) * 0.5,
    0.8,
    SCORING.speedMaxMul,
  );
  const depthFactor = clamp((1 - ctx.depth) / 0.45, 0, 1);
  const depthMul = 1 + (ctx.target.depthBonus - 1) * depthFactor;
  const sizeMul = clamp(1 + ((48 - ctx.target.hitRadius) / 48) * 0.8, 0.9, 1.6);
  const precisionMul = ctx.perfect
    ? ctx.perfectMul
    : 1 + (SCORING.precisionMaxMul - 1) * (1 - clamp(ctx.proximity, 0, 1));
  const timeMul =
    ctx.timeLeftSec >= 0 && ctx.timeLeftSec <= SCORING.timeBonusLastSec ? SCORING.timeBonusMul : 1;

  let base = ctx.target.baseScore;
  const isTrickster = ctx.target.traits.includes('trickster');
  if (isTrickster) {
    // Täuscher: konstanter Abzug, unabhängig von Multiplikatoren.
    return {
      base,
      speed: 1,
      depth: 1,
      size: 1,
      precision: 1,
      combo: 1,
      time: 1,
      event: 1,
      bonuses: [{ label: 'trickster', value: base }],
      total: base,
    };
  }

  let product = base * speedMul * depthMul * sizeMul * precisionMul * ctx.comboMultiplier * timeMul;
  product *= ctx.eventMul * ctx.phaseMul * ctx.modeMul;

  if (ctx.longshot) {
    const v = Math.round(SCORING.longshotBonus * ctx.comboMultiplier);
    bonuses.push({ label: 'longshot', value: v });
    product += v;
  }
  if (ctx.trickshot) {
    const v = Math.round(SCORING.trickshotBonus * ctx.comboMultiplier);
    bonuses.push({ label: 'trickshot', value: v });
    product += v;
  }
  if (ctx.multiKillExtra > 0) {
    const v = Math.round(SCORING.multiKillBonusPerExtra * ctx.multiKillExtra * ctx.comboMultiplier);
    bonuses.push({ label: 'multikill', value: v });
    product += v;
  }
  if (ctx.streakNoMiss > 0 && ctx.streakNoMiss % SCORING.streakStep === 0) {
    const v = Math.round(SCORING.streakBonus * (ctx.streakNoMiss / SCORING.streakStep));
    bonuses.push({ label: 'streak', value: v });
    product += v;
  }
  if (ctx.reactionMs > 0 && ctx.reactionMs <= SCORING.reactionFastMs) {
    const v = SCORING.reactionFastBonus;
    bonuses.push({ label: 'quickdraw', value: v });
    product += v;
  }
  for (const b of opts.extraBonuses ?? []) {
    bonuses.push(b);
    product += b.value;
  }
  base = Math.round(base);
  return {
    base,
    speed: round2(speedMul),
    depth: round2(depthMul),
    size: round2(sizeMul),
    precision: round2(precisionMul),
    combo: ctx.comboMultiplier,
    time: round2(timeMul),
    event: round2(ctx.eventMul * ctx.phaseMul * ctx.modeMul),
    bonuses,
    total: Math.round(product),
  };
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function easeOutCubic(t: number): number {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u;
}

export function easeInOutQuad(t: number): number {
  const u = clamp(t, 0, 1);
  return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
}

export function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const u = clamp(t, 0, 1);
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
}
