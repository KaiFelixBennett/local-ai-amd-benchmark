import { describe, expect, it } from 'vitest';
import { DICTS, I18n, detectLang, dictKeys, interpolate } from '../src/i18n';
import { MODES } from '../src/config/modes';
import { MAPS } from '../src/config/maps';
import { EVENTS } from '../src/config/events';
import { TARGETS } from '../src/config/targets';
import { ACHIEVEMENTS } from '../src/config/achievements';
import { CHALLENGES } from '../src/config/challenges';
import { PROPS } from '../src/config/props';

describe('dictionary parity', () => {
  it('de and en cover exactly the same keys', () => {
    const { de, en } = dictKeys();
    expect(de.length).toBe(en.length);
    const deSet = new Set(de);
    const enSet = new Set(en);
    const missingInEn = de.filter((k) => !enSet.has(k));
    const missingInDe = en.filter((k) => !deSet.has(k));
    expect(missingInEn).toEqual([]);
    expect(missingInDe).toEqual([]);
  });

  it('no empty values', () => {
    for (const lang of ['de', 'en'] as const) {
      for (const [key, value] of Object.entries(DICTS[lang])) {
        expect(value.trim().length, `${lang}:${key}`).toBeGreaterThan(0);
      }
    }
  });
});

describe('detectLang', () => {
  it('maps browser languages with German fallback', () => {
    expect(detectLang('de-DE')).toBe('de');
    expect(detectLang('de')).toBe('de');
    expect(detectLang('en')).toBe('en');
    expect(detectLang('en-US')).toBe('en');
    expect(detectLang('en-GB')).toBe('en');
    expect(detectLang('fr')).toBe('de');
    expect(detectLang('es-MX')).toBe('de');
    expect(detectLang(null)).toBe('de');
    expect(detectLang(undefined)).toBe('de');
    expect(detectLang('')).toBe('de');
  });
});

describe('interpolate', () => {
  it('replaces {param} placeholders', () => {
    expect(interpolate('Hallo {name}!', { name: 'Max' })).toBe('Hallo Max!');
    expect(interpolate('{a} + {b} = {c}', { a: 1, b: 2, c: 3 })).toBe('1 + 2 = 3');
  });

  it('leaves unknown placeholders untouched', () => {
    expect(interpolate('Hallo {name}', {})).toBe('Hallo {name}');
    expect(interpolate('kein platzhalter')).toBe('kein platzhalter');
  });
});

describe('I18n translation', () => {
  it('translates known keys in both languages', () => {
    const de = new I18n('de');
    const en = new I18n('en');
    expect(de.t('ui.menu.play')).not.toBe('ui.menu.play');
    expect(en.t('ui.menu.play')).not.toBe('ui.menu.play');
    expect(de.getLang()).toBe('de');
    expect(en.getLang()).toBe('en');
    de.setLang('en');
    expect(de.t('ui.menu.play')).toBe(en.t('ui.menu.play'));
  });

  it('returns the key itself when unknown', () => {
    const i18n = new I18n('de');
    expect(i18n.t('does.not.exist')).toBe('does.not.exist');
    expect(i18n.has('does.not.exist')).toBe(false);
  });

  it('falls back de → en → key', () => {
    const deOnly = new I18n('de');
    const enOnly = new I18n('en');
    try {
      // Key only in de.
      DICTS.de['__test_de_only__'] = 'Nur Deutsch';
      delete DICTS.en['__test_de_only__'];
      expect(deOnly.t('__test_de_only__')).toBe('Nur Deutsch');
      expect(enOnly.t('__test_de_only__')).toBe('Nur Deutsch'); // de fallback
      expect(deOnly.has('__test_de_only__')).toBe(true);

      // Key only in en.
      delete DICTS.de['__test_en_only__'];
      DICTS.en['__test_en_only__'] = 'English only';
      expect(enOnly.t('__test_en_only__')).toBe('English only');
      expect(deOnly.t('__test_en_only__')).toBe('English only'); // en fallback

      // Key in neither → the key itself.
      expect(deOnly.t('__test_missing__')).toBe('__test_missing__');
    } finally {
      delete DICTS.de['__test_de_only__'];
      delete DICTS.en['__test_en_only__'];
    }
  });
});

describe('config key resolution', () => {
  const de = DICTS.de as Record<string, string>;
  const en = DICTS.en as Record<string, string>;

  it('every mode name/desc key exists in both languages', () => {
    for (const mode of MODES) {
      expect(de[mode.nameKey], `de:${mode.nameKey}`).toBeDefined();
      expect(en[mode.nameKey], `en:${mode.nameKey}`).toBeDefined();
      expect(de[mode.descKey], `de:${mode.descKey}`).toBeDefined();
      expect(en[mode.descKey], `en:${mode.descKey}`).toBeDefined();
    }
  });

  it('every map name/desc key exists in both languages', () => {
    for (const map of MAPS) {
      expect(de[map.nameKey], `de:${map.nameKey}`).toBeDefined();
      expect(en[map.nameKey], `en:${map.nameKey}`).toBeDefined();
      expect(de[map.descKey], `de:${map.descKey}`).toBeDefined();
      expect(en[map.descKey], `en:${map.descKey}`).toBeDefined();
    }
  });

  it('every event name/desc key exists in both languages', () => {
    for (const event of EVENTS) {
      expect(de[event.nameKey], `de:${event.nameKey}`).toBeDefined();
      expect(en[event.nameKey], `en:${event.nameKey}`).toBeDefined();
      expect(de[event.descKey], `de:${event.descKey}`).toBeDefined();
      expect(en[event.descKey], `en:${event.descKey}`).toBeDefined();
    }
  });

  it('every target name/desc/humor key exists in both languages', () => {
    for (const target of TARGETS) {
      expect(de[target.nameKey], `de:${target.nameKey}`).toBeDefined();
      expect(en[target.nameKey], `en:${target.nameKey}`).toBeDefined();
      expect(de[target.descKey], `de:${target.descKey}`).toBeDefined();
      expect(en[target.descKey], `en:${target.descKey}`).toBeDefined();
      expect(de[target.humorKey], `de:${target.humorKey}`).toBeDefined();
      expect(en[target.humorKey], `en:${target.humorKey}`).toBeDefined();
    }
  });

  it('every prop name (and humor) key exists in both languages', () => {
    for (const prop of PROPS) {
      expect(de[prop.nameKey], `de:${prop.nameKey}`).toBeDefined();
      expect(en[prop.nameKey], `en:${prop.nameKey}`).toBeDefined();
      if (prop.humorKey) {
        expect(de[prop.humorKey], `de:${prop.humorKey}`).toBeDefined();
        expect(en[prop.humorKey], `en:${prop.humorKey}`).toBeDefined();
      }
    }
  });

  it('every achievement and challenge name/desc key exists in both languages', () => {
    for (const ach of ACHIEVEMENTS) {
      expect(de[ach.nameKey], `de:${ach.nameKey}`).toBeDefined();
      expect(en[ach.nameKey], `en:${ach.nameKey}`).toBeDefined();
      expect(de[ach.descKey], `de:${ach.descKey}`).toBeDefined();
      expect(en[ach.descKey], `en:${ach.descKey}`).toBeDefined();
    }
    for (const ch of CHALLENGES) {
      expect(de[ch.nameKey], `de:${ch.nameKey}`).toBeDefined();
      expect(en[ch.nameKey], `en:${ch.nameKey}`).toBeDefined();
      expect(de[ch.descKey], `de:${ch.descKey}`).toBeDefined();
      expect(en[ch.descKey], `en:${ch.descKey}`).toBeDefined();
    }
  });
});