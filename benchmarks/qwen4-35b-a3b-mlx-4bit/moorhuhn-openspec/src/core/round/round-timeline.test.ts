import { describe, expect, it } from 'vitest';
import {
  ENDLESS_CYCLE_MS,
  ENDLESS_SCHEDULE,
  ROUND_DURATION_MS,
  phaseAt,
  remainingFraction,
} from './round-timeline';

describe('round-timeline', () => {
  it('starts in the intro phase', () => {
    expect(phaseAt(0)).toBe('intro');
  });

  it('advances through all phases in order', () => {
    expect(phaseAt(20_000)).toBe('buildup');
    expect(phaseAt(50_000)).toBe('event');
    expect(phaseAt(65_000)).toBe('recovery');
    expect(phaseAt(80_000)).toBe('finale');
  });

  it('stays in finale until the round ends', () => {
    expect(phaseAt(ROUND_DURATION_MS - 1)).toBe('finale');
    expect(phaseAt(ROUND_DURATION_MS + 5000)).toBe('finale');
  });

  it('reports the remaining fraction from 1 to 0', () => {
    expect(remainingFraction(0)).toBe(1);
    expect(remainingFraction(ROUND_DURATION_MS / 2)).toBeCloseTo(0.5);
    expect(remainingFraction(ROUND_DURATION_MS)).toBe(0);
    expect(remainingFraction(ROUND_DURATION_MS * 2)).toBe(0);
  });
});
describe('round-timeline generalization', () => {
  it('uses a custom schedule when given one', () => {
    // Schedule entries are upper bounds: a phase runs until its untilMs.
    expect(phaseAt(0, ENDLESS_SCHEDULE)).toBe('intro');
    expect(phaseAt(13_000, ENDLESS_SCHEDULE)).toBe('buildup');
    expect(phaseAt(30_000, ENDLESS_SCHEDULE)).toBe('event');
    expect(phaseAt(40_000, ENDLESS_SCHEDULE)).toBe('recovery');
    expect(phaseAt(50_000, ENDLESS_SCHEDULE)).toBe('finale');
    expect(phaseAt(70_000, ENDLESS_SCHEDULE)).toBe('finale');
  });

  it('cycles the endless schedule within one cycle length', () => {
    expect(ENDLESS_CYCLE_MS).toBe(60_000);
    expect(phaseAt(61_000 % ENDLESS_CYCLE_MS, ENDLESS_SCHEDULE)).toBe('intro');
    expect(phaseAt(85_000 % ENDLESS_CYCLE_MS, ENDLESS_SCHEDULE)).toBe('event');
  });

  it('computes the remaining fraction against a custom total', () => {
    expect(remainingFraction(30_000, 60_000)).toBeCloseTo(0.5);
    expect(remainingFraction(0, 240_000)).toBe(1);
  });
});
