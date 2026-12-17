import { describe, expect, it } from "vitest";
import {
  DEFAULT_COMBO,
  createComboState,
  registerHit,
  registerMiss,
  streakBonusPoints,
  tickCombo,
} from "../src/logic/combo";

function hits(state = createComboState(), n: number) {
  let s = state;
  let bonuses = 0;
  for (let i = 0; i < n; i++) {
    const res = registerHit(s);
    s = res.state;
    if (res.streakBonus) bonuses += 1;
  }
  return { state: s, bonuses };
}

describe("combo", () => {
  it("starts empty", () => {
    const s = createComboState();
    expect(s.streak).toBe(0);
    expect(s.multiplier).toBe(1);
    expect(s.bestMultiplier).toBe(1);
  });

  it("grows the streak and tracks the best", () => {
    const { state } = hits(createComboState(), 7);
    expect(state.streak).toBe(7);
    expect(state.bestStreak).toBe(7);
  });

  it("steps the multiplier every stepsPerMultiplier hits, capped", () => {
    expect(hits(createComboState(), 4).state.multiplier).toBe(1);
    expect(hits(createComboState(), 5).state.multiplier).toBe(2);
    expect(hits(createComboState(), 10).state.multiplier).toBe(3);
    expect(hits(createComboState(), 40).state.multiplier).toBe(
      DEFAULT_COMBO.maxMultiplier,
    );
  });

  it("awards exactly one streak bonus per streakLength hits", () => {
    expect(hits(createComboState(), 9).bonuses).toBe(0);
    expect(hits(createComboState(), 10).bonuses).toBe(1);
    expect(hits(createComboState(), 25).bonuses).toBe(2);
  });

  it("a miss damages the combo by the penalty", () => {
    const { state } = hits(createComboState(), 9);
    const after = registerMiss(state);
    expect(after.streak).toBe(9 - DEFAULT_COMBO.missPenalty);
    expect(after.multiplier).toBe(2);
  });

  it("a miss never drops the streak below zero", () => {
    const after = registerMiss(createComboState());
    expect(after.streak).toBe(0);
    expect(after.multiplier).toBe(1);
  });

  it("an expired window resets the combo", () => {
    const { state } = hits(createComboState(), 12);
    const ticked = tickCombo(state, DEFAULT_COMBO.windowSeconds + 1);
    expect(ticked.streak).toBe(0);
    expect(ticked.multiplier).toBe(1);
    expect(ticked.windowLeft).toBe(0);
  });

  it("soft-decays the streak near the end of the window", () => {
    const { state } = hits(createComboState(), 10);
    // Burn the window down to the soft-decay zone (<1s left).
    let s = state;
    for (let i = 0; i < 200 && s.windowLeft > 0.9; i++) {
      s = tickCombo(s, 0.05);
    }
    expect(s.windowLeft).toBeLessThan(1);
    const before = s.streak;
    const after = tickCombo(s, 0.5);
    expect(after.streak).toBeLessThan(before);
  });

  it("tickCombo leaves an idle combo untouched", () => {
    const s = createComboState();
    expect(tickCombo(s, 5)).toEqual(s);
  });

  it("streakBonusPoints scales with the multiplier", () => {
    expect(streakBonusPoints(createComboState())).toBe(100);
    const { state } = hits(createComboState(), 10);
    expect(state.multiplier).toBe(3); // 1 + floor(10/5)
    expect(streakBonusPoints(state)).toBe(300);
  });
});