/**
 * Localisation. German is the fallback language, English is a full mirror.
 * Missing keys fall back de -> key itself, so the UI never renders blank.
 */

import type { Lang } from '../core/types';
import { de } from './de';
import { en } from './en';

export type Dict = Record<string, string>;
export type I18nParams = Record<string, string | number>;

export const LANGS: Lang[] = ['de', 'en'];
export const FALLBACK_LANG: Lang = 'de';

export const DICTIONARIES: Record<Lang, Dict> = { de, en };

export function detectLang(preferred?: string | null): Lang {
  if (preferred) {
    const tag = String(preferred).toLowerCase();
    if (LANGS.includes(tag as Lang)) return tag as Lang;
    const base = tag.split(/[-_]/)[0] as Lang;
    if (LANGS.includes(base)) return base;
    return FALLBACK_LANG;
  }
  const nav = typeof navigator !== 'undefined' ? navigator.language ?? '' : '';
  return nav.toLowerCase().startsWith('en') ? 'en' : FALLBACK_LANG;
}

export function lookup(lang: Lang, key: string): string | undefined {
  const own = DICTIONARIES[lang]?.[key];
  if (own !== undefined) return own;
  if (lang !== FALLBACK_LANG) {
    const fb = DICTIONARIES[FALLBACK_LANG][key];
    if (fb !== undefined) return fb;
  }
  return undefined;
}

export function interpolate(template: string, params?: I18nParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_m, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : `{${name}}`,
  );
}

export function translate(lang: Lang, key: string, params?: I18nParams): string {
  const found = lookup(lang, key);
  if (found === undefined) return key;
  return interpolate(found, params);
}

export function hasKey(lang: Lang, key: string): boolean {
  return lookup(lang, key) !== undefined;
}

/** count of keys missing in a language (used by tests + the debug overlay) */
export function missingKeys(lang: Lang): string[] {
  const base = Object.keys(DICTIONARIES[FALLBACK_LANG]);
  return base.filter((k) => DICTIONARIES[lang][k] === undefined);
}

type Listener = (lang: Lang) => void;

export class I18n {
  private current: Lang;
  private readonly listeners = new Set<Listener>();

  constructor(lang: Lang) {
    this.current = lang;
  }

  get lang(): Lang {
    return this.current;
  }

  setLang(lang: Lang): void {
    if (lang === this.current) return;
    this.current = lang;
    for (const l of Array.from(this.listeners)) l(lang);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  t(key: string, params?: I18nParams): string {
    return translate(this.current, key, params);
  }

  /** shorthand for list entries that may legitimately be optional */
  tOpt(key: string | undefined, params?: I18nParams): string {
    if (!key) return '';
    const value = lookup(this.current, key);
    return value === undefined ? '' : interpolate(value, params);
  }

  destroy(): void {
    this.listeners.clear();
  }
}
