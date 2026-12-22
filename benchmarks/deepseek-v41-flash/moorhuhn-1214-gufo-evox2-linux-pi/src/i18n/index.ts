import type { LanguageCode } from '../core/types';
import { createTranslator, detectBrowserLanguage, TRANSLATIONS, translateFromDictionaries } from './translations';

export { createTranslator, detectBrowserLanguage, TRANSLATIONS, translateFromDictionaries };
export type Translator = ReturnType<typeof createTranslator>;

export function languageLabel(language: LanguageCode): string {
  return language === 'en' ? 'English' : 'Deutsch';
}

export function resolveTranslation(key: string, language: LanguageCode): string {
  return TRANSLATIONS[language]?.[key] ?? TRANSLATIONS.de[key] ?? key;
}
