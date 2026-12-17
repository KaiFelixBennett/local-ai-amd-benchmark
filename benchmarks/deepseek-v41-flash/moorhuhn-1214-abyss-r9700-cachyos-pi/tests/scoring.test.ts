import { describe, expect, it } from 'vitest';
import {
  calculateHitScore,
  calculateRank,
  multikillBonus,
  swarmBonus,
  trickshotBonus,
} from '../src/core/scoring';
import type { HitContext } from '../src/config/types';

const ctx: HitContext = {
  basePoints: 100,
  speed: 200,
  depth: 1,
  size: 34,
  precision: 'normal',
  comboCount: 0,
  streak: 0,
  eventMul: 1,
  trickBonus: 0,
  timeLeft: 60,
  duration: 120,
  modeMul: 1,
  precisionMode: false,
};

describe('scoring', () => {
  it('total equals the itemised sum', () => {
    const b = calculateHitScore(ctx);
    const sum =
      b.base +
      b.speed +
      b.depth +
      b.size +
      b.precision +
      b.combo +
      b.streak +
      b.event +
      b.trick +
      b.time +
      b.mode;
    expect(b.total).toBe(sum);
  });

  it('perfect hit scores more than a normal hit', () => {
    const normal = calculateHitScore(ctx);
    const perfect = calculateHitScore({ ...ctx, precision: 'perfect' });
    expect(perfect.precision).toBeGreaterThan(0);
    expect(perfect.total).toBeGreaterThan(normal.total);
  });

  it('combo, event multiplier and trick bonus increase score', () => {
    const base = calculateHitScore(ctx);
    const comb = calculateHitScore({ ...ctx, comboCount: 12 });
    const event = calculateHitScore({ ...ctx, eventMul: 1.5 });
    const trick = calculateHitScore({ ...ctx, trickBonus: 400 });
    expect(comb.combo).toBeGreaterThan(0);
    expect(comb.total).toBeGreaterThan(base.total);
    expect(event.event).toBeGreaterThan(0);
    expect(trick.total).toBe(base.total + 400);
  });

  it('faster and smaller targets add bonus; depth contributes', () => {
    const slow = calculateHitScore({ ...ctx, speed: 100, size: 60, depth: 0.8 });
    const fast = calculateHitScore({ ...ctx, speed: 420, size: 22, depth: 1.3 });
    expect(fast.speed).toBeGreaterThan(slow.speed);
    expect(fast.size).toBeGreaterThan(slow.size);
    expect(fast.depth).toBeGreaterThan(slow.depth);
  });

  it('rank thresholds scale with mode rankScale', () => {
    expect(calculateRank(0)).toBe('D');
    expect(calculateRank(1199)).toBe('D');
    expect(calculateRank(1200)).toBe('C');
    expect(calculateRank(3200)).toBe('B');
    expect(calculateRank(6200)).toBe('A');
    expect(calculateRank(10000)).toBe('S');
    expect(calculateRank(15500)).toBe('SS');
    expect(calculateRank(23000)).toBe('SSS');
    expect(calculateRank(12000, 1.25)).toBe('A');
    expect(calculateRank(999999)).toBe('SSS');
  });

  it('bonus helpers are bounded and deterministic', () => {
    expect(swarmBonus(2, 1)).toBe(0);
    expect(swarmBonus(5, 1)).toBeGreaterThan(swarmBonus(5, 5));
    expect(multikillBonus(1)).toBe(0);
    expect(multikillBonus(3)).toBeGreaterThan(multikillBonus(2));
    expect(trickshotBonus('bell_gold')).toBe(400);
    expect(trickshotBonus('unknown')).toBe(0);
  });
});
