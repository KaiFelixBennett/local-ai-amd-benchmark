import { describe, expect, it } from 'vitest';
import { computeHitScore, isPerfectHit, rankForScore, xpForRound } from '../src/core/scoring';

const base = {
  base: 100,
  speedNorm: 0.5,
  depthNorm: 0.5,
  sizeNorm: 0.5,
  centerOffsetNorm: 0.5,
  comboMult: 1,
  timeLeftNorm: 0.5,
  eventMult: 1,
};

describe('Punkteberechnung', () => {
  it('Center-Hit ist Perfect Hit', () => {
    expect(isPerfectHit(0.2)).toBe(true);
    expect(isPerfectHit(0.9)).toBe(false);
    const r = computeHitScore({ ...base, centerOffsetNorm: 0.1 });
    expect(r.perfect).toBe(true);
    expect(r.parts.perfect).toBeGreaterThan(0);
  });

  it('Perfect Hit bringt mehr als Randtreffer', () => {
    const perfect = computeHitScore({ ...base, centerOffsetNorm: 0.05 });
    const edge = computeHitScore({ ...base, centerOffsetNorm: 0.95 });
    expect(perfect.points).toBeGreaterThan(edge.points);
  });

  it('Combo-Multiplikator wirkt linear', () => {
    const m1 = computeHitScore({ ...base, centerOffsetNorm: 0.5 });
    const m3 = computeHitScore({ ...base, centerOffsetNorm: 0.5, comboMult: 3 });
    expect(m3.core).toBeCloseTo(m1.core * 3, -1);
  });

  it('kleine und schnelle Ziele sind mehr wert', () => {
    const slowBig = computeHitScore({ ...base, speedNorm: 0, sizeNorm: 1, depthNorm: 0 });
    const fastSmall = computeHitScore({ ...base, speedNorm: 1, sizeNorm: 0, depthNorm: 1 });
    expect(fastSmall.core).toBeGreaterThan(slowBig.core);
  });

  it('Event-Multiplikator wird angewandt', () => {
    const e1 = computeHitScore(base);
    const e2 = computeHitScore({ ...base, eventMult: 2 });
    expect(e2.core).toBeCloseTo(e1.core * 2, -1);
  });

  it('Flat-Boni werden addiert und min. 1 Punkt', () => {
    const r = computeHitScore({ ...base, bonuses: { multikill: 120, longshot: 100 } });
    expect(r.points).toBeGreaterThanOrEqual(r.core + 220);
    const tiny = computeHitScore({ ...base, base: 0, comboMult: 0, eventMult: 0 });
    expect(tiny.points).toBe(1);
  });
});

describe('Rangberechnung', () => {
  const thresholds = [1000, 2000, 3000, 4000, 5000, 6000];
  it('D unterhalb der ersten Schwelle', () => {
    expect(rankForScore(500, thresholds)).toBe('D');
  });
  it('SSS ab letzter Schwelle', () => {
    expect(rankForScore(6000, thresholds)).toBe('SSS');
    expect(rankForScore(99999, thresholds)).toBe('SSS');
  });
  it('schrittweise Grade', () => {
    expect(rankForScore(1500, thresholds)).toBe('C');
    expect(rankForScore(2500, thresholds)).toBe('B');
    expect(rankForScore(5500, thresholds)).toBe('SS');
  });
});

describe('XP-Berechnung', () => {
  it('wächst mit Score und Genauigkeit', () => {
    const low = xpForRound({ score: 1000, accuracy: 0.5, perfectHits: 0, bossesDefeated: 0 });
    const high = xpForRound({ score: 20000, accuracy: 0.9, perfectHits: 10, bossesDefeated: 1 });
    expect(high).toBeGreaterThan(low);
    expect(xpForRound({ score: 0, accuracy: 0, perfectHits: 0, bossesDefeated: 0 })).toBe(5);
  });
});
