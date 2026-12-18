import { describe, expect, it } from 'vitest';
import { createRng } from './seeded-rng';

describe('seeded RNG', () => {
  it('same seed produces identical sequences', () => {
    const a = createRng(42);
    const b = createRng(42);
    const sa = Array.from({ length: 100 }, () => a.next());
    const sb = Array.from({ length: 100 }, () => b.next());
    expect(sa).toEqual(sb);
  });

  it('different seeds diverge', () => {
    const a = createRng(1);
    const b = createRng(2);
    const sa = Array.from({ length: 20 }, () => a.next());
    const sb = Array.from({ length: 20 }, () => b.next());
    expect(sa).not.toEqual(sb);
  });

  it('next stays in [0,1) with a sane distribution', () => {
    const r = createRng(7);
    const vals = Array.from({ length: 20000 }, () => r.next());
    for (const v of vals) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
    const mean = vals.reduce((s, v) => s + v, 0) / vals.length;
    expect(mean).toBeGreaterThan(0.45);
    expect(mean).toBeLessThan(0.55);
    const buckets = new Array<number>(10).fill(0);
    for (const v of vals) {
      const idx = Math.min(9, Math.floor(v * 10));
      buckets[idx] = (buckets[idx] ?? 0) + 1;
    }
    for (const c of buckets) {
      expect(c).toBeGreaterThan(1500);
      expect(c).toBeLessThan(2500);
    }
  });

  it('range and int respect their bounds', () => {
    const r = createRng(99);
    const ints = new Set<number>();
    for (let i = 0; i < 500; i += 1) {
      const v = r.int(3, 6);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(6);
      ints.add(v);
      const f = r.range(2.5, 3.5);
      expect(f).toBeGreaterThanOrEqual(2.5);
      expect(f).toBeLessThan(3.5 + 1e-9);
    }
    expect(ints.size).toBe(4);
  });

  it('pick returns members and chance respects extremes', () => {
    const r = createRng(5);
    const list = ['a', 'b', 'c'] as const;
    for (let i = 0; i < 100; i += 1) expect(list).toContain(r.pick(list));
    expect(r.chance(0)).toBe(false);
    expect(r.chance(1)).toBe(true);
  });

  it('fork is deterministic for the same parent state', () => {
    const a = createRng(11);
    const b = createRng(11);
    const fa = a.fork();
    const fb = b.fork();
    const sa = Array.from({ length: 10 }, () => fa.next());
    const sb = Array.from({ length: 10 }, () => fb.next());
    expect(sa).toEqual(sb);
  });
});