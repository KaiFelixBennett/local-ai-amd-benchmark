import { describe, expect, it } from 'vitest';
import { ComboSystem } from './combo';

describe('Combo-Logik', () => {
  it('steigert Combo und Multiplikator', () => {
    const combo = new ComboSystem(1000);
    combo.hit(0, true);
    for (let index = 1; index < 10; index += 1) combo.hit(index * 10, false);
    expect(combo.combo).toBe(10);
    expect(combo.highest).toBe(10);
    expect(combo.multiplier).toBe(1.5);
    expect(combo.bestPerfectStreak).toBe(1);
  });

  it('lässt das Zeitfenster ablaufen', () => {
    const combo = new ComboSystem(500);
    combo.hit(0, true);
    combo.update(501);
    expect(combo.combo).toBe(0);
    expect(combo.perfectStreak).toBe(0);
  });

  it('bestraft Fehlschüsse nur teilweise', () => {
    const combo = new ComboSystem(1000);
    for (let index = 0; index < 8; index += 1) combo.hit(index, false);
    combo.miss();
    expect(combo.combo).toBe(4);
    expect(combo.highest).toBe(8);
  });
});
