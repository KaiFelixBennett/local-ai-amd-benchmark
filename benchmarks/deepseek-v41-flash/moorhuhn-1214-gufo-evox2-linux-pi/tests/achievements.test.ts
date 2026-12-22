import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, evaluateAchievements } from '../src/config/achievements';
import { MAP_CONFIGS } from '../src/config/maps';
import { createDefaultProfile, createDefaultStats, createEmptyRoundSummary } from '../src/core/save';
import type { AchievementContext } from '../src/config/achievements';
import type { RoundSummary } from '../src/core/types';

function roundWith(flags: Partial<RoundSummary['flags']>, extra: Partial<RoundSummary> = {}): RoundSummary {
  const base = createEmptyRoundSummary();
  return { ...base, ...extra, flags: { ...base.flags, ...flags } };
}

function contextWith(round?: RoundSummary, extraStats: Partial<AchievementContext['lifetime']> = {}, profile = createDefaultProfile(), level = 1): AchievementContext {
  const lifetime = { ...createDefaultStats(), ...extraStats };
  return { round, lifetime, profile: { discoveredObjects: profile.discoveredObjects, stats: lifetime }, level };
}

describe('Achievements & Challenge-Bedingungen', () => {
  it('vergibt Herausforderungen für Rundenleistungen', () => {
    const round = roundWith(
      {
        longestFlawless: 20,
        bestPerfectStreak: 5,
        quickSwarms: 1,
        bossFlawlessDefeats: 1,
        goldDuringStorm: true,
        chainBest: 5,
        chainsTriggered: 1,
        discoveredObjectIds: [],
      },
      { shots: 25, hits: 22, misses: 3, accuracy: 0.88 },
    );
    const result = evaluateAchievements([], contextWith(round));
    expect(result.newlyUnlocked).toEqual(
      expect.arrayContaining(['flawless20', 'perfect5', 'swarm3', 'bossFlawless', 'goldStorm', 'chain5', 'accuracy80']),
    );
    expect(result.progress.flawless20).toBe(20);
    expect(result.progress.perfect5).toBe(5);
    expect(result.progress.chain5).toBe(5);
  });

  it('prüft die 20-Treffer-Fehlerfreiheit und 5er-Perfect-Serie gegen die Grenze', () => {
    const shortRound = roundWith({ longestFlawless: 19, bestPerfectStreak: 4 });
    const result = evaluateAchievements([], contextWith(shortRound));
    expect(result.newlyUnlocked).not.toContain('flawless20');
    expect(result.newlyUnlocked).not.toContain('perfect5');
    expect(result.progress.flawless20).toBe(19);
    expect(result.progress.bestPerfectStreak ?? result.progress.perfect5).toBe(4);
  });

  it('verlangt für Scharfschütze mindestens 20 Schüsse und 80 % Quote', () => {
    const tooFew = roundWith({}, { shots: 15, hits: 14, misses: 1, accuracy: 14 / 15 });
    expect(evaluateAchievements([], contextWith(tooFew)).newlyUnlocked).not.toContain('accuracy80');
    const lowAccuracy = roundWith({}, { shots: 40, hits: 28, misses: 12, accuracy: 0.7 });
    expect(evaluateAchievements([], contextWith(lowAccuracy)).newlyUnlocked).not.toContain('accuracy80');
    const pass = roundWith({}, { shots: 40, hits: 32, misses: 8, accuracy: 0.8 });
    expect(evaluateAchievements([], contextWith(pass)).newlyUnlocked).toContain('accuracy80');
  });

  it('prüft versteckte Objekte einer Karte für Alles-Gefundene', () => {
    const profile = createDefaultProfile();
    const hiddenIds = MAP_CONFIGS.nebelmoor.objects.filter((o) => o.hidden).map((o) => o.id);
    expect(hiddenIds.length).toBeGreaterThan(0);
    profile.discoveredObjects = { nebelmoor: hiddenIds.slice(0, -1) };
    expect(evaluateAchievements([], contextWith(undefined, {}, profile)).newlyUnlocked).not.toContain('allHidden');
    profile.discoveredObjects = { nebelmoor: hiddenIds };
    expect(evaluateAchievements([], contextWith(undefined, {}, profile)).newlyUnlocked).toContain('allHidden');
  });

  it('wertet Gold im Gewitter und Kettenreaktion auch lebenslang', () => {
    const lifetimeResult = evaluateAchievements(
      [],
      contextWith(undefined, { goldDuringStorm: 1, bestChain: 5, chainsTriggered: 5 }),
    );
    expect(lifetimeResult.newlyUnlocked).toContain('goldStorm');
    expect(lifetimeResult.newlyUnlocked).toContain('chain5');
    expect(lifetimeResult.newlyUnlocked).toContain('environmentAll');
  });

  it('schaltet langfristige Erfolge über Lebenszeitstatistiken frei', () => {
    const result = evaluateAchievements(
      [],
      contextWith(undefined, {
        roundsPlayed: 1,
        totalPerfectHits: 50,
        bestCombo: 30,
        bossesDefeated: 3,
        swarmsCleared: 10,
        dailyRounds: 1,
        totalScore: 100000,
        roundsByMap: { nebelmoor: 1, sturmklippen: 1, mondbruch: 1 },
      }, createDefaultProfile(), 5),
    );
    expect(result.newlyUnlocked).toEqual(
      expect.arrayContaining([
        'firstHunt',
        'level5',
        'allMaps',
        'perfect50',
        'combo30',
        'bossSlayer',
        'swarmHunter',
        'dailyPlayer',
        'score100k',
      ]),
    );
  });

  it('meldet bereits freigeschaltete Erfolge nicht erneut', () => {
    const ctx = contextWith(roundWith({ longestFlawless: 20 }));
    const first = evaluateAchievements([], ctx);
    expect(first.newlyUnlocked).toContain('flawless20');
    const second = evaluateAchievements(first.newlyUnlocked, ctx);
    expect(second.newlyUnlocked).not.toContain('flawless20');
    expect(second.completed).toContain('flawless20');
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(20);
  });
});
