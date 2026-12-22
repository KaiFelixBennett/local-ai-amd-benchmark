import { describe, expect, it } from 'vitest';
import { createDailyRng, dailyChallengeSeed, isValidDateKey, utcDateKey } from '../src/core/daily';

describe('Daily-Challenge-Seed', () => {
  it('erzeugt UTC-Datumsschlüssel korrekt', () => {
    expect(utcDateKey(new Date('2026-12-21T23:59:59Z'))).toBe('2026-12-21');
    expect(utcDateKey(new Date('2026-01-02T00:00:00Z'))).toBe('2026-01-02');
    expect(isValidDateKey('2026-12-21')).toBe(true);
    expect(isValidDateKey('21.12.2026')).toBe(false);
  });

  it('liefert für Tag und Karte identische reproduzierbare Ergebnisse', () => {
    const seedA = dailyChallengeSeed('2026-12-21', 'nebelmoor');
    const seedB = dailyChallengeSeed('2026-12-21', 'nebelmoor');
    expect(seedA).toBe(seedB);
    expect(seedA).toBeGreaterThan(0);
    const rngA = createDailyRng('2026-12-21', 'nebelmoor');
    const rngB = createDailyRng('2026-12-21', 'nebelmoor');
    expect(Array.from({ length: 30 }, () => rngA.next())).toEqual(Array.from({ length: 30 }, () => rngB.next()));
  });

  it('unterscheidet sich nach Datum und Karte', () => {
    const day1 = dailyChallengeSeed('2026-12-21', 'nebelmoor');
    const day2 = dailyChallengeSeed('2026-12-22', 'nebelmoor');
    const otherMap = dailyChallengeSeed('2026-12-21', 'mondbruch');
    expect(day1).not.toBe(day2);
    expect(day1).not.toBe(otherMap);
  });
});
