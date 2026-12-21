import { describe, it, expect } from 'vitest';
import { createRng, getDailySeed, hashStringToSeed, randomInt, todayKey } from './rng';

describe('RNG', () => {
  it('is deterministic for same seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it('different seeds differ', () => {
    expect(createRng(1)()).not.toBe(createRng(2)());
  });
  it('values in [0,1)', () => {
    const rng = createRng(7);
    for (let i = 0; i < 100; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it('daily seed deterministic and date-dependent', () => {
    expect(getDailySeed('2026-01-01')).toBe(getDailySeed('2026-01-01'));
    expect(getDailySeed('2026-01-01')).not.toBe(getDailySeed('2026-01-02'));
    expect(getDailySeed('2026-01-01')).toBe(hashStringToSeed('moorland-daily-2026-01-01'));
  });
  it('randomInt within bounds', () => {
    const rng = createRng(123);
    for (let i = 0; i < 50; i++) {
      const v = randomInt(rng, 3, 7);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(7);
    }
  });
  it('todayKey format', () => {
    expect(todayKey(new Date(Date.UTC(2026, 0, 5)))).toBe('2026-01-05');
  });
});