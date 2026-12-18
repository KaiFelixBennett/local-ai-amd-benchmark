import { describe, expect, it } from 'vitest';
import { DIRECTOR } from '../src/config/balance';
import { DifficultyDirector, type DirectorStats } from '../src/systems/director';

function stats(overrides: Partial<DirectorStats> = {}): DirectorStats {
  return {
    shots: 10,
    hits: 8,
    misses: 2,
    perfects: 1,
    combo: 5,
    bestCombo: 8,
    score: 5000,
    elapsedMs: 30_000,
    timeLeftMs: 90_000,
    avgReactionMs: 1200,
    playerLevel: 10,
    ...overrides,
  };
}

function godLike(overrides: Partial<DirectorStats> = {}): DirectorStats {
  return stats({
    shots: 100,
    hits: 100,
    misses: 0,
    combo: 40,
    bestCombo: 40,
    score: 50_000,
    timeLeftMs: 5_000,
    avgReactionMs: 500,
    ...overrides,
  });
}

describe('DifficultyDirector', () => {
  it('keeps intensity and spawn interval within bounds under any input', () => {
    const d = new DifficultyDirector(10);
    for (let i = 0; i < 60; i++) {
      const out = d.update(godLike(), 1.0, 1.0);
      expect(out.intensity).toBeGreaterThanOrEqual(0);
      expect(out.intensity).toBeLessThanOrEqual(1);
      expect(out.spawnIntervalMs).toBeGreaterThanOrEqual(DIRECTOR.minIntervalMs);
      expect(out.spawnIntervalMs).toBeLessThanOrEqual(DIRECTOR.maxIntervalMs);
      expect(out.eventBoost).toBeGreaterThanOrEqual(0);
      expect(out.eventBoost).toBeLessThanOrEqual(1);
    }
  });

  it('protects beginners with a level soft cap', () => {
    const d = new DifficultyDirector(1);
    let intensity = 0;
    for (let i = 0; i < 60; i++) {
      intensity = d.update(godLike({ playerLevel: 1 }), 1.0, 1.0).intensity;
    }
    expect(intensity).toBeLessThanOrEqual(0.55 + 1e-6);
  });

  it('lets experienced players reach high intensity', () => {
    const d = new DifficultyDirector(10);
    let intensity = 0;
    for (let i = 0; i < 60; i++) {
      intensity = d.update(godLike(), 1.0, 1.0).intensity;
    }
    expect(intensity).toBeGreaterThan(0.95);
  });

  it('relaxes when the player keeps missing (fairness valve)', () => {
    const withMisses = new DifficultyDirector(10);
    const withoutMisses = new DifficultyDirector(10);
    let a = 0;
    let b = 0;
    for (let i = 0; i < 12; i++) {
      // Same accuracy, but `withMisses` accumulates a new miss every update.
      a = withMisses
        .update(stats({ shots: 10, hits: 3, misses: 2 + i, playerLevel: 10 }), 0.8, 1.0)
        .intensity;
      b = withoutMisses
        .update(stats({ shots: 10, hits: 3, misses: 2, playerLevel: 10 }), 0.8, 1.0)
        .intensity;
    }
    expect(a).toBeLessThan(b);
  });

  it('pushes intensity up for strong players and down for weak ones', () => {
    const strong = new DifficultyDirector(10);
    const weak = new DifficultyDirector(10);
    let s = 0;
    let w = 0;
    for (let i = 0; i < 40; i++) {
      s = strong.update(godLike(), 0.5, 1.0).intensity;
      w = weak.update(stats({ shots: 20, hits: 4, misses: 16, combo: 0, score: 500 }), 0.5, 1.0).intensity;
    }
    expect(s).toBeGreaterThan(w);
  });

  it('biases weights toward fast/heavy/rare targets at high intensity', () => {
    const d = new DifficultyDirector(10);
    for (let i = 0; i < 60; i++) d.update(godLike(), 1.0, 1.0);
    const out = d.update(godLike(), 1.0, 1.0);
    expect(out.weightBias['schnellfeder'] ?? 1).toBeGreaterThan(1.3);
    expect(out.weightBias['panzerpelz'] ?? 1).toBeGreaterThan(1.2);
    expect(out.weightBias['goldschnabel'] ?? 1).toBeGreaterThan(1.5);
    expect(out.weightBias['sturmvogel'] ?? 1).toBeGreaterThan(1.5);
  });

  it('spawn interval shrinks as intensity grows', () => {
    const calm = new DifficultyDirector(10);
    const calmOut = calm.update(stats({ hits: 7, misses: 3, combo: 0, score: 1000 }), 0.1, 1.0);
    const hot = new DifficultyDirector(10);
    let hotOut = calmOut;
    for (let i = 0; i < 60; i++) hotOut = hot.update(godLike(), 1.0, 1.0);
    expect(hotOut.spawnIntervalMs).toBeLessThan(calmOut.spawnIntervalMs);
  });

  it('provides an explanation string for the debug overlay', () => {
    const d = new DifficultyDirector(5);
    const out = d.update(stats(), 0.5, 1.0);
    expect(out.reason.length).toBeGreaterThan(0);
    expect(d.getIntensity()).toBe(out.intensity);
    expect(d.getLastStats()).not.toBeNull();
  });

  it('setPlayerLevel changes the cap', () => {
    const d = new DifficultyDirector(1);
    d.setPlayerLevel(10);
    let intensity = 0;
    for (let i = 0; i < 60; i++) intensity = d.update(godLike({ playerLevel: 10 }), 1.0, 1.0).intensity;
    expect(intensity).toBeGreaterThan(0.9);
  });
});