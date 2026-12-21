import { describe, it, expect } from 'vitest';
import { computeDifficultyFactor, DIFFICULTY_MIN, DIFFICULTY_MAX } from './difficulty';
import { Weapon, MAGAZINE_SIZE } from './weapon';

describe('difficulty', () => {
  it('clamps factor', () => {
    const f = computeDifficultyFactor({
      hitRate: 1, combo: 20, avgReactionMs: 100, remainingSeconds: 0,
      totalDurationSeconds: 120, missCount: 10, score: 9999,
    });
    expect(f.factor).toBeGreaterThanOrEqual(DIFFICULTY_MIN);
    expect(f.factor).toBeLessThanOrEqual(DIFFICULTY_MAX);
  });
  it('stays in range for low stats', () => {
    const f = computeDifficultyFactor({
      hitRate: 0, combo: 0, avgReactionMs: 0, remainingSeconds: 100,
      totalDurationSeconds: 120, missCount: 0, score: 0,
    });
    expect(f.factor).toBeGreaterThanOrEqual(DIFFICULTY_MIN);
    expect(f.factor).toBeLessThanOrEqual(DIFFICULTY_MAX);
  });
});

describe('weapon', () => {
  it('magazine size is 6', () => {
    expect(MAGAZINE_SIZE).toBe(6);
    expect(new Weapon().ammo).toBe(6);
  });
  it('fire decreases ammo and reload refills', () => {
    const w = new Weapon();
    expect(w.fire()).toBe(true);
    expect(w.ammo).toBe(5);
    expect(w.startReload()).toBe(true);
    w.finishReload();
    expect(w.ammo).toBe(6);
    expect(w.isReloading).toBe(false);
  });
  it('cannot fire when reloading or empty', () => {
    const w = new Weapon();
    w.fire();
    w.startReload();
    expect(w.fire()).toBe(false);
    w.finishReload();
    for (let i = 0; i < 6; i++) w.fire();
    expect(w.fire()).toBe(false);
    expect(w.isEmpty()).toBe(true);
  });
});