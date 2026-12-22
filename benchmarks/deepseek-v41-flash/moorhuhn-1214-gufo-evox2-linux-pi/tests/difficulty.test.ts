import { describe, expect, it } from 'vitest';
import { DIFFICULTY_MAX, DIFFICULTY_MIN, computeDifficulty } from '../src/game/logic/difficulty';
import type { DifficultyInput } from '../src/core/types';

const baseInput: DifficultyInput = {
  base: 1,
  accuracy: 0.5,
  combo: 0,
  reactionMs: 1000,
  remainingRatio: 0.7,
  recentMisses: 0,
  score: 0,
  elapsedSec: 30,
  deterministic: false,
};

describe('Difficulty Director', () => {
  it('begrenzt den Faktor hart nach oben und unten', () => {
    const low = computeDifficulty({ ...baseInput, base: -10, accuracy: 0 });
    const high = computeDifficulty({ ...baseInput, base: 99, accuracy: 1, combo: 99, reactionMs: 100 });
    expect(low.value).toBeGreaterThanOrEqual(DIFFICULTY_MIN);
    expect(high.value).toBeLessThanOrEqual(DIFFICULTY_MAX);
    expect(high.adaptive).toBeLessThanOrEqual(0.32);
    expect(low.adaptive).toBeGreaterThanOrEqual(-0.32);
  });

  it('fordert starke Spieler stärker, ohne die Basis zu sprengen', () => {
    const neutral = computeDifficulty(baseInput);
    const strong = computeDifficulty({
      ...baseInput,
      accuracy: 0.92,
      combo: 20,
      reactionMs: 420,
      score: 9000,
      elapsedSec: 30,
    });
    expect(strong.value).toBeGreaterThan(neutral.value);
    expect(strong.spawnRateMult).toBeGreaterThanOrEqual(neutral.spawnRateMult);
    expect(strong.reason).toContain('accuracy-high');
    expect(strong.reason).toContain('combo-high');
    expect(strong.value - baseInput.base).toBeLessThanOrEqual(0.32 + 1e-9);
  });

  it('nimmt bei vielen Fehlschüssen und niedriger Quote Druck heraus', () => {
    const neutral = computeDifficulty(baseInput);
    const struggling = computeDifficulty({
      ...baseInput,
      accuracy: 0.2,
      combo: 0,
      reactionMs: 1900,
      score: 200,
      elapsedSec: 40,
      recentMisses: 4,
    });
    expect(struggling.value).toBeLessThan(neutral.value);
    expect(struggling.reason).toContain('misses-recent');
    expect(struggling.reason).toContain('accuracy-low');
  });

  it('reagiert auf die Schlussphase', () => {
    const normal = computeDifficulty({ ...baseInput, remainingRatio: 0.8 });
    const final = computeDifficulty({ ...baseInput, remainingRatio: 0.05 });
    expect(final.value).toBeGreaterThan(normal.value);
    expect(final.reason).toContain('final-pressure');
  });

  it('bleibt bei Daily deterministisch und ignoriert Spielerwerte', () => {
    const fixed = computeDifficulty({ ...baseInput, base: 1.1, deterministic: true });
    const fixedStrong = computeDifficulty({
      ...baseInput,
      base: 1.1,
      deterministic: true,
      accuracy: 1,
      combo: 40,
      reactionMs: 150,
      remainingRatio: 0.01,
    });
    expect(fixed.value).toBe(1.1);
    expect(fixed.adaptive).toBe(0);
    expect(fixedStrong.value).toBe(fixed.value);
    expect(fixed.reason).toEqual(['daily-fixed']);
  });

  it('liefert abgeleitete Spawn- und Tempo-Multiplikatoren', () => {
    const state = computeDifficulty(baseInput);
    expect(state.spawnRateMult).toBeCloseTo(0.99, 5);
    expect(state.speedMult).toBeCloseTo(0.99, 5);
    expect(state.specialChance).toBeGreaterThanOrEqual(0.03);
    expect(state.maxTargetsBonus).toBe(0);
  });
});
