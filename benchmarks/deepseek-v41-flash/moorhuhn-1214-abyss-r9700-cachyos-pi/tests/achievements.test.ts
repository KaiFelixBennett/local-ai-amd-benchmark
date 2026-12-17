import { describe, expect, it } from 'vitest';
import { achievementCompletion, evaluateAchievements } from '../src/core/achievements';
import {
  applyChallenges,
  calculateFeatherGain,
  calculateXpGain,
  levelFromXp,
  xpForLevel,
} from '../src/core/progression';
import { ACHIEVEMENTS } from '../src/config/progression';
import { defaultStats, createDefaultChallenges } from '../src/core/save';
import { baseRound } from './helpers';

describe('achievements and challenges', () => {
  it('unlocks first-round achievement and badge with feather reward', () => {
    const stats = defaultStats();
    stats.rounds = 1;
    const result = evaluateAchievements({ stats, achievements: [] });
    expect(result.newlyEarned).toContain('first_round');
    expect(result.newBadges).toContain('badge.first_feather');
    expect(result.rewardFeathers).toBeGreaterThan(0);
  });

  it('does not award achievements twice', () => {
    const stats = defaultStats();
    stats.rounds = 1;
    const result = evaluateAchievements({ stats, achievements: ['first_round'] });
    expect(result.newlyEarned).not.toContain('first_round');
  });

  it('evaluates score, boss, chain, accuracy and storm-gold conditions', () => {
    const stats = defaultStats();
    stats.rounds = 1;
    stats.bestScore = 16000;
    stats.bestCombo = 26;
    stats.bestPerfectStreak = 5;
    stats.bestAccuracy = 0.85;
    stats.shots = 40;
    stats.bossKills = 1;
    stats.chainCompletions = 1;
    stats.swarmBonuses = 1;
    stats.goldInStorm = 1;
    stats.mapsPlayed = ['nebelmoor', 'sturmklippen', 'mondbruch'];
    const result = evaluateAchievements({ stats, achievements: [] });
    for (const id of [
      'score_5k',
      'score_15k',
      'combo_25',
      'perfect_5',
      'accuracy_80',
      'boss_slayer',
      'chain_runner',
      'gold_in_storm',
      'explorer',
    ]) {
      expect(result.newlyEarned).toContain(id);
    }
  });

  it('accuracy achievement progress respects the 15-shot minimum', () => {
    const def = ACHIEVEMENTS.find((a) => a.id === 'accuracy_80');
    expect(def).toBeDefined();
    const ctx = { stats: defaultStats(), achievements: [] };
    ctx.stats.bestAccuracy = 1;
    ctx.stats.shots = 2;
    expect(achievementCompletion(def!, ctx)).toBeLessThan(0.2);
    ctx.stats.shots = 15;
    expect(achievementCompletion(def!, ctx)).toBe(1);
  });

  it('challenge progress uses max/add metrics and completes once', () => {
    const existing = createDefaultChallenges();
    const round = baseRound({
      hitsWithoutMiss: 12,
      maxChainStations: 5,
      accuracy: 0.85,
      shots: 20,
    });
    const first = applyChallenges(existing, round);
    expect(first.updated.hits_no_miss_20?.progress).toBe(12);
    expect(first.updated.chain_5_stations?.completed).toBe(true);
    expect(first.newlyCompleted).toContain('chain_5_stations');
    expect(first.newlyCompleted).toContain('accuracy_80');
    expect(first.rewardFeathers).toBeGreaterThan(0);
    const second = applyChallenges(first.updated, round);
    expect(second.newlyCompleted).not.toContain('chain_5_stations');
    expect(second.rewardFeathers).toBe(0);
  });

  it('xp/level formulas are monotonic and bounded', () => {
    expect(xpForLevel(1)).toBe(0);
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(xpForLevel(2))).toBe(2);
    expect(levelFromXp(xpForLevel(4))).toBe(4);
    expect(calculateXpGain(5000, 5, 20, 1)).toBeGreaterThan(calculateXpGain(1000, 0, 1, 0));
    expect(calculateFeatherGain(5000, 1)).toBeGreaterThan(calculateFeatherGain(1000, 0));
  });
});
