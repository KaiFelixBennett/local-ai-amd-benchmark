import type { Settings } from './schema';
import type { SaveService } from './storage';

export type SettingsListener = (settings: Settings, changed: (keyof Settings)[]) => void;

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

const VOLUME_KEYS: ReadonlySet<keyof Settings> = new Set([
  'masterVolume',
  'musicVolume',
  'sfxVolume',
  'ambientVolume',
]);

function applySetting<K extends keyof Settings>(settings: Settings, key: K, value: Settings[K]): void {
  if (VOLUME_KEYS.has(key)) {
    settings[key] = clamp01(value as number) as Settings[K];
  } else {
    settings[key] = value;
  }
}

/** Typed settings facade over the savegame with change notifications. */
export class SettingsStore {
  private listeners: SettingsListener[] = [];

  constructor(private readonly save: SaveService) {}

  get settings(): Settings {
    return this.save.current.settings;
  }

  set(patch: Partial<Settings>): void {
    const changed = (Object.keys(patch) as (keyof Settings)[]).filter(
      (key) => patch[key] !== undefined && patch[key] !== this.settings[key],
    );
    if (changed.length === 0) return;

    this.save.update((save) => {
      for (const key of changed) {
        const value = patch[key];
        if (value === undefined) continue;
        applySetting(save.settings, key, value);
      }
    });
    for (const listener of this.listeners) listener(this.settings, changed);
  }

  onChange(listener: SettingsListener): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }
}