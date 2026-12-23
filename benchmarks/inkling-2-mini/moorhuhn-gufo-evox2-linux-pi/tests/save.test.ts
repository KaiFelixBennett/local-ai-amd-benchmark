import { describe, it, expect } from 'vitest';
import { emptySave, emptyStats, migrateSave, loadSave, serializeSave, languageFromBrowser, resolveLanguage, SAVE_VERSION } from '../src/core/save';

describe('save', () => {
  it('emptySave has sane defaults', () => {
    const s = emptySave();
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.stats.runs).toBe(0);
    expect(s.achievements).toEqual({});
    expect(s.tutorialDone).toBe(false);
  });

  it('emptyStats has zeroed counters', () => {
    const st = emptyStats();
    expect(st.runs).toBe(0);
    expect(st.kills).toBe(0);
    expect(st.level).toBe(1);
    expect(st.totalXp).toBe(0);
  });

  it('migrateSave fills missing fields for v1 payloads', () => {
    const old = {
      version: 1,
      stats: { runs: 3, shots: 100, hits: 50, kills: 10, totalXp: 500, level: 2 },
      modeBest: { classic: { score: 1200, rank: 'C', map: 'moor', date: '2026-12-01' } },
      achievements: { fast: true },
      tutorialDone: true,
    };
    const migrated = migrateSave(old as Record<string, unknown>);
    expect(migrated.version).toBe(SAVE_VERSION);
    expect(migrated.stats.runs).toBe(3);
    expect(migrated.modeBest.classic?.score).toBe(1200);
    expect(migrated.achievements.fast).toBe(true);
    expect(migrated.achievements.gold).toBeUndefined(); // default preserved
    expect(migrated.tutorialDone).toBe(true);
  });

  it('migrateSave survives completely broken payloads', () => {
    const migrated = migrateSave({});
    expect(migrated.version).toBe(SAVE_VERSION);
    expect(migrated.stats.runs).toBe(0);
  });

  it('loadSave returns empty save on invalid input', () => {
    expect(loadSave(null).version).toBe(SAVE_VERSION);
    expect(loadSave('{not json').version).toBe(SAVE_VERSION);
    expect(loadSave('{"version":99}').version).toBe(SAVE_VERSION);
  });

  it('loadSave parses valid payloads', () => {
    const save = emptySave();
    save.stats.runs = 5;
    const raw = serializeSave(save);
    const loaded = loadSave(raw);
    expect(loaded.stats.runs).toBe(5);
  });

  it('serializeSave produces valid JSON round-trip', () => {
    const save = emptySave();
    save.stats.kills = 42;
    const parsed = JSON.parse(serializeSave(save));
    expect(parsed.stats.kills).toBe(42);
  });

  it('languageFromBrowser detects German vs others', () => {
    expect(languageFromBrowser('de-DE')).toBe('de');
    expect(languageFromBrowser('de-AT')).toBe('de');
    expect(languageFromBrowser('en-US')).toBe('en');
    expect(languageFromBrowser('fr-FR')).toBe('de'); // default German fallback for non-English
  });

  it('resolveLanguage honors explicit setting over browser', () => {
    expect(resolveLanguage('de', 'en')).toBe('de');
    expect(resolveLanguage('en', 'de')).toBe('en');
    expect(resolveLanguage('auto', 'de-DE')).toBe('de');
    expect(resolveLanguage('auto', 'en-GB')).toBe('en');
  });
});
