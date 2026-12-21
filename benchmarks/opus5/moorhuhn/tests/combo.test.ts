import { describe, expect, it } from 'vitest';
import { COMBO, type ComboConfig } from '../src/game/config/balance';
import { ComboState } from '../src/game/systems/combo';

function hits(c: ComboState, n: number): void {
  for (let i = 0; i < n; i++) c.registerHit();
}

describe('ComboState multiplier tiers', () => {
  it('starts at zero with multiplier 1', () => {
    const c = new ComboState(COMBO);
    expect(c.count).toBe(0);
    expect(c.tier).toBe(0);
    expect(c.multiplier).toBe(1);
    expect(c.windowFraction).toBe(0);
  });

  it('raises the multiplier every hitsPerTier hits and reports tierUp once', () => {
    const c = new ComboState(COMBO);
    const results = Array.from({ length: 10 }, () => c.registerHit());
    expect(results.map((r) => r.multiplier)).toEqual([1, 1, 1, 1, 1.5, 1.5, 1.5, 1.5, 1.5, 2]);
    expect(results.map((r) => r.tierUp)).toEqual([
      false,
      false,
      false,
      false,
      true,
      false,
      false,
      false,
      false,
      true,
    ]);
    expect(results[9]!.count).toBe(10);
  });

  it('caps the multiplier at maxMultiplier', () => {
    const c = new ComboState(COMBO);
    hits(c, 50); // tier 10 -> 1 + 5 = 6
    expect(c.multiplier).toBe(6);
    hits(c, 50); // tier 20 -> would be 11
    expect(c.multiplier).toBe(COMBO.maxMultiplier);
  });

  it('flags milestones every milestoneEvery hits', () => {
    const c = new ComboState(COMBO);
    const flags = Array.from({ length: 20 }, () => c.registerHit().milestone);
    expect(flags.filter(Boolean)).toHaveLength(2);
    expect(flags[9]).toBe(true);
    expect(flags[19]).toBe(true);
    expect(flags[8]).toBe(false);
  });
});

describe('ComboState window', () => {
  it('shrinks the window per hit down to minWindowSec', () => {
    const c = new ComboState(COMBO);
    c.registerHit();
    expect(c.window).toBeCloseTo(2.6);
    expect(c.timer).toBeCloseTo(2.6);
    c.registerHit();
    expect(c.window).toBeCloseTo(2.55);
    expect(c.windowFor(29)).toBeCloseTo(1.2);
    expect(c.windowFor(200)).toBe(COMBO.minWindowSec);
    expect(c.windowFor(0)).toBeCloseTo(COMBO.baseWindowSec);
  });

  it('scales the window with windowScale', () => {
    const c = new ComboState(COMBO);
    c.windowScale = 2;
    expect(c.windowFor(1)).toBeCloseTo(5.2);
    expect(c.windowFor(500)).toBeCloseTo(2.4);
  });

  it('reports the remaining window fraction', () => {
    const c = new ComboState(COMBO);
    c.registerHit();
    expect(c.windowFraction).toBe(1);
    expect(c.update(1.3)).toBe(0);
    expect(c.windowFraction).toBeCloseTo(0.5);
    expect(c.count).toBe(1);
  });
});

describe('ComboState miss penalties', () => {
  const cfg = (missPenalty: ComboConfig['missPenalty']): ComboConfig => ({ ...COMBO, missPenalty });

  it("'reset' clears the combo and the window", () => {
    const c = new ComboState(cfg('reset'));
    hits(c, 7);
    expect(c.registerMiss()).toEqual({ lost: 7, count: 0 });
    expect(c.count).toBe(0);
    expect(c.timer).toBe(0);
    expect(c.window).toBe(0);
    expect(c.windowFraction).toBe(0);
  });

  it("'halve' floors half of the combo and never extends the timer", () => {
    const c = new ComboState(cfg('halve'));
    hits(c, 7);
    c.update(2); // timer now small
    const timerBefore = c.timer;
    expect(c.registerMiss()).toEqual({ lost: 4, count: 3 });
    expect(c.window).toBeCloseTo(c.windowFor(3));
    expect(c.timer).toBeLessThanOrEqual(timerBefore);
    expect(c.timer).toBeLessThanOrEqual(c.window);

    const one = new ComboState(cfg('halve'));
    one.registerHit();
    expect(one.registerMiss()).toEqual({ lost: 1, count: 0 });
    expect(one.timer).toBe(0);
  });

  it("'subtract' removes missSubtract points but not below zero", () => {
    const c = new ComboState({ ...cfg('subtract'), missSubtract: 3 });
    hits(c, 7);
    expect(c.registerMiss()).toEqual({ lost: 3, count: 4 });
    expect(c.registerMiss()).toEqual({ lost: 3, count: 1 });
    expect(c.registerMiss()).toEqual({ lost: 1, count: 0 });
    expect(c.registerMiss()).toEqual({ lost: 0, count: 0 });
  });

  it('a miss at combo 0 is harmless', () => {
    const c = new ComboState(COMBO);
    expect(c.registerMiss()).toEqual({ lost: 0, count: 0 });
  });
});

describe('ComboState timeout decay', () => {
  it('decays tier by tier instead of resetting instantly', () => {
    const c = new ComboState(COMBO);
    hits(c, 12);
    expect(c.multiplier).toBe(2);

    // first timeout: drop to the start of the tier (10)
    expect(c.update(c.timer + 0.01)).toBe(2);
    expect(c.count).toBe(10);
    expect(c.count).toBeGreaterThan(0);
    expect(c.window).toBeCloseTo(c.windowFor(10) * COMBO.decayWindowFraction);
    expect(c.timer).toBeCloseTo(c.window);

    // second timeout: drop a whole tier
    expect(c.update(c.timer + 0.01)).toBe(5);
    expect(c.count).toBe(5);
    expect(c.multiplier).toBe(1.5);

    expect(c.update(c.timer + 0.01)).toBe(5);
    expect(c.count).toBe(0);
    expect(c.multiplier).toBe(1);
    expect(c.timer).toBe(0);
    expect(c.window).toBe(0);

    expect(c.update(100)).toBe(0);
  });

  it('only one decay step happens per update even with a huge dt', () => {
    const c = new ComboState(COMBO);
    hits(c, 23);
    c.update(1000);
    expect(c.count).toBe(20);
  });

  it('a hit during the decayed window restores a full window', () => {
    const c = new ComboState(COMBO);
    hits(c, 12);
    c.update(c.timer + 0.01);
    const r = c.registerHit();
    expect(r.count).toBe(11);
    expect(c.window).toBeCloseTo(c.windowFor(11));
  });

  it('does not decay before the window runs out', () => {
    const c = new ComboState(COMBO);
    hits(c, 6);
    expect(c.update(c.window * 0.9)).toBe(0);
    expect(c.count).toBe(6);
  });
});

describe('ComboState misc', () => {
  it('applyFactor scales the combo down and returns the lost amount', () => {
    const c = new ComboState(COMBO);
    hits(c, 7);
    expect(c.applyFactor(0.5)).toBe(4);
    expect(c.count).toBe(3);
    expect(c.timer).toBeGreaterThan(0);
    expect(c.applyFactor(0.2)).toBe(3);
    expect(c.count).toBe(0);
    expect(c.timer).toBe(0);
  });

  it('tracks the best combo across penalties and resets it with reset()', () => {
    const c = new ComboState(COMBO);
    hits(c, 12);
    c.registerMiss();
    hits(c, 3);
    expect(c.count).toBe(9);
    expect(c.best).toBe(12);
    hits(c, 5);
    expect(c.best).toBe(14);
    c.reset();
    expect(c.best).toBe(0);
    expect(c.count).toBe(0);
    expect(c.window).toBe(0);
  });
});
