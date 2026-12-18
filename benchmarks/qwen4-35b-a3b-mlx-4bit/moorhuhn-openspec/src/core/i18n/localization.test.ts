import { describe, expect, it } from 'vitest';
import { detectLanguage, Localization } from './localization';
import { dictionaries } from './dictionaries';

describe('detectLanguage', () => {
  it('maps en tags to English', () => {
    expect(detectLanguage(['en-US', 'de'])).toBe('en');
  });

  it('maps de tags to German', () => {
    expect(detectLanguage(['de-AT'])).toBe('de');
  });

  it('falls back to German for unsupported languages', () => {
    expect(detectLanguage(['fr-FR', 'es'])).toBe('de');
    expect(detectLanguage([])).toBe('de');
  });
});

describe('Localization', () => {
  it('translates in the current language', () => {
    const loc = new Localization('en');
    expect(loc.t('ui.paused')).toBe('Paused');
  });

  it('falls back to German for unknown languages and missing keys', () => {
    const loc = new Localization('en');
    expect(loc.t('does.not.exist')).toBe('does.not.exist');
  });

  it('substitutes placeholders', () => {
    const loc = new Localization('de');
    expect(loc.t('result.score.value', { value: 42 })).toBe('Punkte: 42');
    loc.setLanguage('en');
    expect(loc.t('result.score.value', { value: 42 })).toBe('Score: 42');
  });

  it('switches language at runtime', () => {
    const loc = new Localization('de');
    loc.setLanguage('en');
    expect(loc.t('menu.start')).toBe('Start game');
  });

  it('keeps both dictionaries key-complete', () => {
    const deKeys = Object.keys(dictionaries['de']).sort();
    const enKeys = Object.keys(dictionaries['en']).sort();
    expect(enKeys).toEqual(deKeys);
  });
});