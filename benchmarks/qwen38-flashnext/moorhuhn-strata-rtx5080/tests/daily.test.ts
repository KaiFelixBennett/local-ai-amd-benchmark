import { describe, expect, it } from 'vitest';
import { dailyKey, dailySeedForKey, dailySeed } from '../src/core/dailySeed';

describe('Daily Challenge Seed', () => {
  it('dailyKey hat Format YYYY-MM-DD', () => {
    const key = dailyKey(new Date(2026, 10, 5));
    expect(key).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(key).toBe('2026-11-05');
  });

  it('Seed ist pro Tag stabil und reproduzierbar', () => {
    const s1 = dailySeedForKey('2026-11-05');
    const s2 = dailySeedForKey('2026-11-05');
    expect(s1).toBe(s2);
    expect(Number.isInteger(s1)).toBe(true);
    expect(s1).toBeGreaterThanOrEqual(0);
  });

  it('verschiedene Tage liefern verschiedene Seeds', () => {
    expect(dailySeedForKey('2026-11-05')).not.toBe(dailySeedForKey('2026-11-06'));
  });

  it('dailySeed(Date) nutzt dailyKey', () => {
    const d = new Date(2026, 0, 15);
    expect(dailySeed(d)).toBe(dailySeedForKey(dailyKey(d)));
  });
});
