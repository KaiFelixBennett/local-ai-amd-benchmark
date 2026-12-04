import { describe, expect, it } from 'vitest';
import { COMBO } from '../src/config/balance';
import { ComboSystem } from '../src/systems/comboState';

function make(options?: Partial<{ windowSec: number; maxMultiplier: number; missPenaltyScale: number }>) {
  return new ComboSystem({
    windowSec: options?.windowSec ?? 3,
    maxMultiplier: options?.maxMultiplier ?? 6,
    missPenaltyScale: options?.missPenaltyScale ?? 1,
  });
}

describe('combo system', () => {
  it('starts at zero combo and multiplier 1', () => {
    const c = make();
    expect(c.combo).toBe(0);
    expect(c.multiplier).toBe(1);
  });

  it('grows combo and multiplier on hits', () => {
    const c = make();
    c.registerHit(false);
    c.registerHit(true);
    c.registerHit(false);
    expect(c.combo).toBe(3);
    expect(c.multiplier).toBeCloseTo(1 + 2 * COMBO.step, 5);
  });

  it('caps the multiplier', () => {
    const c = make({ maxMultiplier: 2 });
    for (let i = 0; i < 60; i++) c.registerHit(false);
    expect(c.multiplier).toBe(2);
  });

  it('reports every configured combo milestone exactly once', () => {
    const c = make({ windowSec: 999 });
    const milestones: number[] = [];
    for (let i = 0; i < 45; i++) {
      const res = c.registerHit(false);
      if (res.milestone !== null) milestones.push(res.milestone);
    }
    expect(milestones).toEqual([...COMBO.milestones]);
  });

  it('combo times out after the window', () => {
    const c = make({ windowSec: 1 });
    c.registerHit(false);
    c.update(500);
    expect(c.combo).toBe(1);
    c.update(1200);
    expect(c.combo).toBe(0);
  });

  it('hits refresh the window', () => {
    const c = make({ windowSec: 1 });
    c.registerHit(false);
    c.update(900);
    c.registerHit(false);
    c.update(900);
    expect(c.combo).toBe(2);
  });

  it('the window shrinks with combo but never below the floor', () => {
    const c = make({ windowSec: 3 });
    for (let i = 0; i < 200; i++) c.registerHit(false);
    expect(c.snapshot.windowSec).toBeGreaterThanOrEqual(COMBO.minWindowSec);
    expect(c.snapshot.windowSec).toBeLessThan(3);
  });

  it('a miss costs combo steps but not everything', () => {
    const c = make();
    for (let i = 0; i < 10; i++) c.registerHit(false);
    const result = c.registerMiss();
    expect(result.combo).toBe(10 - COMBO.missComboStepsLost);
    expect(result.brokeCombo).toBe(false);
  });

  it('a miss on a tiny combo breaks the combo', () => {
    const c = make();
    c.registerHit(false);
    const result = c.registerMiss();
    expect(result.combo).toBe(0);
    expect(result.brokeCombo).toBe(true);
  });

  it('a miss drains the remaining window time while the combo survives', () => {
    const c = make();
    for (let i = 0; i < 5; i++) c.registerHit(false);
    const before = c.snapshot.remainingRatio;
    c.registerMiss();
    expect(c.combo).toBeGreaterThan(0);
    expect(c.snapshot.remainingRatio).toBeLessThan(before);
  });

  it('a fully broken combo gets a fresh window so the round stays playable', () => {
    const c = make();
    c.registerHit(false);
    c.update(1500);
    c.registerMiss();
    expect(c.snapshot.remainingRatio).toBe(1);
  });

  it('streaks and perfect streaks track separately', () => {
    const c = make();
    c.registerHit(true);
    c.registerHit(true);
    expect(c.perfectStreak).toBe(2);
    c.registerHit(false);
    expect(c.perfectStreak).toBe(0);
    expect(c.streak).toBe(3);
  });

  it('perfect streak resets after a non perfect hit', () => {
    const c = make();
    c.registerHit(true);
    c.registerHit(true);
    c.registerHit(true);
    c.registerHit(false);
    expect(c.perfectStreak).toBe(0);
  });

  it('emits a streak bonus at configured thresholds', () => {
    const c = make();
    const firstThreshold = COMBO.streakBonusThresholds[0] ?? 3;
    let bonusSeen = 0;
    for (let i = 0; i < firstThreshold; i++) {
      const res = c.registerHit(false);
      if (res.streakBonus) bonusSeen += 1;
    }
    expect(bonusSeen).toBe(1);
  });

  it('combo gifts raise the combo', () => {
    const c = make();
    c.addComboGift(3);
    expect(c.combo).toBe(3);
  });

  it('records the max combo and max multiplier', () => {
    const c = make();
    for (let i = 0; i < 12; i++) c.registerHit(false);
    c.breakCombo('test');
    expect(c.combo).toBe(0);
    expect(c.snapshot.maxCombo).toBe(12);
    expect(c.snapshot.maxMultiplier).toBeGreaterThan(1);
  });

  it('no-miss streak counts clean shots and resets on a miss', () => {
    const c = make();
    c.noteCleanShot();
    c.noteCleanShot();
    expect(c.noMissStreak).toBe(2);
    c.registerMiss();
    expect(c.noMissStreak).toBe(0);
  });

  it('reset restores a fresh state for the next round', () => {
    const c = make({ windowSec: 2 });
    c.registerHit(true);
    c.reset({ windowSec: 4, maxMultiplier: 6, missPenaltyScale: 1 });
    expect(c.combo).toBe(0);
    expect(c.snapshot.maxCombo).toBe(0);
    expect(c.snapshot.windowSec).toBe(4);
  });
});
