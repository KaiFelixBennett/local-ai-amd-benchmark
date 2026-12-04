import { describe, expect, it } from 'vitest';
import {
  accuracyOf,
  comboMultiplier,
  computeScore,
  depthFactor,
  isPerfectHit,
  multikillBonus,
  precisionFactor,
  scoreBreakdownLines,
  sizeFactor,
  speedFactor,
  timeBonus,
  type ScoreInput,
} from '../src/systems/scoring';
import { SCORING } from '../src/config/balance';

function input(overrides: Partial<ScoreInput> = {}): ScoreInput {
  return {
    baseScore: 100,
    speed: 320,
    depth: 0.5,
    scale: 1,
    hitDistanceRatio: 0.5,
    perfectRadiusRatio: SCORING.perfectHitRatio,
    combo: 1,
    multiplier: 1,
    perfectStreak: 0,
    eventMultiplier: 1,
    sceneryMultiplier: 1,
    multikillIndex: 0,
    longshot: false,
    trickshot: false,
    swarmBonus: false,
    swarmBonusKey: 'bonus.swarm',
    noMissStreak: 0,
    streakIndex: 0,
    ...overrides,
  };
}

describe('perfect hit detection', () => {
  it('treats hits inside the core radius as perfect', () => {
    expect(isPerfectHit(0, 0.34)).toBe(true);
    expect(isPerfectHit(0.34, 0.34)).toBe(true);
    expect(isPerfectHit(0.35, 0.34)).toBe(false);
  });

  it('never calls negative ratios perfect', () => {
    expect(isPerfectHit(-0.2, 0.34)).toBe(false);
  });
});

describe('score factors', () => {
  it('speed factor is clamped to the configured band', () => {
    expect(speedFactor(0)).toBe(SCORING.speedFactorMin);
    expect(speedFactor(100000)).toBe(SCORING.speedFactorMax);
    expect(speedFactor(SCORING.speedReference)).toBeCloseTo(1, 5);
  });

  it('far targets are worth more', () => {
    expect(depthFactor(1)).toBeGreaterThan(depthFactor(0));
    expect(depthFactor(0)).toBe(SCORING.depthFactorMin);
    expect(depthFactor(1)).toBe(SCORING.depthFactorMax);
  });

  it('small targets are worth more', () => {
    expect(sizeFactor(0.6)).toBeGreaterThan(sizeFactor(1.4));
  });

  it('centre hits score better than edge hits', () => {
    expect(precisionFactor(0, false)).toBeGreaterThan(precisionFactor(0.9, false));
    expect(precisionFactor(0.1, true)).toBeGreaterThan(precisionFactor(0.1, false));
  });
});

describe('computeScore', () => {
  it('is deterministic', () => {
    const a = computeScore(input({ combo: 8, multiplier: 2 }));
    const b = computeScore(input({ combo: 8, multiplier: 2 }));
    expect(a.total).toBe(b.total);
  });

  it('grows with combo multiplier', () => {
    const low = computeScore(input({ multiplier: 1 }));
    const high = computeScore(input({ multiplier: 3 }));
    expect(high.total).toBeGreaterThan(low.total);
  });

  it('perfect hits beat edge hits with identical inputs', () => {
    const centre = computeScore(input({ hitDistanceRatio: 0.05 }));
    const edge = computeScore(input({ hitDistanceRatio: 0.95 }));
    expect(centre.perfect).toBe(true);
    expect(edge.perfect).toBe(false);
    expect(centre.total).toBeGreaterThan(edge.total);
  });

  it('adds multikill, longshot, trickshot and swarm bonuses', () => {
    const base = computeScore(input());
    const withBonuses = computeScore(
      input({ multikillIndex: 2, longshot: true, trickshot: true, swarmBonus: true }),
    );
    const expectedExtra = multikillBonus(2) + SCORING.longshotBonus + SCORING.trickshotBonus + SCORING.swarmBonus;
    expect(withBonuses.total - base.total).toBeCloseTo(expectedExtra, 0);
    expect(withBonuses.bonuses.length).toBe(4);
  });

  it('event and scenery multipliers stack multiplicatively', () => {
    const neutral = computeScore(input());
    const boosted = computeScore(input({ eventMultiplier: 1.5, sceneryMultiplier: 2 }));
    expect(boosted.product).toBeCloseTo(neutral.product * 3, 5);
  });

  it('never returns less than one point', () => {
    const tiny = computeScore(
      input({ baseScore: 0, speed: 0, depth: 0, scale: 1.5, hitDistanceRatio: 1, multiplier: 0.1, eventMultiplier: 0, sceneryMultiplier: 0 }),
    );
    expect(tiny.total).toBeGreaterThanOrEqual(1);
  });

  it('perfect streak adds a bounded bonus', () => {
    const one = computeScore(input({ perfectStreak: 0, hitDistanceRatio: 0.1 }));
    const many = computeScore(input({ perfectStreak: 50, hitDistanceRatio: 0.1 }));
    expect(many.total).toBeGreaterThan(one.total);
    const capped = computeScore(input({ perfectStreak: 500, hitDistanceRatio: 0.1 }));
    expect(capped.total).toBe(many.total);
  });

  it('combo multiplier is capped', () => {
    expect(comboMultiplier(1)).toBe(1);
    expect(comboMultiplier(1000)).toBeLessThanOrEqual(6);
    expect(comboMultiplier(3)).toBeGreaterThan(comboMultiplier(2));
  });

  it('breakdown lines include base and factors', () => {
    const result = computeScore(input({ multiplier: 2, eventMultiplier: 1.25 }));
    const lines = scoreBreakdownLines(result);
    const keys = lines.map((l) => l.key);
    expect(keys).toContain('results.breakdown.base');
    expect(keys).toContain('results.breakdown.combo');
    expect(keys).toContain('results.breakdown.event');
  });
});

describe('round level helpers', () => {
  it('time bonus scales with remaining seconds', () => {
    expect(timeBonus(10, 6)).toBe(60);
    expect(timeBonus(0, 6)).toBe(0);
    expect(timeBonus(-5, 6)).toBe(0);
    expect(timeBonus(10, 0)).toBe(0);
  });

  it('accuracy is clamped and safe for zero shots', () => {
    expect(accuracyOf(0, 0)).toBe(0);
    expect(accuracyOf(8, 10)).toBeCloseTo(0.8);
    expect(accuracyOf(11, 10)).toBe(1);
  });
});
