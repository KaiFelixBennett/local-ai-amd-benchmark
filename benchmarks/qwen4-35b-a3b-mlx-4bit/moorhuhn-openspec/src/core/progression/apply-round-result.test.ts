import { describe, expect, it } from 'vitest';
import { defaultSave } from '../save/schema';
import { applyRoundResult } from './apply-round-result';
import { emptyOutcome } from './outcome';

describe('applyRoundResult', () => {
  it('accumulates the cumulative statistics of the round', () => {
    const save = defaultSave();
    const outcome = {
      ...emptyOutcome('classic', 'nebelmoor'),
      durationMs: 121_400,
      score: 1200,
      shots: 30,
      hits: 24,
      misses: 6,
      perfects: 4,
      typeCounts: { moorhuhn: 20, goldschnabel: 4 },
    };
    const events = applyRoundResult(save, outcome);

    expect(save.stats.roundsPlayed).toBe(1);
    expect(save.stats.bestScore).toBe(1200);
    expect(save.stats.totalScore).toBe(1200);
    expect(save.stats.shotsFired).toBe(30);
    expect(save.stats.hits).toBe(24);
    expect(save.stats.misses).toBe(6);
    expect(save.stats.perfectHits).toBe(4);
    expect(save.stats.playtimeSeconds).toBe(121);
    expect(save.stats.mapsPlayed).toEqual(['nebelmoor']);
    expect(save.stats.targetHits.moorhuhn).toBe(20);
    expect(save.stats.targetHits.goldschnabel).toBe(4);

    // XP: floor(1200/10) + 4*5 = 140; feathers: floor(1200/100) = 12.
    expect(events.xpGained).toBe(140);
    expect(save.progress.xp).toBe(140);
    expect(events.feathersEarned).toBe(12);
    expect(save.progress.feathers).toBe(12);
    expect(events.badgesAwarded).toContain('first-round');
  });

  it('levels up, unlocks level-gated content and adds the boss feather bonus', () => {
    const save = defaultSave();
    save.progress.xp = 20;
    const outcome = {
      ...emptyOutcome('classic', 'nebelmoor'),
      score: 1000,
      perfects: 8,
      bossDefeated: true,
    };
    const events = applyRoundResult(save, outcome);

    // XP: 20 + floor(1000/10) + 8*5 + 100 = 260 -> level 2 (needs 100).
    expect(save.progress.level).toBe(2);
    expect(events.levelsGained).toBe(1);
    expect(events.newMaps).toEqual(['sturmklippen']);
    expect(events.newModes).toEqual(['blitz', 'daily']);
    expect(save.progress.unlockedMaps).toContain('sturmklippen');
    expect(save.progress.unlockedModes).toEqual(expect.arrayContaining(['blitz', 'daily']));
    // Feathers: floor(1000/100) + 50 boss bonus = 60.
    expect(events.feathersEarned).toBe(60);
    expect(save.progress.feathers).toBe(60);
  });

  it('never double-awards when the same outcome is applied twice', () => {
    const save = defaultSave();
    const outcome = {
      ...emptyOutcome('classic', 'nebelmoor'),
      score: 2500,
      maxCombo: 25,
      perfects: 12,
      bossDefeated: true,
      bossDefeatedNoMiss: true,
    };
    const first = applyRoundResult(save, outcome);
    const second = applyRoundResult(save, outcome);

    expect(first.badgesAwarded.length).toBeGreaterThan(0);
    expect(second.badgesAwarded).toEqual([]);
    expect(second.challengesCompleted).toEqual([]);
    expect(second.achievementsAwarded).toEqual([]);
    // Stats and XP still accumulate; only the one-time awards are guarded.
    expect(save.stats.roundsPlayed).toBe(2);
    expect(save.progress.badges).toEqual(first.badgesAwarded);
    expect(new Set(save.progress.badges).size).toBe(save.progress.badges.length);
  });

  it('fires the challenges-4 achievement in the same round the fourth challenge completes', () => {
    const save = defaultSave();
    save.progress.challengesCompleted = ['c-perfect-5', 'c-swarm-3s', 'c-boss-clean'];
    const outcome = {
      ...emptyOutcome('classic', 'nebelmoor'),
      shots: 12,
      hits: 10,
      accuracy: 10 / 12,
      bestPerfectStreak: 5,
    };
    const events = applyRoundResult(save, outcome);

    expect(events.challengesCompleted).toContain('c-accuracy-80');
    expect(events.achievementsAwarded).toContain('challenges-4');
  });
});