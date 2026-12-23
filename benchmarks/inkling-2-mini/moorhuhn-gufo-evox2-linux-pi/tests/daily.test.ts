import { describe, it, expect } from 'vitest';
import { dailySeed, todayLocalDateStr } from '../src/core/rng';
import { makeRng } from '../src/core/rng';
import { pickTargetKind } from '../src/core/spawn';
import type { SpawnState } from '../src/core/spawn';

describe('daily challenge', () => {
  it('is fully deterministic for a date', () => {
    const seed = dailySeed('2026-12-21');
    const a = makeRng(seed);
    const b = makeRng(seed);
    const seqA = Array.from({ length: 30 }, () => a.next());
    const seqB = Array.from({ length: 30 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('differs across dates', () => {
    const a = dailySeed('2026-12-20');
    const b = dailySeed('2026-12-21');
    expect(a).not.toBe(b);
  });

  it('produces identical spawn sequences for the same date', () => {
    const mk = (): SpawnState => ({
      map: 'moor',
      mode: 'daily',
      difficulty: 1,
      timeElapsedMs: 0,
      goldBoost: 1,
      recentGold: 1,
      exclusiveBoost: false,
    });
    const rngA = makeRng(dailySeed('2026-12-21'));
    const rngB = makeRng(dailySeed('2026-12-21'));
    const a = Array.from({ length: 20 }, () => pickTargetKind(rngA, mk()));
    const b = Array.from({ length: 20 }, () => pickTargetKind(rngB, mk()));
    expect(a).toEqual(b);
  });

  it('todayLocalDateStr is stable for a given date', () => {
    const d = new Date(2026, 11, 21, 23, 59);
    expect(todayLocalDateStr(d)).toBe('2026-12-21');
  });
});
