import { describe, expect, it } from 'vitest';
import { createRng } from '../rng/seeded-rng';
import {
  DifficultyDirector,
  GRACE_PRESSURE_CAP,
  GRACE_SHOTS,
  MODIFIER_BOUNDS,
  SMOOTH_TAU_MS,
  type DifficultySignals,
} from './difficulty-director';

const neutral: DifficultySignals = {
  shots: 20,
  hits: 10,
  misses: 0,
  accuracy: 0.5,
  combo: 0,
  avgReactionMs: 1500,
  score: 0,
  remainingFraction: 1,
};

const strong: DifficultySignals = {
  shots: 60,
  hits: 50,
  misses: 0,
  accuracy: 0.95,
  combo: 12,
  avgReactionMs: 400,
  score: 20000,
  remainingFraction: 0.5,
};

function settle(
  director: DifficultyDirector,
  signals: DifficultySignals,
  steps = 200,
  dtMs = SMOOTH_TAU_MS,
): number {
  for (let i = 0; i < steps; i += 1) director.update(dtMs, signals);
  return director.currentPressure;
}

function expectInBounds(mods: ReturnType<DifficultyDirector['update']>): void {
  expect(mods.spawnIntervalScale).toBeGreaterThanOrEqual(MODIFIER_BOUNDS.spawnIntervalScale.min);
  expect(mods.spawnIntervalScale).toBeLessThanOrEqual(MODIFIER_BOUNDS.spawnIntervalScale.max);
  expect(mods.speedScale).toBeGreaterThanOrEqual(MODIFIER_BOUNDS.speedScale.min);
  expect(mods.speedScale).toBeLessThanOrEqual(MODIFIER_BOUNDS.speedScale.max);
  expect(mods.rareWeightScale).toBeGreaterThanOrEqual(MODIFIER_BOUNDS.rareWeightScale.min);
  expect(mods.rareWeightScale).toBeLessThanOrEqual(MODIFIER_BOUNDS.rareWeightScale.max);
}

describe('difficulty director bounds', () => {
  it('keeps modifiers in bounds for extreme inputs', () => {
    const director = new DifficultyDirector();
    const extreme: DifficultySignals = {
      shots: 1000,
      hits: 1000,
      misses: 0,
      accuracy: 1,
      combo: 500,
      avgReactionMs: 0,
      score: 1e9,
      remainingFraction: 0,
    };
    settle(director, extreme);
    expect(director.currentPressure).toBeGreaterThan(0.8);
    expectInBounds(director.explain().modifiers);
    expectInBounds(director.explain().modifiers);
  });

  it('keeps modifiers in bounds for fuzzed random inputs', () => {
    const rng = createRng(424242);
    const director = new DifficultyDirector();
    for (let i = 0; i < 500; i += 1) {
      const signals: DifficultySignals = {
        shots: rng.int(0, 200),
        hits: rng.int(0, 200),
        misses: rng.int(0, 60),
        accuracy: rng.range(0, 1),
        combo: rng.int(0, 40),
        avgReactionMs: rng.range(0, 3000),
        score: rng.range(0, 40000),
        remainingFraction: rng.range(0, 1),
      };
      expectInBounds(director.update(rng.range(16, 2000), signals));
    }
  });
});

describe('difficulty director fairness', () => {
  it('caps pressure during the new-player grace window', () => {
    const director = new DifficultyDirector();
    const pressure = settle(director, { ...strong, shots: GRACE_SHOTS - 1 });
    expect(pressure).toBeLessThanOrEqual(GRACE_PRESSURE_CAP + 1e-9);
    expect(director.explain().graceActive).toBe(true);
    // Neutral baseline: intervals are not shortened below 1.
    expect(director.explain().modifiers.spawnIntervalScale).toBeGreaterThan(1);
  });

  it('lifts the grace cap once enough shots were fired', () => {
    const director = new DifficultyDirector();
    const pressure = settle(director, { ...strong, shots: GRACE_SHOTS });
    expect(pressure).toBeGreaterThan(GRACE_PRESSURE_CAP);
    expect(director.explain().graceActive).toBe(false);
  });

  it('pulls pressure down with accumulated misses', () => {
    const clean = new DifficultyDirector();
    const messy = new DifficultyDirector();
    const cleanPressure = settle(clean, strong);
    const messyPressure = settle(messy, { ...strong, misses: 12, accuracy: 0.3, combo: 0 });
    expect(messyPressure).toBeLessThan(cleanPressure);
    expect(messy.explain().mercy).toBe(1);
  });
});

describe('difficulty director smoothing and determinism', () => {
  it('does not jump on a single update', () => {
    const director = new DifficultyDirector();
    director.update(1, strong);
    expect(director.currentPressure).toBeLessThan(0.01);
  });

  it('converges towards the target over time constants', () => {
    const director = new DifficultyDirector();
    settle(director, strong, 10);
    // Target for `strong`: 0.3+0.2+0.15+0.15+0.2*0.25 = 0.85, no mercy.
    expect(director.currentPressure).toBeGreaterThan(0.84);
    expect(director.currentPressure).toBeLessThanOrEqual(0.85 + 1e-9);
  });

  it('is deterministic for identical input sequences', () => {
    const a = new DifficultyDirector();
    const b = new DifficultyDirector();
    const rng = createRng(99);
    for (let i = 0; i < 50; i += 1) {
      const signals: DifficultySignals = {
        shots: rng.int(0, 100),
        hits: rng.int(0, 100),
        misses: rng.int(0, 30),
        accuracy: rng.range(0, 1),
        combo: rng.int(0, 20),
        avgReactionMs: rng.range(0, 2000),
        score: rng.range(0, 30000),
        remainingFraction: rng.range(0, 1),
      };
      const dt = rng.range(16, 500);
      expect(a.update(dt, signals)).toEqual(b.update(dt, signals));
    }
    expect(a.explain()).toEqual(b.explain());
  });
});

describe('difficulty director signal reactions', () => {
  const cases: { name: string; low: DifficultySignals; high: DifficultySignals }[] = [
    { name: 'accuracy', low: { ...neutral, accuracy: 0.2 }, high: { ...neutral, accuracy: 0.9 } },
    { name: 'combo', low: { ...neutral, combo: 0 }, high: { ...neutral, combo: 12 } },
    {
      name: 'reaction time',
      low: { ...neutral, hits: 10, avgReactionMs: 1500 },
      high: { ...neutral, hits: 10, avgReactionMs: 300 },
    },
    { name: 'score', low: { ...neutral, score: 0 }, high: { ...neutral, score: 20000 } },
    {
      name: 'remaining time',
      low: { ...neutral, remainingFraction: 1 },
      high: { ...neutral, remainingFraction: 0 },
    },
  ];

  for (const { name, low, high } of cases) {
    it(`raises pressure with higher ${name}`, () => {
      const lowDirector = new DifficultyDirector();
      const highDirector = new DifficultyDirector();
      settle(lowDirector, low, 50);
      settle(highDirector, high, 50);
      expect(highDirector.currentPressure).toBeGreaterThan(lowDirector.currentPressure);
    });
  }

  it('exposes per-signal contributions in explain()', () => {
    const director = new DifficultyDirector();
    settle(director, strong, 5);
    const explanation = director.explain();
    expect(explanation.contributions.accuracy).toBeCloseTo(1, 5);
    expect(explanation.contributions.combo).toBeCloseTo(1, 5);
    expect(explanation.contributions.reaction).toBeCloseTo(1, 5);
    expect(explanation.contributions.score).toBeCloseTo(1, 5);
    expect(explanation.contributions.time).toBeCloseTo(0.25, 5);
    expect(explanation.mercy).toBe(0);
    expect(explanation.pressure).toBeCloseTo(director.currentPressure, 9);
  });
});