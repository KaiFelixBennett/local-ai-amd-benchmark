import { describe, expect, it } from 'vitest';
import { Rng, hashString } from '../src/core/rng';
import { dailyChallengeIndices, dailySeed, todayKey } from '../src/core/daily';

describe('Rng', () => {
  it('ist für denselben Seed deterministisch', () => {
    const a = new Rng(42);
    const b = new Rng(42);
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('unterscheidet verschiedene Seeds', () => {
    const a = new Rng(1);
    const b = new Rng(2);
    const seqA = Array.from({ length: 10 }, () => a.next());
    const seqB = Array.from({ length: 10 }, () => b.next());
    expect(seqA).not.toEqual(seqB);
  });

  it('akzeptiert String-Seeds deterministisch', () => {
    expect(new Rng('moor').next()).toBe(new Rng('moor').next());
    expect(new Rng('moor').next()).not.toBe(new Rng('moor2').next());
  });

  it('range und int halten die Grenzen ein', () => {
    const r = new Rng('bounds');
    for (let i = 0; i < 2000; i++) {
      const v = r.range(3, 7);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThan(7);
      const n = r.int(1, 3);
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(3);
    }
  });

  it('weighted wählt nur Elemente mit Gewicht > 0', () => {
    const r = new Rng('w');
    const picks = new Set<string>();
    for (let i = 0; i < 500; i++) picks.add(r.weighted(['a', 'b', 'c'], [1, 0, 3]));
    expect(picks.has('b')).toBe(false);
    expect(picks.has('a')).toBe(true);
    expect(picks.has('c')).toBe(true);
  });

  it('fork liefert reproduzierbare Teil-Generatoren', () => {
    const r = new Rng(7);
    expect(r.fork('spawn').next()).toBe(new Rng(7).fork('spawn').next());
  });

  it('hashString ist stabil', () => {
    expect(hashString('')).toBe(0x811c9dc5);
    expect(hashString('moor')).toBe(hashString('moor'));
  });
});

describe('Daily Challenge Seed', () => {
  it('liefert für dasselbe Datum denselben Seed', () => {
    const d1 = new Date(2026, 11, 21, 8);
    const d2 = new Date(2026, 11, 21, 23);
    expect(dailySeed(d1)).toBe(dailySeed(d2));
  });

  it('liefert für verschiedene Daten verschiedene Seeds', () => {
    const a = dailySeed(new Date(2026, 0, 1));
    const b = dailySeed(new Date(2026, 0, 2));
    expect(a).not.toBe(b);
  });

  it('todayKey ist YYYY-MM-DD lokal', () => {
    expect(todayKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('wählt drei unterschiedliche Challenges pro Tag, deterministisch', () => {
    const a = dailyChallengeIndices(new Date(2026, 5, 1), 12);
    const b = dailyChallengeIndices(new Date(2026, 5, 1), 12);
    expect(a).toEqual(b);
    expect(a).toHaveLength(3);
    expect(new Set(a).size).toBe(3);
  });
});
