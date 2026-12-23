/** LocalStorage persistence with schema migration and safe fallbacks. */
import type { SaveData } from '../core/types';
import { migrateSave, SAVE_KEY, SAVE_VERSION, defaultSave } from './schema';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const testKey = '__mm_test__';
    localStorage.setItem(testKey, '1');
    localStorage.removeItem(testKey);
    return localStorage;
  } catch {
    return null;
  }
}

export class SaveManager {
  private storage: StorageLike | null;
  private cache: SaveData;

  constructor(storage: StorageLike | null = getBrowserStorage()) {
    this.storage = storage;
    this.cache = this.load();
  }

  load(): SaveData {
    if (!this.storage) return defaultSave();
    try {
      const raw = this.storage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      const parsed: unknown = JSON.parse(raw);
      const migrated = migrateSave(parsed);
      if (!migrated) return defaultSave();
      return migrated;
    } catch {
      return defaultSave();
    }
  }

  get data(): SaveData {
    return this.cache;
  }

  save(): void {
    if (!this.storage) return;
    try {
      this.cache.version = SAVE_VERSION;
      this.storage.setItem(SAVE_KEY, JSON.stringify(this.cache));
    } catch {
      // storage full / private mode: ignore, game keeps running in-memory
    }
  }

  update(fn: (save: SaveData) => void): void {
    fn(this.cache);
    this.save();
  }

  reset(): void {
    this.cache = defaultSave();
    this.save();
  }
}
