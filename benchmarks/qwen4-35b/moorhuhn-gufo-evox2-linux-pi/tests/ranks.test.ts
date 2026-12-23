import { describe, expect, it } from 'vitest';
import { computeRank, isTopRank, RANKS, rankIndex } from '../src/systems/ranks';
import type { RankId } from '../src/core/types';

const ordered = (a: RankId, b: RankId) => rankIndex(a) < rankIndex(b);

describe('rank computation', () => {
  it('low scores yield low ranks', () => {
    const r = computeRank({ score: 100, mode: 'classic', accuracy: 0.5, bestCombo: 0 });
    expect(r).toBe('D');
  });

  it('higher scores yield higher ranks', () => {
    let prev = rankIndex('D');
    for (const score of [3000, 7000, 12000, 19000, 28000, 40000]) {
      const r = computeRank({ score, mode: 'classic', accuracy: 0.6, bestCombo: 5 });
      expect(rankIndex(r)).toBeGreaterThanOrEqual(prev);
      prev = rankIndex(r);
    }
  });

  it('accuracy can lift the rank', () => {
    const sloppy = computeRank({ score: 10_000, mode: 'classic', accuracy: 0.2, bestCombo: 0 });
    const sharp = computeRank({ score: 10_000, mode: 'classic', accuracy: 0.95, bestCombo: 10 });
    expect(rankIndex(sharp)).toBeGreaterThanOrEqual(rankIndex(sloppy));
  });

  it('terrible accuracy sinks the rank at most one step', () => {
    const base = computeRank({ score: 12_000, mode: 'classic', accuracy: 0.5, bestCombo: 0 });
    const bad = computeRank({ score: 12_000, mode: 'classic', accuracy: 0.1, bestCombo: 0 });
    expect(rankIndex(base) - rankIndex(bad)).toBeLessThanOrEqual(1);
  });

  it('blitz thresholds are lower than classic', () => {
    const classic = computeRank({ score: 8000, mode: 'classic', accuracy: 0.5, bestCombo: 0 });
    const blitz = computeRank({ score: 8000, mode: 'blitz', accuracy: 0.5, bestCombo: 0 });
    expect(rankIndex(blitz)).toBeGreaterThanOrEqual(rankIndex(classic));
  });

  it('rank list is ordered and top ranks detected', () => {
    for (let i = 1; i < RANKS.length; i++) {
      expect(ordered(RANKS[i - 1], RANKS[i])).toBe(true);
    }
    expect(isTopRank('S')).toBe(true);
    expect(isTopRank('SSS')).toBe(true);
    expect(isTopRank('A')).toBe(false);
  });

  it('max rank is SSS', () => {
    const r = computeRank({ score: 100_000, mode: 'classic', accuracy: 1, bestCombo: 100 });
    expect(r).toBe('SSS');
  });
});
