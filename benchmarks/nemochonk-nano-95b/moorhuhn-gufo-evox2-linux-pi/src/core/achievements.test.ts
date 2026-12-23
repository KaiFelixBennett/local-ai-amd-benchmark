import { describe, expect, it } from 'vitest';
import { evaluateAchievements, evaluateChallenges, levelFromXp } from './achievements';
import { defaultSave } from './save';
import { emptyStats } from './scoring';
import type { RoundResult } from './types';

const result = {
  ...emptyStats(),
  mode: 'classic',
  location: 'fen',
  accuracy: 100,
  rank: 'S',
  previousBest: 0,
  newRecord: true,
  xpEarned: 0,
  coinsEarned: 0,
  levelBefore: 1,
  levelAfter: 1,
  duration: 120,
  seed: 1,
  bestHitBreakdown: null,
} as RoundResult;

describe('Erfolge und Herausforderungen', () => {
  it('schaltet erste Erfolge frei', () => {
    const save = defaultSave();
    const stats = { ...emptyStats(), hits: 1 };
    expect(evaluateAchievements(save, stats, result)).toContain('firstFeather');
  });

  it('wertet Ketten und Accuracy aus', () => {
    const save = defaultSave();
    const stats = {
      ...emptyStats(),
      hits: 20,
      shots: 20,
      longestChain: 5,
      chainsTriggered: 1,
      chainBonus: 900,
    };
    evaluateChallenges(save, stats, result);
    expect(save.challenges.find((item) => item.id === 'chain5')?.completedAt).toBeDefined();
    expect(save.challenges.find((item) => item.id === 'accuracy80')?.completedAt).toBeDefined();
  });

  it('berechnet Level aus XP', () => {
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(500)).toBe(2);
    expect(levelFromXp(100000)).toBeLessThanOrEqual(20);
  });
});
