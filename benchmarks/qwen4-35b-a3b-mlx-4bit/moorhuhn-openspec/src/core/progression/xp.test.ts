import { describe, expect, it } from 'vitest';
import { emptyOutcome } from './outcome';
import { levelForXp, xpForRound, xpToReachLevel } from './xp';

describe('xp', () => {
  it('grants score, perfect and boss XP', () => {
    const outcome = { ...emptyOutcome('classic', 'nebelmoor'), score: 1200, perfects: 4 };
    expect(xpForRound(outcome)).toBe(140);
    const boss = { ...outcome, bossDefeated: true };
    expect(xpForRound(boss)).toBe(240);
  });

  it('has a monotonic level curve starting at level 1 with 0 XP', () => {
    expect(levelForXp(0)).toBe(1);
    expect(xpToReachLevel(1)).toBe(0);
    let previous = 1;
    for (let xp = 0; xp <= 5000; xp += 7) {
      const level = levelForXp(xp);
      expect(level).toBeGreaterThanOrEqual(previous);
      previous = level;
    }
  });

  it('hits the level boundaries exactly', () => {
    expect(xpToReachLevel(2)).toBe(100);
    expect(xpToReachLevel(3)).toBe(300);
    expect(xpToReachLevel(4)).toBe(600);
    expect(levelForXp(99)).toBe(1);
    expect(levelForXp(100)).toBe(2);
    expect(levelForXp(299)).toBe(2);
    expect(levelForXp(300)).toBe(3);
    expect(levelForXp(-50)).toBe(1);
  });
});