import { describe, expect, it } from 'vitest';
import {
  applyRun,
  createDefaultSave,
  loadSave,
  migrateSave,
  persistSave,
  resetStats,
  unlockEverything,
  xpToNext,
  type SaveData,
  type StorageLike,
} from '../src/core/save';
import type { RunMetrics } from '../src/core/achievements';

class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  corrupt(): void {
    this.map.set('moorland-mayhem.save.v3', '{not json');
  }
}

function metrics(overrides: Partial<RunMetrics> = {}): RunMetrics {
  return {
    modeId: 'classic',
    mapId: 'nebelfog',
    score: 12000,
    hits: 40,
    misses: 5,
    shots: 45,
    perfects: 12,
    bestCombo: 14,
    bestHit: 1200,
    reactionMs: 620,
    durationMs: 120000,
    accuracy: 40 / 45,
    rank: 'B',
    date: '2026-12-03',
    weatherEvent: 'fogbank',
    chains: 2,
    chainMax: 4,
    bosses: 1,
    hiddenObjectsFound: 4,
    hiddenObjectsTotal: 7,
    goldenInThunder: false,
    perfectsInMoon: 0,
    swarmComplete: false,
    bossFlawless: false,
    flawless20: false,
    perfectStreakMax: 4,
    hitsByKind: { flatterer: 30, swift: 10 },
    ...overrides,
  };
}

describe('save data', () => {
  it('creates a clean default save', () => {
    const save = createDefaultSave(new Date('2026-01-01T00:00:00Z'));
    expect(save.version).toBe(3);
    expect(save.settings.masterVolume).toBe(0.8);
    expect(save.progress.level).toBe(1);
    expect(save.progress.unlocked.length).toBeGreaterThan(0);
    expect(save.stats.rounds).toBe(0);
    expect(save.scores).toEqual([]);
  });

  it('migrates the v1 shape', () => {
    const save = migrateSave({ version: 1, sound: false, music: true, scores: [900, 1500], best: 1500 });
    expect(save.version).toBe(3);
    expect(save.settings.masterVolume).toBe(0);
    expect(save.settings.musicVolume).toBeCloseTo(0.55);
    expect(save.scores[0]?.score).toBe(1500);
    expect(save.stats.bestScore).toBe(1500);
  });

  it('migrates the v2 shape', () => {
    const save = migrateSave({
      version: 2,
      settings: { volume: 0.4, music: 0.3 },
      scores: [{ score: 7000, mode: 'blitz', date: '2025-01-01' }],
      stats: { shots: 100, hits: 60, rounds: 3 },
    });
    expect(save.settings.masterVolume).toBe(0.4);
    expect(save.settings.musicVolume).toBe(0.3);
    expect(save.stats.shots).toBe(100);
    expect(save.stats.hits).toBe(60);
    expect(save.scores[0]?.mode).toBe('blitz');
  });

  it('clamps hostile values in a current-version payload', () => {
    const save = migrateSave({
      version: 3,
      settings: { masterVolume: 99, quality: 'ultra', shake: -5, crosshairSize: 50 },
      progress: { xp: -20, currency: -1 },
      stats: { shots: -5, rounds: 'x' },
    });
    expect(save.settings.masterVolume).toBe(1);
    expect(save.settings.quality).toBe('high');
    expect(save.settings.shake).toBe(0);
    expect(save.settings.crosshairSize).toBe(2);
    expect(save.progress.xp).toBe(0);
    expect(save.stats.shots).toBe(0);
  });

  it('round-trips through storage', () => {
    const storage = new MemoryStorage();
    const save = createDefaultSave();
    save.stats.rounds = 4;
    save.progress.xp = 1234;
    expect(persistSave(storage, save)).toBe(true);
    const loaded = loadSave(storage);
    expect(loaded.save.stats.rounds).toBe(4);
    expect(loaded.save.progress.level).toBe(2);
  });

  it('recovers from corrupted storage', () => {
    const storage = new MemoryStorage();
    storage.corrupt();
    const loaded = loadSave(storage);
    expect(loaded.save.version).toBe(3);
    expect(loaded.save.stats.rounds).toBe(0);
  });
});

describe('applyRun', () => {
  it('updates stats, xp, currency and highscores', () => {
    const save = createDefaultSave();
    const result = applyRun(save, {
      metrics: metrics(),
      mode: 'classic',
      map: 'nebelfog',
      seed: 42,
      date: '2026-12-03',
    });
    expect(result.save.stats.rounds).toBe(1);
    expect(result.save.stats.hits).toBe(40);
    expect(result.save.stats.shots).toBe(45);
    expect(result.save.stats.targets['flatterer']).toBe(30);
    expect(result.save.scores.length).toBe(1);
    expect(result.save.scores[0]?.score).toBe(12000);
    expect(result.save.progress.xp).toBeGreaterThan(0);
    expect(result.save.progress.currency).toBeGreaterThan(0);
    expect(result.notifications.newAchievements).toContain('firstBlood');
    expect(result.summary.rank).toMatch(/^(D|C|B|A|S|SS|SSS)$/);
  });

  it('levels the player up and announces unlocks', () => {
    const save = createDefaultSave();
    const result = applyRun(save, {
      metrics: metrics({ score: 90000, hits: 120, perfects: 40, bestCombo: 60 }),
      mode: 'classic',
      map: 'nebelfog',
      seed: 7,
      date: '2026-12-03',
    });
    expect(result.save.progress.level).toBeGreaterThan(1);
    expect(result.notifications.levelUps.length).toBeGreaterThan(0);
    expect(result.save.progress.unlocked.length).toBeGreaterThan(0);
  });

  it('evaluates challenges and records the daily streak', () => {
    const save = createDefaultSave();
    save.stats.dailyDays = ['2026-12-02'];
    save.stats.dailyStreak = 1;
    const result = applyRun(save, {
      metrics: metrics({ flawless20: true, perfectStreakMax: 6, chainMax: 5 }),
      mode: 'daily',
      map: 'nebelfog',
      seed: 99,
      date: '2026-12-03',
    });
    expect(result.notifications.newChallenges).toContain('flawless20');
    expect(result.notifications.newChallenges).toContain('perfect5');
    expect(result.save.daily.date).toBe('2026-12-03');
    expect(result.save.daily.seed).toBe(99);
    expect(result.save.stats.dailyStreak).toBe(2);
  });

  it('keeps the best score across runs', () => {
    let save = createDefaultSave();
    save = applyRun(save, {
      metrics: metrics({ score: 20000 }),
      mode: 'classic',
      map: 'nebelfog',
      seed: 1,
      date: '2026-12-03',
    }).save;
    const second = applyRun(save, {
      metrics: metrics({ score: 5000 }),
      mode: 'classic',
      map: 'nebelfog',
      seed: 2,
      date: '2026-12-03',
    });
    expect(second.save.stats.bestScore).toBe(20000);
    expect(second.save.scores.length).toBe(2);
  });
});

describe('helpers', () => {
  it('reports xp progress toward the next level', () => {
    const save: SaveData = createDefaultSave();
    save.progress.xp = 500;
    expect(xpToNext(save).needed).not.toBeNull();
    save.progress.xp = 0;
    expect(xpToNext(save).current).toBe(0);
  });

  it('resets stats without wiping settings', () => {
    const save = createDefaultSave();
    save.stats.rounds = 9;
    save.settings.musicVolume = 0.2;
    resetStats(save);
    expect(save.stats.rounds).toBe(0);
    expect(save.settings.musicVolume).toBe(0.2);
  });

  it('unlocks cosmetics for the dev option', () => {
    const save = unlockEverything(createDefaultSave());
    expect(save.progress.level).toBeGreaterThanOrEqual(10);
    expect(save.progress.unlocked).toContain('rainbow');
  });
});
