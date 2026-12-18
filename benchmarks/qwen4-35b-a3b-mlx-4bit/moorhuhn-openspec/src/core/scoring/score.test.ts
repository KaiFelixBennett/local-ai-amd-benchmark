import { describe, expect, it } from 'vitest';
import { computeShotScore, neutralScoreInput } from './score';

describe('computeShotScore', () => {
  it('is deterministic', () => {
    const input = neutralScoreInput({ speed: 220, depth: 0.8, precision: 0.2 });
    expect(computeShotScore(input)).toEqual(computeShotScore(input));
  });

  it('scores faster targets higher', () => {
    const slow = computeShotScore(neutralScoreInput({ speed: 50 }));
    const fast = computeShotScore(neutralScoreInput({ speed: 350 }));
    expect(fast.total).toBeGreaterThan(slow.total);
  });

  it('scores farther (smaller depth) targets higher', () => {
    const near = computeShotScore(neutralScoreInput({ depth: 1.5 }));
    const far = computeShotScore(neutralScoreInput({ depth: 0.6 }));
    expect(far.total).toBeGreaterThan(near.total);
  });

  it('scores smaller targets higher', () => {
    const big = computeShotScore(neutralScoreInput({ size: 1.2 }));
    const small = computeShotScore(neutralScoreInput({ size: 0.7 }));
    expect(small.total).toBeGreaterThan(big.total);
  });

  it('scores precise hits higher', () => {
    const edge = computeShotScore(neutralScoreInput({ precision: 0.9 }));
    const center = computeShotScore(neutralScoreInput({ precision: 0.05 }));
    expect(center.total).toBeGreaterThan(edge.total);
  });

  it('applies the combo multiplier', () => {
    const base = computeShotScore(neutralScoreInput({ comboMultiplier: 1 }));
    const combo = computeShotScore(neutralScoreInput({ comboMultiplier: 2 }));
    expect(combo.total).toBe(base.total * 2);
  });

  it('applies time and event multipliers', () => {
    const base = computeShotScore(neutralScoreInput());
    const boosted = computeShotScore(neutralScoreInput({ timeFactor: 1.2, eventMultiplier: 1.5 }));
    expect(boosted.total).toBe(Math.round(base.total * 1.2 * 1.5));
  });

  it('adds flat bonuses for streaks and specials', () => {
    const plain = computeShotScore(neutralScoreInput());
    const bonus = computeShotScore(
      neutralScoreInput({
        bonuses: {
          perfectStreak: 3,
          multiKill: true,
          swarmCount: 2,
          noMissStreak: 10,
          longshot: true,
          trickshot: false,
        },
      }),
    );
    // 25*2 + 50 + 40*1 + 25*2 + 60 = 250
    expect(bonus.parts.reduce((s, p) => s + p.value, 0)).toBe(250);
    expect(bonus.total).toBe(plain.total + 250);
  });

  it('omits inactive bonuses from the breakdown', () => {
    // Neutral factors: depth 1.6, size 1.3 and precision 1 all yield factor 1.
    const result = computeShotScore(neutralScoreInput({ depth: 1.6, size: 1.3, precision: 1 }));
    expect(result.parts).toEqual([]);
    expect(result.total).toBe(100);
  });

  it('labels breakdown parts with stable keys', () => {
    const result = computeShotScore(
      neutralScoreInput({ bonuses: { perfectStreak: 2, multiKill: false, swarmCount: 0, noMissStreak: 0, longshot: true, trickshot: false } }),
    );
    expect(result.parts.map((p) => p.label)).toEqual(['perfectStreak', 'longshot']);
  });
});
describe('perfectStreakScale', () => {
  it('defaults to a neutral scale', () => {
    const base = computeShotScore(
      neutralScoreInput({ bonuses: { perfectStreak: 3, multiKill: false, swarmCount: 0, noMissStreak: 0, longshot: false, trickshot: false } }),
    );
    const scaled = computeShotScore(
      neutralScoreInput({
        perfectStreakScale: 2,
        bonuses: { perfectStreak: 3, multiKill: false, swarmCount: 0, noMissStreak: 0, longshot: false, trickshot: false },
      }),
    );
    const basePart = base.parts.find((p) => p.label === 'perfectStreak');
    const scaledPart = scaled.parts.find((p) => p.label === 'perfectStreak');
    expect(basePart?.value).toBe(50);
    expect(scaledPart?.value).toBe(100);
  });
});
