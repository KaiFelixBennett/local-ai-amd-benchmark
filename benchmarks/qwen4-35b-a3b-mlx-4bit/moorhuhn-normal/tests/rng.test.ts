import { describe, expect, it } from 'vitest';
import { createRng, dailySeed, hashSeed, localDateKey } from '../src/core/rng';

describe('seeded RNG', () => {
  it('is deterministic for the same seed', () => {
    const a = createRng(12345);
    const b = createRng(12345);
    const seqA: number[] = [];
    const seqB: number[] = [];
    for (let i = 0; i < 100; i++) {
      seqA.push(a.next());
      seqB.push(b.next());
    }
    expect(seqA).toEqual(seqB);
  });

  it('produces different streams for different seeds', () => {
    const a = createRng(1);
    const b = createRng(2);
    let same = 0;
    for (let i = 0; i < 30; i++) {
      if (a.next() === b.next()) same += 1;
    }
    expect(same).toBeLessThan(30);
  });

  it('next() stays within [0, 1)', () => {
    const rng = createRng(42);
    for (let i = 0; i < 2000; i++) {
      const v = rng.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('range() respects its bounds', () => {
    const rng = createRng(7);
    for (let i = 0; i < 1000; i++) {
      const v = rng.range(-5, 10);
      expect(v).toBeGreaterThanOrEqual(-5);
      expect(v).toBeLessThan(10);
    }
  });

  it('int() is inclusive on both ends and covers all values', () => {
    const rng = createRng(99);
    const seen = new Set<number>();
    for (let i = 0; i < 3000; i++) {
      const v = rng.int(1, 6);
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(6);
      seen.add(v);
    }
    expect(seen.size).toBe(6);
  });

  it('chance() roughly respects the given probability', () => {
    const rng = createRng(3);
    let hits = 0;
    const n = 20000;
    for (let i = 0; i < n; i++) {
      if (rng.chance(0.3)) hits += 1;
    }
    expect(hits / n).toBeCloseTo(0.3, 1);
  });

  it('pick() only returns list members and throws on empty input', () => {
    const rng = createRng(5);
    const items = ['a', 'b', 'c'];
    for (let i = 0; i < 200; i++) {
      expect(items).toContain(rng.pick(items));
    }
    expect(() => rng.pick([])).toThrow();
  });

  it('weighted() respects the weights', () => {
    const rng = createRng(11);
    let rare = 0;
    const n = 20000;
    for (let i = 0; i < n; i++) {
      const item = rng.weighted([
        { item: 'common', weight: 9 },
        { item: 'rare', weight: 1 },
      ]);
      if (item === 'rare') rare += 1;
    }
    expect(rare / n).toBeCloseTo(0.1, 1);
  });

  it('weighted() throws when all weights are zero or the list is empty', () => {
    const rng = createRng(1);
    expect(() => rng.weighted([])).toThrow();
    expect(() => rng.weighted([{ item: 'x', weight: 0 }])).toThrow();
  });

  it('shuffle() keeps all elements, is deterministic and does not mutate the input', () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const a = createRng(77).shuffle(items);
    const b = createRng(77).shuffle(items);
    expect(a).toEqual(b);
    expect([...a].sort((x, y) => x - y)).toEqual(items);
    expect(items).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('fork() is deterministic and independent per salt', () => {
    const base = createRng(2024);
    const f1 = base.fork('swarm');
    const f2 = base.fork('swarm');
    const f3 = base.fork('boss');
    expect(f1.next()).toBe(f2.next());
    expect(f1.next()).not.toBe(f3.next());
  });

  it('hashSeed is stable and distributes well', () => {
    expect(hashSeed('moorland')).toBe(hashSeed('moorland'));
    const set = new Set<number>();
    for (let i = 0; i < 2000; i++) set.add(hashSeed(`seed-${i}`));
    expect(set.size).toBeGreaterThan(1990);
  });
});

describe('daily seed', () => {
  it('localDateKey formats the local calendar day', () => {
    expect(localDateKey(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
    expect(localDateKey(new Date(2026, 11, 18))).toBe('2026-12-18');
  });

  it('dailySeed is deterministic per day and differs across days', () => {
    const d1 = dailySeed(new Date(2026, 11, 18));
    const d2 = dailySeed(new Date(2026, 11, 18, 15, 45));
    const d3 = dailySeed(new Date(2026, 11, 19));
    expect(d1.key).toBe('2026-12-18');
    expect(d1.seed).toBe(d2.seed);
    expect(d1.seed).not.toBe(d3.seed);
  });

  it('the daily seed yields a usable RNG stream', () => {
    const { seed } = dailySeed(new Date(2026, 11, 18));
    const rng = createRng(seed);
    const v = rng.next();
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThan(1);
  });
});