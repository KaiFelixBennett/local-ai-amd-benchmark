import { describe, it, expect } from 'vitest';
import { Rng, hashSeed, dailySeed } from '../src/logic/rng';

describe('seeded rng', () => {
  it('is deterministic for equal seeds', () => {
    const a = new Rng('seed-1');
    const b = new Rng('seed-1');
    for (let i = 0; i < 50; i++) expect(a.next()).toBe(b.next());
  });

  it('differs for different seeds', () => {
    const a = new Rng('seed-1');
    const b = new Rng('seed-2');
    const same = [0, 1, 2, 3].every(() => a.next() === b.next());
    expect(same).toBe(false);
  });

  it('hashSeed is stable', () => {
    expect(hashSeed('moorland-20250101')).toBe(hashSeed('moorland-20250101'));
    expect(hashSeed('moorland-20250101')).not.toBe(hashSeed('moorland-20250102'));
  });

  it('range respects bounds', () => {
    const r = new Rng('bounds');
    for (let i = 0; i < 1000; i++) {
      const v = r.range(2, 5);
      expect(v).toBeGreaterThanOrEqual(2);
      expect(v).toBeLessThan(5);
    }
  });

  it('dailySeed is stable per day and differs across days', () => {
    const d1 = new Date(2025, 4, 17, 12, 0, 0);
    const d2 = new Date(2025, 4, 17, 23, 59, 0);
    const d3 = new Date(2025, 4, 18, 0, 0, 0);
    expect(dailySeed(d1)).toBe(dailySeed(d2));
    expect(dailySeed(d1)).not.toBe(dailySeed(d3));
  });
});
