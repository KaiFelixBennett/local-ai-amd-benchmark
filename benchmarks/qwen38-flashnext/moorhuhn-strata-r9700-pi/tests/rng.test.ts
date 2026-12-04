import { describe, expect, it } from 'vitest';
import { Rng, dailyKeyFromDate, dailySeedFromDate, hashSeed, mulberry32, shortSeedLabel } from '../src/core/rng';

describe('seeded rng', () => {
  it('is deterministic for the same seed', () => {
    const a = new Rng(12345);
    const b = new Rng(12345);
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('produces different streams for different seeds', () => {
    const a = new Rng(1);
    const b = new Rng(2);
    expect(a.next()).not.toBe(b.next());
  });

  it('stays inside [0,1)', () => {
    const rng = new Rng(99);
    for (let i = 0; i < 5000; i++) {
      const v = rng.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('int() is inclusive on both ends', () => {
    const rng = new Rng(7);
    const seen = new Set<number>();
    for (let i = 0; i < 400; i++) seen.add(rng.int(1, 3));
    expect([...seen].sort()).toEqual([1, 2, 3]);
  });

  it('weighted pick respects zero weights', () => {
    const rng = new Rng(42);
    for (let i = 0; i < 200; i++) {
      const picked = rng.weighted([
        { item: 'never', weight: 0 },
        { item: 'always', weight: 5 },
      ]);
      expect(picked).toBe('always');
    }
  });

  it('weighted pick is deterministic', () => {
    const entries = [
      { item: 'a', weight: 1 },
      { item: 'b', weight: 2 },
      { item: 'c', weight: 3 },
    ];
    const a = new Rng(5);
    const b = new Rng(5);
    const seqA = Array.from({ length: 50 }, () => a.weighted(entries));
    const seqB = Array.from({ length: 50 }, () => b.weighted(entries));
    expect(seqA).toEqual(seqB);
  });

  it('fork creates an independent but reproducible stream', () => {
    const base = new Rng(1000);
    const f1 = base.fork('bird');
    const f2 = new Rng(1000).fork('bird');
    expect(f1.next()).toBe(f2.next());
    expect(new Rng(1000).fork('other').next()).not.toBe(f2.next());
  });

  it('shuffle is deterministic and preserves members', () => {
    const a = new Rng(31).shuffle([1, 2, 3, 4, 5, 6]);
    const b = new Rng(31).shuffle([1, 2, 3, 4, 5, 6]);
    expect(a).toEqual(b);
    expect([...a].sort((x, y) => x - y)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('hashSeed is stable across calls', () => {
    expect(hashSeed('MMF-DAILY-2025-01-01')).toBe(hashSeed('MMF-DAILY-2025-01-01'));
    expect(hashSeed('MMF-DAILY-2025-01-01')).not.toBe(hashSeed('MMF-DAILY-2025-01-02'));
  });

  it('mulberry32 does not degenerate into a constant', () => {
    const gen = mulberry32(0);
    const values = new Set<number>();
    for (let i = 0; i < 1000; i++) values.add(gen());
    expect(values.size).toBeGreaterThan(900);
  });
});

describe('daily challenge seed', () => {
  it('is stable for a given calendar date', () => {
    const date = new Date(2025, 5, 13, 13, 37, 12);
    expect(dailySeedFromDate(date)).toBe(dailySeedFromDate(new Date(2025, 5, 13, 0, 0, 0)));
  });

  it('changes between dates', () => {
    const a = dailySeedFromDate(new Date(2025, 5, 13));
    const b = dailySeedFromDate(new Date(2025, 5, 14));
    expect(a).not.toBe(b);
  });

  it('builds a sortable date key', () => {
    expect(dailyKeyFromDate(new Date(2025, 0, 5))).toBe('2025-01-05');
    expect(dailyKeyFromDate(new Date(2025, 10, 30))).toBe('2025-11-30');
  });

  it('renders a short readable seed label', () => {
    const label = shortSeedLabel(dailySeedFromDate(new Date(2025, 2, 3)));
    expect(label).toMatch(/^[0-9A-Z]{7,}$/);
  });
});
