/**
 * Persistence wrapper around localStorage with corruption backup, debounced
 * writes and an in-memory fallback (private mode, blocked storage).
 */
import { migrateSave } from './migrations';
import { defaultSave, type SaveData } from './schema';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const SAVE_KEY = 'moorland-mayhem.featherstorm.save';
const BACKUP_KEY = `${SAVE_KEY}.corrupt-backup`;

export class MemoryStorage implements KeyValueStorage {
  private readonly map = new Map<string, string>();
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

function resolveStorage(): KeyValueStorage {
  try {
    const ls = globalThis.localStorage;
    const probe = `${SAVE_KEY}.probe`;
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return ls;
  } catch {
    return new MemoryStorage();
  }
}

export class SaveStore {
  data: SaveData;
  private readonly storage: KeyValueStorage;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly listeners = new Set<(data: SaveData) => void>();

  constructor(storage: KeyValueStorage = resolveStorage()) {
    this.storage = storage;
    this.data = this.load();
  }

  load(): SaveData {
    let raw: string | null;
    try {
      raw = this.storage.getItem(SAVE_KEY);
    } catch {
      raw = null;
    }
    if (!raw) return defaultSave();
    try {
      return migrateSave(JSON.parse(raw));
    } catch (err) {
      console.warn('[save] corrupt savegame – starting fresh, backup kept', err);
      try {
        this.storage.setItem(BACKUP_KEY, raw);
      } catch {
        /* ignore */
      }
      return defaultSave();
    }
  }

  /** Persist immediately. */
  flush(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.data.updatedAt = new Date().toISOString();
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch (err) {
      console.warn('[save] could not write savegame', err);
    }
  }

  /** Mutate the save and schedule a write. */
  update(mutator: (data: SaveData) => void, immediate = false): void {
    mutator(this.data);
    for (const l of this.listeners) l(this.data);
    if (immediate) {
      this.flush();
      return;
    }
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 250);
  }

  subscribe(listener: (data: SaveData) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  reset(): void {
    const settings = this.data.settings;
    this.data = defaultSave();
    this.data.settings = settings;
    this.flush();
    for (const l of this.listeners) l(this.data);
  }
}
