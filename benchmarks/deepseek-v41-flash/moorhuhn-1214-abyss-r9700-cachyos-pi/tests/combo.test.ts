import { describe, expect, it } from 'vitest';
import { ComboSystem, comboMultiplier } from '../src/core/combo';

describe('combo logic', () => {
  it('multiplier grows every five stacks and caps', () => {
    expect(comboMultiplier(0)).toBe(1);
    expect(comboMultiplier(4)).toBe(1);
    expect(comboMultiplier(5)).toBe(1.25);
    expect(comboMultiplier(10)).toBe(1.5);
    expect(comboMultiplier(100)).toBe(5);
  });

  it('hit increments, refreshes window and reports milestones', () => {
    const combo = new ComboSystem({ window: 2, missComboLoss: 2, missWindowLoss: 0.5 });
    combo.hit();
    combo.update(1.5);
    combo.hit();
    expect(combo.count).toBe(2);
    expect(combo.timer).toBe(2);
    for (let i = 0; i < 2; i++) combo.hit();
    const result = combo.hit();
    expect(result.milestone).toBe(true);
    expect(combo.maxCount).toBe(5);
  });

  it('expires when window runs out', () => {
    const combo = new ComboSystem({ window: 1, missComboLoss: 1, missWindowLoss: 1 });
    combo.hit();
    expect(combo.update(0.6)).toBe(false);
    expect(combo.count).toBe(1);
    expect(combo.update(0.5)).toBe(true);
    expect(combo.count).toBe(0);
    expect(combo.timer).toBe(0);
  });

  it('miss damages instead of erasing the whole combo', () => {
    const combo = new ComboSystem({ window: 2, missComboLoss: 2, missWindowLoss: 0.5 });
    for (let i = 0; i < 4; i++) combo.hit();
    const result = combo.miss();
    expect(result.lost).toBe(2);
    expect(combo.count).toBe(2);
    expect(combo.timer).toBe(1.5);
    expect(result.broken).toBe(false);
  });

  it('zen config never loses stacks on miss', () => {
    const combo = new ComboSystem({ window: 3, missComboLoss: 0, missWindowLoss: 0, zen: true });
    combo.hit();
    combo.hit();
    const result = combo.miss();
    expect(result.lost).toBe(0);
    expect(combo.count).toBe(2);
  });
});
