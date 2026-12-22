import { describe, it, expect } from 'vitest';
import { evaluateCondition, type EvalSnapshot } from '../src/logic/achievements';

function snap(over: Partial<EvalSnapshot>): EvalSnapshot {
  return {
    stats: {
      score: 0,
      hits: 0,
      misses: 0,
      shots: 0,
      accuracy: 0,
      perfectHits: 0,
      bestCombo: 0,
      bestShot: { typeId: 'moorflatterer', score: 0 },
      avgReactionMs: 0,
      hitsPerType: {},
      eventBonuses: 0,
      chainsCompleted: 0,
      bossesDefeated: 0,
      trickshots: 0,
      multikills: 0,
      timeInPhaseSec: {},
    },
    challengeProgress: {},
    hiddenObjectsFoundOnMap: 0,
    hiddenObjectsTotalOnMap: 4,
    chainsCompletedTotal: 0,
    bossesDefeatedTotal: 0,
    totalScore: 0,
    totalKills: 0,
    eventActiveDuringGold: null,
    ...over,
  };
}

describe('achievements', () => {
  it('hitsWithoutMiss via progress snapshot', () => {
    expect(
      evaluateCondition(
        { type: 'hitsWithoutMiss', value: 20 },
        snap({ challengeProgress: { bestStreakThisRound: 21 } }),
      ),
    ).toBe(true);
    expect(
      evaluateCondition(
        { type: 'hitsWithoutMiss', value: 20 },
        snap({ challengeProgress: { bestStreakThisRound: 19 } }),
      ),
    ).toBe(false);
  });

  it('perfect streak', () => {
    expect(
      evaluateCondition(
        { type: 'perfectStreak', value: 5 },
        snap({ stats: { ...snap({}).stats, perfectHits: 5 } }),
      ),
    ).toBe(true);
    expect(
      evaluateCondition(
        { type: 'perfectStreak', value: 5 },
        snap({ stats: { ...snap({}).stats, perfectHits: 4 } }),
      ),
    ).toBe(false);
  });

  it('accuracy requires 10 shots', () => {
    const s = snap({ stats: { ...snap({}).stats, accuracy: 0.9, shots: 9, hits: 8 } });
    expect(evaluateCondition({ type: 'roundAccuracy', value: 0.8 }, s)).toBe(false);
    s.stats.shots = 10;
    expect(evaluateCondition({ type: 'roundAccuracy', value: 0.8 }, s)).toBe(true);
  });

  it('gold during event', () => {
    expect(
      evaluateCondition(
        { type: 'goldDuringEvent', value: 1, arg: 'thunderstorm' },
        snap({ eventActiveDuringGold: 'thunderstorm' }),
      ),
    ).toBe(true);
    expect(
      evaluateCondition(
        { type: 'goldDuringEvent', value: 1, arg: 'thunderstorm' },
        snap({ eventActiveDuringGold: 'fogBank' }),
      ),
    ).toBe(false);
  });

  it('boss and chain counters', () => {
    expect(
      evaluateCondition({ type: 'bossWithoutMiss', value: 1 }, snap({ bossesDefeatedTotal: 1 })),
    ).toBe(true);
    expect(
      evaluateCondition({ type: 'chainStations', value: 5 }, snap({ chainsCompletedTotal: 5 })),
    ).toBe(true);
  });

  it('hidden objects capped by map total', () => {
    expect(
      evaluateCondition(
        { type: 'findHiddenObjects', value: 4 },
        snap({ hiddenObjectsFoundOnMap: 4 }),
      ),
    ).toBe(true);
    // If the map only has 2 hidden objects, value 4 is unreachable via the capping logic in UI,
    // but the pure evaluator still honors explicit found counts >= min(value,total).
    expect(
      evaluateCondition(
        { type: 'findHiddenObjects', value: 4 },
        snap({ hiddenObjectsFoundOnMap: 3, hiddenObjectsTotalOnMap: 3 }),
      ),
    ).toBe(true);
  });
});
