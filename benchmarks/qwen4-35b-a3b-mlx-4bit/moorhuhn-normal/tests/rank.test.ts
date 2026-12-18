import { describe, expect, it } from 'vitest';
import { RANK_THRESHOLDS } from '../src/config/balance';
import { RANK_ORDER, computeRank, isBetterRank, rankIndex, rankProgress } from '../src/systems/rank';

const classic = RANK_THRESHOLDS.classic;

describe('rank computation', () => {
  it('maps scores to the right rank', () => {
    expect(computeRank(0, classic)).toBe('D');
    expect(computeRank(3999, classic)).toBe('D');
    expect(computeRank(4000, classic)).toBe('C');
    expect(computeRank(8999, classic)).toBe('C');
    expect(computeRank(9000, classic)).toBe('B');
    expect(computeRank(15000, classic)).toBe('A');
    expect(computeRank(22000, classic)).toBe('S');
    expect(computeRank(30000, classic)).toBe('SS');
    expect(computeRank(40000, classic)).toBe('SSS');
    expect(computeRank(999999, classic)).toBe('SSS');
  });

  it('rank order is D → SSS', () => {
    expect(RANK_ORDER).toEqual(['D', 'C', 'B', 'A', 'S', 'SS', 'SSS']);
  });

  it('progress goes from 0 to 1 within a rank band', () => {
    expect(rankProgress(4000, classic)).toBe(0); // start of C
    expect(rankProgress(6500, classic)).toBeCloseTo(0.5); // halfway C→B
    expect(rankProgress(9000, classic)).toBe(0); // start of B → 0 progress
    expect(rankProgress(50000, classic)).toBe(1); // SSS = max
  });

  it('isBetterRank compares correctly', () => {
    expect(isBetterRank('S', 'A')).toBe(true);
    expect(isBetterRank('A', 'S')).toBe(false);
    expect(isBetterRank('SSS', 'SS')).toBe(true);
    expect(isBetterRank('D', 'D')).toBe(false);
  });

  it('rankIndex orders ranks', () => {
    expect(rankIndex('D')).toBe(0);
    expect(rankIndex('SSS')).toBe(6);
  });

  it('every mode has strictly increasing thresholds', () => {
    for (const mode of Object.keys(RANK_THRESHOLDS) as (keyof typeof RANK_THRESHOLDS)[]) {
      const th = RANK_THRESHOLDS[mode];
      let prev = -1;
      for (const r of RANK_ORDER) {
        const v = th[r];
        expect(v).toBeGreaterThan(prev);
        prev = v;
      }
    }
  });
});