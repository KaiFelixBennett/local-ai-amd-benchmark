import { describe, expect, it } from 'vitest';
import {
  DifficultyDirector,
  computeDifficulty,
  difficultySpeedMul,
  scaledSpawnInterval,
  updateReactionAverage,
} from '../src/core/difficulty';
import type { DifficultyBounds } from '../src/config/types';

const bounds: DifficultyBounds = {
  min: 0.85,
  max: 1.5,
  accuracyWeight: 0.3,
  comboWeight: 0.2,
  scoreWeight: 0.1,
  missWeight: 0.3,
  reactionWeight: 0.1,
  timeWeight: 0.1,
  smoothing: 0.5,
};

describe('difficulty director', () => {
  it('is always clamped within configured bounds', () => {
    const extreme = computeDifficulty(
      {
        accuracy: 1,
        combo: 99,
        reactionMs: 100,
        timeRemainingFrac: 0,
        recentMisses: 0,
        scoreProgress: 99,
      },
      bounds
    );
    expect(extreme).toBeLessThanOrEqual(bounds.max);
    expect(extreme).toBeGreaterThanOrEqual(bounds.min);
    const awful = computeDifficulty(
      {
        accuracy: 0,
        combo: 0,
        reactionMs: 2000,
        timeRemainingFrac: 1,
        recentMisses: 10,
        scoreProgress: 0,
      },
      bounds
    );
    expect(awful).toBeGreaterThanOrEqual(bounds.min);
    expect(awful).toBeLessThanOrEqual(bounds.max);
  });

  it('rewards strong play with a higher factor than weak play', () => {
    const strong = computeDifficulty(
      {
        accuracy: 0.95,
        combo: 20,
        reactionMs: 350,
        timeRemainingFrac: 0.5,
        recentMisses: 0,
        scoreProgress: 1.5,
      },
      bounds
    );
    const weak = computeDifficulty(
      {
        accuracy: 0.25,
        combo: 0,
        reactionMs: 1200,
        timeRemainingFrac: 0.5,
        recentMisses: 5,
        scoreProgress: 0.3,
      },
      bounds
    );
    expect(strong).toBeGreaterThan(weak);
  });

  it('smooths changes and can reset', () => {
    const d = new DifficultyDirector(bounds);
    const input = {
      accuracy: 1,
      combo: 30,
      reactionMs: 200,
      timeRemainingFrac: 0.1,
      recentMisses: 0,
      scoreProgress: 2,
    };
    const target = d.target(input);
    const after = d.update(0.1, input);
    expect(after).toBeGreaterThan(1);
    expect(after).toBeLessThanOrEqual(target);
    d.reset();
    expect(d.factor).toBe(1);
  });

  it('derived helpers respect floors', () => {
    expect(scaledSpawnInterval(1.2, 99)).toBeCloseTo(1.2 * 0.42);
    expect(scaledSpawnInterval(1.2, 1.2)).toBeCloseTo(1);
    expect(difficultySpeedMul(0.85)).toBeCloseTo(0.86);
    expect(updateReactionAverage(0, 500)).toBe(500);
    expect(updateReactionAverage(500, 700, 0.25)).toBe(550);
  });
});
