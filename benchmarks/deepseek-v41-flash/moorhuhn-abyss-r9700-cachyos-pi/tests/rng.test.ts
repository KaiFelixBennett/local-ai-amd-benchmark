import { describe, expect, it } from 'vitest';
import { Rng, dailySeed, dateStamp, hashString } from '../src/core/rng';

describe('Rng', () => {
  it('is deterministic for the same seed', () => {
    const a = new Rng(12345);
    const b = new Rng(12345);
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('produces different streams for different seeds', () => {
    const a = new Rng(1);
    const b = new Rng(2);
    expect(a.next()).not.toBe(b.next());
  });

  it('stays inside the requested bounds', () => {
    const rng = new Rng('bounds');
    for (let i = 0; i < 500; i++) {
      const value = rng.float(5, 9);
      expect(value).toBeGreaterThanOrEqual(5);
      expect(value).toBeLessThan(9);
      const integer = rng.int(3, 7);
      expect(integer).toBeGreaterThanOrEqual(3);
      expect(integer).toBeLessThanOrEqual(7);
    }
  });

  it('picks weighted values according to weight', () => {
    const rng = new Rng(99);
    let heavy = 0;
    for (let i = 0; i < 400; i++) {
      const result = rng.pickWeighted([
        { value: 'heavy', weight: 9 },
        { value: 'light', weight: 1 },
      ]);
      if (result === 'heavy') heavy++;
    }
    expect(heavy).toBeGreaterThan(320);
  });

  it('shuffles deterministically without losing items', () => {
    const rng = new Rng('shuffle');
    const items = rng.shuffle([1, 2, 3, 4, 5]);
    expect([...items].sort()).toEqual([1, 2, 3, 4, 5]);
    const again = new Rng('shuffle').shuffle([1, 2, 3, 4, 5]);
    expect(items).toEqual(again);
  });

  it('snapshots without advancing state', () => {
    const rng = new Rng(7);
    rng.next();
    const snap = rng.snapshot();
    const next = rng.next();
    const replay = new Rng(snap.state);
    expect(replay.next()).toBe(next);
  });
});

describe('daily seeds', () => {
  it('hashes strings stably', () => {
    expect(hashString('moor')).toBe(hashString('moor'));
    expect(hashString('moor')).not.toBe(hashString('moor '));
  });

  it('produces the same seed for the same date and mode', () => {
    expect(dailySeed('2026-12-03', 'classic')).toBe(dailySeed('2026-12-03', 'classic'));
  });

  it('differs between dates and modes', () => {
    expect(dailySeed('2026-12-03', 'classic')).not.toBe(dailySeed('2026-12-04', 'classic'));
    expect(dailySeed('2026-12-03', 'classic')).not.toBe(dailySeed('2026-12-03', 'blitz'));
  });

  it('replays the identical sequence from a daily seed', () => {
    const seed = dailySeed('2026-12-03', 'daily');
    const first = new Rng(seed);
    const second = new Rng(seed);
    expect(Array.from({ length: 10 }, () => first.int(0, 1000))).toEqual(
      Array.from({ length: 10 }, () => second.int(0, 1000)),
    );
  });

  it('formats local dates with padding', () => {
    expect(dateStamp(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});
