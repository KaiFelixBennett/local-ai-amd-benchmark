import { describe, expect, it } from 'vitest';
import { computeRoundRank, roundXp, type RoundSummary } from '../src/systems/round';

function summary(overrides: Partial<RoundSummary> = {}): RoundSummary {
  return {
    modeId: 'classic',
    mapId: 'nebelmoor',
    seed: 12345,
    dailyKey: null,
    score: 10_000,
    shots: 20,
    hits: 16,
    misses: 4,
    accuracy: 0.8,
    perfectHits: 2,
    maxPerfectStreak: 2,
    maxCombo: 8,
    maxNoMissStreak: 5,
    bestShot: { points: 800, targetId: 'goldschnabel' },
    avgReactionMs: 900,
    targetsHit: { moorflatterer: 10, goldschnabel: 1 },
    eventBonuses: 0,
    chainsTriggered: 0,
    chainStagesMax: 0,
    secretChains: [],
    bossesDefeated: [],
    bossNoMissKills: 0,
    durationMs: 120_000,
    timeLeftMs: 0,
    rank: 'B',
    hiddenFound: [],
    hiddenCompleteMaps: [],
    decoyHits: 0,
    swarmBonuses: 0,
    swarmFastKills: 0,
    trickshots: 0,
    longshots: 0,
    goldHits: 1,
    goldStormHits: 0,
    featherstormSurvived: false,
    eventActiveAtEnd: null,
    patienceFrac: null,
    ...overrides,
  };
}

describe('round summary helpers', () => {
  it('computeRoundRank uses the mode thresholds', () => {
    expect(computeRoundRank(summary({ score: 3999 }))).toBe('D');
    expect(computeRoundRank(summary({ score: 4000 }))).toBe('C');
    expect(computeRoundRank(summary({ score: 25_000 }))).toBe('S');
    expect(computeRoundRank(summary({ score: 45_000 }))).toBe('SSS');
    // Endless has higher thresholds than classic.
    expect(computeRoundRank(summary({ modeId: 'endless', score: 25_000 }))).toBe('B');
  });

  it('roundXp = score * factor + rank bonus', () => {
    expect(roundXp(10_000, 'A', 0.08, 90)).toBe(890);
    expect(roundXp(0, 'D', 0.08, 10)).toBe(10);
    expect(roundXp(50_000, 'SSS', 0.08, 400)).toBe(4400);
  });

  it('the summary helper produces a fully valid object', () => {
    const s = summary();
    expect(s.shots).toBe(s.hits + s.misses);
    expect(s.rank).toBe('B');
  });
});

export { summary };