import { beforeEach, describe, expect, it } from "vitest";
import {
  SAVE_KEY,
  SAVE_VERSION,
  defaultSave,
  levelFromXp,
  loadSave,
  migrate,
  persistSave,
  resetSave,
  xpForLevel,
  xpIntoLevel,
} from "../src/core/save";

/** Minimal localStorage stub so persistence can be tested outside a browser. */
class MemoryStorage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

beforeEach(() => {
  (globalThis as { localStorage?: Storage }).localStorage =
    new MemoryStorage() as unknown as Storage;
});

describe("migrate", () => {
  it("upgrades a v1 save to the current version", () => {
    const v1 = { version: 1, settings: { masterVolume: 0.3 } };
    const save = migrate(v1);
    expect(save).not.toBeNull();
    expect(save!.version).toBe(SAVE_VERSION);
    expect(save!.settings.masterVolume).toBe(0.3);
    expect(save!.stats).toBeDefined();
    expect(save!.progress.achievements).toEqual({});
    expect(save!.progress.feathers).toBe(0);
    expect(save!.progress.unlockedCrosshairs).toContain("amber");
  });

  it("upgrades a v2 save and keeps existing progress", () => {
    const v2 = {
      version: 2,
      progress: { xp: 500, feathers: 12 },
      stats: { roundsPlayed: 4 },
    };
    const save = migrate(v2);
    expect(save!.version).toBe(SAVE_VERSION);
    expect(save!.progress.xp).toBe(500);
    expect(save!.progress.feathers).toBe(12);
    expect(save!.stats.roundsPlayed).toBe(4);
    expect(save!.progress.hiddenFound).toEqual({});
    expect(save!.progress.tutorialDone).toBe(false);
  });

  it("passes a current save through untouched", () => {
    const current = defaultSave();
    current.progress.xp = 999;
    const save = migrate(structuredClone(current));
    expect(save!.progress.xp).toBe(999);
    expect(save!.version).toBe(SAVE_VERSION);
  });

  it("refuses garbage and future versions", () => {
    expect(migrate(null)).toBeNull();
    expect(migrate("nope")).toBeNull();
    expect(migrate(42)).toBeNull();
    expect(migrate({ version: SAVE_VERSION + 1 })).toBeNull();
  });

  it("treats a version-less object as v1", () => {
    const save = migrate({ settings: { musicVolume: 0.1 } });
    expect(save!.version).toBe(SAVE_VERSION);
    expect(save!.settings.musicVolume).toBe(0.1);
  });
});

describe("level curve", () => {
  it("xpForLevel grows monotonically", () => {
    let prev = -1;
    for (let lvl = 1; lvl <= 30; lvl++) {
      const xp = xpForLevel(lvl);
      expect(xp).toBeGreaterThan(prev);
      prev = xp;
    }
  });

  it("levelFromXp and xpForLevel are consistent", () => {
    // xpForLevel(l) is the cost to leave level l; levels accumulate.
    expect(levelFromXp(0)).toBe(1);
    let cumulative = 0;
    for (let lvl = 1; lvl <= 20; lvl++) {
      expect(levelFromXp(cumulative)).toBe(lvl);
      cumulative += xpForLevel(lvl);
      expect(levelFromXp(cumulative)).toBe(lvl + 1);
      expect(levelFromXp(cumulative - 1)).toBe(lvl);
    }
  });

  it("xpIntoLevel reports into/need correctly", () => {
    let cumulative = 0;
    for (let i = 1; i < 3; i++) cumulative += xpForLevel(i);
    const info = xpIntoLevel(cumulative + 10);
    expect(info.level).toBe(3);
    expect(info.into).toBe(10);
    expect(info.need).toBe(xpForLevel(3));
  });
});

describe("persistence", () => {
  it("loadSave returns defaults on empty storage", () => {
    const save = loadSave();
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.progress.xp).toBe(0);
  });

  it("persistSave + loadSave round-trips", () => {
    const save = defaultSave();
    save.progress.xp = 1234;
    save.settings.masterVolume = 0.42;
    persistSave(save);
    const loaded = loadSave();
    expect(loaded.progress.xp).toBe(1234);
    expect(loaded.settings.masterVolume).toBe(0.42);
  });

  it("resetSave wipes to defaults and re-persists", () => {
    const save = defaultSave();
    save.progress.xp = 777;
    persistSave(save);
    const reset = resetSave();
    expect(reset.progress.xp).toBe(0);
    expect(loadSave().progress.xp).toBe(0);
  });

  it("corrupt storage falls back to defaults instead of crashing", () => {
    localStorage.setItem(SAVE_KEY, "{not json");
    const save = loadSave();
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.progress.xp).toBe(0);
  });
});