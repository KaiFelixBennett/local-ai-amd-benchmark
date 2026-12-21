import { describe, it, expect } from 'vitest';
import {
  calculateHitScore,
  comboMultiplier,
  getRank,
  isPerfectHit,
  levelFromXp,
  xpForRound,
} from './scoring';

describe('scoring', () => {
  it('combo multiplier caps at 5', () => {
    expect(comboMultiplier(1)).toBe(1);
    expect(comboMultiplier(10)).toBe(1.9);
    expect(comboMultiplier(100)).toBe(5);
  });
  it('perfect hit detection', () => {
    expect(isPerfectHit(10, 34)).toBe(true);
    expect(isPerfectHit(20, 34)).toBe(false);
  });
  it('base score >= basePoints and increases with perfect', () => {
    const base = calculateHitScore({
      basePoints: 100, speedFactor: 0, isPerfect: false, depth: 0,
      sizeFactor: 0, combo: 0, eventMultiplier: 1, isSwarmMember: false,
      isLongshot: false, isTrickshot: false, isBossHit: false,
    });
    const perfect = calculateHitScore({
      basePoints: 100, speedFactor: 0, isPerfect: true, depth: 0,
      sizeFactor: 0, combo: 0, eventMultiplier: 1, isSwarmMember: false,
      isLongshot: false, isTrickshot: false, isBossHit: false,
    });
    expect(base.total).toBe(100);
    expect(perfect.total).toBeGreaterThan(base.total);
  });
  it('rank mapping is monotonic-ish', () => {
    expect(getRank(100, 0.5, 0)).toBe('D');
    expect(getRank(2000, 0.7, 0.1)).toBe('A');
    expect(getRank(5000, 0.8, 0.2)).toBe('SSS');
    expect(getRank(6000, 0.2, 0.2)).toBe('D');
  });
  it('level grows with xp', () => {
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(100)).toBe(2);
    expect(levelFromXp(10000)).toBe(11);
  });
  it('xpForRound is positive for score', () => {
    expect(xpForRound(1000, 10, 'B')).toBeGreaterThan(0);
  });
});