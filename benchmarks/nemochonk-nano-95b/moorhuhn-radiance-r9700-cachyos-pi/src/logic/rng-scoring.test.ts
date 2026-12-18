import { describe, expect, it } from 'vitest';
import { SeededRandom, dailySeed } from './rng';
import { ComboTracker, DifficultyDirector, calculateScore, comboMultiplier, rankForScore } from './scoring';
import { getSpawnRule, makeFlightPath, sampleFlightPath } from './spawn';

 describe('deterministic random and daily seeds', () => {
  it('repeats the same sequence for the same seed', () => {
    const a = new SeededRandom('daily-2026-04-01');
    const b = new SeededRandom('daily-2026-04-01');
    expect(Array.from({ length: 8 }, () => a.next())).toEqual(Array.from({ length: 8 }, () => b.next()));
  });

  it('creates a stable local daily seed', () => {
    expect(dailySeed(new Date(2026, 0, 2, 23, 59))).toBe('daily-2026-01-02');
    expect(dailySeed(new Date(2026, 0, 2, 1, 0))).toBe('daily-2026-01-02');
  });

  it('creates different flight paths for different seeds', () => {
    const a = makeFlightPath('korkenzieher', new SeededRandom('a'));
    const b = makeFlightPath('korkenzieher', new SeededRandom('b'));
    expect(sampleFlightPath(a, .4, 1)).not.toEqual(sampleFlightPath(b, .4, 1));
  });
});

describe('score, combo and ranks', () => {
  it('rewards precision, combo and event multipliers', () => {
    const normal = calculateScore({ base: 100, precision: 0, combo: 0 });
    const perfect = calculateScore({ base: 100, precision: 1, combo: 10, eventMultiplier: 2 });
    expect(perfect).toBeGreaterThan(normal * 2);
    expect(comboMultiplier(20)).toBe(2);
    expect(rankForScore(24000)).toBe('SSS');
    expect(rankForScore(0)).toBe('D');
  });

  it('expires combos and softens misses', () => {
    const combo = new ComboTracker(2);
    combo.hit(true, 16); combo.hit(false, 16);
    expect(combo.combo).toBe(2);
    combo.miss();
    expect(combo.combo).toBe(1);
    combo.update(3);
    expect(combo.combo).toBe(0);
  });

  it('bounds difficulty adaptation', () => {
    const director = new DifficultyDirector();
    for (let i = 0; i < 100; i += 1) director.update({ accuracy: 1, combo: 100, reaction: 100, timeRemaining: 1, misses: 0, score: 999999 });
    expect(director.factor).toBeLessThanOrEqual(1.5);
    for (let i = 0; i < 100; i += 1) director.update({ accuracy: 0, combo: 0, reaction: 5000, timeRemaining: 100, misses: 100, score: 0 });
    expect(director.factor).toBeGreaterThanOrEqual(.75);
  });
});

describe('spawn rules', () => {
  it('makes blitz faster and storm birds event-dependent', () => {
    const classic = getSpawnRule('classic', 'bog', 0, null);
    const blitz = getSpawnRule('blitz', 'cliffs', 0, 'storm');
    expect(blitz.interval).toBeLessThan(classic.interval);
    expect(blitz.allowed).toContain('sturmvogel');
    expect(getSpawnRule('classic', 'bog', 0, null).allowed).not.toContain('sturmvogel');
  });
});
