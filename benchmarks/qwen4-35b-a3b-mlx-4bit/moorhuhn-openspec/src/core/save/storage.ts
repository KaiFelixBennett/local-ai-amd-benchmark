import { defaultSave, type SaveGame } from './schema';
import { migrate } from './migrate';

/** Minimal persistence interface so logic is testable without a browser. */
export interface SaveStorage {
  read(): string | null;
  write(value: string): void;
}

export class MemoryStorage implements SaveStorage {
  private value: string | null = null;

  read(): string | null {
    return this.value;
  }

  write(value: string): void {
    this.value = value;
  }
}

export class LocalStorageSaveStorage implements SaveStorage {
  constructor(
    private readonly key: string,
    private readonly store: Pick<Storage, 'getItem' | 'setItem'>,
  ) {}

  read(): string | null {
    try {
      return this.store.getItem(this.key);
    } catch {
      return null;
    }
  }

  write(value: string): void {
    try {
      this.store.setItem(this.key, value);
    } catch {
      // Storage unavailable (private mode/quota): run session-only.
    }
  }
}

export function createBrowserStorage(key: string): SaveStorage {
  return new LocalStorageSaveStorage(key, window.localStorage);
}

/** Loads, migrates and persists the savegame; never throws. */
export class SaveService {
  private save: SaveGame;

  constructor(
    private readonly storage: SaveStorage,
    private readonly onWarn: (message: string) => void = console.warn,
  ) {
    this.save = this.loadFromStorage();
  }

  get current(): SaveGame {
    return this.save;
  }

  /** Mutate the save and persist immediately. */
  update(mutate: (save: SaveGame) => void): void {
    mutate(this.save);
    this.persist();
  }

  private loadFromStorage(): SaveGame {
    const raw = this.storage.read();
    if (raw === null) return defaultSave();
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      this.onWarn('Savegame corrupt — starting fresh.');
      return defaultSave();
    }
    const migrated = migrate(parsed);
    if (migrated === null) {
      this.onWarn('Savegame unusable or from a newer version — starting fresh.');
      return defaultSave();
    }
    return migrated;
  }

  private persist(): void {
    this.storage.write(JSON.stringify(this.save));
  }
}