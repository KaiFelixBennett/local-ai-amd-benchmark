import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENT_DEFS,
  CHALLENGE_DEFS,
  evaluateAchievements,
  progressChallenge,
  type AchievementCtx,
} from '../src/core/achievements';
import { emptyLifetime } from '../src/core/stats';
import type { RoundSummary } from '../src/types';

const round: RoundSummary = {
  modeId: 'classic',
  mapId: 'moor',
  seed: 1,
  score: 26000,
  shots: 40,
  hits: 38,
  misses: 2,
  accuracy: 0.95,
  perfectHits: 10,
  maxCombo: 32,
  bestHit: 2100,
  avgReactionMs: 320,
  targetsByType: {},
  bossesDefeated: 2,
  eventBonus: 400,
  chainsCompleted: 2,
  longestChain: 5,
  durationMs: 120_000,
  finishedAt: 0,
  rank: 'SS',
  xpEarned: 300,
};

function ctx(over: Partial<AchievementCtx> = {}): AchievementCtx {
  return {
    round: Object.assign(
      {
        ...round,
        flags: new Set<string>(['goldInStorm', 'bossFlawless']),
        hiddenFound: new Set<string>(['a', 'b', 'c', 'd']),
        perfectStreakMax: 6,
        hitStreakMax: 25,
      },
    ),
    lifetime: emptyLifetime(),
    allHiddenFoundThisMap: true,
    ...over,
  };
}

describe('Achievement-Bedingungen', () => {
  it('starke Runde schaltet passende Erfolge frei', () => {
    const c = ctx();
    const unlocked = evaluateAchievements(ACHIEVEMENT_DEFS, [], c);
    expect(unlocked).toContain('sharpshooter');
    expect(unlocked).toContain('combo_30');
    expect(unlocked).toContain('perfect_5');
    expect(unlocked).toContain('no_miss_20');
    expect(unlocked).toContain('chain_master');
    expect(unlocked).toContain('gold_storm');
    expect(unlocked).toContain('boss_hunter');
    expect(unlocked).toContain('boss_flawless');
    expect(unlocked).toContain('map_explorer');
    expect(unlocked).toContain('rank_ss');
  });

  it('schwache Runde schaltet fast nichts frei', () => {
    const weak: AchievementCtx = {
      round: {
        ...round,
        score: 10,
        shots: 3,
        hits: 1,
        accuracy: 0.33,
        maxCombo: 1,
        perfectHits: 0,
        bossesDefeated: 0,
        longestChain: 0,
        rank: 'D',
        flags: new Set<string>(),
        hiddenFound: new Set<string>(),
        perfectStreakMax: 0,
        hitStreakMax: 1,
      },
      lifetime: emptyLifetime(),
      allHiddenFoundThisMap: false,
    };
    const unlocked = evaluateAchievements(ACHIEVEMENT_DEFS, [], weak);
    expect(unlocked).not.toContain('sharpshooter');
    expect(unlocked).not.toContain('combo_30');
    expect(unlocked).not.toContain('rank_ss');
  });

  it('bereits freigeschaltete Erfolge kommen nicht doppelt', () => {
    const unlocked = evaluateAchievements(ACHIEVEMENT_DEFS, ['sharpshooter'], ctx());
    expect(unlocked).not.toContain('sharpshooter');
  });

  it('first_round nutzt Lifetime-Statistik', () => {
    const c = ctx();
    c.lifetime.rounds = 5;
    expect(evaluateAchievements(ACHIEVEMENT_DEFS, [], c)).toContain('first_round');
  });
});

describe('Challenge-Fortschreibung', () => {
  it('sammelt Fortschritt bis zum Ziel', () => {
    const def = CHALLENGE_DEFS.find((d) => d.id === 'hits_100')!;
    let p = { progress: 0, done: false, justCompleted: false };
    p = progressChallenge(def, p, ctx().round);
    expect(p.progress).toBe(38);
    p = progressChallenge(def, p, ctx().round);
    expect(p.progress).toBe(76);
    p = progressChallenge(def, p, ctx().round);
    expect(p.done).toBe(true);
    expect(p.justCompleted).toBe(true);
    expect(p.progress).toBe(100);
    // abgeschlossen bleibt abgeschlossen
    const again = progressChallenge(def, p, ctx().round);
    expect(again.justCompleted).toBe(false);
  });

  it('binäre Challenges zählen nur bei Bedingung', () => {
    const def = CHALLENGE_DEFS.find((d) => d.id === 'acc_80')!;
    const good = progressChallenge(def, { progress: 0, done: false }, ctx().round);
    expect(good.done).toBe(true);
    const weakRound = { ...ctx().round, shots: 2, accuracy: 0.5 };
    const bad = progressChallenge(def, { progress: 0, done: false }, weakRound);
    expect(bad.progress).toBe(0);
  });
});
