import { describe, expect, it } from 'vitest';
import {
  CURRENT_SAVE_VERSION,
  createDefaultSave,
  loadSave,
  migrateRawJson,
  migrateSave,
  persistSave,
  type StorageLike,
} from '../src/core/save';

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  };
}

describe('savegame and migration', () => {
  it('creates a complete versioned default save', () => {
    const save = createDefaultSave();
    expect(save.version).toBe(CURRENT_SAVE_VERSION);
    expect(save.profile.unlockedMaps).toEqual(['nebelmoor', 'sturmklippen', 'mondbruch']);
    expect(save.profile.unlockedModes).toHaveLength(6);
    expect(Object.keys(save.challenges).length).toBeGreaterThanOrEqual(8);
    expect(save.highScores).toEqual([]);
  });

  it('persists and reloads through a storage adapter', () => {
    const storage = memoryStorage();
    const save = createDefaultSave();
    save.profile.xp = 333;
    save.profile.level = 3;
    save.settings.musicVolume = 0.25;
    expect(persistSave(storage, save)).toBe(true);
    const loaded = loadSave(storage);
    expect(loaded.profile.xp).toBe(333);
    expect(loaded.profile.level).toBe(3);
    expect(loaded.settings.musicVolume).toBe(0.25);
  });

  it('migrates legacy v1 flat fields and settings forward', () => {
    const migrated = migrateSave({
      version: 1,
      bestScore: 4321,
      xp: 400,
      feathers: 50,
      settings: { masterVolume: 2, quality: 'low', musicVolume: 0.2 },
      highscores: [100, 200, 300],
    });
    expect(migrated.version).toBe(CURRENT_SAVE_VERSION);
    expect(migrated.stats.bestScore).toBe(4321);
    expect(migrated.profile.xp).toBe(400);
    expect(migrated.profile.feathers).toBe(50);
    expect(migrated.settings.masterVolume).toBe(1);
    expect(migrated.settings.quality).toBe('low');
    expect(migrated.settings.musicVolume).toBe(0.2);
    expect(migrated.highScores).toHaveLength(3);
    expect(migrated.highScores[0]?.score).toBe(100);
    expect(migrated.profile.level).toBeGreaterThan(1);
  });

  it('migrates partial v2 profile/stats/challenges and sanitizes', () => {
    const migrated = migrateSave({
      version: 2,
      profile: {
        xp: 200,
        feathers: 12,
        unlockedMaps: ['nebelmoor', 'mondbruch'],
        selectedMap: 'daemmerwald',
      },
      stats: { rounds: 4, bestScore: 9000, bestAccuracy: 3, mapsPlayed: ['nebelmoor', 'bogus'] },
      challenges: { hits_no_miss_20: { progress: 99, completed: false } },
      achievements: ['first_round', 42],
    });
    expect(migrated.profile.unlockedMaps).toContain('nebelmoor');
    expect(migrated.profile.unlockedMaps).toContain('mondbruch');
    expect(migrated.profile.selectedMap).toBe('nebelmoor');
    expect(migrated.stats.bestAccuracy).toBe(1);
    expect(migrated.stats.mapsPlayed).toEqual(['nebelmoor']);
    expect(migrated.challenges.hits_no_miss_20?.progress).toBe(20);
    expect(migrated.achievements).toEqual(['first_round']);
  });

  it('corrupt or missing payloads fall back to defaults', () => {
    const def = createDefaultSave();
    expect(migrateRawJson('{not json')).toEqual(def);
    expect(migrateSave(null)).toEqual(def);
    expect(migrateSave('garbage')).toEqual(def);
    expect(loadSave(null)).toEqual(def);
  });
});
