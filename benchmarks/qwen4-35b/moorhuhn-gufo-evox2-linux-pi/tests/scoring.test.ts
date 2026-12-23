import { describe, expect, it } from 'vitest';
import {
  comboMultiplier,
  computeHitScore,
  computeHitScoreWith,
  hitQuality,
  multikillBonus,
  noMissBonus,
  perfectStreakBonus,
  comboStreakBonus,
  type HitScoreInput,
} from '../src/systems/scoring';

const baseInput: HitScoreInput = {
  baseScore: 100,
  targetSpeed: 100,
  depth: 0.6,
  scale: 1,
  precision: 0.5,
  comboBefore: 0,
  timeLeftFrac: 0.5,
  eventMultiplier: 1,
  centerDistancePx: 100,
};

describe('hit quality', () => {
  it('classifies perfect / good / graze', () => {
    expect(hitQuality(0.1, 0.4)).toBe('perfect');
    expect(hitQuality(0.5, 0.4)).toBe('good');
    expect(hitQuality(0.95, 0.4)).toBe('graze');
    expect(hitQuality(0.4, 0.4)).toBe('perfect');
  });
});

describe('combo multiplier', () => {
  it('grows in steps and caps', () => {
    expect(comboMultiplier(0)).toBe(1);
    expect(comboMultiplier(2)).toBe(1);
    expect(comboMultiplier(3)).toBeCloseTo(1.25);
    expect(comboMultiplier(6)).toBeCloseTo(1.5);
    expect(comboMultiplier(1000)).toBeLessThanOrEqual(4);
  });
});

describe('computeHitScore', () => {
  it('base hit without bonuses equals base score', () => {
    const r = computeHitScore({
      ...baseInput,
      targetSpeed: 0,
      depth: 0.5,
      scale: 1,
      precision: 0.5,
      timeLeftFrac: 0.5,
      comboBefore: 0,
    });
    expect(r.total).toBe(100);
    expect(r.factors).toHaveLength(0);
  });

  it('perfect hits multiply by 1.5', () => {
    const perfect = computeHitScoreWith({ ...baseInput, speed: 0 } as HitScoreInput, 'perfect');
    expect(perfect.perfect).toBe(true);
    const good = computeHitScoreWith(baseInput, 'good');
    expect(perfect.total).toBeGreaterThan(good.total);
    expect(Math.round((perfect.total / good.total) * 100) / 100).toBeCloseTo(1.5, 1);
  });

  it('graze reduces the score', () => {
    const graze = computeHitScoreWith(baseInput, 'graze');
    const good = computeHitScoreWith(baseInput, 'good');
    expect(graze.total).toBeLessThan(good.total);
  });

  it('faster targets score higher', () => {
    const fast = computeHitScore({ ...baseInput, targetSpeed: 400 });
    const slow = computeHitScore({ ...baseInput, targetSpeed: 50 });
    expect(fast.total).toBeGreaterThan(slow.total);
  });

  it('far/small targets score higher (depth + size)', () => {
    const far = computeHitScore({ ...baseInput, depth: 0.1, scale: 0.5 });
    const near = computeHitScore({ ...baseInput, depth: 0.9, scale: 1.4 });
    expect(far.total).toBeGreaterThan(near.total);
  });

  it('late-round hits get a time urgency bonus', () => {
    const late = computeHitScore({ ...baseInput, timeLeftFrac: 0.05 });
    const early = computeHitScore({ ...baseInput, timeLeftFrac: 0.9 });
    expect(late.total).toBeGreaterThan(early.total);
  });

  it('combo multiplies the total', () => {
    const withCombo = computeHitScore({ ...baseInput, comboBefore: 9 });
    const noCombo = computeHitScore({ ...baseInput, comboBefore: 0 });
    expect(withCombo.total).toBeGreaterThan(noCombo.total);
  });

  it('event multiplier applies', () => {
    const boosted = computeHitScore({ ...baseInput, eventMultiplier: 1.5 });
    const plain = computeHitScore(baseInput);
    expect(boosted.total).toBeGreaterThan(plain.total);
  });

  it('longshot bonus triggers far from center', () => {
    const long = computeHitScore({ ...baseInput, centerDistancePx: 700 });
    const short = computeHitScore({ ...baseInput, centerDistancePx: 100 });
    expect(long.longshot).toBe(true);
    expect(long.total).toBeGreaterThan(short.total);
  });

  it('flat bonuses are added', () => {
    const withBonus = computeHitScore({ ...baseInput, targetSpeed: 0, flatBonus: 250 });
    expect(withBonus.total).toBe(350);
  });

  it('never returns zero or negative', () => {
    const r = computeHitScore({ ...baseInput, baseScore: 1, eventMultiplier: 0.1 });
    expect(r.total).toBeGreaterThan(0);
  });
});

describe('bonus helpers', () => {
  it('combo streak bonus every 5', () => {
    expect(comboStreakBonus(4)).toBe(0);
    expect(comboStreakBonus(5)).toBeGreaterThan(0);
    expect(comboStreakBonus(10)).toBeGreaterThan(0);
  });

  it('perfect streak bonus every 3', () => {
    expect(perfectStreakBonus(2)).toBe(0);
    expect(perfectStreakBonus(3)).toBeGreaterThan(0);
  });

  it('multikill bonus scales with kills', () => {
    expect(multikillBonus(1)).toBe(0);
    expect(multikillBonus(3)).toBe(multikillBonus(2) * 2);
  });

  it('no miss milestone bonus', () => {
    expect(noMissBonus(9)).toBe(0);
    expect(noMissBonus(10)).toBeGreaterThan(0);
  });
});
