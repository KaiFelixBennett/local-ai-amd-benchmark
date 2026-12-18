/**
 * Lightweight i18n: flat key dictionaries, browser language detection with
 * German fallback, `{param}` interpolation, de→en→key fallback chain.
 */

import type { Lang } from '../core/types';
import { deDict } from './de';
import { enDict } from './en';

export type Dict = Record<string, string>;

export const DICTS: Record<Lang, Dict> = { de: deDict, en: enDict };

export type TranslateParams = Record<string, string | number>;

export function interpolate(template: string, params?: TranslateParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined ? match : String(value);
  });
}

/** Browser language detection: de* → de, en* → en, anything else → de. */
export function detectLang(navigatorLanguage: string | null | undefined): Lang {
  const lang = (navigatorLanguage ?? '').toLowerCase();
  if (lang.startsWith('en')) return 'en';
  return 'de';
}

export class I18n {
  private lang: Lang;

  constructor(lang: Lang = 'de') {
    this.lang = lang;
  }

  getLang(): Lang {
    return this.lang;
  }

  setLang(lang: Lang): void {
    this.lang = lang;
  }

  /** Translate a key; falls back de → en → key itself. */
  t(key: string, params?: TranslateParams): string {
    const primary = DICTS[this.lang][key];
    const fallback = this.lang === 'de' ? DICTS.en[key] : DICTS.de[key];
    const template = primary ?? fallback ?? key;
    return interpolate(template, params);
  }

  has(key: string): boolean {
    return (
      DICTS[this.lang][key] !== undefined ||
      DICTS.de[key] !== undefined ||
      DICTS.en[key] !== undefined
    );
  }
}

/** Both dictionaries must cover the same keys (test-enforced). */
export function dictKeys(): { de: string[]; en: string[] } {
  return { de: Object.keys(deDict), en: Object.keys(enDict) };
}
