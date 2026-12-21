import { describe, expect, it } from 'vitest';
import { de } from '../src/i18n/de';
import { en } from '../src/i18n/en';
import { detectLanguage, I18n, interpolate, translate } from '../src/i18n/index';
import type { Lang } from '../src/game/types';

describe('detectLanguage', () => {
  it('maps browser tags to supported languages', () => {
    expect(detectLanguage(['de-AT'])).toBe('de');
    expect(detectLanguage(['en-GB'])).toBe('en');
    expect(detectLanguage(['EN-us'])).toBe('en');
    expect(detectLanguage(['fr', 'en-US'])).toBe('en');
    expect(detectLanguage(['fr', 'de-CH', 'en'])).toBe('de');
  });

  it('falls back to German', () => {
    expect(detectLanguage(['fr'])).toBe('de');
    expect(detectLanguage([])).toBe('de');
    expect(detectLanguage(undefined)).toBe('de');
  });
});

describe('interpolate', () => {
  it('replaces known params and keeps unknown placeholders', () => {
    expect(interpolate('Hallo {name}, {unknown}!', { name: 'Kai' })).toBe('Hallo Kai, {unknown}!');
    expect(interpolate('{n} Punkte, {n} total', { n: 42 })).toBe('42 Punkte, 42 total');
    expect(interpolate('{a}{b}', { a: 0, b: '' })).toBe('0');
  });

  it('returns the template unchanged without params', () => {
    expect(interpolate('x {y}')).toBe('x {y}');
  });

  it('does not treat inherited properties as params', () => {
    expect(interpolate('{toString}', {})).toBe('{toString}');
  });
});

describe('translate fallback chain', () => {
  const dicts: Record<Lang, Partial<Record<string, string>>> = {
    de: { greet: 'Hallo {name}', onlyDe: 'Nur Deutsch {n}', both: 'Beide' },
    en: { greet: 'Hello {name}', both: 'Both' },
  };

  it('uses the requested language when available', () => {
    expect(translate('en', 'greet', { name: 'Kai' }, dicts)).toBe('Hello Kai');
    expect(translate('de', 'greet', { name: 'Kai' }, dicts)).toBe('Hallo Kai');
    expect(translate('en', 'both', undefined, dicts)).toBe('Both');
  });

  it('falls back to German when missing in English', () => {
    expect(translate('en', 'onlyDe', undefined, dicts)).toBe('Nur Deutsch {n}');
  });

  it('falls back to the key when missing everywhere', () => {
    expect(translate('en', 'missing.key', undefined, dicts)).toBe('missing.key');
    expect(translate('de', 'missing.key', undefined, dicts)).toBe('missing.key');
  });

  it('applies params after fallback', () => {
    expect(translate('en', 'onlyDe', { n: 3 }, dicts)).toBe('Nur Deutsch 3');
    expect(translate('en', 'key.{n}', { n: 7 }, dicts)).toBe('key.7');
  });
});

describe('real dictionaries', () => {
  it('every English key exists in German (no orphan keys)', () => {
    const orphans = Object.keys(en).filter((k) => !(k in de));
    expect(orphans).toEqual([]);
  });

  it('every German entry is a non-empty string', () => {
    for (const [k, v] of Object.entries(de)) {
      expect(typeof v, k).toBe('string');
      expect(v.length, k).toBeGreaterThan(0);
    }
  });

  it('I18n uses the real dictionaries', () => {
    const i = new I18n('en');
    const key = Object.keys(de)[0] as keyof typeof de;
    expect(i.t(key)).toBe(en[key] ?? de[key]);
    expect(i.has(key)).toBe(true);
    expect(i.has('definitely.not.a.key')).toBe(false);
    expect(i.tx('definitely.not.a.key')).toBe('definitely.not.a.key');
    expect(i.percent(0.456)).toBe('46%');
  });

  it('I18n notifies language changes once', () => {
    const i = new I18n('de');
    const seen: Lang[] = [];
    i.onChange((l) => seen.push(l));
    i.setLang('de');
    i.setLang('en');
    i.setLang('en');
    expect(seen).toEqual(['en']);
    expect(i.lang).toBe('en');
  });
});
