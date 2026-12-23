import { describe, it, expect } from 'vitest';
import { DifficultyDirector } from '../src/core/difficulty';
import { MODES } from '../src/core/config';

describe('DifficultyDirector', () => {
  it('starts at the initial value, within bounds', () => {
    const d = new DifficultyDirector(MODES.classic, 1);
    expect(d.value).toBeGreaterThanOrEqual(0.8);
    expect(d.value).toBeLessThanOrEqual(2.4);
  });

  it('clamps initial value to bounds', () => {
    const d = new DifficultyDirector(MODES.classic, 99);
    expect(d.value).toBeLessThanOrEqual(d.cap());
  });

  it('cap is bounded by the mode difficulty cap', () => {
    const d = new DifficultyDirector(MODES.zen, 5);
    expect(d.cap()).toBeLessThanOrEqual(MODES.zen.difficultyCap);
    expect(d.cap()).toBeLessThanOrEqual(2.4);
  });

  it('target never exceeds cap', () => {
    const d = new DifficultyDirector(MODES.blitz, 1);
    const inputs = {
      hits: 100,
      shots: 100,
      misses: 0,
      avgReactionMs: 120,
      currentCombo: 40,
      timeLeftMs: 5000,
      score: 100000,
      previousBest: 0,
      mode: MODES.blitz,
    };
    const t = d.target(inputs);
    expect(t).toBeLessThanOrEqual(d.cap());
    expect(t).toBeGreaterThanOrEqual(0.8);
  });

  it('lowers target for struggling players', () => {
    const d = new DifficultyDirector(MODES.classic, 1.2);
    const inputs = {
      hits: 0,
      shots: 20,
      misses: 20,
      avgReactionMs: 900,
      currentCombo: 0,
      timeLeftMs: 60000,
      score: 0,
      previousBest: 0,
      mode: MODES.classic,
    };
    const t = d.target(inputs);
    expect(t).toBeLessThan(1.2);
  });

  it('step moves value toward target, bounded', () => {
    const d = new DifficultyDirector(MODES.classic, 1);
    const inputs = {
      hits: 8,
      shots: 10,
      misses: 2,
      avgReactionMs: 250,
      currentCombo: 5,
      timeLeftMs: 80000,
      score: 1000,
      previousBest: 0,
      mode: MODES.classic,
    };
    const v = d.step(16.7, inputs);
    expect(v).toBeGreaterThanOrEqual(0.8);
    expect(v).toBeLessThanOrEqual(d.cap());
  });
});
