import { describe, expect, it } from 'vitest';
import { dailyKey, dailySeed, hashString, Rng } from '../src/core/rng';

describe('Rng determinism', () => {
  it('same seed → same sequence', () => {
    const a = new Rng(12345);
    const b = new Rng(12345);
    for (let i = 0; i < 100; i++) {
      expect(a.next()).toBe(b.next());
    }
  });

  it('different seeds diverge', () => {
    const a = new Rng(1);
    const b = new Rng(2);
    let same = 0;
    for (let i = 0; i < 50; i++) if (a.next() === b.next()) same++;
    expect(same).toBeLessThan(5);
  });

  it('respects ranges', () => {
    const r = new Rng(42);
    for (let i = 0; i < 500; i++) {
      const v = r.range(-5, 5);
      expect(v).toBeGreaterThanOrEqual(-5);
      expect(v).toBeLessThan(5);
      const iv = r.int(1, 6);
      expect(iv).toBeGreaterThanOrEqual(1);
      expect(iv).toBeLessThanOrEqual(6);
    }
  });

  it('weighted picks respect zero weights', () => {
    const r = new Rng(7);
    for (let i = 0; i < 200; i++) {
      const pick = r.weighted(['a', 'b'], [1, 0]);
      expect(pick).toBe('a');
    }
  });

  it('fork produces independent but deterministic streams', () => {
    const r = new Rng(99);
    const f1 = r.fork(1);
    const f2 = new Rng(99).fork(1);
    expect(f1.next()).toBe(f2.next());
    expect(f1.next()).toBe(f2.next());
  });

  it('handles zero seed gracefully', () => {
    const r = new Rng(0);
    const v = r.next();
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThan(1);
  });
});

describe('hashing & daily seed', () => {
  it('hashString is stable', () => {
    expect(hashString('moorland')).toBe(hashString('moorland'));
    expect(hashString('moorland')).not.toBe(hashString('moorlanf'));
  });

  it('daily seed is reproducible for the same day', () => {
    const d = new Date('2026-12-21T10:00:00Z');
    const s1 = dailySeed(d, 'classic');
    const s2 = dailySeed(new Date('2026-12-21T23:59:59Z'), 'classic');
    expect(s1).toBe(s2);
  });

  it('daily seed differs between days', () => {
    const s1 = dailySeed(new Date('2026-12-21T10:00:00Z'), 'classic');
    const s2 = dailySeed(new Date('2026-12-22T10:00:00Z'), 'classic');
    expect(s1).not.toBe(s2);
  });

  it('daily seed differs between modes', () => {
    const d = new Date('2026-12-21T10:00:00Z');
    expect(dailySeed(d, 'classic')).not.toBe(dailySeed(d, 'blitz'));
  });

  it('dailyKey is UTC based', () => {
    expect(dailyKey(new Date('2026-01-05T00:30:00Z'))).toBe('2026-01-05');
    expect(dailyKey(new Date('2026-12-31T23:59:59Z'))).toBe('2026-12-31');
  });
});
