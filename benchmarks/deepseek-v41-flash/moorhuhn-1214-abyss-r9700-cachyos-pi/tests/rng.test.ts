import { describe, expect, it } from 'vitest';
import {
  createRng,
  dailyChallengeSeed,
  hashString,
  localDateKey,
  seedToHex,
} from '../src/core/rng';

describe('seeded RNG', () => {
  it('produces identical sequences for the same seed', () => {
    const a = createRng(12345);
    const b = createRng(12345);
    for (let i = 0; i < 20; i++) expect(a.next()).toBe(b.next());
  });

  it('produces different sequences for different seeds', () => {
    const a = createRng(1).next();
    const b = createRng(2).next();
    expect(a).not.toBe(b);
  });

  it('int is inclusive and range stays bounded', () => {
    const rng = createRng(77);
    for (let i = 0; i < 200; i++) {
      const v = rng.int(3, 7);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(7);
      expect(Number.isInteger(v)).toBe(true);
      const r = rng.range(0.5, 1.5);
      expect(r).toBeGreaterThanOrEqual(0.5);
      expect(r).toBeLessThanOrEqual(1.5);
    }
  });

  it('shuffle is deterministic and preserves items', () => {
    const items = ['a', 'b', 'c', 'd', 'e'];
    const first = createRng(9).shuffle(items);
    const second = createRng(9).shuffle(items);
    expect(first).toEqual(second);
    expect([...first].sort()).toEqual([...items].sort());
    expect(items).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('daily seed is stable per date and differs between dates', () => {
    const a = dailyChallengeSeed('2026-11-17');
    const b = dailyChallengeSeed('2026-11-17');
    const c = dailyChallengeSeed('2026-11-18');
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toBeGreaterThanOrEqual(0);
  });

  it('localDateKey formats local date and seedToHex pads', () => {
    expect(localDateKey(new Date(2026, 10, 17))).toBe('2026-11-17');
    expect(seedToHex(0xabc)).toBe('00000ABC');
    expect(hashString('x')).not.toBe(hashString('y'));
  });
});
