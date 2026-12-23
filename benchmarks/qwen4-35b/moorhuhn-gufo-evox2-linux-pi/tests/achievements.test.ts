import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  evaluateAchievements,
  levelFromXp,
  unlocksAtLevel,
  xpForLevel,
} from '../src/config/progression';
import { createRoundStats } from '../src/systems/roundStats';
import { defaultSave } from '../src/save/schema';
import type { AchievementContext } from '../src/config/progression';
import type { GlobalStats, SaveData } from '../src/core/types';

function ctx(over: Partial<AchievementContext> = {}): AchievementContext {
  const save = defaultSave();
  return {
    round: null,
    stats: save.stats,
    save,
    ...over,
  };
}

describe('levels & xp', () => {
  it('level 1 at zero xp', () => {
    const info = levelFromXp(0);
    expect(info.level).toBe(1);
    expect(info.progress).toBe(0);
  });

  it('xp thresholds grow', () => {
    expect(xpForLevel(2)).toBeGreaterThan(xpForLevel(1));
    expect(xpForLevel(10)).toBeGreaterThan(xpForLevel(5));
  });

  it('level progresses with xp', () => {
    const info = levelFromXp(xpForLevel(1) + 10);
    expect(info.level).toBe(2);
    expect(info.xpIntoLevel).toBe(10);
  });

  it('unlock list grows with level and includes core items', () => {
    const l2 = unlocksAtLevel(2);
    const l10 = unlocksAtLevel(10);
    expect(l2).toContain('mode:blitz');
    expect(l10.length).toBeGreaterThan(l2.length);
    expect(l10).toContain('mode:endless');
  });
});

describe('achievements', () => {
  const byId = (id: string) => ACHIEVEMENTS.find((a) => a.id === id)!;

  it('firstHunt triggers after one round', () => {
    const stats = { ...defaultSave().stats, roundsPlayed: 1 };
    const value = evaluateAchievements(byId('firstHunt'), ctx({ stats }));
    expect(value).toBe(1);
  });

  it('noMiss20 measures the best streak', () => {
    const r = createRoundStats('classic', 'moor', 1);
    r.bestNoMissStreak = 25;
    const value = evaluateAchievements(byId('noMiss20'), ctx({ round: r }));
    expect(value).toBe(20);
  });

  it('accuracy80 requires enough shots', () => {
    const r = createRoundStats('classic', 'moor', 1);
    r.shotsFired = 10;
    r.shotsHit = 9;
    expect(evaluateAchievements(byId('accuracy80'), ctx({ round: r }))).toBe(0);
    r.shotsFired = 20;
    expect(evaluateAchievements(byId('accuracy80'), ctx({ round: r }))).toBe(0);
    r.shotsHit = 17;
    expect(evaluateAchievements(byId('accuracy80'), ctx({ round: r }))).toBe(1);
  });

  it('live checks work mid-round', () => {
    const value = evaluateAchievements(
      byId('noMiss20'),
      ctx({
        live: {
          noMissStreak: 12,
          perfectStreak: 0,
          chainStations: 0,
          bossesDefeated: 0,
          swarmFastKills: 0,
          accuracy: 0.5,
          hits: 12,
        },
      }),
    );
    expect(value).toBe(12);
  });

  it('secret achievement counts found secrets', () => {
    const save = defaultSave() as SaveData;
    save.stats.secretsFound = ['moor:bottle', 'cliffs:driftBottle'];
    const value = evaluateAchievements(byId('secretsSwept'), ctx({ save, stats: save.stats }));
    expect(value).toBe(2);
  });

  it('all achievement definitions are complete', () => {
    for (const a of ACHIEVEMENTS) {
      expect(a.id).toBeTruthy();
      expect(a.nameKey.startsWith('ach.')).toBe(true);
      expect(a.icon.length).toBeGreaterThan(0);
      expect(a.target).toBeGreaterThan(0);
      const hasCheck = Boolean(a.checkRound || a.checkLive || a.checkStats);
      expect(hasCheck).toBe(true);
    }
  });

  it('evaluate never exceeds target', () => {
    const r = createRoundStats('classic', 'moor', 1);
    r.bestNoMissStreak = 9999;
    const v = evaluateAchievements(byId('noMiss20'), ctx({ round: r }));
    expect(v).toBeLessThanOrEqual(byId('noMiss20').target);
  });
});

describe('global stats shape', () => {
  it('has all required fields', () => {
    const s: GlobalStats = defaultSave().stats;
    expect(typeof s.roundsPlayed).toBe('number');
    expect(typeof s.totalShots).toBe('number');
    expect(Array.isArray(s.secretsFound)).toBe(true);
  });
});
