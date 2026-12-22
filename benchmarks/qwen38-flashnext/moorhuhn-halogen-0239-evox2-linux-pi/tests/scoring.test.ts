import { describe, it, expect } from 'vitest';
import { computeShotScore, isPerfectHit } from '../src/logic/scoring';
import { BALANCE } from '../src/config/balance';
import type { ShotScoreInput } from '../src/logic/types';

function baseInput(): ShotScoreInput {
  return {
    base: 100,
    speedNorm: 0.5,
    depth: 0.5,
    sizeNorm: 0.5,
    precisionNorm: 0.8,
    isPerfect: false,
    comboMultiplier: 1,
    eventMultiplier: 1,
    timeLeftFrac: 0.5,
    bonuses: { longshot: false, trickshot: false, swarm: false, multikill: 0, streakBonus: 0 },
  };
}

describe('scoring', () => {
  it('is deterministic', () => {
    expect(computeShotScore(baseInput()).total).toBe(computeShotScore(baseInput()).total);
  });

  it('perfect hits are worth more (2x precision factor)', () => {
    const perfect = computeShotScore({ ...baseInput(), isPerfect: true, precisionNorm: 0.2 });
    const normal = computeShotScore({ ...baseInput(), isPerfect: false, precisionNorm: 0.2 });
    expect(perfect.total).toBeGreaterThan(normal.total);
    expect(perfect.precisionFactor).toBeCloseTo(BALANCE.perfectFactor);
  });

  it('perfect zone boundary', () => {
    expect(isPerfectHit(0.39)).toBe(true);
    expect(isPerfectHit(0.41)).toBe(false);
  });

  it('combos scale the score', () => {
    const low = computeShotScore({ ...baseInput(), comboMultiplier: 1 });
    const high = computeShotScore({ ...baseInput(), comboMultiplier: 3 });
    expect(high.total).toBeGreaterThan(low.total * 2);
  });

  it('small and far targets score more', () => {
    const close = computeShotScore({ ...baseInput(), depth: 0.9, sizeNorm: 0.9 });
    const far = computeShotScore({ ...baseInput(), depth: 0.1, sizeNorm: 0.1 });
    expect(far.total).toBeGreaterThan(close.total);
  });

  it('multikill adds flat bonus', () => {
    const one = computeShotScore({
      ...baseInput(),
      bonuses: { ...baseInput().bonuses, multikill: 1 },
    });
    const three = computeShotScore({
      ...baseInput(),
      bonuses: { ...baseInput().bonuses, multikill: 3 },
    });
    expect(three.total - one.total).toBe(BALANCE.multikillWindow.bonusPerExtraKill * 2);
  });

  it('longshot applies at deep targets', () => {
    const input = baseInput();
    const shot = computeShotScore({
      ...input,
      depth: 0.2,
      bonuses: { ...input.bonuses, longshot: true },
    });
    const normal = computeShotScore({ ...input, depth: 0.2 });
    expect(shot.total - normal.total).toBe(BALANCE.longshotBonus);
  });

  it('event multiplier scales everything', () => {
    const a = computeShotScore({ ...baseInput(), eventMultiplier: 2 });
    const b = computeShotScore(baseInput());
    expect(a.total).toBeGreaterThan(b.total);
  });
});
