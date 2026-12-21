/**
 * Minimal typed localisation. German is the source language and the fallback;
 * English may omit keys (they fall back to German, then to the key itself).
 */
import type { Lang } from '../game/types';
import { de, type TKey } from './de';
import { en } from './en';

export type { TKey };

type Params = Record<string, string | number>;

const DICTS: Record<Lang, Partial<Record<TKey, string>>> = { de, en };

/** Pick the UI language from browser preferences with German as fallback. */
export function detectLanguage(preferred: readonly string[] | undefined): Lang {
  for (const tag of preferred ?? []) {
    const base = tag.toLowerCase().split('-')[0];
    if (base === 'de') return 'de';
    if (base === 'en') return 'en';
  }
  return 'de';
}

export function interpolate(template: string, params?: Params): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match,
  );
}

export function translate(
  lang: Lang,
  key: TKey | string,
  params?: Params,
  dicts: Record<Lang, Partial<Record<string, string>>> = DICTS,
): string {
  const text = dicts[lang][key] ?? dicts.de[key] ?? key;
  return interpolate(text, params);
}

export class I18n {
  lang: Lang;
  private readonly listeners = new Set<(lang: Lang) => void>();

  constructor(lang: Lang) {
    this.lang = lang;
  }

  t = (key: TKey, params?: Params): string => translate(this.lang, key, params);

  /** Lookup for dynamic keys (e.g. built from ids). */
  tx = (key: string, params?: Params): string => translate(this.lang, key, params);

  has(key: string): boolean {
    return DICTS.de[key as TKey] !== undefined;
  }

  setLang(lang: Lang): void {
    if (lang === this.lang) return;
    this.lang = lang;
    if (typeof document !== 'undefined') document.documentElement.lang = lang;
    for (const l of this.listeners) l(lang);
  }

  onChange(listener: (lang: Lang) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  number(value: number): string {
    return Math.round(value).toLocaleString(this.lang === 'de' ? 'de-DE' : 'en-US');
  }

  percent(value: number): string {
    return `${Math.round(value * 100)}%`;
  }
}
