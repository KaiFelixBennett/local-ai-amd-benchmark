import { describe, it, expect } from 'vitest';
import { ComboMachine } from '../src/logic/combo';

const cfg = {
  tiers: [
    { at: 3, mult: 1.5 },
    { at: 6, mult: 2 },
  ],
  windowSec: 3,
  shrinkPerHitSec: 0.1,
  minWindowSec: 2,
  missPenaltyFactor: 0.5,
  milestones: [10],
  streakBonuses: [{ at: 5, bonus: 100 }],
  perfectStreakBonus: [{ at: 3, bonus: 50 }],
  multikill: { windowSec: 1, minKills: 2, bonusPerExtraKill: 10 },
};

describe('combo machine', () => {
  it('builds multipliers from tiers', () => {
    const c = new ComboMachine(cfg);
    expect(c.multiplier).toBe(1);
    for (let i = 0; i < 3; i++) c.hit({ perfect: false }, i * 0.5);
    expect(c.combo).toBe(3);
    expect(c.multiplier).toBe(1.5);
  });

  it('window decays and breaks the combo', () => {
    const c = new ComboMachine(cfg);
    c.hit({ perfect: false }, 0);
    let events = c.tick(2.7);
    expect(events).toHaveLength(0);
    events = c.tick(1);
    expect(events.some((e) => e.type === 'broken')).toBe(true);
    expect(c.combo).toBe(0);
  });

  it('miss only partially damages the combo', () => {
    const c = new ComboMachine(cfg);
    for (let i = 0; i < 6; i++) c.hit({ perfect: false }, i);
    const evs = c.miss();
    expect(c.combo).toBe(3); // 6 * 0.5
    expect(evs.some((e) => e.type === 'broken')).toBe(true);
  });

  it('zen-like config with factor 1 keeps combo on miss', () => {
    const zen = { ...cfg, missPenaltyFactor: 1 };
    const c = new ComboMachine(zen);
    for (let i = 0; i < 4; i++) c.hit({ perfect: false }, i);
    c.miss();
    expect(c.combo).toBe(4);
  });

  it('emits milestone and streak events', () => {
    const c = new ComboMachine(cfg);
    const fired = { milestone: false, streak: false, perfectStreak: false };
    for (let i = 0; i < 10; i++) {
      for (const e of c.hit({ perfect: true }, i)) {
        if (e.type === 'milestone') fired.milestone = true;
        if (e.type === 'streak') fired.streak = true;
        if (e.type === 'perfectStreak') fired.perfectStreak = true;
      }
    }
    expect(fired).toEqual({ milestone: true, streak: true, perfectStreak: true });
  });

  it('multikill fires when kills land in the window', () => {
    const c = new ComboMachine(cfg);
    let mk = 0;
    for (const e of c.hit({ perfect: false }, 0)) if (e.type === 'multikill') mk = e.kills;
    expect(mk).toBe(0);
    for (const e of c.hit({ perfect: false }, 0.3))
      if (e.type === 'multikill') mk = Math.max(mk, e.kills);
    expect(mk).toBe(2);
  });

  it('tracks best combo across breaks', () => {
    const c = new ComboMachine(cfg);
    for (let i = 0; i < 4; i++) c.hit({ perfect: false }, i);
    c.tick(10);
    expect(c.combo).toBe(0);
    c.hit({ perfect: false }, 20);
    expect(c.snapshot.bestCombo).toBe(4);
  });
});
