import { describe, expect, it } from 'vitest';
import { accuracy, calculateRank, calculateScore, emptyStats } from './scoring';
import type { ScoreInput } from './types';

const input: ScoreInput = {
  base: 100,
  speed: 200,
  depth: 0.5,
  size: 1,
  referenceSize: 1,
  precision: 0.5,
  perfect: false,
  combo: 0,
  remainingRatio: 0.5,
  eventMultiplier: 1,
  flatBonus: 0,
};

describe('Punkteberechnung', () => {
  it('belohnt Perfect Hits und Combos', () => {
    const normal = calculateScore(input);
    const perfect = calculateScore({ ...input, perfect: true, precision: 1, combo: 20 });
    expect(perfect.total).toBeGreaterThan(normal.total);
    expect(perfect.total).toBeGreaterThan(perfect.base);
  });

  it('berücksichtigt Event und flache Boni', () => {
    const result = calculateScore({ ...input, eventMultiplier: 2, flatBonus: 500 });
    expect(result.event).toBeGreaterThan(0);
    expect(result.bonus).toBe(500);
    expect(result.total).toBeGreaterThan(calculateScore(input).total + 500);
  });

  it('berechnet Trefferquote ohne Division durch null', () => {
    expect(accuracy(emptyStats())).toBe(0);
    expect(accuracy({ hits: 8, shots: 10 })).toBe(80);
  });

  it('vergibt Rang von D bis SSS', () => {
    expect(calculateRank(0, 0, 0)).toBe('D');
    expect(calculateRank(60000, 90, 100)).toBe('SSS');
    expect(calculateRank(100, 20, 1)).toBe('D');
  });
});
