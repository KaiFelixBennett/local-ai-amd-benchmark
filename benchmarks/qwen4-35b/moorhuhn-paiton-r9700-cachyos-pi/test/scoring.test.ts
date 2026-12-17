import { describe, expect, it } from "vitest";
import {
  computeShotScore,
  sizeFactorForScale,
  speedFactorForSpeed,
  testHit,
} from "../src/logic/scoring";

const base = {
  basePoints: 100,
  precision: 0.5,
  perfect: false,
  comboMultiplier: 1,
};

describe("computeShotScore", () => {
  it("computes the documented base formula", () => {
    const r = computeShotScore({ ...base, timeLeftFactor: 0.5 });
    // base = round(100 * 1 * 1 * 1 * (1 + 0.25 * 0.5)) = 113 (112.5 rounds)
    expect(r.base).toBe(Math.round(100 * 1.125));
    expect(r.total).toBeGreaterThanOrEqual(r.base);
  });

  it("perfect hits pay half the base as bonus", () => {
    const r = computeShotScore({ ...base, perfect: true, precision: 0 });
    expect(r.precisionBonus).toBe(Math.round(r.base * 0.5));
    expect(r.perfect).toBe(true);
  });

  it("non-perfect precision scales the bonus linearly", () => {
    const near = computeShotScore({ ...base, precision: 0.1 });
    const edge = computeShotScore({ ...base, precision: 1 });
    expect(edge.precisionBonus).toBeGreaterThan(near.precisionBonus);
    expect(edge.precisionBonus).toBe(Math.round(near.base * 0.25));
  });

  it("combo multiplier adds base * (mult - 1)", () => {
    const r = computeShotScore({ ...base, comboMultiplier: 3 });
    expect(r.comboBonus).toBe(r.base * 2);
  });

  it("clamps hostile inputs instead of producing NaN or negatives", () => {
    const r = computeShotScore({
      ...base,
      depthFactor: 99,
      sizeFactor: -5,
      speedFactor: 1e9,
      comboMultiplier: -3,
      eventMultiplier: 100,
      precision: 4,
    });
    expect(Number.isFinite(r.total)).toBe(true);
    expect(r.total).toBeGreaterThanOrEqual(1);
  });

  it("event multiplier scales the subtotal but not flat bonuses", () => {
    const plain = computeShotScore({ ...base, swarmBonus: 50 });
    const evented = computeShotScore({ ...base, swarmBonus: 50, eventMultiplier: 2 });
    expect(evented.total - evented.swarmBonus).toBe(
      Math.round((plain.total - plain.swarmBonus) * 2),
    );
    expect(evented.swarmBonus).toBe(50);
  });

  it("longshot and trickshot add their bonuses", () => {
    const r = computeShotScore({ ...base, longshot: true, trickshot: true });
    expect(r.longshotBonus).toBe(Math.round(r.base * 0.25));
    expect(r.trickshotBonus).toBe(Math.round(r.base * 0.5));
  });

  it("always pays at least one point", () => {
    const r = computeShotScore({ ...base, basePoints: 0, comboMultiplier: 0 });
    expect(r.total).toBeGreaterThanOrEqual(1);
  });
});

describe("factor helpers", () => {
  it("sizeFactorForScale pays small targets more, clamped", () => {
    expect(sizeFactorForScale(0.1)).toBeCloseTo(1.5, 5);
    expect(sizeFactorForScale(0)).toBe(1.6);
    expect(sizeFactorForScale(5)).toBe(0.7);
    expect(sizeFactorForScale(1)).toBe(0.7); // 1.6 - 1 = 0.6 -> clamped to 0.7
  });

  it("speedFactorForSpeed grows with speed, clamped to [1, 2]", () => {
    expect(speedFactorForSpeed(0)).toBe(1);
    expect(speedFactorForSpeed(300)).toBeCloseTo(1.5, 5);
    expect(speedFactorForSpeed(5000)).toBe(2);
    expect(speedFactorForSpeed(-100)).toBe(1);
  });
});

describe("testHit", () => {
  const geo = { halfW: 40, halfH: 20, perfectRadius: 0.35 };

  it("misses outside the outer ellipse", () => {
    expect(testHit(geo, 41, 0).hit).toBe(false);
    expect(testHit(geo, 0, 21).hit).toBe(false);
    expect(testHit(geo, 100, 100).hit).toBe(false);
  });

  it("hits inside and reports normalized precision", () => {
    const center = testHit(geo, 0, 0);
    expect(center.hit).toBe(true);
    expect(center.precision).toBe(0);
    expect(center.perfect).toBe(true);

    const edge = testHit(geo, 40, 0);
    expect(edge.hit).toBe(true);
    expect(edge.precision).toBeCloseTo(1, 5);
    expect(edge.perfect).toBe(false);
  });

  it("perfect zone is the inner radius", () => {
    expect(testHit(geo, 40 * 0.3, 0).perfect).toBe(true);
    expect(testHit(geo, 40 * 0.5, 0).perfect).toBe(false);
  });

  it("respects the elliptical shape (y axis tighter)", () => {
    // (20,10) normalizes to 0.5/0.5 -> inside; (30,15) to 0.75/0.75 -> outside.
    expect(testHit(geo, 20, 10).hit).toBe(true);
    expect(testHit(geo, 30, 15).hit).toBe(false);
  });
});