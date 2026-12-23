import { describe, it, expect } from 'vitest';
import { ComboTracker } from '../src/core/combo';

describe('ComboTracker', () => {
  it('increments combo on hit', () => {
    const c = new ComboTracker(2000, 1);
    const r = c.addHit(false);
    expect(c.combo).toBe(1);
    expect(r.tier).toBe(0);
  });

  it('perfect hits extend perfect streak', () => {
    const c = new ComboTracker(2000, 1);
    c.addHit(true);
    c.addHit(true);
    c.addHit(true);
    expect(c.maxPerfectStreak).toBe(3);
    expect(c.perfectStreak).toBe(3);
  });

  it('a non-perfect hit resets perfect streak but keeps combo', () => {
    const c = new ComboTracker(2000, 1);
    c.addHit(true);
    c.addHit(false);
    expect(c.perfectStreak).toBe(0);
    expect(c.combo).toBe(2);
  });

  it('miss reduces combo but never below zero', () => {
    const c = new ComboTracker(2000, 1);
    c.addHit(false);
    c.addHit(false);
    c.addHit(false);
    const before = c.combo;
    c.miss();
    expect(c.combo).toBeLessThan(before);
    expect(c.combo).toBeGreaterThanOrEqual(0);
  });

  it('miss with combo 0 stays 0', () => {
    const c = new ComboTracker(2000, 1);
    c.miss();
    expect(c.combo).toBe(0);
  });

  it('tick drains window and expires combo', () => {
    const c = new ComboTracker(1000, 1);
    c.addHit(false);
    const expired = c.tick(2.0); // 2s > window
    expect(expired).toBe(true);
    expect(c.combo).toBe(0);
  });

  it('tick keeps combo while window remains', () => {
    const c = new ComboTracker(2000, 1);
    c.addHit(false);
    const expired = c.tick(0.5);
    expect(expired).toBe(false);
    expect(c.combo).toBe(1);
  });

  it('hits refresh the window', () => {
    const c = new ComboTracker(1000, 1);
    c.addHit(false);
    c.tick(0.9);
    c.addHit(false);
    const expired = c.tick(0.9);
    expect(expired).toBe(false);
    expect(c.combo).toBe(2);
  });

  it('milestones are flagged at tier boundaries', () => {
    const c = new ComboTracker(2000, 1);
    let milestone = false;
    for (let i = 0; i < 10; i++) {
      const r = c.addHit(false);
      if (r.milestone) milestone = true;
    }
    expect(milestone).toBe(true);
  });

  it('multiplier grows with combo', () => {
    const c = new ComboTracker(4000, 1);
    const before = c.addHit(false).multiplier;
    for (let i = 0; i < 10; i++) c.addHit(false);
    const after = c.addHit(false).multiplier;
    expect(after).toBeGreaterThan(before);
  });
});
