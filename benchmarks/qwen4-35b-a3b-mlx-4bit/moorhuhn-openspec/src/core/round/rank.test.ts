import { describe, expect, it } from 'vitest';
import { RANK_THRESHOLDS, rankForScore } from './rank';

describe('rankForScore', () => {
  it('returns D below the first step', () => {
    expect(rankForScore(0)).toBe('D');
    expect(rankForScore(3499)).toBe('D');
  });

  it('returns the highest threshold reached', () => {
    expect(rankForScore(3500)).toBe('C');
    expect(rankForScore(6500)).toBe('B');
    expect(rankForScore(10_000)).toBe('A');
    expect(rankForScore(15_000)).toBe('S');
    expect(rankForScore(21_000)).toBe('SS');
    expect(rankForScore(28_000)).toBe('SSS');
    expect(rankForScore(99_999)).toBe('SSS');
  });

  it('covers every rank exactly once', () => {
    const ranks = RANK_THRESHOLDS.map((t) => t.rank);
    expect(new Set(ranks).size).toBe(ranks.length);
    expect(ranks).toEqual(['D', 'C', 'B', 'A', 'S', 'SS', 'SSS']);
  });
});