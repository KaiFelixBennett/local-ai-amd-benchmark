import { describe, expect, it } from 'vitest';
import {
  accuracy,
  comboAfterHit,
  comboAfterMiss,
  comboMultiplier,
  comboWindowAfterMiss,
  computeHitScore,
  isPerfectHit,
  rankFor,
  summarizeRun,
} from '../src/core/scoring';

const baseInput = {
  basePoints: 100,
  speed: 300,
  speedRange: [150, 900] as [number, number],
  depth: 0.5,
  size: 80,
  sizeRange: [40, 160] as [number, number],
  distanceFromCenter: 30,
  innerRadius: 20,
  combo: 0,
  timeRemaining: 60,
  timeTotal: 120,
  eventMultiplier: 1,
};

describe('hit scoring', () => {
  it('rewards fast, close, small and precise targets', () => {
    const baseline = computeHitScore(baseInput);
    const fast = computeHitScore({ ...baseInput, speed: 900 });
    const close = computeHitScore({ ...baseInput, depth: 1 });
    const small = computeHitScore({ ...baseInput, size: 40 });
    const perfect = computeHitScore({ ...baseInput, distanceFromCenter: 5 });
    expect(fast.total).toBeGreaterThan(baseline.total);
    expect(close.total).toBeGreaterThan(baseline.total);
    expect(small.total).toBeGreaterThan(baseline.total);
    expect(perfect.total).toBeGreaterThan(baseline.total);
    expect(perfect.perfect).toBe(true);
  });

  it('applies combo, event and flat bonuses', () => {
    const combo = computeHitScore({ ...baseInput, combo: 20 });
    const event = computeHitScore({ ...baseInput, eventMultiplier: 2 });
    const flat = computeHitScore({ ...baseInput, flatBonus: 500 });
    expect(combo.total).toBeGreaterThan(computeHitScore(baseInput).total);
    expect(event.total).toBeGreaterThan(computeHitScore(baseInput).total);
    expect(flat.total - computeHitScore(baseInput).total).toBe(500);
  });

  it('flags perfect hits by inner radius', () => {
    expect(isPerfectHit(10, 20)).toBe(true);
    expect(isPerfectHit(21, 20)).toBe(false);
  });

  it('never returns a negative score', () => {
    expect(computeHitScore({ ...baseInput, basePoints: 0 }).total).toBe(0);
  });
});

describe('combo logic', () => {
  it('increments per hit and twice for perfect hits', () => {
    expect(comboAfterHit(5, false)).toBe(6);
    expect(comboAfterHit(5, true)).toBe(7);
  });

  it('grows the multiplier in steps and caps it', () => {
    expect(comboMultiplier(0)).toBe(1);
    expect(comboMultiplier(4)).toBe(1);
    expect(comboMultiplier(5)).toBe(1.5);
    expect(comboMultiplier(25)).toBe(3.5);
    expect(comboMultiplier(1000)).toBe(6);
  });

  it('reduces combo on misses but never below zero', () => {
    expect(comboAfterMiss(3)).toBe(2);
    expect(comboAfterMiss(0)).toBe(0);
    expect(comboAfterMiss(5, 2)).toBe(3);
  });

  it('shrinks the combo window but respects the floor', () => {
    expect(comboWindowAfterMiss(2400, 2400)).toBe(1968);
    expect(comboWindowAfterMiss(950, 2400)).toBe(900);
  });
});

describe('rank calculation', () => {
  it('maps par ratios onto D through SSS', () => {
    expect(rankFor(0, 48000).rank).toBe('D');
    expect(rankFor(20000, 48000).rank).toBe('C');
    expect(rankFor(28000, 48000).rank).toBe('B');
    expect(rankFor(37000, 48000).rank).toBe('A');
    expect(rankFor(46000, 48000).rank).toBe('S');
    expect(rankFor(56000, 48000).rank).toBe('SS');
    expect(rankFor(66000, 48000).rank).toBe('SSS');
  });

  it('is safe with a zero par', () => {
    expect(rankFor(100, 0).rank).toBe('SSS');
  });
});

describe('accuracy and run summary', () => {
  it('clamps accuracy and handles zero shots', () => {
    expect(accuracy(5, 10)).toBe(0.5);
    expect(accuracy(0, 0)).toBe(0);
    expect(accuracy(12, 10)).toBe(1);
  });

  it('produces xp, currency and a rank', () => {
    const summary = summarizeRun({
      score: 50000,
      hits: 80,
      shots: 100,
      perfects: 20,
      bestCombo: 30,
      bestHit: 4200,
      par: 48000,
    });
    expect(summary.rank).toBe('S');
    expect(summary.accuracy).toBe(0.8);
    expect(summary.xp).toBeGreaterThan(2000);
    expect(summary.currency).toBeGreaterThan(100);
  });
});
