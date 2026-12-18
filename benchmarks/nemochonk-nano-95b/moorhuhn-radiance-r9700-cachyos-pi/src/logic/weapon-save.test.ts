import { describe, expect, it } from 'vitest';
import { Weapon } from './weapon';
import { createDefaultSave, loadSave, migrateSave, persistSave, type StorageLike } from './save';
import { SAVE_KEY } from '../config';

class MemoryStorage implements StorageLike {
  private values = new Map<string, string>();
  getItem(key: string): string | null { return this.values.get(key) ?? null; }
  setItem(key: string, value: string): void { this.values.set(key, value); }
}

describe('weapon state machine', () => {
  it('fires six shots and automatically reloads', () => {
    const weapon = new Weapon();
    for (let i = 0; i < 6; i += 1) expect(weapon.shoot()).toBe(true);
    expect(weapon.ammo).toBe(0);
    expect(weapon.state).toBe('empty');
    expect(weapon.shoot()).toBe(false);
    weapon.update(.3);
    expect(weapon.state).toBe('reloading');
    weapon.update(1.1);
    expect(weapon.ammo).toBe(6);
    expect(weapon.state).toBe('ready');
  });

  it('can cancel a reload and respects limited reserve ammo', () => {
    const weapon = new Weapon({ limitedAmmo: true, autoReload: false, startingAmmo: 2 });
    weapon.shoot(); weapon.shoot();
    expect(weapon.reload(true)).toBe(true);
    weapon.cancelReload();
    expect(weapon.state).toBe('empty');
    expect(weapon.reload()).toBe(true);
    weapon.update(1.1);
    expect(weapon.ammo).toBe(6);
    expect(weapon.reserve).toBe(18);
  });
});

describe('versioned save games', () => {
  it('migrates partial version-one data without losing progress', () => {
    const save = migrateSave({ version: 1, xp: 50, settings: { masterVolume: .2 }, stats: { hits: 4 } }, 'de');
    expect(save.version).toBe(2);
    expect(save.xp).toBe(50);
    expect(save.stats.hits).toBe(4);
    expect(save.settings.masterVolume).toBe(.2);
    expect(save.settings.musicVolume).toBe(createDefaultSave().settings.musicVolume);
  });

  it('round-trips through storage and recovers from malformed JSON', () => {
    const storage = new MemoryStorage();
    const save = createDefaultSave('en');
    save.feathers = 42;
    persistSave(storage, save, SAVE_KEY);
    expect(loadSave(storage, 'de', SAVE_KEY).feathers).toBe(42);
    storage.setItem(SAVE_KEY, '{broken');
    expect(loadSave(storage, 'de', SAVE_KEY).version).toBe(2);
  });
});
