import { describe, expect, it } from 'vitest';
import { COMBO } from '../src/config/balance';
import { ComboTracker } from '../src/systems/combo';

describe('ComboTracker (classic preset)', () => {
  // classic: window 4200ms, step 4, increment 0.25, max 3, halve, milestone 10
  const cfg = COMBO.classic;

  it('counts consecutive hits inside the window', () => {
    const t = new ComboTracker(cfg);
    expect(t.hit(0, false).count).toBe(1);
    expect(t.hit(1000, false).count).toBe(2);
    expect(t.hit(2000, false).count).toBe(3);
    expect(t.hit(3000, false).count).toBe(4);
  });

  it('resets the count when the window expires', () => {
    const t = new ComboTracker(cfg);
    t.hit(0, false);
    t.hit(1000, false);
    t.hit(2000, false);
    // 2000 + 4200 window → hit at 7000 is too late
    const r = t.hit(7000, false);
    expect(r.count).toBe(1);
    expect(r.extended).toBe(false);
  });

  it('extends the streak inside the window', () => {
    const t = new ComboTracker(cfg);
    t.hit(0, false);
    const r = t.hit(1000, false);
    expect(r.extended).toBe(true);
  });

  it('multiplier grows every step hits and is capped', () => {
    const t = new ComboTracker(cfg);
    for (let i = 0; i < 3; i++) t.hit(i * 100, false);
    expect(t.multiplier).toBe(1); // count 3 < step 4
    t.hit(300, false);
    expect(t.multiplier).toBeCloseTo(1.25); // count 4 → 1 step
    // 40 more hits → way past the cap of 3
    for (let i = 0; i < 40; i++) t.hit(400 + i * 50, false);
    expect(t.multiplier).toBe(3);
  });

  it('detects milestones', () => {
    const t = new ComboTracker(cfg);
    let milestoneAt = -1;
    for (let i = 0; i < 20; i++) {
      const r = t.hit(i * 100, false);
      if (r.milestone) milestoneAt = r.count;
    }
    expect(milestoneAt).toBe(20); // every 10th hit
  });

  it('halves the combo on a miss (classic)', () => {
    const t = new ComboTracker(cfg);
    for (let i = 0; i < 8; i++) t.hit(i * 100, false);
    expect(t.currentCount).toBe(8);
    const m = t.miss(900);
    expect(m.count).toBe(4);
    expect(m.broken).toBe(false);
    const m2 = t.miss(1000);
    expect(m2.count).toBe(2);
    const m3 = t.miss(1100);
    expect(m3.count).toBe(1);
    const m4 = t.miss(1200);
    expect(m4.count).toBe(0);
    expect(m4.broken).toBe(true);
  });

  it('tracks perfect streaks and resets them on non-perfect hits', () => {
    const t = new ComboTracker(cfg);
    expect(t.hit(0, true).perfectStreak).toBe(1);
    expect(t.hit(100, true).perfectStreak).toBe(2);
    expect(t.hit(200, false).perfectStreak).toBe(0);
    expect(t.hit(300, true).perfectStreak).toBe(1);
    expect(t.bestPerfectStreakEver).toBe(2);
  });

  it('a miss breaks the perfect streak', () => {
    const t = new ComboTracker(cfg);
    t.hit(0, true);
    t.hit(100, true);
    const m = t.miss(200);
    expect(m.perfectStreak).toBe(0);
    expect(t.currentPerfectStreak).toBe(0);
  });

  it('update() decays an expired combo', () => {
    const t = new ComboTracker(cfg);
    t.hit(0, false);
    expect(t.update(1000)).toBe(false);
    expect(t.update(5000)).toBe(true); // > 4200ms after last hit
    expect(t.currentCount).toBe(0);
  });

  it('snapshot reports remaining window time', () => {
    const t = new ComboTracker(cfg);
    t.hit(1000, false);
    const snap = t.snapshot(2000);
    expect(snap.count).toBe(1);
    expect(snap.msLeft).toBeCloseTo(3200);
    expect(t.snapshot(99999).msLeft).toBe(0);
  });

  it('reset() clears the combo but keeps the best', () => {
    const t = new ComboTracker(cfg);
    for (let i = 0; i < 12; i++) t.hit(i * 100, i % 2 === 0);
    expect(t.best).toBe(12);
    t.reset();
    expect(t.currentCount).toBe(0);
    expect(t.best).toBe(12);
    expect(t.bestPerfectStreakEver).toBeGreaterThan(0);
  });
});

describe('ComboTracker (mode-specific penalties)', () => {
  it('precision mode breaks the combo on a miss', () => {
    const t = new ComboTracker(COMBO.precision);
    for (let i = 0; i < 6; i++) t.hit(i * 100, false);
    const m = t.miss(700);
    expect(m.count).toBe(0);
    expect(m.broken).toBe(true);
  });

  it('zen mode ignores misses entirely', () => {
    const t = new ComboTracker(COMBO.zen);
    for (let i = 0; i < 5; i++) t.hit(i * 100, false);
    const m = t.miss(600);
    expect(m.count).toBe(5);
    expect(m.broken).toBe(false);
  });

  it('blitz has a shorter window and faster multiplier growth', () => {
    const t = new ComboTracker(COMBO.blitz);
    t.hit(0, false);
    // blitz window is 2600ms → a hit at 3000ms does not extend
    expect(t.hit(3000, false).count).toBe(1);
    const t2 = new ComboTracker(COMBO.blitz);
    for (let i = 0; i < 4; i++) t2.hit(i * 100, false);
    expect(t2.multiplier).toBeCloseTo(2); // step 2, increment 0.5
  });
});