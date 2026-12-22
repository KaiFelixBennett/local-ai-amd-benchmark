import { describe, it, expect } from 'vitest';
import { DifficultyDirector } from '../src/logic/difficulty';
import { BALANCE } from '../src/config/balance';

const goodPlayer = {
  hitRate: 0.9,
  comboLevel: 4,
  avgReactionMs: 900,
  timeLeftFrac: 0.1,
  misses: 2,
  score: 8000,
  baseline: BALANCE.difficulty.baselineScore,
};

const weakPlayer = {
  hitRate: 0.3,
  comboLevel: 0,
  avgReactionMs: 3800,
  timeLeftFrac: 0.9,
  misses: 10,
  score: 400,
  baseline: BALANCE.difficulty.baselineScore,
};

describe('difficulty director', () => {
  it('pushes harder for good players but stays within bounds', () => {
    const d = new DifficultyDirector({ ...BALANCE.difficulty });
    let f = d.factor;
    for (let i = 0; i < 200; i++) f = d.tick(10, goodPlayer);
    expect(f).toBeGreaterThan(1.05);
    expect(f).toBeLessThanOrEqual(BALANCE.difficulty.max);
  });

  it('eases toward the baseline for weak players', () => {
    const d = new DifficultyDirector({ ...BALANCE.difficulty });
    let f = d.factor;
    for (let i = 0; i < 300; i++) f = d.tick(10, weakPlayer);
    expect(f).toBeLessThan(1.0);
    expect(f).toBeGreaterThanOrEqual(BALANCE.difficulty.min);
  });

  it('steps are rate-limited', () => {
    const d = new DifficultyDirector({ ...BALANCE.difficulty });
    const before = d.factor;
    d.tick(1, goodPlayer);
    expect(d.factor).toBeCloseTo(before); // no adjustment before interval
  });

  it('respects custom min/max', () => {
    const d = new DifficultyDirector({ ...BALANCE.difficulty, max: 1.2 }, 1);
    let f = d.factor;
    for (let i = 0; i < 100; i++) f = d.tick(10, goodPlayer);
    expect(f).toBeLessThanOrEqual(1.2);
  });
});
