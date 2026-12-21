import { describe, expect, it } from 'vitest';
import { PROGRESSION } from '../src/game/config/balance';
import { MAP_IDS, MAPS } from '../src/game/config/maps';
import { MODE_IDS, MODES } from '../src/game/config/modes';
import { emptyFlags } from '../src/game/systems/summary';
import {
  applyRoundToChallenges,
  challengeById,
  challengeTarget,
  CHALLENGES,
  isCumulative,
  rollChallenges,
} from '../src/progression/challenges';
import {
  computeRoundRewards,
  isMapUnlocked,
  isModeUnlocked,
  levelFromXp,
  unlocksBetween,
  xpForLevel,
} from '../src/progression/levels';
import type { ChallengeProgress } from '../src/save/schema';
import { makeSummary } from './helpers/fixtures';

describe('rollChallenges', () => {
  it('is deterministic per rotation', () => {
    for (let r = 0; r < 20; r++) expect(rollChallenges(r)).toEqual(rollChallenges(r));
  });

  it('returns unique, known, fresh challenges', () => {
    for (let r = 0; r < 40; r++) {
      const picked = rollChallenges(r);
      expect(picked).toHaveLength(3);
      expect(new Set(picked.map((p) => p.id)).size).toBe(3);
      for (const p of picked) {
        expect(challengeById(p.id)).toBeDefined();
        expect(p.progress).toBe(0);
        expect(p.done).toBe(false);
      }
    }
  });

  it('rotates to different sets', () => {
    const sets = new Set(
      Array.from({ length: 14 }, (_, r) =>
        rollChallenges(r)
          .map((p) => p.id)
          .join(','),
      ),
    );
    expect(sets.size).toBeGreaterThan(1);
  });

  it('honours the exclude list', () => {
    for (let r = 0; r < 20; r++) {
      const current = rollChallenges(r).map((p) => p.id);
      const next = rollChallenges(r + 1, 3, current);
      expect(next).toHaveLength(3);
      for (const p of next) expect(current).not.toContain(p.id);
    }
  });

  it('never returns more than the pool size', () => {
    const all = rollChallenges(0, 100);
    expect(all).toHaveLength(CHALLENGES.length);
    expect(new Set(all.map((p) => p.id)).size).toBe(CHALLENGES.length);
  });
});

describe('applyRoundToChallenges', () => {
  const cp = (id: string, progress = 0, done = false): ChallengeProgress => ({ id, progress, done });

  it('accumulates cumulative goals across rounds and clamps at the target', () => {
    expect(isCumulative(challengeById('swift15')!.goal)).toBe(true);
    const r1 = applyRoundToChallenges([cp('swift15')], makeSummary({ typesHit: { schnellfeder: 7 } }));
    expect(r1.active[0]).toEqual({ id: 'swift15', progress: 7, done: false });
    expect(r1.completed).toEqual([]);
    const r2 = applyRoundToChallenges(r1.active, makeSummary({ typesHit: { schnellfeder: 10 } }));
    expect(r2.active[0]).toEqual({ id: 'swift15', progress: 15, done: true });
    expect(r2.completed.map((c) => c.id)).toEqual(['swift15']);
  });

  it('single-round goals keep the best value instead of summing', () => {
    expect(isCumulative(challengeById('streak20')!.goal)).toBe(false);
    const r1 = applyRoundToChallenges([cp('streak20', 12)], makeSummary({ bestStreak: 8 }));
    expect(r1.active[0]).toEqual({ id: 'streak20', progress: 12, done: false });
    const r2 = applyRoundToChallenges(r1.active, makeSummary({ bestStreak: 25 }));
    expect(r2.active[0]).toEqual({ id: 'streak20', progress: 20, done: true });
  });

  it('flag goals and accuracy with minShots', () => {
    const active = [cp('swarm3s'), cp('accuracy80'), cp('env25', 20)];
    const r = applyRoundToChallenges(
      active,
      makeSummary({ flags: { ...emptyFlags(), swarmCleared: true }, shots: 29, accuracy: 0.99, envHits: 7 }),
    );
    expect(r.active).toEqual([
      { id: 'swarm3s', progress: 1, done: true },
      { id: 'accuracy80', progress: 0, done: false },
      { id: 'env25', progress: 25, done: true },
    ]);
    expect(challengeTarget(challengeById('accuracy80')!.goal)).toBe(80);
    const acc = applyRoundToChallenges([cp('accuracy80')], makeSummary({ shots: 30, accuracy: 0.8 }));
    expect(acc.active[0]!.done).toBe(true);
  });

  it('leaves done and unknown challenges untouched and is pure', () => {
    const active = [cp('score12k', 12000, true), cp('doesNotExist', 3)];
    const snapshot = JSON.parse(JSON.stringify(active)) as ChallengeProgress[];
    const r = applyRoundToChallenges(active, makeSummary({ score: 50000 }));
    expect(r.completed).toEqual([]);
    expect(r.active).toEqual(snapshot);
    expect(r.active[0]).not.toBe(active[0]);
    expect(active).toEqual(snapshot);
  });
});

describe('levels', () => {
  it('xpForLevel grows linearly', () => {
    expect(xpForLevel(1)).toBe(PROGRESSION.levelBaseXp);
    expect(xpForLevel(2)).toBe(PROGRESSION.levelBaseXp + PROGRESSION.levelGrowthXp);
    expect(xpForLevel(0)).toBe(PROGRESSION.levelBaseXp);
  });

  it('levelFromXp handles boundaries', () => {
    expect(levelFromXp(0)).toEqual({ level: 1, into: 0, needed: 350, maxed: false });
    expect(levelFromXp(349)).toEqual({ level: 1, into: 349, needed: 350, maxed: false });
    expect(levelFromXp(350)).toEqual({ level: 2, into: 0, needed: 530, maxed: false });
    expect(levelFromXp(350 + 529)).toMatchObject({ level: 2, into: 529 });
    expect(levelFromXp(350 + 530)).toMatchObject({ level: 3, into: 0 });
    expect(levelFromXp(-50)).toMatchObject({ level: 1, into: 0 });
    expect(levelFromXp(349.9)).toMatchObject({ level: 1, into: 349 });
  });

  it('caps at maxLevel', () => {
    let total = 0;
    for (let l = 1; l < PROGRESSION.maxLevel; l++) total += xpForLevel(l);
    expect(levelFromXp(total - 1)).toMatchObject({ level: PROGRESSION.maxLevel - 1, maxed: false });
    expect(levelFromXp(total)).toMatchObject({ level: PROGRESSION.maxLevel, maxed: true, into: 0 });
    expect(levelFromXp(1e12)).toMatchObject({ level: PROGRESSION.maxLevel, maxed: true, into: 0 });
  });

  it('levelFromXp is monotonic', () => {
    let prev = 1;
    for (let xp = 0; xp < 60000; xp += 137) {
      const { level } = levelFromXp(xp);
      expect(level).toBeGreaterThanOrEqual(prev);
      prev = level;
    }
  });
});

describe('computeRoundRewards', () => {
  const summary = makeSummary({
    score: 9000,
    hits: 100,
    perfects: 21,
    rank: 'A',
    bossesDefeated: ['eisenbart'],
  });

  it('computes xp and quills for classic', () => {
    // xp: 300 + 200 + 63 + 90 = 653; quills: 36 + 20 = 56
    expect(computeRoundRewards(summary)).toEqual({ xp: 653, quills: 56 });
  });

  it('applies mode multipliers', () => {
    expect(computeRoundRewards({ ...summary, mode: 'daily' })).toEqual({ xp: 816, quills: 84 });
    expect(computeRoundRewards({ ...summary, mode: 'zen' })).toEqual({ xp: 392, quills: 34 });
    expect(computeRoundRewards({ ...summary, mode: 'precision' })).toEqual({ xp: 751, quills: 62 });
    const blitz = computeRoundRewards({ ...summary, mode: 'blitz' });
    expect(blitz.xp).toBeGreaterThan(653);
  });

  it('rewards are positive for any real round and never negative', () => {
    for (const mode of MODE_IDS) {
      const r = computeRoundRewards(makeSummary({ mode, score: 1500, hits: 20, rank: 'C' }));
      expect(r.xp).toBeGreaterThan(0);
      expect(r.quills).toBeGreaterThan(0);
      const zero = computeRoundRewards(makeSummary({ mode }));
      expect(zero.xp).toBeGreaterThanOrEqual(0);
      expect(zero.quills).toBeGreaterThanOrEqual(0);
    }
  });

  it('secrets add quills', () => {
    const base = computeRoundRewards(makeSummary({ score: 1000 }));
    const withSecret = computeRoundRewards(makeSummary({ score: 1000, secretsFound: ['a'] }));
    expect(withSecret.quills - base.quills).toBe(15);
  });
});

describe('unlocks', () => {
  it('maps unlock at their level or with freePlay', () => {
    for (const map of MAP_IDS) {
      const lvl = MAPS[map].unlockLevel;
      expect(isMapUnlocked(map, lvl, false)).toBe(true);
      if (lvl > 1) expect(isMapUnlocked(map, lvl - 1, false)).toBe(false);
      expect(isMapUnlocked(map, 1, true)).toBe(true);
    }
    expect(isMapUnlocked('mondbruch', 2, false)).toBe(false);
  });

  it('modes unlock at their level or with freePlay', () => {
    for (const mode of MODE_IDS) {
      const lvl = MODES[mode].unlockLevel;
      expect(isModeUnlocked(mode, lvl, false)).toBe(true);
      if (lvl > 1) expect(isModeUnlocked(mode, lvl - 1, false)).toBe(false);
      expect(isModeUnlocked(mode, 1, true)).toBe(true);
    }
  });

  it('unlocksBetween lists exactly the newly reached unlocks', () => {
    expect(unlocksBetween(2, 3)).toEqual({ maps: ['mondbruch'], modes: ['precision'] });
    expect(unlocksBetween(1, 2)).toEqual({ maps: ['sturmklippen'], modes: ['blitz'] });
    expect(unlocksBetween(5, 5)).toEqual({ maps: [], modes: [] });
    const all = unlocksBetween(1, 50);
    expect(all.maps.sort()).toEqual(['mondbruch', 'sturmklippen']);
    expect(all.modes.sort()).toEqual(['blitz', 'endless', 'precision']);
  });
});
