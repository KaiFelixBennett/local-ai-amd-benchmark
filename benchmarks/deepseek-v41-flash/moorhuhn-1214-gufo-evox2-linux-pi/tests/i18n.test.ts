import { describe, expect, it } from 'vitest';
import { createTranslator, detectBrowserLanguage, TRANSLATIONS, translateFromDictionaries } from '../src/i18n';

describe('Lokalisierung & Fallbacks', () => {
  it('wählt anhand der Browser-Sprache, mit Deutsch als Fallback', () => {
    expect(detectBrowserLanguage(['en-US', 'de-DE'])).toBe('en');
    expect(detectBrowserLanguage(['de-AT', 'en-US'])).toBe('de');
    expect(detectBrowserLanguage(['fr-FR', 'es-ES'])).toBe('de');
    expect(detectBrowserLanguage([])).toBe('de');
  });

  it('enthält für jeden deutschen Schlüssel eine englische Übersetzung', () => {
    const deKeys = Object.keys(TRANSLATIONS.de).sort();
    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    expect(enKeys).toEqual(deKeys);
  });

  it('übersetzt Deutsch und Englisch inklusive Variablen', () => {
    const de = createTranslator('de');
    const en = createTranslator('en');
    expect(de('mode.classic')).toBe('Klassische Jagd');
    expect(en('mode.classic')).toBe('Classic Hunt');
    expect(de('mode.unlockAt', { level: 4 })).toBe('Ab Level 4');
    expect(en('mode.unlockAt', { level: 4 })).toBe('Unlocks at level 4');
    expect(de('result.levelUp', { before: 2, after: 3 })).toBe('Level 2 → 3');
    expect(en('result.levelUp', { before: 2, after: 3 })).toBe('Level 2 → 3');
  });

  it('fällt bei fehlender Übersetzung auf Deutsch und dann auf den Schlüssel zurück', () => {
    const dictionaries = { de: { vorhanden: 'Da', nurDeutsch: 'Nur Deutsch' }, en: { vorhanden: 'Here' } };
    expect(translateFromDictionaries(dictionaries, 'en', 'vorhanden')).toBe('Here');
    expect(translateFromDictionaries(dictionaries, 'en', 'nurDeutsch')).toBe('Nur Deutsch');
    expect(translateFromDictionaries(dictionaries, 'en', 'ganz.fehlt')).toBe('ganz.fehlt');
    expect(translateFromDictionaries(TRANSLATIONS, 'de', 'unbekannt.key')).toBe('unbekannt.key');
  });

  it('liefert auch für unbekannte Sprachcodes sichere Werte', () => {
    const fallback = createTranslator('de');
    expect(fallback('app.title')).toBe('Moorland Mayhem');
    expect(fallback('gibt.es.nicht')).toBe('gibt.es.nicht');
  });
});
