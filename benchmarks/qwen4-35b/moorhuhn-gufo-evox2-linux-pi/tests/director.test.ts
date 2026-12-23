import { describe, expect, it } from 'vitest';
import { DifficultyDirector } from '../src/systems/director';
import { BALANCE } from '../src/config/balance';
import type { DirectorInput } from '../src/systems/director';

const input = (over: Partial<DirectorInput> = {}): DirectorInput => ({
  accuracy: 0.5,
  combo: 0,
  recentMisses: 0,
  timeFrac: 0.5,
  score: 0,
  ...over,
});

describe('DifficultyDirector', () => {
  it('target factor stays within bounds', () => {
    const cases: DirectorInput[] = [
      input({ accuracy: 0, recentMisses: 20 }),
      input({ accuracy: 1, combo: 50, score: 50_000, timeFrac: 0.05 }),
      input(),
    ];
    for (const c of cases) {
      const { target } = DifficultyDirector.targetFactor(c);
      expect(target).toBeGreaterThanOrEqual(BALANCE.director.minFactor);
      expect(target).toBeLessThanOrEqual(BALANCE.director.maxFactor);
    }
  });

  it('eases off struggling players', () => {
    const struggling = DifficultyDirector.targetFactor(input({ accuracy: 0.15, recentMisses: 8 }));
    const steady = DifficultyDirector.targetFactor(input());
    expect(struggling.target).toBeLessThan(steady.target);
  });

  it('boosts strong players', () => {
    const strong = DifficultyDirector.targetFactor(
      input({ accuracy: 0.85, combo: 20, score: 25_000 }),
    );
    const steady = DifficultyDirector.targetFactor(input());
    expect(strong.target).toBeGreaterThan(steady.target);
  });

  it('smoothing moves towards the target gradually', () => {
    const d = new DifficultyDirector(true);
    const start = d.currentFactor;
    const s = d.update(input({ accuracy: 0.9, combo: 30 }), 1000);
    expect(s.factor).toBeGreaterThan(start);
    expect(s.factor).toBeLessThan(BALANCE.director.maxFactor);
  });

  it('disabled director stays at 1', () => {
    const d = new DifficultyDirector(false);
    const s = d.update(input({ accuracy: 0, recentMisses: 30 }), 1000);
    expect(s.factor).toBe(1);
  });

  it('daily fixed curve is monotonic and bounded', () => {
    const d = new DifficultyDirector(false);
    let prev = 0;
    for (let t = 0; t <= 1; t += 0.1) {
      const s = d.fixed(t);
      expect(s.factor).toBeGreaterThanOrEqual(prev);
      expect(s.factor).toBeGreaterThanOrEqual(BALANCE.director.minFactor);
      expect(s.factor).toBeLessThanOrEqual(BALANCE.director.maxFactor);
      prev = s.factor;
    }
  });

  it('derived state stays sane', () => {
    const d = new DifficultyDirector(true);
    const s = d.update(input({ accuracy: 1, combo: 40, score: 99_999 }), 5000);
    expect(s.intervalScale).toBeGreaterThan(0);
    expect(s.maxConcurrent).toBeGreaterThanOrEqual(BALANCE.spawn.maxConcurrentBase);
    expect(s.maxConcurrent).toBeLessThanOrEqual(BALANCE.spawn.maxConcurrentHard);
    expect(s.speedScale).toBeGreaterThan(0);
    expect(s.rareBoost).toBeGreaterThan(0);
  });
});
