import { describe, expect, it } from 'vitest';
import {
  calculateHitScore,
  comboMultiplierFor,
  depthFactorFor,
  isPerfectHit,
  precisionFactorFor,
  sizeFactorFor,
  speedFactorFor,
  timeFactorFor,
} from '../src/game/logic/scoring';

const base = {
  basePoints: 100,
  speed: 135,
  depth: 1,
  displayScale: 1,
  precisionRatio: 0.8,
  comboCount: 0,
  comboStep: 0.12,
  maxMultiplier: 8,
  remainingRatio: 1,
  eventMultiplier: 1,
  modeFactor: 1,
};

describe('Punkteberechnung', () => {
  it('berechnet alle Faktoren deterministisch', () => {
    const result = calculateHitScore(base);
    expect(result.perfect).toBe(false);
    expect(result.speedFactor).toBe(1.05);
    expect(result.depthFactor).toBe(1.05);
    expect(result.sizeFactor).toBe(1);
    expect(result.precisionFactor).toBe(0.96);
    expect(result.comboMultiplier).toBe(1);
    expect(result.timeFactor).toBe(1);
    expect(result.core).toBe(106);
    expect(result.total).toBe(106);
    expect(result.bonuses).toHaveLength(0);
  });

  it('belohnt Perfect Hits mit 35% Präzisionsfaktor', () => {
    const normal = calculateHitScore(base);
    const perfect = calculateHitScore({ ...base, precisionRatio: 0.2 });
    expect(isPerfectHit(0.42)).toBe(true);
    expect(isPerfectHit(0.43)).toBe(false);
    expect(perfect.perfect).toBe(true);
    expect(perfect.precisionFactor).toBe(1.35);
    expect(perfect.total).toBeGreaterThan(normal.total);
    expect(perfect.total).toBe(149);
  });

  it('senkt den normalen Präzisionsfaktor zum Rand der Hitbox', () => {
    expect(precisionFactorFor(0, false)).toBe(1.1);
    expect(precisionFactorFor(1, false)).toBe(0.92);
    expect(precisionFactorFor(1, true)).toBe(1.35);
  });

  it('erhöht Punkte mit Combo, Tempo, Tiefe und kleinem Ziel', () => {
    const slow = calculateHitScore(base);
    const fast = calculateHitScore({ ...base, speed: 330 });
    expect(fast.total).toBeGreaterThan(slow.total);
    const combo = calculateHitScore({ ...base, comboCount: 10 });
    expect(combo.comboMultiplier).toBe(2.2);
    expect(combo.total).toBeGreaterThan(slow.total);
    const capped = calculateHitScore({ ...base, comboCount: 500 });
    expect(capped.comboMultiplier).toBe(8);
    expect(comboMultiplierFor(500, 0.12, 8)).toBe(8);
    expect(sizeFactorFor(0.75)).toBeGreaterThan(sizeFactorFor(1.25));
    expect(depthFactorFor(1.3)).toBeGreaterThan(depthFactorFor(0.6));
    expect(speedFactorFor(1000)).toBe(1.6);
  });

  it('wendet Schlussphasen- und Eventmultiplikatoren an', () => {
    expect(timeFactorFor(1)).toBe(1);
    expect(timeFactorFor(0.25)).toBe(1);
    expect(timeFactorFor(0)).toBe(1.25);
    const late = calculateHitScore({ ...base, remainingRatio: 0.1, eventMultiplier: 2, modeFactor: 1.1 });
    expect(late.timeFactor).toBe(1.15);
    expect(late.eventMultiplier).toBe(2);
    expect(late.core).toBeGreaterThan(106);
  });

  it('addiert Bonusrichtungen sauber und ignoriert Nullboni', () => {
    const result = calculateHitScore({
      ...base,
      precisionRatio: 0.1,
      bonuses: { streak: 500, multikill: 150, perfectStreak: 0, trickshot: 200 },
    });
    expect(result.bonuses.map((b) => b.key)).toEqual(['streak', 'multikill', 'trickshot']);
    expect(result.total).toBe(result.core + 850);
    expect(result.total).toBeGreaterThanOrEqual(result.core);
  });

  it('bleibt bei absurden Eingaben nichtnegativ und begrenzt', () => {
    const result = calculateHitScore({
      ...base,
      speed: -100,
      depth: -2,
      comboCount: -10,
      remainingRatio: 5,
      eventMultiplier: -2,
      modeFactor: 0,
    });
    expect(result.total).toBeGreaterThanOrEqual(0);
    expect(result.comboMultiplier).toBe(1);
    expect(result.speedFactor).toBeGreaterThanOrEqual(0.95);
  });
});
