import { describe, expect, it } from 'vitest';
import { ComboTracker } from '../src/systems/combo';

describe('ComboTracker', () => {
  it('builds combo on consecutive hits', () => {
    const t = new ComboTracker(4000);
    expect(t.registerHit(1000, false)).toBe(1);
    expect(t.registerHit(2000, false)).toBe(2);
    expect(t.registerHit(3000, true)).toBe(3);
    expect(t.bestCombo).toBe(3);
    expect(t.multiplier).toBeGreaterThan(1);
  });

  it('expires after the window', () => {
    const t = new ComboTracker(1000);
    t.registerHit(0, false);
    t.registerHit(500, false);
    expect(t.count).toBe(2);
    const res = t.update(2000);
    expect(res.expired).toBe(true);
    expect(t.count).toBe(0);
  });

  it('window fraction shrinks over time', () => {
    const t = new ComboTracker(1000);
    t.registerHit(0, false);
    expect(t.windowFraction(0)).toBeCloseTo(1);
    expect(t.windowFraction(500)).toBeCloseTo(0.5);
    expect(t.windowFraction(1200)).toBe(0);
  });

  it('miss wipes small combos', () => {
    const t = new ComboTracker(4000);
    t.registerHit(0, false);
    t.registerHit(100, false);
    const res = t.registerMiss(200);
    expect(t.count).toBe(0);
    expect(res.damaged).toBe(true);
  });

  it('miss only halves bigger combos (never destroys a run)', () => {
    const t = new ComboTracker(4000);
    for (let i = 0; i < 10; i++) t.registerHit(i * 50, false);
    expect(t.count).toBe(10);
    t.registerMiss(600);
    expect(t.count).toBe(5);
    expect(t.count).toBeGreaterThan(0);
  });

  it('perfect streak resets on non-perfect hit', () => {
    const t = new ComboTracker(4000);
    t.registerHit(0, true);
    t.registerHit(100, true);
    expect(t.perfectStreak).toBe(2);
    t.registerHit(200, false);
    expect(t.perfectStreak).toBe(0);
  });

  it('no-miss streak tracks clean hits', () => {
    const t = new ComboTracker(4000);
    t.registerHit(0, false);
    t.registerHit(100, false);
    expect(t.noMissStreak).toBe(2);
    t.registerMiss(200);
    expect(t.noMissStreak).toBe(0);
  });

  it('zen soft mode only shaves one hit', () => {
    const t = new ComboTracker(4000, true);
    for (let i = 0; i < 8; i++) t.registerHit(i * 50, false);
    t.registerMiss(500);
    expect(t.count).toBe(7);
  });

  it('best values persist across expiries', () => {
    const t = new ComboTracker(500);
    for (let i = 0; i < 5; i++) t.registerHit(i * 100, false);
    t.update(5000);
    expect(t.count).toBe(0);
    expect(t.bestCombo).toBe(5);
  });
});
