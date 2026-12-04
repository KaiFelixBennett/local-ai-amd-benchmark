import type { HitBonusParts, HitScoreResult, RankGrade } from '../types';
import { RANK_ORDER } from '../types';

/**
 * Reine Punkteberechnung – deterministisch und separat testbar.
 * Faktoren: Basiswert, Tempo, Tiefe, Größe, Präzision, Combo, Zeit, Event, Boni.
 */

export const PERFECT_CENTER_NORM = 0.34;

export interface HitScoreInput {
  /** Basispunktwert des Zieltyps */
  base: number;
  /** 0..1 – relative Geschwindigkeit des Ziels */
  speedNorm: number;
  /** 0..1 – scheinbare Tiefe (1 = weit weg / kleiner) */
  depthNorm: number;
  /** 0..1 – Zielgröße (1 = groß) */
  sizeNorm: number;
  /** 0..1 – Trefferabstand vom Hitbox-Zentrum (0 = exakt Mitte) */
  centerOffsetNorm: number;
  /** aktueller Combo-Multiplikator (>= 1) */
  comboMult: number;
  /** 0..1 – Anteil der Restzeit */
  timeLeftNorm: number;
  /** Multiplikator aus aktivem Event / Kette */
  eventMult: number;
  /** optionale Flat-Boni */
  bonuses?: Partial<HitBonusParts>;
  /** überschreibt die globale Perfect-Schwelle (zieltypspezifisch) */
  perfectOverride?: boolean;
}

export function isPerfectHit(centerOffsetNorm: number): boolean {
  return centerOffsetNorm <= PERFECT_CENTER_NORM;
}

export function computeHitScore(input: HitScoreInput): HitScoreResult {
  const speed = clamp01(input.speedNorm);
  const depth = clamp01(input.depthNorm);
  const size = clamp01(input.sizeNorm);
  const time = clamp01(input.timeLeftNorm);
  const mult = Math.max(0, input.comboMult);
  const eventMult = Math.max(0, input.eventMult);

  // Kernwert: kleinere, schnellere, tief fliegende Ziele sind mehr wert.
  const speedFactor = 1 + 0.45 * speed;
  const depthFactor = 1 + 0.35 * depth;
  const sizeFactor = 1.2 - 0.35 * size;
  const timeFactor = 1 + 0.15 * time;

  let core = input.base * speedFactor * depthFactor * sizeFactor * timeFactor;

  // Präzision innerhalb der Hitbox: exakte Mittentreffer bis +25 %.
  const offset = clamp01(input.centerOffsetNorm);
  const precision = 1 + 0.25 * (1 - offset);
  core *= precision;
  core *= mult * eventMult;

  const parts: Partial<HitBonusParts> = {};
  const perfect = input.perfectOverride ?? isPerfectHit(offset);
  let bonusTotal = 0;
  if (input.bonuses) {
    for (const [k, v] of Object.entries(input.bonuses)) {
      if (v && v > 0) {
        parts[k as keyof HitBonusParts] = v;
        bonusTotal += v;
      }
    }
  }
  if (perfect) {
    const p = Math.round(core * 0.3);
    parts.perfect = (parts.perfect ?? 0) + p;
    bonusTotal += p;
  }

  const points = Math.max(1, Math.round(core) + bonusTotal);
  return { points, perfect, parts, core: Math.round(core) };
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** Rangschwellen (aufsteigend für C..SSS) → Grade D..SSS. */
export function rankForScore(score: number, thresholds: number[]): RankGrade {
  let idx = 0;
  for (const t of thresholds) {
    if (score >= t) idx++;
    else break;
  }
  return RANK_ORDER[idx];
}

/** XP-Berechnung pro Runde (für Fortschritt/Level). */
export function xpForRound(summary: {
  score: number;
  accuracy: number;
  perfectHits: number;
  bossesDefeated: number;
}): number {
  const base = Math.floor(summary.score / 100);
  const acc = Math.floor(summary.accuracy * 40);
  return Math.max(
    5,
    base + acc + summary.perfectHits * 2 + summary.bossesDefeated * 25,
  );
}
