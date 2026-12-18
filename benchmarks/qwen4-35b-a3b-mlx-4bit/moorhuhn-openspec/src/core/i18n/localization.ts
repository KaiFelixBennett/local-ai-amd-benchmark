import type { Language } from '../save/schema';
import { dictionaries } from './dictionaries';

export type TranslationParams = Readonly<Record<string, string | number>>;

/** Resolve browser language tags to a supported language; German fallback. */
export function detectLanguage(navigatorLanguages: readonly string[]): Language {
  for (const tag of navigatorLanguages) {
    const base = tag.toLowerCase().split('-')[0];
    if (base === 'de') return 'de';
    if (base === 'en') return 'en';
  }
  return 'de';
}

export class Localization {
  private language: Language;

  constructor(language: Language = 'de') {
    this.language = language;
  }

  get current(): Language {
    return this.language;
  }

  setLanguage(language: Language): void {
    this.language = language;
  }

  /** Translate `key`; falls back to German, then to the key itself. */
  t(key: string, params?: TranslationParams): string {
    let value = dictionaries[this.language][key] ?? dictionaries['de'][key];
    if (value === undefined) return key;
    if (params) {
      for (const [name, replacement] of Object.entries(params)) {
        value = value.replaceAll(`{${name}}`, String(replacement));
      }
    }
    return value;
  }
}