import type { Language, LanguagePref } from '../config/types';

export type TranslationDict = Record<string, string>;

/**
 * Browser-based default with explicit preference override.
 * German is the final fallback for unsupported browser languages.
 */
export function resolveLanguage(pref: LanguagePref, browserLanguage: string): Language {
  if (pref === 'de' || pref === 'en') return pref;
  const normalized = (browserLanguage || '').toLowerCase();
  if (normalized.startsWith('de')) return 'de';
  if (normalized.startsWith('en')) return 'en';
  return 'de';
}

export function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_match, name: string) => {
    const value = vars[name];
    return value === undefined ? `{${name}}` : String(value);
  });
}

/**
 * Translate with fallback chain: requested language -> German -> key itself.
 * Missing keys never render empty UI.
 */
export function translate(
  dictionaries: Record<Language, TranslationDict>,
  lang: Language,
  key: string,
  vars?: Record<string, string | number>
): string {
  const primary = dictionaries[lang]?.[key];
  if (primary !== undefined) return interpolate(primary, vars);
  const fallback = dictionaries.de?.[key];
  if (fallback !== undefined) return interpolate(fallback, vars);
  return key;
}

export function hasTranslation(
  dictionaries: Record<Language, TranslationDict>,
  lang: Language,
  key: string
): boolean {
  return dictionaries[lang]?.[key] !== undefined || dictionaries.de?.[key] !== undefined;
}
