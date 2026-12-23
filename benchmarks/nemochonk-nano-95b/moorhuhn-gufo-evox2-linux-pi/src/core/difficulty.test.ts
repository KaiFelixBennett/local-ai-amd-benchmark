import { describe, expect, it } from 'vitest';
import { DifficultyDirector } from './difficulty';

const sample = {
  accuracy: 90,
  averageReaction: 400,
  combo: 20,
  misses: 0,
  shots: 30,
  remainingRatio: 0.5,
  score: 20000,
};

describe('Difficulty Director', () => {
  it('fordert gute Spieler, bleibt aber begrenzt', () => {
    const director = new DifficultyDirector();
    for (let index = 0; index < 30; index += 1) director.update(sample);
    expect(director.factor).toBeLessThanOrEqual(1.65);
    expect(director.factor).toBeGreaterThan(1);
  });

  it('überfordert neue Spieler nicht', () => {
    const director = new DifficultyDirector();
    for (let index = 0; index < 30; index += 1)
      director.update({ ...sample, accuracy: 10, averageReaction: 3000, combo: 0, misses: 20 });
    expect(director.factor).toBeGreaterThanOrEqual(0.72);
    expect(director.factor).toBeLessThan(1);
  });
});
