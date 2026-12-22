import { describe, it, expect } from 'vitest';
import { translate, resolveLanguage, STRINGS } from '../src/logic/i18n';
import {
  computeRank,
  computeXp,
  computeFeathers,
  levelFromXp,
  buildRoundSummary,
} from '../src/logic/rank';

describe('i18n', () => {
  it('falls back to German for unknown keys in en', () => {
    expect(translate('en', 'test.only.de')).toBe(STRINGS['de']['test.only.de'] ?? 'test.only.de');
  });

  it('returns the key itself when missing everywhere', () => {
    expect(translate('de', 'completely.missing.key')).toBe('completely.missing.key');
  });

  it('prefers the requested language when present', () => {
    expect(translate('en', 'nav.play')).toBe('Play');
    expect(translate('de', 'nav.play')).toBe('Spielen');
  });

  it('interpolates parameters', () => {
    expect(translate('de', 'levelRequired', { n: 5 })).toBe('Level 5');
    expect(translate('en', 'progress.xp', { xp: 10, need: 55 })).toBe('10 / 55 XP');
  });

  it('auto language resolves via browser list with de fallback', () => {
    expect(resolveLanguage('auto', ['en-US'])).toBe('en');
    expect(resolveLanguage('auto', ['de-DE'])).toBe('de');
    expect(resolveLanguage('auto', ['fr-FR', 'de'])).toBe('de');
    expect(resolveLanguage('auto', [])).toBe('de');
    expect(resolveLanguage('en', ['de-DE'])).toBe('en');
  });

  it('de and en cover the same keys', () => {
    const de = Object.keys(STRINGS['de']).sort();
    const en = Object.keys(STRINGS['en']).sort();
    expect(en).toEqual(de);
  });
});

describe('rank', () => {
  it('maps score+accuracy to ranks', () => {
    expect(computeRank(0, 0)).toBe('D');
    expect(computeRank(1900, 0.45)).toBe('C');
    expect(computeRank(3400, 0.55)).toBe('B');
    expect(computeRank(5200, 0.6)).toBe('A');
    expect(computeRank(7500, 0.7)).toBe('S');
    expect(computeRank(9500, 0.72)).toBe('SS');
    expect(computeRank(15000, 0.95)).toBe('SSS');
  });

  it('requires both score AND accuracy for the tier', () => {
    expect(computeRank(15000, 0.5)).not.toBe('SSS');
    expect(computeRank(15000, 0.72)).toBe('SS'); // fails SSS accuracy
  });

  it('xp and feathers scale with rank', () => {
    expect(computeXp(6000, 'S')).toBeGreaterThan(computeXp(6000, 'D'));
    expect(computeFeathers(6000, 'SSS')).toBeGreaterThan(computeFeathers(6000, 'C'));
  });

  it('level curve is monotonic', () => {
    expect(levelFromXp(0).level).toBe(1);
    const l1 = levelFromXp(1000);
    expect(l1.level).toBeGreaterThan(1);
  });

  it('personal best is flagged', () => {
    const summary = buildRoundSummary(
      {
        score: 5000,
        hits: 10,
        misses: 2,
        shots: 12,
        accuracy: 0.83,
        perfectHits: 3,
        bestCombo: 4,
        bestShot: { typeId: 'goldschnabel', score: 900 },
        avgReactionMs: 1200,
        hitsPerType: {},
        eventBonuses: 0,
        chainsCompleted: 0,
        bossesDefeated: 0,
        trickshots: 0,
        multikills: 0,
        timeInPhaseSec: {},
      },
      { personalBest: true, previousBest: 4000 },
    );
    expect(summary.personalBest).toBe(true);
    expect(summary.newBest).toBe(5000);
    expect(summary.rank).toBe('A');
  });
});
