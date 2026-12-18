import { describe, expect, it } from 'vitest';
import {
  computeShotScore,
  isLongshot,
  precisionFromDistance,
  sizeNormFromScale,
  type ShotInput,
} from '../src/systems/scoring';

function baseInput(overrides: Partial<ShotInput> = {}): ShotInput {
  return {
    basePoints: 100,
    speed: 110, // refSpeed * 0.5 → speed factor 0
    depth: 0.5,
    sizeNorm: 0.5,
    precision: 0.5,
    perfect: false,
    comboMultiplier: 1,
    timeLeftFrac: 0.5,
    eventMultiplier: 1,
    longshot: false,
    trickshot: false,
    swarmBonus: false,
    streakBonus: 0,
    scoreMul: 1,
    ...overrides,
  };
}

describe('computeShotScore', () => {
  it('is deterministic', () => {
    const input = baseInput({ perfect: true, comboMultiplier: 2.5, swarmBonus: true });
    expect(computeShotScore(input)).toEqual(computeShotScore(input));
  });

  it('perfect hits score higher than normal hits', () => {
    const normal = computeShotScore(baseInput());
    const perfect = computeShotScore(baseInput({ perfect: true }));
    expect(perfect.total).toBeGreaterThan(normal.total);
    expect(perfect.perfectBonus).toBe(50); // +50% of base 100
  });

  it('combo multiplier increases the total', () => {
    const noCombo = computeShotScore(baseInput());
    const combo = computeShotScore(baseInput({ comboMultiplier: 3 }));
    expect(combo.total).toBeGreaterThan(noCombo.total);
    expect(combo.comboBonusPoints).toBeGreaterThan(0);
  });

  it('the mode score multiplier scales the total', () => {
    const a = computeShotScore(baseInput());
    const b = computeShotScore(baseInput({ scoreMul: 1.35 }));
    expect(b.total).toBeGreaterThan(a.total);
  });

  it('faster targets are worth more', () => {
    const slow = computeShotScore(baseInput({ speed: 110 }));
    const fast = computeShotScore(baseInput({ speed: 330 }));
    expect(fast.total).toBeGreaterThan(slow.total);
  });

  it('farther and smaller targets are worth more', () => {
    const near = computeShotScore(baseInput({ depth: 0.9, sizeNorm: 0.9 }));
    const far = computeShotScore(baseInput({ depth: 0.1, sizeNorm: 0.1 }));
    expect(far.total).toBeGreaterThan(near.total);
  });

  it('center hits are worth more than edge hits', () => {
    const edge = computeShotScore(baseInput({ precision: 0.1 }));
    const center = computeShotScore(baseInput({ precision: 0.95 }));
    expect(center.total).toBeGreaterThan(edge.total);
  });

  it('event multipliers add points', () => {
    const none = computeShotScore(baseInput());
    const event = computeShotScore(baseInput({ eventMultiplier: 1.5 }));
    expect(event.total).toBeGreaterThan(none.total);
  });

  it('situational bonuses (swarm/trickshot/longshot) add up', () => {
    const plain = computeShotScore(baseInput());
    const special = computeShotScore(
      baseInput({ swarmBonus: true, trickshot: true, longshot: true }),
    );
    expect(special.total).toBeGreaterThan(plain.total);
    expect(special.swarmBonusPoints).toBeGreaterThan(0);
    expect(special.trickBonusPoints).toBeGreaterThan(0);
    expect(special.longshotBonusPoints).toBeGreaterThan(0);
  });

  it('streak bonus is added flat to the subtotal', () => {
    const a = computeShotScore(baseInput());
    const b = computeShotScore(baseInput({ streakBonus: 25 }));
    expect(b.subtotal - a.subtotal).toBe(25);
    expect(b.streakBonusPoints).toBe(25);
  });

  it('clutch bonus grows later in the round', () => {
    const early = computeShotScore(baseInput({ timeLeftFrac: 0.95 }));
    const late = computeShotScore(baseInput({ timeLeftFrac: 0.05 }));
    expect(late.clutchBonus).toBeGreaterThan(early.clutchBonus);
  });

  it('total is never negative', () => {
    const r = computeShotScore(baseInput({ basePoints: 0 }));
    expect(r.total).toBeGreaterThanOrEqual(0);
  });
});

describe('scoring helpers', () => {
  it('precisionFromDistance maps 0→1 and 1→0, clamped', () => {
    expect(precisionFromDistance(0)).toBe(1);
    expect(precisionFromDistance(1)).toBe(0);
    expect(precisionFromDistance(0.5)).toBe(0.5);
    expect(precisionFromDistance(-1)).toBe(1);
    expect(precisionFromDistance(2)).toBe(0);
  });

  it('sizeNormFromScale maps 0.5→0 and 1.3→1', () => {
    expect(sizeNormFromScale(0.5)).toBe(0);
    expect(sizeNormFromScale(1.3)).toBe(1);
    expect(sizeNormFromScale(0.9)).toBeCloseTo(0.5);
    expect(sizeNormFromScale(0.1)).toBe(0);
    expect(sizeNormFromScale(2)).toBe(1);
  });

  it('isLongshot requires far AND small', () => {
    expect(isLongshot(0.2, 0.3)).toBe(true);
    expect(isLongshot(0.5, 0.3)).toBe(false);
    expect(isLongshot(0.2, 0.6)).toBe(false);
  });
});