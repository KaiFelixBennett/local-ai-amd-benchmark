import { describe, expect, it } from 'vitest';
import { ComboState, swarmCleared, type ComboConfig } from '../src/core/combo';

const cfg: ComboConfig = {
  windowMs: 1000,
  step: 2,
  growth: 0.5,
  maxMult: 4,
  missPenalty: 'half',
  multikillWindowMs: 400,
  multikillBonus: [60, 140],
  milestoneEvery: 5,
  perfectStreakEvery: 3,
  perfectStreakBonus: 150,
  noMissStreakEvery: 4,
  noMissStreakBonus: 100,
};

describe('Combo-Logik', () => {
  it('Multiplikator wächst stufenweise und ist gedeckelt', () => {
    const c = new ComboState(cfg);
    expect(c.mult).toBe(1);
    c.onHit(0, false);
    c.onHit(10, false);
    expect(c.mult).toBe(1.5);
    for (let i = 0; i < 40; i++) c.onHit(20 + i * 5, false);
    expect(c.mult).toBeLessThanOrEqual(cfg.maxMult);
  });

  it('Meilenstein alle N Combos', () => {
    const c = new ComboState(cfg);
    const info = c.onHit(0, false);
    expect(info.milestone).toBe(false);
    let milestone = false;
    for (let i = 1; i < 5; i++) if (c.onHit(i * 10, false).milestone) milestone = true;
    expect(milestone).toBe(true);
    const m = c.onHit(50, false);
    expect(m.combo).toBe(6);
  });

  it('Fehlschuss halbiert Combo (half-Penalty)', () => {
    const c = new ComboState(cfg);
    for (let i = 0; i < 9; i++) c.onHit(i * 10, false);
    expect(c.count).toBe(9);
    c.onMiss();
    expect(c.count).toBe(4);
    expect(c.hitStreak).toBe(0);
  });

  it('missPenalty none (Zen) behält Combo', () => {
    const c = new ComboState({ ...cfg, missPenalty: 'none' });
    for (let i = 0; i < 5; i++) c.onHit(i * 10, false);
    c.onMiss();
    expect(c.count).toBe(5);
  });

  it('Zeitfenster lässt Combo langsam zerfallen', () => {
    const c = new ComboState(cfg);
    for (let i = 0; i < 10; i++) c.onHit(i * 10, false);
    c.tick(5000); // 4 Fenster verpasst
    expect(c.count).toBeLessThan(10);
    expect(c.count).toBeGreaterThanOrEqual(6);
    c.tick(20000);
    expect(c.count).toBe(0);
  });

  it('Multikill-Bonus bei schnellen Treffern', () => {
    const c = new ComboState(cfg);
    c.onHit(0, false);
    const info = c.onHit(100, false);
    expect(info.multikillCount).toBe(2);
    expect(info.multikillBonus).toBe(60);
  });

  it('Perfect-Serie liefert Bonus alle N', () => {
    const c = new ComboState(cfg);
    expect(c.onHit(0, true).perfectStreakBonus).toBe(0);
    c.onHit(10, true);
    expect(c.onHit(20, true).perfectStreakBonus).toBe(150);
    c.onHit(30, false); // Serie bricht
    expect(c.perfectStreak).toBe(0);
  });

  it('hitStreak-Bonus ohne Fehlschüsse', () => {
    const c = new ComboState(cfg);
    for (let i = 0; i < 3; i++) c.onHit(i * 10, false);
    expect(c.onHit(30, false).noMissStreakBonus).toBe(100);
  });

  it('maxCombo wird protokolliert', () => {
    const c = new ComboState(cfg);
    for (let i = 0; i < 8; i++) c.onHit(i * 10, false);
    c.onMiss();
    for (let i = 0; i < 3; i++) c.onHit(500 + i * 10, false);
    expect(c.maxCombo).toBe(8);
  });
});

describe('Schwarm-Bonus', () => {
  it('alle Treffer innerhalb des Fensters', () => {
    expect(swarmCleared([0, 1000, 2000], 3, 3000)).toBe(true);
    expect(swarmCleared([0, 1500, 3001], 3, 3000)).toBe(false);
    expect(swarmCleared([0, 100], 3, 3000)).toBe(false);
  });
});
