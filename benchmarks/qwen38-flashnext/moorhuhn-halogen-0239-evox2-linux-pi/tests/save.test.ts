import { describe, it, expect } from 'vitest';
import { migrateSave, SAVE_VERSION, DEFAULT_SETTINGS } from '../src/logic/save';

describe('save migration', () => {
  it('returns defaults for empty input', () => {
    const s = migrateSave(null);
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.settings.masterVolume).toBe(DEFAULT_SETTINGS.masterVolume);
    expect(s.progress.xp).toBe(0);
  });

  it('migrates v1 (flat highscores + volume) to v3', () => {
    const v1 = {
      version: 1,
      settings: { volume: 0.5, language: 'de' },
      highscores: [5000, 4000, 3000],
    };
    const s = migrateSave(v1);
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.settings.masterVolume).toBeCloseTo(0.5);
    const hs = s.highscores['classic'];
    expect(hs?.[0]?.score).toBe(5000);
    expect(hs?.[2]?.score).toBe(3000);
  });

  it('migrates v2 (nested settings.xp) to v3', () => {
    const v2 = { version: 2, settings: { volume: 0.8 }, progress: { xp: 250 } };
    const s = migrateSave(v2);
    expect(s.progress.xp).toBe(250);
  });

  it('keeps v3 data on round-trip', () => {
    const v3 = {
      version: 3,
      settings: {
        masterVolume: 0.42,
        language: 'en',
        keys: { reload: 'KeyT', pause: 'Escape', swapMouseButton: true },
      },
      progress: {
        xp: 99,
        feathers: 40,
        unlockedMaps: ['nebelfenn', 'mondbbruch'],
        unlockedModes: ['classic', 'zen'],
      },
      highscores: {
        classic: [
          {
            score: 1234,
            date: '2025-01-01',
            mode: 'classic',
            map: 'nebelfenn',
            rank: 'A',
            accuracy: 0.8,
          },
        ],
      },
    };
    const s = migrateSave(v3);
    expect(s.settings.masterVolume).toBe(0.42);
    expect(s.settings.language).toBe('en');
    expect(s.settings.keys.reload).toBe('KeyT');
    expect(s.progress.unlockedMaps).toContain('mondbbruch');
    expect(s.highscores['classic']?.[0]?.score).toBe(1234);
  });

  it('survives garbage input', () => {
    expect(() => migrateSave({ version: 99, settings: 'nonsense' })).not.toThrow();
    expect(() => migrateSave('hello')).not.toThrow();
    expect(() => migrateSave(undefined)).not.toThrow();
  });
});
