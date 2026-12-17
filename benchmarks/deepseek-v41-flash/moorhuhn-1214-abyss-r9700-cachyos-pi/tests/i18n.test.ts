import { describe, expect, it } from 'vitest';
import { interpolate, resolveLanguage, translate } from '../src/core/i18n';

describe('localization fallbacks', () => {
  it('picks browser language with German fallback', () => {
    expect(resolveLanguage('auto', 'de-DE')).toBe('de');
    expect(resolveLanguage('auto', 'en-US')).toBe('en');
    expect(resolveLanguage('auto', 'fr-FR')).toBe('de');
    expect(resolveLanguage('auto', '')).toBe('de');
    expect(resolveLanguage('en', 'de-DE')).toBe('en');
    expect(resolveLanguage('de', 'en-US')).toBe('de');
  });

  it('falls back to German then to the key and interpolates variables', () => {
    const dict = {
      de: { greeting: 'Hallo {name}', onlyDe: 'Nur Deutsch' },
      en: { greeting: 'Hello {name}' },
    };
    expect(translate(dict, 'en', 'greeting', { name: 'Kai' })).toBe('Hello Kai');
    expect(translate(dict, 'en', 'onlyDe')).toBe('Nur Deutsch');
    expect(translate(dict, 'en', 'missing.key')).toBe('missing.key');
    expect(translate(dict, 'de', 'greeting', { name: 'Kai' })).toBe('Hallo Kai');
    expect(translate(dict, 'en', 'greeting')).toBe('Hello {name}');
  });

  it('interpolate leaves unknown variables visible', () => {
    expect(interpolate('x {a} {b}', { a: 1 })).toBe('x 1 {b}');
  });
});
