import type { Lang } from '../types';

export type Dict = Record<string, string>;

/** Sprache ermitteln: Nutzerpräferenz > Browser > Deutsch-Fallback. */
export function resolveLang(pref: Lang | 'auto', browserLang: string): Lang {
  if (pref === 'de' || pref === 'en') return pref;
  return browserLang.toLowerCase().startsWith('en') ? 'en' : 'de';
}

/**
 * t: Übersetzung mit Fallback-Kette: aktuelle Sprache → Deutsch → Key selbst.
 * Platzhalter: {name}
 */
export function t(
  dicts: Record<Lang, Dict>,
  lang: Lang,
  key: string,
  params?: Record<string, string | number>,
): string {
  const template = dicts[lang]?.[key] ?? dicts.de?.[key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
}
