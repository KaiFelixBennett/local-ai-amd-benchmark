import { describe, expect, it } from 'vitest';
import { dailySeedFor, todayKey } from './daily-seed';

describe('daily-seed', () => {
  it('formats the local date as YYYY-MM-DD', () => {
    expect(todayKey(new Date(2026, 11, 17))).toBe('2026-12-17');
    expect(todayKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('is deterministic for the same key', () => {
    expect(dailySeedFor('2026-12-17')).toBe(dailySeedFor('2026-12-17'));
  });

  it('differs across keys', () => {
    const seeds = new Set([
      dailySeedFor('2026-12-16'),
      dailySeedFor('2026-12-17'),
      dailySeedFor('2026-12-18'),
      dailySeedFor('2027-01-01'),
    ]);
    expect(seeds.size).toBe(4);
  });

  it('produces uint32 seeds', () => {
    for (let day = 1; day <= 28; day++) {
      const seed = dailySeedFor(`2026-02-${`${day}`.padStart(2, '0')}`);
      expect(seed).toBeGreaterThanOrEqual(0);
      expect(seed).toBeLessThanOrEqual(0xffffffff);
      expect(Number.isInteger(seed)).toBe(true);
    }
  });
});