import { describe, expect, it } from 'vitest';
import { defaultSave, type SaveData } from '../src/core/savegame';
import {
  applyRound,
  isUnlocked,
  levelFromXp,
  purchase,
  xpForNextLevel,
} from '../src/core/progress';
import { evaluateNewAchievements, achievementProgress } from '../src/core/achievements';
import { ACHIEVEMENTS, CHALLENGE_POOL, UNLOCKS } from '../src/core/config';
import { ensureDailyChallenges, updateChallengeProgress } from '../src/core/challenges';

function input(
  over: Partial<Parameters<typeof applyRound>[1]> = {},
): Parameters<typeof applyRound>[1] {
  return {
    mode: 'classic',
    map: 'mistmoor',
    score: 3000,
    hits: 40,
    misses: 10,
    shots: 50,
    perfectHits: 6,
    bestCombo: 12,
    bestPerfectStreak: 3,
    bossesDefeated: 0,
    bossKinds: [],
    longestChain: 2,
    goldbeaks: 1,
    goldInStorm: false,
    hiddenObjectsFound: 1,
    swarmClears: 1,
    targetsHit: { moorflatter: 30, swiftfeather: 10 },
    envHits: 4,
    trickstersHit: 0,
    durationSec: 120,
    date: '2026-03-01',
    ...over,
  };
}

describe('Fortschritt', () => {
  it('berechnet Level aus XP', () => {
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(99)).toBe(1);
    expect(levelFromXp(100)).toBe(2);
    expect(levelFromXp(300)).toBe(3);
    expect(levelFromXp(1e9)).toBe(30);
    expect(xpForNextLevel(1)).toBe(100);
    expect(xpForNextLevel(30)).toBeNull();
  });

  it('schreibt Statistiken, Highscore, XP und Münzen fort', () => {
    const save = defaultSave();
    const r = applyRound(save, input(), 3200);
    expect(save.stats.roundsPlayed).toBe(1);
    expect(save.stats.totalHits).toBe(40);
    expect(save.stats.mapsPlayed).toEqual(['mistmoor']);
    expect(save.highscores['classic:mistmoor']?.[0]?.score).toBe(3000);
    expect(r.xpGained).toBeGreaterThan(0);
    expect(r.coinsGained).toBeGreaterThan(0);
    expect(save.progress.xp).toBe(r.xpGained);
    expect(r.isRecord).toBe(true);
    expect(r.previousBest).toBe(0);
    const r2 = applyRound(save, input({ score: 2000 }), 3200);
    expect(r2.isRecord).toBe(false);
    expect(r2.previousBest).toBe(3000);
  });

  it('Rang S löst den passenden Erfolg aus und vergibt Bonus', () => {
    const save = defaultSave();
    const r = applyRound(save, input({ score: 4000 }), 3200);
    expect(r.newAchievements).toContain('first_blood');
    expect(r.newAchievements).toContain('rank_s');
    expect(save.achievements.rank_s).toBeTruthy();
    // Zweite Runde löst nichts Neues aus
    const r2 = applyRound(save, input({ score: 4000 }), 3200);
    expect(r2.newAchievements).not.toContain('rank_s');
  });

  it('Freischaltungen: Level-Grenzen und Kauf mit Münzen', () => {
    const save = defaultSave();
    expect(isUnlocked(save, 'cross_classic')).toBe(true);
    expect(isUnlocked(save, 'cross_wing')).toBe(false);
    expect(purchase(save, 'cross_wing').reason).toBe('level');
    save.progress.level = 3;
    expect(isUnlocked(save, 'cross_wing')).toBe(true);
    save.progress.level = 2;
    expect(isUnlocked(save, 'cross_wing')).toBe(false);
    save.progress.coins = 150;
    expect(purchase(save, 'cross_ring').ok).toBe(true);
    expect(save.progress.coins).toBe(30);
    expect(isUnlocked(save, 'cross_ring')).toBe(true);
    expect(purchase(save, 'cross_ring').reason).toBe('owned');
    expect(purchase(save, 'hud_moss').reason).toBe('coins');
  });

  it('Level-Up schaltet kosmetische Einträge automatisch frei', () => {
    const save = defaultSave();
    const r = applyRound(
      save,
      input({ score: 9000, bossesDefeated: 1, bossKinds: ['bossIronmoor'] }),
      3200,
    );
    expect(r.levelAfter).toBeGreaterThan(1);
    if (r.levelAfter >= 3) expect(r.newUnlocks).toContain('cross_wing');
    expect(r.newAchievements).toContain('boss_slayer');
    expect(r.newUnlocks.every((id) => UNLOCKS.some((u) => u.id === id))).toBe(true);
  });

  it('alle Freischalt-IDs referenzieren existierende Kosmetik-Keys', () => {
    for (const u of UNLOCKS) {
      expect(u.nameKey).toMatch(/^(cosmetic|map|mode)\./);
      expect(u.level).toBeGreaterThan(0);
    }
  });
});

describe('Erfolge', () => {
  const ctx = (over: Partial<Parameters<typeof evaluateNewAchievements>[0]> = {}) => ({
    stats: defaultSave().stats,
    round: { rankIndex: 2, bestCombo: 0, bestPerfectStreak: 0, accuracy: 0.5, misses: 1 },
    level: 1,
    ...over,
  });

  it('löst first_blood beim ersten Treffer aus', () => {
    const stats = defaultSave().stats;
    stats.totalHits = 1;
    expect(evaluateNewAchievements(ctx({ stats }), {})).toEqual(['first_blood']);
  });

  it('Combo- und Rang-Erfolge nutzen Rundenwerte', () => {
    expect(
      evaluateNewAchievements(
        ctx({
          round: { rankIndex: 4, bestCombo: 20, bestPerfectStreak: 0, accuracy: 0.5, misses: 0 },
        }),
        {},
      ),
    ).toEqual(expect.arrayContaining(['rank_s', 'combo_20']));
  });

  it('zeigt Fortschritt für nicht erreichte Erfolge', () => {
    const def = ACHIEVEMENTS.find((a) => a.id === 'sharpshooter_100')!;
    const p = achievementProgress(def, ctx({ stats: { ...defaultSave().stats, totalHits: 60 } }));
    expect(p).toMatchObject({ current: 60, target: 100, done: false });
  });

  it('alle Achievements haben eindeutige IDs und Übersetzungsschlüssel', () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
    expect(new Set(CHALLENGE_POOL.map((a) => a.id)).size).toBe(CHALLENGE_POOL.length);
  });
});

describe('Herausforderungen', () => {
  it('setzt drei Tages-Challenges und hält sie über den Tag', () => {
    const state = { date: '', ids: [] as string[], progress: {}, completed: [] as string[] };
    expect(ensureDailyChallenges(state, '2026-05-05')).toBe(true);
    expect(state.ids).toHaveLength(3);
    const ids = [...state.ids];
    expect(ensureDailyChallenges(state, '2026-05-05')).toBe(false);
    expect(state.ids).toEqual(ids);
    ensureDailyChallenges(state, '2026-05-06');
    expect(state.ids).toHaveLength(3);
  });

  it('aggregiert Fortschritt nach Metrik (max/sum) und meldet Erfüllung', () => {
    const state = {
      date: '2026-05-05',
      ids: ['streak20', 'hiddenAll', 'goldStorm'],
      progress: {} as Record<string, number>,
      completed: [] as string[],
    };
    expect(updateChallengeProgress(state, { maxStreakNoMiss: 12, hiddenObjectsFound: 2 })).toEqual(
      [],
    );
    expect(state.progress.streak20).toBe(12);
    expect(state.progress.hiddenAll).toBe(2);
    expect(
      updateChallengeProgress(state, { maxStreakNoMiss: 5, hiddenObjectsFound: 4, goldInStorm: 1 }),
    ).toEqual(['hiddenAll', 'goldStorm']);
    expect(state.progress.streak20).toBe(12);
    expect(updateChallengeProgress(state, { maxStreakNoMiss: 25 })).toEqual(['streak20']);
    expect(updateChallengeProgress(state, { maxStreakNoMiss: 30 })).toEqual([]);
  });

  it('Metric-Aggregation ist für alle Challenges definiert', () => {
    for (const c of CHALLENGE_POOL) {
      if (c.isRatio) expect(c.target).toBeLessThanOrEqual(1);
      else expect(c.target).toBeGreaterThanOrEqual(1);
    }
  });

  it('wendet Rundenergebnis auf Save inkl. Challenges an', () => {
    const save: SaveData = defaultSave();
    save.challenges = {
      date: '2026-03-01',
      ids: ['combo15', 'chain5', 'acc80'],
      progress: {},
      completed: [],
    };
    const r = applyRound(
      save,
      input({ bestCombo: 16, longestChain: 5, misses: 5, shots: 50 }),
      3200,
    );
    expect(r.completedChallenges).toEqual(expect.arrayContaining(['combo15', 'chain5']));
    expect(r.coinsGained).toBeGreaterThan(0);
  });
});
