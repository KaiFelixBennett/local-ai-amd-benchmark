import { describe, expect, it } from 'vitest';
import {
  SAVE_KEY,
  SAVE_VERSION,
  SaveManager,
  defaultSave,
  levelForXp,
  migrate,
  xpForLevel,
  type StorageLike,
} from '../src/core/save';
import type { RoundSummary } from '../src/types';

class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}

const summary: RoundSummary = {
  modeId: 'classic',
  mapId: 'moor',
  seed: 1,
  score: 5000,
  shots: 30,
  hits: 24,
  misses: 6,
  accuracy: 0.8,
  perfectHits: 4,
  maxCombo: 9,
  bestHit: 640,
  avgReactionMs: 400,
  targetsByType: { flatterer: 14, goldbill: 1 },
  bossesDefeated: 0,
  eventBonus: 300,
  chainsCompleted: 1,
  longestChain: 5,
  durationMs: 120_000,
  finishedAt: 1000,
  rank: 'A',
  xpEarned: 120,
};

describe('Savegame-Migration', () => {
  it('defaults bei leeren/beschädigten Daten', () => {
    expect(migrate(undefined).version).toBe(SAVE_VERSION);
    expect(migrate('kaputt').version).toBe(SAVE_VERSION);
    expect(migrate({ version: 99 }).version).toBe(SAVE_VERSION);
  });

  it('v1 → aktuelle Version: Highscores & Volume-Einstellung', () => {
    const v1 = {
      version: 1,
      settings: { volume: 0.5, lang: 'en' },
      highscores: [{ score: 999, date: 555 }],
      achievements: ['first_round'],
    };
    const out = migrate(v1);
    expect(out.version).toBe(SAVE_VERSION);
    expect(out.settings.master).toBe(0.5);
    expect(out.settings.lang).toBe('en');
    expect(out.highscores[0]?.score).toBe(999);
    expect(out.achievements).toEqual(['first_round']);
    expect(out.profile.level).toBe(1);
  });

  it('v2 → v3: Profil wird ergänzt, alte Highscores bleiben', () => {
    const v2 = {
      version: 2,
      settings: {},
      highscores: [
        { modeId: 'classic', mapId: 'moor', score: 4000, rank: 'B', finishedAt: 1 },
      ],
      achievements: [],
      lifetime: { rounds: 3 },
    };
    const out = migrate(v2);
    expect(out.version).toBe(SAVE_VERSION);
    expect(out.highscores[0]?.score).toBe(4000);
    expect(out.lifetime.rounds).toBe(3);
    expect(out.profile.unlockedModes).toContain('classic');
  });

  it('Einstellungen werden normalisiert (clamp)', () => {
    const out = migrate({
      version: 3,
      settings: { master: 42, crosshairColor: 'nope', quality: 'ultra' },
    });
    expect(out.settings.master).toBe(1);
    expect(out.settings.crosshairColor).toBe(defaultSave().settings.crosshairColor);
    expect(out.settings.quality).toBe('high');
  });
});

describe('SaveManager', () => {
  it('Persistenz über Reload (gleiches Storage)', () => {
    const storage = new MemoryStorage();
    const sm = new SaveManager(storage);
    sm.mutate((d) => {
      d.profile.level = 7;
    });
    const sm2 = new SaveManager(storage);
    expect(sm2.data_.profile.level).toBe(7);
  });

  it('registerRound: Highscore, Daily-Best, XP/Level', () => {
    const sm = new SaveManager(new MemoryStorage());
    const r1 = sm.registerRound(summary, '2026-11-05');
    expect(r1.newBest).toBe(true);
    expect(r1.newDailyBest).toBe(true);
    expect(sm.data_.highscores[0]?.score).toBe(5000);
    expect(sm.data_.daily['2026-11-05']).toBe(5000);
    const lower = { ...summary, score: 1000, xpEarned: 10 };
    const r2 = sm.registerRound(lower, '2026-11-05');
    expect(r2.newBest).toBe(false);
    expect(r2.newDailyBest).toBe(false);
    expect(sm.data_.daily['2026-11-05']).toBe(5000);
    expect(sm.data_.profile.xp).toBe(130);
    expect(sm.data_.lifetime.rounds).toBe(2);
  });

  it('irreparables Storage-Material crasht nicht', () => {
    const broken: StorageLike = {
      getItem: () => '{invalid json',
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => undefined,
    };
    const sm = new SaveManager(broken);
    expect(sm.data_.version).toBe(SAVE_VERSION);
    expect(() => sm.flush()).not.toThrow();
  });

  it('SAVE_KEY bleibt stabil', () => {
    expect(SAVE_KEY).toBe('moorland-mayhem-save');
  });
});

describe('Levelkurve', () => {
  it('xpForLevel monoton steigend', () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(2)).toBeGreaterThan(xpForLevel(1));
    expect(xpForLevel(10)).toBeGreaterThan(xpForLevel(9));
  });
  it('levelForXp invers konsistent', () => {
    expect(levelForXp(0)).toBe(1);
    const xp = xpForLevel(5);
    expect(levelForXp(xp)).toBe(5);
    expect(levelForXp(xp - 1)).toBe(4);
  });
});
