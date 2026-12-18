import { describe, expect, it } from 'vitest';
import { MemoryStorage, SaveService } from './storage';
import { SettingsStore } from './settings-store';

describe('SettingsStore', () => {
  it('applies patches, clamps volumes and notifies listeners', () => {
    const service = new SaveService(new MemoryStorage());
    const store = new SettingsStore(service);
    const seen: string[] = [];
    const unsubscribe = store.onChange((settings, changed) => {
      seen.push(...changed);
      expect(settings.masterVolume).toBe(1);
    });

    store.set({ masterVolume: 1.7, language: 'en' });
    expect(store.settings.masterVolume).toBe(1);
    expect(store.settings.language).toBe('en');
    expect(seen).toEqual(['masterVolume', 'language']);

    unsubscribe();
    store.set({ sfxVolume: 0.1 });
    expect(seen.length).toBe(2);
  });

  it('ignores no-op patches', () => {
    const store = new SettingsStore(new SaveService(new MemoryStorage()));
    let calls = 0;
    store.onChange(() => calls++);
    store.set({ masterVolume: 0.8 }); // equals default
    expect(calls).toBe(0);
  });

  it('persists settings across service reloads', () => {
    const storage = new MemoryStorage();
    const store = new SettingsStore(new SaveService(storage));
    store.set({ colorblindMode: true, quality: 'low' });

    const reloaded = new SettingsStore(new SaveService(storage));
    expect(reloaded.settings.colorblindMode).toBe(true);
    expect(reloaded.settings.quality).toBe('low');
  });
});