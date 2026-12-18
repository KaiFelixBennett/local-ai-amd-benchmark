import { describe, expect, it } from 'vitest';
import { SAVE_KEY, SAVE_VERSION } from '../src/config/balance';
import {
  SaveSystem,
  defaultSave,
  migrateSave,
  type StorageLike,
} from '../src/systems/save';

class FakeStorage implements StorageLike {
  readonly map = new Map<string, string>();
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

class ThrowingStorage implements StorageLike {
  getItem(): string | null {
    throw new Error('no access');
  }
  setItem(): void {
    throw new Error('no access');
  }
  removeItem(): void {
    throw new Error('no access');
  }
}

describe('migrateSave', () => {
  it('returns a fresh save for null/garbage/array input', () => {
    for (const raw of [null, undefined, 42, 'text', [], true]) {
      const save = migrateSave(raw);
      expect(save.version).toBe(SAVE_VERSION);
      expect(save.stats.roundsPlayed).toBe(0);
      expect(save.settings.language).toBe('de');
    }
  });

  it('migrates a v1 save (renamed stat fields)', () => {
    const raw = {
      version: 1,
      settings: { language: 'en', masterVolume: 0.5 },
      stats: { rounds: 5, score: 1234, best: 999 },
      progress: { xp: 300, level: 2, badges: ['first_hunt'] },
      highscores: [],
    };
    const save = migrateSave(raw);
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.stats.roundsPlayed).toBe(5);
    expect(save.stats.totalScore).toBe(1234);
    expect(save.stats.bestScore).toBe(999);
    const migratedStats = save.stats as unknown as Record<string, unknown>;
    expect(migratedStats['rounds']).toBeUndefined();
    expect(migratedStats['score']).toBeUndefined();
    expect(migratedStats['best']).toBeUndefined();
    // v2 additions
    expect(save.achievements).toEqual({});
    expect(save.challenges).toEqual({});
    expect(save.cosmetics).toEqual({ crosshair: 'classic', hud: 'standard', weaponSkin: 'standard' });
    // v3 additions
    expect(save.daily).toBeNull();
    expect(save.tutorialDone).toBe(false);
    // preserved values
    expect(save.settings.language).toBe('en');
    expect(save.settings.masterVolume).toBe(0.5);
    expect(save.progress.xp).toBe(300);
  });

  it('migrates a v2 save', () => {
    const raw = { version: 2, stats: { roundsPlayed: 2, totalScore: 500 } };
    const save = migrateSave(raw);
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.stats.roundsPlayed).toBe(2);
    expect(save.daily).toBeNull();
    expect(save.tutorialDone).toBe(false);
  });

  it('deep-fills missing fields from the defaults', () => {
    const save = migrateSave({ version: 3 });
    expect(save.settings.masterVolume).toBe(0.8);
    expect(save.settings.keyReload).toBe('KeyR');
    expect(save.stats.targetsHit).toEqual({});
    expect(save.highscores).toEqual([]);
    expect(save.progress.badges).toEqual([]);
  });

  it('clamps invalid settings into sane ranges', () => {
    const save = migrateSave({
      version: 3,
      settings: {
        masterVolume: 5,
        musicVolume: -1,
        sfxVolume: 'loud',
        ambientVolume: NaN,
        screenshake: 9,
        particleDensity: -3,
        crosshairSize: 0.01,
      },
    });
    expect(save.settings.masterVolume).toBe(1);
    expect(save.settings.musicVolume).toBe(0);
    expect(save.settings.sfxVolume).toBe(0.9); // wrong type → default
    expect(save.settings.ambientVolume).toBe(0); // NaN → clamped to lower bound
    expect(save.settings.screenshake).toBe(1.5);
    expect(save.settings.particleDensity).toBe(0);
    expect(save.settings.crosshairSize).toBe(0.6);
  });

  it('rejects negative or non-finite XP', () => {
    expect(migrateSave({ version: 3, progress: { xp: -5 } }).progress.xp).toBe(0);
    expect(migrateSave({ version: 3, progress: { xp: Infinity } }).progress.xp).toBe(0);
  });

  it('is idempotent for an already-current save', () => {
    const save = defaultSave('en');
    const again = migrateSave(JSON.parse(JSON.stringify(save)));
    expect(again).toEqual(save);
  });
});

describe('SaveSystem', () => {
  it('round-trips a save through storage', () => {
    const storage = new FakeStorage();
    const sys = new SaveSystem(storage, SAVE_KEY, 'de');
    const save = defaultSave('de');
    save.stats.roundsPlayed = 7;
    save.progress.xp = 1234;
    sys.save(save);
    const loaded = sys.load();
    expect(loaded.stats.roundsPlayed).toBe(7);
    expect(loaded.progress.xp).toBe(1234);
    expect(loaded.version).toBe(SAVE_VERSION);
  });

  it('falls back to a fresh save on corrupt JSON', () => {
    const storage = new FakeStorage();
    storage.setItem(SAVE_KEY, '{not json!!');
    const sys = new SaveSystem(storage);
    const save = sys.load();
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.stats.roundsPlayed).toBe(0);
  });

  it('never throws when storage is unavailable', () => {
    const sys = new SaveSystem(new ThrowingStorage());
    expect(() => sys.load()).not.toThrow();
    expect(() => sys.save(defaultSave())).not.toThrow();
    expect(() => sys.reset()).not.toThrow();
    expect(sys.load().version).toBe(SAVE_VERSION);
  });

  it('reset() removes the stored save', () => {
    const storage = new FakeStorage();
    const sys = new SaveSystem(storage, SAVE_KEY);
    sys.save(defaultSave());
    expect(storage.getItem(SAVE_KEY)).not.toBeNull();
    sys.reset();
    expect(storage.getItem(SAVE_KEY)).toBeNull();
  });

  it('migrates an old save found in storage on load', () => {
    const storage = new FakeStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({ version: 1, stats: { rounds: 3, score: 100, best: 100 } }),
    );
    const sys = new SaveSystem(storage);
    const save = sys.load();
    expect(save.stats.roundsPlayed).toBe(3);
    expect(save.version).toBe(SAVE_VERSION);
  });
});