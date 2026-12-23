import { describe, it, expect } from 'vitest';
import { achievementProgress, isAchievementDone, ChallengeTracker } from '../src/core/achievements';
import { ACHIEVEMENTS, CHALLENGES } from '../src/core/config';
import type { AchvContext } from '../src/core/achievements';

const emptyCtx: AchvContext = {
  bestScore: 0,
  totalKills: 0,
  totalPerfectHits: 0,
  bestPerfectStreak: 0,
  bestCombo: 0,
  chainsFired: 0,
  collectiblesFound: 0,
  bossesKilled: 0,
  goldStormHits: 0,
  perfectRuns: 0,
  noMissRuns: 0,
  accuracy: 0,
  eventBonuses: 0,
  multikills: 0,
  warmsCompleted: 0,
  level: 1,
  dailyPlayed: 0,
};

describe('achievements', () => {
  it('every achievement has a valid metric and target', () => {
    for (const def of ACHIEVEMENTS) {
      expect(def.metric).toBeDefined();
      expect(def.target).toBeGreaterThan(0);
    }
  });

  it('progress is monotonic with context', () => {
    const def = ACHIEVEMENTS.find((a) => a.metric === 'kills')!;
    const low = achievementProgress(def, { ...emptyCtx, totalKills: 10 });
    const high = achievementProgress(def, { ...emptyCtx, totalKills: 100 });
    expect(high).toBeGreaterThan(low);
  });

  it('done requires progress >= target', () => {
    const def = ACHIEVEMENTS.find((a) => a.metric === 'kills')!;
    expect(isAchievementDone(def, { ...emptyCtx, totalKills: 0 })).toBe(false);
    expect(isAchievementDone(def, { ...emptyCtx, totalKills: def.target })).toBe(true);
  });

  it('unknown metric yields 0 progress (never crashes)', () => {
    const def = { id: 'x', nameKey: 'x', descKey: 'x', metric: 'bogus' as never, target: 1 };
    expect(achievementProgress(def, emptyCtx)).toBe(0);
  });
});

describe('ChallengeTracker', () => {
  const streakChallenge = CHALLENGES.find((c) => c.metric === 'streak')!;

  it('streak challenge tracks hits', () => {
    const t = new ChallengeTracker(streakChallenge);
    t.update({ type: 'hit', streak: 5 });
    expect(t.progress).toBe(5);
    expect(t.done).toBe(streakChallenge.target <= 5);
  });

  it('streak resets on miss', () => {
    const t = new ChallengeTracker(streakChallenge);
    t.update({ type: 'hit', streak: 100 });
    t.update({ type: 'miss', streak: 0 });
    expect(t.progress).toBe(0);
  });

  it('accuracy challenge completes at end run', () => {
    const def = CHALLENGES.find((c) => c.metric === 'accuracy')!;
    const t = new ChallengeTracker(def);
    t.update({ type: 'endRun', accuracy: 100 });
    expect(t.best).toBe(100);
    expect(t.done).toBe(100 >= def.target);
  });

  it('storm gold challenge requires one hit', () => {
    const def = CHALLENGES.find((c) => c.metric === 'stormGold')!;
    const t = new ChallengeTracker(def);
    t.update({ type: 'stormGoldHit' });
    expect(t.done).toBe(true);
  });

  it('boss-no-miss requires no miss', () => {
    const def = CHALLENGES.find((c) => c.metric === 'bossNoMiss')!;
    const t = new ChallengeTracker(def);
    t.update({ type: 'bossKilled', bossHadMiss: false });
    expect(t.done).toBe(true);
    const t2 = new ChallengeTracker(def);
    t2.update({ type: 'bossKilled', bossHadMiss: true });
    expect(t2.done).toBe(false);
  });
});
