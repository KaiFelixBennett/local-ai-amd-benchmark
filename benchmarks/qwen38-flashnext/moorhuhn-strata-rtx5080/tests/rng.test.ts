import { describe, expect, it } from 'vitest';
import { hashSeed, Rng } from '../src/core/rng';

describe('Rng (mulberry32)', () => {
  it('ist deterministisch für gleichen Seed', () => {
    const a = new Rng(12345);
    const b = new Rng(12345);
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('liefert Werte in [0,1)', () => {
    const r = new Rng('seed-string');
    for (let i = 0; i < 1000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('int hält Intervallgrenzen ein (inklusive)', () => {
    const r = new Rng(7);
    for (let i = 0; i < 500; i++) {
      const v = r.int(3, 9);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(9);
    }
  });

  it('weighted respektiert Gewichte grob', () => {
    const r = new Rng(99);
    const entries = [
      { item: 'a', weight: 90 },
      { item: 'b', weight: 10 },
    ];
    let aCount = 0;
    for (let i = 0; i < 400; i++) if (r.weighted(entries) === 'a') aCount++;
    expect(aCount).toBeGreaterThan(300);
  });

  it('weighted wirft bei Gesamtgewicht 0', () => {
    expect(() => new Rng(1).weighted([{ item: 'x', weight: 0 }])).toThrow();
  });

  it('hashSeed ist stabil und verstreut', () => {
    expect(hashSeed('abc')).toBe(hashSeed('abc'));
    expect(hashSeed('abc')).not.toBe(hashSeed('abd'));
  });

  it('fork erzeugt unabhängige Ströme', () => {
    const r = new Rng(42);
    const f1 = r.fork();
    const f2 = r.fork();
    const v1 = Array.from({ length: 5 }, () => f1.next());
    const v2 = Array.from({ length: 5 }, () => f2.next());
    expect(v1).not.toEqual(v2);
  });

  it('shuffle erhält Elemente', () => {
    const r = new Rng(5);
    const arr = [1, 2, 3, 4, 5, 6, 7, 8];
    const out = r.shuffle(arr);
    expect([...out].sort()).toEqual([...arr].sort());
  });
});
