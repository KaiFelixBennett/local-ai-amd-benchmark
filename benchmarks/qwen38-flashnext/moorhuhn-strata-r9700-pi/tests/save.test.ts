import { describe, expect, it } from 'vitest';
import { migrateSave, migrateV1toV2, sanitizeSave } from '../src/save/migrations';
import { SAVE_VERSION, STORAGE_KEY, defaultSave } from '../src/save/schema';
import { SaveStore, createBrowserStore, type StorageLike } from '../src/save/storage';

class MemStorage implements StorageLike {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  raw(): string | null {
    return this.map.get(STORAGE_KEY) ?? null;
  }
}

describe('save migrations', () => {
  it('upgrades a legacy v1 save (renamed fields, no stats)', () => {
    const legacy = {
      version: 1,
      settings: { language: 'en', master: 0.5, musicVol: 0.2, quality: 'ultra', shake: 3 },
      progress: { xpPoints: 1500, level: 4, coins: 120 },
      highscores: [{ score: 5000, mode: 'classic', map: 'nebelmoor', when: '2024-01-01T00:00:00.000Z' }],
    };
    const migrated = migrateSave(legacy, '2025-06-13', 42);
    expect(migrated.version).toBe(SAVE_VERSION);
    expect(migrated.progress.xp).toBe(1500);
    expect(migrated.progress.level).toBe(4);
    expect(migrated.settings.lang).toBe('en');
    expect(migrated.settings.quality).toBe('high'); // unknown tier clamped
    expect(migrated.settings.master).toBe(0.5);
    expect(migrated.settings.music).toBe(0.2);
    expect(migrated.settings.screenShake).toBe(1); // clamped
    expect(migrated.highscores[0]?.seed).toBe(0);
    expect(migrated.highscores[0]?.dateISO).toBe('2024-01-01T00:00:00.000Z');
    expect(migrated.stats.roundsPlayed).toBe(0);
  });

  it('runs the v1 -> v2 step in isolation', () => {
    const out = migrateV1toV2({ version: 1, progress: { xpPoints: 10 } });
    expect(out.version).toBe(2);
    expect((out.progress as Record<string, unknown>).xp).toBe(10);
  });

  it('handles garbage input by falling back to defaults', () => {
    for (const garbage of [null, undefined, 42, 'nonsense', [], { version: 'x' }]) {
      const save = migrateSave(garbage, '2025-06-13', 7);
      expect(save.version).toBe(SAVE_VERSION);
      expect(save.settings.master).toBeGreaterThan(0);
    }
  });

  it('keeps a valid current save intact', () => {
    const base = defaultSave('2025-06-13', 9);
    base.progress.xp = 4321;
    base.progress.coins = 777;
    base.stats.roundsPlayed = 12;
    const round = migrateSave(JSON.parse(JSON.stringify(base)), '2025-06-13', 9);
    expect(round.progress.xp).toBe(4321);
    expect(round.progress.coins).toBe(777);
    expect(round.stats.roundsPlayed).toBe(12);
  });

  it('clamps out-of-range values instead of trusting the payload', () => {
    const broken = {
      version: 3,
      settings: { master: 99, ambient: -4, crosshairSize: 900 },
      progress: { xp: -50, level: -3, coins: '120' },
      stats: { roundsPlayed: -7, totalShots: '55', perMode: { classic: { rounds: 3, bestScore: 900, totalScore: 1200 } } },
    };
    const clean = sanitizeSave(broken, '2025-06-13', 1);
    expect(clean.settings.master).toBe(1);
    expect(clean.settings.ambient).toBe(0);
    expect(clean.settings.crosshairSize).toBeLessThanOrEqual(1.8);
    expect(clean.progress.xp).toBe(0);
    expect(clean.progress.level).toBe(1);
    expect(clean.progress.coins).toBe(120);
    expect(clean.stats.roundsPlayed).toBe(0);
    expect(clean.stats.totalShots).toBe(55);
    expect(clean.stats.perMode.classic?.bestScore).toBe(900);
  });

  it('survives a future version by sanitizing rather than crashing', () => {
    const future = { version: 99, settings: { master: 0.3 }, stats: { roundsPlayed: 5 } };
    const out = migrateSave(future, '2025-06-13', 3);
    expect(out.version).toBe(SAVE_VERSION);
    expect(out.settings.master).toBe(0.3);
    expect(out.stats.roundsPlayed).toBe(5);
  });
});

describe('save store', () => {
  it('round trips through storage', () => {
    const storage = new MemStorage();
    const store = new SaveStore(storage, new Date(2025, 5, 13));
    store.updateSettings({ music: 0.25, quality: 'low' });
    store.flush();
    const reloaded = new SaveStore(storage, new Date(2025, 5, 13));
    expect(reloaded.settings.music).toBe(0.25);
    expect(reloaded.settings.quality).toBe('low');
  });

  it('recovers from corrupted storage', () => {
    const storage = new MemStorage();
    storage.setItem(STORAGE_KEY, '{ this is not json');
    const store = new SaveStore(storage, new Date(2025, 5, 13));
    expect(store.state.version).toBe(SAVE_VERSION);
    expect(store.state.settings.master).toBeGreaterThan(0);
  });

  it('rolls the daily record over to a new date', () => {
    const storage = new MemStorage();
    const store = new SaveStore(storage, new Date(2025, 5, 13));
    const seedA = store.dailySeed;
    store.flush();
    const nextDay = new SaveStore(storage, new Date(2025, 5, 14));
    expect(nextDay.dailySeed).not.toBe(seedA);
    expect(nextDay.state.daily.attempts).toBe(0);
  });

  it('applies a round result into stats, xp, coins and highscores', () => {
    const storage = new MemStorage();
    const store = new SaveStore(storage, new Date(2025, 5, 13));
    const summary = store.applyRoundResult({
      score: 15000,
      mode: 'classic',
      map: 'nebelmoor',
      rank: 'A',
      seed: 5,
      accuracy: 0.72,
      maxCombo: 18,
      shots: 60,
      hits: 43,
      misses: 17,
      perfect: 12,
      timeSec: 120,
      eventsSeen: 3,
      chainsCompleted: 1,
      secretChains: ['chain.wagonload'],
      secretsFound: ['lantern', 'wagon'],
      envHits: 4,
      bossKills: 1,
      multikillBest: 3,
      longestStreak: 18,
      perfectStreakBest: 4,
      bestMultiplier: 3.2,
      targetsHit: { moorflatterer: 20, goldschnabel: 1 },
      flawless: false,
      xpGained: 900,
      coinsGained: 120,
    });
    const stats = store.state.stats;
    expect(stats.roundsPlayed).toBe(1);
    expect(stats.bestScore).toBe(15000);
    expect(stats.totalHits).toBe(43);
    expect(store.state.progress.coins).toBe(120);
    expect(summary.isNewRecord).toBe(true);
    expect(store.state.highscores[0]?.score).toBe(15000);
    expect(stats.secretsFoundByMap.nebelmoor).toEqual(['lantern', 'wagon']);
    expect(stats.secretChainsFound).toContain('chain.wagonload');
    expect(store.state.progress.seenTargets).toContain('goldschnabel');
    const again = store.applyRoundResult({
      score: 1000,
      mode: 'classic',
      map: 'nebelmoor',
      rank: 'D',
      seed: 5,
      accuracy: 0.4,
      maxCombo: 3,
      shots: 20,
      hits: 8,
      misses: 12,
      perfect: 0,
      timeSec: 120,
      eventsSeen: 0,
      chainsCompleted: 0,
      secretChains: [],
      secretsFound: [],
      envHits: 0,
      bossKills: 0,
      multikillBest: 0,
      longestStreak: 0,
      perfectStreakBest: 0,
      bestMultiplier: 1,
      targetsHit: {},
      flawless: false,
      xpGained: 0,
      coinsGained: 0,
    });
    expect(again.isNewRecord).toBe(false);
    expect(again.previousBest).toBe(15000);
    expect(stats.roundsPlayed).toBe(2);
  });

  it('derives the player level from xp thresholds', () => {
    const store = new SaveStore(new MemStorage());
    expect(store.levelForXp(0)).toBe(1);
    const mid = store.levelForXp(2300);
    expect(mid).toBeGreaterThan(1);
    expect(store.levelForXp(1_000_000)).toBe(store.maxLevel);
  });

  it('tracks owned cosmetics and equipping', () => {
    const store = new SaveStore(new MemStorage());
    store.addCoins(500);
    // not affordable -> no purchase
    expect(store.addCosmetic('crosshair.scope', 1200)).toBe(false);
    expect(store.state.progress.ownedCosmetics).not.toContain('crosshair.scope');
    store.addCoins(1000);
    expect(store.addCosmetic('crosshair.scope', 1200)).toBe(true);
    expect(store.state.progress.coins).toBe(300);
    expect(store.addCosmetic('crosshair.scope', 1200)).toBe(false);
    store.equip('crosshair.scope');
    expect(store.state.progress.equippedCrosshair).toBe('crosshair.scope');
    expect(store.settings.crosshairStyle).toBe('crosshair.scope');
    store.equip('crosshair.trident'); // not owned -> ignored
    expect(store.state.progress.equippedCrosshair).toBe('crosshair.scope');
  });

  it('wiping progress keeps the settings but clears the rest', () => {
    const store = new SaveStore(new MemStorage());
    store.applyRoundResult({
      score: 999,
      mode: 'classic',
      map: 'nebelmoor',
      rank: 'C',
      seed: 1,
      accuracy: 0.5,
      maxCombo: 2,
      shots: 10,
      hits: 5,
      misses: 5,
      perfect: 1,
      timeSec: 60,
      eventsSeen: 0,
      chainsCompleted: 0,
      secretChains: [],
      secretsFound: [],
      envHits: 0,
      bossKills: 0,
      multikillBest: 0,
      longestStreak: 0,
      perfectStreakBest: 0,
      bestMultiplier: 1,
      targetsHit: {},
      flawless: false,
      xpGained: 100,
      coinsGained: 10,
    });
    store.updateSettings({ quality: 'low' });
    store.wipeProgress();
    expect(store.state.stats.roundsPlayed).toBe(0);
    expect(store.state.highscores).toHaveLength(0);
    expect(store.settings.quality).toBe('low');
  });

  it('runs without any storage backend at all', () => {
    const store = new SaveStore(null);
    store.updateSettings({ sfx: 0.3 });
    store.flush();
    expect(store.settings.sfx).toBe(0.3);
  });

  it('createBrowserStore binds to window.localStorage so progress survives reloads', () => {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.clear();
    const store = createBrowserStore();
    store.updateSettings({ music: 0.42 });
    store.flush();
    const raw = window.localStorage.getItem(STORAGE_KEY);
    expect(raw).toBeTruthy();
    const parsed = JSON.parse(raw as string) as { settings: { music: number } };
    expect(parsed.settings.music).toBe(0.42);
    const reloaded = createBrowserStore();
    expect(reloaded.settings.music).toBe(0.42);
    window.localStorage.clear();
  });
});
