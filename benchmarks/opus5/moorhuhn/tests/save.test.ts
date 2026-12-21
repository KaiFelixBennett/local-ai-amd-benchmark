import { afterEach, describe, expect, it, vi } from 'vitest';
import { migrateSave } from '../src/save/migrations';
import { DEFAULT_KEYBINDS, defaultSave, SAVE_VERSION, type SaveData } from '../src/save/schema';
import { MemoryStorage, SAVE_KEY, SaveStore } from '../src/save/store';

type WithoutTimestamps = Omit<SaveData, 'createdAt' | 'updatedAt'>;
const strip = (d: SaveData): WithoutTimestamps => {
  const { createdAt: _c, updatedAt: _u, ...rest } = d;
  return rest;
};

describe('migrateSave – invalid input', () => {
  it('returns defaults for null, primitives, arrays and garbage', () => {
    const defaults = strip(defaultSave());
    for (const raw of [null, undefined, 42, 'save', true, [], [1, 2, 3], () => 0]) {
      const r = migrateSave(raw);
      expect(r.version).toBe(SAVE_VERSION);
      expect(strip(r)).toEqual(defaults);
    }
  });

  it('normalises an object without version against defaults', () => {
    const r = migrateSave({ whatever: 1, settings: 'nope', profile: 7 });
    expect(strip(r)).toEqual(strip(defaultSave()));
  });
});

describe('migrateSave – v1', () => {
  it('upgrades the prototype shape to the current version', () => {
    const r = migrateSave({ version: 1, highscore: 1234, volume: 0.5, lang: 'en' });
    expect(r.version).toBe(3);
    expect(r.settings.language).toBe('en');
    expect(r.settings.volumes.master).toBe(0.5);
    expect(r.highscores['classic:nebelmoor']).toHaveLength(1);
    expect(r.highscores['classic:nebelmoor']![0]).toMatchObject({
      score: 1234,
      mode: 'classic',
      map: 'nebelmoor',
    });
    expect(r.profile.xp).toBe(0);
    expect(r.settings.keybinds).toEqual(DEFAULT_KEYBINDS);
  });

  it('sanitises invalid v1 values', () => {
    const r = migrateSave({ version: 1, highscore: -50, volume: 7, lang: 'fr' });
    expect(r.settings.language).toBe('auto');
    expect(r.settings.volumes.master).toBe(1);
    expect(r.highscores['classic:nebelmoor']![0]!.score).toBe(0);
  });
});

describe('migrateSave – v2', () => {
  const v2 = {
    version: 2,
    settings: { master: 0.3, music: 0.4, sfx: 0.5, language: 'de', quality: 'medium' },
    highscores: {
      classic: [
        { score: 500, date: '2024-01-01T00:00:00.000Z' },
        { score: 9000, date: '2024-01-02T00:00:00.000Z' },
        { score: 1500, date: '2024-01-03T00:00:00.000Z' },
      ],
    },
    xp: 4321,
  };

  it('carries values over into the v3 structure', () => {
    const r = migrateSave(v2);
    expect(r.version).toBe(3);
    expect(r.settings.volumes).toMatchObject({ master: 0.3, music: 0.4, sfx: 0.5 });
    expect(r.settings.language).toBe('de');
    expect(r.settings.quality).toBe('medium');
    expect(r.profile.xp).toBe(4321);
    const list = r.highscores['classic:nebelmoor']!;
    expect(list.map((e) => e.score)).toEqual([9000, 1500, 500]);
    expect(list[0]!.date).toBe('2024-01-02T00:00:00.000Z');
  });

  it('keeps per-mode highscore lists for known modes', () => {
    const r = migrateSave({ ...v2, highscores: { blitz: [{ score: 77, date: 'x' }] } });
    expect(r.highscores['blitz:nebelmoor']![0]!.score).toBe(77);
    expect(r.highscores['blitz:nebelmoor']![0]!.mode).toBe('blitz');
  });

  it('clamps out-of-range v2 settings and rejects invalid enums', () => {
    const r = migrateSave({
      version: 2,
      settings: { master: 3, music: -1, sfx: 'loud', language: 'xx', quality: 'ultra' },
      xp: -10,
    });
    expect(r.settings.volumes.master).toBe(1);
    expect(r.settings.volumes.music).toBe(0);
    expect(r.settings.volumes.sfx).toBe(defaultSave().settings.volumes.sfx);
    expect(r.settings.language).toBe('auto');
    expect(r.settings.quality).toBe('high');
    expect(r.profile.xp).toBe(0);
  });

  it('an unknown mode list does not wipe the classic highscores', () => {
    const r = migrateSave({ ...v2, highscores: { ...v2.highscores, arcadeXL: [{ score: 1, date: 'x' }] } });
    const scores = (r.highscores['classic:nebelmoor'] ?? []).map((e) => e.score);
    expect(scores).toContain(9000);
    expect(scores).toContain(1500);
    expect(scores).toContain(500);
  });
});

describe('migrateSave – v3 normalisation', () => {
  it('clamps out-of-range numbers', () => {
    const r = migrateSave({
      version: 3,
      settings: {
        volumes: { master: 5, music: -2, sfx: 0.25, ambience: Number.NaN },
        screenshake: 9,
        particles: -1,
        crosshairSize: 10,
        gamepadSensitivity: 0,
      },
      profile: { xp: -100, quills: -5 },
      stats: { bestAccuracy: 3, roundsPlayed: -1, fastestReactionMs: 180 },
    });
    expect(r.settings.volumes).toEqual({
      master: 1,
      music: 0,
      sfx: 0.25,
      ambience: defaultSave().settings.volumes.ambience,
    });
    expect(r.settings.screenshake).toBe(1);
    expect(r.settings.particles).toBe(0);
    expect(r.settings.crosshairSize).toBe(2);
    expect(r.settings.gamepadSensitivity).toBe(0.3);
    expect(r.profile.xp).toBe(0);
    expect(r.profile.quills).toBe(0);
    expect(r.stats.bestAccuracy).toBe(1);
    expect(r.stats.roundsPlayed).toBe(0);
    expect(r.stats.fastestReactionMs).toBe(180);
  });

  it('ignores unknown fields', () => {
    const r = migrateSave({ version: 3, hacked: true, settings: { bogus: 1 }, profile: { cheat: 'yes' } });
    expect(Object.keys(r)).not.toContain('hacked');
    expect(Object.keys(r.settings)).not.toContain('bogus');
    expect(Object.keys(r.profile)).not.toContain('cheat');
  });

  it('sorts highscores descending, caps them at 10 and sanitises entries', () => {
    const list = Array.from({ length: 15 }, (_, i) => ({
      score: (i * 7919) % 1000,
      rank: 'Z',
      accuracy: 2,
      map: 'atlantis',
      mode: 'classic',
      date: 'd',
    }));
    const r = migrateSave({
      version: 3,
      highscores: { 'classic:nebelmoor': [...list, 'junk', null], broken: 'nope' },
    });
    const out = r.highscores['classic:nebelmoor']!;
    expect(out).toHaveLength(10);
    const scores = out.map((e) => e.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(scores[0]).toBe(Math.max(...list.map((e) => e.score)));
    for (const e of out) {
      expect(e.rank).toBe('D');
      expect(e.accuracy).toBe(1);
      expect(e.map).toBe('nebelmoor');
    }
    expect(r.highscores.broken).toBeUndefined();
  });

  it('drops invalid daily keys and records', () => {
    const rec = { best: 100, rank: 'A', attempts: 2, map: 'mondbruch', modifier: 'foggy' };
    const r = migrateSave({
      version: 3,
      daily: {
        '2026-09-15': rec,
        '2026-9-15': rec,
        garbage: rec,
        '2026-09-16': 'nope',
        '2026-09-17': { best: -3, rank: 'Q' },
      },
    });
    expect(Object.keys(r.daily)).toEqual(['2026-09-15', '2026-09-17']);
    expect(r.daily['2026-09-15']).toEqual(rec);
    expect(r.daily['2026-09-17']).toMatchObject({ best: 0, rank: 'D', map: 'nebelmoor', modifier: 'none' });
  });

  it('sanitises keybinds', () => {
    const r = migrateSave({
      version: 3,
      settings: {
        keybinds: {
          fire: ['KeyX', 5, null, 'KeyY', 'KeyZ', 'KeyW'],
          reload: 'KeyR',
          pause: [],
          panLeft: [1, 2],
          jump: ['Space'],
        },
      },
    });
    const kb = r.settings.keybinds;
    expect(kb.fire).toEqual(['KeyX', 'KeyY', 'KeyZ']);
    expect(kb.reload).toEqual(DEFAULT_KEYBINDS.reload);
    expect(kb.pause).toEqual(DEFAULT_KEYBINDS.pause);
    expect(kb.panLeft).toEqual(DEFAULT_KEYBINDS.panLeft);
    expect(Object.keys(kb).sort()).toEqual(Object.keys(DEFAULT_KEYBINDS).sort());
  });

  it('keeps default cosmetics and removes duplicates', () => {
    const r = migrateSave({
      version: 3,
      profile: { ownedCosmetics: ['skin:moss', 'skin:moss', 'crosshair:classic', 3] },
    });
    const owned = r.profile.ownedCosmetics;
    expect(new Set(owned).size).toBe(owned.length);
    for (const c of defaultSave().profile.ownedCosmetics) expect(owned).toContain(c);
    expect(owned).toContain('skin:moss');
  });

  it('is idempotent for an already current save', () => {
    const once = migrateSave({ version: 1, highscore: 10, volume: 0.2, lang: 'de' });
    expect(migrateSave(JSON.parse(JSON.stringify(once)))).toEqual(once);
  });
});

describe('SaveStore', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('loads defaults from empty storage', () => {
    const store = new SaveStore(new MemoryStorage());
    expect(strip(store.data)).toEqual(strip(defaultSave()));
  });

  it('round-trips an immediate update through the storage', () => {
    const storage = new MemoryStorage();
    const store = new SaveStore(storage);
    store.update((d) => {
      d.profile.xp = 777;
      d.settings.language = 'en';
      d.daily['2026-09-15'] = { best: 1, rank: 'B', attempts: 1, map: 'nebelmoor', modifier: 'none' };
    }, true);
    expect(storage.getItem(SAVE_KEY)).not.toBeNull();

    const reloaded = new SaveStore(storage);
    expect(reloaded.data.profile.xp).toBe(777);
    expect(reloaded.data.settings.language).toBe('en');
    expect(reloaded.data.daily['2026-09-15']?.rank).toBe('B');
    expect(reloaded.data).toEqual(store.data);
  });

  it('debounces non-immediate updates', () => {
    vi.useFakeTimers();
    const storage = new MemoryStorage();
    const store = new SaveStore(storage);
    store.update((d) => {
      d.profile.quills = 5;
    });
    expect(storage.getItem(SAVE_KEY)).toBeNull();
    vi.advanceTimersByTime(1000);
    expect(new SaveStore(storage).data.profile.quills).toBe(5);
  });

  it('notifies subscribers', () => {
    const store = new SaveStore(new MemoryStorage());
    const seen: number[] = [];
    const off = store.subscribe((d) => seen.push(d.profile.xp));
    store.update((d) => {
      d.profile.xp = 1;
    }, true);
    off();
    store.update((d) => {
      d.profile.xp = 2;
    }, true);
    expect(seen).toEqual([1]);
  });

  it('falls back to defaults on corrupt JSON and keeps a backup', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const storage = new MemoryStorage();
    storage.setItem(SAVE_KEY, '{not valid json');
    const store = new SaveStore(storage);
    expect(strip(store.data)).toEqual(strip(defaultSave()));
    expect(storage.getItem(`${SAVE_KEY}.corrupt-backup`)).toBe('{not valid json');
  });

  it('migrates an old save found in storage', () => {
    const storage = new MemoryStorage();
    storage.setItem(SAVE_KEY, JSON.stringify({ version: 1, highscore: 999, volume: 0.1, lang: 'en' }));
    const store = new SaveStore(storage);
    expect(store.data.version).toBe(3);
    expect(store.data.highscores['classic:nebelmoor']![0]!.score).toBe(999);
  });

  it('reset keeps the settings but clears progress', () => {
    const store = new SaveStore(new MemoryStorage());
    store.update((d) => {
      d.profile.xp = 5000;
      d.settings.language = 'en';
    }, true);
    store.reset();
    expect(store.data.profile.xp).toBe(0);
    expect(store.data.settings.language).toBe('en');
  });
});
