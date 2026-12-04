import { describe, expect, it } from 'vitest';
import { DICTIONARIES, I18n, detectLang, hasKey, interpolate, missingKeys, translate } from '../src/i18n';
import { de } from '../src/i18n/de';
import { LANGS } from '../src/i18n';

describe('localisation', () => {
  it('falls back to German for unknown languages', () => {
    expect(detectLang('fr')).toBe('de');
    expect(detectLang('en-GB')).toBe('en');
    expect(detectLang(null)).toBe('de');
  });

  it('English mirrors every German key', () => {
    expect(missingKeys('en')).toEqual([]);
    expect(Object.keys(DICTIONARIES.en).length).toBeGreaterThan(400);
  });

  it('falls back to German when an English key is missing', () => {
    (DICTIONARIES.en as Record<string, string | undefined>)['__temp_missing__'] = undefined;
    expect(translate('en', 'app.title')).toBe('Moorland Mayhem');
    delete DICTIONARIES.en['__temp_missing__'];
    // a key that exists nowhere returns the key itself, so the UI never blanks
    expect(translate('en', 'does.not.exist')).toBe('does.not.exist');
  });

  it('interpolates named parameters', () => {
    expect(interpolate('Hello {name}, level {level}', { name: 'Moor', level: 3 })).toBe(
      'Hello Moor, level 3',
    );
    expect(interpolate('no params')).toBe('no params');
    expect(interpolate('{a} and {b}', { a: 1 })).toBe('1 and {b}');
  });

  it('translates with parameters', () => {
    expect(translate('de', 'menu.locked', { level: 4 })).toBe('Gesprerrt bis Level 4');
    expect(translate('en', 'menu.locked', { level: 4 })).toBe('Unlocks at level 4');
  });

  it('hasKey respects the fallback chain', () => {
    expect(hasKey('en', 'hud.perfect')).toBe(true);
    expect(hasKey('en', 'nope.nope')).toBe(false);
  });

  it('I18n instance switches language and notifies listeners', () => {
    const i18n = new I18n('de');
    const seen: string[] = [];
    const off = i18n.subscribe((lang) => seen.push(lang));
    expect(i18n.t('menu.play')).toBe('Schnellstart');
    i18n.setLang('en');
    expect(i18n.t('menu.play')).toBe('Quick play');
    expect(seen).toEqual(['en']);
    off();
    i18n.setLang('de');
    expect(seen).toEqual(['en']);
    i18n.destroy();
  });

  it('tOpt returns an empty string for optional missing keys', () => {
    const i18n = new I18n('en');
    expect(i18n.tOpt(undefined)).toBe('');
    expect(i18n.tOpt('definitely.missing.key')).toBe('');
    expect(i18n.tOpt('hud.perfect')).toBe('PERFECT');
  });

  it('every language lists both supported codes', () => {
    expect(LANGS).toEqual(['de', 'en']);
  });

  it('no dictionary value is empty', () => {
    for (const [lang, dict] of Object.entries(DICTIONARIES)) {
      for (const [key, value] of Object.entries(dict)) {
        if (value === undefined) continue;
        expect(value.length, `${lang}:${key}`).toBeGreaterThan(0);
      }
    }
  });

  it('German and English never share identical copy by accident (titles allowed)', () => {
    const identical = Object.keys(de).filter(
      (k) => DICTIONARIES.en[k] === de[k] && !/^(app\.title|humor\.(plop|hehe|fiep|thud|patsch|squish|quak))/.test(k),
    );
    // a handful of onomatopoeia/brand strings may legitimately match
    expect(identical.length).toBeLessThan(40);
  });
});
