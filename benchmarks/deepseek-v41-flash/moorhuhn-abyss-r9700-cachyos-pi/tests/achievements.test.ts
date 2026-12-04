import { describe, expect, it } from 'vitest';
import {
  CHALLENGES,
  emptyChallengeStates,
  evaluateAchievements,
  evaluateChallenges,
  type RunMetrics,
} from '../src/core/achievements';
import { CHALLENGE_IDS } from '../src/core/config';

function metrics(overrides: Partial<RunMetrics> = {}): RunMetrics {
  return {
    modeId: 'classic',
    mapId: 'nebelfog',
    score: 10000,
    hits: 20,
    misses: 2,
    shots: 22,
    perfects: 3,
    bestCombo: 10,
    bestHit: 900,
    reactionMs: 500,
    durationMs: 120000,
    accuracy: 20 / 22,
    rank: 'B',
    date: '2026-12-03',
    weatherEvent: null,
    chains: 0,
    chainMax: 0,
    bosses: 0,
    hiddenObjectsFound: 0,
    hiddenObjectsTotal: 7,
    goldenInThunder: false,
    perfectsInMoon: 0,
    swarmComplete: false,
    bossFlawless: false,
    flawless20: false,
    perfectStreakMax: 3,
    hitsByKind: {},
    ...overrides,
  };
}

const totals = {
  hits: 50,
  goldenHits: 1,
  feathers: 200,
  bosses: 1,
  chains: 2,
  level: 5,
  playedDays: 3,
};

describe('challenges', () => {
  it('has a state for every configured challenge', () => {
    const states = emptyChallengeStates();
    for (const id of CHALLENGE_IDS) expect(states[id]).toBeDefined();
    expect(CHALLENGES.length).toBe(CHALLENGE_IDS.length);
  });

  it('completes flawless20, perfect5 and combo25', () => {
    const result = evaluateChallenges(
      metrics({ flawless20: true, perfectStreakMax: 5, bestCombo: 25 }),
      emptyChallengeStates(),
    );
    expect(result.newlyDone).toContain('flawless20');
    expect(result.newlyDone).toContain('perfect5');
    expect(result.newlyDone).toContain('combo25');
    expect(result.states['flawless20']?.done).toBe(true);
  });

  it('requires 80% accuracy with a minimum sample', () => {
    const tooFew = evaluateChallenges(metrics({ shots: 5, hits: 5 }), emptyChallengeStates());
    expect(tooFew.newlyDone).not.toContain('accuracy80');
    const good = evaluateChallenges(metrics({ shots: 50, hits: 45 }), emptyChallengeStates());
    expect(good.newlyDone).toContain('accuracy80');
  });

  it('requires all hidden objects to be found', () => {
    const partial = evaluateChallenges(metrics({ hiddenObjectsFound: 6 }), emptyChallengeStates());
    expect(partial.newlyDone).not.toContain('hiddenObjects');
    const all = evaluateChallenges(metrics({ hiddenObjectsFound: 7 }), emptyChallengeStates());
    expect(all.newlyDone).toContain('hiddenObjects');
  });

  it('does not re-announce an already completed challenge', () => {
    const first = evaluateChallenges(metrics({ flawless20: true }), emptyChallengeStates());
    const second = evaluateChallenges(metrics({ flawless20: true }), first.states);
    expect(first.newlyDone).toContain('flawless20');
    expect(second.newlyDone).not.toContain('flawless20');
    expect(second.states['flawless20']?.done).toBe(true);
  });

  it('records the best progress value', () => {
    const result = evaluateChallenges(metrics({ perfectStreakMax: 4 }), emptyChallengeStates());
    expect(result.states['perfect5']?.best).toBe(4);
    const better = evaluateChallenges(metrics({ perfectStreakMax: 2 }), result.states);
    expect(better.states['perfect5']?.best).toBe(4);
  });
});

describe('achievements', () => {
  it('unlocks firstBlood with a first hit', () => {
    const ids = evaluateAchievements({
      metrics: metrics(),
      totals,
      alreadyUnlocked: [],
      challengeStates: emptyChallengeStates(),
    });
    expect(ids).toContain('firstBlood');
    expect(ids).toContain('goldenTouch');
    expect(ids).toContain('bossSlayer');
  });

  it('does not unlock already unlocked achievements', () => {
    const ids = evaluateAchievements({
      metrics: metrics(),
      totals,
      alreadyUnlocked: ['firstBlood', 'goldenTouch'],
      challengeStates: emptyChallengeStates(),
    });
    expect(ids).not.toContain('firstBlood');
    expect(ids).not.toContain('goldenTouch');
  });

  it('requires specific run conditions', () => {
    const ids = evaluateAchievements({
      metrics: metrics({ mapId: 'mondbruch', weatherEvent: 'thunder', goldenInThunder: true, rank: 'SSS' }),
      totals: { ...totals, level: 10 },
      alreadyUnlocked: [],
      challengeStates: emptyChallengeStates(),
    });
    expect(ids).toContain('moonwalker');
    expect(ids).toContain('stormRider');
    expect(ids).toContain('sssRank');
    expect(ids).toContain('level10');
  });

  it('needs five chain stations for the chain master', () => {
    const short = evaluateAchievements({
      metrics: metrics({ chainMax: 4 }),
      totals,
      alreadyUnlocked: [],
      challengeStates: emptyChallengeStates(),
    });
    expect(short).not.toContain('chainMaster');
    const long = evaluateAchievements({
      metrics: metrics({ chainMax: 5 }),
      totals,
      alreadyUnlocked: [],
      challengeStates: emptyChallengeStates(),
    });
    expect(long).toContain('chainMaster');
  });
});
