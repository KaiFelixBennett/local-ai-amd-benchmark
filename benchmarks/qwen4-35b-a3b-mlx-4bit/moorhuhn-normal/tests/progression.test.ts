import { describe, expect, it } from 'vitest';
import { xpForLevel } from '../src/config/balance';
import { propsForMap } from '../src/config/props';
import {
  applyRound,
  computeHiddenCompleteMaps,
  hiddenPropCount,
  isCosmeticUnlocked,
  isMapUnlocked,
  isModeUnlocked,
  levelForXp,
  unlocksAtLevel,
} from '../src/systems/progression';
import type { RoundSummary } from '../src/systems/round';
import { defaultSave } from '../src/systems/save';

function makeSummary(overrides: Partial<RoundSummary> = {}): RoundSummary {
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

describe('levels', () => {
  it('xpForLevel follows the curve', () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(2)).toBe(200);
    expect(xpForLevel(3)).toBe(566);
    expect(xpForLevel(10)).toBe(5400);
  });

  it('levelForXp maps XP to levels with exact boundaries', () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(199)).toBe(1);
    expect(levelForXp(200)).toBe(2);
    expect(levelForXp(565)).toBe(2);
    expect(levelForXp(566)).toBe(3);
    expect(levelForXp(1_000_000_000)).toBe(50); // max level
  });
});

describe('applyRound', () => {
  it('applies a basic round: stats, highscore, XP and first-hunt achievement', () => {
    const save = defaultSave();
    const result = applyRound(save, makeSummary(), new Date('2026-06-01T12:00:00'));

    expect(save.stats.roundsPlayed).toBe(1);
    expect(save.stats.totalScore).toBe(10_000);
    expect(save.stats.bestScore).toBe(10_000);
    expect(save.highscores).toHaveLength(1);
    expect(save.highscores[0]?.score).toBe(10_000);

    // 10000 * 0.08 + B(50) = 850, plus achievement/challenge XP on top.
    expect(result.xpGained).toBeGreaterThanOrEqual(850);
    expect(result.newHighscore).toBe(true);
    expect(result.previousBest).toBe(0);
    expect(result.newAchievements).toContain('first_hunt');
    expect(save.progress.badges).toContain('achievement:first_hunt');
    expect(result.newLevel).toBeGreaterThanOrEqual(2);
    expect(save.progress.level).toBe(result.newLevel);
  });

  it('a lower second round is not a new highscore', () => {
    const save = defaultSave();
    applyRound(save, makeSummary({ score: 10_000 }));
    const result = applyRound(save, makeSummary({ score: 4_000, rank: 'C' }));
    expect(result.newHighscore).toBe(false);
    expect(result.previousBest).toBe(10_000);
    expect(save.highscores[0]?.score).toBe(10_000);
    expect(save.stats.bestScore).toBe(10_000);
  });

  it('tracks the daily streak across days', () => {
    const save = defaultSave();

    // Day 1: first daily → streak 1.
    let r = applyRound(
      save,
      makeSummary({ dailyKey: '2026-06-01', seed: 111 }),
      new Date('2026-06-01T12:00:00'),
    );
    expect(r.dailyStreak).toBe(1);
    expect(save.daily).toMatchObject({ key: '2026-06-01', played: 1 });

    // Same day replay: streak kept, played counter grows.
    r = applyRound(
      save,
      makeSummary({ dailyKey: '2026-06-01', seed: 111, score: 12_000 }),
      new Date('2026-06-01T18:00:00'),
    );
    expect(r.dailyStreak).toBe(1);
    expect(save.daily).toMatchObject({ key: '2026-06-01', played: 2, best: 12_000 });

    // Next day: streak 2.
    r = applyRound(
      save,
      makeSummary({ dailyKey: '2026-06-02', seed: 222 }),
      new Date('2026-06-02T12:00:00'),
    );
    expect(r.dailyStreak).toBe(2);
    expect(save.daily?.key).toBe('2026-06-02');

    // Two-day gap: streak resets to 1.
    r = applyRound(
      save,
      makeSummary({ dailyKey: '2026-06-05', seed: 555 }),
      new Date('2026-06-05T12:00:00'),
    );
    expect(r.dailyStreak).toBe(1);
  });

  it('completes the no-miss-20 challenge and awards its badge', () => {
    const save = defaultSave();
    const result = applyRound(save, makeSummary({ maxNoMissStreak: 20, misses: 0, hits: 20 }));
    expect(result.completedChallenges).toContain('no_miss_20');
    expect(save.challenges['no_miss_20']).toMatchObject({ progress: 20, completed: true });
    expect(save.progress.badges).toContain('challenge:no_miss_20');
  });

  it('unlocks the storm_rider achievement via a golden hit during a storm', () => {
    const save = defaultSave();
    const result = applyRound(save, makeSummary({ goldStormHits: 1 }));
    expect(result.newAchievements).toContain('storm_rider');
    expect(save.stats.stormGoldHits).toBe(1);
  });

  it('records boss defeats and secret chains', () => {
    const save = defaultSave();
    const result = applyRound(
      save,
      makeSummary({
        bossesDefeated: ['panzerhorst'],
        secretChains: ['nebelmoor'],
        mapId: 'nebelmoor',
      }),
    );
    expect(result.newAchievements).toContain('boss_panzerhorst');
    expect(result.newAchievements).toContain('secret_moor');
    expect(save.stats.bossesDefeated['panzerhorst']).toBe(1);
    expect(save.stats.secretsFound).toContain('nebelmoor');
  });

  it('merges per-target hit counts across rounds', () => {
    const save = defaultSave();
    applyRound(save, makeSummary({ targetsHit: { moorflatterer: 10 } }));
    applyRound(save, makeSummary({ targetsHit: { moorflatterer: 5, schnellfeder: 2 } }));
    expect(save.stats.targetsHit['moorflatterer']).toBe(15);
    expect(save.stats.targetsHit['schnellfeder']).toBe(2);
  });
});

describe('hidden props', () => {
  it('computes hidden-complete maps', () => {
    const hidden = propsForMap('nebelmoor')
      .filter((p) => p.hidden)
      .map((p) => p.id);
    expect(hidden.length).toBeGreaterThan(0);
    expect(hiddenPropCount('nebelmoor')).toBe(hidden.length);

    expect(computeHiddenCompleteMaps('nebelmoor', new Set())).toEqual([]);
    expect(computeHiddenCompleteMaps('nebelmoor', new Set([hidden[0]!]))).toEqual([]);
    expect(computeHiddenCompleteMaps('nebelmoor', new Set(hidden))).toEqual(['nebelmoor']);
  });
});

describe('unlock rules', () => {
  it('gates maps and modes by level', () => {
    expect(isMapUnlocked('nebelmoor', 1)).toBe(true);
    expect(isMapUnlocked('sturmklippen', 2)).toBe(false);
    expect(isMapUnlocked('sturmklippen', 3)).toBe(true);
    expect(isModeUnlocked('classic', 1)).toBe(true);
    expect(isModeUnlocked('precision', 3)).toBe(false);
    expect(isModeUnlocked('precision', 4)).toBe(true);
  });

  it('gates cosmetics by level or achievement', () => {
    const none = defaultSave().achievements;
    expect(isCosmeticUnlocked('crosshair', 'classic', 1, none)).toBe(true);
    expect(isCosmeticUnlocked('crosshair', 'skull', 1, none)).toBe(false);
    expect(isCosmeticUnlocked('crosshair', 'skull', 1, {
      rank_sss: { unlocked: true, unlockedAt: null },
    })).toBe(true);
    expect(isCosmeticUnlocked('crosshair', 'skull', 10, none)).toBe(true);
    expect(isCosmeticUnlocked('crosshair', 'does_not_exist', 99, none)).toBe(false);
  });

  it('reports exactly what unlocks between two levels', () => {
    const u = unlocksAtLevel(1, 3, {});
    expect(u.maps).toEqual(['sturmklippen']);
    expect(u.modes).toEqual(['blitz', 'zen']);
    expect(u.cosmetics).toContain('crosshair:feather');
    expect(u.cosmetics).toContain('weaponSkin:moorland');
    expect(u.cosmetics).not.toContain('crosshair:cross'); // level 5
  });
});