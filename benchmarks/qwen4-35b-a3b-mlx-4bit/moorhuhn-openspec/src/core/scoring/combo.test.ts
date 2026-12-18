import { describe, expect, it } from 'vitest';
import { ComboTracker } from './combo';

describe('ComboTracker', () => {
  it('starts at zero combo and base multiplier', () => {
    const tracker = new ComboTracker();
    expect(tracker.combo).toBe(0);
    expect(tracker.multiplier).toBe(1);
  });

  it('increments the combo on hits and steps the multiplier', () => {
    const tracker = new ComboTracker();
    tracker.registerHit(0, false);
    tracker.registerHit(100, false);
    tracker.registerHit(200, false);
    tracker.registerHit(300, false);
    expect(tracker.combo).toBe(4);
    expect(tracker.multiplier).toBe(1.5);
  });

  it('caps the multiplier', () => {
    const tracker = new ComboTracker({ multiplierCap: 2 });
    for (let i = 0; i < 40; i += 1) tracker.registerHit(i * 10, true);
    expect(tracker.multiplier).toBe(2);
  });

  it('resets the combo when the window expires', () => {
    const tracker = new ComboTracker({ windowMs: 1000 });
    tracker.registerHit(0, true);
    tracker.registerHit(500, true);
    expect(tracker.update(1400)).toBe(false);
    expect(tracker.combo).toBe(2);
    expect(tracker.update(1600)).toBe(true);
    expect(tracker.combo).toBe(0);
    expect(tracker.multiplier).toBe(1);
  });

  it('resets combo and streaks on a miss', () => {
    const tracker = new ComboTracker();
    tracker.registerHit(0, true);
    tracker.registerHit(100, true);
    const snap = tracker.registerMiss(200);
    expect(snap).toEqual({ combo: 0, multiplier: 1, perfectStreak: 0, noMissStreak: 0 });
  });

  it('tracks perfect streaks and breaks them on non-perfect hits', () => {
    const tracker = new ComboTracker();
    tracker.registerHit(0, true);
    tracker.registerHit(100, true);
    expect(tracker.perfectStreak).toBe(2);
    tracker.registerHit(200, false);
    expect(tracker.perfectStreak).toBe(0);
  });

  it('tracks the no-miss streak across hits', () => {
    const tracker = new ComboTracker();
    tracker.registerHit(0, false);
    tracker.registerHit(100, false);
    tracker.registerHit(200, false);
    expect(tracker.noMissStreak).toBe(3);
  });

  it('reports the remaining window fraction for the HUD', () => {
    const tracker = new ComboTracker({ windowMs: 1000 });
    tracker.registerHit(0, true);
    expect(tracker.windowRemainingFraction(0)).toBe(1);
    expect(tracker.windowRemainingFraction(500)).toBeCloseTo(0.5);
    expect(tracker.windowRemainingFraction(5000)).toBe(0);
  });
});
describe('combo missResetsCombo option', () => {
  it('defaults to resetting the combo on a miss', () => {
    const tracker = new ComboTracker({ windowMs: 4000 });
    tracker.registerHit(0, false);
    tracker.registerMiss(10);
    expect(tracker.combo).toBe(0);
  });

  it('keeps the combo when a miss must not reset it', () => {
    const tracker = new ComboTracker({ windowMs: 4000, comboStep: 2, missResetsCombo: false });
    tracker.registerHit(0, true);
    tracker.registerHit(100, true);
    const snap = tracker.registerMiss(200);
    expect(snap.combo).toBe(2);
    // The kept combo still feeds the multiplier (2 hits / step 2 → +0.5).
    expect(tracker.multiplier).toBeCloseTo(1.5);
    // Success counters still reset on a miss.
    expect(snap.perfectStreak).toBe(0);
    expect(snap.noMissStreak).toBe(0);
  });

  it('still expires the kept combo on the window', () => {
    const tracker = new ComboTracker({ windowMs: 1000, missResetsCombo: false });
    tracker.registerHit(0, false);
    tracker.registerMiss(500);
    expect(tracker.update(1500)).toBe(true);
    expect(tracker.combo).toBe(0);
  });
});
