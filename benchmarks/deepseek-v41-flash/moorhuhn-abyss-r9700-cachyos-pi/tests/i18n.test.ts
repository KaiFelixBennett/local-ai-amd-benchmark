import { describe, expect, it } from 'vitest';
import { I18n, detectLocale } from '../src/core/i18n';

describe('i18n', () => {
  it('falls back to German for unknown browser languages', () => {
    expect(detectLocale('fr-FR')).toBe('de');
    expect(detectLocale(undefined)).toBe('de');
    expect(detectLocale('')).toBe('de');
  });

  it('detects English', () => {
    expect(detectLocale('en-US')).toBe('en');
    expect(detectLocale('en-GB')).toBe('en');
  });

  it('returns German strings by default', () => {
    const i18n = new I18n('de');
    expect(i18n.t('menu.play')).toBe('Jagd starten');
    expect(i18n.t('mode.blitz')).toBe('Blitzjagd');
  });

  it('switches to English', () => {
    const i18n = new I18n('de');
    i18n.setLocale('en');
    expect(i18n.t('menu.play')).toBe('Start the hunt');
    expect(i18n.t('settings.master')).toBe('Master volume');
  });

  it('interpolates parameters', () => {
    const i18n = new I18n('de');
    expect(i18n.t('common.level', { level: 5 })).toBe('Level 5');
    expect(i18n.t('hud.seed', { seed: 1234 })).toBe('Seed 1234');
  });

  it('renders the score breakdown in both languages', () => {
    const params = {
      base: 480,
      speed: '1.21',
      depth: '1.31',
      size: '1.13',
      precision: '1.60',
      combo: '1.00',
      event: '1.00',
      time: '1.08',
      bonus: 250,
    };
    const de = new I18n('de').t('hud.breakdown', params);
    expect(de).toContain('Basis 480');
    expect(de).toContain('Präzision ×1.60');
    expect(de).toContain('Bonus +250');
    expect(de.split(String.fromCharCode(10)).length).toBe(2);
    const en = new I18n('en').t('hud.breakdown', params);
    expect(en).toContain('Base 480');
    expect(en).toContain('Precision ×1.60');
  });

  it('falls back to the key for missing entries', () => {
    const i18n = new I18n('de');
    expect(i18n.t('totally.missing.key')).toBe('totally.missing.key');
  });

  it('falls back to German when an English entry is missing', () => {
    const { de, en } = I18n.dictionaries();
    const key = 'menu.play';
    const original = en[key];
    delete en[key];
    try {
      const i18n = new I18n('en');
      expect(i18n.t(key)).toBe(de[key]);
    } finally {
      en[key] = original;
    }
  });

  it('notifies listeners when the locale changes', () => {
    const i18n = new I18n('de');
    const seen: string[] = [];
    const off = i18n.onChange((locale) => seen.push(locale));
    i18n.setLocale('en');
    i18n.setLocale('en');
    i18n.setLocale('de');
    off();
    i18n.setLocale('en');
    expect(seen).toEqual(['en', 'de']);
  });

  it('has a translation for every UI-facing key', () => {
    const { de, en } = I18n.dictionaries();
    for (const key of Object.keys(de)) {
      expect(en[key], `missing EN translation for ${key}`).toBeDefined();
    }
  });
});
