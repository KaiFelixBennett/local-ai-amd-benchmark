import { describe, expect, it } from 'vitest';
import { dailyKey, dailySeed, hashString, SeededRandom } from './rng';

describe('Seed-basierter Zufall', () => {
  it('ist für denselben Seed reproduzierbar', () => {
    const a = new SeededRandom(12345);
    const b = new SeededRandom(12345);
    expect(Array.from({ length: 20 }, () => a.next())).toEqual(
      Array.from({ length: 20 }, () => b.next()),
    );
  });

  it('hasht Strings stabil', () => {
    expect(hashString('moor')).toBe(hashString('moor'));
    expect(hashString('moor')).not.toBe(hashString(' Moor'));
  });

  it('erzeugt daily seeds pro Kalendertag', () => {
    const date = new Date(2026, 0, 15, 12);
    expect(dailySeed(date)).toBe(dailySeed(new Date(2026, 0, 15, 23)));
    expect(dailySeed(date)).not.toBe(dailySeed(new Date(2026, 0, 16, 12)));
    expect(dailyKey(date)).toBe('2026-01-15');
  });
});
