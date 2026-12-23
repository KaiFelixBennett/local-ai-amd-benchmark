import { describe, expect, it } from 'vitest';
import { defaultSave, migrateSave, SaveManager, SAVE_KEY } from './save';

class MemoryStorage implements Storage {
  private values = new Map<string, string>();
  get length(): number {
    return this.values.size;
  }
  clear(): void {
    this.values.clear();
  }
  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }
  key(index: number): string | null {
    return [...this.values.keys()][index] ?? null;
  }
  removeItem(key: string): void {
    this.values.delete(key);
  }
  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

describe('Savegame und Migration', () => {
  it('migriert Version 1 mit Standardeinstellungen', () => {
    const migrated = migrateSave({ version: 1, xp: 900, settings: { masterVolume: 0.4 } });
    expect(migrated.version).toBe(2);
    expect(migrated.xp).toBe(900);
    expect(migrated.settings.masterVolume).toBe(0.4);
    expect(migrated.settings.musicVolume).toBe(defaultSave().settings.musicVolume);
  });

  it('übersteht kaputte Daten', () => {
    expect(migrateSave(null).version).toBe(2);
    expect(migrateSave('{broken').version).toBe(2);
  });

  it('speichert Highscores persistent', () => {
    const storage = new MemoryStorage();
    const save = new SaveManager(storage);
    save.addHighscore('classic:fen', {
      score: 1200,
      rank: 'B',
      accuracy: 70,
      date: new Date().toISOString(),
      seed: 1,
    });
    const reloaded = new SaveManager(storage);
    expect(reloaded.best('classic:fen')).toBe(1200);
    expect(storage.getItem(SAVE_KEY)).toContain('1200');
  });
});
