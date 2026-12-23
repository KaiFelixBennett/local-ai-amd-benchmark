import { describe, expect, it } from 'vitest';
import {
  SAVE_KEY,
  SAVE_VERSION,
  bestFor,
  defaultSave,
  exportSave,
  highscoreKey,
  importSave,
  loadSave,
  migrate,
  saveGame,
  submitScore,
  type SaveData,
} from '../src/core/savegame';
import type { StorageLike } from '../src/core/storage';
import type { RoundResult } from '../src/core/types';

function memStorage(
  initial: Record<string, string> = {},
): StorageLike & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

function result(
  score: number,
  mode: RoundResult['mode'] = 'classic',
  map: RoundResult['map'] = 'mistmoor',
): RoundResult {
  return {
    mode,
    map,
    score,
    hits: 10,
    misses: 2,
    shots: 12,
    perfectHits: 3,
    bestCombo: 4,
    bestHitValue: 100,
    bestHitTarget: 'moorflatter',
    avgReactionMs: 700,
    targetsHit: { moorflatter: 10 },
    eventBonuses: 0,
    rank: 'B',
    previousBest: 0,
    isRecord: false,
    durationSec: 120,
    bossesDefeated: 0,
    longestChain: 0,
    maxStreakNoMiss: 4,
    maxPerfectStreak: 3,
    swarmClears: 0,
    fastestSwarmClearSec: null,
    hiddenObjectsFound: 0,
    goldInStorm: false,
    xpGained: 0,
    coinsGained: 0,
    date: '2026-01-01',
  };
}

describe('Savegame', () => {
  it('liefert Default bei leerem Speicher', () => {
    const s = loadSave(memStorage());
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.settings.masterVolume).toBeGreaterThan(0);
    expect(s.progress.level).toBe(1);
    expect(s.progress.unlocked).toContain('cross_classic');
  });

  it('speichert und lädt vollständig', () => {
    const storage = memStorage();
    const save = defaultSave();
    save.settings.musicVolume = 0.25;
    save.progress.xp = 500;
    save.progress.level = 3;
    saveGame(storage, save);
    const loaded = loadSave(storage);
    expect(loaded.settings.musicVolume).toBe(0.25);
    expect(loaded.progress.level).toBe(3);
  });

  it('migriert v0 (unversioniert) mit flachen Feldern', () => {
    const legacy = {
      settings: { masterVolume: 0.5, locale: 'en' },
      stats: { totalHits: 42, bestScore: 1234 },
      progress: { xp: 120, level: 2 },
    };
    const s = migrate(legacy);
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.settings.masterVolume).toBe(0.5);
    expect(s.settings.locale).toBe('en');
    expect(s.stats.totalHits).toBe(42);
    expect(s.progress.level).toBe(2);
    expect(s.progress.unlocked).toContain('hud_amber');
    expect(s.achievements).toEqual({});
  });

  it('migriert v1 und schenkt Münzen für bestehenden Fortschritt', () => {
    const v1 = {
      version: 1,
      progress: { xp: 300, level: 3, unlocked: ['cross_classic'] },
      challenges: { ids: ['streak20'] },
    };
    const s = migrate(v1);
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.progress.coins).toBe(100);
    expect(s.progress.unlocked).toContain('cross_dot');
    expect(s.challenges.ids).toEqual(['streak20']);
  });

  it('füllt fehlende Felder auf und verwirft ungültige Werte', () => {
    const s = migrate({
      version: 99,
      settings: { masterVolume: 'laut', quality: 'ultra' },
      stats: { totalHits: -5 },
    });
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.settings.masterVolume).toBe(defaultSave().settings.masterVolume);
    expect(s.settings.quality).toBe('high');
    expect(s.stats.totalHits).toBe(-5);
    expect(s.daily).toEqual({ date: '', best: 0, seed: 0, attempts: 0 });
  });

  it('behandelt kaputtes JSON als Default', () => {
    const storage = memStorage({ [SAVE_KEY]: '{ nicht json' });
    expect(loadSave(storage).progress.level).toBe(1);
  });

  it('Highscores: Top 10 pro Modus+Karte, Rekord wird erkannt', () => {
    const save = defaultSave();
    for (let i = 0; i < 12; i++) submitScore(save, result(i * 100));
    const list = save.highscores[highscoreKey('classic', 'mistmoor')] ?? [];
    expect(list).toHaveLength(10);
    expect(list[0]?.score).toBe(1100);
    expect(bestFor(save, 'classic', 'mistmoor')).toBe(1100);
    expect(bestFor(save, 'zen', 'moonmarsh')).toBe(0);
    expect(submitScore(save, result(5000))).toBe(true);
    expect(submitScore(save, result(10))).toBe(false);
    expect(save.stats.bestScore).toBe(5000);
  });

  it('Daily-Rekord wird pro Datum geführt', () => {
    const save = defaultSave();
    submitScore(save, result(1000, 'daily', 'mistmoor'));
    submitScore(save, { ...result(700, 'daily', 'mistmoor'), date: '2026-01-02' });
    submitScore(save, { ...result(900, 'daily', 'mistmoor'), date: '2026-01-02' });
    expect(save.daily.date).toBe('2026-01-02');
    expect(save.daily.best).toBe(900);
    expect(save.daily.attempts).toBe(2);
  });

  it('Settings bleiben nach Reload erhalten (Roundtrip über Storage)', () => {
    const storage = memStorage();
    const save: SaveData = defaultSave();
    save.settings.reducedMotion = true;
    save.settings.bindings.reload = ['KeyF'];
    saveGame(storage, save);
    const loaded = loadSave(storage);
    expect(loaded.settings.reducedMotion).toBe(true);
    expect(loaded.settings.bindings.reload).toEqual(['KeyF']);
  });
});

describe('export/import', () => {
  it('exportiert und importiert einen Spielstand verlustfrei', () => {
    const initial: Record<string, string> = {};
    const storage = memStorage(initial);
    const save = loadSave(storage);
    save.progress.xp = 1234;
    save.stats.totalHits = 42;
    saveGame(storage, save);
    const json = exportSave(save);
    const imported = importSave(json);
    expect(imported).not.toBeNull();
    expect(imported?.progress.xp).toBe(1234);
    expect(imported?.stats.totalHits).toBe(42);
    expect(imported?.version).toBe(SAVE_VERSION);
  });

  it('lehnt ungültige Dateien ab', () => {
    expect(importSave('kein json')).toBeNull();
    expect(importSave('{"hallo": 1}')).toBeNull();
    expect(importSave('{"version": 2, "progress": {}}')).toBeNull();
  });
});
