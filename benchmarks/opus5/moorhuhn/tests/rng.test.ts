import { describe, expect, it } from 'vitest';
import { hashString, makeRng, Rng } from '../src/game/core/rng';

const draw = (rng: Rng, n: number): number[] => Array.from({ length: n }, () => rng.next());

describe('Rng determinism', () => {
  it('produces identical sequences for equal seeds', () => {
    expect(draw(new Rng(12345), 200)).toEqual(draw(new Rng(12345), 200));
  });

  it('produces different sequences for different seeds', () => {
    const a = draw(new Rng(1), 50);
    const b = draw(new Rng(2), 50);
    expect(a).not.toEqual(b);
    expect(a.filter((v, i) => v === b[i]).length).toBeLessThan(3);
  });

  it('normalises seeds to uint32', () => {
    expect(new Rng(-1).state).toBe(4294967295);
    expect(draw(new Rng(2 ** 32 + 7), 10)).toEqual(draw(new Rng(7), 10));
  });

  it('makeRng accepts strings via hashString', () => {
    expect(draw(makeRng('daily'), 10)).toEqual(draw(new Rng(hashString('daily')), 10));
    expect(draw(makeRng(99), 10)).toEqual(draw(new Rng(99), 10));
  });
});

describe('Rng ranges', () => {
  it('next() stays in [0, 1) with a mean of about 0.5', () => {
    const rng = new Rng(777);
    let sum = 0;
    for (let i = 0; i < 10000; i++) {
      const v = rng.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      sum += v;
    }
    expect(sum / 10000).toBeGreaterThan(0.48);
    expect(sum / 10000).toBeLessThan(0.52);
  });

  it('range() stays in [min, max)', () => {
    const rng = new Rng(3);
    for (let i = 0; i < 5000; i++) {
      const v = rng.range(-5, 5);
      expect(v).toBeGreaterThanOrEqual(-5);
      expect(v).toBeLessThan(5);
    }
  });

  it('int() is inclusive on both ends and hits every value', () => {
    const rng = new Rng(4);
    const seen = new Set<number>();
    for (let i = 0; i < 5000; i++) {
      const v = rng.int(1, 6);
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(6);
      seen.add(v);
    }
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
    expect(rng.int(9, 9)).toBe(9);
  });

  it('chance() respects extreme probabilities', () => {
    const rng = new Rng(5);
    for (let i = 0; i < 500; i++) {
      expect(rng.chance(0)).toBe(false);
      expect(rng.chance(1)).toBe(true);
    }
  });

  it('sign() yields both signs', () => {
    const rng = new Rng(6);
    const s = new Set(Array.from({ length: 100 }, () => rng.sign()));
    expect([...s].sort()).toEqual([-1, 1]);
  });

  it('pick() throws on an empty array and returns members otherwise', () => {
    const rng = new Rng(7);
    expect(() => rng.pick([])).toThrow();
    const items = ['a', 'b', 'c'] as const;
    for (let i = 0; i < 100; i++) expect(items).toContain(rng.pick(items));
  });
});

describe('Rng.weighted', () => {
  it('never picks zero or negative weight items', () => {
    const rng = new Rng(8);
    const items = [
      { id: 'zero', w: 0 },
      { id: 'one', w: 1 },
      { id: 'neg', w: -5 },
      { id: 'zero2', w: 0 },
    ];
    for (let i = 0; i < 2000; i++) expect(rng.weighted(items, (x) => x.w)?.id).toBe('one');
  });

  it('returns undefined when all weights are <= 0 or the list is empty', () => {
    const rng = new Rng(9);
    expect(rng.weighted([1, 2, 3], () => 0)).toBeUndefined();
    expect(rng.weighted([1, 2, 3], () => -1)).toBeUndefined();
    expect(rng.weighted([], () => 1)).toBeUndefined();
  });

  it('roughly follows the weights', () => {
    const rng = new Rng(10);
    let heavy = 0;
    const n = 10000;
    for (let i = 0; i < n; i++)
      if (rng.weighted(['light', 'heavy'], (x) => (x === 'heavy' ? 3 : 1)) === 'heavy') heavy++;
    expect(heavy / n).toBeGreaterThan(0.72);
    expect(heavy / n).toBeLessThan(0.78);
  });
});

describe('Rng.fork', () => {
  it('is deterministic for the same parent state and label', () => {
    expect(draw(new Rng(11).fork('events'), 20)).toEqual(draw(new Rng(11).fork('events'), 20));
  });

  it('differs between labels and from the parent stream', () => {
    const parent = new Rng(11);
    const a = draw(parent.fork('a'), 20);
    const b = draw(parent.fork('b'), 20);
    expect(a).not.toEqual(b);
    expect(a).not.toEqual(draw(new Rng(11), 20));
  });

  it('does not advance the parent and child draws do not affect it', () => {
    const parent = new Rng(12);
    const stateBefore = parent.state;
    const child = parent.fork('x');
    expect(parent.state).toBe(stateBefore);
    draw(child, 100);
    expect(draw(parent, 10)).toEqual(draw(new Rng(12), 10));
  });
});

describe('hashString', () => {
  it('is stable for the same input', () => {
    for (const s of ['', 'a', 'featherstorm-daily:2026-09-15', 'ümlaut ß']) {
      expect(hashString(s)).toBe(hashString(s));
    }
  });

  it('returns an unsigned 32-bit integer', () => {
    for (const s of ['', 'x', 'long string '.repeat(50)]) {
      const h = hashString(s);
      expect(Number.isInteger(h)).toBe(true);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(2 ** 32);
    }
  });

  it('distinguishes known different inputs', () => {
    const inputs = [
      'a',
      'b',
      'ab',
      'ba',
      'abc',
      'acb',
      '2026-09-15',
      '2026-09-16',
      '1:regular:0',
      '1:regular:1',
    ];
    const hashes = new Set(inputs.map(hashString));
    expect(hashes.size).toBe(inputs.length);
  });
});
