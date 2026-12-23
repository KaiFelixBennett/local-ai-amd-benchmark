import { describe, it, expect } from 'vitest';
import { translate, translateAll, allKeys } from '../src/core/i18n';

describe('i18n', () => {
  it('translates known keys in both languages', () => {
    expect(translate('en', 'menu.play')).toBeTruthy();
    expect(translate('de', 'menu.play')).toBeTruthy();
    expect(translate('en', 'menu.play')).not.toBe(translate('de', 'menu.play'));
  });

  it('falls back to English for unknown keys', () => {
    expect(translate('de', 'does.not.exist')).toBe('does.not.exist');
  });

  it('de dict covers every en key (no silent gaps in German)', () => {
    const enKeys = allKeys().filter((k) => {
      // still unknown in en? then it is not a real key — excluded
      return translate('en', k) !== k;
    });
    const missing = enKeys.filter((k) => translate('de', k) === k);
    expect(missing).toEqual([]);
  });

  it('translateAll returns a map for known keys', () => {
    const all = translateAll('en', ['menu.play', 'menu.maps']);
    expect(Object.keys(all)).toEqual(['menu.play', 'menu.maps']);
  });

  it('allKeys returns a non-empty list', () => {
    expect(allKeys().length).toBeGreaterThan(100);
  });
});
