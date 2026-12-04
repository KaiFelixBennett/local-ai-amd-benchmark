import { describe, expect, it } from 'vitest';
import {
  comboWindowFor,
  difficultyTarget,
  reactionScore,
  spawnRateFor,
  speedMultiplierFor,
  stepDifficulty,
} from '../src/core/difficulty';
import { DIFFICULTY } from '../src/core/config';

const weak = {
  accuracy: 0.1,
  combo: 0,
  reactionMs: 1400,
  misses: 20,
  shots: 30,
  score: 0,
  par: 48000,
};

const strong = {
  accuracy: 0.95,
  combo: 40,
  reactionMs: 220,
  misses: 1,
  shots: 100,
  score: 90000,
  par: 48000,
};

describe('Difficulty Director', () => {
  it('clamps the target between min and max', () => {
    expect(difficultyTarget(weak)).toBeGreaterThanOrEqual(DIFFICULTY.min);
    expect(difficultyTarget(strong)).toBeLessThanOrEqual(DIFFICULTY.max);
  });

  it('demands more from strong players than from weak ones', () => {
    expect(difficultyTarget(strong)).toBeGreaterThan(difficultyTarget(weak) + 0.2);
  });

  it('raises pressure as the round runs out', () => {
    const mid = {
      accuracy: 0.6,
      combo: 10,
      reactionMs: 520,
      misses: 2,
      shots: 20,
      score: 20000,
      par: 48000,
      duration: 120,
    };
    const early = difficultyTarget({ ...mid, timeLeft: 120 });
    const late = difficultyTarget({ ...mid, timeLeft: 1 });
    expect(late).toBeGreaterThan(early);
    expect(late).toBeLessThanOrEqual(DIFFICULTY.max);
  });

  it('scores fast reactions higher', () => {
    expect(reactionScore(250)).toBeGreaterThan(reactionScore(1000));
    expect(reactionScore(Number.NaN)).toBe(0.5);
  });

  it('limits the change per second so one hit cannot spike difficulty', () => {
    const start = 0.3;
    const afterSmallStep = stepDifficulty(start, 1, 0.5);
    expect(afterSmallStep - start).toBeLessThanOrEqual(DIFFICULTY.maxDelta * 0.5 + 1e-9);
    const afterZeroStep = stepDifficulty(start, 1, 0);
    expect(afterZeroStep).toBe(start);
  });

  it('moves toward the target over time', () => {
    let current = 0.2;
    for (let i = 0; i < 1500; i++) current = stepDifficulty(current, 0.9, 1 / 60);
    expect(current).toBeGreaterThan(0.85);
    expect(current).toBeLessThanOrEqual(1);
  });

  it('shortens the combo window with difficulty but keeps the floor', () => {
    expect(comboWindowFor(2400, 0.2)).toBeGreaterThan(comboWindowFor(2400, 1));
    expect(comboWindowFor(1000, 1)).toBeGreaterThanOrEqual(900);
  });

  it('scales speed and spawn rate sensibly', () => {
    expect(speedMultiplierFor(1)).toBeGreaterThan(speedMultiplierFor(0));
    expect(spawnRateFor(1)).toBeGreaterThan(spawnRateFor(0));
    expect(spawnRateFor(0)).toBeGreaterThan(0.5);
  });
});
