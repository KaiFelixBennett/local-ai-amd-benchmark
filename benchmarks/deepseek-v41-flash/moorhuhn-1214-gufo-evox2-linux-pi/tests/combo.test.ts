import { describe, expect, it } from 'vitest';
import {
  comboMultiplier,
  comboTimeFraction,
  createComboState,
  registerComboHit,
  registerComboMiss,
  streakBonusForMilestone,
  tickCombo,
  type ComboRules,
} from '../src/game/logic/combo';

const rules: ComboRules = { windowMs: 3000, missPenalty: 2, step: 0.12, maxMultiplier: 8 };

describe('Combo-Logik', () => {
  it('erhöht Combo und Multiplikator bei Treffern', () => {
    let state = createComboState(rules.windowMs);
    for (let i = 0; i < 5; i++) {
      const outcome = registerComboHit(state, rules, i % 2 === 0);
      state = outcome.state;
      expect(outcome.multiplier).toBe(comboMultiplier(i + 1, rules));
      if (i < 4) expect(outcome.streakMilestone).toBe(0);
      else expect(outcome.streakMilestone).toBe(5);
    }
    expect(state.count).toBe(5);
    expect(state.peak).toBe(5);
    expect(state.remainingMs).toBe(3000);
    expect(comboMultiplier(10, rules)).toBe(2.2);
    expect(streakBonusForMilestone(5)).toBe(500);
    expect(streakBonusForMilestone(7)).toBe(0);
  });

  it('verfolgt Perfect-Hit-Serien und setzt sie bei normalen Treffern zurück', () => {
    let state = createComboState(3000);
    state = registerComboHit(state, rules, true).state;
    state = registerComboHit(state, rules, true).state;
    expect(state.perfectStreak).toBe(2);
    expect(state.bestPerfectStreak).toBe(2);
    state = registerComboHit(state, rules, false).state;
    expect(state.perfectStreak).toBe(0);
    expect(state.bestPerfectStreak).toBe(2);
  });

  it('beschädigt die Combo bei Fehlschüssen, setzt sie aber nicht hart zurück', () => {
    let state = createComboState(3000);
    for (let i = 0; i < 8; i++) state = registerComboHit(state, rules, true).state;
    const afterMiss = registerComboMiss(state, rules);
    expect(afterMiss.count).toBe(6);
    expect(afterMiss.remainingMs).toBeLessThan(state.remainingMs);
    expect(afterMiss.hitsSinceMiss).toBe(0);
    expect(afterMiss.perfectStreak).toBe(0);
    expect(afterMiss.bestPerfectStreak).toBe(8);
    expect(afterMiss.bestHitsSinceMiss).toBe(8);
    expect(registerComboMiss(createComboState(3000), rules).count).toBe(0);
  });

  it('läuft nach dem Combo-Fenster aus', () => {
    let state = registerComboHit(createComboState(3000), rules, true).state;
    expect(comboTimeFraction(state)).toBe(1);
    state = tickCombo(state, 1000);
    expect(state.remainingMs).toBe(2000);
    expect(state.count).toBe(1);
    expect(comboTimeFraction(state)).toBeCloseTo(2 / 3, 4);
    state = tickCombo(state, 2500);
    expect(state.count).toBe(0);
    expect(state.remainingMs).toBe(0);
    expect(state.perfectStreak).toBe(0);
    expect(state.bestHitsSinceMiss).toBe(1);
  });

  it('lässt Zen-Strafenminderung zu (Penalty 0/1)', () => {
    const zenRules: ComboRules = { ...rules, missPenalty: 1 };
    let state = createComboState(5000);
    for (let i = 0; i < 3; i++) state = registerComboHit(state, zenRules, false).state;
    state = registerComboMiss(state, zenRules);
    expect(state.count).toBe(2);
    const noPenalty: ComboRules = { ...rules, missPenalty: 0 };
    const unchanged = registerComboMiss(state, noPenalty);
    expect(unchanged.count).toBe(2);
    expect(unchanged.hitsSinceMiss).toBe(0);
  });
});
