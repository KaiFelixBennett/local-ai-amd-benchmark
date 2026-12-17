import { describe, expect, it } from "vitest";
import {
  DEFAULT_DIFFICULTY,
  createDifficultyState,
  spawnIntervalFor,
  targetFactor,
  updateDifficulty,
  type DifficultyInput,
} from "../src/logic/difficulty";

const neutral: DifficultyInput = {
  accuracy: 0.5,
  streak: 0,
  recentMisses: 0,
  score: 0,
  par: 12000,
  timeProgress: 0,
  reactionMs: 0,
};

describe("targetFactor", () => {
  it("is neutral around the middle of all inputs", () => {
    expect(targetFactor(neutral, DEFAULT_DIFFICULTY)).toBeCloseTo(1, 5);
  });

  it("rises with accuracy and combo, falls with misses", () => {
    const good = targetFactor({ ...neutral, accuracy: 0.95, streak: 20 }, DEFAULT_DIFFICULTY);
    const bad = targetFactor({ ...neutral, accuracy: 0.1, recentMisses: 8 }, DEFAULT_DIFFICULTY);
    expect(good).toBeGreaterThan(1);
    expect(bad).toBeLessThan(1);
    expect(good).toBeGreaterThan(bad);
  });

  it("score pressure only matters relative to time progress", () => {
    const ahead = targetFactor({ ...neutral, score: 12000, timeProgress: 0 }, DEFAULT_DIFFICULTY);
    const onPace = targetFactor({ ...neutral, score: 6000, timeProgress: 0.5 }, DEFAULT_DIFFICULTY);
    expect(ahead).toBeGreaterThan(onPace);
  });

  it("reaction time nudges the factor in both directions", () => {
    const fast = targetFactor({ ...neutral, reactionMs: 200 }, DEFAULT_DIFFICULTY);
    const slow = targetFactor({ ...neutral, reactionMs: 900 }, DEFAULT_DIFFICULTY);
    expect(fast).toBeGreaterThan(1);
    expect(slow).toBeLessThan(1);
    // Unknown reaction (0) stays neutral.
    expect(targetFactor(neutral, DEFAULT_DIFFICULTY)).toBeCloseTo(1, 5);
  });
});

describe("updateDifficulty", () => {
  it("stays inside [min, max] even for extreme inputs", () => {
    let state = createDifficultyState();
    const extremeHigh: DifficultyInput = {
      ...neutral,
      accuracy: 1,
      streak: 500,
      score: 1e9,
      timeProgress: 0,
    };
    const extremeLow: DifficultyInput = {
      ...neutral,
      accuracy: 0,
      recentMisses: 50,
      score: 0,
      timeProgress: 1,
    };
    for (let i = 0; i < 400; i++) state = updateDifficulty(state, extremeHigh, 0.1);
    expect(state.factor).toBeLessThanOrEqual(DEFAULT_DIFFICULTY.max);
    for (let i = 0; i < 400; i++) state = updateDifficulty(state, extremeLow, 0.1);
    expect(state.factor).toBeGreaterThanOrEqual(DEFAULT_DIFFICULTY.min);
  });

  it("moves smoothly toward the target instead of jumping", () => {
    let state = createDifficultyState();
    const first = updateDifficulty(state, { ...neutral, accuracy: 1 }, 0.016);
    expect(first.factor).toBeGreaterThan(1);
    expect(first.factor).toBeLessThan(1.5);
    state = first;
    for (let i = 0; i < 200; i++) state = updateDifficulty(state, { ...neutral, accuracy: 1 }, 0.1);
    expect(state.factor).toBeGreaterThan(first.factor);
  });

  it("reports a human-readable dominant reason", () => {
    const state = createDifficultyState();
    const missy = updateDifficulty(state, { ...neutral, recentMisses: 9 }, 0.1);
    expect(missy.reason).toBe("misses");
    const comboy = updateDifficulty(state, { ...neutral, streak: 30 }, 0.1);
    expect(comboy.reason).toBe("combo");
  });
});

describe("spawnIntervalFor", () => {
  it("shortens intervals for strong players", () => {
    expect(spawnIntervalFor(2, 2, { minInterval: 0.2, maxInterval: 5 })).toBeCloseTo(1, 5);
    expect(spawnIntervalFor(2, 1, { minInterval: 0.2, maxInterval: 5 })).toBeCloseTo(2, 5);
  });

  it("never leaves the configured bounds", () => {
    const cfg = { minInterval: 0.5, maxInterval: 3 };
    expect(spawnIntervalFor(10, 3, cfg)).toBe(3);
    expect(spawnIntervalFor(0.1, 3, cfg)).toBe(0.5);
    expect(spawnIntervalFor(1000, 0.3, cfg)).toBe(3);
  });

  it("is monotonic in the difficulty factor", () => {
    let prev = Infinity;
    for (const f of [0.3, 0.6, 1, 1.5, 2, 3]) {
      const v = spawnIntervalFor(2, f, { minInterval: 0.1, maxInterval: 10 });
      expect(v).toBeLessThanOrEqual(prev);
      prev = v;
    }
  });
});