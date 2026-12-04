import { describe, expect, it } from 'vitest';
import { resolveLang, t, type Dict } from '../src/core/i18n';

const dicts: Record<'de' | 'en', Dict> = {
  de: { 'menu.play': 'Spielen', 'result.score': 'Punkte: {score}' },
  en: { 'menu.play': 'Play' },
};

describe('Lokalisierung', () => {
  it('resolveLang: explizite Präferenz gewinnt', () => {
    expect(resolveLang('en', 'de-DE')).toBe('en');
    expect(resolveLang('de', 'en-US')).toBe('de');
  });

  it('resolveLang: Browser-Auswahl bei auto', () => {
    expect(resolveLang('auto', 'en-US')).toBe('en');
    expect(resolveLang('auto', 'de-AT')).toBe('de');
    expect(resolveLang('auto', 'fr')).toBe('de');
  });

  it('t findet Schlüssel in der aktiven Sprache', () => {
    expect(t(dicts, 'en', 'menu.play')).toBe('Play');
    expect(t(dicts, 'de', 'menu.play')).toBe('Spielen');
  });

  it('t fällt auf Deutsch zurück, wenn EN fehlt', () => {
    expect(t(dicts, 'en', 'result.score', { score: 42 })).toBe('Punkte: 42');
  });

  it('t gibt den Key selbst zurück, wenn überall fehlend', () => {
    expect(t(dicts, 'en', 'nope.missing')).toBe('nope.missing');
  });

  it('Platzhalter werden ersetzt', () => {
    expect(t(dicts, 'de', 'result.score', { score: 1234 })).toBe('Punkte: 1234');
  });
});
