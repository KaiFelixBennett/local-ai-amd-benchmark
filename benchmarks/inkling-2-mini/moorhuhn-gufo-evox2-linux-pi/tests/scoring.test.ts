import { describe, it, expect } from 'vitest';
import { calcPoints, comboMultiplier, isPerfectHit, computeRank, rankProgress, xpToLevel, xpForLevel } from '../src/core/scoring';
import { MODES } from '../src/core/config';

describe('comboMultiplier', () => {
  it('is 1 at 0 combo', () => {
    expect(comboMultiplier(0)).toBe(1);
  });

  it('scales with combo tiers, capped', () => {
    expect(comboMultiplier(5)).toBeGreaterThan(1);
    const mid = comboMultiplier(15);
    const bonused = comboMultiplier(200);
    expect(bonused).toBeGreaterThanOrEqual(mid);
    expect(bonused).toBeLessThanOrEqual(6);
  });

  it('never exceeds the cap', () => {
    expect(comboMultiplier(1000)).toBeLessThanOrEqual(6);
  });
});

describe('isPerfectHit', () => {
  it('is true only for precise inner hits', () => {
    expect(isPerfectHit(0)).toBe(true);
    expect(isPerfectHit(0.36)).toBe(true);
    expect(isPerfectHit(0.9)).toBe(false);
  });
});

describe('calcPoints', () => {
  const input = (over: Partial<Parameters<typeof calcPoints>[0]> = {}) => ({
    basePoints: 100,
    speed: 0,
    size: 1,
    depth: 2,
    precision: 0.5,
    comboMultiplier: 1,
    eventMultiplier: 1,
    perfect: false,
    longshot: false,
    trickshot: false,
    multikill: false,
    warmsCompleted: false,
    perfectStreak: false,
    ...over,
  });

  it('returns the base points when nothing applies', () => {
    const r = calcPoints(input());
    expect(r.total).toBeGreaterThanOrEqual(100);
  });

  it('perfect hits add bonus', () => {
    const plain = calcPoints(input());
    const perfect = calcPoints(input({ perfect: true, precision: 0 }));
    expect(perfect.total).toBeGreaterThan(plain.total);
  });

  it('combo multiplier increases the total', () => {
    const plain = calcPoints(input());
    const combo = calcPoints(input({ comboMultiplier: 3 }));
    expect(combo.total).toBeGreaterThan(plain.total);
  });

  it('event multiplier increases the total', () => {
    const plain = calcPoints(input());
    const event = calcPoints(input({ eventMultiplier: 2.5 }));
    expect(event.total).toBeGreaterThan(plain.total);
  });

  it('is capped', () => {
    const huge = calcPoints(input({ basePoints: 100000, comboMultiplier: 6, eventMultiplier: 5, perfect: true }));
    expect(huge.total).toBeLessThanOrEqual(999999);
  });

  it('parallels reference: a weak shot must be worth less than a perfect one', () => {
    const weak = calcPoints(input({ precision: 0.9, size: 1.2, speed: 0 }));
    const strong = calcPoints(input({ precision: 0, size: 0.6, speed: 300, perfect: true }));
    expect(strong.total).toBeGreaterThan(weak.total);
  });
});

describe('computeRank / rankProgress', () => {
  const classic = MODES.classic;

  it('low score yields a low rank', () => {
    expect(computeRank(0, classic)).toBe('D');
    expect(computeRank(100, classic)).toBe('D');
  });

  it('high score yields a high rank', () => {
    expect(computeRank(50_000, classic)).toBe('SSS');
  });

  it('ranks increase monotonically', () => {
    const thresholds = [0, 1500, 3000, 5000, 8000, 12000, 21000];
    const ranks = thresholds.map((t) => computeRank(t, classic));
    const order = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
    for (let i = 1; i < ranks.length; i++) {
      expect(order.indexOf(ranks[i]!)).toBeGreaterThanOrEqual(order.indexOf(ranks[i - 1]!));
    }
  });

  it('rankProgress reports next rank and progress', () => {
    const p = rankProgress(1_500, classic);
    expect(p.rank).toBeDefined();
  });
});

describe('xp curves', () => {
  it('xpForLevel increases with level', () => {
    expect(xpForLevel(2)).toBeGreaterThan(xpForLevel(1));
    expect(xpForLevel(1)).toBe(400);
    expect(xpForLevel(2)).toBe(400 + 650);
  });

  it('xpToLevel returns level 1 with 0 xp', () => {
    const info = xpToLevel(0);
    expect(info.level).toBe(1);
  });

  it('xpToLevel advances with more xp', () => {
    expect(xpToLevel(10_000).level).toBeGreaterThan(xpToLevel(100).level);
  });
});
