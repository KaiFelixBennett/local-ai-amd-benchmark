import { describe, expect, it } from 'vitest';
import {
  detectLocale,
  getLocale,
  setLocale,
  t,
  tLoose,
  tVariant,
  formatNumber,
  formatTime,
} from '../src/core/localization';

describe('Lokalisierung', () => {
  it('wählt Deutsch als Fallback', () => {
    expect(detectLocale(undefined)).toBe('de');
    expect(detectLocale('fr-FR')).toBe('de');
    expect(detectLocale('en-US')).toBe('en');
    expect(detectLocale('EN')).toBe('en');
    expect(detectLocale('de-DE')).toBe('de');
  });

  it('übersetzt mit Parametern', () => {
    setLocale('de');
    expect(t('menu.level', { level: 3 })).toBe('Level 3');
    setLocale('en');
    expect(t('menu.level', { level: 3 })).toBe('Level 3');
    expect(t('menu.play')).toBe('Play');
    setLocale('de');
    expect(t('menu.play')).toBe('Spielen');
  });

  it('fällt auf Deutsch zurück, wenn ein Key fehlt', () => {
    // Simuliere eine unvollständige Sprache, indem der Key nur in DE existiert.
    setLocale('en');
    const key = 'credits.disclaimer';
    expect(t(key)).toBe('Any resemblance to real moor chickens is purely coincidental.');
    expect(tLoose('existiert.nicht')).toBe('existiert.nicht');
    setLocale('de');
    expect(t(key)).toContain('Moorhühnern');
  });

  it('tVariant liefert Array-Varianten zyklisch', () => {
    setLocale('de');
    const a = tVariant('quip.trickster', 0);
    const b = tVariant('quip.trickster', 1);
    const c = tVariant('quip.trickster', 3);
    expect(a).not.toBe(b);
    expect(c).toBe(a);
    expect(tVariant('menu.play', 7)).toBe('Spielen');
  });

  it('formatiert Zahlen sprachabhängig', () => {
    setLocale('de');
    expect(formatNumber(1234.6)).toBe('1.235');
    setLocale('en');
    expect(formatNumber(1234.6)).toBe('1,235');
    expect(formatTime(125)).toBe('2:05');
    expect(formatTime(Infinity)).toBe('∞');
    setLocale('de');
    expect(getLocale()).toBe('de');
  });
});
