import { describe, it, expect } from 'vitest';
import { makeRng, mulberry32, hashString, dailySeed, runSeed, todayLocalDateStr } from '../src/core/rng';

describe('rng', () => {
  it('mulberry32 is deterministic for the same seed', () => {
    const a = mulberry32(123);
    const b = mulberry32(123);
    for (let i = 0; i < 100; i++) expect(a()).toBe(b());
  });

  it('mulberry32 returns values in [0, 1)', () => {
    const r = mulberry32(42);
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('different seeds give different streams', () => {
    const a = mulberry32(1);
    const b = mulberry32(2);
    const seqA = Array.from({ length: 20 }, () => a());
    const seqB = Array.from({ length: 20 }, () => b());
    expect(seqA).not.toEqual(seqB);
  });

  it('makeRng int/pick/chance behave within ranges', () => {
    const r = makeRng(7);
    for (let i = 0; i < 200; i++) {
      const v = r.int(3, 9);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(9);
      expect(Number.isInteger(v)).toBe(true);
    }
    expect(r.pick(['a', 'b', 'c'])).toBeTypeOf('string');
    expect(r.range(10, 20)).toBeGreaterThanOrEqual(10);
  });

  it('makeRng is deterministic across two instances with the same seed', () => {
    const a = makeRng(99);
    const b = makeRng(99);
    for (let i = 0; i < 50; i++) {
      expect(a.next()).toBe(b.next());
    }
  });

  it('hashString is stable and unsigned', () => {
    expect(hashString('hello')).toBe(hashString('hello'));
    expect(hashString('hello')).not.toBe(hashString('world'));
    expect(hashString('hello')).toBeGreaterThanOrEqual(0);
  });

  it('dailySeed is deterministic per date', () => {
    const a = dailySeed('2026-12-21');
    const b = dailySeed('2026-12-21');
    const c = dailySeed('2026-12-22');
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(typeof a).toBe('number');
  });

  it('todayLocalDateStr produces YYYY-MM-DD', () => {
    const s = todayLocalDateStr(new Date(2026, 11, 21));
    expect(s).toBe('2026-12-21');
  });

  it('runSeed produces a different seed each call (mostly)', () => {
    // not guaranteed unique but should not be constant
    const seeds = new Set(Array.from({ length: 10 }, () => runSeed()));
    expect(seeds.size).toBeGreaterThan(5);
  });
});
