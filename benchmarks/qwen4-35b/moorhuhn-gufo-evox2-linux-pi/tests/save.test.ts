import { describe, expect, it } from 'vitest';
import { defaultSave, migrateSave, SAVE_VERSION } from '../src/save/schema';
import { SaveManager, type StorageLike } from '../src/save/storage';

class MemoryStorage implements StorageLike {
  map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

describe('save migration', () => {
  it('null input returns null', () => {
    expect(migrateSave(null)).toBeNull();
    expect(migrateSave('nonsense')).toBeNull();
    expect(migrateSave(42)).toBeNull();
  });

  it('v1 save migrates to current version', () => {
    const v1 = {
      version: 1,
      profile: { xp: 500, level: 3, feathers: 40, createdAt: 1, tutorialDone: true },
      stats: { roundsPlayed: 5, totalShots: 100, totalHits: 60 },
      settings: { masterVolume: 0.5 },
    };
    const migrated = migrateSave(v1);
    expect(migrated).not.toBeNull();
    expect(migrated!.version).toBe(SAVE_VERSION);
    expect(migrated!.profile.xp).toBe(500);
    expect(migrated!.profile.level).toBe(3);
    expect(migrated!.stats.roundsPlayed).toBe(5);
    // v2 field added by migration
    expect(Array.isArray(migrated!.stats.secretsFound)).toBe(true);
    // defaults filled in
    expect(migrated!.settings.sfxVolume).toBeGreaterThan(0);
    expect(migrated!.cosmetics.unlockedCrosshairs).toContain('dot');
  });

  it('corrupt nested data is sanitized', () => {
    const broken = {
      version: 2,
      profile: { xp: -50, feathers: 'lots' },
      settings: { masterVolume: 99, language: 'klingon' },
      stats: null,
      highscores: 'nope',
    };
    const m = migrateSave(broken);
    expect(m).not.toBeNull();
    expect(m!.profile.xp).toBe(0);
    expect(m!.settings.masterVolume).toBe(1);
    expect(m!.highscores).toEqual({});
  });

  it('unknown future version still loads with defaults merged', () => {
    const future = { version: 99, profile: { xp: 10 } };
    const m = migrateSave(future);
    expect(m).not.toBeNull();
    expect(m!.version).toBe(SAVE_VERSION);
  });
});

describe('SaveManager', () => {
  it('roundtrips through storage', () => {
    const storage = new MemoryStorage();
    const mgr = new SaveManager(storage);
    mgr.update((s) => {
      s.profile.xp = 1234;
      s.profile.feathers = 77;
      s.stats.roundsPlayed = 3;
    });
    const reloaded = new SaveManager(storage);
    expect(reloaded.data.profile.xp).toBe(1234);
    expect(reloaded.data.profile.feathers).toBe(77);
    expect(reloaded.data.stats.roundsPlayed).toBe(3);
  });

  it('falls back to defaults when storage is unavailable', () => {
    const mgr = new SaveManager(null);
    expect(mgr.data.profile.xp).toBe(0);
    mgr.update((s) => {
      s.profile.xp = 10;
    });
    expect(mgr.data.profile.xp).toBe(10);
  });

  it('recovers from corrupted storage', () => {
    const storage = new MemoryStorage();
    storage.setItem('moorland-mayhem-save', '{broken json!!');
    const mgr = new SaveManager(storage);
    expect(mgr.data).toBeDefined();
    expect(mgr.data.profile.xp).toBe(0);
  });

  it('reset clears progress', () => {
    const storage = new MemoryStorage();
    const mgr = new SaveManager(storage);
    mgr.update((s) => {
      s.profile.xp = 999;
    });
    mgr.reset();
    expect(mgr.data.profile.xp).toBe(0);
  });

  it('default save has consistent shape', () => {
    const s = defaultSave();
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.settings.language === 'de' || s.settings.language === 'en').toBe(true);
    expect(s.stats.secretsFound).toEqual([]);
  });
});
