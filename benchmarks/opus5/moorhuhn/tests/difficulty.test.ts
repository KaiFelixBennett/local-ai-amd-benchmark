import { describe, expect, it } from 'vitest';
import { DIFFICULTY } from '../src/game/config/balance';
import {
  computeDifficultyTarget,
  DifficultyDirector,
  type DifficultyBreakdown,
  type PerformanceSample,
} from '../src/game/systems/difficulty';

const sample = (o: Partial<PerformanceSample> = {}): PerformanceSample => ({
  elapsedSec: 60,
  shots: 20,
  hits: 11,
  misses: 0,
  combo: 0,
  avgReactionSec: null,
  score: 0,
  parScorePerSec: 0,
  timeProgress: 0,
  ...o,
});

const STRONG = sample({
  shots: 100,
  hits: 100,
  combo: 100,
  avgReactionSec: 0,
  score: 1e6,
  parScorePerSec: 10,
  timeProgress: 1,
});
const WEAK = sample({
  shots: 100,
  hits: 0,
  misses: 500,
  combo: 0,
  avgReactionSec: 10,
  score: 0,
  parScorePerSec: 10,
  timeProgress: 0,
});

const sumParts = (b: DifficultyBreakdown): number =>
  b.accuracy + b.combo + b.reaction + b.misses + b.scorePace + b.time;

describe('computeDifficultyTarget', () => {
  it('clamps extreme good and bad performance to [min, max]', () => {
    expect(computeDifficultyTarget(STRONG, DIFFICULTY, true).target).toBe(DIFFICULTY.max);
    expect(computeDifficultyTarget(WEAK, DIFFICULTY, true).target).toBe(DIFFICULTY.min);
  });

  it('stays within bounds for absurd inputs', () => {
    const crazy = [
      sample({
        elapsedSec: 1e9,
        shots: 1e9,
        hits: 1e9,
        misses: 0,
        combo: 1e9,
        score: 1e15,
        parScorePerSec: 1,
        timeProgress: 50,
      }),
      sample({ elapsedSec: 9, shots: 5, hits: 0, misses: 1e9, avgReactionSec: 1e9, timeProgress: -50 }),
    ];
    for (const s of crazy) {
      for (const adaptive of [true, false]) {
        const t = computeDifficultyTarget(s, DIFFICULTY, adaptive).target;
        expect(t).toBeGreaterThanOrEqual(DIFFICULTY.min);
        expect(t).toBeLessThanOrEqual(DIFFICULTY.max);
      }
    }
  });

  it('keeps the start factor during warm-up in adaptive mode', () => {
    const b = computeDifficultyTarget(
      { ...STRONG, elapsedSec: DIFFICULTY.warmupSec - 0.1 },
      DIFFICULTY,
      true,
    );
    expect(b.target).toBe(DIFFICULTY.start);
    expect(b.skill).toBe(0);
    expect(b.accuracy).toBe(0);
    expect(b.time).toBe(0);
  });

  it('non-adaptive mode ignores performance and only follows time progress', () => {
    const a = computeDifficultyTarget({ ...STRONG, timeProgress: 0.5 }, DIFFICULTY, false);
    const b = computeDifficultyTarget({ ...WEAK, timeProgress: 0.5 }, DIFFICULTY, false);
    expect(a).toEqual(b);
    expect(a.accuracy).toBe(0);
    expect(a.time).toBeCloseTo(0.5 * DIFFICULTY.weights.time);
    expect(a.target).toBeCloseTo(DIFFICULTY.start + 0.5 * DIFFICULTY.weights.time * 0.6);
    // deterministic
    expect(computeDifficultyTarget({ ...STRONG, timeProgress: 0.5 }, DIFFICULTY, false)).toEqual(a);
    // later is never easier
    expect(computeDifficultyTarget(sample({ timeProgress: 1 }), DIFFICULTY, false).target).toBeGreaterThan(
      computeDifficultyTarget(sample({ timeProgress: 0 }), DIFFICULTY, false).target,
    );
  });

  it('moves up for good players and down for weak players', () => {
    const mid = sample({ timeProgress: 0.5, parScorePerSec: 50 });
    const good = computeDifficultyTarget(
      { ...mid, hits: 18, combo: 15, avgReactionSec: 0.8, score: 4500 },
      DIFFICULTY,
      true,
    );
    const weak = computeDifficultyTarget(
      { ...mid, hits: 4, misses: 20, avgReactionSec: 2.5, score: 1000 },
      DIFFICULTY,
      true,
    );
    expect(good.target).toBeGreaterThan(DIFFICULTY.start);
    expect(weak.target).toBeLessThan(DIFFICULTY.start);
    expect(good.skill).toBeGreaterThan(0);
    expect(weak.skill).toBeLessThan(0);
  });

  it('computes each weighted contribution and their sum is the skill', () => {
    const b = computeDifficultyTarget(
      sample({
        elapsedSec: 60,
        shots: 20,
        hits: 18,
        misses: 2,
        combo: 10,
        avgReactionSec: 0.8,
        score: 4500,
        parScorePerSec: 75,
        timeProgress: 0.5,
      }),
      DIFFICULTY,
      true,
    );
    expect(b.accuracy).toBeCloseTo(0.32);
    expect(b.combo).toBeCloseTo(0.09);
    expect(b.reaction).toBeCloseTo(0.07);
    expect(b.misses).toBeCloseTo(-(2 / 14) * 0.16);
    expect(b.scorePace).toBeCloseTo(0);
    expect(b.time).toBeCloseTo(0.04);
    expect(b.skill).toBeCloseTo(sumParts(b), 10);
    expect(b.target).toBeCloseTo(1 + b.skill * (DIFFICULTY.max - DIFFICULTY.start) * 1.6);
  });

  it('ignores accuracy with fewer than 5 shots', () => {
    expect(computeDifficultyTarget(sample({ shots: 4, hits: 4 }), DIFFICULTY, true).accuracy).toBe(0);
  });

  it('breakdown sums to skill for many random samples', () => {
    for (let i = 0; i < 50; i++) {
      const s = sample({
        elapsedSec: 8 + i * 3,
        shots: i * 2,
        hits: i,
        misses: i % 7,
        combo: i % 25,
        avgReactionSec: i % 3 === 0 ? null : 0.4 + i * 0.05,
        score: i * 300,
        parScorePerSec: 70,
        timeProgress: i / 50,
      });
      const b = computeDifficultyTarget(s, DIFFICULTY, true);
      expect(b.skill).toBeCloseTo(sumParts(b), 10);
    }
  });

  it('writes into the provided out object', () => {
    const out: DifficultyBreakdown = {
      accuracy: 9,
      combo: 9,
      reaction: 9,
      misses: 9,
      scorePace: 9,
      time: 9,
      skill: 9,
      target: 9,
    };
    const r = computeDifficultyTarget(sample({ elapsedSec: 1 }), DIFFICULTY, true, out);
    expect(r).toBe(out);
    expect(out.target).toBe(DIFFICULTY.start);
  });
});

describe('DifficultyDirector', () => {
  it('starts at the start factor', () => {
    expect(new DifficultyDirector(DIFFICULTY, true).factor).toBe(DIFFICULTY.start);
  });

  it('changes by at most maxChangePerSec * dt per update', () => {
    for (const s of [STRONG, WEAK]) {
      const d = new DifficultyDirector(DIFFICULTY, true);
      for (const dt of [1 / 60, 0.25, 1, 3]) {
        for (let i = 0; i < 20; i++) {
          const before = d.factor;
          d.update(dt, s);
          expect(Math.abs(d.factor - before)).toBeLessThanOrEqual(DIFFICULTY.maxChangePerSec * dt + 1e-12);
        }
      }
    }
  });

  it('converges to the clamped target and never leaves the bounds', () => {
    const up = new DifficultyDirector(DIFFICULTY, true);
    const down = new DifficultyDirector(DIFFICULTY, true);
    for (let i = 0; i < 200; i++) {
      up.update(1, STRONG);
      down.update(1, WEAK);
      expect(up.factor).toBeLessThanOrEqual(DIFFICULTY.max);
      expect(down.factor).toBeGreaterThanOrEqual(DIFFICULTY.min);
    }
    expect(up.factor).toBeCloseTo(DIFFICULTY.max);
    expect(down.factor).toBeCloseTo(DIFFICULTY.min);
  });

  it('is deterministic in non-adaptive mode regardless of performance', () => {
    const a = new DifficultyDirector(DIFFICULTY, false);
    const b = new DifficultyDirector(DIFFICULTY, false);
    for (let i = 0; i < 120; i++) {
      a.update(1, { ...STRONG, timeProgress: i / 120 });
      b.update(1, { ...WEAK, timeProgress: i / 120 });
      expect(a.factor).toBe(b.factor);
    }
  });

  it('applies the offset on top of the target', () => {
    const d = new DifficultyDirector(DIFFICULTY, false);
    d.offset = 0.2;
    for (let i = 0; i < 100; i++) d.update(1, sample({ timeProgress: 0 }));
    expect(d.factor).toBeCloseTo(DIFFICULTY.start + 0.2);
  });
});
