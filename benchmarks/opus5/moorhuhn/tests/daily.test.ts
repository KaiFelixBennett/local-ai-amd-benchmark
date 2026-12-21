import { describe, expect, it } from 'vitest';
import { MAP_IDS } from '../src/game/config/maps';
import {
  DAILY_MODIFIERS,
  dailySeed,
  dailySetup,
  localDateKey,
  modifierById,
} from '../src/game/systems/daily';

describe('localDateKey', () => {
  it('formats YYYY-MM-DD with zero padding in local time', () => {
    expect(localDateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(localDateKey(new Date(2026, 8, 9, 23, 59, 59))).toBe('2026-09-09');
    expect(localDateKey(new Date(2026, 11, 31, 0, 0, 1))).toBe('2026-12-31');
    expect(localDateKey(new Date(2030, 9, 10))).toBe('2030-10-10');
  });
});

describe('dailySeed', () => {
  it('is stable per date key and differs across dates', () => {
    expect(dailySeed('2026-09-15')).toBe(dailySeed('2026-09-15'));
    expect(dailySeed('2026-09-15')).not.toBe(dailySeed('2026-09-16'));
  });

  it('gives distinct seeds for a whole year', () => {
    const seeds = new Set<number>();
    for (let d = 0; d < 365; d++) seeds.add(dailySeed(localDateKey(new Date(2026, 0, 1 + d))));
    expect(seeds.size).toBe(365);
  });
});

describe('dailySetup', () => {
  it('is deterministic for the same day regardless of the time of day', () => {
    const morning = dailySetup(new Date(2026, 8, 15, 0, 1));
    const evening = dailySetup(new Date(2026, 8, 15, 23, 59));
    expect(morning).toEqual(dailySetup(new Date(2026, 8, 15, 0, 1)));
    expect(evening).toEqual(morning);
    expect(morning.dateKey).toBe('2026-09-15');
    expect(morning.seed).toBe(dailySeed('2026-09-15'));
  });

  it('uses a different seed on a different day', () => {
    expect(dailySetup(new Date(2026, 8, 16)).seed).not.toBe(dailySetup(new Date(2026, 8, 15)).seed);
  });

  it('always yields a valid map and modifier, with variety across days', () => {
    const maps = new Set<string>();
    const mods = new Set<string>();
    for (let d = 0; d < 60; d++) {
      const s = dailySetup(new Date(2026, 0, 1 + d));
      expect(MAP_IDS).toContain(s.map);
      expect(DAILY_MODIFIERS).toContain(s.modifier);
      maps.add(s.map);
      mods.add(s.modifier.id);
    }
    expect(maps.size).toBeGreaterThan(1);
    expect(mods.size).toBeGreaterThan(2);
  });

  it('modifierById finds modifiers', () => {
    for (const m of DAILY_MODIFIERS) expect(modifierById(m.id)).toBe(m);
  });
});
