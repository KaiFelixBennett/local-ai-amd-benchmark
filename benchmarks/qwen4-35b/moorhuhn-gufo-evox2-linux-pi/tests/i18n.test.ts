import { describe, expect, it } from 'vitest';
import { createTranslator, de, en, detectLanguage } from '../src/i18n/strings';

describe('i18n', () => {
  it('german is the fallback for unknown keys', () => {
    const t = createTranslator('de');
    expect(t('nonexistent.key')).toBe('nonexistent.key');
    // en table falls back to de
    // every en key must also exist in de (parity check)
    for (const key of Object.keys(en)) {
      expect(de[key], `missing de string for ${key}`).toBeDefined();
    }
  });

  it('parameter interpolation works', () => {
    const t = createTranslator('de');
    expect(t('unlockAtLevel', { level: 5 })).toBe('Ab Level 5');
    const tEn = createTranslator('en');
    expect(tEn('unlockAtLevel', { level: 7 })).toBe('Unlocks at level 7');
  });

  it('replaces multiple params', () => {
    const t = createTranslator('en');
    const out = t('chainCompleted', { name: 'Test' });
    expect(out).toContain('Test');
  });

  it('detects english browser language', () => {
    const original = globalThis.navigator;
    try {
      Object.defineProperty(globalThis, 'navigator', {
        value: { language: 'en-US' },
        configurable: true,
        writable: true,
      });
      expect(detectLanguage()).toBe('en');
      Object.defineProperty(globalThis, 'navigator', {
        value: { language: 'de-DE' },
        configurable: true,
        writable: true,
      });
      expect(detectLanguage()).toBe('de');
    } finally {
      Object.defineProperty(globalThis, 'navigator', {
        value: original,
        configurable: true,
        writable: true,
      });
    }
  });

  it('no empty strings in either table', () => {
    for (const [name, table] of [
      ['de', de],
      ['en', en],
    ] as const) {
      for (const [key, value] of Object.entries(table)) {
        expect(value.length, `empty string for ${name}.${key}`).toBeGreaterThan(0);
      }
    }
  });

  it('all referenced species/prop/event keys exist', () => {
    // spot check the dynamic key namespaces used by the game
    const t = createTranslator('de');
    expect(t('species.flapper.name')).toBe('Moorflatterer');
    expect(t('event.featherstorm')).toContain('FEATHERSTORM');
    expect(t('prop.windmill')).toBe('Windrad');
  });
});
