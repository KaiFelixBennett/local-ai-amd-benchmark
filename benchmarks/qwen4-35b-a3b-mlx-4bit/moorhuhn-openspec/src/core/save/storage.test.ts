import { describe, expect, it } from 'vitest';
import { CURRENT_SAVE_VERSION } from './migrate';
import { MemoryStorage, SaveService } from './storage';
import { defaultSave } from './schema';

describe('SaveService', () => {
  it('returns the default save when storage is empty', () => {
    const service = new SaveService(new MemoryStorage());
    expect(service.current).toEqual(defaultSave());
  });

  it('persists updates and reloads them', () => {
    const storage = new MemoryStorage();
    const service = new SaveService(storage);
    service.update((save) => {
      save.stats.roundsPlayed = 3;
      save.settings.masterVolume = 0.25;
    });

    const reloaded = new SaveService(storage);
    expect(reloaded.current.stats.roundsPlayed).toBe(3);
    expect(reloaded.current.settings.masterVolume).toBe(0.25);
    expect(reloaded.current.version).toBe(CURRENT_SAVE_VERSION);
  });

  it('falls back to defaults on corrupt JSON and warns', () => {
    const storage = new MemoryStorage();
    storage.write('{not json');
    const warnings: string[] = [];
    const service = new SaveService(storage, (m) => warnings.push(m));
    expect(service.current).toEqual(defaultSave());
    expect(warnings.length).toBe(1);
  });

  it('falls back to defaults for future-version saves', () => {
    const storage = new MemoryStorage();
    storage.write(JSON.stringify({ version: CURRENT_SAVE_VERSION + 5 }));
    const service = new SaveService(storage, () => undefined);
    expect(service.current).toEqual(defaultSave());
  });
});