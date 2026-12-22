import { describe, expect, it } from 'vitest';
import { CURRENT_SAVE_VERSION } from '../src/config/constants';
import { createEmptyRoundSummary, createDefaultSave, finalizeRound, insertHighscore, migrateSave, purchaseCosmetic } from '../src/core/save';
import type { HighscoreEntry, RoundSummary } from '../src/core/types';

describe('Savegame-Migration und Fortschritt', () => {
  it('erstellt ein vollständiges Standard-Save mit Version 3', () => {
    const save = createDefaultSave('de');
    expect(save.version).toBe(CURRENT_SAVE_VERSION);
    expect(save.settings.volumes.master).toBe(0.8);
    expect(save.settings.language).toBe('de');
    expect(save.profile.cosmetics).toContain('reticle.cross');
    expect(save.profile.stats.hitsByTarget.moorflatterer).toBe(0);
  });

  it('migriert flache v1-Daten auf das aktuelle Schema', () => {
    const legacy = {
      version: 1,
      settings: { volume: 0.4, quality: 'low' },
      progress: { xp: 123, coins: 50 },
      stats: { totalScore: 999, roundsPlayed: 2, totalHits: 7 },
      highscores: [{ score: 500, mode: 'blitz', map: 'sturmklippen', rank: 'B', accuracy: 0.7, maxCombo: 5 }],
    };
    const save = migrateSave(legacy, 'de');
    expect(save.version).toBe(3);
    expect(save.settings.volumes.master).toBe(0.4);
    expect(save.settings.quality).toBe('low');
    expect(save.profile.xp).toBe(123);
    expect(save.profile.feathers).toBe(50);
    expect(save.profile.stats.totalScore).toBe(999);
    expect(save.profile.stats.roundsPlayed).toBe(2);
    expect(save.profile.stats.totalHits).toBe(7);
    expect(save.profile.highscores).toHaveLength(1);
    expect(save.profile.highscores[0]?.modeId).toBe('blitz');
    expect(save.profile.highscores[0]?.mapId).toBe('sturmklippen');
    expect(save.profile.highscores[0]?.rank).toBe('B');
  });

  it('ergänzt fehlende Felder bei v2-Saves mit Defaults', () => {
    const v2 = {
      version: 2,
      settings: { language: 'en', volumes: { master: 0.3 }, hudTheme: 'brass', reticleColor: 'cyan' },
      profile: { xp: 400, feathers: 90, highscores: [], stats: { totalShots: 42 } },
    };
    const save = migrateSave(v2, 'de');
    expect(save.version).toBe(3);
    expect(save.settings.language).toBe('en');
    expect(save.settings.volumes.master).toBe(0.3);
    expect(save.settings.volumes.sfx).toBeCloseTo(0.86, 3);
    expect(save.settings.hudTheme).toBe('brass');
    expect(save.settings.reticleColor).toBe('cyan');
    expect(save.settings.screenShake).toBe(0.75);
    expect(save.profile.xp).toBe(400);
    expect(save.profile.stats.totalShots).toBe(42);
    expect(save.profile.dailyRecords).toEqual({});
    expect(save.profile.cosmetics).toContain('weapon.walnut');
  });

  it('klemmt ungültige Werte und repariert beschädigte Daten', () => {
    const broken = {
      version: 99,
      settings: {
        language: 'xx',
        volumes: { master: 9, music: -2, sfx: 'laut', ambient: 0.2 },
        quality: 'ultra',
        screenShake: 50,
        particleDensity: -4,
        reticleSize: 100,
        reticleColor: 'neon',
        hudTheme: 'gold',
        reticle: 'star',
      },
      profile: {
        xp: -50,
        feathers: 'viele',
        achievements: ['flawless20', 'erfunden', 42],
        highscores: [{ score: 10, modeId: 'tutorial', mapId: 'nebelmoor' }],
        discoveredObjects: { nebelmoor: ['flasche', 'gibtsnicht'], falsch: ['x'] },
        stats: { totalShots: -5, bestAccuracy: 5 },
      },
    };
    const save = migrateSave(broken, 'de');
    expect(save.settings.language).toBe('de');
    expect(save.settings.volumes.master).toBe(1);
    expect(save.settings.volumes.music).toBe(0);
    expect(save.settings.quality).toBe('high');
    expect(save.settings.screenShake).toBe(1);
    expect(save.settings.particleDensity).toBe(0.2);
    expect(save.settings.reticleSize).toBe(1.5);
    expect(save.settings.reticleColor).toBe('cream');
    expect(save.profile.xp).toBe(0);
    expect(save.profile.feathers).toBe(0);
    expect(save.profile.achievements).toEqual(['flawless20']);
    expect(save.profile.highscores).toHaveLength(0);
    expect(save.profile.discoveredObjects.nebelmoor).toEqual(['flasche']);
    expect(save.profile.stats.totalShots).toBe(0);
    expect(save.profile.stats.bestAccuracy).toBe(1);
  });

  it('liefert bei nicht-objektartigen Daten ein Standardsave', () => {
    const save = migrateSave('kaputt' as unknown, 'en');
    expect(save.settings.language).toBe('en');
    expect(save.version).toBe(CURRENT_SAVE_VERSION);
    expect(save.profile.stats.roundsPlayed).toBe(0);
  });

  it('aktualisiert Highscores, Daily-Record, XP und Achievements am Rundenende', () => {
    const save = createDefaultSave('de');
    const round: RoundSummary = {
      ...createEmptyRoundSummary(),
      modeId: 'classic',
      mapId: 'nebelmoor',
      seed: 123,
      score: 24000,
      shots: 40,
      hits: 35,
      misses: 5,
      accuracy: 35 / 40,
      perfectHits: 12,
      maxCombo: 16,
      bestHit: null,
      targetsHit: { moorflatterer: 20, goldschnabel: 2 },
      rank: 'S',
      durationMs: 120000,
      elapsedMs: 120000,
      flags: {
        ...createEmptyRoundSummary().flags,
        bestPerfectStreak: 5,
        quickSwarms: 1,
        goldDuringStorm: true,
        chainBest: 3,
        discoveredObjectIds: ['flasche'],
      },
    };
    const { save: next, result } = finalizeRound(save, round);
    expect(next.profile.highscores).toHaveLength(1);
    expect(next.profile.highscores[0]?.modeId).toBe('classic');
    expect(next.profile.highscores[0]?.score).toBe(24000);
    expect(next.profile.stats.totalScore).toBe(24000);
    expect(next.profile.stats.roundsPlayed).toBe(1);
    expect(next.profile.stats.hitsByTarget.goldschnabel).toBe(2);
    expect(next.profile.stats.bossesDefeated).toBe(0);
    expect(next.profile.discoveredObjects.nebelmoor).toEqual(['flasche']);
    expect(next.profile.xp).toBeGreaterThan(0);
    expect(next.profile.feathers).toBeGreaterThan(0);
    expect(result.newHighscore).toBe(true);
    expect(result.previousBest).toBeNull();
    expect(result.confetti).toBe(true);
    expect(result.xpGained).toBeGreaterThan(0);
    expect(next.profile.achievements).toContain('perfect5');
    expect(next.profile.achievements).toContain('swarm3');
    expect(next.profile.achievements).toContain('goldStorm');
    expect(next.profile.achievements).toContain('firstHunt');
  });

  it('verarbeitet Daily-Record und zweiten Lauf mit Bestwertvergleich', () => {
    const base = createDefaultSave('de');
    const dailyRound: RoundSummary = {
      ...createEmptyRoundSummary(),
      modeId: 'daily',
      mapId: 'sturmklippen',
      seed: 777,
      dailyKey: '2026-12-21',
      score: 10000,
      shots: 20,
      hits: 16,
      misses: 4,
      accuracy: 0.8,
      perfectHits: 4,
      maxCombo: 10,
      targetsHit: { moorflatterer: 10 },
      rank: 'B',
      durationMs: 120000,
      elapsedMs: 120000,
      flags: { ...createEmptyRoundSummary().flags, discoveredObjectIds: [] },
    };
    const first = finalizeRound(base, dailyRound);
    expect(first.save.profile.dailyRecords['2026-12-21']?.score).toBe(10000);
    expect(first.result.dailyBest).toBeNull();
    expect(first.result.newHighscore).toBe(true);
    const second = finalizeRound(first.save, { ...dailyRound, score: 15000 });
    expect(second.result.previousBest).toBe(10000);
    expect(second.result.newHighscore).toBe(true);
    expect(second.save.profile.dailyRecords['2026-12-21']?.score).toBe(15000);
    const third = finalizeRound(second.save, { ...dailyRound, score: 9000 });
    expect(third.result.newHighscore).toBe(false);
    expect(third.result.previousBest).toBe(15000);
    expect(third.save.profile.dailyRecords['2026-12-21']?.score).toBe(15000);
  });

  it('sortiert und begrenzt Highscores pro Modus und Karte', () => {
    const entries: HighscoreEntry[] = Array.from({ length: 12 }, (_, i) => ({
      score: 1000 + i * 100,
      accuracy: 0.5,
      maxCombo: i,
      rank: 'C',
      date: `2026-12-${String(i + 1).padStart(2, '0')}`,
      seed: i,
      modeId: 'classic',
      mapId: 'nebelmoor',
      hits: 10,
      perfectHits: 2,
    }));
    const outcome = insertHighscore(entries, {
      score: 5000,
      accuracy: 0.9,
      maxCombo: 20,
      rank: 'S',
      date: '2026-12-21',
      seed: 99,
      modeId: 'classic',
      mapId: 'nebelmoor',
      hits: 20,
      perfectHits: 8,
    });
    const classicEntries = outcome.entries.filter((e) => e.modeId === 'classic' && e.mapId === 'nebelmoor');
    expect(classicEntries).toHaveLength(10);
    expect(classicEntries[0]?.score).toBe(5000);
    expect(outcome.newRankPosition).toBe(1);
    expect(outcome.isNewRecord).toBe(true);
  });

  it('erlaubt Kosmetikkäufe nur mit genügend Federn', () => {
    const save = createDefaultSave('de');
    expect(purchaseCosmetic(save, 'reticle.dot', 70)).toBeNull();
    const rich = { ...save, profile: { ...save.profile, feathers: 100 } };
    const bought = purchaseCosmetic(rich, 'reticle.dot', 70);
    expect(bought?.profile.feathers).toBe(30);
    expect(bought?.profile.cosmetics).toContain('reticle.dot');
    expect(purchaseCosmetic(bought!, 'reticle.dot', 70)?.profile.feathers).toBe(30);
  });
});
