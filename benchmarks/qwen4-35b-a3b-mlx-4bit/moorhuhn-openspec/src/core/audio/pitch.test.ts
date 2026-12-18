import { describe, expect, it } from 'vitest';
import { createRng } from '../rng/seeded-rng';
import { pitchMultiplier } from './pitch';

describe('pitchMultiplier', () => {
  it('stays within the spread', () => {
    const rng = createRng(1234);
    for (let i = 0; i < 500; i++) {
      const value = pitchMultiplier(rng, 0.06);
      expect(value).toBeGreaterThanOrEqual(0.94);
      expect(value).toBeLessThanOrEqual(1.06);
    }
  });

  it('is deterministic for the same seed and stream position', () => {
    const a = createRng(777);
    const b = createRng(777);
    for (let i = 0; i < 20; i++) {
      expect(pitchMultiplier(a, 0.05)).toBe(pitchMultiplier(b, 0.05));
    }
  });

  it('returns exactly 1 for a zero spread and clamps negative spreads', () => {
    const rng = createRng(1);
    expect(pitchMultiplier(rng, 0)).toBe(1);
    expect(pitchMultiplier(rng, -0.5)).toBe(1);
  });
});