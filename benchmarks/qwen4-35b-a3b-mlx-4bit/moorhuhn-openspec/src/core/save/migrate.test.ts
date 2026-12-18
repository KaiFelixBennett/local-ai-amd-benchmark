import { describe, expect, it } from 'vitest';
import { DEFAULT_KEY_BINDINGS } from '../input/keybindings';
import { CURRENT_SAVE_VERSION, migrate } from './migrate';
import { defaultSave } from './schema';

describe('migrate', () => {
  it('returns the default save for unusable input', () => {
    expect(migrate(null)).toBeNull();
    expect(migrate('nope')).toBeNull();
    expect(migrate(42)).toBeNull();
  });

  it('migrates a v0 save (no version, flat volume) to current', () => {
    const raw = { settings: { volume: 0.3, lang: 'en' } };
    const save = migrate(raw);
    expect(save).not.toBeNull();
    expect(save?.version).toBe(CURRENT_SAVE_VERSION);
    expect(save?.settings.masterVolume).toBe(0.3);
    expect(save?.settings.language).toBe('en');
    // defaults filled in
    expect(save?.stats.roundsPlayed).toBe(0);
    expect(save?.progress.level).toBe(1);
  });

  it('keeps a current-version save intact and fills missing fields', () => {
    const raw = {
      version: CURRENT_SAVE_VERSION,
      settings: { masterVolume: 0.42 },
      stats: { roundsPlayed: 7 },
    };
    const save = migrate(raw);
    expect(save?.settings.masterVolume).toBe(0.42);
    expect(save?.settings.sfxVolume).toBe(defaultSave().settings.sfxVolume);
    expect(save?.stats.roundsPlayed).toBe(7);
    expect(save?.stats.hits).toBe(0);
  });

  it('rejects saves from a future version', () => {
    expect(migrate({ version: CURRENT_SAVE_VERSION + 1 })).toBeNull();
  });

  it('ignores wrong-typed setting values', () => {
    const save = migrate({ version: CURRENT_SAVE_VERSION, settings: { masterVolume: 'loud', quality: 5 } });
    expect(save?.settings.masterVolume).toBe(defaultSave().settings.masterVolume);
    expect(save?.settings.quality).toBe(defaultSave().settings.quality);
  });

  it('fills highContrastHits with its default for old or wrong-typed saves', () => {
    const missing = migrate({ version: CURRENT_SAVE_VERSION, settings: {} });
    expect(missing?.settings.highContrastHits).toBe(true);
    const wrong = migrate({
      version: CURRENT_SAVE_VERSION,
      settings: { highContrastHits: 'yes' },
    });
    expect(wrong?.settings.highContrastHits).toBe(true);
    const kept = migrate({
      version: CURRENT_SAVE_VERSION,
      settings: { highContrastHits: false },
    });
    expect(kept?.settings.highContrastHits).toBe(false);
  });

  it('fills missing keyBindings with the defaults', () => {
    const save = migrate({ version: CURRENT_SAVE_VERSION, settings: {} });
    expect(save?.settings.keyBindings).toEqual(DEFAULT_KEY_BINDINGS);
  });

  it('falls back per keyBindings field while keeping valid ones', () => {
    const save = migrate({
      version: CURRENT_SAVE_VERSION,
      settings: { keyBindings: { reload: 7, pause: 'Escape', fullscreen: 'KeyG' } },
    });
    expect(save?.settings.keyBindings).toEqual({ reload: 'KeyR', pause: 'Escape', fullscreen: 'KeyG' });
  });

  it('migrates a v1 save to v2, keeping data and filling new fields', () => {
    const save = migrate({
      version: 1,
      settings: { masterVolume: 0.5 },
      stats: { roundsPlayed: 4, bestScore: 1200, targetHits: { moorflatterer: 9 } },
      progress: { xp: 250, level: 2, unlockedMaps: ['nebelmoor', 'sturmklippen'] },
      highscores: { classic: [{ score: 1200, date: 'x', accuracy: 0.5 }] },
    });
    expect(save?.version).toBe(2);
    expect(save?.settings.masterVolume).toBe(0.5);
    expect(save?.stats.roundsPlayed).toBe(4);
    expect(save?.stats.bestScore).toBe(1200);
    expect(save?.stats.targetHits['moorflatterer']).toBe(9);
    expect(save?.stats.mapsPlayed).toEqual([]);
    expect(save?.progress.xp).toBe(250);
    expect(save?.progress.level).toBe(2);
    expect(save?.progress.unlockedMaps).toEqual(['nebelmoor', 'sturmklippen']);
    expect(save?.progress.feathers).toBe(0);
    expect(save?.progress.purchasedCosmetics).toEqual([]);
    expect(save?.progress.equipped).toEqual({
      crosshair: 'default',
      hud: 'classic',
      weaponSkin: 'standard',
    });
    expect(save?.highscores['classic']?.[0]?.score).toBe(1200);
  });

  it('round-trips a v2 save with feathers and equipped cosmetics', () => {
    const raw = {
      version: 2,
      progress: {
        feathers: 120,
        purchasedCosmetics: ['feather'],
        equipped: { crosshair: 'feather', hud: 'classic', weaponSkin: 'standard' },
      },
    };
    const save = migrate(raw);
    expect(save?.version).toBe(2);
    expect(save?.progress.feathers).toBe(120);
    expect(save?.progress.purchasedCosmetics).toEqual(['feather']);
    expect(save?.progress.equipped.crosshair).toBe('feather');
  });

  it('fills only the missing equipped keys of a partial v2 save', () => {
    const save = migrate({ version: 2, progress: { equipped: { hud: 'retro' } } });
    expect(save?.progress.equipped).toEqual({
      crosshair: 'default',
      hud: 'retro',
      weaponSkin: 'standard',
    });
  });
});