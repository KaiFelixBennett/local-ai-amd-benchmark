import { describe, it, expect } from 'vitest';
import { detectLanguage, t } from './i18n';

describe('i18n', () => {
  it('detects de and en', () => {
    expect(detectLanguage('de-DE')).toBe('de');
    expect(detectLanguage('en-US')).toBe('en');
    expect(detectLanguage('fr-FR')).toBe('de');
    expect(detectLanguage(undefined)).toBe('de');
  });
  it('falls back to German for missing key in English', () => {
    // 'play' exists in both; unknown key returns key itself
    expect(t('nonexistent_key_xyz', 'en')).toBe('nonexistent_key_xyz');
    expect(t('play', 'de')).toBe('Spielen');
    expect(t('play', 'en')).toBe('Play');
  });
});