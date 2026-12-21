import { describe, expect, it } from 'vitest';
import { emptyFlags, type RoundSummary } from '../src/game/systems/summary';
import {
  ACHIEVEMENTS,
  evaluateAchievements,
  isConditionMet,
  type AchievementContext,
} from '../src/progression/achievements';
import { xpForLevel } from '../src/progression/levels';
import { defaultProfile, defaultStats } from '../src/save/schema';
import { makeSummary } from './helpers/fixtures';

function ctx(o: Partial<AchievementContext> = {}): AchievementContext {
  return { summary: makeSummary(), stats: defaultStats(), profile: defaultProfile(), ...o };
}

const ids = (c: AchievementContext): string[] => evaluateAchievements(c).map((a) => a.id);
const withFlag = (flag: keyof RoundSummary['flags']): RoundSummary =>
  makeSummary({ flags: { ...emptyFlags(), [flag]: true } });

describe('achievement definitions', () => {
  it('have unique ids', () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
  });

  it('nothing is unlocked by an empty summary and fresh profile', () => {
    expect(ids(ctx())).toEqual([]);
    expect(ids(ctx({ summary: null }))).toEqual([]);
  });
});

describe('round metric achievements', () => {
  it('score thresholds are inclusive', () => {
    expect(ids(ctx({ summary: makeSummary({ score: 9999 }) }))).not.toContain('score10k');
    const got = ids(ctx({ summary: makeSummary({ score: 10000 }) }));
    expect(got).toContain('score10k');
    expect(got).not.toContain('score25k');
    expect(ids(ctx({ summary: makeSummary({ score: 25000 }) }))).toEqual(
      expect.arrayContaining(['score10k', 'score25k']),
    );
  });

  it('respects minShots for accuracy', () => {
    expect(ids(ctx({ summary: makeSummary({ accuracy: 0.95, shots: 29 }) }))).not.toContain('accuracy80');
    expect(ids(ctx({ summary: makeSummary({ accuracy: 0.8, shots: 30 }) }))).toContain('accuracy80');
    expect(ids(ctx({ summary: makeSummary({ accuracy: 0.79, shots: 100 }) }))).not.toContain('accuracy80');
  });

  it('streak, combo and chain station metrics', () => {
    const got = ids(
      ctx({
        summary: makeSummary({ bestStreak: 20, bestPerfectStreak: 5, bestCombo: 40, maxChainStations: 5 }),
      }),
    );
    expect(got).toEqual(expect.arrayContaining(['sharpEye', 'perfectFive', 'comboKing', 'chainFive']));
    const low = ids(
      ctx({
        summary: makeSummary({ bestStreak: 19, bestPerfectStreak: 4, bestCombo: 39, maxChainStations: 4 }),
      }),
    );
    expect(low).toEqual([]);
  });

  it('round conditions need a summary', () => {
    const def = ACHIEVEMENTS.find((a) => a.id === 'score10k')!;
    expect(isConditionMet(def.condition, ctx({ summary: null }))).toBe(false);
  });
});

describe('flag achievements', () => {
  const cases: [keyof RoundSummary['flags'], string][] = [
    ['swarmCleared', 'swarmSweeper'],
    ['bossNoMiss', 'bossNoMiss'],
    ['goldInStorm', 'stormGold'],
    ['tricksterHit', 'pranked'],
    ['flawless', 'flawless'],
    ['trickshot', 'trickster'],
    ['eclipseBoss', 'eclipse'],
    ['allHiddenFound', 'bottleMap'],
    ['lastShellBalloon', 'lastShell'],
  ];
  for (const [flag, id] of cases) {
    it(`${flag} unlocks ${id}`, () => {
      expect(ids(ctx({ summary: withFlag(flag) }))).toEqual([id]);
    });
  }
});

describe('lifetime, level and profile achievements', () => {
  it('stat thresholds', () => {
    const stats = { ...defaultStats(), roundsPlayed: 1 };
    expect(ids(ctx({ stats }))).toEqual(['firstHunt']);
    const many = { ...defaultStats(), roundsPlayed: 25, hits: 1000, envHits: 150, goldHits: 25 };
    expect(ids(ctx({ stats: many }))).toEqual(
      expect.arrayContaining(['firstHunt', 'veteran', 'thousandHits', 'environmentalist', 'goldDigger']),
    );
    const almost = { ...defaultStats(), roundsPlayed: 24, hits: 999, envHits: 149, goldHits: 24 };
    expect(ids(ctx({ stats: almost }))).toEqual(['firstHunt']);
  });

  it('level achievements use levelFromXp', () => {
    let xpForLevel5 = 0;
    for (let l = 1; l < 5; l++) xpForLevel5 += xpForLevel(l);
    expect(ids(ctx({ profile: { ...defaultProfile(), xp: xpForLevel5 - 1 } }))).toEqual([]);
    expect(ids(ctx({ profile: { ...defaultProfile(), xp: xpForLevel5 } }))).toEqual(['level5']);
    expect(ids(ctx({ profile: { ...defaultProfile(), xp: 1e7 } }))).toEqual(
      expect.arrayContaining(['level5', 'level15']),
    );
  });

  it('rank achievements follow rank ordering', () => {
    expect(ids(ctx({ summary: makeSummary({ rank: 'A' }) }))).toEqual([]);
    expect(ids(ctx({ summary: makeSummary({ rank: 'S' }) }))).toEqual(['rankS']);
    expect(ids(ctx({ summary: makeSummary({ rank: 'SS' }) }))).toEqual(['rankS']);
    expect(ids(ctx({ summary: makeSummary({ rank: 'SSS' }) })).sort()).toEqual(['rankS', 'rankSSS']);
  });

  it('boss hunter needs three distinct bosses with count > 0', () => {
    const two = { ...defaultStats(), bossesDefeated: { eisenbart: 7, loopington: 1 } };
    expect(ids(ctx({ stats: two }))).not.toContain('bossHunter');
    const zero = { ...defaultStats(), bossesDefeated: { eisenbart: 7, loopington: 1, mondmaske: 0 } };
    expect(ids(ctx({ stats: zero }))).not.toContain('bossHunter');
    const three = { ...defaultStats(), bossesDefeated: { eisenbart: 1, loopington: 1, mondmaske: 1 } };
    expect(ids(ctx({ stats: three }))).toContain('bossHunter');
  });

  it('naturalist counts distinct species excluding the balloon', () => {
    const species = [
      'moorflatterer',
      'schnellfeder',
      'korkenzieher',
      'panzerpelz',
      'goldschnabel',
      'nebelfluesterer',
      'taeuscher',
      'schwarmvogel',
      'kurvensegler',
      'sturmvogel',
      'schilfhuepfer',
      'klippenmoewe',
      'irrlichteule',
    ];
    const twelve: Record<string, number> = Object.fromEntries(species.slice(0, 12).map((s) => [s, 3]));
    expect(
      ids(ctx({ stats: { ...defaultStats(), targetsByType: { ...twelve, bonusballon: 9 } } })),
    ).not.toContain('naturalist');
    const all: Record<string, number> = Object.fromEntries(species.map((s) => [s, 1]));
    expect(ids(ctx({ stats: { ...defaultStats(), targetsByType: all } }))).toContain('naturalist');
  });

  it('chain achievements require a completed chain', () => {
    expect(ids(ctx({ stats: { ...defaultStats(), chainsCompleted: { bellChain: 0 } } }))).toEqual([]);
    expect(
      ids(ctx({ stats: { ...defaultStats(), chainsCompleted: { bellChain: 1, stormChain: 2 } } })).sort(),
    ).toEqual(['bellRinger', 'stormSignal']);
  });

  it('secrets and hidden bottles on all maps', () => {
    expect(ids(ctx({ profile: { ...defaultProfile(), secrets: ['a', 'b'] } }))).toEqual([]);
    expect(ids(ctx({ profile: { ...defaultProfile(), secrets: ['a', 'b', 'c'] } }))).toEqual([
      'secretKeeper',
    ]);
    const partial = { nebelmoor: ['1', '2', '3'], sturmklippen: ['1', '2', '3'], mondbruch: ['1', '2'] };
    expect(ids(ctx({ profile: { ...defaultProfile(), hiddenFound: partial } }))).toEqual([]);
    const full = { ...partial, mondbruch: ['1', '2', '3'] };
    expect(ids(ctx({ profile: { ...defaultProfile(), hiddenFound: full } }))).toEqual(['bottleCollector']);
  });

  it('does not return achievements that are already unlocked', () => {
    const stats = { ...defaultStats(), roundsPlayed: 30 };
    const summary = makeSummary({ score: 30000, rank: 'SSS' });
    const all = ids(ctx({ stats, summary }));
    expect(all).toEqual(
      expect.arrayContaining(['firstHunt', 'veteran', 'score10k', 'score25k', 'rankS', 'rankSSS']),
    );
    const profile = { ...defaultProfile(), achievements: { firstHunt: 1, score25k: 2, rankS: 0 } };
    const rest = ids(ctx({ stats, summary, profile }));
    expect(rest).not.toContain('firstHunt');
    expect(rest).not.toContain('score25k');
    expect(rest).not.toContain('rankS');
    expect(rest).toEqual(expect.arrayContaining(['veteran', 'score10k', 'rankSSS']));
  });
});
