import { describe, expect, it } from 'vitest';
import { SeededRng, hashString, shuffle } from '../src/core/rng';

describe('Seed-Zufallsgenerator', () => {
  it('liefert für denselben Seed exakt dieselbe Sequenz', () => {
    const a = new SeededRng(12345);
    const b = new SeededRng(12345);
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).toEqual(seqB);
    const c = new SeededRng(54321);
    expect(seqA[0]).not.toBe(c.next());
  });

  it('bleibt in definierten Bereichen', () => {
    const rng = new SeededRng(7);
    for (let i = 0; i < 500; i++) {
      const value = rng.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
      const range = rng.range(-5, 5);
      expect(range).toBeGreaterThanOrEqual(-5);
      expect(range).toBeLessThan(5);
      const int = rng.int(1, 4);
      expect(Number.isInteger(int)).toBe(true);
      expect(int).toBeGreaterThanOrEqual(1);
      expect(int).toBeLessThanOrEqual(4);
    }
  });

  it('wählt gewichtet und ignoriert null-Gewichte', () => {
    const rng = new SeededRng(99);
    for (let i = 0; i < 50; i++) {
      const chosen = rng.weightedPick(['a', 'b', 'c'] as const, (item) => (item === 'a' ? 0 : 1));
      expect(['b', 'c']).toContain(chosen);
    }
  });

  it('erzeugt deterministische Sub-Generatoren und mischt reproduzierbar', () => {
    const rng = new SeededRng(42);
    expect(rng.fork('spawn').next()).toBe(new SeededRng(42).fork('spawn').next());
    const list = [1, 2, 3, 4, 5, 6];
    expect(shuffle(list, new SeededRng(5))).toEqual(shuffle(list, new SeededRng(5)));
    expect(hashString('moor')).toBe(hashString('moor'));
    expect(hashString('moor')).not.toBe(hashString('moor!'));
  });
});
